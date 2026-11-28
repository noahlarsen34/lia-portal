import "server-only";

import { escapeHtml, renderBrandedEmail, sendEmail } from "@/utils/email";
import { getPortalUrl } from "@/utils/event-registration-email";
import { createAdminClient } from "@/utils/supabase/admin";

export async function sendTransferEmail(
    transferId: string,
    event: "requested" | "completed" | "declined",
) {
    const admin = createAdminClient();
    const { data: transfer, error } = await admin.from("student_class_transfers")
        .select("source_class_id, destination_class_id, requested_by, enrollment_ids")
        .eq("id", transferId).single();
    if (error) return false;

    const { data: classes, error: classError } = await admin.from("lia_classes")
        .select("id, school_id, name, school_year, teacher_profile_id")
        .in("id", [transfer.source_class_id, transfer.destination_class_id]);
    if (classError) return false;

    const source = classes.find((item) => item.id === transfer.source_class_id);
    const destination = classes.find((item) => item.id === transfer.destination_class_id);
    if (!source?.school_id || !destination || source.school_id !== destination.school_id) return false;

    const requested = event === "requested";
    const recipientId = requested ? destination.teacher_profile_id : transfer.requested_by;
    const { data: teachers, error: teacherError } = await admin.from("teachers")
        .select("profile_id, name, first_name, last_name, email")
        .eq("school_id", source.school_id)
        .in("profile_id", [...new Set([recipientId, transfer.requested_by])]);
    if (teacherError) return false;

    const recipients = teachers.filter((teacher) => teacher.profile_id === recipientId);
    const email = recipients.length === 1 ? recipients[0].email?.trim() : null;
    if (!email) return false;

    const requester = teachers.find((teacher) => teacher.profile_id === transfer.requested_by);
    const requesterName = requester?.name?.trim() ||
        [requester?.first_name, requester?.last_name].filter(Boolean).join(" ") || "A teacher";
    const count = transfer.enrollment_ids.length;
    const students = `${count} ${count === 1 ? "student" : "students"}`;
    const route = `from ${source.name} (${source.school_year}) to ${destination.name} (${destination.school_year})`;
    const title = requested ? "Student transfer requested" :
        event === "completed" ? "Student transfer accepted" : "Student transfer declined";
    const summary = requested
        ? `${requesterName} requested to transfer ${students} ${route}. Open the roster to review the request.`
        : `Your request to transfer ${students} ${route} was ${event === "completed" ? "accepted" : "declined"}.`;
    const classId = requested ? destination.id : source.id;
    const portalUrl = process.env.NODE_ENV === "development" ? "http://localhost:3000" : getPortalUrl();
    const rosterPath = `/teacher/classes/${classId}/students`;
    const rosterUrl = `${portalUrl}/teacher-login?next=${encodeURIComponent(rosterPath)}`;
    const result = await sendEmail({
        to: email,
        subject: title,
        idempotencyKey: `student-transfer/${transferId}/${event}`,
        html: renderBrandedEmail({
            eyebrow: "Class roster",
            title,
            preheader: title,
            body: `<p>${escapeHtml(summary)}</p><p><a href="${escapeHtml(rosterUrl)}">Open class roster</a></p>`,
        }),
    });
    return Boolean(result.id && !result.error);
}
