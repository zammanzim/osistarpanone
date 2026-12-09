import * as React from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

export type OsisDatePickerType = "date" | "datetime-local" | "time";

export interface OsisDatePickerProps {
  id?: string;
  type?: OsisDatePickerType;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  size?: "sm" | "md";
  ariaLabel?: string;
  title?: string;
  className?: string;
}

const HARI_SINGKAT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const HARI_HEADER = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const BULAN_NAMA = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
const PRESET_JAM = ["07:00", "08:00", "10:00", "13:00", "15:00", "19:00"];

interface DateParts {
  y: number;
  m: number;
  d: number;
}
interface TimeParts {
  h: number;
  min: number;
}
interface FullParts {
  y?: number;
  m?: number;
  d?: number;
  h?: number;
  min?: number;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
function pad4(n: number): string {
  return String(n).padStart(4, "0");
}

function hariIniObj(): DateParts & TimeParts {
  const d = new Date();
  return {
    y: d.getFullYear(),
    m: d.getMonth(),
    d: d.getDate(),
    h: d.getHours(),
    min: d.getMinutes(),
  };
}

function parseTanggal(str?: string): DateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || "").trim());
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10) - 1;
  const d = parseInt(m[3], 10);
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) {
    return null;
  }
  return { y, m: mo, d };
}

function parseWaktu(str?: string): TimeParts | null {
  const m = /(\d{2}):(\d{2})/.exec(String(str || "").trim());
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return { h, min };
}

function parseNilai(jenis: OsisDatePickerType, val: string): FullParts | null {
  if (!val) return null;
  if (jenis === "date") return parseTanggal(val);
  if (jenis === "time") return parseWaktu(val);
  const parts = String(val).split("T");
  const tgl = parseTanggal(parts[0]);
  if (!tgl) return null;
  const wkt = parseWaktu(parts[1] || "") || { h: 0, min: 0 };
  return { y: tgl.y, m: tgl.m, d: tgl.d, h: wkt.h, min: wkt.min };
}

function formatIsoTanggal(y: number, m: number, d: number): string {
  return `${pad4(y)}-${pad2(m + 1)}-${pad2(d)}`;
}
function formatIsoWaktu(h: number, min: number): string {
  return `${pad2(h)}:${pad2(min)}`;
}

function formatLabel(
  jenis: OsisDatePickerType,
  val: string,
  placeholder?: string,
): string {
  const p = parseNilai(jenis, val);
  if (!p) {
    if (placeholder) return placeholder;
    if (jenis === "time") return "Pilih jam…";
    if (jenis === "datetime-local") return "Pilih tanggal & jam…";
    return "Pilih tanggal…";
  }
  if (jenis === "time") {
    return `${pad2(p.h ?? 0)}:${pad2(p.min ?? 0)}`;
  }
  if (jenis === "datetime-local") {
    return `${p.d} ${BULAN_SINGKAT[p.m ?? 0]} ${p.y} · ${pad2(p.h ?? 0)}:${pad2(p.min ?? 0)}`;
  }
  const dow = new Date(p.y!, p.m!, p.d!).getDay();
  return `${HARI_SINGKAT[dow]}, ${p.d} ${BULAN_SINGKAT[p.m!]} ${p.y}`;
}

function bandingTanggal(a: DateParts, b: DateParts): number {
  if (a.y !== b.y) return a.y - b.y;
  if (a.m !== b.m) return a.m - b.m;
  return a.d - b.d;
}

function tanggalDalamBatas(
  y: number,
  m: number,
  d: number,
  min?: string,
  max?: string,
): boolean {
  const cur: DateParts = { y, m, d };
  if (min) {
    const mn = parseTanggal(min);
    if (mn && bandingTanggal(cur, mn) < 0) return false;
  }
  if (max) {
    const mx = parseTanggal(max);
    if (mx && bandingTanggal(cur, mx) > 0) return false;
  }
  return true;
}

function shiftYearMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const dt = new Date(y, m + delta, 1, 12, 0, 0);
  return { y: dt.getFullYear(), m: dt.getMonth() };
}

interface DayCellItem {
  y: number;
  m: number;
  d: number;
  luar: boolean;
  minggu: boolean;
  valid: boolean;
}

function buildDayCellsForMonth(
  viewY: number,
  viewM: number,
  min?: string,
  max?: string,
): DayCellItem[] {
  const firstDow = (new Date(viewY, viewM, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
  const prevDays = new Date(viewY, viewM, 0).getDate();
  // Selalu 42 sel (6 baris) agar tinggi bulan kiri, tengah, & kanan seragam saat swipe
  const total = 42;
  const cells: DayCellItem[] = [];

  for (let i = 0; i < total; i++) {
    let cy = viewY;
    let cm = viewM;
    let cd = 1;
    let luar = false;
    if (i < firstDow) {
      luar = true;
      cd = prevDays - firstDow + i + 1;
      cm = viewM - 1;
      if (cm < 0) {
        cm = 11;
        cy--;
      }
    } else if (i >= firstDow + daysInMonth) {
      luar = true;
      cd = i - firstDow - daysInMonth + 1;
      cm = viewM + 1;
      if (cm > 11) {
        cm = 0;
        cy++;
      }
    } else {
      cd = i - firstDow + 1;
    }
    cells.push({
      y: cy,
      m: cm,
      d: cd,
      luar,
      minggu: i % 7 === 6,
      valid: tanggalDalamBatas(cy, cm, cd, min, max),
    });
  }
  return cells;
}

interface WheelProps {
  nilai: number;
  maks: number;
  label: string;
  compact: boolean;
  onSet: (n: number) => void;
  onEnterClose: () => void;
}

/**
 * Clock-app style vertical scroll drum picker (Jam 00–23 / Menit 00–59):
 * - Geser atas-bawah halus (touch inertia, mouse wheel, & mouse drag desktop)
 * - Looping tak terbatas (tanpa mentok 00 ↔ 23 / 00 ↔ 59) + snap otomatis ke tengah
 * - Ketuk angka terdekat untuk langsung menggulir ke angka tersebut
 */
function TimeWheel({
  nilai,
  maks,
  label,
  compact,
  onSet,
  onEnterClose,
}: WheelProps) {
  const count = maks + 1;
  const cycles = count <= 24 ? 5 : 3;
  const midCycle = Math.floor(cycles / 2);
  const totalItems = count * cycles;
  const itemH = compact ? 28 : 36;

  const listRef = React.useRef<HTMLDivElement>(null);
  const settleTimerRef = React.useRef<number | null>(null);
  const progTimerRef = React.useRef<number | null>(null);
  const lastEmittedRef = React.useRef(nilai);
  const isProgRef = React.useRef(false);
  const dragRef = React.useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    startTop: number;
    moved: boolean;
  }>({ active: false, pointerId: -1, startY: 0, startTop: 0, moved: false });
  const suppressClickRef = React.useRef(false);

  const [activeIdx, setActiveIdx] = React.useState(midCycle * count + nilai);
  const [dragging, setDragging] = React.useState(false);

  // Posisikan langsung di siklus tengah saat mount pertama (tanpa loncatan)
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const initIdx = midCycle * count + nilai;
    lastEmittedRef.current = nilai;
    el.scrollTop = initIdx * itemH;
    setActiveIdx(initIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, midCycle, itemH]);

  React.useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      if (progTimerRef.current !== null) {
        window.clearTimeout(progTimerRef.current);
      }
    };
  }, []);

  // Sinkron saat nilai berubah dari luar (preset jam / tombol Sekarang)
  React.useEffect(() => {
    if (nilai === lastEmittedRef.current) return;
    lastEmittedRef.current = nilai;
    const el = listRef.current;
    if (!el) return;

    const curIdx = Math.round(el.scrollTop / itemH);
    const curVal = ((curIdx % count) + count) % count;
    let delta = nilai - curVal;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;

    let targetIdx = curIdx + delta;
    if (targetIdx < count || targetIdx >= totalItems - count) {
      targetIdx = midCycle * count + nilai;
    }

    isProgRef.current = true;
    if (progTimerRef.current !== null) window.clearTimeout(progTimerRef.current);
    setActiveIdx(targetIdx);
    el.scrollTo({ top: targetIdx * itemH, behavior: "smooth" });
    progTimerRef.current = window.setTimeout(() => {
      progTimerRef.current = null;
      isProgRef.current = false;
    }, 320);
  }, [nilai, count, midCycle, totalItems, itemH]);

  const scheduleSettle = React.useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      if (dragRef.current.active) return;
      const el = listRef.current;
      if (!el) return;

      const idx = Math.max(
        0,
        Math.min(totalItems - 1, Math.round(el.scrollTop / itemH)),
      );
      const val = ((idx % count) + count) % count;
      const centeredIdx = midCycle * count + val;

      isProgRef.current = false;

      if (centeredIdx !== idx) {
        el.style.scrollSnapType = "none";
        el.scrollTop = centeredIdx * itemH;
        setActiveIdx(centeredIdx);
        requestAnimationFrame(() => {
          if (listRef.current) listRef.current.style.scrollSnapType = "";
        });
      } else {
        const exactTop = idx * itemH;
        if (Math.abs(el.scrollTop - exactTop) > 1) {
          el.scrollTo({ top: exactTop, behavior: "smooth" });
        }
      }

      if (val !== lastEmittedRef.current) {
        lastEmittedRef.current = val;
        onSet(val);
      }
    }, 140);
  }, [count, midCycle, totalItems, itemH, onSet]);

  const cancelProg = () => {
    isProgRef.current = false;
    if (progTimerRef.current !== null) {
      window.clearTimeout(progTimerRef.current);
      progTimerRef.current = null;
    }
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    if (isProgRef.current && progTimerRef.current !== null) {
      window.clearTimeout(progTimerRef.current);
      progTimerRef.current = null;
    }
    const idx = Math.max(
      0,
      Math.min(totalItems - 1, Math.round(el.scrollTop / itemH)),
    );
    setActiveIdx(idx);
    const val = ((idx % count) + count) % count;
    if (!isProgRef.current && val !== lastEmittedRef.current) {
      lastEmittedRef.current = val;
      onSet(val);
    }
    scheduleSettle();
  };

  // Mouse drag desktop agar angka bisa diseret atas-bawah pakai kursor juga
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelProg();
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = listRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startTop: el.scrollTop,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dy = e.clientY - st.startY;
    const el = listRef.current;
    if (!el) return;

    if (!st.moved) {
      if (Math.abs(dy) < 4) return;
      st.moved = true;
      suppressClickRef.current = true;
      setDragging(true);
      el.style.scrollSnapType = "none";
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    el.scrollTop = st.startTop - dy;
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const wasMoved = st.moved;
    st.active = false;
    st.moved = false;

    if (wasMoved) {
      const el = listRef.current;
      setDragging(false);
      if (el) {
        try {
          if (el.hasPointerCapture(e.pointerId)) {
            el.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        el.style.scrollSnapType = "";
        const snapIdx = Math.max(
          0,
          Math.min(totalItems - 1, Math.round(el.scrollTop / itemH)),
        );
        el.scrollTo({ top: snapIdx * itemH, behavior: "smooth" });
        scheduleSettle();
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 90);
    }
  };

  const stepBy = (delta: number) => {
    cancelProg();
    const el = listRef.current;
    if (!el) return;
    const nextIdx = Math.max(
      0,
      Math.min(totalItems - 1, Math.round(el.scrollTop / itemH) + delta),
    );
    el.scrollTo({ top: nextIdx * itemH, behavior: "smooth" });
  };

  return (
    <div className={cn("dp-wheel-col", compact && "is-compact")}>
      {!compact && <span className="dp-wheel-cap">{label}</span>}
      <div className={cn("dp-wheel", compact && "is-compact")}>
        <div className="dp-wheel-band" aria-hidden="true" />
        <div className="dp-wheel-fade dp-wheel-fade-top" aria-hidden="true" />
        <div className="dp-wheel-fade dp-wheel-fade-bot" aria-hidden="true" />

        <div
          ref={listRef}
          role="listbox"
          tabIndex={0}
          aria-label={label}
          className={cn("dp-wheel-list", dragging && "is-dragging")}
          onScroll={handleScroll}
          onWheel={cancelProg}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              stepBy(-1);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              stepBy(1);
            } else if (e.key === "Enter") {
              e.preventDefault();
              onEnterClose();
            }
          }}
        >
          <div className="dp-wheel-spacer" aria-hidden="true" />
          {Array.from({ length: totalItems }, (_, idx) => {
            const val = idx % count;
            const dist = Math.abs(idx - activeIdx);
            return (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                role="option"
                aria-selected={dist === 0}
                className={cn(
                  "dp-wheel-item",
                  dist === 0
                    ? "is-active"
                    : dist === 1
                      ? "is-near"
                      : "is-far",
                )}
                onClick={() => {
                  if (suppressClickRef.current) return;
                  const el = listRef.current;
                  if (!el) return;
                  el.scrollTo({ top: idx * itemH, behavior: "smooth" });
                }}
              >
                {pad2(val)}
              </button>
            );
          })}
          <div className="dp-wheel-spacer" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/**
 * Universal Custom Date/Time Picker 1:1 (paritas datepicker.js + OsisDropdown.tsx):
 * - Mendukung type="date" | "datetime-local" | "time" dengan format ISO standar.
 * - Portal fixed di document.body (z-260) agar tidak terpotong overflow OsisSheet / Dialog / Filter Drawer.
 * - Auto-flip ke atas di desktop, centered modal + backdrop di mobile <= 480px.
 * - Drilldown hari -> 12 bulan -> 12 tahun, tombol Hari ini / Sekarang / Hapus, preset jam, & dark mode.
 */
export function OsisDatePicker({
  id,
  type = "date",
  value,
  onChange,
  min,
  max,
  placeholder,
  disabled = false,
  required = false,
  size = "md",
  ariaLabel,
  title,
  className,
}: OsisDatePickerProps) {
  const [open, setOpen] = React.useState(false);
  useOverlayBackClose(open, () => setOpen(false));
  const [rendered, setRendered] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const [mode, setMode] = React.useState<"hari" | "bulan" | "tahun" | "jam">(
    type === "time" ? "jam" : "hari",
  );
  const initNow = hariIniObj();
  const [viewY, setViewY] = React.useState(initNow.y);
  const [viewM, setViewM] = React.useState(initNow.m);
  const [yearBase, setYearBase] = React.useState(Math.floor(initNow.y / 12) * 12);
  const [jam, setJam] = React.useState(initNow.h);
  const [menit, setMenit] = React.useState(initNow.min);
  const [fokus, setFokus] = React.useState<DateParts>({
    y: initNow.y,
    m: initNow.m,
    d: initNow.d,
  });
  const [offsetPx, setOffsetPx] = React.useState(0);
  const [isSwiping, setIsSwiping] = React.useState(false);
  const [noTransition, setNoTransition] = React.useState(false);
  const [slidingDir, setSlidingDir] = React.useState<-1 | 1 | null>(null);

  const calViewportRef = React.useRef<HTMLDivElement>(null);
  const pendingDeltaRef = React.useRef<-1 | 1 | null>(null);
  const commitTimerRef = React.useRef<number | null>(null);
  const resetRafRef = React.useRef<number | null>(null);
  const wheelRef = React.useRef<{
    active: boolean;
    accX: number;
    cooldown: boolean;
    lastAbsDx: number;
    endTimer: number | null;
    cooldownTimer: number | null;
  }>({
    active: false,
    accX: 0,
    cooldown: false,
    lastAbsDx: 0,
    endTimer: null,
    cooldownTimer: null,
  });
  const calSwipeRef = React.useRef<{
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
  const suppressCalClickRef = React.useRef(false);

  const [pos, setPos] = React.useState<{
    left: number;
    top?: number;
    bottom?: number;
    flipped: boolean;
    mobile: boolean;
  } | null>(null);

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popRef = React.useRef<HTMLDivElement>(null);

  const parsed = React.useMemo(() => parseNilai(type, value), [type, value]);
  const displayLabel = formatLabel(type, value, placeholder);
  const isEmpty = !parsed;

  const computePosition = React.useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw <= 480) {
      setPos({ left: 0, flipped: false, mobile: true });
      return;
    }
    const rect = btn.getBoundingClientRect();
    const popW = popRef.current?.offsetWidth || (type === "time" ? 264 : 292);
    const popH =
      popRef.current?.offsetHeight ||
      (type === "datetime-local" ? 425 : type === "time" ? 280 : 326);
    const margin = 10;
    const gap = 6;
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const flipped = spaceBelow < popH + gap && spaceAbove > spaceBelow;
    const left = Math.max(margin, Math.min(rect.left, vw - popW - margin));

    if (flipped) {
      setPos({
        left,
        bottom: Math.max(margin, vh - rect.top + gap),
        flipped: true,
        mobile: false,
      });
    } else {
      setPos({
        left,
        top: Math.max(margin, Math.min(rect.bottom + gap, vh - popH - margin)),
        flipped: false,
        mobile: false,
      });
    }
  }, [type]);

  const closePop = React.useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      window.setTimeout(() => {
        triggerRef.current?.focus({ preventScroll: true });
      }, 0);
    }
  }, []);

  const openPop = React.useCallback(() => {
    if (disabled) return;
    const cur = parseNilai(type, value);
    const now = hariIniObj();
    const y = cur?.y ?? now.y;
    const m = cur?.m ?? now.m;
    const d = cur?.d ?? now.d;
    setMode(type === "time" ? "jam" : "hari");
    setViewY(y);
    setViewM(m);
    setYearBase(Math.floor(y / 12) * 12);
    setJam(cur?.h ?? now.h);
    setMenit(cur?.min ?? now.min);
    setFokus({ y, m, d });
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (resetRafRef.current !== null) {
      cancelAnimationFrame(resetRafRef.current);
      resetRafRef.current = null;
    }
    pendingDeltaRef.current = null;
    setSlidingDir(null);
    setNoTransition(false);
    setOffsetPx(0);
    setIsSwiping(false);
    computePosition();
    setRendered(true);
    setOpen(true);
  }, [disabled, type, value, computePosition]);

  // Tahan DOM saat fade-out, lalu unmount setelah selesai
  React.useEffect(() => {
    if (open) return;
    setShown(false);
    const t = window.setTimeout(() => {
      setRendered(false);
    }, 150);
    return () => window.clearTimeout(t);
  }, [open]);

  // Trigger fade-in langsung di frame pertama setelah mount
  React.useLayoutEffect(() => {
    if (!rendered || !open) return;
    if (popRef.current) void popRef.current.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      setShown(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [rendered, open]);

  // Sinkron state jam/tanggal bila value berubah dari luar (mis. tombol preset +15 mnt di AbsensiQrPanel)
  React.useEffect(() => {
    if (!open || !parsed) return;
    if (parsed.y !== undefined && parsed.m !== undefined && parsed.d !== undefined) {
      setViewY(parsed.y);
      setViewM(parsed.m);
      setFokus({ y: parsed.y, m: parsed.m, d: parsed.d });
    }
    if (parsed.h !== undefined) setJam(parsed.h);
    if (parsed.min !== undefined) setMenit(parsed.min);
  }, [open, parsed]);

  const pickDate = React.useCallback(
    (y: number, m: number, d: number) => {
      if (!tanggalDalamBatas(y, m, d, min, max)) return;
      setViewY(y);
      setViewM(m);
      setFokus({ y, m, d });
      if (type === "date") {
        onChange(formatIsoTanggal(y, m, d));
        closePop(true);
        return;
      }
      onChange(`${formatIsoTanggal(y, m, d)}T${formatIsoWaktu(jam, menit)}`);
    },
    [min, max, type, onChange, closePop, jam, menit],
  );

  const updateTime = React.useCallback(
    (nextH: number, nextM: number) => {
      const h = ((nextH % 24) + 24) % 24;
      const mn = ((nextM % 60) + 60) % 60;
      setJam(h);
      setMenit(mn);
      if (type === "time") {
        onChange(formatIsoWaktu(h, mn));
        return;
      }
      const cur = parseNilai("datetime-local", value);
      const tgl: DateParts =
        cur?.y !== undefined && cur.m !== undefined && cur.d !== undefined
          ? { y: cur.y, m: cur.m, d: cur.d }
          : fokus;
      if (!tanggalDalamBatas(tgl.y, tgl.m, tgl.d, min, max)) return;
      onChange(`${formatIsoTanggal(tgl.y, tgl.m, tgl.d)}T${formatIsoWaktu(h, mn)}`);
    },
    [type, value, fokus, min, max, onChange],
  );

  const pickNow = React.useCallback(() => {
    const now = hariIniObj();
    if (type === "time") {
      setJam(now.h);
      setMenit(now.min);
      onChange(formatIsoWaktu(now.h, now.min));
      closePop(true);
      return;
    }
    if (!tanggalDalamBatas(now.y, now.m, now.d, min, max)) return;
    setViewY(now.y);
    setViewM(now.m);
    setJam(now.h);
    setMenit(now.min);
    setFokus({ y: now.y, m: now.m, d: now.d });
    if (type === "date") {
      onChange(formatIsoTanggal(now.y, now.m, now.d));
    } else {
      onChange(
        `${formatIsoTanggal(now.y, now.m, now.d)}T${formatIsoWaktu(now.h, now.min)}`,
      );
    }
    closePop(true);
  }, [type, min, max, onChange, closePop]);

  const clearValue = React.useCallback(() => {
    onChange("");
    closePop(true);
  }, [onChange, closePop]);

  // Reposisi & outside-click + keyboard saat terbuka
  React.useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => computePosition());

    const onScrollOrResize = (e: Event) => {
      if (
        e.type === "scroll" &&
        popRef.current &&
        e.target instanceof Node &&
        popRef.current.contains(e.target)
      ) {
        return;
      }
      computePosition();
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) || popRef.current?.contains(target))
      ) {
        return;
      }
      closePop(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const inWheel =
        e.target instanceof HTMLElement &&
        Boolean(e.target.closest(".dp-wheel-list"));

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closePop(true);
        return;
      }
      if (inWheel || type === "time" || mode !== "hari") return;

      const shiftDay = (delta: number) => {
        const dt = new Date(fokus.y, fokus.m, fokus.d + delta);
        const ny = dt.getFullYear();
        const nm = dt.getMonth();
        const nd = dt.getDate();
        setFokus({ y: ny, m: nm, d: nd });
        setViewY(ny);
        setViewM(nm);
      };

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        shiftDay(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        shiftDay(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        shiftDay(-7);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        shiftDay(7);
      } else if (e.key === "PageUp") {
        e.preventDefault();
        setViewM((m) => {
          if (m === 0) {
            setViewY((y) => y - 1);
            return 11;
          }
          return m - 1;
        });
      } else if (e.key === "PageDown") {
        e.preventDefault();
        setViewM((m) => {
          if (m === 11) {
            setViewY((y) => y + 1);
            return 0;
          }
          return m + 1;
        });
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        pickDate(fokus.y, fokus.m, fokus.d);
      }
    };

    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    document.addEventListener("mousedown", onMouseDown, true);
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      document.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, computePosition, closePop, type, mode, fokus, pickDate]);

  // Recalculate position when switching calendar views (hari/bulan/tahun)
  React.useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => computePosition());
    return () => cancelAnimationFrame(raf);
  }, [open, mode, viewM, viewY, computePosition]);

  const now = hariIniObj();
  const todayAllowed =
    type === "time" || tanggalDalamBatas(now.y, now.m, now.d, min, max);

  const prevYM = React.useMemo(
    () => shiftYearMonth(viewY, viewM, -1),
    [viewY, viewM],
  );
  const nextYM = React.useMemo(
    () => shiftYearMonth(viewY, viewM, 1),
    [viewY, viewM],
  );

  // Build 3 bulan bersebelahan (kiri | tengah | kanan) untuk swipe live carousel
  const prevDayCells = React.useMemo(
    () =>
      type === "time" || mode !== "hari"
        ? []
        : buildDayCellsForMonth(prevYM.y, prevYM.m, min, max),
    [type, mode, prevYM.y, prevYM.m, min, max],
  );
  const curDayCells = React.useMemo(
    () =>
      type === "time" || mode !== "hari"
        ? []
        : buildDayCellsForMonth(viewY, viewM, min, max),
    [type, mode, viewY, viewM, min, max],
  );
  const nextDayCells = React.useMemo(
    () =>
      type === "time" || mode !== "hari"
        ? []
        : buildDayCellsForMonth(nextYM.y, nextYM.m, min, max),
    [type, mode, nextYM.y, nextYM.m, min, max],
  );

  const displayYM =
    slidingDir === -1 ? prevYM : slidingDir === 1 ? nextYM : { y: viewY, m: viewM };
  const displayYearForBulan = viewY + (slidingDir ?? 0);
  const displayYearBase = yearBase + (slidingDir ?? 0) * 12;

  const headerTitle =
    mode === "hari"
      ? `${BULAN_NAMA[displayYM.m]} ${displayYM.y}`
      : mode === "bulan"
        ? String(displayYearForBulan)
        : `${displayYearBase} – ${displayYearBase + 11}`;

  React.useEffect(() => {
    const wState = wheelRef.current;
    return () => {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current);
      }
      if (resetRafRef.current !== null) {
        cancelAnimationFrame(resetRafRef.current);
      }
      if (wState.endTimer !== null) {
        window.clearTimeout(wState.endTimer);
      }
      if (wState.cooldownTimer !== null) {
        window.clearTimeout(wState.cooldownTimer);
      }
    };
  }, []);

  const applyViewShift = React.useCallback(
    (delta: number) => {
      if (mode === "hari") {
        const target = shiftYearMonth(viewY, viewM, delta);
        setViewY(target.y);
        setViewM(target.m);
      } else if (mode === "bulan") {
        setViewY((y) => y + delta);
      } else if (mode === "tahun") {
        setYearBase((b) => b + delta * 12);
      }
    },
    [mode, viewY, viewM],
  );

  const scheduleRestoreTransition = React.useCallback(() => {
    if (resetRafRef.current !== null) {
      cancelAnimationFrame(resetRafRef.current);
    }
    resetRafRef.current = requestAnimationFrame(() => {
      resetRafRef.current = requestAnimationFrame(() => {
        resetRafRef.current = null;
        setNoTransition(false);
      });
    });
  }, []);

  const finalizePendingSlide = React.useCallback(() => {
    const delta = pendingDeltaRef.current;
    if (delta === null) return;
    pendingDeltaRef.current = null;
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    setSlidingDir(null);
    setNoTransition(true);
    setOffsetPx(0);
    applyViewShift(delta);
    scheduleRestoreTransition();
  }, [applyViewShift, scheduleRestoreTransition]);

  const cancelCalMotion = React.useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (resetRafRef.current !== null) {
      cancelAnimationFrame(resetRafRef.current);
      resetRafRef.current = null;
    }
    const wState = wheelRef.current;
    if (wState.endTimer !== null) {
      window.clearTimeout(wState.endTimer);
      wState.endTimer = null;
    }
    if (wState.cooldownTimer !== null) {
      window.clearTimeout(wState.cooldownTimer);
      wState.cooldownTimer = null;
    }
    wState.active = false;
    wState.accX = 0;
    wState.cooldown = false;
    wState.lastAbsDx = 0;
    pendingDeltaRef.current = null;
    setSlidingDir(null);
    setIsSwiping(false);
    setNoTransition(false);
    setOffsetPx(0);
  }, []);

  const finalizeSlideRef = React.useRef(finalizePendingSlide);
  finalizeSlideRef.current = finalizePendingSlide;
  const applyShiftRef = React.useRef(applyViewShift);
  applyShiftRef.current = applyViewShift;

  // Geser 2 jari trackpad kanan/kiri pada desktop (non-passive wheel agar bisa cegah back/forward browser)
  const hasCalViewport = rendered && Boolean(pos) && type !== "time";
  React.useEffect(() => {
    if (!hasCalViewport) return;
    const el = calViewportRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || calSwipeRef.current.active) return;
      const rawDx = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
      const rawDy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const absDx = Math.abs(rawDx);
      const absDy = Math.abs(rawDy);

      if (absDx <= absDy * 1.15 || absDx < 0.5) return;

      e.preventDefault();
      e.stopPropagation();

      const wState = wheelRef.current;

      if (wState.cooldown) {
        if (wState.cooldownTimer !== null) {
          window.clearTimeout(wState.cooldownTimer);
        }
        const isFreshIntent =
          pendingDeltaRef.current === null &&
          wState.lastAbsDx <= 8 &&
          absDx >= 24 &&
          absDx > wState.lastAbsDx * 2.2;
        wState.lastAbsDx = absDx;
        if (!isFreshIntent) {
          wState.cooldownTimer = window.setTimeout(() => {
            wState.cooldown = false;
            wState.cooldownTimer = null;
            wState.lastAbsDx = 0;
          }, 135);
          return;
        }
        wState.cooldown = false;
        wState.cooldownTimer = null;
      }

      if (pendingDeltaRef.current !== null) {
        wState.lastAbsDx = absDx;
        return;
      }

      const w = el.clientWidth || 276;
      if (!wState.active) {
        wState.active = true;
        wState.accX = 0;
        if (resetRafRef.current !== null) {
          cancelAnimationFrame(resetRafRef.current);
          resetRafRef.current = null;
        }
        setNoTransition(false);
        setIsSwiping(true);
      }

      wState.accX = Math.max(-w, Math.min(w, wState.accX - rawDx));
      wState.lastAbsDx = absDx;
      setOffsetPx(wState.accX);

      if (wState.endTimer !== null) {
        window.clearTimeout(wState.endTimer);
        wState.endTimer = null;
      }

      const threshold = Math.max(56, Math.min(90, w * 0.24));
      if (Math.abs(wState.accX) >= threshold) {
        const delta: -1 | 1 = wState.accX < 0 ? 1 : -1;
        const targetPx = delta > 0 ? -w : w;
        const curPx = wState.accX;
        wState.active = false;
        wState.accX = 0;
        wState.cooldown = true;
        wState.cooldownTimer = window.setTimeout(() => {
          wState.cooldown = false;
          wState.cooldownTimer = null;
          wState.lastAbsDx = 0;
        }, 150);

        const reduced =
          typeof window !== "undefined" &&
          window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (reduced) {
          setIsSwiping(false);
          setNoTransition(false);
          setOffsetPx(0);
          applyShiftRef.current(delta);
          return;
        }

        setIsSwiping(false);
        setNoTransition(false);
        pendingDeltaRef.current = delta;
        setSlidingDir(delta);
        setOffsetPx(targetPx);
        const alreadyAtEdge = Math.abs(targetPx - curPx) < 2;
        commitTimerRef.current = window.setTimeout(
          () => {
            finalizeSlideRef.current();
          },
          alreadyAtEdge ? 20 : 260,
        );
        return;
      }

      wState.endTimer = window.setTimeout(() => {
        wState.active = false;
        wState.accX = 0;
        wState.endTimer = null;
        wState.lastAbsDx = 0;
        setIsSwiping(false);
        setNoTransition(false);
        setOffsetPx(0);
      }, 115);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [hasCalViewport]);

  const triggerSlide = React.useCallback(
    (delta: -1 | 1) => {
      // Kalau sedang meluncur dari klik/swipe sebelumnya, langsung commit cepat agar spam-klik tetap gesit
      if (pendingDeltaRef.current !== null) {
        const prevDelta = pendingDeltaRef.current;
        pendingDeltaRef.current = null;
        if (commitTimerRef.current !== null) {
          window.clearTimeout(commitTimerRef.current);
          commitTimerRef.current = null;
        }
        setSlidingDir(null);
        setNoTransition(true);
        setOffsetPx(0);
        applyViewShift(prevDelta + delta);
        scheduleRestoreTransition();
        return;
      }

      const w = calViewportRef.current?.clientWidth || 276;
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        applyViewShift(delta);
        return;
      }

      if (resetRafRef.current !== null) {
        cancelAnimationFrame(resetRafRef.current);
        resetRafRef.current = null;
      }
      setNoTransition(false);
      setIsSwiping(false);
      pendingDeltaRef.current = delta;
      setSlidingDir(delta);
      setOffsetPx(delta > 0 ? -w : w);
      commitTimerRef.current = window.setTimeout(() => {
        finalizePendingSlide();
      }, 260);
    },
    [applyViewShift, finalizePendingSlide, scheduleRestoreTransition],
  );

  const handlePrev = () => triggerSlide(-1);
  const handleNext = () => triggerSlide(1);

  const handleTitleClick = () => {
    cancelCalMotion();
    if (mode === "hari") {
      setMode("bulan");
    } else if (mode === "bulan") {
      setYearBase(Math.floor(viewY / 12) * 12);
      setMode("tahun");
    } else {
      setMode("hari");
    }
  };

  // Swipe kiri/kanan live carousel (panel prev | current | next ikut jari)
  const onCalPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const wState = wheelRef.current;
    if (wState.endTimer !== null) {
      window.clearTimeout(wState.endTimer);
      wState.endTimer = null;
    }
    wState.active = false;
    wState.accX = 0;
    if (pendingDeltaRef.current !== null) {
      finalizePendingSlide();
    }
    calSwipeRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      startTs: performance.now(),
      axis: "none",
    };
  };

  const onCalPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = calSwipeRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.lastX = e.clientX;

    if (st.axis === "none") {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        st.axis = "x";
        suppressCalClickRef.current = true;
        if (resetRafRef.current !== null) {
          cancelAnimationFrame(resetRafRef.current);
          resetRafRef.current = null;
        }
        setNoTransition(false);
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
      const w = calViewportRef.current?.clientWidth || 276;
      const clamped = Math.max(-w, Math.min(w, dx));
      setOffsetPx(clamped);
    }
  };

  const finishCalSwipe = (
    e: React.PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) => {
    const st = calSwipeRef.current;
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

      const w = calViewportRef.current?.clientWidth || 276;
      const clampedCur = Math.max(-w, Math.min(w, dx));
      const threshold = Math.max(44, w * 0.22);
      const shouldCommit =
        !cancelled &&
        (Math.abs(dx) >= threshold || (Math.abs(dx) >= 20 && vx >= 0.32));

      setIsSwiping(false);
      setNoTransition(false);

      if (shouldCommit) {
        const delta: -1 | 1 = dx < 0 ? 1 : -1;
        const targetPx = delta > 0 ? -w : w;
        pendingDeltaRef.current = delta;
        setSlidingDir(delta);
        setOffsetPx(targetPx);
        const alreadyAtEdge = Math.abs(targetPx - clampedCur) < 2;
        commitTimerRef.current = window.setTimeout(
          () => {
            finalizePendingSlide();
          },
          alreadyAtEdge ? 20 : 260,
        );
      } else {
        setOffsetPx(0);
      }

      window.setTimeout(() => {
        suppressCalClickRef.current = false;
      }, 90);
    }
  };

  const onCalClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressCalClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const renderDaysPane = (
    cells: DayCellItem[],
    paneKey: string,
    interactive: boolean,
  ) => (
    <div
      key={paneKey}
      className={cn("dp-cal-pane", !interactive && "pointer-events-none")}
      aria-hidden={!interactive || undefined}
    >
      <div className="dp-days">
        {cells.map((c) => {
          const isToday = c.y === now.y && c.m === now.m && c.d === now.d;
          const isSelected =
            parsed?.y === c.y && parsed?.m === c.m && parsed?.d === c.d;
          const isFocused =
            interactive &&
            fokus.y === c.y &&
            fokus.m === c.m &&
            fokus.d === c.d;
          return (
            <button
              key={`${c.y}-${c.m}-${c.d}`}
              type="button"
              tabIndex={interactive ? undefined : -1}
              disabled={!c.valid}
              aria-selected={isSelected || undefined}
              className={cn(
                "dp-day",
                c.luar && "luar",
                c.minggu && "minggu",
                isToday && "hari-ini",
                isSelected && "pilih",
                isFocused && "fokus",
              )}
              onClick={interactive ? () => pickDate(c.y, c.m, c.d) : undefined}
            >
              {c.d}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderMonthsPane = (y: number, interactive: boolean) => (
    <div
      key={`m-${y}`}
      className={cn("dp-cal-pane", !interactive && "pointer-events-none")}
      aria-hidden={!interactive || undefined}
    >
      <div className="dp-grid3">
        {BULAN_SINGKAT.map((nama, idx) => {
          const isTodayM = y === now.y && idx === now.m;
          const isSelM = parsed?.y === y && parsed?.m === idx;
          return (
            <button
              key={`${y}-${nama}`}
              type="button"
              tabIndex={interactive ? undefined : -1}
              className={cn(
                "dp-cell",
                isTodayM && "hari-ini",
                isSelM && "pilih",
                !isSelM && y === viewY && idx === viewM && "sorot",
              )}
              onClick={
                interactive
                  ? () => {
                      cancelCalMotion();
                      setViewM(idx);
                      setMode("hari");
                    }
                  : undefined
              }
            >
              {nama}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderYearsPane = (base: number, interactive: boolean) => (
    <div
      key={`y-${base}`}
      className={cn("dp-cal-pane", !interactive && "pointer-events-none")}
      aria-hidden={!interactive || undefined}
    >
      <div className="dp-grid3">
        {Array.from({ length: 12 }, (_, idx) => base + idx).map((yy) => {
          const isTodayY = yy === now.y;
          const isSelY = parsed?.y === yy;
          return (
            <button
              key={yy}
              type="button"
              tabIndex={interactive ? undefined : -1}
              className={cn(
                "dp-cell",
                isTodayY && "hari-ini",
                isSelY && "pilih",
                !isSelY && yy === viewY && "sorot",
              )}
              onClick={
                interactive
                  ? () => {
                      cancelCalMotion();
                      setViewY(yy);
                      setMode("bulan");
                    }
                  : undefined
              }
            >
              {yy}
            </button>
          );
        })}
      </div>
    </div>
  );

  const curJamStr = `${pad2(jam)}:${pad2(menit)}`;

  return (
    <div
      className={cn(
        "dp",
        open && "buka",
        disabled && "mati",
        size === "sm" && "dp-sm",
        className,
      )}
    >
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="dp-src"
        />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={title || displayLabel}
        className="dp-btn"
        onClick={(e) => {
          e.stopPropagation();
          if (open) closePop(false);
          else openPop();
        }}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            openPop();
          }
        }}
      >
        <span className={cn("dp-teks", isEmpty && "kosong")}>
          {displayLabel}
        </span>
        {type === "time" ? (
          <Clock className="dp-ico h-4 w-4" strokeWidth={2.5} />
        ) : (
          <Calendar className="dp-ico h-4 w-4" strokeWidth={2.5} />
        )}
      </button>

      {rendered &&
        pos &&
        createPortal(
          <>
            {pos.mobile && (
              <div
                className={cn("dp-portal-backdrop", shown && "is-shown")}
                data-osis-dp-portal={open ? "open" : "closing"}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  closePop(false);
                }}
              />
            )}
            <div
              ref={popRef}
              role="dialog"
              aria-modal={pos.mobile ? "true" : "false"}
              data-osis-dp-portal={open ? "open" : "closing"}
              style={
                pos.mobile
                  ? undefined
                  : {
                      position: "fixed",
                      left: `${pos.left}px`,
                      top: pos.top !== undefined ? `${pos.top}px` : undefined,
                      bottom:
                        pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
                      transformOrigin: pos.flipped
                        ? "bottom center"
                        : "top center",
                    }
              }
              className={cn(
                "dp-portal-pop",
                pos.flipped && "is-flipped",
                pos.mobile && "is-mob",
                shown && "is-shown",
                type === "time" && "dp-jenis-time",
                type === "datetime-local" && "dp-jenis-dt",
              )}
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              {type === "time" ? (
                <div className="dp-time-only">
                  <div className="dp-time-head">
                    <Clock className="h-3.5 w-3.5" strokeWidth={2.6} />
                    <span>Pilih Jam</span>
                  </div>
                  <div className="dp-wheel-pair">
                    <TimeWheel
                      nilai={jam}
                      maks={23}
                      label="Jam"
                      compact={false}
                      onSet={(nh) => updateTime(nh, menit)}
                      onEnterClose={() => closePop(true)}
                    />
                    <span className="dp-wheel-sep">:</span>
                    <TimeWheel
                      nilai={menit}
                      maks={59}
                      label="Menit"
                      compact={false}
                      onSet={(nm) => updateTime(jam, nm)}
                      onEnterClose={() => closePop(true)}
                    />
                  </div>
                  <div className="dp-presets">
                    {PRESET_JAM.map((jStr) => (
                      <button
                        key={jStr}
                        type="button"
                        className={cn(
                          "dp-preset",
                          Boolean(value) && curJamStr === jStr && "pilih",
                        )}
                        onClick={() => {
                          const pw = parseWaktu(jStr);
                          if (pw) {
                            updateTime(pw.h, pw.min);
                          }
                        }}
                      >
                        {jStr}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="dp-head">
                    <button
                      type="button"
                      className="dp-nav"
                      aria-label="Sebelumnya"
                      onClick={handlePrev}
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={2.8} />
                    </button>
                    <button
                      type="button"
                      className="dp-title"
                      onClick={handleTitleClick}
                    >
                      <span>{headerTitle}</span>
                      <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.8} />
                    </button>
                    <button
                      type="button"
                      className="dp-nav"
                      aria-label="Berikutnya"
                      onClick={handleNext}
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={2.8} />
                    </button>
                  </div>

                  {mode === "hari" && (
                    <div className="dp-wk">
                      {HARI_HEADER.map((nama, idx) => (
                        <span
                          key={nama}
                          className={idx === 6 ? "dp-wk-sun" : undefined}
                        >
                          {nama}
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    ref={calViewportRef}
                    className="dp-cal-viewport"
                    onPointerDown={onCalPointerDown}
                    onPointerMove={onCalPointerMove}
                    onPointerUp={(e) => finishCalSwipe(e, false)}
                    onPointerCancel={(e) => finishCalSwipe(e, true)}
                    onClickCapture={onCalClickCapture}
                  >
                    <div
                      className={cn(
                        "dp-cal-track",
                        (isSwiping || noTransition) && "is-instant",
                      )}
                      style={{
                        transform:
                          offsetPx === 0
                            ? "translate3d(-33.333333%, 0, 0)"
                            : `translate3d(calc(-33.333333% + ${offsetPx}px), 0, 0)`,
                      }}
                      onTransitionEnd={(e) => {
                        if (
                          e.target === e.currentTarget &&
                          e.propertyName === "transform"
                        ) {
                          finalizePendingSlide();
                        }
                      }}
                    >
                      {mode === "hari" && (
                        <>
                          {renderDaysPane(
                            prevDayCells,
                            `d-${prevYM.y}-${prevYM.m}`,
                            false,
                          )}
                          {renderDaysPane(
                            curDayCells,
                            `d-${viewY}-${viewM}`,
                            true,
                          )}
                          {renderDaysPane(
                            nextDayCells,
                            `d-${nextYM.y}-${nextYM.m}`,
                            false,
                          )}
                        </>
                      )}

                      {mode === "bulan" && (
                        <>
                          {renderMonthsPane(viewY - 1, false)}
                          {renderMonthsPane(viewY, true)}
                          {renderMonthsPane(viewY + 1, false)}
                        </>
                      )}

                      {mode === "tahun" && (
                        <>
                          {renderYearsPane(yearBase - 12, false)}
                          {renderYearsPane(yearBase, true)}
                          {renderYearsPane(yearBase + 12, false)}
                        </>
                      )}
                    </div>
                  </div>

                  {type === "datetime-local" && (
                    <div className="dp-time-bar">
                      <span className="dp-time-lbl">
                        <Clock className="h-3.5 w-3.5" strokeWidth={2.6} />
                        Jam
                      </span>
                      <div className="dp-wheel-pair is-compact">
                        <TimeWheel
                          nilai={jam}
                          maks={23}
                          label="Jam"
                          compact={true}
                          onSet={(nh) => updateTime(nh, menit)}
                          onEnterClose={() => closePop(true)}
                        />
                        <span className="dp-wheel-sep is-compact">:</span>
                        <TimeWheel
                          nilai={menit}
                          maks={59}
                          label="Menit"
                          compact={true}
                          onSet={(nm) => updateTime(jam, nm)}
                          onEnterClose={() => closePop(true)}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="dp-foot">
                <div className="dp-foot-l">
                  <button
                    type="button"
                    className="dp-act dp-act-now"
                    disabled={!todayAllowed}
                    onClick={pickNow}
                  >
                    {type === "date" ? "Hari ini" : "Sekarang"}
                  </button>
                  <button
                    type="button"
                    className="dp-act dp-act-clr"
                    disabled={!value}
                    onClick={clearValue}
                  >
                    Hapus
                  </button>
                </div>
                {type !== "date" && (
                  <button
                    type="button"
                    className="dp-act dp-act-ok"
                    onClick={() => {
                      if (!value) updateTime(jam, menit);
                      closePop(true);
                    }}
                  >
                    Selesai
                  </button>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}
