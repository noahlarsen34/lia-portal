export const EVENT_TIMEZONES = [
    { value: "America/Los_Angeles", label: "Pacific Time" },
    { value: "America/Denver", label: "Mountain Time" },
    { value: "America/Phoenix", label: "Arizona Time" },
    { value: "America/Chicago", label: "Central Time" },
    { value: "America/New_York", label: "Eastern Time" },
    { value: "America/Anchorage", label: "Alaska Time" },
    { value: "Pacific/Honolulu", label: "Hawaii Time" },
] as const;

export function isSupportedEventTimezone(value: string) {
    return EVENT_TIMEZONES.some(
        (timezone) => timezone.value === value,
    );
}

export function getEventLocalDate(timezone: string | null, now = new Date()) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone && isSupportedEventTimezone(timezone) ? timezone : "America/Denver",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}
