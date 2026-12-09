import * as React from "react";
import { ChevronLeft, ChevronRight, LocateFixed } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  entryDotColor,
  entryPillColor,
  getDayVisual,
  HARI_LABEL,
  type MonthCell,
  type UnifiedEntry,
} from "./kalender-helpers";

export interface KalenderMonthGridProps {
  prevMonthLabel: string;
  monthLabel: string;
  nextMonthLabel: string;
  prevMonthCells: MonthCell[];
  monthCells: MonthCell[];
  nextMonthCells: MonthCell[];
  today: string;
  todayMs: number;
  tglPilih: string;
  entriesForDate: (ymd: string) => UnifiedEntry[];
  onShiftMonth: (delta: number) => void;
  onGoToday: () => void;
  onSelectDate: (ymd: string) => void;
}

export function KalenderMonthGrid({
  prevMonthLabel,
  monthLabel,
  nextMonthLabel,
  prevMonthCells,
  monthCells,
  nextMonthCells,
  today,
  todayMs,
  tglPilih,
  entriesForDate,
  onShiftMonth,
  onGoToday,
  onSelectDate,
}: KalenderMonthGridProps) {
  const [offsetPx, setOffsetPx] = React.useState(0);
  const [isSwiping, setIsSwiping] = React.useState(false);
  const [noTransition, setNoTransition] = React.useState(false);
  const [slidingDir, setSlidingDir] = React.useState<-1 | 1 | null>(null);

  const viewportRef = React.useRef<HTMLDivElement>(null);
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
    onShiftMonth(delta);
    scheduleRestoreTransition();
  }, [onShiftMonth, scheduleRestoreTransition]);

  const cancelMotion = React.useCallback(() => {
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
  const shiftMonthRef = React.useRef(onShiftMonth);
  shiftMonthRef.current = onShiftMonth;

  // Geser 2 jari trackpad kanan/kiri pada desktop (non-passive wheel agar bisa cegah back/forward browser)
  React.useEffect(() => {
    const el = viewportRef.current;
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

      const w = el.clientWidth || 320;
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

      const threshold = Math.max(64, Math.min(115, w * 0.22));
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
          shiftMonthRef.current(delta);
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
          alreadyAtEdge ? 20 : 270,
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
  }, []);

  const triggerSlide = React.useCallback(
    (delta: -1 | 1) => {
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
        onShiftMonth(prevDelta + delta);
        scheduleRestoreTransition();
        return;
      }

      const w = viewportRef.current?.clientWidth || 320;
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        onShiftMonth(delta);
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
      }, 270);
    },
    [onShiftMonth, finalizePendingSlide, scheduleRestoreTransition],
  );

  function onCalPointerDown(e: React.PointerEvent<HTMLDivElement>) {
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
  }

  function onCalPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = calSwipeRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.lastX = e.clientX;

    if (st.axis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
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
          // Abaikan jika browser menolak pointer capture
        }
      } else {
        st.axis = "y";
        st.active = false;
        return;
      }
    }

    if (st.axis === "x") {
      const w = viewportRef.current?.clientWidth || 320;
      const clamped = Math.max(-w, Math.min(w, dx));
      setOffsetPx(clamped);
    }
  }

  function finishCalSwipe(
    e: React.PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) {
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
        // Abaikan
      }

      const w = viewportRef.current?.clientWidth || 320;
      const clampedCur = Math.max(-w, Math.min(w, dx));
      const threshold = Math.max(48, w * 0.22);
      const shouldCommit =
        !cancelled &&
        (Math.abs(dx) >= threshold || (Math.abs(dx) >= 24 && vx >= 0.35));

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
          alreadyAtEdge ? 20 : 270,
        );
      } else {
        setOffsetPx(0);
      }

      window.setTimeout(() => {
        suppressCalClickRef.current = false;
      }, 90);
    }
  }

  function onCalClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (suppressCalClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  const displayLabel =
    slidingDir === -1
      ? prevMonthLabel
      : slidingDir === 1
        ? nextMonthLabel
        : monthLabel;

  function renderMonthPane(
    cells: MonthCell[],
    paneKey: string,
    interactive: boolean,
  ) {
    return (
      <div
        key={paneKey}
        aria-hidden={!interactive || undefined}
        className={cn(
          "w-1/3 shrink-0 px-2 py-1.5",
          !interactive && "pointer-events-none",
        )}
      >
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell) => {
            const items = entriesForDate(cell.ymd);
            const isToday = cell.ymd === today;
            const isSelected = cell.ymd === tglPilih;
            const { tone, pulse, diffDays } = getDayVisual(
              cell.ymd,
              items,
              todayMs,
            );

            const toneCellClass = !cell.inMonth
              ? "bg-[var(--paper-2)]/45 border-transparent opacity-45"
              : tone === "urgent"
                ? "border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] shadow-[2px_2px_0_var(--red)] sm:bg-[var(--tone-red-bg)]/55"
                : tone === "proker"
                  ? "border-[2.5px] border-[var(--tone-blue-fg)] bg-[var(--tone-blue-bg)] shadow-[2px_2px_0_var(--tone-blue-fg)] sm:border-2 sm:bg-[var(--tone-blue-bg)]/45 sm:shadow-none"
                  : tone === "jadwal"
                    ? "border-[2.5px] border-[var(--tone-amber-fg)] bg-[var(--tone-amber-bg)] shadow-[2px_2px_0_var(--tone-amber-fg)] sm:border-2 sm:bg-[var(--tone-amber-bg)]/45 sm:shadow-none"
                    : tone === "done"
                      ? "border-2 border-[var(--green)] bg-[var(--green-bg)] sm:bg-[var(--green-bg)]/40"
                      : "bg-[var(--surface)] border-[var(--line)] hover:border-[var(--bd)]";

            const badgeToneClass =
              tone === "urgent"
                ? "bg-[var(--red)] text-white"
                : tone === "proker"
                  ? "bg-[var(--tone-blue-fg)] text-white"
                  : tone === "jadwal"
                    ? "bg-[var(--tone-amber-fg)] text-white"
                    : "bg-[var(--green)] text-white";

            return (
              <button
                key={cell.ymd}
                type="button"
                tabIndex={interactive ? undefined : -1}
                onClick={interactive ? () => onSelectDate(cell.ymd) : undefined}
                className={cn(
                  "relative flex min-h-[58px] flex-col items-center justify-between rounded-[13px] border-2 px-1 py-1.5 text-center transition-all cursor-pointer sm:min-h-[86px] sm:items-stretch sm:justify-start sm:rounded-[14px] sm:p-1.5 sm:text-left",
                  toneCellClass,
                  isSelected &&
                    "z-10 -translate-y-[1px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)] sm:bg-[var(--yellow)]/25 sm:text-[var(--ink)]",
                )}
              >
                {/* Mobile badge jumlah (>= 2 acara) atau beacon denyut (urgent dekat) */}
                {cell.inMonth && items.length >= 2 && (
                  <span
                    className={cn(
                      "absolute -top-1.5 -right-1 z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full border-[1.5px] border-[var(--bd)] px-1 text-[9px] font-black leading-none shadow-[1px_1px_0_var(--sh)] sm:hidden",
                      badgeToneClass,
                    )}
                  >
                    {items.length}
                  </span>
                )}
                {cell.inMonth && items.length === 1 && pulse && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 flex h-2 w-2 sm:hidden"
                  >
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--red)] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--red)]" />
                  </span>
                )}

                <span
                  className={cn(
                    "inline-flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-black sm:h-6 sm:w-6 sm:text-xs",
                    isToday
                      ? "bg-[var(--red)] text-white ring-2 ring-[var(--bd)]"
                      : isSelected
                        ? "text-[var(--on-yellow)] sm:text-[var(--ink)]"
                        : tone === "urgent" && cell.inMonth
                          ? "text-[var(--tone-red-fg)]"
                          : "text-[var(--ink)]",
                  )}
                >
                  {cell.day}
                </span>

                {/* Mobile: bar tebal (1 acara) atau dot besar ber-outline (>= 2 acara) */}
                <div className="mt-1 flex min-h-[8px] items-center justify-center gap-1 sm:hidden">
                  {items.length === 1 ? (
                    <span
                      className={cn(
                        "h-[6px] w-6 rounded-full border border-[var(--bd)]/35",
                        entryDotColor(items[0], diffDays),
                      )}
                    />
                  ) : (
                    items.slice(0, 3).map((it) => (
                      <span
                        key={it.uid}
                        className={cn(
                          "h-2 w-2 rounded-full border border-[var(--bd)]/35",
                          entryDotColor(it, diffDays),
                        )}
                      />
                    ))
                  )}
                </div>

                {/* Desktop: pill judul acara */}
                <div className="mt-1 hidden w-full space-y-0.5 overflow-hidden sm:block">
                  {items.slice(0, 2).map((it) => (
                    <div
                      key={it.uid}
                      className={cn(
                        "truncate rounded-md border px-1 py-0.5 text-[10px] font-extrabold leading-tight",
                        entryPillColor(it.sumber, it.selesai),
                      )}
                    >
                      {it.judul}
                    </div>
                  ))}
                  {items.length > 2 && (
                    <div className="text-[10px] font-black text-[var(--gray)] pl-1">
                      +{items.length - 2} lagi
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b-2 border-[var(--line)] px-3.5 py-3.5 sm:px-6 sm:pb-4">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => triggerSlide(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <CardTitle className="min-w-[128px] sm:min-w-[172px] text-center capitalize text-[17px] sm:text-xl font-black tracking-tight whitespace-nowrap">
            {displayLabel}
          </CardTitle>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => triggerSlide(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <Button
          variant="yellow"
          size="sm"
          onClick={() => {
            cancelMotion();
            onGoToday();
          }}
          className="shrink-0 gap-1.5 px-2.5 sm:px-3"
          title="Kembali ke hari ini"
        >
          <LocateFixed className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
          <span>Hari Ini</span>
        </Button>
      </CardHeader>

      <CardContent className="p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-black uppercase tracking-wider text-[var(--gray)] pb-2">
          {HARI_LABEL.map((h) => (
            <div key={h}>{h}</div>
          ))}
        </div>

        <div
          ref={viewportRef}
          className="overflow-hidden -mx-2 -my-1.5 touch-pan-y overscroll-x-contain select-none cursor-grab active:cursor-grabbing"
          onPointerDown={onCalPointerDown}
          onPointerMove={onCalPointerMove}
          onPointerUp={(e) => finishCalSwipe(e, false)}
          onPointerCancel={(e) => finishCalSwipe(e, true)}
          onClickCapture={onCalClickCapture}
        >
          <div
            className={cn(
              "flex w-[300%] items-start will-change-transform",
              isSwiping || noTransition
                ? "transition-none"
                : "transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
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
            {renderMonthPane(prevMonthCells, prevMonthLabel, false)}
            {renderMonthPane(monthCells, monthLabel, true)}
            {renderMonthPane(nextMonthCells, nextMonthLabel, false)}
          </div>
        </div>

        {/* Legend arti outline & warna */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t-2 border-dashed border-[var(--line)] pt-2.5 text-[10px] font-extrabold text-[var(--gray)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] shadow-[1px_1px_0_var(--red)]" />
            Rapat / Deadline / Proker Dekat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--tone-blue-fg)] bg-[var(--tone-blue-bg)]" />
            Proker
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--tone-amber-fg)] bg-[var(--tone-amber-bg)]" />
            Jadwal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--green)] bg-[var(--green-bg)]" />
            Selesai / Agenda
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
