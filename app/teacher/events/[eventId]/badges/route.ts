import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { escapeHtml } from "@/utils/email";
import { getPortalUrl } from "@/utils/event-registration-email";
import { getRegistrationReport } from "../registration-report";

export async function GET(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
    const { eventId } = await params;
    const report = await getRegistrationReport(eventId);
    const headers = { "Cache-Control": "private, no-store" };
    if (!report) return new Response("Event not found.", { status: 404, headers });

    const origin = process.env.NODE_ENV === "development" ? new URL(request.url).origin : getPortalUrl();
    const badges = await Promise.all(report.students.map(async (student) => {
        const qr = student.token ? await QRCode.toDataURL(
            `${origin}/event-ticket/${encodeURIComponent(student.token)}`,
            { width: 400, margin: 4, errorCorrectionLevel: "H" },
        ) : null;
        return `<article>
            <div><strong>${escapeHtml(student.name)}</strong><small>${escapeHtml(student.number ?? "")}</small></div>
            ${qr ? `<img src="${qr}" alt="Check-in QR code" width="120" height="120">` : "<small>QR unavailable</small>"}
        </article>`;
    }));
    const sheets: string[] = [];
    for (let index = 0; index < badges.length; index += 8) {
        sheets.push(`<section class="sheet">${badges.slice(index, index + 8).join("")}</section>`);
    }
    const nonce = randomUUID();
    const eventName = escapeHtml(report.event.name);
    return new Response(`<!doctype html><html lang="en"><head>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${eventName} - Student badges</title>
        <style nonce="${nonce}">
            * { box-sizing: border-box; }
            body { margin: 24px auto; max-width: 7.5in; padding: 0 12px; font: 16px Arial, sans-serif; color: #111; }
            h1 { font-size: 24px; }
            button { padding: 8px 14px; font: inherit; cursor: pointer; }
            .sheet { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: .12in; margin-top: 16px; }
            article { border: 1px dashed #777; min-width: 0; min-height: 2in; padding: .16in; display: flex; align-items: center; justify-content: space-between; gap: .1in; break-inside: avoid; }
            strong { font-size: 16pt; overflow-wrap: anywhere; }
            small { display: block; margin-top: 6px; }
            img { flex: none; width: 1.25in; height: 1.25in; }
            @media screen and (max-width: 620px) { .sheet { grid-template-columns: 1fr; } }
            @page { size: letter; margin: .5in; }
            @media print { body { margin: 0; padding: 0; } header { display: none; } .sheet { margin: 0; } .sheet + .sheet { break-before: page; } }
        </style></head><body>
        <header><h1>Student badges for ${eventName}</h1>
        ${badges.length ? '<p>Print on US Letter at 100% scale and cut along the dashed borders.</p><button id="print">Print badges</button>' : "<p>No registered students to print.</p>"}</header>
        ${sheets.join("")}
        <script nonce="${nonce}">document.getElementById("print")?.addEventListener("click", () => window.print());</script>
        </body></html>`, {
        headers: {
            ...headers,
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy": `default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`,
            "Referrer-Policy": "no-referrer",
        },
    });
}
