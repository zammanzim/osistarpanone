import * as React from "react";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import type { LampiranItem } from "@/api/notulensi";
import { getFoto } from "@/lib/r2";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

export interface NotulensiLightboxDialogProps {
  lampiran: LampiranItem[];
  lightboxIdx: number | null;
  onChangeIdx: React.Dispatch<React.SetStateAction<number | null>>;
}

export function NotulensiLightboxDialog({
  lampiran,
  lightboxIdx,
  onChangeIdx,
}: NotulensiLightboxDialogProps) {
  // Keyboard panah kiri/kanan saat lightbox lampiran terbuka
  React.useEffect(() => {
    if (lightboxIdx === null) return;
    const total = lampiran.length;
    if (total <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        onChangeIdx((i) => (i === null ? null : (i + 1) % total));
      } else if (e.key === "ArrowLeft") {
        onChangeIdx((i) => (i === null ? null : (i - 1 + total) % total));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, lampiran.length, onChangeIdx]);

  return (
    <Dialog
      open={lightboxIdx !== null}
      onOpenChange={(o) => !o && onChangeIdx(null)}
    >
      <DialogContent raw className="max-w-3xl">
        <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--line)] px-4 py-3 shrink-0">
          <DialogTitle className="text-sm sm:text-base">
            Lampiran {(lightboxIdx ?? 0) + 1} / {lampiran.length}
          </DialogTitle>
          <div className="flex items-center gap-2">
            {lightboxIdx !== null && lampiran[lightboxIdx] && (
              <a
                href={getFoto(lampiran[lightboxIdx].path)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-1 text-xs font-black text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Asli</span>
              </a>
            )}
            <DialogClose
              aria-label="Tutup"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogClose>
          </div>
        </div>
        <div className="relative flex items-center justify-center bg-[#111111] p-3 min-h-[260px] max-h-[75dvh]">
          {lightboxIdx !== null && lampiran[lightboxIdx] && (
            <img
              src={getFoto(lampiran[lightboxIdx].path)}
              alt={`Lampiran ${lightboxIdx + 1}`}
              className="max-h-[68dvh] max-w-full rounded-[10px] object-contain"
            />
          )}
          {lampiran.length > 1 && lightboxIdx !== null && (
            <>
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() =>
                  onChangeIdx(
                    (lightboxIdx - 1 + lampiran.length) % lampiran.length,
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() => onChangeIdx((lightboxIdx + 1) % lampiran.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
