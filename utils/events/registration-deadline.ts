export function isEventCalendarDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidRegistrationDeadline(deadline: string, eventDate: string) {
    return !deadline || (isEventCalendarDate(deadline) && deadline <= eventDate);
}

