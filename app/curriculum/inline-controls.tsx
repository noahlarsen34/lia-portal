import { Pencil } from "lucide-react";

export function InlineEditButton({ label }: { label: string }) {
    return (
        <button
            type="button"
            data-curriculum-edit=""
            aria-label={`Edit ${label}`}
            title={`Edit ${label}`}
            className="absolute right-2 top-2 z-10 hidden rounded-md border border-zinc-300 bg-white p-2 text-[#a70d25] shadow-sm hover:bg-red-50 focus-visible:outline-2"
        >
            <Pencil size={15} aria-hidden />
        </button>
    );
}
