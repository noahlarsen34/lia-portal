"use client";

import { useState, useSyncExternalStore } from "react";

const prefix = "lia:staff-table:";
const eventName = "lia:staff-table-change";

function subscribe(callback: () => void) {
    window.addEventListener(eventName, callback);
    return () => window.removeEventListener(eventName, callback);
}

function read(key: string) {
    try {
        return sessionStorage.getItem(prefix + key);
    } catch {
        return null;
    }
}

function write(key: string, value: string) {
    try {
        sessionStorage.setItem(prefix + key, value);
        window.dispatchEvent(new Event(eventName));
    } catch {
        // Filters still work when browser storage is unavailable.
    }
}

export function useStaffTableFilter(key: string, initial: string) {
    const [fallback, setFallback] = useState(initial);
    const value = useSyncExternalStore(subscribe, () => read(key) ?? fallback, () => initial);
    function setValue(next: string) {
        setFallback(next);
        write(key, next);
    }
    return [value, setValue] as const;
}

const listQueryKeys: Record<string, readonly string[]> = {
    "/classes": ["search", "status", "rpm"],
    "/events": ["view", "rpm", "type", "query"],
    "/students": ["search", "state", "region", "rpm", "school", "year", "committee", "leadership", "status", "page"],
    "/onboarding": ["stage", "visibility"],
    "/activity-log": ["school", "schoolId"],
};

export function rememberStaffList(pathname: string, searchParams: URLSearchParams) {
    if (!Object.hasOwn(listQueryKeys, pathname)) return;
    const filters = new URLSearchParams();
    for (const key of listQueryKeys[pathname]) {
        const value = searchParams.get(key);
        if (value) filters.set(key, value);
    }
    write(`url:${pathname}`, filters.toString());
}

export function useStaffListHref(href: string) {
    return useSyncExternalStore(subscribe, () => {
        if (!Object.hasOwn(listQueryKeys, href)) return href;
        const query = read(`url:${href}`);
        return query ? `${href}?${query}` : href;
    }, () => href);
}

export function clearStaffTableSession() {
    try {
        for (let index = sessionStorage.length - 1; index >= 0; index--) {
            const key = sessionStorage.key(index);
            if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
        }
    } catch {
        // Sign-out still works when storage is unavailable.
    }
}
