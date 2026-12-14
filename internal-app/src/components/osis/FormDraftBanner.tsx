import { History, RotateCcw } from "lucide-react";
import { formatDraftAge } from "@/lib/form-draft";
import { cn } from "@/lib/utils";

export interface FormDraftBannerProps {
  visible: boolean;
  savedAt: number | null;
  fileCount?: number;
  onDiscard: () => void;
  className?: string;
}

/**
 * Info ringkas di dalam form saat draft terakhir (teks & media) otomatis dipulihkan.
 * Memberi tombol "Buang Draft" bila user ingin memulai form dari awal.
 */
export function FormDraftBanner({
  visible,
  savedAt,
  fileCount = 0,
  onDiscard,
  className,
}: FormDraftBannerProps) {
  if (!visible) return null;

  const age = formatDraftAge(savedAt);
  const subParts = [
    age ? `tersimpan ${age}` : "",
    fileCount > 0 ? `${fileCount} media ikut dipulihkan` : "",
    "berlaku 24 jam",
  ].filter(Boolean);

  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-between gap-2.5 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3 py-2 text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
          <History className="h-3.5 w-3.5" strokeWidth={2.6} />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-black leading-tight text-[var(--ink)]">
            Draft terakhir dipulihkan
          </div>
          <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
            {subParts.join(" · ")}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onDiscard}
        className="inline-flex shrink-0 items-center gap-1 rounded-[9px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-black text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] transition-colors hover:bg-[var(--red)] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" strokeWidth={2.6} />
        <span>Buang</span>
      </button>
    </div>
  );
}
