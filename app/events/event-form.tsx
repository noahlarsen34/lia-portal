"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getEventFormError } from "./event-form-errors";

export function EventForm({ saveAction, children }: {
    saveAction: (data: FormData) => Promise<string | { href: string }>;
    children: ReactNode;
}) {
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const router = useRouter();

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;

        const form = event.currentTarget;
        const data = new FormData(form, (event.nativeEvent as SubmitEvent).submitter);
        setError(null);
        startTransition(async () => {
            let message: string;
            try {
                const code = await saveAction(data);
                if (typeof code !== "string") {
                    router.push(code.href);
                    return;
                }
                message = getEventFormError(code) ?? "The event could not be saved. Please try again.";
            } catch {
                message = "The event could not be saved. Please try again.";
            }
            setError(message);
            form.scrollIntoView({ block: "start" });
        });
    }

    return (
        <form onSubmit={submit} aria-busy={pending} className="mt-6">
            {error ? <p role="alert" className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
            <fieldset disabled={pending} className="min-w-0 space-y-6">
                {children}
            </fieldset>
        </form>
    );
}
