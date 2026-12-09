import * as React from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

export interface OsisSearchBarProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  filterTitle?: string;
  /** Jumlah filter aktif di dalam panel (tidak termasuk teks pencarian). */
  activeFilterCount?: number;
  /** Tampilkan tombol Reset Filter di panel. */
  showReset?: boolean;
  onReset?: () => void;
  /** Isi field filter di dalam .osis-sb-fields. Bila kosong, bagian Filter disembunyikan. */
  children?: React.ReactNode;
  /** Dipertahankan untuk kompatibilitas API; Opsi C selalu tampil sebagai Compact Pill di konten + Spotlight modal. */
  mountInHeader?: boolean;
}

/**
 * Compact Pill -> Spotlight Command Search & Filter (berlaku serentak di semua halaman):
 * - Header atas jadi 100% bersih & lega.
 * - Di halaman tampil 1 pill mungil sticky di kanan atas ("Cari..." + badge Filter + Ctrl K).
 * - Diklik atau tekan Ctrl/Cmd+K -> buka Spotlight Modal fokus dengan input besar + semua filter langsung terbuka.
 */
export function OsisSearchBar({
  value,
  onChange,
  placeholder = "Cari...",
  filterTitle = "Filter",
  activeFilterCount = 0,
  showReset = false,
  onReset,
  children,
}: OsisSearchBarProps) {
  const [open, setOpen] = React.useState(false);
  const [rendered, setRendered] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const dialogRef = React.useRef<HTMLDivElement>(null);

  const isMac = React.useMemo(
    () =>
      typeof navigator !== "undefined" &&
      /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    [],
  );

  // Back HP nutup Spotlight modal
  useOverlayBackClose(open, () => setOpen(false));

  // Smooth mount / unmount animasi Spotlight
  React.useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    setShown(false);
    const t = window.setTimeout(() => setRendered(false), 180);
    return () => window.clearTimeout(t);
  }, [open]);

  React.useEffect(() => {
    if (!rendered || !open) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setShown(true);
        inputRef.current?.focus();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [rendered, open]);

  // Shortcut Ctrl+K / Cmd+K untuk toggle Spotlight & Escape untuk tutup
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && open) {
        if (
          document.querySelector(
            '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport]',
          )
        ) {
          return;
        }
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Kunci scroll latar belakang saat Spotlight terbuka
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const hasFilterPanel = Boolean(children);
  const trimmedQ = value.trim();
  const hasQuery = trimmedQ.length > 0;
  const hasAnyActive = activeFilterCount > 0 || hasQuery;

  function handleQuickClear(e: React.MouseEvent) {
    e.stopPropagation();
    if (onReset) {
      onReset();
    }
    if (value) {
      onChange("");
    }
  }

  function handleOverlayMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const tgt = e.target as Element | null;
    if (
      tgt?.closest?.(
        "[data-osis-ctx-menu], [data-osis-dd-portal], [data-osis-dp-portal], [data-radix-popper-content-wrapper]",
      )
    ) {
      return;
    }
    if (dialogRef.current && !dialogRef.current.contains(e.target as Node)) {
      setOpen(false);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <>
      {/* Floating Compact Trigger Pill di pojok kanan atas (0px makan ruang di konten) */}
      <div className={cn("osis-spot-bar print:hidden", open && "is-hidden")}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          title={
            hasAnyActive
              ? "Ubah pencarian & filter"
              : `Cari${hasFilterPanel ? " & Filter" : ""} (${isMac ? "⌘K" : "Ctrl+K"})`
          }
          className={cn(
            "osis-spot-pill",
            hasAnyActive && "is-active",
            open && "is-open",
          )}
        >
          <Search className="osis-spot-pill-ico" strokeWidth={2.6} />

          {hasQuery ? (
            <span className="osis-spot-pill-q">{trimmedQ}</span>
          ) : (
            <span className="osis-spot-pill-ph">Cari...</span>
          )}

          {hasFilterPanel && (
            <>
              <span className="osis-spot-pill-sep" aria-hidden="true" />
              <span className="osis-spot-pill-flt">
                <SlidersHorizontal
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={2.5}
                />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="osis-sb-badge">{activeFilterCount}</span>
                )}
              </span>
            </>
          )}

          {!hasAnyActive && (
            <kbd className="osis-spot-kbd hidden sm:inline-flex">
              {isMac ? "⌘K" : "Ctrl K"}
            </kbd>
          )}
        </button>

        {hasAnyActive && (
          <button
            type="button"
            onClick={handleQuickClear}
            title="Hapus pencarian & reset filter"
            aria-label="Hapus pencarian dan reset filter"
            className="osis-spot-quick-clear"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.7} />
          </button>
        )}
      </div>

      {/* Spotlight Command Modal */}
      {rendered && (
        <div
          className={cn("osis-spot-overlay print:hidden", shown && "open")}
          onMouseDown={handleOverlayMouseDown}
          role="dialog"
          aria-modal="true"
          aria-label={hasFilterPanel ? `Cari & ${filterTitle}` : "Pencarian"}
        >
          <div ref={dialogRef} className="osis-spot-dialog">
            {/* Input Spotlight */}
            <div className="osis-spot-input-row">
              <Search
                className="osis-spot-input-ico"
                strokeWidth={2.6}
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setOpen(false);
                  }
                }}
                className="osis-spot-input"
                placeholder={placeholder}
                autoComplete="off"
              />
              {value.length > 0 && (
                <button
                  type="button"
                  className="osis-sb-clear"
                  title="Hapus kata kunci"
                  aria-label="Hapus kata kunci"
                  onClick={() => {
                    onChange("");
                    inputRef.current?.focus();
                  }}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.6} />
                </button>
              )}
              <button
                type="button"
                className="osis-sb-close"
                title="Tutup (Esc)"
                aria-label="Tutup pencarian"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" strokeWidth={2.6} />
              </button>
            </div>

            {/* Filter Section langsung terbuka di dalam Spotlight */}
            {hasFilterPanel && (
              <div className="osis-spot-body">
                <div className="osis-sb-panel-head">
                  <span className="osis-sb-panel-title">
                    <Filter
                      className="h-3.5 w-3.5 text-[var(--red)]"
                      strokeWidth={2.5}
                    />
                    <span>{filterTitle}</span>
                    {activeFilterCount > 0 && (
                      <span className="osis-sb-badge">{activeFilterCount}</span>
                    )}
                  </span>
                  {showReset && onReset && (
                    <button
                      type="button"
                      onClick={onReset}
                      title="Reset semua filter"
                      className="inline-flex items-center gap-1.5 rounded-[9px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--paper-2)] cursor-pointer"
                    >
                      <RotateCcw
                        className="h-3 w-3 text-[var(--red)]"
                        strokeWidth={2.5}
                      />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
                <div className="osis-sb-fields">{children}</div>
              </div>
            )}

            {/* Footer ringkas */}
            <div className="osis-spot-foot">
              <span className="osis-spot-hint">
                {hasAnyActive ? (
                  <>
                    {hasQuery && (
                      <strong className="text-[var(--ink)]">
                        &ldquo;{trimmedQ}&rdquo;
                      </strong>
                    )}
                    {hasQuery && activeFilterCount > 0 && " · "}
                    {activeFilterCount > 0 && `${activeFilterCount} filter aktif`}
                  </>
                ) : (
                  "Hasil otomatis tersaring saat mengetik"
                )}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="osis-spot-done"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                <span>Lihat Hasil</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
