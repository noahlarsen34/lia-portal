import type { CurriculumField } from "@/utils/curriculum-fields";

export type CurriculumPreview = {
    snapshot: Record<string, string>;
    previous: Record<string, string>;
};

export function CurriculumVersionDetails({ preview, fields }: { preview: CurriculumPreview; fields: CurriculumField[] }) {
    const metadata = new Map(fields.map((field) => [field.key, field]));
    const keys = new Set([...Object.keys(preview.previous), ...Object.keys(preview.snapshot)]);
    const changed = Array.from(keys).flatMap((key) => {
        const field = metadata.get(key);
        const original = field?.original ?? "Original curriculum";
        const before = preview.previous[key] ?? original;
        const after = preview.snapshot[key] ?? original;
        return before === after ? [] : [{ key, field, before, after }];
    });

    return (
        <section className="mt-6 rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Changes in this version</h2>
            {changed.length ? (
                <ul className="mt-3 divide-y divide-zinc-200">
                    {changed.map(({ key, field, before, after }) => (
                        <li key={key} className="py-3">
                            <p className="text-sm font-semibold">{field ? `${field.section.title} · ${field.label}` : "Earlier curriculum field"}</p>
                            <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                                <div><dt className="font-medium">Before</dt><dd className="whitespace-pre-wrap break-words">{before || "Empty"}</dd></div>
                                <div><dt className="font-medium">After</dt><dd className="whitespace-pre-wrap break-words">{after || "Empty"}</dd></div>
                            </dl>
                        </li>
                    ))}
                </ul>
            ) : <p className="mt-2 text-sm text-zinc-600">No field changes to display.</p>}
        </section>
    );
}
