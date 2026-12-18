import { CurriculumVersionDetails, type CurriculumPreview } from "./version-details";
import { createCurriculumFields } from "@/utils/curriculum-fields";
import { loadCurriculumEdits } from "@/utils/load-curriculum-edits";
import { InlineCurriculumEditor } from "./inline-curriculum-editor";
import { InlineEditButton } from "./inline-controls";
import Link from "next/link";
import {
    BookOpen,
    Building2,
    ExternalLink,
    FileText,
    FolderOpen,
    GraduationCap,
    Sparkles,
    Users,
    Video,
    type LucideIcon,
} from "lucide-react";
import { requireAdmin, requireClassViewer, requireStaff } from "@/utils/role-guards";
import { curriculumTabs } from "@/utils/curriculum-links";
import {
    canViewCurriculumSection,
    type CurriculumSectionKey,
} from '@/utils/teacher-curriculum-access';

const curriculumIcons: Record<string, LucideIcon> = {
    elementary: BookOpen,
    "high-school": GraduationCap,
    "middle-school": Building2,
    "lia-docs": FileText,
    "by-teachers": Users,
    "video-library": Video,
};

export async function CurriculumLibrary({ staff = false, preview }: { staff?: boolean; preview?: CurriculumPreview }) {
    const { supabase, profile } = await (preview ? requireAdmin() : staff ? requireStaff() : requireClassViewer());

    let programLevel: string | null = null;

    if (profile.role === "teacher") {
        const { data: teacher, error: teacherError } = await supabase
            .from("teachers")
            .select("program_level")
            .eq("profile_id", profile.id)
            .maybeSingle();
        
        if (teacherError) {
            throw new Error(
                `Unable to load teacher curriculum access: ${teacherError.message}`,
            );
        }

        programLevel = teacher?.program_level ?? null;
    }

    const visibleCurriculumTabs =
        profile.role !== "teacher"
            ? curriculumTabs
            : curriculumTabs.filter((section) =>
                canViewCurriculumSection(
                    programLevel,
                    section.key as CurriculumSectionKey,
                ),
            );

    const pageKey = "library";
    const editable = staff && profile.role === "admin" && !preview;
    const { fields, field, link } = createCurriculumFields(
        preview ? new Map(Object.entries(preview.snapshot)) : await loadCurriculumEdits(pageKey),
        staff,
        editable || Boolean(preview),
    );

    const featured = { id: "featured", title: "Featured resources" };
    const institutes = { id: "institutes", title: "Educator Institutes" };
    const theme = { id: "theme", title: "Rooted & Rising" };
    const libraryHeading = { id: "library", title: "Curriculum library" };

    function text(...args: Parameters<typeof field>) {
        const value = field(...args);
        return editable ? <span data-curriculum-text={fields.at(-1)?.key}>{value}</span> : value;
    }

    const library = (
        <div className="mx-auto max-w-7xl">
            <section className="rounded-md border border-red-100 bg-white p-5 shadow-sm sm:p-6">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#c4122f]">
                    {text("eyebrow", "Heading label", "Educator Resources")}
                </p>

                <h1 className="mt-2 text-3xl font-semibold">
                    {text("title", "Page title", "Resources and Curriculum")}
                </h1>

                <p className="mt-1 text-sm text-zinc-600">
                    {text("description", "Page description", "Access Educator Institute materials, LIA curriculum, videos, documents, and other educator resources.")}
                </p>
            </section>

            <section className="mt-7">
                <div className="mb-3">
                    <h2 className="text-lg font-semibold text-zinc-950">
                        {text("featured-title", "Featured section title", "Featured resources", featured)}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                        {text("featured-description", "Featured section description", "Timely materials and frequently used educator resources.", featured)}
                    </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <div className="relative" data-curriculum-group="" data-curriculum-url="institutes-url">
                        <a
                            href={link("institutes-url", "Educator Institutes", "https://drive.google.com/drive/folders/1S8rQZDsxet7PphIUIlZWwdDWT5Yhv6qy?usp=sharing", institutes) || undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex h-full flex-col rounded-xl border border-red-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-red-300 hover:shadow-md sm:p-6"
                        >
                            <div className="flex items-start gap-4">
                                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#c4122f] ring-1 ring-red-100">
                                    <FolderOpen className="h-6 w-6" aria-hidden="true" />
                                </span>

                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-xl font-semibold text-zinc-950">
                                            {text("institutes-title", "Educator Institutes title", "Educator Institutes", institutes)}
                                        </h3>
                                        <span className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#c4122f]">
                                            {text("institutes-badge", "Educator Institutes badge", "Featured", institutes)}
                                        </span>
                                    </div>
                                    <p className="mt-2 text-sm leading-6 text-zinc-600">
                                        {text("institutes-description", "Educator Institutes description", "Presentations, training materials, and resources from LIA Educator Institutes.", institutes)}
                                    </p>
                                </div>
                            </div>

                            <span className="mt-6 inline-flex h-10 w-fit items-center justify-center gap-2 rounded-md bg-[#c4122f] px-4 text-sm font-semibold text-white transition group-hover:bg-[#a70d25]">
                                {text("institutes-button", "Educator Institutes button", "View materials", institutes)}
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </span>
                        </a>
                        {editable && <InlineEditButton label="Educator Institutes" />}
                    </div>

                    <div className="relative" data-curriculum-group="" data-curriculum-url="theme-url">
                        <a
                            href={link("theme-url", "Theme logos", "https://drive.google.com/drive/folders/1hzgsgxZHXSIWyrCg2erfAfcwm147cSpj", theme) || undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex h-full flex-col rounded-xl border border-red-200 bg-gradient-to-br from-white to-red-50/70 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#c4122f] hover:shadow-md sm:p-6"
                        >
                            <div className="flex items-start gap-4">
                                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-[#c4122f] text-white shadow-sm">
                                    <Sparkles className="h-6 w-6" aria-hidden="true" />
                                </span>

                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-xl font-semibold text-zinc-950">
                                            {text("theme-title", "Theme title", "Rooted & Rising", theme)}
                                        </h3>
                                            <span className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#c4122f]">
                                            {text("theme-badge", "Theme badge", "2026–2027 Theme", theme)}
                                        </span>
                                    </div>
                                    <p className="mt-2 text-sm leading-6 text-zinc-600">
                                        {text("theme-description", "Theme description", "Download the official theme logos for classroom, school, and event materials.", theme)}
                                    </p>
                                </div>
                            </div>

                            <span className="mt-6 inline-flex h-10 w-fit items-center justify-center gap-2 rounded-md bg-[#c4122f] px-4 text-sm font-semibold text-white transition group-hover:bg-[#a70d25]">
                                {text("theme-button", "Theme button", "View theme logos", theme)}
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </span>
                        </a>
                        {editable && <InlineEditButton label="Rooted &amp; Rising" />}
                    </div>
                </div>
            </section>

            <section className="mt-8">
                <div className="mb-3">
                    <h2 className="text-lg font-semibold text-zinc-950">
                        {text("library-title", "Library heading", "Curriculum library", libraryHeading)}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                        {text("library-description", "Library description", "Browse curriculum, documents, videos, and shared materials.", libraryHeading)}
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleCurriculumTabs.map((section) => {
                    const Icon = curriculumIcons[section.key] ?? FolderOpen;
                    const editorSection = { id: section.key, title: section.label };
                    const originalHref =
                        "href" in section
                            ? section.href
                            : section.source.type === "page"
                            ? `/teacher/resources/page/${section.source.id}`
                            : null;
                    const href = originalHref ? link(section.key, section.label, originalHref, editorSection) : null;
                    const isReady = Boolean(href);
                    const isExternal = href?.startsWith("http");

                    const content = (
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <div className="flex items-center gap-3">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-red-50 text-[#c4122f] ring-1 ring-red-100">
                                        <Icon size={21} strokeWidth={2.2} aria-hidden />
                                    </span>
                                    <h2 className="text-lg font-semibold text-zinc-950">
                                        {text(`${section.key}-label`, `${section.label} title`, section.label, editorSection)}
                                    </h2>
                                </div>
                                <p className="mt-2 text-sm leading-6 text-zinc-600">
                                    {text(`${section.key}-description`, `${section.label} description`, section.description, editorSection)}
                                </p>
                            </div>

                            {!isReady ? (
                                <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-500">
                                    Coming soon
                                </span>
                            ) : null}
                        </div>
                    );

                    const activeClassName =
                        "rounded-md border border-red-100 bg-white p-5 shadow-sm transition hover:border-red-200 hover:shadow-md";
                    const disabledClassName =
                        "rounded-md border border-zinc-200 bg-zinc-50 p-5 shadow-sm";

                    const card = isReady && href ? (
                        <Link
                            key={section.key}
                            href={href}
                            prefetch={false}
                            target={isExternal ? "_blank" : undefined}
                            rel={isExternal ? "noreferrer" : undefined}
                            className={`block h-full ${activeClassName}`}
                        >
                            {content}
                        </Link>
                    ) : (
                        <div
                            key={section.key}
                            className={`h-full ${disabledClassName}`}
                            aria-disabled="true"
                        >
                            {content}
                        </div>
                    );
                    return (
                        <div key={section.key} className="relative" data-curriculum-group="" data-curriculum-url={section.key}>
                            {card}
                            {editable && <InlineEditButton label={section.label} />}
                        </div>
                    );
                })}
                </div>
            </section>
        </div>
    );
    return (
        <div className="mx-auto max-w-7xl">
            {editable && <Link href="/curriculum/history/library" className="text-sm font-semibold text-[#c4122f] underline">Version history</Link>}
            {preview && <CurriculumVersionDetails preview={preview} fields={fields} />}
            {editable ? (
                <InlineCurriculumEditor pageKey={pageKey} fields={fields} structured>
                    {library}
                </InlineCurriculumEditor>
            ) : library}
        </div>
    );
}
