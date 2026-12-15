"use client";

import { Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { exportStudents } from "./export-actions";
import type { FilterKey, StudentFilters } from "./data";

const selectClass = "h-10 w-full rounded-md border border-zinc-200 bg-white px-4 text-sm outline-none hover:bg-red-50 focus:border-[#c8102e] focus:ring-4 focus:ring-red-100";
const allLabels: Record<FilterKey, string> = {
    state: "All States", region: "All Regions", rpm: "All RPMs", school: "All Schools",
    year: "All School Years", committee: "All Committees",
    leadership: "All Leadership Roles", status: "All Enrollment Statuses",
};

export function StudentControls({ filters, controls, count, total, regionsByState }: {
    filters: StudentFilters;
    controls: { key: FilterKey; label: string; options: { value: string; label: string }[] }[];
    count: number;
    total: number;
    regionsByState: Record<string, string[]>;
}) {
    const router = useRouter();
    const [navigating, startTransition] = useTransition();
    const [selected, setSelected] = useOptimistic(filters);
    const [draft, setDraft] = useState(filters.search ?? "");
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [exporting, setExporting] = useState(false);
    const [result, setResult] = useState<{ url?: string; error?: string } | null>(null);
    const state = selected.state ?? "";

    useEffect(() => {
        function restoreSearch() {
            clearTimeout(timer.current);
            setDraft(new URLSearchParams(window.location.search).get("search") ?? "");
        }
        window.addEventListener("popstate", restoreSearch);
        return () => {
            clearTimeout(timer.current);
            window.removeEventListener("popstate", restoreSearch);
        };
    }, []);

    function apply(next: StudentFilters) {
        clearTimeout(timer.current);
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(next)) {
            if (key !== "page" && value?.trim()) params.set(key, value.trim());
        }
        setResult(null);
        startTransition(() => {
            setSelected(next);
            router.replace(params.size ? `/students?${params}` : "/students", { scroll: false });
        });
    }

    async function exportSheet() {
        setExporting(true);
        setResult(null);
        try {
            setResult(await exportStudents(filters));
        } catch {
            setResult({ error: "Could not export students to Google Sheets." });
        } finally {
            setExporting(false);
        }
    }

    return (
        <div className="border-b border-zinc-200 p-6">
            <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="Student filters" aria-busy={navigating}>
                <input type="search" aria-label="Search students" value={draft} maxLength={200} placeholder="Search students..."
                    className="h-10 w-full rounded-md border border-zinc-200 px-3 text-sm outline-none focus:border-[#c8102e] focus:ring-4 focus:ring-red-100"
                    onChange={(event) => {
                        const search = event.currentTarget.value;
                        setDraft(search);
                        clearTimeout(timer.current);
                        timer.current = setTimeout(() => apply({ ...selected, search }), 300);
                    }}
                />
                {controls.filter(({ key }) => key !== "region" || Object.hasOwn(regionsByState, state)).map(({ key, label, options }) => (
                    <select key={key} aria-label={label} value={selected[key] ?? ""} className={selectClass}
                        onChange={(event) => apply({ ...selected, search: draft, [key]: event.currentTarget.value,
                            ...(key === "state" ? { region: "" } : {}) })}>
                        <option value="">{allLabels[key]}</option>
                        {(key === "region" ? regionsByState[state].map((region) => ({ value: region, label: region })) : options)
                            .map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                ))}
                <button type="button" onClick={() => { setDraft(""); apply({}); }}
                    disabled={!draft && !Object.entries(selected).some(([key, value]) => key !== "page" && value)}
                    className="h-10 w-full rounded-md border border-zinc-200 px-4 text-sm font-medium text-zinc-700 hover:bg-red-50 hover:text-[#c8102e] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-zinc-700">
                    Clear
                </button>
            </div>
            <div className="flex flex-col gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-zinc-500" role="status">Showing {count.toLocaleString()} of {total.toLocaleString()} students</p>
                <button type="button" onClick={exportSheet} disabled={exporting || navigating || draft.trim() !== (filters.search ?? "") || !count}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#c8102e] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a70d25] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                    <Download className="h-4 w-4" aria-hidden />
                    {exporting ? "Exporting..." : "Google Sheet"}
                </button>
            </div>
            {result?.url ? <p role="status" className="mt-3 text-right text-sm"><a href={result.url} target="_blank" rel="noreferrer" className="font-semibold text-green-800 underline">Open exported sheet</a></p> : null}
            {result?.error ? <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">{result.error}</p> : null}
        </div>
    );
}
