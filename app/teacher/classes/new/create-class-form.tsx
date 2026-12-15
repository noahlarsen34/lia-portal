"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createLiaClass } from "./actions";

export function CreateClassForm({ children }: { children: ReactNode }) {
    const router = useRouter();
    const [error, setError] = useState("");
    const [pending, startTransition] = useTransition();

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        setError("");
        startTransition(async () => {
            try {
                const result = await createLiaClass(data);
                if (result.href) router.push(result.href);
                else setError(result.error ?? "Could not save the class.");
            } catch {
                setError("Could not save the class. Please try again.");
            }
        });
    }

    return (
        <form onSubmit={submit} aria-busy={pending}>
            <fieldset disabled={pending} className="min-w-0 space-y-5">
                {children}
                {error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
            </fieldset>
        </form>
    );
}
