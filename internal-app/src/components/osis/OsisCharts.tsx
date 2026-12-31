import * as React from "react";
import { cn } from "@/lib/utils";

/* =====================================================================
   OSIS TARPAN ONE — Reusable Pure SVG Charts (0 Dependency)
   Otomatis adaptif light/dark mode & 7 preset tema via CSS variables.
   ===================================================================== */

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/* ---------------------------------------------------------------------
   1. OsisScoreGauge — Semi-Circular Arc Gauge dengan Penanda Target
   --------------------------------------------------------------------- */
export interface OsisScoreGaugeProps {
  value: number | null;
  minAktif?: number;
  minCukup?: number;
  label?: string;
  className?: string;
}

export function OsisScoreGauge({
  value,
  minAktif = 70,
  minCukup = 50,
  label = "Skor Adaptif",
  className,
}: OsisScoreGaugeProps) {
  const safeMinCukup = Math.max(1, Math.min(98, Math.round(minCukup)));
  const safeMinAktif = Math.max(
    safeMinCukup + 1,
    Math.min(99, Math.round(minAktif)),
  );
  const clampedVal =
    value !== null && Number.isFinite(value)
      ? Math.max(0, Math.min(100, Math.round(value)))
      : null;

  const valToDeg = (v: number) => 180 + (Math.max(0, Math.min(100, v)) / 100) * 180;
  const cx = 120;
  const cy = 118;
  const r = 82;

  const strokeColor =
    clampedVal === null
      ? "var(--gray)"
      : clampedVal >= safeMinAktif
        ? "var(--green)"
        : clampedVal >= safeMinCukup
          ? "#f59e0b"
          : "var(--red)";

  const tDeg = valToDeg(safeMinAktif);
  const tIn = polarToCartesian(cx, cy, r - 13, tDeg);
  const tOut = polarToCartesian(cx, cy, r + 13, tDeg);
  const tLbl = polarToCartesian(cx, cy, r + 25, tDeg);

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[14px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 min-w-0",
        className,
      )}
    >
      <svg
        viewBox="0 0 240 148"
        className="w-full max-w-[230px]"
        role="img"
        aria-label={
          clampedVal !== null
            ? `${label}: ${clampedVal} dari 100`
            : `${label}: belum ada data`
        }
      >
        <path
          d={describeArc(cx, cy, r, valToDeg(0), valToDeg(safeMinCukup))}
          fill="none"
          stroke="var(--red)"
          strokeWidth={16}
          strokeOpacity={0.24}
        />
        <path
          d={describeArc(cx, cy, r, valToDeg(safeMinCukup), valToDeg(safeMinAktif))}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={16}
          strokeOpacity={0.28}
        />
        <path
          d={describeArc(cx, cy, r, valToDeg(safeMinAktif), valToDeg(100))}
          fill="none"
          stroke="var(--green)"
          strokeWidth={16}
          strokeOpacity={0.26}
        />

        {clampedVal !== null && clampedVal > 0 && (
          <path
            d={describeArc(cx, cy, r, valToDeg(0), valToDeg(clampedVal))}
            fill="none"
            stroke={strokeColor}
            strokeWidth={16}
            strokeLinecap="round"
          />
        )}

        <line
          x1={tIn.x}
          y1={tIn.y}
          x2={tOut.x}
          y2={tOut.y}
          stroke="var(--ink)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <text
          x={tLbl.x}
          y={tLbl.y + 4}
          fontSize={11}
          fontWeight={800}
          fill="var(--ink)"
          textAnchor="middle"
        >
          {safeMinAktif}
        </text>

        <text
          x={cx - r}
          y={cy + 20}
          fontSize={11}
          fontWeight={700}
          fill="var(--gray)"
          textAnchor="middle"
        >
          0
        </text>
        <text
          x={cx + r}
          y={cy + 20}
          fontSize={11}
          fontWeight={700}
          fill="var(--gray)"
          textAnchor="middle"
        >
          100
        </text>

        <text
          x={cx}
          y={cy - 12}
          fontSize={36}
          fontWeight={900}
          fill="var(--ink)"
          textAnchor="middle"
          className="tabular"
        >
          {clampedVal !== null ? clampedVal : "—"}
        </text>
        <text
          x={cx}
          y={cy + 10}
          fontSize={11.5}
          fontWeight={700}
          fill="var(--gray)"
          textAnchor="middle"
        >
          {label}
        </text>
      </svg>

      <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-[var(--gray)]">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[var(--red)]" />
          &lt; {safeMinCukup}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
          {safeMinCukup}–{safeMinAktif - 1}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[var(--green)]" />
          {safeMinAktif}+
        </span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------
   2. OsisRadarChart — Radar / Spider Chart Multi-Pilar
   --------------------------------------------------------------------- */
export interface OsisRadarAxis {
  label: string;
  value: number | null;
}

export interface OsisRadarChartProps {
  axes: OsisRadarAxis[];
  className?: string;
}

export function OsisRadarChart({ axes, className }: OsisRadarChartProps) {
  const count = Math.max(3, axes.length);
  const cx = 130;
  const cy = 105;
  const rMax = 66;
  const angles = Array.from(
    { length: count },
    (_, i) => -90 + (360 / count) * i,
  );

  const polygonPoints = axes
    .map((ax, i) => {
      const v =
        ax.value !== null && Number.isFinite(ax.value)
          ? Math.max(0, Math.min(100, ax.value))
          : 0;
      const p = polarToCartesian(cx, cy, (rMax * v) / 100, angles[i]);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[14px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 min-w-0",
        className,
      )}
    >
      <svg
        viewBox="0 0 260 210"
        className="w-full max-w-[240px]"
        role="img"
        aria-label="Grafik radar perbandingan pilar"
      >
        {[0.25, 0.5, 0.75, 1].map((lvl) => {
          const pts = angles
            .map((ang) => {
              const p = polarToCartesian(cx, cy, rMax * lvl, ang);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="var(--line)"
              strokeWidth={lvl === 1 ? 1.8 : 1}
            />
          );
        })}

        {angles.map((ang, i) => {
          const p = polarToCartesian(cx, cy, rMax, ang);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke="var(--line)"
              strokeWidth={1}
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="var(--red)"
          fillOpacity={0.22}
          stroke="var(--red)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {axes.map((ax, i) => {
          const isMissing = ax.value === null || !Number.isFinite(ax.value);
          const v = isMissing ? 0 : Math.max(0, Math.min(100, ax.value!));
          const p = polarToCartesian(cx, cy, (rMax * v) / 100, angles[i]);
          const lp = polarToCartesian(cx, cy, rMax + 24, angles[i]);
          const textAnchor =
            Math.cos((angles[i] * Math.PI) / 180) > 0.35
              ? "start"
              : Math.cos((angles[i] * Math.PI) / 180) < -0.35
                ? "end"
                : "middle";

          return (
            <g key={ax.label}>
              <circle
                cx={p.x}
                cy={p.y}
                r={isMissing ? 3.5 : 4.5}
                fill={isMissing ? "var(--paper-2)" : "var(--red)"}
                stroke={isMissing ? "var(--gray)" : "var(--surface)"}
                strokeWidth={2}
                strokeDasharray={isMissing ? "2 2" : undefined}
              />
              <text
                x={lp.x}
                y={lp.y + 4}
                fontSize={11}
                fontWeight={800}
                fill={isMissing ? "var(--gray)" : "var(--ink)"}
                textAnchor={textAnchor}
              >
                {ax.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------------
   3. OsisHeatmap30 — Activity Heatmap 30 Hari Terakhir
   --------------------------------------------------------------------- */
export interface OsisHeatmap30Props {
  countsByYmd: Record<string, number>;
  maxScale?: number;
  tone?: "purple" | "red" | "green" | "blue";
  /** Set false bila dirender di dalam <Link> agar tidak ada <button> bersarang di dalam <a>. */
  interactive?: boolean;
  className?: string;
}

const HEATMAP_TONE_VAR: Record<
  NonNullable<OsisHeatmap30Props["tone"]>,
  string
> = {
  purple: "var(--tone-purple-fg)",
  red: "var(--red)",
  green: "var(--green)",
  blue: "var(--tone-blue-fg)",
};

export function OsisHeatmap30({
  countsByYmd,
  maxScale = 3,
  tone = "purple",
  interactive = true,
  className,
}: OsisHeatmap30Props) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const accent = HEATMAP_TONE_VAR[tone];
  const safeMax = Math.max(1, maxScale);

  const days = React.useMemo(() => {
    const out: Array<{ ymd: string; label: string; count: number }> = [];
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    for (let i = 29; i >= 0; i--) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const ymd = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
      const label = dt.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
      });
      out.push({ ymd, label, count: Number(countsByYmd[ymd] || 0) });
    }
    return out;
  }, [countsByYmd]);

  const activeDay = hoveredIdx !== null ? days[hoveredIdx] : null;

  const cellStyle = (cnt: number): React.CSSProperties => {
    if (cnt <= 0) return { backgroundColor: "var(--surface)" };
    const ratio = Math.min(1, cnt / safeMax);
    if (ratio <= 0.35) {
      return {
        backgroundColor: `color-mix(in srgb, ${accent} 30%, var(--surface))`,
      };
    }
    if (ratio <= 0.7) {
      return {
        backgroundColor: `color-mix(in srgb, ${accent} 62%, var(--surface))`,
      };
    }
    return { backgroundColor: accent };
  };

  return (
    <div
      className={cn(
        "rounded-[12px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] p-2.5 space-y-2 min-w-0",
        className,
      )}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <div
        className="grid grid-cols-10 gap-1"
        role="img"
        aria-label="Heatmap aktivitas 30 hari terakhir"
      >
        {days.map((d, idx) => {
          const title = `${d.label}: ${d.count} agenda`;
          const cls =
            "block aspect-square w-full rounded-[4px] border border-[var(--bd)]/35 transition-transform";
          if (!interactive) {
            return (
              <span
                key={d.ymd}
                title={title}
                onMouseEnter={() => setHoveredIdx(idx)}
                style={cellStyle(d.count)}
                className={cls}
              />
            );
          }
          return (
            <button
              key={d.ymd}
              type="button"
              title={title}
              onMouseEnter={() => setHoveredIdx(idx)}
              onClick={() => setHoveredIdx(idx)}
              style={cellStyle(d.count)}
              className={cn(cls, "hover:scale-110 cursor-pointer")}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--gray)]">
        <span className="truncate">
          {activeDay
            ? `${activeDay.label} · ${activeDay.count} agenda`
            : "30 hari terakhir"}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1">
          <span>0</span>
          <span
            className="h-2.5 w-2.5 rounded-[2px] border border-[var(--bd)]/35"
            style={{ backgroundColor: "var(--surface)" }}
          />
          <span
            className="h-2.5 w-2.5 rounded-[2px] border border-[var(--bd)]/35"
            style={{
              backgroundColor: `color-mix(in srgb, ${accent} 32%, var(--surface))`,
            }}
          />
          <span
            className="h-2.5 w-2.5 rounded-[2px] border border-[var(--bd)]/35"
            style={{
              backgroundColor: `color-mix(in srgb, ${accent} 64%, var(--surface))`,
            }}
          />
          <span
            className="h-2.5 w-2.5 rounded-[2px] border border-[var(--bd)]/35"
            style={{ backgroundColor: accent }}
          />
          <span>{safeMax}+</span>
        </span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------
   4. OsisDonutChart — Donut Ring Distribusi (Ideal 2–5 Kategori)
   --------------------------------------------------------------------- */
export interface OsisDonutItem {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface OsisDonutChartProps {
  items: OsisDonutItem[];
  unitLabel?: string;
  activeId?: string | null;
  onSelect?: (id: string | null) => void;
  className?: string;
}

export function OsisDonutChart({
  items,
  unitLabel = "total",
  activeId = null,
  onSelect,
  className,
}: OsisDonutChartProps) {
  const total = items.reduce((s, it) => s + Math.max(0, it.value), 0);
  const r = 56;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const activeItem = activeId
    ? items.find((it) => it.id === activeId) || null
    : null;
  const centerNum = activeItem ? activeItem.value : total;
  const centerSub = activeItem ? activeItem.label : unitLabel;

  return (
    <div className={cn("flex flex-col items-center gap-3 min-w-0", className)}>
      <svg
        viewBox="0 0 160 160"
        className="h-[144px] w-[144px] shrink-0"
        role="img"
        aria-label={`Distribusi ${unitLabel}: total ${total}`}
      >
        {total === 0 ? (
          <circle
            cx={80}
            cy={80}
            r={r}
            fill="none"
            stroke="var(--line)"
            strokeWidth={20}
          />
        ) : (
          items.map((it) => {
            const val = Math.max(0, it.value);
            if (val === 0) return null;
            const frac = val / total;
            const dash = frac * circ;
            const isSel = activeId === it.id;
            const curOffset = offset;
            offset += dash;
            return (
              <circle
                key={it.id}
                cx={80}
                cy={80}
                r={r}
                fill="none"
                stroke={it.color}
                strokeWidth={isSel ? 25 : 20}
                strokeDasharray={`${dash.toFixed(2)} ${circ.toFixed(2)}`}
                strokeDashoffset={-curOffset}
                transform="rotate(-90 80 80)"
                opacity={activeId && !isSel ? 0.35 : 1}
                className={cn(
                  "transition-[stroke-width,opacity] duration-150",
                  onSelect && "cursor-pointer",
                )}
                onClick={
                  onSelect
                    ? () => onSelect(isSel ? null : it.id)
                    : undefined
                }
              />
            );
          })
        )}

        <text
          x={80}
          y={79}
          textAnchor="middle"
          fontSize={26}
          fontWeight={900}
          fill="var(--ink)"
          className="tabular"
        >
          {centerNum}
        </text>
        <text
          x={80}
          y={97}
          textAnchor="middle"
          fontSize={11}
          fontWeight={700}
          fill="var(--gray)"
        >
          {centerSub.length > 14 ? `${centerSub.slice(0, 12)}…` : centerSub}
        </text>
      </svg>

      <div className="w-full space-y-1.5 min-w-0">
        {items.map((it) => {
          const val = Math.max(0, it.value);
          const pct = total > 0 ? Math.round((val / total) * 100) : 0;
          const isSel = activeId === it.id;
          return (
            <button
              key={it.id}
              type="button"
              onClick={
                onSelect ? () => onSelect(isSel ? null : it.id) : undefined
              }
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[10px] border-[1.5px] px-2.5 py-1.5 text-left text-xs font-bold transition-colors",
                onSelect && "cursor-pointer",
                isSel
                  ? "border-[var(--bd)] bg-[var(--yellow)]/35 text-[var(--ink)]"
                  : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
              )}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className="h-3 w-3 shrink-0 rounded-[4px] border border-[var(--bd)]/50"
                  style={{ backgroundColor: it.color }}
                />
                <span className="truncate">{it.label}</span>
              </span>
              <span className="tabular shrink-0 font-black">
                {val}{" "}
                <span className="text-[11px] font-bold text-[var(--gray)]">
                  ({pct}%)
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------
   5. OsisSparkline — Area Sparkline Tren Saldo Kumulatif
   --------------------------------------------------------------------- */
export interface OsisSparklinePoint {
  key: string;
  label: string;
  value: number;
  delta?: number;
}

export interface OsisSparklineProps {
  points: OsisSparklinePoint[];
  formatValue: (v: number) => string;
  activeKey?: string | null;
  onSelect?: (key: string) => void;
  title?: string;
  className?: string;
}

export function OsisSparkline({
  points,
  formatValue,
  activeKey,
  onSelect,
  title = "Tren Saldo Kumulatif",
  className,
}: OsisSparklineProps) {
  if (points.length < 2) return null;

  const w = 360;
  const h = 112;
  const padL = 16;
  const padR = 16;
  const padT = 14;
  const padB = 26;

  const vals = points.map((p) => p.value);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  if (maxV === minV) {
    minV -= 1;
    maxV += 1;
  } else {
    const pad = (maxV - minV) * 0.12;
    minV -= pad;
    maxV += pad;
  }

  const xAt = (i: number) =>
    padL + (i / Math.max(1, points.length - 1)) * (w - padL - padR);
  const yAt = (v: number) =>
    padT + (1 - (v - minV) / (maxV - minV)) * (h - padT - padB);

  const lastVal = points[points.length - 1].value;
  const strokeColor = lastVal >= 0 ? "var(--green)" : "var(--red)";

  const linePts = points
    .map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.value).toFixed(1)}`)
    .join(" ");
  const areaD =
    `M ${xAt(0).toFixed(1)} ${(h - padB).toFixed(1)} ` +
    points
      .map((p, i) => `L ${xAt(i).toFixed(1)} ${yAt(p.value).toFixed(1)}`)
      .join(" ") +
    ` L ${xAt(points.length - 1).toFixed(1)} ${(h - padB).toFixed(1)} Z`;

  const activePoint =
    (activeKey ? points.find((p) => p.key === activeKey) : null) ||
    points[points.length - 1];

  return (
    <div
      className={cn(
        "rounded-[14px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 space-y-1.5 min-w-0",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
        <span className="uppercase tracking-[0.04em] text-[var(--gray)]">
          {title}
        </span>
        <span
          className={cn(
            "tabular font-black",
            activePoint.value >= 0 ? "text-[var(--green)]" : "text-[var(--red)]",
          )}
        >
          {activePoint.label}: {formatValue(activePoint.value)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full"
        role="img"
        aria-label={title}
      >
        {[0, 0.5, 1].map((t) => {
          const y = padT + t * (h - padT - padB);
          return (
            <line
              key={t}
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="var(--line)"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          );
        })}

        <path d={areaD} fill={strokeColor} fillOpacity={0.16} />
        <polyline
          points={linePts}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.75}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {points.map((p, i) => {
          const cx = xAt(i);
          const cy = yAt(p.value);
          const isSel = p.key === activePoint.key;
          return (
            <g key={p.key}>
              {isSel && (
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx}
                  y2={h - padB}
                  stroke="var(--bd)"
                  strokeOpacity={0.45}
                  strokeWidth={1.25}
                  strokeDasharray="2 2"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isSel ? 6 : 4}
                fill={isSel ? "var(--yellow)" : "var(--surface)"}
                stroke="var(--bd)"
                strokeWidth={2}
                className={cn(onSelect && "cursor-pointer")}
                onClick={onSelect ? () => onSelect(p.key) : undefined}
              />
              <text
                x={cx}
                y={h - 6}
                textAnchor="middle"
                fontSize={11}
                fontWeight={isSel ? 900 : 700}
                fill={isSel ? "var(--ink)" : "var(--gray)"}
                className={cn(onSelect && "cursor-pointer")}
                onClick={onSelect ? () => onSelect(p.key) : undefined}
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
