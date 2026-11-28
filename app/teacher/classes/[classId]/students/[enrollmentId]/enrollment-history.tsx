import Link from "next/link";
import { getClassAccess } from "@/utils/class-access";
import { createAdminClient } from "@/utils/supabase/admin";

export async function EnrollmentHistory({ studentId, viewerId }: {
    studentId: string;
    viewerId: string;
}) {
    const admin = createAdminClient();
    const { data, error } = await admin.from("lia_class_students")
        .select("id, lia_class_id, status, lia_classes(name, school_year)")
        .eq("student_id", studentId)
        .order("enrolled_at", { ascending: false });
    if (error) return <p>Enrollment history is temporarily unavailable.</p>;

    const access = await Promise.all(data.map((item) => getClassAccess(item.lia_class_id, viewerId)));
    const visible = data.filter((_, index) => access[index]);
    if (!visible.length) return null;

    const hours = await Promise.all(visible.map(async (item) => {
        const { data, error } = await admin.from("tutoring_logs")
            .select("duration_minutes")
            .eq("lia_class_id", item.lia_class_id)
            .eq("student_enrollment_id", item.id)
            .or("status.is.null,status.neq.rejected");
        return error ? null : data.reduce((sum, log) => sum + Number(log.duration_minutes ?? 0), 0);
    }));
    const total = hours.reduce<number>((sum, minutes) => sum + (minutes ?? 0), 0);

    return (
        <section className="mt-5 rounded-md border border-red-100 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold">Enrollment history</h2>
            <p className="mt-2 text-sm text-zinc-600">
                {hours.includes(null) ? "Some logged hours are temporarily unavailable." :
                    `${(total / 60).toFixed(2)} logged hours across classes you can view. Includes pending hours and excludes rejected hours.`}
            </p>
            <ul className="mt-3 space-y-2 text-sm">
                {visible.map((item, index) => {
                    const liaClass = Array.isArray(item.lia_classes) ? item.lia_classes[0] : item.lia_classes;
                    const minutes = hours[index];
                    return (
                        <li key={item.id}>
                            <Link className="underline" href={`/teacher/classes/${item.lia_class_id}/students/${item.id}`}>
                                {liaClass?.name ?? "Class"} · {liaClass?.school_year}
                            </Link>
                            {" · "}{item.status === "removed" ? "Ended" : item.status ?? "Active"}
                            {" · "}{minutes === null ? "Hours unavailable" : `${(minutes / 60).toFixed(2)} hours`}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
