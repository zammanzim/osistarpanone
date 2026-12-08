import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Newspaper,
  Pencil,
  Trash2,
} from "lucide-react";
import type { PosterRow } from "@/api/poster";
import { getFoto } from "@/lib/r2";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fmtTanggalLengkap } from "./poster-helpers";

export interface PosterDetailDialogProps {
  lightboxId: number | null;
  lightboxItem: PosterRow | null;
  lightboxIndex: number;
  visibleRows: PosterRow[];
  downloading: boolean;
  canEdit: boolean;
  onChangeLightboxId: React.Dispatch<React.SetStateAction<number | null>>;
  onDownload: (item: PosterRow) => void | Promise<void>;
  onEdit: (item: PosterRow) => void;
  onDelete: (item: PosterRow) => void;
}

export function PosterDetailDialog({
  lightboxId,
  lightboxItem,
  lightboxIndex,
  visibleRows,
  downloading,
  canEdit,
  onChangeLightboxId,
  onDownload,
  onEdit,
  onDelete,
}: PosterDetailDialogProps) {
  // Keyboard navigation in lightbox
  React.useEffect(() => {
    if (lightboxId === null || visibleRows.length <= 1) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        onChangeLightboxId((cur) => {
          const idx = visibleRows.findIndex((p) => p.id === cur);
          if (idx < 0) return cur;
          return visibleRows[(idx + 1) % visibleRows.length].id;
        });
      } else if (e.key === "ArrowLeft") {
        onChangeLightboxId((cur) => {
          const idx = visibleRows.findIndex((p) => p.id === cur);
          if (idx < 0) return cur;
          return visibleRows[(idx - 1 + visibleRows.length) % visibleRows.length]
            .id;
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxId, visibleRows, onChangeLightboxId]);

  return (
    <OsisDetailDialog
      open={Boolean(lightboxItem)}
      onOpenChange={(o) => !o && onChangeLightboxId(null)}
      title={lightboxItem?.judul || "Detail Poster"}
      subtitle={
        lightboxItem ? (
          <span>
            {fmtTanggalLengkap(lightboxItem.created_at)}
            {lightboxItem.pengunggah
              ? ` · oleh ${lightboxItem.pengunggah}`
              : ""}
          </span>
        ) : undefined
      }
      icon={Newspaper}
      iconTone="yellow"
      badge={<Badge variant="yellow">Poster OSIS</Badge>}
      size="xl"
      footer={
        lightboxItem ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={downloading}
              onClick={() => void onDownload(lightboxItem)}
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Unduh</span>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a
                href={getFoto(lightboxItem.foto)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Asli</span>
              </a>
            </Button>
            {canEdit && (
              <>
                <Button
                  variant="yellow"
                  size="sm"
                  onClick={() => onEdit(lightboxItem)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onDelete(lightboxItem)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </Button>
              </>
            )}
          </>
        ) : undefined
      }
    >
      {lightboxItem && (
        <>
          {/* Full-res Image Viewer */}
          <div className="relative overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[#0f0e11] shadow-[4px_4px_0_var(--sh)]">
            <img
              src={getFoto(lightboxItem.foto)}
              alt={lightboxItem.judul || "Poster OSIS"}
              className="mx-auto max-h-[60vh] w-full object-contain"
            />

            {visibleRows.length > 1 && lightboxIndex >= 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeLightboxId(
                      visibleRows[
                        (lightboxIndex - 1 + visibleRows.length) %
                          visibleRows.length
                      ].id,
                    )
                  }
                  aria-label="Poster sebelumnya"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-colors cursor-pointer hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeLightboxId(
                      visibleRows[(lightboxIndex + 1) % visibleRows.length].id,
                    )
                  }
                  aria-label="Poster berikutnya"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-colors cursor-pointer hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div className="absolute bottom-2.5 right-2.5 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-0.5 text-xs font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)] tabular">
                  {lightboxIndex + 1} / {visibleRows.length}
                </div>
              </>
            )}
          </div>

          {lightboxItem.caption && (
            <div className="rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-3.5 text-sm font-medium leading-relaxed shadow-[3px_3px_0_var(--sh)] whitespace-pre-line">
              {lightboxItem.caption}
            </div>
          )}
        </>
      )}
    </OsisDetailDialog>
  );
}
