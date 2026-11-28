"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getClassAccess } from "@/utils/class-access";
import { requireTeacher } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";
import { sendTransferEmail } from "./transfer-email";

export async function transferStudents(classId: string, formData: FormData) {
    const { profile } = await requireTeacher();
    const access = await getClassAccess(classId, profile.id);
    const path = `/teacher/classes/${classId}/students`;
    if (!access?.isPrimaryTeacher) redirect(`${path}?transfer=forbidden`);

    const requestId = String(formData.get("request_id") ?? "");
    const destination = String(formData.get("destination") ?? "");
    const ids = [...new Set(formData.getAll("enrollment_id").map(String))];
    const decision = formData.get("decision");
    if (requestId ? decision !== "accept" && decision !== "decline" : !destination || !ids.length) {
        redirect(`${path}?transfer=invalid`);
    }

    const { data, error } = await createAdminClient().rpc("transfer_class_students", {
        actor_id: profile.id,
        roster_id: classId,
        target_id: requestId ? null : destination,
        selected_ids: requestId ? null : ids,
        request_id: requestId || null,
        approve: decision === "accept",
    });

    if (error) {
        // PostgreSQL error details can include enrollment row data.
        const missingColumn = error.code === "23502"
            ? /null value in column "([a-z_][a-z0-9_]*)"/i.exec(error.message)?.[1]
            : undefined;
        console.error("Student transfer failed", { code: error.code, missingColumn });
        redirect(`${path}?transfer=failed`);
    }

    const [status, createdRequestId] = String(data).split(":");
    let emailFailed = false;
    try {
        if (status === "requested") {
            emailFailed = !createdRequestId || !(await sendTransferEmail(createdRequestId, status));
        } else if (requestId && (status === "completed" || status === "declined")) {
            emailFailed = !(await sendTransferEmail(requestId, status));
        }
    } catch {
        emailFailed = true;
    }
    if (emailFailed) console.warn("Could not send student transfer notification", { classId, status });

    revalidatePath("/teacher/classes", "layout");
    redirect(`${path}?transfer=${encodeURIComponent(status)}${emailFailed ? "-email-failed" : ""}`);
}
