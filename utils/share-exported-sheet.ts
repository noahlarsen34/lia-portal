import "server-only";
import type { drive_v3 } from "googleapis";

export async function shareExportedSheet(drive: drive_v3.Drive, fileId: string, email: string) {
    const share = (sendNotificationEmail: boolean) =>
        drive.permissions.create({
            fileId,
            requestBody: { type: "user", role: "writer", emailAddress: email },
            sendNotificationEmail,
            supportsAllDrives: true,
        });

    try {
        await share(false);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!/no Google account associated|check the "Notify people" box/i.test(message)) throw error;
        await share(true);
    }
}
