import Link from "next/link";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { filterLabels, loadStaffStudents, readStudentFilters, type FilterKey } from "./data";
import { StudentControls } from "./student-controls";

const rowsPerPage = 50;
const headers = ["Student", "Email", "Grade", "School", "Class", "Committee", "Leadership", "Tier", "Enrolled", "Status"];

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { rows, totalStudents, options, filters, isAdmin, regionsByState } = await loadStaffStudents(readStudentFilters(await searchParams));
    const controls = (Object.keys(filterLabels) as FilterKey[]).filter((key) =>
        key !== "rpm" || isAdmin,
    ).map((key) => ({ key, label: filterLabels[key], options: options[key] }));
    const pages = Math.max(1, Math.ceil(rows.length / rowsPerPage));
    const page = Math.min(pages, Math.max(1, Number.parseInt(filters.page ?? "1", 10) || 1));
    const visible = rows.slice((page - 1) * rowsPerPage, page * rowsPerPage);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (key !== "page" && value) query.set(key, value);
    const filterKey = query.toString();

    function pageHref(nextPage: number) {
        const params = new URLSearchParams(filterKey);
        params.set("page", String(nextPage));
        return `/students?${params}`;
    }

    return (
        <main className="min-h-screen bg-[#f8f4f4] text-zinc-950">
            <DashboardSidebar />
            <div className="min-h-screen px-4 py-6 sm:px-6 lg:ml-52 lg:px-8">
                <div className="mx-auto max-w-7xl">
                    <h1 className="text-3xl font-semibold">Students</h1>
                    <p className="mt-2 text-sm text-zinc-600">Search student records and review class enrollments.</p>
                    <section className="mt-6 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
                        <StudentControls filters={filters} controls={controls} regionsByState={regionsByState}
                            count={rows.length} total={totalStudents} />
                        <div className="border-b border-zinc-200 px-5 py-4 text-sm text-zinc-600">
                            <p className="mt-1 text-xs">One row per student. Class details use the most recent matching enrollment, with current enrollments shown first.</p>
                        </div>
                        {visible.length ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-600">
                                        <tr>{headers.map((header) => <th scope="col" key={header} className="whitespace-nowrap px-4 py-3">{header}</th>)}</tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-200">
                                        {visible.map((row) => (
                                            <tr key={row.id} className="hover:bg-zinc-50">
                                                <th scope="row" className="min-w-36 px-4 py-4 font-semibold">{row.name || "Unnamed student"}</th>
                                                <td className="px-4 py-4 text-zinc-600">{row.email || "—"}</td>
                                                <td className="px-4 py-4">{row.grade || "—"}</td>
                                                <td className="min-w-36 px-4 py-4">{row.school || "—"}<span className="block text-xs text-zinc-500">{[row.state, row.region, row.rpm].filter(Boolean).join(" · ")}</span></td>
                                                <td className="min-w-32 px-4 py-4">
                                                    {row.classId ? <Link className="font-semibold text-[#c8102e] hover:underline" href={`/classes/${row.classId}?from=students`}>{row.className}</Link> : "—"}
                                                    <span className="block text-xs text-zinc-500">{row.year}</span>
                                                </td>
                                                <td className="px-4 py-4">{row.committee || "—"}</td>
                                                <td className="px-4 py-4">{row.leadership || "—"}</td>
                                                <td className="whitespace-nowrap px-4 py-4">{row.tier || "—"}</td>
                                                <td className="whitespace-nowrap px-4 py-4 text-zinc-600">{row.enrolled || "—"}</td>
                                                <td className="px-4 py-4"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "Active" ? "bg-green-50 text-green-800" : "bg-zinc-100 text-zinc-700"}`}>{row.status}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : <p className="p-8 text-center text-sm text-zinc-600">No students match these filters.</p>}
                        {pages > 1 ? (
                            <nav aria-label="Student pages" className="flex flex-wrap items-center justify-end gap-4 border-t border-zinc-200 px-5 py-4 text-sm">
                                <span className="text-zinc-600">Page {page} of {pages}</span>
                                {page > 1 ? <Link href={pageHref(page - 1)} className="font-semibold text-[#c8102e]">Previous</Link> : null}
                                {page < pages ? <Link href={pageHref(page + 1)} className="font-semibold text-[#c8102e]">Next</Link> : null}
                            </nav>
                        ) : null}
                    </section>
                </div>
            </div>
        </main>
    );
}
