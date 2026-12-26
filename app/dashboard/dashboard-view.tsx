import Link from "next/link";
import type { ReactNode } from "react";

type Count = { name: string; count: number };

type DashboardViewProps = {
  sidebar: ReactNode;
  displayName: string;
  isAdmin?: boolean;
  readOnly?: boolean;
  dashboardStats: { label: string; value: string | number; detail: string; href: string | null }[];
  schoolsByState: Count[];
  schoolsByRpm: Count[];
  recentActivities: { id: string; title: string; school: string; rpm: string; date: string }[];
  dashboardSchools: {
    id: string; name: string; state: string; region: string; district: string;
    rpm: string; status: string; mou: string; updated: string;
  }[];
};

export function DashboardView({
  sidebar, displayName, isAdmin, readOnly, dashboardStats,
  schoolsByState, schoolsByRpm, recentActivities, dashboardSchools,
}: DashboardViewProps) {
  const maxStateCount = Math.max(...schoolsByState.map(({ count }) => count), 1);
  const maxRpmCount = Math.max(...schoolsByRpm.map(({ count }) => count), 1);

  return (
    <main className="min-h-screen bg-[#f8f4f4] text-zinc-950">
      {sidebar}

      <section className="min-h-screen px-4 py-6 sm:px-6 lg:ml-52 lg:px-8">
        <header className="mb-6">
          <div>
            <h1 className="text-3xl font-semibold">
              Welcome back, {displayName}
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              LIA School Management Dashboard
            </p>
          </div>
        {readOnly && <p className="mt-2 text-sm font-medium text-[#b90f24]">Read-only demo · Fictional data</p>}
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {dashboardStats.map((stat) =>
            stat.href ? (
              <Link
                key={stat.label}
                href={stat.href}
                className="group rounded-lg border border-red-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8102e] focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-zinc-700">
                    {stat.label}
                  </p>
                  <span className="text-lg text-zinc-400 transition group-hover:translate-x-1 group-hover:text-[#c8102e]">
                    →
                  </span>
                </div>
                <p className="mt-3 text-3xl font-bold">{stat.value}</p>
                <p className="mt-1 text-sm text-zinc-500">{stat.detail}</p>
              </Link>
            ) : (
              <div
                key={stat.label}
                className="rounded-lg border border-red-100 bg-white p-5 shadow-sm"
              >
                <p className="text-sm font-semibold text-zinc-700">
                  {stat.label}
                </p>
                <p className="mt-3 text-3xl font-bold">{stat.value}</p>
                <p className="mt-1 text-sm text-zinc-500">{stat.detail}</p>
              </div>
            ),
          )}
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-3">
          <div className="rounded-lg border border-red-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-semibold">Active Schools by State</h2>
              <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-[#c8102e]">
                Top 8
              </span>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              {schoolsByState.slice(0, 8).map((state) => (
                <div key={state.name}>
                  <div className="mb-1 flex justify-between gap-4">
                    <span className="truncate font-medium text-zinc-700">{state.name}</span>
                    <span className="font-semibold text-zinc-950">{state.count}</span>
                  </div>

                  <div className="h-2 rounded-full bg-zinc-100">
                    <div
                      className="h-2 rounded-full bg-[#c8102e]"
                      style={{
                        width: `${(state.count / maxStateCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}

              {schoolsByState.length === 0 ? (
                <p className="text-sm text-zinc-500">No school states yet.</p>
              ) : null}
            </div>
          </div>

          <div className="rounded-lg border border-red-100 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Schools by RPM</h2>

            <div className="mt-5 space-y-3 text-sm">
              {schoolsByRpm.map((rpm) => (
                <div key={rpm.name}>
                  <div className="mb-1 flex justify-between gap-4">
                    <span className="truncate">{rpm.name}</span>
                    <span>{rpm.count}</span>
                  </div>

                  <div className="h-2 rounded-full bg-zinc-100">
                    <div
                      className="h-2 rounded-full bg-[#c8102e]"
                      style={{
                        width: `${(rpm.count / maxRpmCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}

              {schoolsByRpm.length === 0 ? (
                <p className="text-sm text-zinc-500">No RPM assignments yet.</p>
              ): null}
            </div> 
          </div>

          <div className="rounded-lg border border-red-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Recent Activities</h2>
              <Link
                href="/activity-log"
                className="text-sm font-semibold text-[#c8102e] hover:text-[#a70d25]"
              >
                View all
              </Link>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              {recentActivities.map((activity) => (
                <div key={activity.id}>
                  <p className="font-semibold">{activity.title}</p>
                  <p className="text-zinc-500">
                    {activity.school} ·  {activity.rpm} · {activity.date}
                  </p>
                  </div>
              ))}
              </div>
            </div>
        </section>

        <section className="mt-5 rounded-lg border border-red-100 bg-white p-5 shadow-sm">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Schools Database (List View)</h2>
              <p className="mt-1 text-sm text-zinc-500">Recent school records</p>
            </div>

            <Link
              href="/schools"
              className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-red-50 hover:text-[#c8102e]"
            >
              View All
            </Link>
          </div>

          {!readOnly && <div className="mb-4 flex flex-wrap gap-3">
            <input
              className="h-10 w-full rounded-md border border-zinc-200 px-3 text-sm sm:w-64"
              placeholder="Search schools..."
            />
            <button className="rounded-md border border-zinc-200 px-4 text-sm">
              State
            </button>
            <button className="rounded-md border border-zinc-200 px-4 text-sm">
              Region
            </button>
            <button className="rounded-md border border-zinc-200 px-4 text-sm">
              Status
            </button>
            <button className="rounded-md border border-zinc-200 px-4 text-sm">
              RPM
            </button>
            <button className="rounded-md border border-zinc-200 px-4 text-sm">
              MOU Status
            </button>
            <button className="rounded-md border border-zinc-200 px-4 text-sm">
              Filter
            </button>
            {isAdmin ? (
              <Link
              href="/schools/new"
              className='w-fit rounded-md bg-[#c8102e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#a70d25]'
              >
              Add School
            </Link>
          ) : null}
          </div>}
          
        <div className="overflow-x-auto">
          <table className="min-w-[1100px] w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <th className="px-4 py-3">School Name</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Region</th>
                <th className="px-4 py-3">District</th>
                <th className="px-4 py-3">Assigned RPM</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">MOU</th>
                <th className="px-4 py-3">Last Updated</th>
              </tr>
            </thead>
            <tbody>
              {dashboardSchools.map((school) => (
                <tr key={school.id} className="border-b border-zinc-100">
                  <td className="px-4 py-4 font-semibold">
                    <Link 
                      href={`/schools/${school.id}`}
                      prefetch={false}
                      className="text-zinc-950 hover:text-[#c8102e]"
                    >
                      {school.name}
                    </Link>
                  </td>
                  <td className="px-4 py-4">{school.state}</td>
                  <td className="px-4 py-4">{school.region}</td>
                  <td className="px-4 py-4">{school.district}</td>
                  <td className="px-4 py-4">{school.rpm}</td>
                  <td className="px-4 py-4">
                    <span className="rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
                      {school.status}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-[#c8102e]">
                      {school.mou}
                    </span>
                  </td>
                  <td className="px-4 py-4">{school.updated}</td>
                </tr>
              ))}
            </tbody>
          </table>
         </div>
        </section>
      </section>
    </main>
  );
}
