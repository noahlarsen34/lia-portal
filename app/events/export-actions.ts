"use server";

import { google } from "googleapis";
import { shareExportedSheet } from "@/utils/share-exported-sheet";
import { EVENT_TYPE_OPTIONS, loadStaffEvents } from "./staff-events";

export async function exportStaffEvents(filters: { view: string; rpm: string; type: string; query: string }) {
    const { events, profile, user } = await loadStaffEvents(filters);
    const recipient = profile.email ?? user.email;
    if (!events.length) return { error: "There are no matching events to export." };
    if (!recipient) return { error: "Your account needs an email address before exporting." };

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
                name: "LIA Events",
                mimeType: "application/vnd.google-apps.spreadsheet",
                parents: [folderId],
            },
            fields: "id,webViewLink",
            supportsAllDrives: true,
        });
        spreadsheetId = file.id ?? undefined;
        if (!spreadsheetId) throw new Error("Missing exported spreadsheet ID");

        const typeLabels = new Map(EVENT_TYPE_OPTIONS.map(({ value, label }) => [value, label]));
        await sheets.spreadsheets.values.append({
            spreadsheetId,
            range: "A1:K",
            valueInputOption: "RAW",
            insertDataOption: "INSERT_ROWS",
            requestBody: {
                values: [
                    ["Event", "Type", "Date", "Start time", "End time", "Location", "Address", "Registration deadline", "Capacity", "Status", "Eligible schools"],
                    ...events.map((event) => [
                        event.name, typeLabels.get(event.event_type) ?? event.event_type ?? "",
                        event.event_date, event.start_time ?? "", event.end_time ?? "",
                        event.location_name ?? "", event.address ?? "", event.registration_deadline ?? "",
                        event.capacity ?? "", event.status, event.all_schools ? "All schools" : "Selected schools",
                    ]),
                ],
            },
        });
        await shareExportedSheet(drive, spreadsheetId, recipient);
        await sheets.spreadsheets.batchUpdate({
            spreadsheetId,
            requestBody: { requests: [
                { updateSheetProperties: {
                    properties: { sheetId: 0, title: "Events", gridProperties: { frozenRowCount: 1 } },
                    fields: "title,gridProperties.frozenRowCount",
                } },
                { autoResizeDimensions: { dimensions: { sheetId: 0, dimension: "COLUMNS", startIndex: 0, endIndex: 11 } } },
            ] },
        }).catch(() => console.warn("Events exported without sheet formatting"));
        return { url: file.webViewLink ?? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` };
    } catch {
        if (spreadsheetId) {
            await drive.files.update({ fileId: spreadsheetId, supportsAllDrives: true, requestBody: { trashed: true } })
                .catch(() => console.error("Could not clean up failed events export"));
        }
        return { error: "Could not export events to Google Sheets. Try again or contact LIA support." };
    }
}
