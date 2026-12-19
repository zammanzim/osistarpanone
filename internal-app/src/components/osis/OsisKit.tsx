import * as React from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  CalendarDays,
  LayoutList,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type OsisTone = "yellow" | "red" | "green" | "blue" | "purple" | "ink";

const ICON_TONE_CLASS: Record<OsisTone, string> = {
  yellow: "bg-[var(--yellow)] text-[var(--on-yellow)]",
  red: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  green: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  blue: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  purple: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  ink: "bg-[var(--inv-bg)] text-[var(--yellow)]",
};

/* =====================================================================
   OsisHero — Signature OSIS TARPAN ONE Banner (osis2.css .osis-hero)
   ===================================================================== */
export interface OsisHeroProps {
  icon: LucideIcon;
  iconTone?: OsisTone;
  kicker?: string;
  title: string;
  subtitle?: string;
  /** Non-action slot kanan (mis. jam WIB). Tombol tambah/aksi wajib lewat OsisFab. */
  rightSlot?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function OsisHero({
  icon: Icon,
  iconTone = "yellow",
  kicker,
  title,
  subtitle,
  rightSlot,
  footer,
  className,
}: OsisHeroProps) {
  return (
    <section className={cn("osis-hero-surface group/hero", className)}>
      <div className="osis-stripe" aria-hidden="true" />
      <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
        <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
          <div
            className={cn(
              "osis-hero-ico flex h-13 w-13 sm:h-[60px] sm:w-[60px] shrink-0 items-center justify-center rounded-[15px] border-[3px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)]",
              ICON_TONE_CLASS[iconTone],
            )}
          >
            <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.4} />
          </div>
          <div className="min-w-0 flex-1">
            {kicker && (
              <div className="text-[10.5px] font-black uppercase tracking-[0.1em] text-[var(--red)] mb-0.5">
                {kicker}
              </div>
            )}
            <h2 className="text-xl sm:text-2xl font-black leading-[1.12] tracking-[-0.025em] text-[var(--ink)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs sm:text-[13px] font-semibold leading-relaxed text-[var(--gray)] max-w-[64ch]">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {rightSlot && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rightSlot}
          </div>
        )}
      </div>

      {footer && (
        <div className="border-t-2 border-dashed border-[var(--line)] bg-[var(--paper)]/70 px-4 py-3 sm:px-6">
          {footer}
        </div>
      )}
    </section>
  );
}

/* =====================================================================
   OsisStatCard — Signature Bento KPI Card (osis2.css / keuangan.css)
   ===================================================================== */
export interface OsisStatCardProps {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: LucideIcon;
  tone?: OsisTone;
  surface?: "default" | "mint" | "amber" | "yellow";
  active?: boolean;
  onClick?: () => void;
  to?: string;
  valueClassName?: string;
  className?: string;
}

export function OsisStatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = "red",
  surface = "default",
  active = false,
  onClick,
  to,
  valueClassName,
  className,
}: OsisStatCardProps) {
  const surfaceClass =
    surface === "mint"
      ? "osis-stat-mint"
      : surface === "amber"
        ? "bg-[#fffbeb] dark:bg-[#2a2112]"
        : surface === "yellow"
          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
          : "bg-[var(--surface)]";

  const interactive = Boolean(onClick || to);

  const inner = (
    <div
      onClick={onClick}
      className={cn(
        "flex h-full flex-col justify-between gap-2 rounded-[18px] border-[2.5px] border-[var(--bd)] p-3.5 sm:p-4 shadow-[3.5px_3.5px_0_var(--sh)]",
        surfaceClass,
        interactive && "nb-interactive-sm cursor-pointer",
        active && "ring-2 ring-[var(--red)] ring-offset-2 ring-offset-[var(--paper)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-[10.5px] font-black uppercase tracking-[0.07em] truncate",
            surface === "yellow"
              ? "text-[var(--on-yellow)]/80"
              : "text-[var(--gray)]",
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]",
            ICON_TONE_CLASS[tone],
          )}
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
        </span>
      </div>

      <div>
        <div
          className={cn(
            "tabular text-xl sm:text-2xl font-black leading-tight tracking-tight break-words",
            valueClassName,
          )}
        >
          {value}
        </div>
        {sub && (
          <div
            className={cn(
              "mt-1 text-[11px] font-bold leading-snug",
              surface === "yellow"
                ? "text-[var(--on-yellow)]/80"
                : "text-[var(--gray)]",
            )}
          >
            {sub}
          </div>
        )}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full">
        {inner}
      </Link>
    );
  }
  return inner;
}

/* =====================================================================
   OsisPanel — Signature Bento Panel with Yellow Icon Square (.ph-ico)
   ===================================================================== */
export interface OsisPanelProps {
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: OsisTone;
  action?: React.ReactNode;
  variant?: "default" | "amber";
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}

export function OsisPanel({
  title,
  subtitle,
  icon: Icon,
  iconTone = "yellow",
  action,
  variant = "default",
  className,
  contentClassName,
  children,
}: OsisPanelProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)] overflow-hidden",
        variant === "amber" && "osis-panel-amber",
        className,
      )}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--line)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && (
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]",
                  ICON_TONE_CLASS[iconTone],
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h3 className="truncate text-[13px] font-black uppercase tracking-[0.04em] text-[var(--ink)]">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {action && <div className="flex items-center gap-1.5 shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn("p-4 sm:p-5 flex-1", contentClassName)}>{children}</div>
    </div>
  );
}

/* =====================================================================
   OsisGoPill — Signature Pill Link (.go-pill)
   ===================================================================== */
export function OsisGoPill({
  to,
  state,
  href,
  children,
}: {
  to?: string;
  state?: unknown;
  href?: string;
  children: React.ReactNode;
}) {
  const cls =
    "inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] transition-colors hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]";
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to || "/"} state={state} className={cls}>
      {children}
    </Link>
  );
}

/* =====================================================================
   OsisDetailHero & OsisKvTile — Signature Detail Modal Blocks (.osis-det-*)
   ===================================================================== */
export function OsisDetailHero({
  tone = "default",
  chips,
  title,
  subtitle,
  children,
}: {
  tone?: "default" | "masuk" | "keluar" | "blue" | "yellow";
  chips?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const toneCls =
    tone === "masuk"
      ? "bg-[var(--tone-green-bg)]"
      : tone === "keluar"
        ? "bg-[var(--tone-red-bg)]"
        : tone === "blue"
          ? "bg-[var(--tone-blue-bg)]"
          : tone === "yellow"
            ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
            : "bg-[var(--paper-2)]";

  return (
    <div
      className={cn(
        "min-w-0 rounded-[16px] border-[2.5px] border-[var(--bd)] p-3.5 sm:p-4 shadow-[3px_3px_0_var(--sh)] space-y-2",
        toneCls,
      )}
    >
      {chips && <div className="flex flex-wrap items-center gap-1.5 min-w-0">{chips}</div>}
      <div className="text-lg font-black leading-snug tracking-tight break-words">
        {title}
      </div>
      {subtitle && (
        <div
          className={cn(
            "text-xs font-bold",
            tone === "yellow" ? "opacity-80" : "text-[var(--gray)]",
          )}
        >
          {subtitle}
        </div>
      )}
      {children}
    </div>
  );
}

export function OsisKvTile({
  label,
  value,
  icon: Icon,
  tone = "blue",
  wide = false,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: OsisTone;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 shadow-[2px_2px_0_rgba(15,10,11,0.12)]",
        wide && "col-span-2",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-[var(--bd)]",
            ICON_TONE_CLASS[tone],
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="truncate text-[10px] font-black uppercase tracking-[0.06em] text-[var(--gray)]">
          {label}
        </span>
      </div>
      <div className="mt-1.5 text-xs sm:text-[13px] font-extrabold text-[var(--ink)] break-words">
        {value || "-"}
      </div>
    </div>
  );
}

/* =====================================================================
   OsisWorkspace — 70/30 Desktop Split + Sticky Mobile Segmented Tabs
   ===================================================================== */
export type OsisMobileTab = "main" | "side";

export interface OsisWorkspaceProps {
  mainLabel: string;
  sideLabel?: string;
  mainIcon?: LucideIcon;
  sideIcon?: LucideIcon;
  mainBadge?: React.ReactNode;
  sideBadge?: React.ReactNode;
  tab?: OsisMobileTab;
  onTabChange?: (tab: OsisMobileTab) => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Hook indikator sliding kuning (GPU transform) dengan mutasi DOM langsung
 * (zero React re-render ganda) supaya gesernya mulus 60-120fps.
 */
export function useOsisTabGlider<T extends HTMLElement = HTMLDivElement>(
  activeKey: string | number | boolean,
) {
  const containerRef = React.useRef<T>(null);
  const gliderRef = React.useRef<HTMLSpanElement>(null);
  const readyRef = React.useRef(false);
  const lastSizeRef = React.useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  React.useLayoutEffect(() => {
    const el = containerRef.current;
    const glider = gliderRef.current;
    if (!el || !glider) return;

    const measure = (instant: boolean) => {
      const target = el.querySelector<HTMLElement>(
        '[aria-selected="true"], [data-tab-active="true"]',
      );
      if (!target) {
        glider.style.opacity = "0";
        return;
      }
      const cRect = el.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      if (tRect.width === 0 || tRect.height === 0) {
        glider.style.opacity = "0";
        return;
      }
      const x = tRect.left - cRect.left - el.clientLeft;
      const y = tRect.top - cRect.top - el.clientTop;
      lastSizeRef.current = { w: cRect.width, h: cRect.height };

      if (instant) {
        glider.style.transition = "none";
      } else {
        glider.style.transition = "";
      }
      glider.style.opacity = "1";
      glider.style.width = `${tRect.width.toFixed(2)}px`;
      glider.style.height = `${tRect.height.toFixed(2)}px`;
      glider.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;

      if (instant) {
        void glider.offsetWidth;
        glider.style.transition = "";
        readyRef.current = true;
      }
    };

    measure(!readyRef.current);

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr) return;
      if (
        Math.abs(cr.width - lastSizeRef.current.w) < 1 &&
        Math.abs(cr.height - lastSizeRef.current.h) < 1
      ) {
        return;
      }
      measure(true);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeKey]);

  return { containerRef, gliderRef };
}

export function OsisWorkspace({
  mainLabel,
  sideLabel = "Ringkasan",
  mainIcon: MainIcon = LayoutList,
  sideIcon: SideIcon = BarChart3,
  mainBadge,
  sideBadge,
  tab,
  onTabChange,
  className,
  children,
}: OsisWorkspaceProps) {
  const [innerTab, setInnerTab] = React.useState<OsisMobileTab>("main");
  const wrapRef = React.useRef<HTMLDivElement>(null);

  const activeTab = tab ?? innerTab;
  const selectTab = React.useCallback(
    (next: OsisMobileTab) => {
      if (tab === undefined) setInnerTab(next);
      onTabChange?.(next);
    },
    [tab, onTabChange],
  );

  // Saat pindah tab di mobile dan halaman sedang ter-scroll jauh ke bawah,
  // naikkan viewport ke awal workspace agar isi tab baru langsung kelihatan.
  const prevTabRef = React.useRef<OsisMobileTab>(activeTab);
  React.useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    if (typeof window === "undefined" || window.innerWidth >= 960) return;
    const el = wrapRef.current;
    if (!el) return;
    const nav = document.querySelector("header[data-osis-header]");
    const navH = nav ? nav.getBoundingClientRect().height : 64;
    const top = el.getBoundingClientRect().top;
    if (top < navH + 4) {
      const dest = Math.max(0, window.scrollY + top - navH - 8);
      window.scrollTo({ top: dest, behavior: "smooth" });
    }
  }, [activeTab]);

  return (
    <div ref={wrapRef} className="osis-workspace">
      <div className="osis-mob-tabs-wrap print:hidden">
        <div
          role="tablist"
          aria-label="Pilih tampilan konten atau ringkasan"
          className="osis-mob-tabs relative grid grid-cols-2 gap-1 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1 shadow-[3.5px_3.5px_0_var(--sh)]"
        >
          <span
            className={cn(
              "osis-tab-glider is-2col",
              activeTab === "side" && "is-right",
            )}
            aria-hidden="true"
          />
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "main"}
            onClick={() => selectTab("main")}
            className={cn(
              "relative z-10 flex min-w-0 items-center justify-center gap-1.5 rounded-[11px] border-2 border-transparent px-2.5 py-2 text-xs font-black transition-colors cursor-pointer",
              activeTab === "main"
                ? "text-[var(--on-yellow)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <MainIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
            <span className="truncate">{mainLabel}</span>
            {mainBadge !== undefined &&
              mainBadge !== null &&
              mainBadge !== false && (
                <span
                  className={cn(
                    "tabular inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none",
                    activeTab === "main"
                      ? "bg-[var(--inv-bg)] text-[var(--inv-fg)]"
                      : "bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--line)]",
                  )}
                >
                  {mainBadge}
                </span>
              )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "side"}
            onClick={() => selectTab("side")}
            className={cn(
              "relative z-10 flex min-w-0 items-center justify-center gap-1.5 rounded-[11px] border-2 border-transparent px-2.5 py-2 text-xs font-black transition-colors cursor-pointer",
              activeTab === "side"
                ? "text-[var(--on-yellow)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <SideIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
            <span className="truncate">{sideLabel}</span>
            {sideBadge !== undefined &&
              sideBadge !== null &&
              sideBadge !== false && (
                <span
                  className={cn(
                    "tabular inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none",
                    activeTab === "side"
                      ? "bg-[var(--inv-bg)] text-[var(--inv-fg)]"
                      : "bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--line)]",
                  )}
                >
                  {sideBadge}
                </span>
              )}
          </button>
        </div>
      </div>

      <div
        className={cn(
          "osis-cols osis-mobile-tabbed",
          activeTab === "side" ? "is-tab-side" : "is-tab-main",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/* =====================================================================
   OsisGroupDivider — Pemisah Periode / Grup (Pil Garis Neo-Brutalism)
   ===================================================================== */
export interface OsisGroupDividerProps {
  label: React.ReactNode;
  icon?: LucideIcon;
  iconTone?: OsisTone;
  count?: React.ReactNode;
  countTone?: "default" | "yellow" | "green" | "red" | "blue";
  extraBadge?: React.ReactNode;
  className?: string;
}

export function OsisGroupDivider({
  label,
  icon: Icon = CalendarDays,
  iconTone = "yellow",
  count,
  countTone = "default",
  extraBadge,
  className,
}: OsisGroupDividerProps) {
  const hasRight = Boolean(extraBadge || count);
  return (
    <div className={cn("osis-grp-div", className)}>
      <div className="osis-grp-pill">
        <span className={cn("osis-grp-ico", ICON_TONE_CLASS[iconTone])}>
          <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
        </span>
        <span className="osis-grp-label">{label}</span>
      </div>

      <span className="osis-grp-rule" aria-hidden="true" />

      {hasRight && (
        <div className="osis-grp-badges">
          {extraBadge && <span className="osis-grp-subpill">{extraBadge}</span>}
          {count && (
            <span
              className={cn(
                "osis-grp-count",
                countTone !== "default" && `tone-${countTone}`,
              )}
            >
              {count}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
