"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CurriculumField } from "@/utils/curriculum-fields";
import { saveCurriculum } from "./actions";

export function CurriculumEditor({ pageKey, fields }: { pageKey: string; fields: CurriculumField[] }) {
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    const [saved, setSaved] = useState(false);
    const [reviewing, setReviewing] = useState(false);
    const [draft, setDraft] = useState<Record<string, string>>({});

    const sections = new Map<string, CurriculumField[]>();
    for (const field of fields) {
        const sectionFields = sections.get(field.section.id);
        if (sectionFields) sectionFields.push(field);
        else sections.set(field.section.id, [field]);
    }
    const changedFields = fields.filter(({ key, value }) => draft[key] !== undefined && draft[key] !== value);

    function startEditing() {
        setDraft({});
        setError(undefined);
        setSaved(false);
        setReviewing(false);
        setEditing(true);
    }

    async function publish() {
        const changes = Object.fromEntries(changedFields.map(({ key, kind }) => [
            key, kind === "link" ? draft[key].trim() : draft[key],
        ]));
        setPending(true);
        setError(undefined);
        try {
            const failure = await saveCurriculum(pageKey, changes);
            if (failure) {
                setError(failure);
                return;
            }
            setEditing(false);
            setSaved(true);
            router.refresh();
        } catch {
            setError("Could not save curriculum changes. Please try again.");
        } finally {
            setPending(false);
        }
    }

    const button = "rounded-md bg-[#c4122f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#a70d25] disabled:opacity-50";
    const input = "w-full rounded-md border border-zinc-300 px-3 py-2 font-normal";

    if (!editing) {
        return (
            <div className="my-4 flex items-center justify-end gap-3">
                {saved && <p role="status" className="text-sm text-green-800">Curriculum updated.</p>}
                <button className={button} type="button" onClick={startEditing}>Edit curriculum</button>
            </div>
        );
    }

    return (
        <section className="my-4 rounded-md border border-red-100 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">{reviewing ? "Review curriculum changes" : "Edit curriculum"}</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-600">
                {reviewing ? "Compare your edits with the published page before publishing." : "Open the section you want to edit."}
            </p>
            <fieldset disabled={pending} className="grid gap-3">
                {reviewing ? (
                    <div className="grid gap-3">
                        {changedFields.map(({ key, label, section, value }) => (
                            <div key={key} className="rounded-md border border-zinc-200 p-3">
                                <h3 className="text-sm font-semibold">{section.title} · {label}</h3>
                                <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                                    <div><dt className="font-medium">Published</dt><dd className="whitespace-pre-wrap break-all">{value || "Empty"}</dd></div>
                                    <div><dt className="font-medium">Proposed</dt><dd className="whitespace-pre-wrap break-all">{draft[key] || "Empty"}</dd></div>
                                </dl>
                            </div>
                        ))}
                    </div>
                ) : (
                    Array.from(sections).map(([id, items], index) => (
                        <details key={id} className="rounded-md border border-zinc-200" open={index === 0 || undefined}>
                            <summary className="cursor-pointer rounded-md bg-zinc-50 px-4 py-3 text-sm font-semibold">
                                {items[0].section.title}
                            </summary>
                            <div className="grid gap-4 p-4">
                                {items.map(({ key, kind, label, value, original }) => {
                                    const current = draft[key] ?? value;
                                    const change = (text: string) => setDraft((previous) => ({ ...previous, [key]: text }));
                                    return (
                                        <div key={key}>
                                            <label className="grid gap-1 text-sm font-semibold text-zinc-800">
                                                {kind === "link" ? `Link URL · ${label}` : label}
                                                {kind === "text" && Math.max(value.length, original.length) > 100 ? (
                                                    <textarea value={current} onChange={(event) => change(event.target.value)} rows={3} maxLength={10000} className={input} />
                                                ) : (
                                                    <input value={current} onChange={(event) => change(event.target.value)} maxLength={10000} className={input} />
                                                )}
                                            </label>
                                            {current !== original && (
                                                <button type="button" onClick={() => change(original)} className="mt-1 text-sm font-medium text-[#a70d25] underline">
                                                    Reset to original
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </details>
                    ))
                )}
                {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
                <div className="flex gap-3">
                    {reviewing ? (
                        <button className={button} type="button" onClick={publish}>{pending ? "Publishing…" : "Publish changes"}</button>
                    ) : (
                        <button className={button} type="button" disabled={!changedFields.length} onClick={() => setReviewing(true)}>Review changes</button>
                    )}
                    <button className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold" type="button" onClick={() => {
                        if (reviewing) {
                            setError(undefined);
                            setReviewing(false);
                        } else setEditing(false);
                    }}>{reviewing ? "Back to editing" : "Cancel"}</button>
                </div>
            </fieldset>
        </section>
    );
}
