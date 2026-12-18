"use server";

import { revalidatePath } from "next/cache";
import { isCurriculumLink } from "@/utils/curriculum-fields";
import { requireAdmin } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";

export async function saveCurriculum(pageKey: string, changes: Record<string, string>) {
    const { profile } = await requireAdmin();

    if (!/^(library|(page|post):[0-9]+)$/.test(pageKey) || !changes || typeof changes !== "object") {
        return "Invalid curriculum changes.";
    }
    const entries = Object.entries(changes);
    if (!entries.length) return null;
    if (entries.length > 500) return "Save up to 500 changes at a time.";

    for (const [key, value] of entries) {
        if (!/^(text|link):[a-z0-9-]{1,80}:[a-f0-9]{16}$/.test(key) ||
            typeof value !== "string" || value.length > 10000 || value.includes("\0")) {
            return "One or more fields contain invalid content.";
        }
        if (key.startsWith("link:") && !isCurriculumLink(value)) {
            return "Enter a valid web address or portal link.";
        }
    }

    const { error } = await createAdminClient().rpc("record_curriculum_version", {
        target_page: pageKey,
        author: profile.full_name ?? profile.email ?? "Administrator",
        changes,
    });
    if (error) {
        console.error("Curriculum save failed", { pageKey, code: error.code });
        return error.code === "PGRST202"
            ? "Apply the curriculum history migration before publishing changes."
            : "Could not save curriculum changes. Please try again or contact portal support.";
    }

    revalidateCurriculum();
    return null;
}

function revalidateCurriculum() {
    revalidatePath("/curriculum", "layout");
    revalidatePath("/teacher/resources");
    revalidatePath("/teacher/resources/[type]/[id]", "page");
}

export async function restoreCurriculumVersion(pageKey: string, version: number) {
    const { profile } = await requireAdmin();
    if (!/^(library|(page|post):[0-9]+)$/.test(pageKey) || !Number.isSafeInteger(version) || version < 0) {
        return "Invalid curriculum version.";
    }

    const { error } = await createAdminClient().rpc("record_curriculum_version", {
        target_page: pageKey,
        author: profile.full_name ?? profile.email ?? "Administrator",
        restore_version: version,
    });
    if (error) {
        console.error("Curriculum restore failed", { pageKey, code: error.code });
        return "Could not restore this version. Refresh the history and try again.";
    }

    revalidateCurriculum();
    return null;
}
