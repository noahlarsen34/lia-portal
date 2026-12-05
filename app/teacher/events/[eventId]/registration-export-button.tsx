"use client";

import { useState } from "react";
import { exportEventRegistrations } from "./registration-export";

export function RegistrationExportButton({ eventId }: { eventId: string }) {
    const [pending, setPending] = useState(false);
    const [url, setUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function exportSheet() {
        setPending(true);
        setUrl(null);
        setError(null);
        try {
            const result = await exportEventRegistrations(eventId);
            setUrl(result.url ?? null);
            setError(result.error ?? null);
        } catch {
            setError("Could not export to Google Sheets. Try again or contact LIA support.");
        } finally {
            setPending(false);
        }
    }

    return (
        <div className="space-y-2 border-b border-zinc-200 bg-zinc-50 px-6 py-3 sm:px-8">
            <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={exportSheet} disabled={pending}
                className="rounded-md border border-green-700 bg-white px-3 py-2 text-sm font-semibold text-green-800 hover:bg-green-50 disabled:opacity-50">
                {pending ? "Exporting…" : "Export to Google Sheets"}
            </button>
            <a href={`/teacher/events/${eventId}/badges`} target="_blank" rel="noreferrer"
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-zinc-100">
                Print badges
            </a>
            </div>
            {url ? <p role="status" className="text-right text-sm"><a className="font-semibold text-green-800 underline" href={url} target="_blank" rel="noreferrer">Open exported sheet</a></p> : null}
            {error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        </div>
    );
}
