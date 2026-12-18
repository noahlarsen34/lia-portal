import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { requireStaff } from "@/utils/role-guards";

export default async function CurriculumLayout({ children }: { children: React.ReactNode }) {
    await requireStaff();

    return (
        <main className="min-h-screen bg-[#f8f4f4] text-zinc-950">
            <DashboardSidebar />
            <section className="min-h-screen px-4 py-6 sm:px-6 lg:ml-52 lg:px-8">
                {children}
            </section>
        </main>
    );
}
