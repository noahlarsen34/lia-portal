"use server";

import { requireTeacher } from "@/utils/role-guards";
import { createAdminClient } from "@/utils/supabase/admin";
import { parseRosterField } from "@/utils/roster-import";

export async function createLiaClass(formData: FormData) {
    const { supabase, profile } = await requireTeacher();

    const name = String(formData.get("name") ?? "").trim();
    const schoolYear = String(formData.get("school_year") ?? "").trim();
    const period = String(formData.get("period") ?? "").trim();
    const gradeLevel = String(formData.get("grade_level") ?? "").trim();
    const status = String(formData.get("status") ?? "active").trim();
    const notes = String(formData.get("notes") ?? "").trim();
    const scheduleType = String(
        formData.get("schedule_type") ?? "traditional",
    ).trim();

    const timezone = String(
        formData.get("timezone") ?? "America/Denver",
    ).trim();

    const meetingDays = formData
        .getAll("meeting_days")
        .map((day) => String(day));
    
    const startTime = String(
        formData.get("start_time") ?? "",
    ).trim();

    const endTime = String(
        formData.get("end_time") ?? "",
    ).trim();

    const startDate = String(
        formData.get("start_date") ?? "",
    ).trim();

    const endDate = String(
        formData.get("end_date") ?? "",
    ).trim();

    const blockDesignation = String(
        formData.get("block_designation") ?? "",
    ).trim();

    if (!name || !schoolYear) {
        return { error: "Class name and school year are required." };
    }

    const validScheduleTypes = new Set([
        "traditional",
        "block",
        "other",
    ]);

    const validTimezones = new Set([
        "America/Los_Angeles",
        "America/Denver",
        "America/Phoenix",
        "America/Chicago",
        "America/New_York",
        "America/Anchorage",
        "Pacific/Honolulu",
    ]);


    const validDays = new Set([
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
    ]);

    const validBlockDesignations = new Set([
        "a_day",
        "b_day",
        "both",
    ]);

    const scheduleIsInvalid =
        !validScheduleTypes.has(scheduleType) ||
        !validTimezones.has(timezone) ||
        meetingDays.some((day) => !validDays.has(day)) ||
        Boolean(startTime) !== Boolean(endTime) ||
        Boolean(startDate) !== Boolean(endDate) ||
        (startTime && endTime && endTime <= startTime) ||
        (startDate && endDate && endDate < startDate) ||
        (
            scheduleType === "block" &&
            blockDesignation !== "" &&
            !validBlockDesignations.has(blockDesignation)
        );
    
    if (scheduleIsInvalid) {
        return { error: "Check the class schedule. Start and end times and dates must be entered in valid pairs." };
    }

    const { data: teacher } = await supabase
        .from("teachers")
        .select("id, school_id")
        .eq("profile_id", profile.id)
        .maybeSingle();

    if (!teacher?.school_id) {
        return { error: "Your teacher account is not linked to a school record yet." };
    }

    const roster = parseRosterField(formData.get("roster_import"));
    if (roster.errors.length) return { error: "Review the roster and resolve any flagged rows, or remove the file before saving." };

    const classDetails = {
        teacher_profile_id: profile.id,
        school_id: teacher.school_id,
        name,
        school_year: schoolYear,
        period: period || null,
        grade_level: gradeLevel || null,
        status: status === "inactive" ? "inactive" : "active",
        notes: notes || null,
        schedule_type: scheduleType,
        timezone,
        meeting_days: meetingDays,
        start_time: startTime || null,
        end_time: endTime || null,
        start_date: startDate || null,
        end_date: endDate || null,
        block_designation:
            scheduleType === "block" && blockDesignation
                ? blockDesignation
                : null,
    };

    if (roster.rows.length) {
        if (profile.role !== "teacher") return { error: "Only teachers can import a roster." };
        const { data, error } = await createAdminClient().rpc("import_class_roster", {
            actor_id: profile.id, target_class_id: null, class_details: classDetails,
            roster: roster.rows, preview: false,
        });
        if (error || !data?.classId) {
            console.error("Could not create class with roster", { code: error?.code });
            return { error: "Could not save the class and roster. Review the roster and try again." };
        }
        return { href: `/teacher/classes/${data.classId}` };
    }

    const { data: createdClass, error } = await supabase.from("lia_classes").insert(classDetails).select("id").single();
    if (error || !createdClass) {
        return { error: "Could not create the class. Please try again." };
    }
    
    return { href: `/teacher/classes/${createdClass.id}` };
}
