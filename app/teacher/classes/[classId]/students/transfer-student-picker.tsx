"use client";

import { useState } from "react";

export function TransferStudentPicker({ students }: {
    students: { id: string; name: string }[];
}) {
    const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
    const selectedCount = students.filter(({ id }) => selectedIds.has(id)).length;
    const allSelected = selectedCount === students.length;

    return (
        <fieldset className="min-w-0">
            <legend className="font-medium text-zinc-800">Students to transfer</legend>
            <div className="my-2 flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-[#a70d25] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c4122f]"
                    onClick={() => setSelectedIds(new Set(allSelected ? [] : students.map(({ id }) => id)))}
                >
                    {allSelected ? "Clear selection" : "Select all"}
                </button>
                <span role="status" className="text-zinc-600">
                    {selectedCount} of {students.length} selected
                </span>
            </div>
            <div className="grid max-h-48 gap-1 overflow-y-auto rounded-md border border-zinc-200 bg-zinc-50 p-2 sm:grid-cols-2">
                {students.map(({ id, name }) => (
                    <label key={id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-white">
                        <input
                            type="checkbox"
                            name="enrollment_id"
                            value={id}
                            checked={selectedIds.has(id)}
                            className="size-4 shrink-0 accent-[#c4122f]"
                            onChange={(event) => {
                                const checked = event.currentTarget.checked;
                                setSelectedIds((previous) => {
                                    const next = new Set(previous);
                                    if (checked) next.add(id);
                                    else next.delete(id);
                                    return next;
                                });
                            }}
                        />
                        <span className="break-words [overflow-wrap:anywhere]">{name}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
