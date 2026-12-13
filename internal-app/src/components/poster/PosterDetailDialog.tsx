import * as React from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MoreVertical,
  Pencil,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { PosterRow } from "@/api/poster";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { copyToClipboard } from "@/components/osis/OsisContextMenu";
import { fmtTanggal, fmtTanggalLengkap } from "./poster-helpers";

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

interface DetailSnapshot {
  item: PosterRow | null;
  index: number;
  total: number;
  canEdit: boolean;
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
  const open = Boolean(lightboxItem);
  const [rendered, setRendered] = React.useState(open);
  const [shown, setShown] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [swipeX, setSwipeX] = React.useState(0);
  const [isSwiping, setIsSwiping] = React.useState(false);

  const boxRef = React.useRef<HTMLDivElement>(null);
  const downOnBackdropRef = React.useRef(false);
  const swipeRef = React.useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    startTs: number;
    axis: "none" | "x" | "y";
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    startTs: 0,
    axis: "none",
  });

  // Tahan snapshot konten terakhir saat fade-out agar tidak kosong mendadak
  const snapRef = React.useRef<DetailSnapshot>({
    item: lightboxItem,
    index: lightboxIndex,
    total: visibleRows.length,
    canEdit,
  });
  if (open && lightboxItem) {
    snapRef.current = {
      item: lightboxItem,
      index: lightboxIndex,
      total: visibleRows.length,
      canEdit,
    };
  }
  const view = open
    ? {
        item: lightboxItem,
        index: lightboxIndex,
        total: visibleRows.length,
        canEdit,
      }
    : snapRef.current;

  if (open && !rendered) {
    setRendered(true);
  }

  // Tutup kebab menu saat pindah poster atau modal ditutup
  React.useEffect(() => {
    setMenuOpen(false);
    setSwipeX(0);
    setIsSwiping(false);
  }, [lightboxId, open]);

  // Fase unmount setelah animasi fade-out (155ms)
  React.useEffect(() => {
    if (open) return;
    setShown(false);
    const t = window.setTimeout(() => {
      setRendered(false);
    }, 155);
    return () => window.clearTimeout(t);
  }, [open]);

  // Fase fade-in langsung di frame pertama setelah mount
  React.useLayoutEffect(() => {
    if (!rendered || !open) return;
    if (boxRef.current) void boxRef.current.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      setShown(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [rendered, open]);

  // Body scroll lock aman dengan overlay lain
  React.useEffect(() => {
    if (!rendered) return;
    document.body.style.overflow = "hidden";
    return () => {
      if (
        !document.querySelector(".osis-sheet.open") &&
        !document.querySelector(".osis-det-modal.open")
      ) {
        document.body.style.overflow = "";
      }
    };
  }, [rendered]);

  const closeModal = React.useCallback(() => {
    setMenuOpen(false);
    onChangeLightboxId(null);
  }, [onChangeLightboxId]);

  useOverlayBackClose(open, closeModal);

  const stepPoster = React.useCallback(
    (delta: -1 | 1) => {
      if (visibleRows.length <= 1) return;
      onChangeLightboxId((cur) => {
        const idx = visibleRows.findIndex((p) => p.id === cur);
        if (idx < 0) return cur;
        return visibleRows[(idx + delta + visibleRows.length) % visibleRows.length]
          .id;
      });
    },
    [visibleRows, onChangeLightboxId],
  );

  // Navigasi keyboard (Escape + ArrowLeft/ArrowRight)
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.querySelector(
          '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport], [role="dialog"][data-state="open"], .osis-sheet.open',
        )
      ) {
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (menuOpen) {
          setMenuOpen(false);
        } else {
          closeModal();
        }
      } else if (e.key === "ArrowRight") {
        stepPoster(1);
      } else if (e.key === "ArrowLeft") {
        stepPoster(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, menuOpen, closeModal, stepPoster]);

  // Swipe horizontal pada area gambar untuk pindah poster di HP/desktop
  function onStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (visibleRows.length <= 1) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest("button, a")) return;
    swipeRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      startTs: performance.now(),
      axis: "none",
    };
  }

  function onStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = swipeRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.lastX = e.clientX;

    if (st.axis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        st.axis = "x";
        setIsSwiping(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        st.axis = "y";
        st.active = false;
        return;
      }
    }

    if (st.axis === "x") {
      setSwipeX(Math.max(-110, Math.min(110, dx * 0.7)));
    }
  }

  function finishStageSwipe(
    e: React.PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) {
    const st = swipeRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const wasX = st.axis === "x";
    const dx = (e.clientX || st.lastX) - st.startX;
    const dt = Math.max(1, performance.now() - st.startTs);
    const vx = Math.abs(dx) / dt;
    st.active = false;
    st.axis = "none";

    if (wasX) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      setIsSwiping(false);
      setSwipeX(0);
      if (
        !cancelled &&
        (Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && vx >= 0.35))
      ) {
        stepPoster(dx < 0 ? 1 : -1);
      }
    }
  }

  if (!rendered || !view.item) return null;

  const item = view.item;
  const fotoUrl = getFoto(item.foto);
  const tglSingkat = fmtTanggal(item.created_at);
  const tglLengkap = fmtTanggalLengkap(item.created_at);
  const hasMultiple = view.total > 1 && view.index >= 0;

  const headerContent = (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] p-0.5 shadow-[1.5px_1.5px_0_var(--sh)]">
          <img
            src="/logo.png"
            alt="OSIS TARPAN ONE"
            className="h-full w-full object-contain"
          />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-black leading-tight text-[var(--ink)]">
            <span className="truncate">osis_tarpanone</span>
            {tglSingkat && (
              <span className="shrink-0 text-[11px] font-semibold text-[var(--gray)]">
                · {tglSingkat}
              </span>
            )}
          </div>
          {item.pengunggah && (
            <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--gray)] leading-tight mt-0.5">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{item.pengunggah}</span>
            </div>
          )}
        </div>
      </div>

      {/* Cuma 3 tombol ikon rapi: Unduh, Menu ⋮ (Buka Asli/Salin/Edit/Hapus), & Tutup */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={downloading}
          onClick={() => void onDownload(item)}
          aria-label="Unduh poster"
          title="Unduh poster"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50 cursor-pointer"
        >
          {downloading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
          )}
        </button>

        <div
          className={cn(
            "agenda-kebab !relative !top-auto !right-auto shrink-0",
            menuOpen && "buka",
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="kb-btn !h-8 !w-8 !rounded-[9px] !bg-[var(--paper-2)] hover:!bg-[var(--surface)]"
            title="Opsi lainnya"
            aria-label="Opsi lainnya"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.6} />
          </button>
          <div className="kb-menu" role="menu">
            <a
              href={fotoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="kb-item no-underline"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Buka Gambar Asli</span>
            </a>
            <button
              type="button"
              className="kb-item"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                copyToClipboard(fotoUrl, "URL poster disalin!");
              }}
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Salin Link</span>
            </button>
            {view.canEdit && (
              <button
                type="button"
                className="kb-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(item);
                }}
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>Edit Poster</span>
              </button>
            )}
            {view.canEdit && (
              <button
                type="button"
                className="kb-item hapus"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(item);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>Hapus Poster</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={closeModal}
          aria-label="Tutup"
          title="Tutup (Esc)"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--red)] hover:text-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </>
  );

  return createPortal(
    <div
      data-osis-detail-dialog={open ? "open" : "closing"}
      role="dialog"
      aria-modal="true"
      aria-label={item.judul || "Detail Poster"}
      className={cn("osis-det-modal !p-2.5 sm:!p-5", shown && "open")}
      onMouseDown={(e) => {
        downOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (downOnBackdropRef.current && e.target === e.currentTarget) {
          closeModal();
        }
        downOnBackdropRef.current = false;
      }}
    >
      <div className="osis-det-bg" aria-hidden="true" />

      <div
        ref={boxRef}
        className="osis-det-box [&::before]:hidden !max-w-[1060px] !max-h-[92dvh] md:!h-[min(88dvh,760px)] md:!max-h-[min(88dvh,760px)]"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => {
          if (menuOpen) setMenuOpen(false);
        }}
      >
        {/* Top bar sticky khusus Mobile */}
        <div className="relative z-30 flex shrink-0 items-center justify-between gap-2.5 border-b-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 md:hidden">
          {headerContent}
        </div>

        {/* Konten: Mobile = scroll vertikal menyatu, Desktop = split 2 kolom ala IG */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
          {/* Kiri / Atas: Stage Preview Poster Besar Full-Focus */}
          <div
            className="relative flex shrink-0 items-center justify-center overflow-hidden bg-[#0c0b0e] touch-pan-y select-none md:min-h-0 md:flex-1"
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={(e) => finishStageSwipe(e, false)}
            onPointerCancel={(e) => finishStageSwipe(e, true)}
          >
            <img
              key={item.id}
              src={fotoUrl}
              alt={item.judul || "Poster OSIS"}
              draggable={false}
              className={cn(
                "block max-h-[68dvh] min-h-[240px] w-full object-contain md:h-full md:max-h-full md:w-full",
                !isSwiping && "transition-transform duration-200 ease-out",
              )}
              style={
                swipeX !== 0
                  ? { transform: `translate3d(${swipeX}px, 0, 0)` }
                  : undefined
              }
            />

            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={() => stepPoster(-1)}
                  aria-label="Poster sebelumnya"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-sm transition-all cursor-pointer hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  onClick={() => stepPoster(1)}
                  aria-label="Poster berikutnya"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-sm transition-all cursor-pointer hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
                </button>
                <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm tabular">
                  {view.index + 1} / {view.total}
                </div>
              </>
            )}
          </div>

          {/* Kanan / Bawah: Panel Info Polos & Lega (tanpa footer 5 tombol!) */}
          <div className="flex flex-col bg-[var(--surface)] md:min-h-0 md:w-[340px] lg:w-[380px] md:shrink-0 md:border-l-[2.5px] md:border-[var(--bd)]">
            {/* Header khusus Desktop */}
            <div className="relative z-30 hidden shrink-0 items-center justify-between gap-2.5 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-3 md:flex">
              {headerContent}
            </div>

            <div className="space-y-3 p-4 sm:p-5 md:flex-1 md:overflow-y-auto">
              {item.judul && (
                <h2 className="text-base sm:text-lg font-black leading-snug tracking-tight text-[var(--ink)]">
                  {item.judul}
                </h2>
              )}

              {item.caption && (
                <p className="text-sm font-medium leading-relaxed text-[var(--ink)]/90 whitespace-pre-line break-words">
                  {item.caption}
                </p>
              )}

              <div className="pt-2 border-t border-dashed border-[var(--line)] text-[11.5px] font-semibold text-[var(--gray)]">
                {tglLengkap}
                {item.pengunggah ? ` · Diunggah oleh ${item.pengunggah}` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
