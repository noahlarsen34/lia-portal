import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";

export async function loadCurriculumEdits(pageKey: string) {
    // Call after checking access to the specific curriculum page.
    const { data, error } = await createAdminClient()
        .from("curriculum_edits")
        .select("field_key, value")
        .eq("page_key", pageKey);

    if (error && error.code !== "PGRST205" && error.code !== "42P01") {
        throw new Error("Unable to load curriculum edits", { cause: error });
    }
    return new Map<string, string>((data ?? []).map(({ field_key, value }) => [field_key, value]));
}
