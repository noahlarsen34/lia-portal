"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  FileText,
  GraduationCap,
  Home,
  LogOut,
  Map,
  Menu,
  School,
  BookOpen,
  UserRound,
  Users,
  X,
  Megaphone,
  CalendarDays,
  Workflow,
} from "lucide-react";
import { Suspense, useState } from "react";
import { StaffListLink, StaffListMemory } from "./staff-list-link";
import { clearStaffTableSession } from "@/utils/staff-table-session";
import { signOut } from "@/app/login/actions";

export type DashboardLink = {
  href: string;
  label: string;
};

type DashboardSidebarClientProps = {
  exitHref?: string;
  activeHref?: string;
  links: DashboardLink[];
  displayName: string;
  roleLabel: string;
};

const iconsByHref = {
  "/dashboard": Home,
  "/schools": School,
  "/onboarding": Workflow,
  "/events": CalendarDays,
  "/districts": Map,
  "/activity-log": ClipboardList,
  "/contacts": UserRound,
  "/teachers": GraduationCap,
  "/students": BookOpen,
  "/curriculum": BookOpen,
  "/liaisons": Users,
  "/documents": FileText,
  "/users": Users,
  "/announcements": Megaphone,
};

function DashboardNav({
  links,
  onNavigate,
  activeHref,
}: {
  links: DashboardLink[];
  onNavigate?: () => void;
  activeHref?: string;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain pr-1 [scrollbar-color:rgba(255,255,255,0.35)_transparent] [scrollbar-width:thin]">
      {links.map((link) => {
        const Icon = iconsByHref[link.href as keyof typeof iconsByHref];
        const isCurrent =
          link.href !== "#" &&
          (activeHref ? activeHref === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`));
        const className = isCurrent
          ? "flex min-h-12 items-center gap-3 rounded-md bg-white px-3 py-3 text-base font-semibold text-[#b90f24] shadow-sm"
          : "flex min-h-12 items-center gap-3 rounded-md px-3 py-3 text-base font-semibold text-white/90 transition hover:bg-white/10";

        return link.href === "#" ? (
          <span
            key={link.label}
            className="flex min-h-12 items-center gap-3 rounded-md px-3 py-3 text-base font-semibold text-white/60"
          >
            {Icon ? <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
            {link.label}
          </span>
        ) : (
          <StaffListLink
            key={link.label}
            href={link.href}
            aria-current={isCurrent ? "location" : undefined}
            className={className}
            onClick={onNavigate}
          >
            {Icon ? <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
            <span>{link.label}</span>
          </StaffListLink>
        );
      })}
    </nav>
  );
}

function UserCard({
  displayName,
  roleLabel,
}: {
  displayName: string;
  roleLabel: string;
}) {
  return (
    <div className="rounded-md border border-white/20 bg-white/10 px-3 py-2.5 text-sm">
      <div className="break-words font-semibold [overflow-wrap:anywhere]">
        {displayName}
      </div>
      <div className="text-white/70 capitalize">{roleLabel}</div>
    </div>
  );
}

function LogoutButton({ exitHref }: { exitHref?: string }) {
  if (exitHref) {
    return (
      <Link href={exitHref} className="flex min-h-10 items-center gap-3 border-t border-white/20 px-3 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
        <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
        Exit Demo
      </Link>
    );
  }
  return (
    <form action={signOut} onSubmit={clearStaffTableSession} className="shrink-0 border-t border-white/20 pt-2">
      <button
        type="submit"
        className="flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-semibold text-white/90 transition hover:bg-white/10"
      >
        <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>Log Out</span>
      </button>
    </form>
  );
}

export function DashboardSidebarClient({
  exitHref,
  links,
  displayName,
  roleLabel,
  activeHref,
}: DashboardSidebarClientProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Suspense fallback={null}><StaffListMemory /></Suspense>
      <header className="sticky top-0 z-40 border-b border-red-100 bg-white/95 px-4 py-3 shadow-sm backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href="/dashboard" className="min-w-0">
            <Image
              src="/lia-logo.png"
              alt="Latinos in Action logo"
              width={144}
              height={60}
              className="h-10 w-auto"
              priority
            />
          </Link>

          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden min-w-0 text-right sm:block">
              <div className="truncate text-sm font-semibold text-zinc-950">
                {displayName}
              </div>
              <div className="text-xs text-zinc-500">{roleLabel}</div>
            </div>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-900 shadow-sm transition hover:bg-red-50 hover:text-[#b90f24]"
              aria-label="Open navigation menu"
              aria-expanded={isOpen}
              onClick={() => setIsOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-52 flex-col bg-[#b90f24] text-white lg:flex">
        <Link
          href="/dashboard"
          className="flex h-28 shrink-0 items-center justify-center border-r border-red-100 bg-[#f8f4f4] px-4 py-3"
        >
            <Image
              src="/lia-logo.png"
              alt="Latinos in Action logo"
              width={170}
              height={70}
              className="max-h-24 w-full object-contain"
              priority
            />
        </Link>

        <div className="flex min-h-0 flex-1 flex-col gap-2 px-4 py-3">
          <DashboardNav links={links} activeHref={activeHref} />
          <LogoutButton exitHref={exitHref} />
          <div className="shrink-0">
            <UserCard displayName={displayName} roleLabel={roleLabel} />
          </div>
        </div>
      </aside>

      <div
        className={
          isOpen
            ? "fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] lg:hidden"
            : "pointer-events-none fixed inset-0 z-50 bg-black/0 lg:hidden"
        }
        aria-hidden="true"
        onClick={() => setIsOpen(false)}
      />

      <aside
        className={
          isOpen
            ? "fixed left-0 top-0 z-50 flex h-dvh w-[min(20rem,86vw)] translate-x-0 flex-col bg-[#b90f24] text-white shadow-2xl transition-transform duration-200 lg:hidden"
            : "fixed left-0 top-0 z-50 flex h-dvh w-[min(20rem,86vw)] -translate-x-full flex-col bg-[#b90f24] text-white shadow-2xl transition-transform duration-200 lg:hidden"
        }
        aria-label="Mobile navigation"
      >
        <div className="flex items-center justify-between gap-3 bg-[#f8f4f4] px-5 py-5">
          <Link href="/dashboard" onClick={() => setIsOpen(false)}>
            <Image
              src="/lia-logo.png"
              alt="Latinos in Action logo"
              width={150}
              height={62}
              className="h-auto w-40"
              priority
            />
          </Link>
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-900 shadow-sm transition hover:bg-red-50 hover:text-[#b90f24]"
            aria-label="Close navigation menu"
            onClick={() => setIsOpen(false)}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 py-4">
          <DashboardNav links={links} activeHref={activeHref} onNavigate={() => setIsOpen(false)} />
          <LogoutButton exitHref={exitHref} />
          <div className="shrink-0">
            <UserCard displayName={displayName} roleLabel={roleLabel} />
          </div>
        </div>
      </aside>
    </>
  );
}
