import { createClient } from '@/utils/supabase/server';
import {
    DashboardSidebarClient,
    type DashboardLink,
} from './dashboard-sidebar-client';

const sharedLinks: DashboardLink[] = [
    { href: '/dashboard', label: 'Home' },
    { href: '/schools', label: "Schools"},
    { href: "/onboarding", label: "School Onboarding" },
    { href: "/announcements", label: "Announcements" },
    { href: "/curriculum", label: "Curriculum" },
];

const adminLinks: DashboardLink[] = [
    { href: "/events", label: "Events" },
    { href: '/districts', label: "Districts" },
    { href: "/activity-log", label: "Activity Log" },
    { href: "/contacts", label: "Contacts" },
    { href: "/teachers", label: "Teachers" },
    { href: "/students", label: "Students" },
    { href: "/liaisons", label: "District Liaisons" },
    { href: "/documents", label: "Documents" },
    { href: "/users", label: "Users" },
];

const rpmLinks: DashboardLink[] = [
    { href: "/events", label: "Events" },
    { href: "/activity-log", label: "Activity Log" },
    { href: "/contacts", label: "Contacts" },
    { href: "/teachers", label: "Teachers" },
    { href: "/students", label: "Students" },
    { href: "/documents", label: "Documents" },
];


export async function DashboardSidebar({ activeHref }: { activeHref?: string } = {}) {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    const { data: profile } = user
        ? await supabase
            .from("profiles")
            .select("full_name, role")
            .eq("id", user.id)
            .maybeSingle()
        : {data : null};
    
    const role = profile?.role?? "rpm";
    const isAdmin = role === "admin";
    const links = [...sharedLinks, ...(isAdmin? adminLinks : rpmLinks)];
    const displayName = profile?.full_name ?? user?.email ?? "LIA User";
    const roleLabel = isAdmin ? "Administrator" : "RPM";

    return (
        <DashboardSidebarClient
            links={links}
            displayName={displayName}
            roleLabel={roleLabel}
            activeHref={activeHref}
        />
    );
}
