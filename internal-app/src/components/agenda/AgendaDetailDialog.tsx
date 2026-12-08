import * as React from "react";
import {
  AlignLeft,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Image as ImageIcon,
  Images,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
} from "lucide-react";
import { normalizeAgendaFotos, type AgendaRow } from "@/api/agenda";
import { getFoto, getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Button } from "@/components/ui/button";
import {
  fmtTanggalLengkap,
  getSekbidIcon,
  getSekbidTone,
} from "./agenda-helpers";

export interface AgendaDetailDialogProps {
  detailItem: AgendaRow | null;
  fotoIdx: number;
  onFotoIdxChange: React.Dispatch<React.SetStateAction<number>>;
  sekbidNama: string;
  canControl: boolean;
  onClose: () => void;
  onEdit: (item: AgendaRow) => void;
  onRequestDelete: (item: AgendaRow) => void;
}

export function AgendaDetailDialog({
  detailItem,
  fotoIdx,
  onFotoIdxChange,
  sekbidNama,
  canControl,
  onClose,
  onEdit,
  onRequestDelete,
}: AgendaDetailDialogProps) {
  const detailTouchXRef = React.useRef<number | null>(null);
  const detailThumbsRef = React.useRef<HTMLDivElement | null>(null);

  const detailFotos = detailItem ? normalizeAgendaFotos(detailItem.fotos) : [];
  const safeDetailIdx =
    detailFotos.length > 0
      ? Math.max(0, Math.min(fotoIdx, detailFotos.length - 1))
      : 0;
  const activeDetailFoto = detailFotos[safeDetailIdx] || null;
  const activeImgKey =
    detailItem && activeDetailFoto
      ? `${detailItem.id}-${activeDetailFoto.path}-${safeDetailIdx}`
      : "";

  const [imgState, setImgState] = React.useState<{
    key: string;
    loaded: boolean;
    error: boolean;
  }>({ key: "", loaded: false, error: false });

  const detailImgLoaded =
    activeImgKey !== "" && imgState.key === activeImgKey && imgState.loaded;
  const detailImgError =
    activeImgKey !== "" && imgState.key === activeImgKey && imgState.error;

  // Reset status gambar saat dialog ditutup
  React.useEffect(() => {
    if (!detailItem) {
      setImgState({ key: "", loaded: false, error: false });
    }
  }, [detailItem]);

  // Keyboard lightbox navigation di modal detail
  React.useEffect(() => {
    if (!detailItem) return;
    const fotos = normalizeAgendaFotos(detailItem.fotos);
    if (fotos.length <= 1) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        onFotoIdxChange((i) => (i + 1) % fotos.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onFotoIdxChange((i) => (i - 1 + fotos.length) % fotos.length);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailItem, onFotoIdxChange]);

  // Auto-scroll thumbnail aktif agar selalu terlihat saat ganti foto
  React.useEffect(() => {
    if (!detailItem) return;
    const wrap = detailThumbsRef.current;
    if (!wrap) return;
    const activeBtn = wrap.querySelector<HTMLElement>("[data-thumb-active='1']");
    activeBtn?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [detailItem, safeDetailIdx]);

  function stepDetailFoto(delta: number) {
    if (detailFotos.length <= 1) return;
    onFotoIdxChange((i) => (i + delta + detailFotos.length) % detailFotos.length);
  }

  function pickDetailFoto(idx: number) {
    if (idx === safeDetailIdx) return;
    onFotoIdxChange(idx);
  }

  const SbIcon = getSekbidIcon(sekbidNama);

  return (
    <OsisDetailDialog
      open={Boolean(detailItem)}
      onOpenChange={(o) => !o && onClose()}
      title="Detail Agenda"
      subtitle={detailItem?.judul || undefined}
      icon={Calendar}
      iconTone="red"
      size="md"
      footer={
        detailItem && canControl ? (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(detailItem)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onRequestDelete(detailItem)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </Button>
          </>
        ) : undefined
      }
    >
      {detailItem && (
        <>
          {/* Detail Hero */}
          <OsisDetailHero
            chips={
              <>
                <span
                  className={cn(
                    "agenda-sekbid-tag !max-w-full",
                    getSekbidTone(detailItem.sekbid_id),
                  )}
                >
                  <SbIcon className="h-3 w-3 shrink-0" strokeWidth={2.5} />
                  <span className="truncate">{sekbidNama}</span>
                </span>
                {detailFotos.length > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2.5 py-0.5 text-[11px] font-black text-[var(--tone-blue-fg)]">
                    <Images className="h-3 w-3" strokeWidth={2.5} />
                    <span>{detailFotos.length} foto</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-black text-[var(--gray)]">
                    <ImageIcon className="h-3 w-3" strokeWidth={2.4} />
                    <span>Tanpa foto</span>
                  </span>
                )}
              </>
            }
            title={detailItem.judul || "Tanpa judul"}
          />

          {/* KV Grid: Tanggal (wide), Tempat, Diunggah oleh */}
          <div className="grid grid-cols-2 gap-2.5">
            <OsisKvTile
              label="Tanggal"
              value={fmtTanggalLengkap(detailItem.tanggal)}
              icon={CalendarDays}
              tone="blue"
              wide
            />
            <OsisKvTile
              label="Tempat"
              value={detailItem.lokasi || "-"}
              icon={MapPin}
              tone="green"
            />
            <OsisKvTile
              label="Diunggah oleh"
              value={
                String(detailItem.pengunggah || "").trim() || "Tidak diketahui"
              }
              icon={CloudUpload}
              tone="yellow"
            />
          </div>

          {/* Deskripsi Agenda */}
          {detailItem.deskripsi && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.07em] text-[var(--gray)]">
                <AlignLeft
                  className="h-3.5 w-3.5 text-[var(--red)]"
                  strokeWidth={2.5}
                />
                <span>Deskripsi Agenda</span>
              </div>
              <div className="whitespace-pre-wrap break-words rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 text-sm font-semibold leading-relaxed text-[var(--ink)] shadow-[2px_2px_0_rgba(15,10,11,0.1)]">
                {detailItem.deskripsi}
              </div>
            </div>
          )}

          {/* Dokumentasi Foto Stage + Thumbs */}
          {activeDetailFoto && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-[0.07em] text-[var(--gray)]">
                <span className="inline-flex items-center gap-1.5">
                  <Images
                    className="h-3.5 w-3.5 text-[var(--red)]"
                    strokeWidth={2.5}
                  />
                  <span>Dokumentasi Foto</span>
                </span>
                <span>{detailFotos.length} foto</span>
              </div>

              <div
                className="agenda-detail-stage"
                onTouchStart={(e) => {
                  if (detailFotos.length <= 1) return;
                  detailTouchXRef.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = detailTouchXRef.current;
                  detailTouchXRef.current = null;
                  if (startX === null || detailFotos.length <= 1) return;
                  const endX = e.changedTouches[0]?.clientX ?? startX;
                  const dx = endX - startX;
                  if (Math.abs(dx) >= 44) {
                    stepDetailFoto(dx < 0 ? 1 : -1);
                  }
                }}
              >
                {!detailImgLoaded && !detailImgError && (
                  <div className="absolute inset-0 z-10 grid place-items-center bg-[#111]/70">
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--yellow)]" />
                  </div>
                )}
                {detailImgError ? (
                  <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 px-4 text-center text-white/75">
                    <ImageIcon className="h-8 w-8 text-[var(--yellow)]" />
                    <span className="text-xs font-bold">
                      Foto tidak dapat dimuat
                    </span>
                  </div>
                ) : (
                  <img
                    key={`${activeDetailFoto.path}-${safeDetailIdx}`}
                    ref={(el) => {
                      if (el && el.complete && el.naturalWidth > 0) {
                        setImgState((prev) =>
                          prev.key === activeImgKey && prev.loaded
                            ? prev
                            : { key: activeImgKey, loaded: true, error: false },
                        );
                      }
                    }}
                    src={getFoto(activeDetailFoto.path)}
                    onLoad={() =>
                      setImgState({
                        key: activeImgKey,
                        loaded: true,
                        error: false,
                      })
                    }
                    onError={() =>
                      setImgState({
                        key: activeImgKey,
                        loaded: true,
                        error: true,
                      })
                    }
                    alt={detailItem.judul || "Foto agenda"}
                    className={cn(
                      "transition-opacity duration-200",
                      detailImgLoaded ? "opacity-100" : "opacity-0",
                    )}
                  />
                )}
                {detailFotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="agenda-detail-nav prev"
                      title="Sebelumnya"
                      aria-label="Foto sebelumnya"
                      onClick={() => stepDetailFoto(-1)}
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={2.6} />
                    </button>
                    <button
                      type="button"
                      className="agenda-detail-nav next"
                      title="Berikutnya"
                      aria-label="Foto berikutnya"
                      onClick={() => stepDetailFoto(1)}
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={2.6} />
                    </button>
                    <span className="agenda-detail-count">
                      {safeDetailIdx + 1} / {detailFotos.length}
                    </span>
                  </>
                )}
              </div>

              {detailFotos.length > 1 && (
                <div ref={detailThumbsRef} className="agenda-detail-thumbs">
                  {detailFotos.map((f, idx) => (
                    <button
                      key={`${f.path}-${idx}`}
                      type="button"
                      data-thumb-active={idx === safeDetailIdx ? "1" : "0"}
                      onClick={() => pickDetailFoto(idx)}
                      title={`Foto ${idx + 1}`}
                    >
                      <img
                        src={getThumb(f.path)}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fb) {
                            img.dataset.fb = "1";
                            img.src = getFoto(f.path);
                          }
                        }}
                        alt=""
                        loading="lazy"
                        className={cn(idx === safeDetailIdx && "aktif")}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </OsisDetailDialog>
  );
}
