import * as React from "react";
import {
  Copy,
  Download,
  Eye,
  MoreVertical,
  Pencil,
  Trash2,
  User,
  ZoomIn,
} from "lucide-react";
import type { PosterRow } from "@/api/poster";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import {
  bindContextMenu,
  copyToClipboard,
} from "@/components/osis/OsisContextMenu";
import { fmtTanggal } from "./poster-helpers";

export interface PosterCardProps {
  item: PosterRow;
  editable: boolean;
  kebabOpen: boolean;
  onToggleKebab: (id: number) => void;
  onCloseKebab: () => void;
  onOpenLightbox: (id: number) => void;
  onDownload: (item: PosterRow) => void | Promise<void>;
  onEdit: (item: PosterRow) => void;
  onDelete: (item: PosterRow) => void;
}

export function PosterCard({
  item,
  editable,
  kebabOpen,
  onToggleKebab,
  onCloseKebab,
  onOpenLightbox,
  onDownload,
  onEdit,
  onDelete,
}: PosterCardProps) {
  const tgl = fmtTanggal(item.created_at);
  const [expanded, setExpanded] = React.useState(false);
  const [canExpand, setCanExpand] = React.useState(false);
  const captionRef = React.useRef<HTMLParagraphElement>(null);

  // Deteksi apakah deskripsi melebihi 4 baris supaya tombol "selengkapnya" hanya tampil bila perlu
  React.useLayoutEffect(() => {
    const el = captionRef.current;
    if (!el || expanded) return;
    const measure = () => {
      setCanExpand(el.scrollHeight > el.clientHeight + 2);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [item.caption, expanded]);

  const headerBar = (
    <div className="flex items-center justify-between gap-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] p-1 shadow-[1.5px_1.5px_0_var(--sh)]">
          <img
            src="/logo.png"
            alt="OSIS TARPAN ONE"
            className="h-full w-full object-contain"
          />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-black leading-tight text-[var(--ink)]">
            <span className="truncate">osis_tarpanone</span>
            {tgl && (
              <span className="shrink-0 text-xs font-semibold text-[var(--gray)]">
                · {tgl}
              </span>
            )}
          </div>
          {item.pengunggah && (
            <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--gray)]">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{item.pengunggah}</span>
            </div>
          )}
        </div>
      </div>

      {/* More Menu (titik tiga animasi masuk-keluar) */}
      <div
        className={cn(
          "agenda-kebab !relative !top-auto !right-auto shrink-0",
          kebabOpen && "buka",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="kb-btn"
          title="Aksi poster"
          aria-label="Aksi poster"
          aria-expanded={kebabOpen}
          onClick={() => onToggleKebab(item.id)}
        >
          <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.6} />
        </button>
        <div className="kb-menu" role="menu">
          <button
            type="button"
            className="kb-item"
            role="menuitem"
            onClick={() => {
              onCloseKebab();
              onOpenLightbox(item.id);
            }}
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span>Lihat Penuh</span>
          </button>
          <button
            type="button"
            className="kb-item"
            role="menuitem"
            onClick={() => {
              onCloseKebab();
              void onDownload(item);
            }}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span>Unduh Poster</span>
          </button>
          {editable && (
            <button
              type="button"
              className="kb-item"
              role="menuitem"
              onClick={() => {
                onCloseKebab();
                onEdit(item);
              }}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Edit Poster</span>
            </button>
          )}
          {editable && (
            <button
              type="button"
              className="kb-item hapus"
              role="menuitem"
              onClick={() => {
                onCloseKebab();
                onDelete(item);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <article
      {...bindContextMenu(() => ({
        title: item.judul || "Poster OSIS",
        subtitle: tgl || item.pengunggah || "Galeri poster",
        badge: "Poster",
        items: [
          {
            label: "Lihat Poster Penuh",
            icon: Eye,
            tone: "blue",
            onSelect: () => onOpenLightbox(item.id),
          },
          {
            label: "Unduh Poster",
            icon: Download,
            tone: "green",
            onSelect: () => void onDownload(item),
          },
          {
            label: "Salin Link Foto",
            icon: Copy,
            onSelect: () =>
              copyToClipboard(getFoto(item.foto), "URL poster disalin!"),
          },
          { type: "separator" },
          {
            label: "Edit Poster",
            icon: Pencil,
            tone: "yellow",
            hidden: !editable,
            onSelect: () => onEdit(item),
          },
          {
            label: "Hapus Poster",
            icon: Trash2,
            danger: true,
            hidden: !editable,
            onSelect: () => onDelete(item),
          },
        ],
      }))}
      className={cn(
        "relative py-5 first:pt-1 md:grid md:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] md:items-start md:gap-6",
        kebabOpen && "z-20",
      )}
    >
      {/* Header khusus mobile di atas foto (ala IG) */}
      <div className="mb-2.5 md:hidden">{headerBar}</div>

      {/* Foto Poster unboxed (mobile full-bleed, desktop kiri bersih) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpenLightbox(item.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenLightbox(item.id);
          }
        }}
        className="group relative -mx-3.5 sm:mx-0 overflow-hidden bg-[var(--paper-2)] sm:rounded-[14px] cursor-pointer"
      >
        <img
          src={getFoto(item.foto)}
          alt={item.judul || "Poster OSIS"}
          loading="lazy"
          className="block h-auto w-full object-cover md:max-h-[580px] md:object-contain transition-transform duration-300 group-hover:scale-[1.015]"
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 px-3 py-1 text-xs font-extrabold text-[var(--ink)] opacity-0 shadow-[2px_2px_0_var(--sh)] transition-opacity group-hover:opacity-100">
            <ZoomIn className="h-3.5 w-3.5" />
            <span>Lihat Penuh</span>
          </span>
        </div>
      </div>

      {/* Deskripsi (mobile di bawah foto, desktop di kolom kanan) */}
      <div className="mt-3 space-y-2.5 md:mt-0 min-w-0">
        {/* Header khusus desktop di sisi kanan */}
        <div className="hidden md:block pb-2 border-b-2 border-dashed border-[var(--line)]">
          {headerBar}
        </div>

        {item.judul && (
          <h3
            onClick={() => onOpenLightbox(item.id)}
            className="text-base sm:text-lg font-black leading-snug text-[var(--ink)] cursor-pointer hover:text-[var(--red)] transition-colors"
          >
            {item.judul}
          </h3>
        )}

        {item.caption && (
          <div className="space-y-1">
            <p
              ref={captionRef}
              className={cn(
                "text-sm font-medium leading-relaxed text-[var(--ink)]/90 whitespace-pre-line break-words",
                !expanded && "line-clamp-4",
              )}
            >
              {item.caption}
            </p>
            {(canExpand || expanded) && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-xs font-extrabold text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
              >
                {expanded ? "lebih sedikit" : "selengkapnya"}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
