import "server-only";

import { requireStaff } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";
import { formatStudentTier } from "@/utils/student-tier";
import { formatSchoolYear, normalizeSchoolYear } from "@/utils/school-year";

export const filterLabels = {
    state: "State", region: "Region", rpm: "Assigned RPM", school: "School",
    year: "School year", committee: "Committee", leadership: "Leadership", status: "Enrollment status",
} as const;
export type FilterKey = keyof typeof filterLabels;
export type StudentFilters = Partial<Record<FilterKey | "search" | "page", string>>;
type Option = { value: string; label: string };
const studentDirectoryYears = ["2026-2027", "2027-2028"];

function directorySchoolYear(value: string) {
    const year = normalizeSchoolYear(value);
    return year === "2026-207" || year === "20266-2027" ? "2026-2027" : year;
}

export function readStudentFilters(params: Record<string, unknown>): StudentFilters {
    const result: StudentFilters = {};
    for (const key of [...Object.keys(filterLabels) as FilterKey[], "search", "page"] as const) {
        const value = params[key];
        if (typeof value === "string" && value.trim()) result[key] = value.trim().slice(0, 200);
    }
    if (result.year) {
        const year = directorySchoolYear(result.year);
        if (studentDirectoryYears.includes(year)) result.year = year;
        else delete result.year;
    }
    return result;
}

function label(value: string) {
    return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function one<T>(value: T | T[] | null): T | null {
    return Array.isArray(value) ? value[0] ?? null : value;
}

const pageSize = 250;

export async function loadStaffStudents(params: StudentFilters) {
    const filters = readStudentFilters(params);
    const { profile, user } = await requireStaff();
    const admin = createAdminClient();
    const isAdmin = profile.role === "admin";
    if (!isAdmin) delete filters.rpm;
    if (filters.state !== "Florida" && filters.state !== "Utah") delete filters.region;

    function studentQuery(withCount = false) {
        const query = admin.from("students").select(`
            id, first_name, last_name, email, grade_level, school_id,
            school:schools${isAdmin ? "" : "!inner"}(id,name,state,region,assigned_rpm_id),
            enrollments:lia_class_students(id,status,committee,officer_role,tier,enrolled_at,
                class:lia_classes(id,name,period,school_year,school_id))
        `, withCount ? { count: "exact" } : undefined).order("last_name").order("first_name").order("id");
        return isAdmin ? query : query.eq("school.assigned_rpm_id", profile.id);
    }

    async function readBatch(offset: number) {
        const { data, error, count } = await studentQuery(offset === 0).range(offset, offset + pageSize - 1);
        if (error) {
            console.error("Could not load staff students", { code: error.code });
            throw new Error("Unable to load student records.");
        }
        return { data, count };
    }

    const { data: students, count } = await readBatch(0);
    const remainingPages = Math.max(0, Math.ceil((count ?? students.length) / pageSize) - 1);
    for (let start = 0; start < remainingPages; start += 5) {
        const batches = await Promise.all(Array.from({ length: Math.min(5, remainingPages - start) },
            (_, index) => readBatch((start + index + 1) * pageSize)));
        for (const batch of batches) students.push(...batch.data);
    }

    const rpmIds = [...new Set(students.flatMap((student) => {
        const school = one(student.school);
        return school?.assigned_rpm_id ? [school.assigned_rpm_id] : [];
    }))];
    const { data: rpmProfiles, error: rpmError } = rpmIds.length
        ? await admin.from("profiles").select("id, full_name").in("id", rpmIds)
        : { data: [], error: null };
    if (rpmError) throw new Error("Unable to load student RPMs.");
    const names = new Map(rpmProfiles.map((rpm) => [rpm.id, rpm.full_name]));

    const directory = students.map((student) => {
        const school = one(student.school);
        const enrollments = (student.enrollments ?? []).flatMap((enrollment) => {
            const liaClass = one(enrollment.class);
            if (!liaClass || liaClass.school_id !== student.school_id) return [];
            return [{ ...enrollment, liaClass, status: enrollment.status ?? "active" }];
        }).sort((a, b) => Number(a.status === "removed") - Number(b.status === "removed") ||
            (b.enrolled_at ?? "").localeCompare(a.enrolled_at ?? "") || a.id.localeCompare(b.id));
        return {
            id: student.id,
            name: [student.first_name, student.last_name].filter(Boolean).join(" "),
            email: student.email ?? "",
            grade: student.grade_level?.trim() ?? "",
            school: school?.name ?? "",
            schoolId: school?.id ?? "",
            state: school?.state?.trim() ?? "",
            region: school?.region?.trim() ?? "",
            rpmId: school?.assigned_rpm_id ?? "",
            rpm: names.get(school?.assigned_rpm_id) ?? "",
            enrollments,
        };
    });

    const optionMaps = Object.fromEntries(Object.keys(filterLabels).map((key) => [key, new Map<string, string>()])) as Record<FilterKey, Map<string, string>>;
    function add(key: FilterKey, value: string, display = value) {
        if (value) optionMaps[key].set(value, display || value);
    }
    for (const year of studentDirectoryYears) add("year", year);

    const search = filters.search?.toLowerCase();
    const rows = directory.flatMap((student) => {
        add("state", student.state);
        if (student.state === filters.state) add("region", student.region);
        add("school", student.schoolId, student.school);
        add("rpm", student.rpmId, student.rpm || "Unnamed RPM");
        const contexts = student.enrollments.length ? student.enrollments : [null];
        const candidates = contexts.filter((enrollment) => {
            const year = directorySchoolYear(enrollment?.liaClass.school_year ?? "");
            const committee = enrollment?.committee ?? "";
            const leadership = enrollment ? enrollment.officer_role ?? "member" : "";
            const status = enrollment?.status ?? "unenrolled";
            add("committee", committee, label(committee));
            add("leadership", leadership, label(leadership));
            add("status", status, label(status));
            return (!filters.year || filters.year === year) &&
                (!filters.committee || filters.committee === committee) &&
                (!filters.leadership || filters.leadership === leadership) &&
                (!filters.status || filters.status === status) &&
                (!search || [student.name, student.email, student.school, enrollment?.liaClass.name]
                    .some((value) => value?.toLowerCase().includes(search)));
        });
        if (!candidates.length || (filters.state && filters.state !== student.state) ||
            (filters.region && filters.region !== student.region) ||
            (filters.rpm && filters.rpm !== student.rpmId) ||
            (filters.school && filters.school !== student.schoolId)) return [];
        const enrollment = candidates[0];
        return [{
            id: student.id, name: student.name, email: student.email, grade: student.grade,
            school: student.school, state: student.state, region: student.region, rpm: student.rpm,
            classId: enrollment?.liaClass.id ?? "",
            className: enrollment?.liaClass.name ?? "",
            year: formatSchoolYear(directorySchoolYear(enrollment?.liaClass.school_year ?? "")),
            committee: enrollment?.committee ? label(enrollment.committee) : "",
            leadership: enrollment ? label(enrollment.officer_role ?? "member") : "",
            tier: enrollment?.tier ? formatStudentTier(enrollment.tier) : "",
            enrolled: enrollment?.enrolled_at?.slice(0, 10) ?? "",
            status: label(enrollment?.status ?? "unenrolled"),
        }];
    });

    const options = Object.fromEntries(Object.entries(optionMaps).map(([key, values]) => [
        key, [...values].map(([value, label]) => ({ value, label }))
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    ])) as Record<FilterKey, Option[]>;
    const regionsByState: Record<string, string[]> = Object.fromEntries(["Utah", "Florida"].map((state) => [
        state, [...new Set(directory.filter((student) => student.state === state && student.region)
            .map((student) => student.region))].sort(),
    ]));
    return { rows, totalStudents: students.length, options, filters, isAdmin, regionsByState, email: profile.email ?? user.email };
}
