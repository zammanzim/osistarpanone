import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Link2,
  Loader2,
} from "lucide-react";
import type { DokumenKind, DokumenRow } from "@/api/dokumen";
import { getFoto } from "@/lib/r2";
import {
  OsisDetailDialog,
  type OsisDetailTone,
} from "@/components/osis/OsisDetailDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fmtTanggal,
  formatBytes,
  kategoriLabel,
  kindMeta,
  rowKind,
} from "../dokumen-helpers";

const KIND_TONE: Record<DokumenKind, OsisDetailTone> = {
  pdf: "red",
  gambar: "blue",
  video: "purple",
  audio: "green",
  word: "blue",
  excel: "green",
  presentasi: "amber",
  teks: "purple",
  arsip: "amber",
  lainnya: "ink",
};

export interface DrivePreviewDialogProps {
  doc: DokumenRow | null;
  docList: DokumenRow[];
  downloadingId: number | null;
  onClose: () => void;
  onSelectDoc: (doc: DokumenRow) => void;
  onDownload: (doc: DokumenRow) => void | Promise<void>;
  onCopyLink: (doc: DokumenRow) => void;
}

export function DrivePreviewDialog({
  doc,
  docList,
  downloadingId,
  onClose,
  onSelectDoc,
  onDownload,
  onCopyLink,
}: DrivePreviewDialogProps) {
  const idx = doc ? docList.findIndex((d) => d.id === doc.id) : -1;
  const prevDoc = idx > 0 ? docList[idx - 1] : null;
  const nextDoc = idx >= 0 && idx < docList.length - 1 ? docList[idx + 1] : null;

  React.useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && prevDoc) {
        e.preventDefault();
        onSelectDoc(prevDoc);
      } else if (e.key === "ArrowRight" && nextDoc) {
        e.preventDefault();
        onSelectDoc(nextDoc);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, prevDoc, nextDoc, onSelectDoc]);

  if (!doc) return null;

  const kind = rowKind(doc);
  const meta = kindMeta(kind);
  const Icon = meta.icon;
  const fileUrl = getFoto(doc.file_path);

  return (
    <OsisDetailDialog
      open={Boolean(doc)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={doc.nama || "Dokumen"}
      subtitle={`${kategoriLabel(doc.kategori)} · ${formatBytes(doc.ukuran_bytes)} · ${doc.created_at ? fmtTanggal(doc.created_at) : ""}`}
      icon={Icon}
      iconTone={KIND_TONE[kind] || "blue"}
      badge={
        <Badge variant={meta.badgeVariant} className="shrink-0">
          {meta.shortLabel}
        </Badge>
      }
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!prevDoc}
              onClick={() => prevDoc && onSelectDoc(prevDoc)}
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Sebelumnya</span>
            </Button>
            <span className="px-1.5 text-[11px] font-black text-[var(--gray)] tabular">
              {idx >= 0 ? `${idx + 1}/${docList.length}` : ""}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!nextDoc}
              onClick={() => nextDoc && onSelectDoc(nextDoc)}
            >
              <span className="hidden sm:inline">Berikutnya</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-1.5">
            {fileUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  window.open(fileUrl, "_blank", "noopener,noreferrer")
                }
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Tab Baru</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCopyLink(doc)}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Salin Link</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={downloadingId === doc.id}
              onClick={() => void onDownload(doc)}
            >
              {downloadingId === doc.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Unduh</span>
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="overflow-hidden rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)]">
          {kind === "pdf" && fileUrl ? (
            <iframe
              src={`${fileUrl}#toolbar=1&view=FitH`}
              title={doc.nama}
              className="h-[60vh] min-h-[360px] w-full border-0 bg-white"
            />
          ) : kind === "gambar" && fileUrl ? (
            <img
              src={fileUrl}
              alt={doc.nama}
              className="mx-auto max-h-[60vh] w-full object-contain p-2"
            />
          ) : kind === "video" && fileUrl ? (
            <video
              src={fileUrl}
              controls
              preload="metadata"
              className="max-h-[60vh] w-full bg-black"
            />
          ) : kind === "audio" && fileUrl ? (
            <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 p-6">
              <Icon className="h-10 w-10 text-[var(--green)]" />
              <audio src={fileUrl} controls className="w-full max-w-md" />
            </div>
          ) : (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] shadow-[3px_3px_0_var(--sh)]">
                <Icon className="h-7 w-7 text-[var(--ink)]" />
              </span>
              <div className="space-y-1">
                <div className="text-sm font-black text-[var(--ink)]">
                  Pratinjau langsung tidak tersedia untuk tipe {meta.shortLabel}
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Klik Unduh atau Tab Baru untuk membuka file ini.
                </p>
              </div>
            </div>
          )}
        </div>

        {doc.deskripsi && (
          <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-medium text-[var(--ink)] whitespace-pre-wrap">
            {doc.deskripsi}
          </div>
        )}
      </div>
    </OsisDetailDialog>
  );
}
