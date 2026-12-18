import * as React from "react";
import {
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  Eye,
  HardDrive,
  Layers,
  Link2,
  Loader2,
  MoreVertical,
  Pencil,
  Tag,
  Trash2,
  User,
  type LucideIcon,
} from "lucide-react";
import type { DokumenKind, DokumenRow } from "@/api/dokumen";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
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
} from "./dokumen-helpers";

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

const PREVIEWABLE_KINDS = new Set<DokumenKind>([
  "pdf",
  "gambar",
  "video",
  "audio",
]);

function InfoFact({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 text-[9.5px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
        <Icon className="h-3 w-3 shrink-0 text-[var(--red)]" strokeWidth={2.6} />
        <span>{label}</span>
      </div>
      <div className="mt-0.5 truncate text-[13px] font-black text-[var(--ink)]">
        {value}
      </div>
    </div>
  );
}

export interface DokumenDocCardProps {
  item: DokumenRow;
  canManage: boolean;
  downloading: boolean;
  onEdit: (item: DokumenRow) => void;
  onDelete: (item: DokumenRow) => void;
  onDownload: (item: DokumenRow) => void | Promise<void>;
  onCopyLink: (item: DokumenRow) => void;
}

export function DokumenDocCard({
  item,
  canManage,
  downloading,
  onEdit,
  onDelete,
  onDownload,
  onCopyLink,
}: DokumenDocCardProps) {
  const kind = rowKind(item);
  const meta = kindMeta(kind);
  const Icon = meta.icon;
  const fileUrl = getFoto(item.file_path);
  const canPreview = Boolean(fileUrl) && PREVIEWABLE_KINDS.has(kind);

  const [detailOpen, setDetailOpen] = React.useState(false);
  const [kebabOpen, setKebabOpen] = React.useState(false);

  React.useEffect(() => {
    if (!kebabOpen) return;
    const onDocClick = () => setKebabOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setKebabOpen(false);
    };
    document.addEventListener("click", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [kebabOpen]);

  return (
    <article
      {...bindContextMenu(() => ({
        title: item.nama || "Dokumen",
        subtitle: `${kategoriLabel(item.kategori)} · ${item.tahun}`,
        badge: meta.shortLabel,
        items: [
          {
            label: "Lihat Detail Dokumen",
            icon: Eye,
            tone: "blue",
            onSelect: () => setDetailOpen(true),
          },
          {
            label: "Salin Link File",
            icon: Link2,
            tone: "yellow",
            onSelect: () => onCopyLink(item),
          },
          {
            label: "Unduh File",
            icon: Download,
            tone: "green",
            onSelect: () => void onDownload(item),
          },
          { type: "separator" },
          {
            label: "Edit Dokumen",
            icon: Pencil,
            hidden: !canManage,
            onSelect: () => onEdit(item),
          },
          {
            label: "Hapus Dokumen",
            icon: Trash2,
            danger: true,
            hidden: !canManage,
            onSelect: () => onDelete(item),
          },
        ],
      }))}
      className={cn(
        "group relative rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3.5px_3.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5",
        kebabOpen && "z-20",
      )}
    >
      <button
        type="button"
        onClick={() => setDetailOpen(true)}
        aria-haspopup="dialog"
        className="relative flex w-full items-start gap-3 p-4 text-left cursor-pointer"
      >
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px] border-[2.5px] border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)]",
            meta.tileClass,
          )}
        >
          <Icon className="h-5 w-5" strokeWidth={2.4} />
        </span>

        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="pr-10 text-[15px] sm:text-base font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors break-words">
            {item.nama || "Tanpa Nama"}
          </h3>

          {item.deskripsi && (
            <p className="line-clamp-2 text-xs font-medium text-[var(--gray)]">
              {item.deskripsi}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pr-6 pt-0.5 text-[11px] font-bold text-[var(--gray)]">
            <span className="rounded-md border border-[var(--bd)]/60 bg-[var(--yellow)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--on-yellow)]">
              {kategoriLabel(item.kategori)}
            </span>
            {item.divisi && (
              <span className="rounded-md border border-[var(--bd)]/60 bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                {item.divisi}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <HardDrive className="h-3 w-3 text-[var(--red)]" />
              {formatBytes(item.ukuran_bytes)}
            </span>
            {item.created_at && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3 text-[var(--red)]" />
                {fmtTanggal(item.created_at)}
              </span>
            )}
            {item.pengunggah && (
              <span className="inline-flex items-center gap-1 truncate max-w-[170px]">
                <User className="h-3 w-3 shrink-0" />
                <span className="truncate">{item.pengunggah}</span>
              </span>
            )}
          </div>
        </div>

        <ChevronRight className="absolute bottom-3 right-4 h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5" />
      </button>

      {canManage && (
        <div
          className={cn("agenda-kebab", kebabOpen && "buka")}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="kb-btn"
            title="Aksi dokumen"
            aria-label="Aksi dokumen"
            aria-expanded={kebabOpen}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setKebabOpen((cur) => !cur);
            }}
          >
            <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.6} />
          </button>
          <div className="kb-menu" role="menu">
            <button
              type="button"
              className="kb-item"
              role="menuitem"
              onClick={() => {
                setKebabOpen(false);
                onEdit(item);
              }}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              className="kb-item hapus"
              role="menuitem"
              onClick={() => {
                setKebabOpen(false);
                onDelete(item);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Hapus</span>
            </button>
          </div>
        </div>
      )}

      <OsisDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        title={item.nama || "Tanpa Nama"}
        subtitle={`${kategoriLabel(item.kategori)} · ${item.tahun}${item.divisi ? ` · ${item.divisi}` : ""}`}
        icon={Icon}
        iconTone={KIND_TONE[kind] || "blue"}
        badge={
          <Badge variant={meta.badgeVariant} className="shrink-0">
            {meta.shortLabel}
          </Badge>
        }
        size="lg"
        showCloseButton={false}
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCopyLink(item)}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Salin Link</span>
            </Button>
            <Button
              size="sm"
              disabled={downloading}
              onClick={() => void onDownload(item)}
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Unduh</span>
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3.5px_3.5px_0_var(--sh)]">
            <div className="flex flex-wrap items-center gap-2 border-b-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-3.5 py-2.5 text-[var(--on-yellow)]">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide">
                <Tag className="h-3.5 w-3.5" strokeWidth={2.6} />
                {kategoriLabel(item.kategori)}
              </span>
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-black text-[var(--ink)]">
                <Layers className="h-3 w-3 text-[var(--red)]" strokeWidth={2.5} />
                {item.divisi || "Umum"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-3.5 py-3 sm:grid-cols-4">
              <InfoFact
                icon={CalendarDays}
                label="Tahun"
                value={String(item.tahun || "-")}
              />
              <InfoFact
                icon={HardDrive}
                label="Ukuran"
                value={formatBytes(item.ukuran_bytes)}
              />
              <InfoFact
                icon={User}
                label="Pengunggah"
                value={item.pengunggah || "-"}
              />
              <InfoFact
                icon={Clock}
                label="Diunggah"
                value={item.created_at ? fmtTanggal(item.created_at) : "-"}
              />
            </div>
          </div>

          {item.deskripsi && (
            <div className="rounded-[16px] border-2 border-[var(--line)] border-l-[4px] border-l-[var(--red)] bg-[var(--paper)] px-3.5 py-3">
              <div className="text-[10px] font-black uppercase tracking-[0.06em] text-[var(--gray)]">
                Deskripsi
              </div>
              <p className="mt-1 whitespace-pre-wrap text-xs font-semibold leading-relaxed text-[var(--ink)]">
                {item.deskripsi}
              </p>
            </div>
          )}

          {canPreview && (
            <div>
              <div className="mb-1.5 text-[10px] font-black uppercase tracking-[0.06em] text-[var(--gray)]">
                Pratinjau Dokumen
              </div>
              <div className="overflow-hidden rounded-[14px] border-2 border-[var(--line)] bg-[var(--surface)]">
                {kind === "pdf" ? (
                  <iframe
                    src={`${fileUrl}#toolbar=1&view=FitH`}
                    title={item.nama || "Preview PDF"}
                    className="h-[55vh] min-h-[340px] w-full border-0 bg-white"
                  />
                ) : kind === "gambar" ? (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block bg-[var(--paper-2)] p-2"
                    title="Buka gambar ukuran asli"
                  >
                    <img
                      src={fileUrl}
                      alt={item.nama || "Dokumen gambar"}
                      className="mx-auto max-h-[55vh] w-full rounded-[10px] object-contain"
                      loading="lazy"
                    />
                  </a>
                ) : kind === "video" ? (
                  <video
                    src={fileUrl}
                    controls
                    preload="metadata"
                    className="max-h-[55vh] w-full bg-black"
                  />
                ) : (
                  <div className="flex min-h-[140px] flex-col items-center justify-center gap-3 p-5">
                    <Icon className="h-9 w-9 text-[var(--green)]" />
                    <audio src={fileUrl} controls className="w-full max-w-md" />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </OsisDetailDialog>
    </article>
  );
}
