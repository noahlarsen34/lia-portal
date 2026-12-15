"use server";

import { google } from "googleapis";
import { shareExportedSheet } from "@/utils/share-exported-sheet";
import { loadStaffStudents, type StudentFilters } from "./data";

export async function exportStudents(filters: StudentFilters) {
    const report = await loadStaffStudents(filters);
    if (!report.rows.length) return { error: "There are no matching students to export." };
    if (!report.email) return { error: "Your account needs an email address to export." };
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
    try {
        const { data: file } = await drive.files.create({
            requestBody: {
                name: "LIA Students",
                mimeType: "application/vnd.google-apps.spreadsheet",
                parents: [folderId],
            },
            fields: "id,webViewLink",
            supportsAllDrives: true,
        });
        spreadsheetId = file.id ?? undefined;
        if (!spreadsheetId) throw new Error("Missing spreadsheet ID");
        await sheets.spreadsheets.values.append({
            spreadsheetId, range: "A1:N", valueInputOption: "RAW", insertDataOption: "INSERT_ROWS",
            requestBody: { values: [
                ["Student", "Email", "Grade", "School", "State", "Region", "Assigned RPM", "Class", "School year", "Committee", "Leadership", "Tier", "Enrolled", "Enrollment status"],
                ...report.rows.map((row) => [
                    row.name, row.email, row.grade, row.school, row.state, row.region, row.rpm,
                    row.className, row.year, row.committee, row.leadership, row.tier, row.enrolled, row.status,
                ]),
            ] },
        });
        await shareExportedSheet(drive, spreadsheetId, report.email);
        return { url: file.webViewLink ?? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` };
    } catch {
        if (spreadsheetId) {
            await drive.files.update({ fileId: spreadsheetId, supportsAllDrives: true, requestBody: { trashed: true } })
                .catch(() => console.error("Could not clean up failed student export."));
        }
        return { error: "Could not export students to Google Sheets. Try again or contact LIA support." };
    }
}
