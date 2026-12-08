import * as React from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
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
  /** Isi field filter di dalam .osis-sb-fields. Bila kosong, tombol Filter disembunyikan. */
  children?: React.ReactNode;
  /** Portal otomatis ke #osisHeaderSearchSlot di Header (paritas osis-header.js). */
  mountInHeader?: boolean;
}

/**
 * Top-Nav Integrated Search & Collapsible Filter Drawer 1:1
 * (paritas osis-header.js + style.css .osis-top-search + osis2.css .in-topnav).
 * - Desktop >= 1120px: tampil inline di Header (sebelah kanan judul).
 * - Layar < 1120px: tampil tombol ikon kaca pembesar di Header + bar slide-down di bawah Header.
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
  mountInHeader = true,
}: OsisSearchBarProps) {
  const [slotEl, setSlotEl] = React.useState<HTMLElement | null>(null);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [mobOpen, setMobOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Back HP: tutup filter panel dulu, lalu tutup bar pencarian mobile
  useOverlayBackClose(mobOpen, () => {
    setFilterOpen(false);
    setMobOpen(false);
  });
  useOverlayBackClose(filterOpen, () => setFilterOpen(false));

  React.useLayoutEffect(() => {
    if (!mountInHeader) {
      setSlotEl(null);
      return;
    }
    const el = document.getElementById("osisHeaderSearchSlot");
    setSlotEl(el);
  }, [mountInHeader]);

  React.useEffect(() => {
    if (!filterOpen && !mobOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const tgt = e.target as Element | null;
      if (
        tgt?.closest?.(
          "[data-osis-ctx-menu], [data-osis-dd-portal], [data-osis-dp-portal], [data-radix-popper-content-wrapper]",
        )
      ) {
        return;
      }
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
        setMobOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (
          document.querySelector(
            '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport]',
          )
        ) {
          return;
        }
        if (filterOpen) {
          setFilterOpen(false);
        } else if (mobOpen) {
          setMobOpen(false);
        }
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterOpen, mobOpen]);

  const hasFilterPanel = Boolean(children);
  const hasQuery = value.trim().length > 0;
  const hasAnyActive = activeFilterCount > 0 || hasQuery;

  const content = (
    <div
      ref={rootRef}
      className={cn(
        "osis-top-search",
        slotEl && "in-topnav",
        filterOpen && "open",
        mobOpen && "mob-open",
      )}
    >
      {/* Tombol trigger mobile (< 1120px) saat berada di top-nav */}
      {slotEl && (
        <button
          type="button"
          onClick={() => {
            setMobOpen((prev) => {
              const next = !prev;
              if (!next) {
                setFilterOpen(false);
              } else {
                window.setTimeout(() => inputRef.current?.focus(), 60);
              }
              return next;
            });
          }}
          title="Cari & Filter"
          aria-label="Cari & Filter"
          aria-expanded={mobOpen}
          className={cn(
            "osis-top-ctrl osis-sb-nav-trigger h-10 w-10 place-items-center rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer",
            hasAnyActive && "has-active",
          )}
        >
          <Search className="h-[17px] w-[17px]" strokeWidth={2.5} />
          {hasAnyActive && (
            <span
              className={cn(
                "osis-sb-nav-dot",
                activeFilterCount === 0 && "is-dot",
              )}
            >
              {activeFilterCount > 0 ? activeFilterCount : ""}
            </span>
          )}
        </button>
      )}

      {/* Bar Pencarian Utama */}
      <div className="osis-sb-bar">
        <div className="osis-sb-row">
          <Search
            className="osis-sb-ico h-4 w-4"
            strokeWidth={2.5}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="osis-sb-input"
            placeholder={placeholder}
            autoComplete="off"
          />
          {value.length > 0 && (
            <button
              type="button"
              className="osis-sb-clear"
              title="Hapus pencarian"
              aria-label="Hapus pencarian"
              onClick={() => {
                onChange("");
                inputRef.current?.focus();
              }}
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.6} />
            </button>
          )}
          {hasFilterPanel && (
            <>
              <span className="osis-sb-divider" aria-hidden="true" />
              <button
                type="button"
                className={cn(
                  "osis-sb-filter-btn",
                  activeFilterCount > 0 && "has-active",
                )}
                aria-expanded={filterOpen}
                onClick={() => setFilterOpen((v) => !v)}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="osis-sb-badge">{activeFilterCount}</span>
                )}
                <ChevronDown
                  className="osis-sb-chev h-3.5 w-3.5"
                  strokeWidth={2.5}
                />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Panel Filter Popover */}
      {hasFilterPanel && (
        <div className="osis-sb-panel" aria-hidden={!filterOpen}>
          <div className="osis-sb-panel-head">
            <span className="osis-sb-panel-title">
              <Filter className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
              <span>{filterTitle}</span>
            </span>
            <div className="osis-sb-panel-acts">
              {showReset && onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  title="Reset filter"
                  className="inline-flex items-center gap-1.5 rounded-[9px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3 text-[var(--red)]" strokeWidth={2.5} />
                  <span>Reset Filter</span>
                </button>
              )}
              <button
                type="button"
                className="osis-sb-close"
                title="Tutup filter"
                aria-label="Tutup filter"
                onClick={() => setFilterOpen(false)}
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.6} />
              </button>
            </div>
          </div>
          <div className="osis-sb-fields">{children}</div>
        </div>
      )}
    </div>
  );

  if (slotEl) {
    return createPortal(content, slotEl);
  }
  return content;
}
