import "server-only";

import { requireTeacher } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";

export async function getRegistrationReport(eventId: string) {
    const { profile, user } = await requireTeacher();
    if (profile.role !== "teacher") return null;

    const admin = createAdminClient();
    const [{ data: teacher, error: teacherError }, { data: event, error: eventError }] = await Promise.all([
        admin.from("teachers").select("id, school_id").eq("profile_id", profile.id).maybeSingle(),
        admin.from("lia_events").select("id, name, all_schools").eq("id", eventId).maybeSingle(),
    ]);
    if (teacherError || eventError) throw new Error("Could not load the registration report.");
    if (!teacher || !event) return null;

    if (!event.all_schools) {
        if (!teacher.school_id) return null;
        const { data, error } = await admin.from("lia_event_schools").select("event_id")
            .eq("event_id", eventId).eq("school_id", teacher.school_id).maybeSingle();
        if (error) throw new Error("Could not verify event eligibility.");
        if (!data) return null;
    }

    const students: { name: string; number: string | null; token: string | null }[] = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await admin.from("event_registrations")
            .select("id, first_name, last_name, ticket_number, ticket_token")
            .eq("event_id", eventId).eq("teacher_id", teacher.id).neq("status", "withdrawn")
            .order("last_name").order("first_name").order("id").range(offset, offset + pageSize - 1);
        if (error) throw new Error("Could not load registered students.");
        students.push(...data.map((student) => ({
            name: [student.first_name, student.last_name].filter(Boolean).join(" "),
            number: student.ticket_number,
            token: student.ticket_token,
        })));
        if (data.length < pageSize) break;
    }

    return { event, email: profile.email ?? user.email, students };
}
