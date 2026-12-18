"use client";

import { useRef, useState, type ReactNode, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import type { CurriculumField } from "@/utils/curriculum-fields";
import { saveCurriculum } from "./actions";

export function InlineCurriculumEditor({ pageKey, fields, children, structured = false }: {
    pageKey: string;
    fields: CurriculumField[];
    children: ReactNode;
    structured?: boolean;
}) {
    const router = useRouter();
    const content = useRef<HTMLDivElement>(null);
    const [editing, setEditing] = useState(false);
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const [link, setLink] = useState<{ node: HTMLAnchorElement; field: CurriculumField; labels: HTMLElement[]; url: string; left: number; top: number }>();
    const [selection, setSelection] = useState<{
        button: HTMLElement;
        items: { field: CurriculumField; value: string }[];
    }>();
    const linkDraft = useRef<Record<string, string>>({});

    function setEditable(enabled: boolean) {
        for (const node of content.current?.querySelectorAll<HTMLElement>("[data-curriculum-text]") ?? []) {
            if (enabled && !node.closest("a, summary") && (!structured || !node.closest("[data-curriculum-group]"))) {
                node.setAttribute("contenteditable", "plaintext-only");
                node.setAttribute("spellcheck", "true");
            } else {
                node.removeAttribute("contenteditable");
                node.removeAttribute("spellcheck");
            }
        }
        setEditing(enabled);
        setLink(undefined);
        setSelection(undefined);
    }

    function cancel() {
        const originals = new Map(fields.map((field) => [field.key, field.value]));
        for (const node of content.current?.querySelectorAll<HTMLElement>("[data-curriculum-text]") ?? []) {
            const value = originals.get(node.dataset.curriculumText ?? "");
            if (value !== undefined) node.textContent = value;
        }
        linkDraft.current = {};
        setError("");
        setEditable(false);
    }

    function editLink(event: MouseEvent<HTMLDivElement>) {
        if (!editing || !(event.target instanceof Element)) return;
        const button = event.target.closest<HTMLElement>("[data-curriculum-edit]");
        if (button) {
            event.preventDefault();
            const group = button.closest("[data-curriculum-group]");
            if (!group) return;
            const nodes = new Map(Array.from(group.querySelectorAll<HTMLElement>("[data-curriculum-text]"))
                .filter((node) => node.closest("[data-curriculum-group]") === group)
                .map((node) => [node.dataset.curriculumText, node]));
            const elements = fields.flatMap((field) => {
                const node = nodes.get(field.key);
                if (node) return [{ field, value: node.textContent ?? "" }];
                return [];
            });
            const linkId = group.getAttribute("data-curriculum-url");
            const url = fields.find(({ id, kind }) => id === linkId && kind === "link");
            setSelection({
                button,
                items: url ? [...elements, { field: url, value: linkDraft.current[url.key] ?? url.value }] : elements,
            });
            return;
        }
        if (structured) return;
        const node = event.target.closest<HTMLAnchorElement>("a");
        if (!node) {
            setLink(undefined);
            return;
        }
        event.preventDefault();
        const field = fields.find(({ key }) => key === node.dataset.curriculumLink);
        if (!field) return;
        const labels = Array.from(node.querySelectorAll<HTMLElement>("[data-curriculum-text]"));
        const rect = node.getBoundingClientRect();
        setLink({
            node, field, labels,
            url: linkDraft.current[field.key] ?? field.value,
            left: Math.max(8, Math.min(rect.left, window.innerWidth - 376)),
            top: Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 290)),
        });
    }

    async function publish() {
        const changes = { ...linkDraft.current };
        const values = new Map(fields.map((field) => [field.key, field.value]));
        for (const node of content.current?.querySelectorAll<HTMLElement>("[data-curriculum-text]") ?? []) {
            const key = node.dataset.curriculumText;
            const value = node.textContent ?? "";
            if (key && values.get(key) !== value) changes[key] = value;
        }
        if (!Object.keys(changes).length) {
            setEditable(false);
            return;
        }

        setPending(true);
        setError("");
        setLink(undefined);
        setSelection(undefined);
        try {
            const failure = await saveCurriculum(pageKey, changes);
            if (failure) {
                setError(failure);
                return;
            }
            linkDraft.current = {};
            setEditable(false);
            setNotice("Curriculum updated.");
            router.refresh();
        } catch {
            setError("Could not publish curriculum changes. Please try again.");
        } finally {
            setPending(false);
        }
    }

    const primary = "rounded-md bg-[#c4122f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
    const secondary = "rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold";

    return (
        <>
            {editing ? (
                <div className="sticky top-0 z-20 my-4 flex flex-wrap items-center gap-3 rounded-md border border-red-100 bg-white p-3 shadow-sm">
                    <p className="mr-auto text-sm text-zinc-700" role="status">
                        {structured ? "Click text to edit it, or use the pencil buttons for cards, titles, and links." : "Click text to type in place, or click a link to edit its label and URL."}
                    </p>
                    <button type="button" className={secondary} onClick={cancel} disabled={pending}>Cancel</button>
                    <button type="button" className={primary} onClick={publish} disabled={pending || Boolean(selection || link)}>{pending ? "Publishing…" : "Publish"}</button>
                    {error && <p role="alert" className="w-full text-sm text-red-800">{error}</p>}
                </div>
            ) : (
                <div className="my-4 flex items-center justify-end gap-3">
                    {notice && <p className="text-sm text-zinc-700" role="status">{notice}</p>}
                    <button type="button" className={primary} onClick={() => {
                        setNotice("");
                        setEditable(true);
                    }}>Edit curriculum</button>
                </div>
            )}
            <div
                ref={content}
                inert={pending}
                className={editing ? "[&_[data-curriculum-edit]]:inline-flex [&_[data-curriculum-text]]:min-w-2 [&_[data-curriculum-text]:empty]:inline-block [&_[data-curriculum-text]:hover]:bg-amber-100 [&_[contenteditable]:focus]:bg-amber-100 [&_[contenteditable]:focus]:outline [&_[contenteditable]:focus]:outline-amber-400" : undefined}
                onClick={editLink}
                onAuxClick={(event) => { if (editing && !structured) event.preventDefault(); }}
                onKeyDown={(event) => {
                    if (editing && event.key === "Enter" && event.target instanceof HTMLElement && event.target.isContentEditable) event.preventDefault();
                }}
            >
                {children}
            </div>
            {selection && (
                <form
                    aria-label="Edit curriculum item"
                    className="fixed bottom-4 right-4 z-50 grid max-h-[70vh] w-[min(26rem,calc(100vw-2rem))] gap-3 overflow-auto rounded-md border border-zinc-300 bg-white p-4 shadow-xl"
                    key={selection.items[0]?.field.key}
                    onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        for (const { field } of selection.items) {
                            const value = String(data.get(field.key) ?? "");
                            const node = content.current?.querySelector<HTMLElement>(`[data-curriculum-text="${field.key}"]`);
                            if (node) node.textContent = value;
                            else if (value.trim() === field.value) delete linkDraft.current[field.key];
                            else linkDraft.current[field.key] = value.trim();
                        }
                        selection.button.focus();
                        setSelection(undefined);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Escape") {
                            selection.button.focus();
                            setSelection(undefined);
                        }
                    }}
                >
                    {selection.items.map(({ field, value }, index) => (
                        <label key={field.key} className="grid gap-1 text-sm font-medium">
                            {field.kind === "link" ? "Link URL" : field.label}
                            {field.kind === "text" && value.length > 100 ? (
                                <textarea autoFocus={index === 0} name={field.key} maxLength={10000} defaultValue={value} rows={3} className="rounded-md border border-zinc-300 p-2" />
                            ) : (
                                <input autoFocus={index === 0} name={field.key} maxLength={10000} defaultValue={value} className="rounded-md border border-zinc-300 p-2" />
                            )}
                        </label>
                    ))}
                    <div className="flex justify-end gap-2">
                        <button type="button" className={secondary} onClick={() => {
                            selection.button.focus();
                            setSelection(undefined);
                        }}>Cancel</button>
                        <button type="submit" className={primary}>Apply</button>
                    </div>
                </form>
            )}
            {link && (
                <form
                    key={link.field.key}
                    aria-label="Edit curriculum link"
                    style={{ left: link.left, top: link.top }}
                    className="fixed z-50 grid max-h-[70vh] w-[min(23rem,calc(100vw-1rem))] gap-3 overflow-auto rounded-md border border-zinc-300 bg-white p-4 shadow-xl"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        for (const [index, node] of link.labels.entries()) {
                            node.textContent = String(data.get(`label-${index}`) ?? "");
                        }
                        const url = String(data.get("url") ?? "").trim();
                        if (url === link.field.value) delete linkDraft.current[link.field.key];
                        else linkDraft.current[link.field.key] = url;
                        setLink(undefined);
                        link.node.focus();
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Escape") {
                            setLink(undefined);
                            link.node.focus();
                        }
                    }}
                >
                    {link.labels.map((node, index) => (
                        <label key={node.dataset.curriculumText} className="grid gap-1 text-sm font-medium">
                            {link.labels.length === 1 ? "Link label" : `Link label · Part ${index + 1}`}
                            <input name={`label-${index}`} maxLength={10000} defaultValue={node.textContent ?? ""} className="rounded-md border border-zinc-300 p-2" />
                        </label>
                    ))}
                    <label className="grid gap-1 text-sm font-medium">
                        Link URL
                        <input autoFocus name="url" maxLength={10000} defaultValue={link.url} className="rounded-md border border-zinc-300 p-2" />
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" className={secondary} onClick={() => setLink(undefined)}>Cancel</button>
                        <button type="submit" className={primary}>Apply link</button>
                    </div>
                </form>
            )}
        </>
    );
}
