"use server";

import { google } from "googleapis";
import { shareExportedSheet } from "@/utils/share-exported-sheet";
import { getRegistrationReport } from "./registration-report";

export async function exportEventRegistrations(eventId: string) {
    const report = await getRegistrationReport(eventId);
    if (!report?.students.length) return { error: "There are no registered students to export." };
    if (!report.email) return { error: "Your portal account needs an email address to open the exported sheet." };
    const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const folderId = process.env.GOOGLE_DRIVE_EXPORT_FOLDER_ID;
    if (!email || !key || !folderId) return { error: "Google Sheets export is unavailable. Contact LIA support." };

    const auth = new google.auth.JWT({
        email, key,
        scopes: ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/drive.file"],
    });
    const drive = google.drive({ version: "v3", auth });
    const sheets = google.sheets({ version: "v4", auth });
    let spreadsheetId: string | undefined;
    let step = "create";
    try {
        const { data: file } = await drive.files.create({
            requestBody: {
                name: `${report.event.name} - Registered Students`,
                mimeType: "application/vnd.google-apps.spreadsheet",
                parents: [folderId],
            },
            supportsAllDrives: true,
            fields: "id",
        });
        spreadsheetId = file.id ?? undefined;
        if (!spreadsheetId) throw new Error("Missing spreadsheet ID");

        step = "write";
        await sheets.spreadsheets.values.append({
            spreadsheetId,
            range: "A1:B",
            insertDataOption: "INSERT_ROWS",
            valueInputOption: "RAW",
            requestBody: { values: [["Full name", "Ticket number"], ...report.students.map((student) => [student.name, student.number ?? ""])] },
        });
        step = "share";
        await shareExportedSheet(drive, spreadsheetId, report.email);

        // The roster is usable once its values are saved and the teacher has access.
        await sheets.spreadsheets.batchUpdate({
            spreadsheetId,
            requestBody: { requests: [
                { updateSheetProperties: {
                    properties: { sheetId: 0, title: "Registered Students", gridProperties: { frozenRowCount: 1 } },
                    fields: "title,gridProperties.frozenRowCount",
                } },
                { updateDimensionProperties: {
                    range: { sheetId: 0, dimension: "COLUMNS", startIndex: 0, endIndex: 2 },
                    properties: { pixelSize: 240 }, fields: "pixelSize",
                } },
            ] },
        }).catch(() => console.warn("Registration sheet exported without formatting", { eventId }));
        return { url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` };
    } catch (error) {
        const response = (error as { response?: { status?: number; data?: { error?: { errors?: { reason?: string }[] } } } }).response;
        console.error("Event registration export failed", {
            eventId, step, status: response?.status,
            reason: response?.data?.error?.errors?.[0]?.reason,
        });
        if (spreadsheetId) {
            await drive.files.update({ fileId: spreadsheetId, supportsAllDrives: true, requestBody: { trashed: true } })
                .catch(() => console.error("Could not clean up failed registration export."));
        }
        if (step === "create" && response?.status === 404) {
            return { error: "Google Drive could not access the export folder. Contact LIA support." };
        }
        return { error: step === "share"
            ? "Google Drive could not share the sheet with your portal email. Contact LIA support."
            : "Could not create the Google Sheet. Try again or contact LIA support." };
    }
}
