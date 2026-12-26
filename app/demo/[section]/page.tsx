import Link from "next/link";
import { notFound } from "next/navigation";
import { isDemoMode } from "@/utils/demo-mode";
import { activity, schools, users } from "../fixtures";

const sections = [
  { slug: "dashboard", label: "Dashboard" },
  { slug: "schools", label: "Schools" },
  { slug: "users", label: "Users" },
  { slug: "activity", label: "Activity Log" },
] as const;

function Records({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-red-100 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-red-50">
          <tr>{columns.map((column) => <th key={column} scope="col" className="px-4 py-3">{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join("|")} className="border-t border-zinc-100">
              {row.map((cell, index) => <td key={columns[index]} className="px-4 py-3">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function DemoPage({ params }: { params: Promise<{ section: string }> }) {
  if (!isDemoMode()) notFound();
  const { section } = await params;

  if (section === "welcome") {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f4f4] p-6 text-zinc-950">
        <section className="w-full max-w-md rounded-lg border border-red-100 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-semibold">LIA Portal Demo</h1>
          <p className="mt-3 text-zinc-600">Explore a read-only school management portal with fictional data.</p>
          <Link prefetch={false} href="/demo" className="mt-6 inline-flex rounded-md bg-[#c8102e] px-5 py-3 font-semibold text-white">
            Enter read-only demo
          </Link>
        </section>
      </main>
    );
  }

  const current = sections.find(({ slug }) => slug === section);
  if (!current) notFound();

  return (
    <div className="min-h-screen bg-[#f8f4f4] text-zinc-950 lg:grid lg:grid-cols-[13rem_1fr]">
      <aside className="bg-[#b90f24] p-5 text-white">
        <p className="mb-4 text-lg font-semibold">LIA Portal Demo</p>
        <nav aria-label="Demo navigation" className="flex flex-wrap gap-2 lg:flex-col">
          {sections.map(({ slug, label }) => (
            <Link key={slug} href={`/demo/${slug}`} aria-current={slug === section ? "page" : undefined}
              className={`rounded-md px-3 py-2 ${slug === section ? "bg-white font-semibold text-[#b90f24]" : "hover:bg-white/10"}`}>
              {label}
            </Link>
          ))}
          <Link href="/demo/welcome" className="rounded-md px-3 py-2 hover:bg-white/10">Exit demo</Link>
        </nav>
      </aside>
      <main className="min-w-0 p-6 lg:p-10">
        <p className="text-sm font-medium text-[#b90f24]">Read-only · Fictional data</p>
        <h1 className="mb-6 mt-2 text-3xl font-semibold">{current.label}</h1>
        {section === "dashboard" && (
          <>
            <div className="mb-8 grid gap-4 sm:grid-cols-3">
              {sections.slice(1).map(({ slug, label }, index) => (
                <Link key={slug} href={`/demo/${slug}`} className="rounded-lg border border-red-100 bg-white p-5 hover:border-red-300">
                  <span className="block text-sm text-zinc-600">{label}</span>
                  <span className="mt-1 block text-2xl font-semibold">{[schools.length, users.length, activity.length][index]}</span>
                </Link>
              ))}
            </div>
            <h2 className="mb-3 text-xl font-semibold">Recent activity</h2>
          </>
        )}
        {section === "schools" && <Records columns={["School", "District", "State", "Status"]} rows={schools.map(({ name, district, state, status }) => [name, district, state, status])} />}
        {section === "users" && <Records columns={["Name", "Role", "Assignment"]} rows={users.map(({ name, role, assignment }) => [name, role, assignment])} />}
        {(section === "activity" || section === "dashboard") && <Records columns={["Date", "Type", "School", "Notes"]} rows={activity.map(({ date, type, school, notes }) => [date, type, school, notes])} />}
      </main>
    </div>
  );
}
