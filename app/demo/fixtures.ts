export const schools = [
  { name: "Aurora Heights High School", district: "Canyon Vista District", state: "Utah", status: "Active" },
  { name: "Juniper Ridge Middle School", district: "Canyon Vista District", state: "Utah", status: "Active" },
  { name: "Mariposa Preparatory Academy", district: "Sun Harbor Schools", state: "Florida", status: "Onboarding" },
] as const;

export const users = [
  { name: "Jordan Rivera", role: "Administrator", assignment: "Program operations" },
  { name: "Sam Vega", role: "Regional Program Manager", assignment: "Canyon Vista District" },
  { name: "Elena Torres", role: "Teacher", assignment: schools[0].name },
] as const;

export const activity = [
  { date: "Dec 10, 2026", type: "School visit", school: schools[0].name, notes: "Reviewed the student leadership calendar and spring service project." },
  { date: "Dec 8, 2026", type: "Video call", school: schools[2].name, notes: "Planned the campus kickoff and teacher orientation." },
  { date: "Dec 3, 2026", type: "Follow-up", school: schools[1].name, notes: "Reviewed family night plans and enrollment milestones." },
] as const;
