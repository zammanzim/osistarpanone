import * as React from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Minus,
  Plus,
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

interface SpinProps {
  nilai: number;
  maks: number;
  label: string;
  inline: boolean;
  onSet: (n: number) => void;
  onEnterClose: () => void;
}

function TimeSpin({
  nilai,
  maks,
  label,
  inline,
  onSet,
  onEnterClose,
}: SpinProps) {
  const [draft, setDraft] = React.useState(pad2(nilai));

  React.useEffect(() => {
    setDraft(pad2(nilai));
  }, [nilai]);

  const commit = (raw: string) => {
    const n = parseInt(raw, 10);
    if (Number.isNaN(n)) {
      setDraft(pad2(nilai));
      return;
    }
    const clamped = Math.max(0, Math.min(maks, n));
    setDraft(pad2(clamped));
    onSet(clamped);
  };

  const decBtn = (
    <button
      type="button"
      className="dp-spin-btn"
      aria-label={`Kurangi ${label}`}
      onClick={() => onSet((nilai - 1 + maks + 1) % (maks + 1))}
    >
      {inline ? (
        <Minus className="h-3 w-3" strokeWidth={2.8} />
      ) : (
        <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.8} />
      )}
    </button>
  );

  const incBtn = (
    <button
      type="button"
      className="dp-spin-btn"
      aria-label={`Tambah ${label}`}
      onClick={() => onSet((nilai + 1) % (maks + 1))}
    >
      {inline ? (
        <Plus className="h-3 w-3" strokeWidth={2.8} />
      ) : (
        <ChevronUp className="h-3.5 w-3.5" strokeWidth={2.8} />
      )}
    </button>
  );

  const inpEl = (
    <input
      type="text"
      inputMode="numeric"
      maxLength={2}
      className="dp-spin-inp"
      aria-label={label}
      value={draft}
      onFocus={(e) => {
        try {
          e.currentTarget.select();
        } catch {
          // ignore
        }
      }}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 2))}
      onBlur={() => commit(draft)}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          onSet((nilai + 1) % (maks + 1));
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          onSet((nilai - 1 + maks + 1) % (maks + 1));
        } else if (e.key === "Enter") {
          e.preventDefault();
          commit(draft);
          onEnterClose();
        }
      }}
    />
  );

  return (
    <div className="dp-spin">
      {inline ? (
        <>
          {decBtn}
          {inpEl}
          {incBtn}
        </>
      ) : (
        <>
          {incBtn}
          {inpEl}
          {decBtn}
        </>
      )}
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
    const popW = popRef.current?.offsetWidth || (type === "time" ? 256 : 292);
    const popH =
      popRef.current?.offsetHeight ||
      (type === "datetime-local" ? 390 : type === "time" ? 275 : 326);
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
      const inSpin =
        e.target instanceof HTMLElement &&
        e.target.classList.contains("dp-spin-inp");

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closePop(true);
        return;
      }
      if (inSpin || type === "time" || mode !== "hari") return;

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

  // Build day cells for current month
  const dayCells = React.useMemo(() => {
    if (type === "time" || mode !== "hari") return [];
    const firstDow = (new Date(viewY, viewM, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
    const prevDays = new Date(viewY, viewM, 0).getDate();
    const total = firstDow + daysInMonth > 35 ? 42 : 35;
    const cells: Array<{
      y: number;
      m: number;
      d: number;
      luar: boolean;
      minggu: boolean;
      valid: boolean;
    }> = [];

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
  }, [type, mode, viewY, viewM, min, max]);

  const headerTitle =
    mode === "hari"
      ? `${BULAN_NAMA[viewM]} ${viewY}`
      : mode === "bulan"
        ? String(viewY)
        : `${yearBase} – ${yearBase + 11}`;

  const handlePrev = () => {
    if (mode === "hari") {
      if (viewM === 0) {
        setViewM(11);
        setViewY((y) => y - 1);
      } else {
        setViewM((m) => m - 1);
      }
    } else if (mode === "bulan") {
      setViewY((y) => y - 1);
    } else {
      setYearBase((b) => b - 12);
    }
  };

  const handleNext = () => {
    if (mode === "hari") {
      if (viewM === 11) {
        setViewM(0);
        setViewY((y) => y + 1);
      } else {
        setViewM((m) => m + 1);
      }
    } else if (mode === "bulan") {
      setViewY((y) => y + 1);
    } else {
      setYearBase((b) => b + 12);
    }
  };

  const handleTitleClick = () => {
    if (mode === "hari") {
      setMode("bulan");
    } else if (mode === "bulan") {
      setYearBase(Math.floor(viewY / 12) * 12);
      setMode("tahun");
    } else {
      setMode("hari");
    }
  };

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
                  <div className="dp-time-ctrls">
                    <TimeSpin
                      nilai={jam}
                      maks={23}
                      label="Jam"
                      inline={false}
                      onSet={(nh) => updateTime(nh, menit)}
                      onEnterClose={() => closePop(true)}
                    />
                    <span className="dp-time-sep">:</span>
                    <TimeSpin
                      nilai={menit}
                      maks={59}
                      label="Menit"
                      inline={false}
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
                            closePop(true);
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
                    <>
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
                      <div className="dp-days">
                        {dayCells.map((c) => {
                          const isToday =
                            c.y === now.y && c.m === now.m && c.d === now.d;
                          const isSelected =
                            parsed?.y === c.y &&
                            parsed?.m === c.m &&
                            parsed?.d === c.d;
                          const isFocused =
                            fokus.y === c.y &&
                            fokus.m === c.m &&
                            fokus.d === c.d;
                          return (
                            <button
                              key={`${c.y}-${c.m}-${c.d}`}
                              type="button"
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
                              onClick={() => pickDate(c.y, c.m, c.d)}
                            >
                              {c.d}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {mode === "bulan" && (
                    <div className="dp-grid3">
                      {BULAN_SINGKAT.map((nama, idx) => {
                        const isTodayM = viewY === now.y && idx === now.m;
                        const isSelM =
                          parsed?.y === viewY && parsed?.m === idx;
                        return (
                          <button
                            key={nama}
                            type="button"
                            className={cn(
                              "dp-cell",
                              isTodayM && "hari-ini",
                              isSelM && "pilih",
                              !isSelM && idx === viewM && "sorot",
                            )}
                            onClick={() => {
                              setViewM(idx);
                              setMode("hari");
                            }}
                          >
                            {nama}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {mode === "tahun" && (
                    <div className="dp-grid3">
                      {Array.from({ length: 12 }, (_, idx) => yearBase + idx).map(
                        (yy) => {
                          const isTodayY = yy === now.y;
                          const isSelY = parsed?.y === yy;
                          return (
                            <button
                              key={yy}
                              type="button"
                              className={cn(
                                "dp-cell",
                                isTodayY && "hari-ini",
                                isSelY && "pilih",
                                !isSelY && yy === viewY && "sorot",
                              )}
                              onClick={() => {
                                setViewY(yy);
                                setMode("bulan");
                              }}
                            >
                              {yy}
                            </button>
                          );
                        },
                      )}
                    </div>
                  )}

                  {type === "datetime-local" && (
                    <div className="dp-time-bar">
                      <span className="dp-time-lbl">
                        <Clock className="h-3.5 w-3.5" strokeWidth={2.6} />
                        Jam
                      </span>
                      <div className="dp-time-ctrls">
                        <TimeSpin
                          nilai={jam}
                          maks={23}
                          label="Jam"
                          inline={true}
                          onSet={(nh) => updateTime(nh, menit)}
                          onEnterClose={() => closePop(true)}
                        />
                        <span className="dp-time-sep">:</span>
                        <TimeSpin
                          nilai={menit}
                          maks={59}
                          label="Menit"
                          inline={true}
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
