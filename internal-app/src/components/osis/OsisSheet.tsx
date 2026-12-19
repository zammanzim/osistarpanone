import * as React from "react";
import { createPortal } from "react-dom";
import { PenSquare, X, type LucideIcon } from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

export type OsisSheetTone = "yellow" | "red" | "green" | "blue" | "amber" | "ink";

const SHEET_ICO_TONE: Record<OsisSheetTone, string> = {
  yellow: "bg-[var(--yellow)] text-[var(--on-yellow)]",
  red: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  green: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  blue: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  amber: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  ink: "bg-[var(--inv-bg)] text-[var(--yellow)]",
};

export interface OsisSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconTone?: OsisSheetTone;
  badge?: string | null;
  badgeTone?: "auto" | "new" | "edit" | "info";
  size?: "compact" | "default" | "wide";
  footer?: React.ReactNode;
  hint?: string;
  /** Dipanggil saat tekan Ctrl+Enter / Cmd+Enter. Jika tidak diisi, otomatis klik tombol type="submit" di dalam sheet. */
  onSubmitShortcut?: () => void;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Form Bottom Sheet 1:1 (paritas .osis-sheet di osis2.css + osis-header.js):
 * - Slide-up 60fps dari bawah (0.34s masuk / 0.25s keluar)
 * - Handle pil atas bisa ditahan & ditarik atas-bawah (rubber-band + velocity close)
 * - Chrome sticky stripe + judul + badge Baru/Edit + footer sticky + Ctrl+Enter
 */
export function OsisSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  icon: Icon = PenSquare,
  iconTone = "yellow",
  badge,
  badgeTone = "auto",
  size = "default",
  footer,
  hint,
  onSubmitShortcut,
  className,
  bodyClassName,
  children,
}: OsisSheetProps) {
  const [rendered, setRendered] = React.useState(open);
  const [shown, setShown] = React.useState(false);

  const sheetRef = React.useRef<HTMLDivElement>(null);
  const bgRef = React.useRef<HTMLDivElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const downBackdropRef = React.useRef(false);
  const closingRef = React.useRef(false);
  const skipExitDelayRef = React.useRef(false);
  const closeRafRef = React.useRef(0);
  const closeTimerRef = React.useRef(0);

  const clearPendingDragClose = React.useCallback(() => {
    if (closeRafRef.current) {
      cancelAnimationFrame(closeRafRef.current);
      closeRafRef.current = 0;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = 0;
    }
    closingRef.current = false;
  }, []);

  React.useEffect(() => clearPendingDragClose, [clearPendingDragClose]);

  const triggerDragClose = React.useCallback(() => {
    const sheet = sheetRef.current;
    const box = boxRef.current;
    const bg = bgRef.current;
    if (!sheet || !box) {
      onOpenChange(false);
      return;
    }
    if (closingRef.current) return;
    closingRef.current = true;
    skipExitDelayRef.current = true;

    // 1. Cabut .open & .is-dragging dulu (pointer-events: none instan)
    sheet.classList.remove("open");
    sheet.classList.remove("is-dragging");
    // 2. Luncurkan animasi keluar murni di GPU dari posisi tarikan terakhir
    if (closeRafRef.current) cancelAnimationFrame(closeRafRef.current);
    closeRafRef.current = requestAnimationFrame(() => {
      closeRafRef.current = 0;
      box.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)";
      box.style.transform = "translate3d(0, calc(100% + 20px), 0)";
      if (bg) {
        bg.style.transition = "opacity 0.2s ease";
        bg.style.opacity = "0";
      }
    });
    // 3. Tunda onOpenChange(false) sampai animasi selesai supaya re-render parent gak nyendat frame keluar
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = 0;
      closingRef.current = false;
      box.style.transition = "";
      box.style.transform = "";
      if (bg) {
        bg.style.transition = "";
        bg.style.opacity = "";
      }
      setShown(false);
      onOpenChange(false);
    }, 230);
  }, [onOpenChange]);

  // 1. Mount saat dibuka, unmount setelah animasi keluar selesai
  React.useEffect(() => {
    if (open) {
      clearPendingDragClose();
      skipExitDelayRef.current = false;
      if (boxRef.current) {
        boxRef.current.style.transition = "";
        boxRef.current.style.transform = "";
      }
      if (bgRef.current) {
        bgRef.current.style.transition = "";
        bgRef.current.style.opacity = "";
      }
      setRendered(true);
      return;
    }
    setShown(false);
    if (skipExitDelayRef.current) {
      skipExitDelayRef.current = false;
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      setRendered(false);
      return;
    }
    const t = window.setTimeout(() => {
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      setRendered(false);
    }, 280);
    return () => window.clearTimeout(t);
  }, [open, clearPendingDragClose]);

  // 2. Jalankan animasi slide-up HANYA setelah DOM benar-benar ter-mount & frame awal ter-layout
  React.useEffect(() => {
    if (!rendered || !open) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      if (sheetRef.current) sheetRef.current.scrollTop = 0;
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      if (boxRef.current) void boxRef.current.getBoundingClientRect();
      raf2 = requestAnimationFrame(() => {
        setShown(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [rendered, open]);

  // Body scroll lock selama sheet terbuka
  React.useEffect(() => {
    if (!rendered) return;
    document.body.style.overflow = "hidden";
    return () => {
      // Hanya buka kunci kalau tidak ada sheet lain yang masih aktif
      if (!document.querySelector(".osis-sheet.open")) {
        document.body.style.overflow = "";
      }
    };
  }, [rendered]);

  // Tombol Back HP / browser nutup sheet kayak Esc
  useOverlayBackClose(open, () => onOpenChange(false));

  const triggerSubmit = React.useCallback(() => {
    if (onSubmitShortcut) {
      onSubmitShortcut();
      return;
    }
    const submitBtn = boxRef.current?.querySelector<HTMLButtonElement>(
      'button[type="submit"]:not(:disabled)',
    );
    if (submitBtn) {
      submitBtn.click();
      return;
    }
    const form = boxRef.current?.querySelector<HTMLFormElement>("form");
    if (form) form.requestSubmit();
  }, [onSubmitShortcut]);

  // Keyboard shortcuts: Escape tutup, Ctrl/Cmd + Enter simpan
  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        // Jangan tutup sheet kalau ada dropdown / Radix Dialog / ConfirmDialog di atasnya
        if (
          document.querySelector(
            '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport], [role="dialog"][data-state="open"]',
          )
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        onOpenChange(false);
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        if (document.querySelector('[role="dialog"][data-state="open"]')) return;
        e.preventDefault();
        e.stopPropagation();
        triggerSubmit();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onOpenChange, triggerSubmit]);

  // Enter di dalam <input> teks biasa (bubble phase -> hormati input yg punya onKeyDown sendiri / data-no-enter-submit)
  React.useEffect(() => {
    if (!open || !rendered) return;
    const box = boxRef.current;
    if (!box) return;
    const NON_SUBMIT_TYPES = new Set([
      "button",
      "submit",
      "reset",
      "checkbox",
      "radio",
      "file",
      "range",
      "color",
      "image",
      "search",
    ]);
    function onBoxKeyDown(e: KeyboardEvent) {
      if (
        e.key !== "Enter" ||
        e.defaultPrevented ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      if (
        document.querySelector(
          '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport], [role="dialog"][data-state="open"]',
        )
      ) {
        return;
      }
      const tgt = e.target;
      if (!(tgt instanceof HTMLInputElement)) return;
      if (NON_SUBMIT_TYPES.has((tgt.type || "text").toLowerCase())) return;
      if (
        tgt.hasAttribute("data-no-enter-submit") ||
        tgt.closest("[data-no-enter-submit]")
      ) {
        return;
      }
      e.preventDefault();
      triggerSubmit();
    }
    box.addEventListener("keydown", onBoxKeyDown);
    return () => box.removeEventListener("keydown", onBoxKeyDown);
  }, [open, rendered, triggerSubmit]);

  // Drag pil 60fps (paritas persis OsisSheet di osis-header.js)
  const handleDragPointerDown = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button > 0) return;
      const sheet = sheetRef.current;
      const box = boxRef.current;
      const bg = bgRef.current;
      const dragEl = e.currentTarget;
      if (!sheet || !box) return;

      e.preventDefault();
      try {
        dragEl.setPointerCapture(e.pointerId);
      } catch {
        // Abaikan jika browser menolak capture
      }

      const pid = e.pointerId;
      const startY = e.clientY;
      let lastY = e.clientY;
      let lastT = performance.now();
      let vy = 0;
      let offset = 0;
      const boxH = box.offsetHeight || 480;
      let raf = 0;

      sheet.classList.add("is-dragging");

      const paint = () => {
        raf = 0;
        box.style.transform = `translate3d(0,${offset.toFixed(1)}px,0)`;
        if (bg) {
          const val =
            offset > 0 ? Math.max(0.08, 1 - offset / (boxH * 1.12)) : 1;
          bg.style.opacity = val.toFixed(3);
        }
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        const now = performance.now();
        const dt = Math.max(4, now - lastT);
        const dy = ev.clientY - startY;
        const instV = (ev.clientY - lastY) / dt;
        vy = vy * 0.6 + instV * 0.4;
        lastY = ev.clientY;
        lastT = now;

        // Tarik ke atas = rubber-band lembut; tarik ke bawah = 1:1 presisi
        offset = dy < 0 ? -Math.min(36, Math.pow(-dy, 0.74)) : dy;
        if (!raf) raf = requestAnimationFrame(paint);
      };

      const finish = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        if (raf) cancelAnimationFrame(raf);
        try {
          dragEl.releasePointerCapture(pid);
        } catch {
          // Abaikan
        }

        const shouldClose =
          ev.type !== "pointercancel" &&
          (offset > Math.min(130, boxH * 0.25) || (vy > 0.5 && offset > 28));

        box.style.transform = `translate3d(0,${offset.toFixed(1)}px,0)`;
        if (bg) {
          const val =
            offset > 0 ? Math.max(0.08, 1 - offset / (boxH * 1.12)) : 1;
          bg.style.opacity = val.toFixed(3);
        }
        if (shouldClose) {
          triggerDragClose();
          return;
        }
        sheet.classList.remove("is-dragging");
        void box.offsetWidth;

        box.style.transform = "";
        if (bg) bg.style.opacity = "";
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    },
    [triggerDragClose],
  );

  // Overscroll-to-close pada body form (scroll mentok paling atas -> terus scroll ke atas / tarik turun = otomatis nutup)
  React.useEffect(() => {
    if (!rendered || !open) return;
    const body = bodyRef.current;
    const sheet = sheetRef.current;
    const box = boxRef.current;
    const bg = bgRef.current;
    if (!body || !sheet || !box) return;

    const hasNestedScrollUp = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      if (target.closest("[data-osis-dd-portal], [data-radix-select-viewport]")) {
        return true;
      }
      let cur: Element | null = target;
      while (cur && cur !== body) {
        if (cur.scrollTop > 0.5 && cur.scrollHeight > cur.clientHeight + 1) {
          const oy =
            cur.tagName === "TEXTAREA"
              ? "auto"
              : window.getComputedStyle(cur).overflowY;
          if (oy === "auto" || oy === "scroll") return true;
        }
        cur = cur.parentElement;
      }
      return false;
    };

    const applyVisualPull = (px: number) => {
      const boxH = box.offsetHeight || 480;
      box.style.transform = `translate3d(0,${px.toFixed(1)}px,0)`;
      if (bg) {
        const val = px > 0 ? Math.max(0.08, 1 - px / (boxH * 1.12)) : 1;
        bg.style.opacity = val.toFixed(3);
      }
    };

    const resetVisualPull = (closeAfter: boolean) => {
      if (closeAfter) {
        triggerDragClose();
        return;
      }
      sheet.classList.remove("is-dragging");
      void box.offsetWidth;
      box.style.transform = "";
      if (bg) bg.style.opacity = "";
    };

    // --- A. Desktop Mouse Wheel / Trackpad Overscroll di Puncak ---
    // Lacak apakah sesi scroll (termasuk sisa momentum/inertia) dimulai saat isi form belum di puncak.
    // Selama masih satu aliran scroll yang sama (jeda antar event wheel <= 280ms), mentok atas TIDAK boleh nutup form.
    let gestureStartedBelowTop = false;
    let lastWheelAt = 0;
    let wheelAccum = 0;
    let wheelSnapTimer = 0;
    let wheelClosing = false;

    const onBodyScroll = () => {
      if (body.scrollTop > 1) {
        gestureStartedBelowTop = true;
        lastWheelAt = performance.now();
        if (wheelAccum > 0) {
          wheelAccum = 0;
          if (wheelSnapTimer) {
            window.clearTimeout(wheelSnapTimer);
            wheelSnapTimer = 0;
          }
          resetVisualPull(false);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (wheelClosing || e.ctrlKey || e.metaKey) return;
      if (sheet.classList.contains("is-dragging") && wheelAccum === 0) return;

      let dy = e.deltaY;
      if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
      if (e.deltaMode === 1) dy *= 36;
      else if (e.deltaMode === 2) dy *= window.innerHeight;

      const now = performance.now();
      const gap = now - lastWheelAt;
      lastWheelAt = now;

      // Jeda > 280ms = gestur scroll baru (momentum flick sebelumnya sudah benar-benar berhenti)
      if (gap > 280 && body.scrollTop <= 0.5) {
        gestureStartedBelowTop = false;
      }

      // Scroll ke bawah -> kunci sesi ini biar pantulan balik ke atas gak nutup form, batalkan tarikan kalau ada
      if (dy > 0) {
        gestureStartedBelowTop = true;
        if (wheelAccum > 0) {
          wheelAccum = 0;
          if (wheelSnapTimer) {
            window.clearTimeout(wheelSnapTimer);
            wheelSnapTimer = 0;
          }
          resetVisualPull(false);
        }
        return;
      }

      // Masih bisa scroll ke atas di dalam body / elemen nested -> tandai berasal dari bawah
      if (body.scrollTop > 0.5 || hasNestedScrollUp(e.target)) {
        gestureStartedBelowTop = true;
        return;
      }

      // Abaikan seluruh sisa momentum/inertia dari scroll cepat bawah -> atas
      if (gestureStartedBelowTop) return;

      e.preventDefault();
      if (wheelSnapTimer) {
        window.clearTimeout(wheelSnapTimer);
        wheelSnapTimer = 0;
      }

      wheelAccum += Math.min(70, Math.abs(dy));
      const pullPx = Math.min(160, wheelAccum * 0.42);
      sheet.classList.add("is-dragging");
      applyVisualPull(pullPx);

      // Tarikan sengaja melewati ambang ~128px di puncak -> otomatis tutup!
      if (pullPx >= 128) {
        wheelClosing = true;
        wheelAccum = 0;
        resetVisualPull(true);
        return;
      }

      wheelSnapTimer = window.setTimeout(() => {
        wheelSnapTimer = 0;
        wheelAccum = 0;
        resetVisualPull(false);
      }, 220);
    };

    // --- B. Touch / Mobile Swipe-Down saat scrollTop === 0 ---
    let touchActive = false;
    let touchPulling = false;
    let tStartX = 0;
    let tStartY = 0;
    let tLastY = 0;
    let tLastT = 0;
    let tVy = 0;
    let tOffset = 0;
    let tRaf = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (body.scrollTop > 0.5 || hasNestedScrollUp(e.target)) {
        touchActive = false;
        return;
      }
      const t = e.touches[0];
      touchActive = true;
      touchPulling = false;
      tStartX = t.clientX;
      tStartY = t.clientY;
      tLastY = t.clientY;
      tLastT = performance.now();
      tVy = 0;
      tOffset = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchActive || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - tStartX;
      const dy = t.clientY - tStartY;

      if (!touchPulling) {
        if (dy < 0 || body.scrollTop > 0.5) {
          touchActive = false;
          return;
        }
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
          touchActive = false;
          return;
        }
        if (dy < 12) return;
        touchPulling = true;
        tStartY = t.clientY;
        tLastY = t.clientY;
        tLastT = performance.now();
        sheet.classList.add("is-dragging");
      }

      e.preventDefault();
      const now = performance.now();
      const dt = Math.max(4, now - tLastT);
      const instV = (t.clientY - tLastY) / dt;
      tVy = tVy * 0.6 + instV * 0.4;
      tLastY = t.clientY;
      tLastT = now;

      tOffset = Math.max(0, t.clientY - tStartY);
      if (!tRaf) {
        tRaf = requestAnimationFrame(() => {
          tRaf = 0;
          applyVisualPull(tOffset);
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!touchActive) return;
      touchActive = false;
      if (!touchPulling) return;
      touchPulling = false;
      if (tRaf) {
        cancelAnimationFrame(tRaf);
        tRaf = 0;
      }
      const boxH = box.offsetHeight || 480;
      const shouldClose =
        e.type !== "touchcancel" &&
        (tOffset > Math.min(130, boxH * 0.24) || (tVy > 0.55 && tOffset > 32));
      applyVisualPull(tOffset);
      resetVisualPull(shouldClose);
    };

    body.addEventListener("scroll", onBodyScroll, { passive: true });
    body.addEventListener("wheel", onWheel, { passive: false });
    body.addEventListener("touchstart", onTouchStart, { passive: true });
    body.addEventListener("touchmove", onTouchMove, { passive: false });
    body.addEventListener("touchend", onTouchEnd, { passive: true });
    body.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      if (wheelSnapTimer) window.clearTimeout(wheelSnapTimer);
      if (tRaf) cancelAnimationFrame(tRaf);
      body.removeEventListener("scroll", onBodyScroll);
      body.removeEventListener("wheel", onWheel);
      body.removeEventListener("touchstart", onTouchStart);
      body.removeEventListener("touchmove", onTouchMove);
      body.removeEventListener("touchend", onTouchEnd);
      body.removeEventListener("touchcancel", onTouchEnd);
      sheet.classList.remove("is-dragging");
      if (!closingRef.current) {
        box.style.transform = "";
        if (bg) bg.style.opacity = "";
      }
    };
  }, [rendered, open, triggerDragClose]);

  if (!rendered) return null;

  // Auto badge BARU / EDIT mengikuti judul (persis bindAutoBadges di osis-header.js)
  const isEditAuto = /^(edit|ubah|atur|pengaturan)\b/i.test(title.trim());
  const resolvedBadge =
    badge === null
      ? null
      : badge !== undefined
        ? badge
        : isEditAuto
          ? "Edit"
          : "Baru";
  const resolvedTone =
    badgeTone === "auto"
      ? isEditAuto
        ? "edit"
        : "new"
      : badgeTone;

  const badgeClasses =
    resolvedTone === "edit"
      ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
      : resolvedTone === "info"
        ? "bg-[var(--surface)] text-[var(--ink)]"
        : "bg-[var(--red)] text-white";

  const sizeClass =
    size === "wide" ? "is-wide" : size === "compact" ? "is-compact" : "";

  return createPortal(
    <div
      ref={sheetRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={cn("osis-sheet", shown && "open", className)}
      onPointerDown={(e) => {
        downBackdropRef.current =
          e.target === sheetRef.current || e.target === bgRef.current;
      }}
      onClick={(e) => {
        if (
          downBackdropRef.current &&
          (e.target === sheetRef.current || e.target === bgRef.current)
        ) {
          onOpenChange(false);
        }
        downBackdropRef.current = false;
      }}
    >
      <div ref={bgRef} className="osis-sheet-bg" aria-hidden="true" />

      <div ref={boxRef} className={cn("osis-sheet-box", sizeClass)}>
        {/* Sticky Top Chrome: Stripe + Drag Pill + Header */}
        <div className="osis-sheet-top">
          <div
            className="osis-sheet-drag"
            title="Tahan & geser ke bawah untuk menutup"
            onPointerDown={handleDragPointerDown}
          >
            <div className="osis-sheet-stripe" aria-hidden="true" />
            <span className="osis-sheet-pill" aria-hidden="true" />
          </div>

          <div className="osis-sheet-head">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span
                className={cn(
                  "grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-[12px] border-[2.5px] border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)]",
                  SHEET_ICO_TONE[iconTone],
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2.4} />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[1.02rem] font-black tracking-[-0.02em] text-[var(--ink)] leading-tight break-words">
                    {title}
                  </h3>
                  {resolvedBadge && (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border-[1.5px] border-[var(--bd)] px-2 py-0.5 text-[0.6rem] font-black uppercase tracking-[0.06em] leading-[1.3] shrink-0",
                        badgeClasses,
                      )}
                    >
                      {resolvedBadge}
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="mt-0.5 text-[0.74rem] font-semibold text-[var(--gray)] leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              title="Tutup"
              aria-label="Tutup formulir"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--red)] hover:text-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2.6} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div ref={bodyRef} className={cn("osis-sheet-body", bodyClassName)}>
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="osis-sheet-foot">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[0.71rem] font-bold text-[var(--gray)]">
              {hint ? (
                hint
              ) : (
                <>
                  <kbd className="rounded-[6px] border-[1.5px] border-[var(--bd)] bg-[var(--surface)] px-1.5 py-0.5 text-[0.64rem] font-black text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)]">
                    Ctrl
                  </kbd>
                  +
                  <kbd className="rounded-[6px] border-[1.5px] border-[var(--bd)] bg-[var(--surface)] px-1.5 py-0.5 text-[0.64rem] font-black text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)]">
                    Enter
                  </kbd>
                  <span>simpan · tarik pil atas untuk tutup</span>
                </>
              )}
            </span>
            <div className="flex w-full sm:w-auto items-center justify-end gap-2 sm:ml-auto flex-wrap">
              {footer}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
