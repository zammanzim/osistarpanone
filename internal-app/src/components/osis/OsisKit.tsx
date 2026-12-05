import * as React from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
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
  meta?: React.ReactNode;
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
  meta,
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
            {meta && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {meta}
              </div>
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
        "flex flex-col rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)] overflow-hidden",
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
  href,
  children,
}: {
  to?: string;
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
    <Link to={to || "/"} className={cls}>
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
