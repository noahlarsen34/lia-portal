export const teacherLoginReturnCookie = "lia_teacher_login_return";

export function getTeacherRosterReturnPath(value: unknown) {
    return typeof value === "string" &&
        /^\/teacher\/classes\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/students$/i.test(value)
        ? value
        : null;
}
