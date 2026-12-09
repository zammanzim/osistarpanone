import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

export interface OsisDropdownOption {
  value: string;
  label: string;
  group?: string;
  disabled?: boolean;
}

export interface OsisDropdownProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: OsisDropdownOption[];
  placeholder?: string;
  disabled?: boolean;
  /** "auto" = tampilkan kotak cari otomatis bila jumlah opsi > 7 (persis AMBANG_CARI = 7 di dropdown.js). */
  searchable?: boolean | "auto";
  variant?: "default" | "yellow";
  size?: "sm" | "md";
  ariaLabel?: string;
  title?: string;
  className?: string;
}

const SEARCH_THRESHOLD = 7;

function isTouchDevice(): boolean {
  try {
    return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/**
 * Universal Custom Dropdown 1:1 (paritas assets/js/shared/ui/dropdown.js + style.css .dd-*):
 * - Render menu di portal document.body dengan z-[260] (selalu di atas OsisSheet, Dialog, Header, Filter Panel).
 * - Auto-flip ke atas bila dekat tepi bawah viewport.
 * - Auto-search bila opsi > 7, mendukung grup opsi (.dd-grup), navigasi keyboard, dan dark mode.
 */
export function OsisDropdown({
  id,
  value,
  onChange,
  options,
  placeholder = "— Pilih —",
  disabled = false,
  searchable = "auto",
  variant = "default",
  size = "md",
  ariaLabel,
  title,
  className,
}: OsisDropdownProps) {
  const [open, setOpen] = React.useState(false);
  useOverlayBackClose(open, () => setOpen(false));
  const [rendered, setRendered] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlightIdx, setHighlightIdx] = React.useState(-1);
  const [pos, setPos] = React.useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight?: number;
    flipped: boolean;
  } | null>(null);

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const showSearch =
    searchable === true ||
    (searchable === "auto" && options.length > SEARCH_THRESHOLD);

  const activeOption = React.useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value],
  );

  const displayLabel = activeOption?.label || placeholder;
  const isEmpty = !value && (!activeOption || activeOption.value === "");

  const filteredOptions = React.useMemo(() => {
    const kw = query.trim().toLowerCase();
    if (!kw) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(kw) ||
        (o.group && o.group.toLowerCase().includes(kw)),
    );
  }, [options, query]);

  const computePosition = React.useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 160), vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const maxCap = vw <= 480 ? 224 : 268;
    const estHeight = Math.min(maxCap, Math.max(120, options.length * 40 + (showSearch ? 46 : 16)));
    const flipped = spaceBelow < estHeight + 8 && spaceAbove > spaceBelow;

    if (flipped) {
      setPos({
        left,
        width,
        bottom: vh - rect.top + 6,
        maxHeight: Math.min(maxCap, Math.max(120, spaceAbove - 10)),
        flipped: true,
      });
    } else {
      setPos({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.min(maxCap, Math.max(120, spaceBelow - 10)),
        flipped: false,
      });
    }
  }, [options.length, showSearch]);

  const closeMenu = React.useCallback((restoreFocus = false) => {
    setOpen(false);
    setQuery("");
    setHighlightIdx(-1);
    if (restoreFocus) {
      window.setTimeout(() => {
        triggerRef.current?.focus({ preventScroll: true });
      }, 0);
    }
  }, []);

  const openMenu = React.useCallback(() => {
    if (disabled) return;
    computePosition();
    setQuery("");
    const curIdx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlightIdx(curIdx >= 0 ? curIdx : 0);
    setRendered(true);
    setOpen(true);
  }, [disabled, computePosition, options, value]);

  // Tahan DOM saat fade-out, lalu unmount setelah selesai
  React.useEffect(() => {
    if (open) return;
    setShown(false);
    const t = window.setTimeout(() => {
      setRendered(false);
    }, 140);
    return () => window.clearTimeout(t);
  }, [open]);

  // Trigger fade-in langsung di frame pertama setelah mount (tanpa jeda double rAF)
  React.useLayoutEffect(() => {
    if (!rendered || !open) return;
    if (menuRef.current) void menuRef.current.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      setShown(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [rendered, open]);

  // Reposisi saat scroll/resize & fokus search + scroll opsi terpilih ke view
  React.useEffect(() => {
    if (!open || !rendered) return;
    computePosition();

    const raf = requestAnimationFrame(() => {
      const selectedEl = listRef.current?.querySelector<HTMLElement>(".dd-opt.pilih");
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: "nearest" });
      }
      if (showSearch && !isTouchDevice()) {
        searchRef.current?.focus({ preventScroll: true });
      }
    });

    const onScrollOrResize = (e: Event) => {
      if (
        e.type === "scroll" &&
        menuRef.current &&
        e.target instanceof Node &&
        menuRef.current.contains(e.target)
      ) {
        return;
      }
      computePosition();
    };

    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) || menuRef.current?.contains(target))
      ) {
        return;
      }
      closeMenu(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIdx((prev) => {
          if (filteredOptions.length === 0) return -1;
          let next = prev;
          for (let step = 0; step < filteredOptions.length; step++) {
            next = (next + 1) % filteredOptions.length;
            if (!filteredOptions[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIdx((prev) => {
          if (filteredOptions.length === 0) return -1;
          let next = prev < 0 ? 0 : prev;
          for (let step = 0; step < filteredOptions.length; step++) {
            next = (next - 1 + filteredOptions.length) % filteredOptions.length;
            if (!filteredOptions[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.key === "Enter") {
        if (highlightIdx >= 0 && filteredOptions[highlightIdx]) {
          const picked = filteredOptions[highlightIdx];
          if (!picked.disabled) {
            e.preventDefault();
            e.stopPropagation();
            onChange(picked.value);
            closeMenu(true);
          }
        }
      }
    };

    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    document.addEventListener("pointerdown", onPointerDownOutside, true);
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      document.removeEventListener("pointerdown", onPointerDownOutside, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, rendered, computePosition, closeMenu, filteredOptions, highlightIdx, onChange, showSearch]);

  // Reset sorotan saat filter cari berubah
  React.useEffect(() => {
    if (!open) return;
    if (query.trim()) {
      const firstEnabled = filteredOptions.findIndex((o) => !o.disabled);
      setHighlightIdx(firstEnabled);
    }
  }, [query, open, filteredOptions]);

  function handlePick(opt: OsisDropdownOption) {
    if (opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  }

  let lastGroup: string | null = null;

  return (
    <div
      className={cn(
        "dd",
        open && "buka",
        disabled && "mati",
        variant === "yellow" && "dd-yellow",
        size === "sm" && "dd-sm",
        className,
      )}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={title || displayLabel}
        className="dd-btn"
        onClick={(e) => {
          e.stopPropagation();
          if (open) closeMenu(false);
          else openMenu();
        }}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        <span className={cn("dd-teks", isEmpty && !activeOption && "kosong")}>
          {displayLabel}
        </span>
        <ChevronDown className="dd-chev h-4 w-4" strokeWidth={2.5} />
      </button>

      {rendered &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            data-osis-dd-portal={open ? "open" : "closing"}
            style={{
              position: "fixed",
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              maxHeight: pos.maxHeight ? `${pos.maxHeight}px` : undefined,
              transformOrigin: pos.flipped ? "bottom center" : "top center",
            }}
            className={cn(
              "dd-portal-list",
              pos.flipped && "is-flipped",
              shown && "is-shown",
            )}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {showSearch && (
              <div className="dd-cari">
                <Search className="dd-cari-ico h-3.5 w-3.5" strokeWidth={2.5} />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari…"
                  aria-label="Cari pilihan"
                  autoComplete="off"
                />
              </div>
            )}

            <div ref={listRef} className="dd-opts">
              {filteredOptions.length === 0 ? (
                <div className="dd-kosong">
                  {options.length ? "Tidak cocok." : "Belum ada pilihan."}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const grp = (opt.group || "").trim();
                  const showGrp = Boolean(grp) && grp !== lastGroup;
                  lastGroup = grp || lastGroup;
                  const selected = opt.value === value;
                  const highlighted = idx === highlightIdx;

                  return (
                    <React.Fragment key={`${opt.value}-${idx}`}>
                      {showGrp && <div className="dd-grup">{grp}</div>}
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={opt.disabled}
                        className={cn(
                          "dd-opt",
                          selected && "pilih",
                          highlighted && !selected && "sorot",
                        )}
                        onMouseEnter={() => setHighlightIdx(idx)}
                        onClick={() => handlePick(opt)}
                      >
                        <span>{opt.label}</span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />
                        )}
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
