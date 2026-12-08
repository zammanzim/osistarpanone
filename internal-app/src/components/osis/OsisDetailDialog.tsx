import * as React from "react";
import { createPortal } from "react-dom";
import { Info, X, type LucideIcon } from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type OsisDetailTone =
  | "yellow"
  | "red"
  | "green"
  | "blue"
  | "amber"
  | "purple"
  | "ink";

export type OsisDetailSize = "sm" | "md" | "lg" | "xl";

const ICON_TONE_CLS: Record<OsisDetailTone, string> = {
  yellow: "bg-[var(--yellow)] text-[var(--on-yellow)]",
  red: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  green: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  blue: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  amber: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  purple: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  ink: "bg-[var(--inv-bg)] text-[var(--yellow)]",
};

const SIZE_CLS: Record<OsisDetailSize, string> = {
  sm: "max-w-[448px]",
  md: "max-w-[580px]",
  lg: "max-w-[660px]",
  xl: "max-w-[780px]",
};

export interface OsisDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  iconTone?: OsisDetailTone;
  badge?: React.ReactNode;
  size?: OsisDetailSize;
  /** Konten sisi kanan / utama footer yang selalu pinned di bawah. */
  footer?: React.ReactNode;
  /** Tampilkan tombol "Tutup" di sisi kiri footer (default: true). */
  showCloseButton?: boolean;
  /** Sembunyikan footer sepenuhnya (berguna jika tidak ada aksi dan cukup tombol X). */
  hideFooter?: boolean;
  bodyClassName?: string;
  className?: string;
  children: React.ReactNode;
}

interface Snapshot {
  title: string;
  subtitle?: React.ReactNode;
  icon: LucideIcon;
  iconTone: OsisDetailTone;
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Universal Detail Popup 1:1 (kembaran OsisSheet khusus modal baca/detail):
 * - Header (ikon kotak + judul + tombol X) & Footer aksi selalu pinned.
 * - Body scroll independen di dalam card.
 * - Animasi fade-in & fade-out 2-fase (rendered + shown via double rAF) +
 *   snapshot konten terakhir saat menutup agar tidak collapse/kosong ketika
 *   state detailItem di-set null sebelum transisi fade-out selesai.
 */
export function OsisDetailDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  icon = Info,
  iconTone = "yellow",
  badge,
  size = "md",
  footer,
  showCloseButton = true,
  hideFooter = false,
  bodyClassName,
  className,
  children,
}: OsisDetailDialogProps) {
  const [rendered, setRendered] = React.useState(open);
  const [shown, setShown] = React.useState(false);

  const boxRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const downOnBackdropRef = React.useRef(false);

  // Simpan snapshot konten terakhir saat open=true agar fade-out tetap utuh (tidak langsung kosong)
  const snapRef = React.useRef<Snapshot>({
    title,
    subtitle,
    icon,
    iconTone,
    badge,
    footer,
    children,
  });
  if (open) {
    snapRef.current = {
      title,
      subtitle,
      icon,
      iconTone,
      badge,
      footer,
      children,
    };
  }
  const view = open ? { title, subtitle, icon, iconTone, badge, footer, children } : snapRef.current;

  // Mount sinkron saat open=true agar tidak ada jeda 1 frame sebelum fade-in dimulai
  if (open && !rendered) {
    setRendered(true);
  }

  // Tahan DOM selama fade-out (155ms), lalu unmount
  React.useEffect(() => {
    if (open) return;
    setShown(false);
    const t = window.setTimeout(() => {
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      setRendered(false);
    }, 155);
    return () => window.clearTimeout(t);
  }, [open]);

  // Jalankan fade-in + pop langsung di frame pertama setelah DOM ter-mount
  React.useLayoutEffect(() => {
    if (!rendered || !open) return;
    if (boxRef.current) void boxRef.current.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      setShown(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [rendered, open]);

  // Body scroll lock aman dengan modal/sheet lain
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

  // Tombol Back HP / browser nutup modal detail kayak Esc
  useOverlayBackClose(open, () => onOpenChange(false));

  // Tutup dengan tombol Escape (hormati overlay yang lebih tinggi: ConfirmDialog, Lightbox, Dropdown, DatePicker)
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (
        document.querySelector(
          '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport], [role="dialog"][data-state="open"], .osis-sheet.open',
        )
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      onOpenChange(false);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onOpenChange]);

  if (!rendered) return null;

  const HeaderIcon = view.icon;
  const renderFooter = !hideFooter && (Boolean(view.footer) || showCloseButton);

  return createPortal(
    <div
      data-osis-detail-dialog={open ? "open" : "closing"}
      role="dialog"
      aria-modal="true"
      aria-label={view.title}
      className={cn("osis-det-modal", shown && "open")}
      onMouseDown={(e) => {
        downOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (downOnBackdropRef.current && e.target === e.currentTarget) {
          onOpenChange(false);
        }
        downOnBackdropRef.current = false;
      }}
    >
      <div className="osis-det-bg" aria-hidden="true" />

      <div
        ref={boxRef}
        className={cn("osis-det-box", SIZE_CLS[size], className)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="osis-det-head">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              className={cn(
                "flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]",
                ICON_TONE_CLS[view.iconTone],
              )}
            >
              <HeaderIcon className="h-[17px] w-[17px]" strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="truncate text-[0.98rem] sm:text-[1.05rem] font-black tracking-tight text-[var(--ink)] leading-snug">
                  {view.title}
                </h2>
                {view.badge && (
                  <div className="shrink-0 flex items-center gap-1">
                    {view.badge}
                  </div>
                )}
              </div>
              {view.subtitle && (
                <div className="truncate text-[11.5px] font-semibold text-[var(--gray)] leading-snug mt-0.5">
                  {view.subtitle}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Tutup"
            title="Tutup (Esc)"
            className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--red)] hover:text-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div ref={bodyRef} className={cn("osis-det-body", bodyClassName)}>
          {view.children}
        </div>

        {/* Pinned Footer */}
        {renderFooter && (
          <div className="osis-det-foot">
            {showCloseButton && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                <X className="h-3.5 w-3.5" />
                <span>Tutup</span>
              </Button>
            )}
            {view.footer && (
              <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
                {view.footer}
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
