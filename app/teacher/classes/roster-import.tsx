"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { readRosterColumns, rosterColumns, rosterLimit, type RosterReview, type RosterRow } from "@/utils/roster-import";
import { importExistingClassRoster, previewClassRoster } from "./roster-import-actions";

const outcomes: Record<string, string> = {
    new: "Create student",
    match: "Reuse student",
    enrolled: "Already enrolled",
    ambiguous: "Ambiguous match. Verify the email or remove this row.",
    removed: "Previously removed from this class. Restore or transfer separately.",
};

export function RosterImport({ classId = null }: { classId?: string | null }) {
    const router = useRouter();
    const fileInput = useRef<HTMLInputElement>(null);
    const selection = useRef(0);
    const [rows, setRows] = useState<RosterRow[]>([]);
    const [review, setReview] = useState<RosterReview[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [pending, setPending] = useState(false);
    const [attached, setAttached] = useState(false);
    const [notice, setNotice] = useState("");
    const ready = rows.length > 0 && review.length === rows.length && !errors.length && !pending &&
        review.every(({ outcome }) => ["new", "match", "enrolled"].includes(outcome));

    function clear() {
        selection.current++;
        if (fileInput.current) fileInput.current.value = "";
        setAttached(false);
        setRows([]);
        setReview([]);
        setErrors([]);
        setPending(false);
    }

    async function loadFile(file: File) {
        const attempt = ++selection.current;
        setAttached(true);
        setPending(true);
        setNotice("");
        setRows([]);
        setReview([]);
        setErrors([]);
        try {
            if (file.size > 2 * 1024 * 1024) throw new Error("Choose a file smaller than 2 MB.");
            let cells: unknown[][];
            if (/\.xlsx$/i.test(file.name)) {
                const { readSheet } = await import("read-excel-file/browser");
                cells = await readSheet(file);
            } else if (/\.csv$/i.test(file.name)) {
                const { default: Papa } = await import("papaparse");
                const parsed = Papa.parse<string[]>(await file.text(), { delimiter: ",", preview: rosterLimit + 2 });
                if (parsed.errors.length) throw new Error("Could not read this CSV. Check its formatting and try again.");
                cells = parsed.data;
                if (parsed.meta.truncated) throw new Error(`Include at most ${rosterLimit} student rows.`);
            } else {
                throw new Error("Choose a CSV or Excel (.xlsx) file.");
            }
            const parsed = readRosterColumns(cells);
            if (attempt !== selection.current) return;
            setRows(parsed.rows);
            if (parsed.errors.length) {
                setErrors(parsed.errors);
                return;
            }
            const result = await previewClassRoster(classId, parsed.rows);
            if (attempt !== selection.current) return;
            if (result.rows) setReview(result.rows);
            else setErrors([result.error ?? "Could not preview the roster."]);
        } catch (error) {
            if (attempt === selection.current) setErrors([error instanceof Error ? error.message : "Could not read the roster."]);
        } finally {
            if (attempt === selection.current) setPending(false);
        }
    }

    async function importRows() {
        if (!classId || !ready) return;
        setPending(true);
        try {
            const result = await importExistingClassRoster(classId, rows);
            if (!result.rows) {
                setErrors([result.error ?? "Could not import the roster."]);
                return;
            }
            const added = result.rows.filter(({ outcome }) => outcome !== "enrolled").length;
            clear();
            setNotice(`${added} added. ${result.rows.length - added} already enrolled.`);
            router.refresh();
        } catch {
            setErrors(["Could not import the roster. Try again."]);
        } finally {
            setPending(false);
        }
    }

    return (
        <fieldset className="min-w-0 space-y-3 rounded-md border border-zinc-200 bg-zinc-50 p-4">
            <legend className="px-2 text-sm font-semibold text-[#c4122f]">Import student roster</legend>
            <p className="text-sm text-zinc-600">Upload a CSV or Excel file with up to {rosterLimit} students. Include first and last names and use school emails to match existing records. Grade is optional. New enrollments start at Tier 1.</p>
            <div className="flex flex-wrap items-center gap-3 text-sm">
                <a download="lia-roster-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(rosterColumns.join(",") + "\r\n")}`} className="font-semibold text-[#c4122f] underline">Download CSV template</a>
                <input ref={fileInput} type="file" accept=".csv,.xlsx" aria-label="Student roster file" disabled={pending}
                    onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void loadFile(file); }} />
                {attached ? <button type="button" onClick={clear} disabled={pending} className="font-semibold underline">Remove file</button> : null}
            </div>
            {!classId && attached ? <input type="hidden" name="roster_import" value={ready ? JSON.stringify(rows) : "invalid"} /> : null}
            {pending ? <p role="status" className="text-sm">Processing roster…</p> : null}
            {notice ? <p role="status" className="text-sm text-green-800">{notice}</p> : null}
            {errors.length ? <ul role="alert" className="max-h-40 list-disc space-y-1 overflow-auto rounded border border-red-200 bg-red-50 p-3 pl-7 text-sm text-red-800">
                {errors.map((error, index) => <li key={index}>{error}</li>)}
            </ul> : null}
            {review.length ? (
                <div className="max-h-72 overflow-auto rounded border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="sticky top-0 bg-zinc-100"><tr>{["Row", "Uploaded name", "Email", "Grade", "Import result"].map((heading) => <th key={heading} scope="col" className="p-2">{heading}</th>)}</tr></thead>
                        <tbody className="divide-y divide-zinc-100">
                            {rows.map((row, index) => (
                                <tr key={index}>
                                    <td className="p-2">{row.line}</td>
                                    <td className="p-2">
                                        {row.first_name} {row.last_name}
                                        {review[index].savedName ? (
                                            <p className="mt-1 text-xs text-amber-800">
                                                Email matches <strong>{review[index].savedName}</strong>. Check the email before importing. The saved name will be used.
                                            </p>
                                        ) : null}
                                    </td>
                                    <td className="p-2">{row.email || "—"}</td><td className="p-2">{row.grade_level || "—"}</td>
                                    <td className="p-2">
                                        {outcomes[review[index].outcome]}
                                        {review[index].elsewhere ? <p className="text-xs text-amber-800">Enrolled in another class. Use Transfers to move the student.</p> : null}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : null}
            {review.length && !ready && !pending && !errors.length ? <p role="alert" className="text-sm text-red-800">Resolve the flagged rows and upload the corrected file.</p> : null}
            {classId && attached ? <button type="button" disabled={!ready} onClick={importRows} className="rounded-md bg-[#c4122f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Import students</button> : null}
        </fieldset>
    );
}
