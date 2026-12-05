"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { exportStaffEvents } from "./export-actions";

export function EventFilters({ selectedRpm, selectedType, view, children, typeOptions, search, eventCount }: {
    selectedRpm: string;
    selectedType: string;
    view: string;
    children: ReactNode;
    typeOptions: { value: string; label: string }[];
    search: string;
    eventCount: number;
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [filters, setFilters] = useOptimistic({ rpm: selectedRpm, type: selectedType });
    const [draft, setDraft] = useState(search);
    const [exporting, setExporting] = useState(false);
    const [exportResult, setExportResult] = useState<{ url?: string; error?: string } | null>(null);
    const query = draft.trim().slice(0, 150);

    useEffect(() => {
        if (query === search || isPending) return;
        const timer = setTimeout(() => {
            const params = new URLSearchParams({ query });
            if (!query) params.delete("query");
            if (view !== "current") params.set("view", view);
            if (selectedRpm) params.set("rpm", selectedRpm);
            if (selectedType) params.set("type", selectedType);
            startTransition(() => router.replace(params.size ? `/events?${params}` : "/events", { scroll: false }));
        }, 300);
        return () => clearTimeout(timer);
    }, [query, search, isPending, router, selectedRpm, selectedType, view]);

    function changeFilters(rpm: string, type: string, nextQuery = query) {
        const params = new URLSearchParams();
        if (view !== "current") params.set("view", view);
        if (rpm) params.set("rpm", rpm);
        if (type) params.set("type", type);
        if (nextQuery) params.set("query", nextQuery);

        startTransition(() => {
            setFilters({ rpm, type });
            router.replace(params.size ? `/events?${params}` : "/events", { scroll: false });
        });
    }

    async function exportEvents() {
        setExporting(true);
        setExportResult(null);
        try {
            setExportResult(await exportStaffEvents({ view, rpm: selectedRpm, type: selectedType, query: search }));
        } catch {
            setExportResult({ error: "Could not export events to Google Sheets." });
        } finally {
            setExporting(false);
        }
    }

    return (
        <div role="group" aria-label="Event filters" aria-busy={isPending} className="mt-4 flex flex-wrap items-end gap-2">
            <input
                type="search"
                aria-label="Search events by name or location"
                placeholder="Search events…"
                value={draft}
                maxLength={150}
                onChange={(event) => setDraft(event.target.value)}
                className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm sm:w-56"
            />
            <select
                aria-label="Filter by RPM"
                value={filters.rpm}
                onChange={(event) => changeFilters(event.target.value, filters.type)}
                className="h-10 rounded-md border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-700"
            >
                <option value="">All RPMs</option>
                {children}
            </select>
            <select
                aria-label="Filter by event type"
                value={filters.type}
                onChange={(event) => changeFilters(filters.rpm, event.target.value)}
                className="h-10 rounded-md border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-700"
            >
                <option value="">All event types</option>
                {typeOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button
                type="button"
                onClick={() => {
                    setDraft("");
                    changeFilters("", "", "");
                }}
                disabled={!filters.rpm && !filters.type && !draft}
                className="h-10 rounded-md border border-zinc-300 bg-white px-4 text-sm font-semibold hover:bg-zinc-50 disabled:opacity-50"
            >
                Clear filters
            </button>
            <button type="button" onClick={exportEvents}
                disabled={exporting || isPending || query !== search || !eventCount}
                className="ml-auto h-10 rounded-md border border-green-700 bg-white px-4 text-sm font-semibold text-green-800 hover:bg-green-50 disabled:opacity-50">
                {exporting ? "Exporting…" : "Export to Google Sheets"}
            </button>
            {exportResult?.url ? (
                <p role="status" className="w-full text-right text-sm">
                    <a href={exportResult.url} target="_blank" rel="noreferrer" className="font-semibold text-green-800 underline">Open exported sheet</a>
                </p>
            ) : null}
            {exportResult?.error ? (
                <p role="alert" className="w-full rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{exportResult.error}</p>
            ) : null}
        </div>
    );
}
