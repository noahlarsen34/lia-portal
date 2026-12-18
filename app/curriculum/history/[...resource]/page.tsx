import Link from "next/link";
import { notFound } from "next/navigation";
import { parse } from "node-html-parser";
import { requireAdmin } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";
import { getImportedCurriculumPage } from "@/utils/imported-curriculum";
import { getWordPressContent } from "@/utils/wordpress";
import { CurriculumLibrary } from "../../curriculum-library";
import { CurriculumPage } from "../../curriculum-page";
import { RestoreButton } from "../restore-button";

type Version = {
    id: number;
    kind: "baseline" | "publish" | "restore";
    author_name: string | null;
    created_at: string;
    restored_from: number | null;
};

function versionLabel(version: Version) {
    if (version.kind === "baseline") return "Published content at setup";
    if (version.kind === "restore") return `Version ${version.id} · Restored ${version.restored_from ? `version ${version.restored_from}` : "original curriculum"}`;
    return `Version ${version.id}`;
}

const timestamp = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
});

function parseId(value: string | undefined) {
    if (value === undefined || !/^\d+$/.test(value)) return null;
    const number = Number(value);
    return Number.isSafeInteger(number) ? number : null;
}

export default async function CurriculumHistoryPage({
    params,
    searchParams,
}: {
    params: Promise<{ resource: string[] }>;
    searchParams: Promise<{ version?: string; before?: string }>;
}) {
    await requireAdmin();

    const { resource } = await params;
    const query = await searchParams;
    const [type, id] = resource;
    const library = type === "library" && resource.length === 1;
    if (!library && (resource.length !== 2 || (type !== "page" && type !== "post") || !/^\d+$/.test(id ?? ""))) {
        notFound();
    }

    const pageKey = library ? "library" : `${type}:${id}`;
    const pageHref = library ? "/curriculum" : `/curriculum/${type}/${id}`;
    const historyHref = `/curriculum/history/${resource.join("/")}`;
    let pageTitle = "Resources and Curriculum";
    if (!library && (type === "page" || type === "post")) {
        const imported = getImportedCurriculumPage(id);
        const title = imported?.title ?? (await getWordPressContent(type, id))?.title.rendered;
        if (!title) notFound();
        pageTitle = parse(title).text;
    }

    const db = createAdminClient();
    const before = parseId(query.before);
    const selectedId = parseId(query.version);
    if (query.version !== undefined && selectedId === null) notFound();

    const versionList = db.from("curriculum_versions")
        .select("id, kind, author_name, created_at, restored_from")
        .eq("page_key", pageKey)
        .order("id", { ascending: false })
        .limit(21);
    const { data, error } = await (before ? versionList.lt("id", before) : versionList);
    if (error) {
        if (error.code !== "PGRST205" && error.code !== "42P01") throw error;
        return (
            <div className="mx-auto max-w-5xl">
                <Link href={pageHref} className="font-semibold text-[#c4122f]">Back to curriculum</Link>
                <h1 className="mt-4 text-2xl font-semibold">Version history</h1>
                <p className="mt-2 text-zinc-700">Apply the curriculum history migration to enable version history.</p>
            </div>
        );
    }

    const versions = (data as Version[]).slice(0, 20);
    const selectedVersion = selectedId ?? versions[0]?.id ?? 0;
    const preview = { snapshot: {} as Record<string, string>, previous: {} as Record<string, string> };
    let selectedLabel = "Original curriculum";

    if (selectedVersion > 0) {
        const [selected, previous] = await Promise.all([
            db.from("curriculum_versions").select("*").eq("page_key", pageKey).eq("id", selectedVersion).maybeSingle(),
            db.from("curriculum_versions").select("snapshot").eq("page_key", pageKey).lt("id", selectedVersion)
                .order("id", { ascending: false }).limit(1).maybeSingle(),
        ]);
        if (selected.error) throw selected.error;
        if (previous.error) throw previous.error;
        if (!selected.data) notFound();
        selectedLabel = versionLabel(selected.data);
        preview.snapshot = selected.data.snapshot;
        preview.previous = previous.data?.snapshot ?? {};
    }

    function versionHref(version: number) {
        return `${historyHref}?version=${version}${before ? `&before=${before}` : ""}`;
    }

    return (
        <main className="mx-auto max-w-7xl">
            <Link href={pageHref} className="text-sm font-semibold text-[#c4122f] underline">Back to curriculum</Link>
            <h1 className="mt-3 text-3xl font-semibold">Version history</h1>
            <p className="mt-1 text-zinc-700">{pageTitle}</p>
            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
                <nav aria-label="Curriculum versions" className="rounded-md border border-zinc-200 bg-white p-3">
                    {versions.map((version) => (
                        <Link key={version.id} href={versionHref(version.id)} aria-current={selectedVersion === version.id ? "page" : undefined}
                            className="block rounded-md p-3 text-sm hover:bg-red-50 aria-[current=page]:bg-red-50">
                            <span className="block font-semibold">{versionLabel(version)}</span>
                            <span className="block text-zinc-600">{timestamp.format(new Date(version.created_at))} ET</span>
                            {version.author_name && <span className="block text-zinc-600">{version.author_name}</span>}
                        </Link>
                    ))}
                    <Link href={versionHref(0)} aria-current={selectedVersion === 0 ? "page" : undefined}
                        className="block rounded-md p-3 text-sm font-semibold hover:bg-red-50 aria-[current=page]:bg-red-50">
                        Original curriculum
                    </Link>
                    <div className="flex flex-wrap gap-3 px-3 pt-2 text-sm">
                        {before && <Link href={historyHref} className="text-[#c4122f] underline">Latest versions</Link>}
                        {data.length > versions.length && (
                            <Link href={`${historyHref}?before=${versions.at(-1)?.id}`} className="text-[#c4122f] underline">Older versions</Link>
                        )}
                    </div>
                </nav>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white p-4">
                        <div>
                            <h2 className="font-semibold">{selectedLabel}</h2>
                            <p className="text-sm text-zinc-600">Read-only preview</p>
                        </div>
                        <RestoreButton key={selectedVersion} pageKey={pageKey} version={selectedVersion} label={selectedLabel} pageTitle={pageTitle} />
                    </div>
                    {library
                        ? <CurriculumLibrary staff preview={preview} />
                        : <CurriculumPage staff preview={preview} params={Promise.resolve({ type, id })} />}
                </div>
            </div>
        </main>
    );
}
