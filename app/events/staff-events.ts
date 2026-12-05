import "server-only";
import { requireStaff } from "@/utils/role-guards";

export const EVENT_TYPE_OPTIONS = [
    { value: "conference", label: "Conference" },
    { value: "bootcamp", label: "Bootcamp" },
    { value: "mastermind", label: "Mastermind" },
];

export async function loadStaffEvents({ view, rpm, type, query }: {
    view?: string;
    rpm?: string;
    type?: string;
    query?: string;
}) {
    const { supabase, profile, user } = await requireStaff();

    const selectedView =
        view === "archived" || view === "all"
            ? view
            : "current";
    const { data: assignedSchools, error: assignmentError } = await supabase
        .from("schools").select("assigned_rpm_id").not("assigned_rpm_id", "is", null);
    if (assignmentError) throw new Error("Unable to load event RPM assignments.");

    const rpmIds = [...new Set((assignedSchools ?? []).map((school) => school.assigned_rpm_id))];
    const { data: rpmProfiles, error: rpmError } = rpmIds.length
        ? await supabase.from("profiles").select("id, full_name, email").in("id", rpmIds).order("full_name")
        : { data: [], error: null };
    if (rpmError) throw new Error("Unable to load event RPM options.");
    const rpmOptions = (rpmProfiles ?? []).filter((option) => option.id !== profile.id || profile.role !== "rpm");
    const selectedRpm = rpm && (
        (rpm === profile.id && profile.role === "rpm") || rpmOptions.some((option) => option.id === rpm)
    )
        ? rpm
        : "";
    const selectedType = EVENT_TYPE_OPTIONS.find((option) => option.value === type)?.value ?? "";
    const search = (typeof query === "string" ? query.trim() : "").slice(0, 150);

    let eventsQuery = supabase
        .from("lia_events")
        .select(`
                id,
                name,
                description,
                event_type,
                event_date,
                start_time,
                end_time,
                location_name,
                address,
                registration_deadline,
                capacity,
                status,
                all_schools,
                created_at
            `)
        .order("event_date", { ascending: true })
        .order("start_time", { ascending: true });

    if (selectedView === "archived") {
        eventsQuery = eventsQuery.eq("status", "archived");
    } else if (selectedView === "current") {
        eventsQuery = eventsQuery.neq("status", "archived");
    }

    if (selectedType) eventsQuery = eventsQuery.eq("event_type", selectedType);

    const [{ data: eventRows, error }, { data: schoolLinks, error: linkError }] = await Promise.all([
        eventsQuery,
        selectedRpm
            ? supabase.from("lia_event_schools").select("event_id, schools!inner(assigned_rpm_id)")
                .eq("schools.assigned_rpm_id", selectedRpm)
            : Promise.resolve({ data: [], error: null }),
    ]);
    if (linkError) throw new Error("Unable to load events for the selected RPM.");
    const matchingEvents = new Set(schoolLinks?.map((link) => link.event_id));
    const normalizedSearch = search.toLowerCase();
    const events = (eventRows ?? []).filter((event) =>
        (!selectedRpm || event.all_schools || matchingEvents.has(event.id)) &&
        (!normalizedSearch || [event.name, event.location_name, event.address]
            .some((value) => value?.toLowerCase().includes(normalizedSearch))),
    );

    if (error) {
        throw new Error(
            `Unable to load events: ${error.message}`,
        );
    }
    return { events, profile, user, rpmOptions, selectedView, selectedRpm, selectedType, search };
}
