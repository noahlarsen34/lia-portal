"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { restoreCurriculumVersion } from "../actions";

export function RestoreButton({ pageKey, version, label, pageTitle }: {
    pageKey: string;
    version: number;
    label: string;
    pageTitle: string;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const router = useRouter();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    async function restore() {
        setPending(true);
        setError("");
        try {
            const failure = await restoreCurriculumVersion(pageKey, version);
            if (failure) {
                setError(failure);
                return;
            }
            dialog.current?.close();
            setNotice("Version restored.");
            router.replace(window.location.pathname);
            router.refresh();
        } catch {
            setError("Could not restore this version. Please try again.");
        } finally {
            setPending(false);
        }
    }

    return (
        <>
            <button type="button" className="rounded-md bg-[#c4122f] px-4 py-2 text-sm font-semibold text-white" onClick={() => {
                setError("");
                dialog.current?.showModal();
            }}>Restore this version</button>
            {notice && <p role="status" className="mt-2 text-sm text-green-800">{notice}</p>}
            <dialog ref={dialog} aria-labelledby="confirm-curriculum-restore" className="m-auto max-w-md rounded-lg bg-white p-6 shadow-xl backdrop:bg-black/45" onCancel={(event) => {
                if (pending) event.preventDefault();
            }}>
                <h2 id="confirm-curriculum-restore" className="text-lg font-semibold">Restore this version?</h2>
                <p className="mt-2 text-sm text-zinc-700">
                    Restoring {label} for {pageTitle} publishes it for teachers and adds a new entry to version history.
                </p>
                {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
                <div className="mt-5 flex justify-end gap-3">
                    <button autoFocus type="button" disabled={pending} className="rounded-md border px-4 py-2 text-sm" onClick={() => dialog.current?.close()}>Cancel</button>
                    <button type="button" disabled={pending} className="rounded-md bg-[#c4122f] px-4 py-2 text-sm font-semibold text-white" onClick={restore}>
                        {pending ? "Restoring…" : "Confirm restore"}
                    </button>
                </div>
            </dialog>
        </>
    );
}
