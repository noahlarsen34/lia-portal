import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { isDemoMode } from "@/utils/demo-mode";
import { DashboardSidebarClient } from "@/components/dashboard-sidebar-client";
import { DashboardView } from "@/app/dashboard/dashboard-view";
import { SchoolsTable } from "@/app/schools/schools-table";
import { ActivityLogTable } from "@/app/activity-log/activity-log-table";
import { UsersTable } from "@/app/users/users-table";
import { activity, schools, users } from "../fixtures";

const links = [
  { href: "/dashboard", label: "Home" },
  { href: "/schools", label: "Schools" },
  { href: "/activity-log", label: "Activity Log" },
  { href: "/users", label: "Users" },
];

const schoolRows = schools.map((school, index) => ({
  ...school,
  id: `sample-${index + 1}`,
  status: school.status.toLowerCase(),
  year_lia_started: 2022 + index,
  address: null,
  region: school.state === "Utah" ? "Central" : "West",
  rpm: index === 2 ? "Unassigned" : users[1].name,
  schoolLevel: index === 1 ? "middle" : "high",
  mouStatus: index === 2 ? "pending" : "signed",
  updatedAt: "2026-12-10",
  lastContactAt: null,
}));

const activityRows = activity.map((entry, index) => {
  const school = schoolRows.find(({ name }) => name === entry.school);
  return {
    id: `activity-${index + 1}`,
    type: entry.type,
    notes: entry.notes,
    contactPerson: "Program staff",
    activityDate: entry.date,
    followUpDate: "N/A",
    schoolId: school?.id ?? null,
    schoolName: entry.school,
    state: school?.state ?? "",
    rpm: school?.rpm ?? "Unassigned",
  };
});

function counts(values: string[]) {
  const totals = new Map<string, number>();
  for (const name of values) totals.set(name, (totals.get(name) ?? 0) + 1);
  return Array.from(totals, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

export default async function DemoPage({ params, searchParams }: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ school?: string }>;
}) {
  if (!isDemoMode()) notFound();
  const { section } = await params;
  const { school: schoolId } = await searchParams;

  if (section === "welcome") {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f4f4] p-6 text-zinc-950">
        <section className="w-full max-w-md rounded-lg border border-red-100 bg-white p-8 shadow-sm">
          <Image src="/lia-logo.png" alt="Latinos in Action" width={170} height={70} className="mx-auto mb-6 h-auto" />
          <h1 className="text-2xl font-semibold">LIA Portal Demo</h1>
          <p className="mt-3 text-zinc-600">Explore a read-only school management portal with fictional data.</p>
          <Link prefetch={false} href="/demo" className="mt-6 inline-flex rounded-md bg-[#c8102e] px-5 py-3 font-semibold text-white">
            Enter read-only demo
          </Link>
        </section>
      </main>
    );
  }


  const activeHref = section === "activity" ? "/activity-log" : section === "school" ? "/schools" : `/${section}`;
  const current = links.find(({ href }) => href === activeHref);
  if (!current) notFound();
  const sidebar = (
    <DashboardSidebarClient links={links} activeHref={activeHref} displayName={users[0].name}
      roleLabel="Administrator" exitHref="/demo/welcome" />
  );

  if (section === "dashboard") {
    const active = schoolRows.filter(({ status }) => status === "active");
    const stats = [
      { label: "Total Schools", value: schoolRows.length, detail: "All time" },
      { label: "Active Schools", value: active.length, detail: "Currently Active" },
      { label: "Inactive Schools", value: schoolRows.filter(({ status }) => status === "inactive").length, detail: "Needs review" },
      { label: "Current Students", value: 68, detail: "Active enrollment" },
      { label: "Total Classes", value: 3, detail: "Currently active" },
    ];
    return (
      <DashboardView sidebar={sidebar} displayName={users[0].name} readOnly
        dashboardStats={stats.map((stat) => ({ ...stat, href: null }))}
        schoolsByState={counts(active.map(({ state }) => state))}
        schoolsByRpm={counts(schoolRows.map(({ rpm }) => rpm))}
        recentActivities={activityRows.map((row) => ({ ...row, title: row.notes, school: row.schoolName, date: row.activityDate }))}
        dashboardSchools={schoolRows.map((row) => ({ ...row, mou: row.mouStatus, updated: row.updatedAt }))}
      />
    );
  }

  const selectedSchool = schoolRows.find(({ id }) => id === schoolId);
  if (section === "school" && !selectedSchool) notFound();
  return (
    <main className="min-h-screen bg-[#f8f4f4] text-zinc-950">
      {sidebar}
      <section className="min-h-screen px-4 py-6 sm:px-6 lg:ml-52 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <header className="mb-8">
            <p className="text-sm font-medium text-[#c8102e]">Read-only demo · Fictional data</p>
            <h1 className="mt-2 text-3xl font-semibold">{section === "school" ? selectedSchool?.name : current.label}</h1>
          </header>
          {section === "school" && selectedSchool && (
            <div className="mb-5 rounded-lg border border-red-100 bg-white p-5 shadow-sm">
              <p>{selectedSchool.district} · {selectedSchool.state}</p>
              <p className="mt-2 text-sm text-zinc-600">Assigned RPM: {selectedSchool.rpm}</p>
              <p className="mt-1 text-sm capitalize text-zinc-600">Program status: {selectedSchool.status} · MOU: {selectedSchool.mouStatus}</p>
              <Link href="/demo/schools" className="mt-3 inline-block text-sm font-semibold text-[#c8102e]">Back to Schools</Link>
            </div>
          )}
          <section className="rounded-lg border border-red-100 bg-white p-4 shadow-sm sm:p-6">
            {section === "schools" && <SchoolsTable schools={schoolRows} readOnly />}
            {section === "users" && <UsersTable readOnly users={users.slice(0, 2).map((user, index) => ({
              id: String(index), name: user.name, role: index === 0 ? "admin" : "rpm",
              email: `${user.name.toLowerCase().replace(" ", ".")}@example.invalid`,
              assignedSchools: schoolRows.filter(({ rpm }) => rpm === user.name).length,
            }))} />}
            {section === "activity" && <ActivityLogTable activities={activityRows} initialSchoolId={selectedSchool?.id} />}
            {section === "school" && <ActivityLogTable activities={activityRows.filter((row) => row.schoolId === selectedSchool?.id)} />}
          </section>
        </div>
      </section>
    </main>
  );
}
