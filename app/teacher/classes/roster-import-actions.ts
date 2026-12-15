"use server";

import { revalidatePath } from "next/cache";
import { getClassAccess } from "@/utils/class-access";
import { requireTeacher } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";
import { validateRoster, type RosterReview } from "@/utils/roster-import";

async function runRosterImport(classId: string | null, input: unknown, preview: boolean) {
    const { profile } = await requireTeacher();
    if (profile.role !== "teacher" || (!preview && !classId) ||
        (classId && !(await getClassAccess(classId, profile.id))?.isPrimaryTeacher)) {
        return { error: "Only the primary teacher can import this roster." };
    }
    const { rows, errors } = validateRoster(input);
    if (errors.length) return { error: errors[0] };
    const { data, error } = await createAdminClient().rpc("import_class_roster", {
        actor_id: profile.id, target_class_id: classId, class_details: null, roster: rows, preview,
    });
    if (error) {
        console.error("Roster import failed", { code: error.code, preview });
        return { error: error.code === "P0002"
            ? "The roster has a conflict or the class assignment changed. Review the file and try again."
            : "Could not process the roster. Verify your school assignment or contact support." };
    }
    return { rows: data.rows as RosterReview[] };
}

export async function previewClassRoster(classId: string | null, rows: unknown) {
    return runRosterImport(classId, rows, true);
}

export async function importExistingClassRoster(classId: string, rows: unknown) {
    const result = await runRosterImport(classId, rows, false);
    if (result.rows) revalidatePath("/teacher/classes", "layout");
    return result;
}
