"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, type ComponentProps } from "react";
import { rememberStaffList, useStaffListHref } from "@/utils/staff-table-session";

export function StaffListMemory() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    useEffect(() => {
        rememberStaffList(pathname, new URLSearchParams(searchParams.toString()));
    }, [pathname, searchParams]);
    return null;
}

export function StaffListLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
    const destination = useStaffListHref(href);
    return <Link {...props} href={destination} />;
}
