import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { createAdminClient } from "@/utils/supabase/admin";
import { transferStudents } from "./transfer-actions";
import { TransferStudentPicker } from "./transfer-student-picker";

const messages: Record<string, string> = {
    completed: "Transfer complete. Prior hours remain with the original class.",
    requested: "Transfer requested. The students stay in this class until the receiving teacher accepts.",
    declined: "Transfer declined.",
    "requested-email-failed": "Transfer requested. The receiving teacher can review it in their roster, but the notification email could not be sent.",
    "completed-email-failed": "Transfer complete. The notification email could not be sent.",
    "declined-email-failed": "Transfer declined. The notification email could not be sent.",
    forbidden: "Only the primary teacher can manage transfers for this class.",
    invalid: "Select students and an active destination class. Both primary teachers must be linked to this school.",
    stale: "This request or roster has changed. Review the roster before trying again.",
    duplicate: "A selected student is already enrolled in the destination. No students were moved.",
    pending: "A selected student already has a pending transfer. No students were moved.",
    failed: "Could not process the transfer. Please try again.",
};

export async function TransferPanel({ classId, schoolId, teacherId, result }: {
    classId: string;
    schoolId: string;
    teacherId: string;
    result?: string;
}) {
    const admin = createAdminClient();
    const [classes, teachers, roster, transfers] = await Promise.all([
        admin.from("lia_classes").select("id, name, school_year, period, status, teacher_profile_id")
            .eq("school_id", schoolId).order("school_year", { ascending: false }).order("name"),
        admin.from("teachers").select("profile_id").eq("school_id", schoolId),
        admin.from("lia_class_students").select("id, status, students(first_name, last_name)")
            .eq("lia_class_id", classId),
        admin.from("student_class_transfers")
            .select("id, source_class_id, destination_class_id, enrollment_ids, status, resolved_at")
            .or(`source_class_id.eq.${classId},destination_class_id.eq.${classId}`)
            .order("requested_at", { ascending: false }),
    ]);
    if (classes.error || teachers.error || roster.error || transfers.error) {
        return <p className="mt-5 text-sm text-zinc-600">Student transfers are temporarily unavailable.</p>;
    }

    const action = transferStudents.bind(null, classId);
    const names = new Map(classes.data.map((item) => [item.id, `${item.name} · ${item.school_year}`]));
    const schoolTeacherIds = new Set(teachers.data.map((teacher) => teacher.profile_id).filter(Boolean));
    const destinations = classes.data.filter((item) =>
        item.id !== classId && item.status === "active" && schoolTeacherIds.has(item.teacher_profile_id),
    );
    const years = [...new Set(destinations.map((item) => item.school_year))];
    const outgoing = transfers.data.filter((item) => item.source_class_id === classId);
    const pending = new Set(outgoing.filter((item) => item.status === "pending").flatMap((item) => item.enrollment_ids));
    const eligible = roster.data.filter((item) => item.status !== "removed" && !pending.has(item.id));
    const incomingIds = [...new Set(transfers.data
        .filter((item) => item.destination_class_id === classId && item.status === "pending" && schoolTeacherIds.has(teacherId))
        .flatMap((item) => item.enrollment_ids))];
    const incoming = incomingIds.length
        ? await admin.from("lia_class_students").select("id, students(first_name, last_name)")
            .in("id", incomingIds)
            .in("lia_class_id", classes.data.filter((item) => schoolTeacherIds.has(item.teacher_profile_id)).map((item) => item.id))
        : { data: [], error: null };
    const studentName = (item: { students: unknown }) => {
        const student = (Array.isArray(item.students) ? item.students[0] : item.students) as
            { first_name: string; last_name: string } | null;
        return student ? `${student.first_name} ${student.last_name}` : "Student";
    };
    const studentNames = new Map([...roster.data, ...(incoming.data ?? [])]
        .map((item) => [item.id, studentName(item)]));

    return (
        <section className="mt-6 space-y-4 rounded-md border border-zinc-200 p-4">
            <h2 className="text-lg font-semibold">Transfer students</h2>
            {result && Object.hasOwn(messages, result) ? <p role="status">{messages[result]}</p> : null}
            {!schoolTeacherIds.has(teacherId) ? (
                <p className="text-sm text-zinc-600">Your teacher record must be linked to this school to transfer students.</p>
            ) : eligible.length && destinations.length ? (
                <form action={action} className="max-w-2xl space-y-4 text-sm">
                    <TransferStudentPicker
                        key={JSON.stringify(eligible.map(({ id }) => id).sort())}
                        students={eligible.map((item) => ({ id: item.id, name: studentName(item) }))}
                    />
                    <label className="block font-medium text-zinc-800">
                        Destination class
                        <span className="relative mt-2 block">
                        <select name="destination" required defaultValue="" className="h-11 w-full appearance-none truncate rounded-md border border-zinc-300 bg-white px-3 pr-10 text-zinc-950 scheme-light outline-none focus:border-[#c4122f] focus:ring-4 focus:ring-red-100">
                            <option value="" disabled>Select a class</option>
                            {years.map((year) => (
                                <optgroup key={year} label={year}>
                                    {destinations.filter((item) => item.school_year === year).map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {item.name}{item.period ? ` · ${item.period}` : ""}{item.teacher_profile_id !== teacherId ? " (approval required)" : ""}
                                        </option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
                        </span>
                    </label>
                    <p className="text-zinc-600">Existing hours stay with this class.</p>
                    <button className="rounded bg-[#c4122f] px-4 py-2 font-semibold text-white">
                        Submit transfer
                    </button>
                </form>
            ) : <p className="text-sm text-zinc-600">Transfers require eligible students and another active class at this school.</p>}
            {transfers.data.map((item) => {
                const received = item.destination_class_id === classId;
                const source = classes.data.find((liaClass) => liaClass.id === item.source_class_id);
                const canAccept = schoolTeacherIds.has(teacherId) && source && schoolTeacherIds.has(source.teacher_profile_id);
                return (
                    <article key={item.id} className="space-y-2 border-t border-zinc-200 pt-3 text-sm">
                        <p className="font-medium">
                            {item.status === "completed" ? (received ? "Transferred in" : "Transferred out") : item.status === "pending" ? "Pending transfer" : "Declined transfer"}
                            {" · "}{received ? "From " : "To "}{names.get(received ? item.source_class_id : item.destination_class_id) ?? "class"}
                            {received && item.status !== "pending" ? ` · ${item.enrollment_ids.length} student(s)` : ""}
                        </p>
                        {!received || item.status === "pending" ? (
                            <ul>
                                {item.enrollment_ids.map((id: string) => (
                                    <li key={id}>
                                        {received ? (canAccept ? studentNames.get(id) : null) ?? "Student" : (
                                            <Link className="underline" href={`/teacher/classes/${classId}/students/${id}`}>
                                                {studentNames.get(id) ?? "Student"}
                                            </Link>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                        {received && item.status === "pending" && !incoming.error ? (
                            <form action={action} className="flex gap-3">
                                <input type="hidden" name="request_id" value={item.id} />
                                {canAccept ? <button name="decision" value="accept" className="rounded bg-[#c4122f] px-3 py-1 text-white">Accept</button> : null}
                                <button name="decision" value="decline" className="rounded border px-3 py-1">Decline</button>
                            </form>
                        ) : null}
                    </article>
                );
            })}
        </section>
    );
}
