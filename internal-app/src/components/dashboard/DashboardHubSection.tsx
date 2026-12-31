import * as React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Pencil,
  Pin,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { MAX_PINS } from "@/lib/menu";
import type { ResolvedSidebarItem } from "@/lib/sidebar-config";
import { preloadRoute } from "@/lib/route-preload";
import { cn } from "@/lib/utils";
import type { OsisUser } from "@/types/auth";
import { Button } from "@/components/ui/button";
import {
  getGreetingFlagCode,
  iconToneForModule,
  type FlagCode,
  type ForeignGreeting,
} from "./dashboard-helpers";
import type { KalenderBannerItem } from "./dashboard-stats";

function GreetingFlagSvg({ code }: { code: FlagCode }) {
  switch (code) {
    case "id":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="8" fill="#e11d2e" />
          <rect y="8" width="24" height="8" fill="#ffffff" />
        </svg>
      );
    case "jp":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="4.6" fill="#bc002d" />
        </svg>
      );
    case "fr":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="8" height="16" fill="#0055a4" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ef4135" />
        </svg>
      );
    case "it":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ce2b37" />
        </svg>
      );
    case "de":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" fill="#111111" />
          <rect y="5.33" width="24" height="5.34" fill="#dd0000" />
          <rect y="10.66" width="24" height="5.34" fill="#ffce00" />
        </svg>
      );
    case "nl":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="5.34" fill="#ae1c28" />
          <rect y="5.33" width="24" height="5.34" fill="#ffffff" />
          <rect y="10.66" width="24" height="5.34" fill="#21468b" />
        </svg>
      );
    case "es":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="4" fill="#aa151b" />
          <rect y="4" width="24" height="8" fill="#f1bf00" />
          <rect y="12" width="24" height="4" fill="#aa151b" />
          <rect x="5.5" y="6" width="3" height="4" rx="0.8" fill="#aa151b" />
        </svg>
      );
    case "pt":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="9.5" height="16" fill="#006600" />
          <rect x="9.5" width="14.5" height="16" fill="#ff0000" />
          <circle cx="9.5" cy="8" r="3" fill="#ffdd00" />
          <rect x="8.2" y="6.8" width="2.6" height="2.4" rx="0.6" fill="#ffffff" />
        </svg>
      );
    case "gb":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#ffffff" strokeWidth="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#c8102e" strokeWidth="1.5" />
          <path d="M12 0V16M0 8H24" stroke="#ffffff" strokeWidth="4.4" />
          <path d="M12 0V16M0 8H24" stroke="#c8102e" strokeWidth="2.4" />
        </svg>
      );
    case "us":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <rect y="0" width="24" height="2.3" fill="#b22234" />
          <rect y="4.6" width="24" height="2.3" fill="#b22234" />
          <rect y="9.2" width="24" height="2.3" fill="#b22234" />
          <rect y="13.7" width="24" height="2.3" fill="#b22234" />
          <rect width="10.5" height="9.2" fill="#3c3b6e" />
          <circle cx="2.6" cy="2.4" r="0.7" fill="#ffffff" />
          <circle cx="5.3" cy="2.4" r="0.7" fill="#ffffff" />
          <circle cx="8" cy="2.4" r="0.7" fill="#ffffff" />
          <circle cx="3.9" cy="4.6" r="0.7" fill="#ffffff" />
          <circle cx="6.6" cy="4.6" r="0.7" fill="#ffffff" />
          <circle cx="2.6" cy="6.8" r="0.7" fill="#ffffff" />
          <circle cx="5.3" cy="6.8" r="0.7" fill="#ffffff" />
          <circle cx="8" cy="6.8" r="0.7" fill="#ffffff" />
        </svg>
      );
    case "cn":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#de2910" />
          <polygon
            points="5,2.4 5.7,4.5 7.9,4.5 6.1,5.8 6.8,7.9 5,6.6 3.2,7.9 3.9,5.8 2.1,4.5 4.3,4.5"
            fill="#ffde00"
          />
          <circle cx="9.8" cy="2.8" r="0.8" fill="#ffde00" />
          <circle cx="11.2" cy="4.6" r="0.8" fill="#ffde00" />
          <circle cx="11.2" cy="6.9" r="0.8" fill="#ffde00" />
          <circle cx="9.8" cy="8.7" r="0.8" fill="#ffde00" />
        </svg>
      );
    case "kr":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="4" fill="#0047a0" />
          <path d="M8 8a4 4 0 0 1 8 0z" fill="#cd2e3a" />
          <circle cx="10" cy="8" r="2" fill="#cd2e3a" />
          <circle cx="14" cy="8" r="2" fill="#0047a0" />
          <path d="M4 3.5l2.5-1.5M4.8 4.8l2.5-1.5M17.5 2l2.5 1.5M16.7 3.3l2.5 1.5M4 12.5l2.5 1.5M4.8 11.2l2.5 1.5M17.5 14l2.5-1.5M16.7 12.7l2.5-1.5" stroke="#111111" strokeWidth="1" strokeLinecap="round" />
        </svg>
      );
    case "sa":
      return (
        <svg viewBox="0 0 24 16" className="h-full w-full block" aria-hidden="true">
          <rect width="24" height="16" fill="#006c35" />
          <path d="M5.5 6.4h13M6.5 8.2h11" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M6.5 11.2h11.5M16.5 10.2v2" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );
  }
}

export interface DashboardHubSectionProps {
  user: OsisUser | null;
  angkatanNama?: string | null;
  jakartaTime: string;
  jakartaDateShort: string;
  sapaan: ForeignGreeting;
  namaDepan: string;
  onCycleGreeting: () => void;
  firstToday: KalenderBannerItem | undefined;
  hariIniTotal: number;
  besokFirst: KalenderBannerItem | undefined;
  santaiQuote: string;
  canEditQuotes: boolean;
  onOpenQuotesSheet: () => void;
  favoriteModules: ResolvedSidebarItem[];
  isSuper: boolean;
  sekbidId: number | null | undefined;
  bisa: (halaman: string) => boolean;
  onOpenFavSheet: () => void;
}

export function DashboardHubSection({
  user,
  angkatanNama,
  jakartaTime,
  jakartaDateShort,
  sapaan,
  namaDepan,
  onCycleGreeting,
  firstToday,
  hariIniTotal,
  besokFirst,
  santaiQuote,
  canEditQuotes,
  onOpenQuotesSheet,
  favoriteModules,
  isSuper,
  sekbidId,
  bisa,
  onOpenFavSheet,
}: DashboardHubSectionProps) {
  const [swapPhase, setSwapPhase] = React.useState<"idle" | "out" | "in">(
    "idle",
  );
  const [swapTick, setSwapTick] = React.useState(0);
  const swapTimerRef = React.useRef<number | null>(null);
  const swapPhaseRef = React.useRef<"idle" | "out" | "in">("idle");
  const nameRef = React.useRef<HTMLSpanElement>(null);
  const nameFlipRef = React.useRef<{ left: number; top: number } | null>(null);
  const nameFlipAnimRef = React.useRef<Animation | null>(null);
  const quoteRef = React.useRef<HTMLParagraphElement>(null);
  const quoteFlipTopRef = React.useRef<number | null>(null);
  const quoteFlipAnimRef = React.useRef<Animation | null>(null);
  const timeRef = React.useRef<HTMLDivElement>(null);
  const timeFlipTopRef = React.useRef<number | null>(null);
  const timeFlipAnimRef = React.useRef<Animation | null>(null);
  swapPhaseRef.current = swapPhase;

  const clearSwapTimer = React.useCallback(() => {
    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      clearSwapTimer();
      nameFlipAnimRef.current?.cancel();
      quoteFlipAnimRef.current?.cancel();
      timeFlipAnimRef.current?.cancel();
    };
  }, [clearSwapTimer]);

  const captureFlipRects = React.useCallback(() => {
    if (nameRef.current) {
      const r = nameRef.current.getBoundingClientRect();
      nameFlipRef.current = { left: r.left, top: r.top };
    } else {
      nameFlipRef.current = null;
    }
    if (quoteRef.current) {
      quoteFlipTopRef.current = quoteRef.current.getBoundingClientRect().top;
    } else {
      quoteFlipTopRef.current = null;
    }
    if (timeRef.current) {
      timeFlipTopRef.current = timeRef.current.getBoundingClientRect().top;
    } else {
      timeFlipTopRef.current = null;
    }
  }, []);

  // FLIP 2D untuk ", Nizam." dan baris quote agar meluncur mulus saat ganti lebar maupun turun baris.
  React.useLayoutEffect(() => {
    const prevName = nameFlipRef.current;
    nameFlipRef.current = null;
    const nameEl = nameRef.current;
    if (prevName && nameEl && typeof nameEl.animate === "function") {
      nameFlipAnimRef.current?.cancel();
      const next = nameEl.getBoundingClientRect();
      const dx = prevName.left - next.left;
      const dy = prevName.top - next.top;
      if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) {
        nameFlipAnimRef.current = nameEl.animate(
          [
            {
              transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`,
            },
            { transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: Math.abs(dy) > 8 ? 380 : 340,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
        );
      }
    }

    const prevQuoteTop = quoteFlipTopRef.current;
    quoteFlipTopRef.current = null;
    const quoteEl = quoteRef.current;
    if (prevQuoteTop !== null && quoteEl && typeof quoteEl.animate === "function") {
      quoteFlipAnimRef.current?.cancel();
      const nextTop = quoteEl.getBoundingClientRect().top;
      const dy = prevQuoteTop - nextTop;
      if (Math.abs(dy) >= 0.5) {
        quoteFlipAnimRef.current = quoteEl.animate(
          [
            { transform: `translate3d(0, ${dy.toFixed(2)}px, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: 380,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
        );
      }
    }

    const prevTimeTop = timeFlipTopRef.current;
    timeFlipTopRef.current = null;
    const timeEl = timeRef.current;
    if (prevTimeTop !== null && timeEl && typeof timeEl.animate === "function") {
      timeFlipAnimRef.current?.cancel();
      const nextTop = timeEl.getBoundingClientRect().top;
      const dy = prevTimeTop - nextTop;
      if (Math.abs(dy) >= 0.5) {
        timeFlipAnimRef.current = timeEl.animate(
          [
            { transform: `translate3d(0, ${dy.toFixed(2)}px, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: 380,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
        );
      }
    }
  }, [sapaan.text, swapTick]);

  const quoteWords = React.useMemo(() => {
    const parts = santaiQuote.split(/(\s+)/);
    const totalChars = Array.from(santaiQuote).length || 1;
    const stepMs = Math.min(26, Math.max(8, 560 / totalChars));
    let charIdx = 0;
    return parts.map((part, pIdx) => {
      const isSpace = /^\s+$/.test(part);
      const chars = Array.from(part).map((ch, cIdx) => {
        const delayMs = Math.round(charIdx * stepMs);
        charIdx += 1;
        return { ch, delayMs, key: `${pIdx}-${cIdx}` };
      });
      return { part, isSpace, chars, key: `p-${pIdx}` };
    });
  }, [santaiQuote]);

  const handleCycle = React.useCallback(() => {
    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      onCycleGreeting();
      return;
    }

    clearSwapTimer();

    const finishSwap = () => {
      captureFlipRects();
      onCycleGreeting();
      setSwapTick((t) => t + 1);
      setSwapPhase("in");
      swapTimerRef.current = window.setTimeout(() => {
        swapTimerRef.current = null;
        setSwapPhase("idle");
      }, 900);
    };

    // Kalau user klik lagi saat masih menghilang, langsung swap biar responsif.
    if (swapPhaseRef.current === "out") {
      finishSwap();
      return;
    }

    setSwapPhase("out");
    swapTimerRef.current = window.setTimeout(finishSwap, 130);
  }, [captureFlipRects, clearSwapTimer, onCycleGreeting]);

  return (
    <section className="w-full min-w-0 space-y-6 sm:space-y-8">
      {/* Hero Giant Crest: Anchor dari atas lebih lega supaya logo & elemen lain diam saat teks berubah panjang */}
      <div className="relative mx-auto flex min-h-[420px] sm:min-h-[clamp(480px,58svh,560px)] w-full max-w-[820px] min-w-0 flex-col items-center justify-start overflow-x-clip pt-14 pb-8 sm:pt-20 sm:pb-10 lg:pt-24 text-center">
        {/* Layer belakang: Aura + Giant Crest Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className="absolute h-[260px] w-[260px] sm:h-[360px] sm:w-[360px] rounded-full blur-3xl opacity-55"
            style={{
              background:
                "radial-gradient(circle, var(--glow-1) 0%, var(--glow-2) 52%, transparent 74%)",
            }}
          />
          <img
            src="/logo.png"
            alt=""
            draggable={false}
            decoding="async"
            className="h-[290px] w-[290px] sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px] object-contain opacity-[0.11] dark:opacity-[0.15]"
          />
        </div>

        {/* Layer depan: Focal Emblem + Pills + Greeting + Quotes */}
        <div className="relative z-10 flex w-full max-w-[740px] min-w-0 flex-col items-center">
          <div className="relative mb-5 sm:mb-6 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-20 w-20 sm:h-24 sm:w-24 rounded-full blur-xl opacity-75"
              style={{
                background:
                  "radial-gradient(circle, var(--glow-1) 0%, transparent 72%)",
              }}
            />
            <img
              src="/logo.png"
              alt="Logo OSIS SMK Taruna Harapan 1 Cipatat"
              draggable={false}
              className="relative h-[78px] w-[78px] sm:h-[96px] sm:w-[96px] object-contain drop-shadow-[3px_3px_0_var(--sh)] transition-transform duration-200 hover:scale-105 hover:-rotate-2"
            />
          </div>

          <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 text-[11px] sm:text-[11.5px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
            <span
              aria-hidden="true"
              className="h-[2px] w-4 sm:w-5 shrink-0 bg-current opacity-75"
            />
            <Link
              to="/profil"
              onMouseEnter={() => preloadRoute("/profil")}
              className="truncate max-w-[200px] sm:max-w-[260px] hover:underline decoration-2 underline-offset-4"
            >
              {user?.jabatan || "Pengurus OSIS"}
            </Link>
            {angkatanNama && (
              <>
                <span aria-hidden="true" className="text-[var(--gray)]">
                  ·
                </span>
                <span className="text-[var(--ink)]/80">{angkatanNama}</span>
              </>
            )}
            <span
              aria-hidden="true"
              className="h-[2px] w-4 sm:w-5 shrink-0 bg-current opacity-75"
            />
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={handleCycle}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleCycle();
              }
            }}
            title={`Bahasa ${sapaan.lang} · klik untuk ganti sapaan & quotes`}
            aria-label={`${sapaan.text}, ${namaDepan}. Klik untuk ganti sapaan dan quotes`}
            className="group mt-5 sm:mt-7 flex w-fit max-w-full min-w-0 cursor-pointer select-none flex-col items-center rounded-[18px] px-2 py-1 outline-none transition-transform duration-150 active:scale-[0.988] focus-visible:ring-2 focus-visible:ring-[var(--red)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--paper)]"
          >
            <h1 className="w-full text-[clamp(2.25rem,8.8vw,3.5rem)] font-black leading-[1.06] tracking-[-0.03em] text-[var(--ink)] break-words [overflow-wrap:anywhere]">
              <span
                key={swapPhase === "in" ? `g-${swapTick}` : "g-live"}
                className={cn(
                  "relative inline-block",
                  swapPhase === "out" && "dash-greet-out",
                  swapPhase === "in" && "dash-greet-in",
                )}
              >
                <bdi>{sapaan.text}</bdi>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2.5 -right-1 sm:-top-3.5 sm:-right-1.5 inline-flex h-[14px] w-[21px] sm:h-[17px] sm:w-[25px] overflow-hidden rounded-[4px] border-[1.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[1.5px_1.5px_0_var(--sh)] -rotate-3 transition-transform duration-150 group-hover:rotate-3 group-hover:scale-110"
                >
                  <GreetingFlagSvg code={getGreetingFlagCode(sapaan.lang)} />
                </span>
              </span>
              <span
                ref={nameRef}
                className="inline-block whitespace-nowrap"
              >
                , <span className="text-[var(--red)]">{namaDepan}</span>.
              </span>
            </h1>

            <p
              ref={quoteRef}
              className="mt-2.5 sm:mt-3 w-full max-w-[52ch] text-center text-[13.5px] sm:text-[15px] font-semibold leading-relaxed text-[var(--gray)]"
            >
              <span
                key={
                  !firstToday && !besokFirst && swapPhase === "in"
                    ? `q-${swapTick}`
                    : "q-live"
                }
                aria-label={!firstToday && !besokFirst ? santaiQuote : undefined}
                className={cn(
                  "inline align-middle",
                  !firstToday &&
                    !besokFirst &&
                    swapPhase === "out" &&
                    "dash-quote-out",
                )}
              >
                {firstToday ? (
                  <>
                    Hari ini ada{" "}
                    <a
                      href="#fokus-hari-ini"
                      onClick={(e) => e.stopPropagation()}
                      className="font-extrabold text-[var(--ink)] underline decoration-[var(--red)] decoration-2 underline-offset-4 hover:text-[var(--red)]"
                    >
                      {hariIniTotal} agenda
                    </a>{" "}
                    — mulai dari{" "}
                    <span className="font-extrabold text-[var(--ink)]">
                      {firstToday.judul}
                    </span>
                    .
                  </>
                ) : besokFirst ? (
                  <>
                    Besok ada{" "}
                    <a
                      href="#fokus-hari-ini"
                      onClick={(e) => e.stopPropagation()}
                      className="font-extrabold text-[var(--ink)] underline decoration-[var(--red)] decoration-2 underline-offset-4 hover:text-[var(--red)]"
                    >
                      {besokFirst.judul}
                    </a>{" "}
                    — siap-siap dari sekarang ya.
                  </>
                ) : swapPhase === "in" ? (
                  <span aria-hidden="true">
                    {quoteWords.map((w) =>
                      w.isSpace ? (
                        <React.Fragment key={w.key}>{w.part}</React.Fragment>
                      ) : (
                        <span key={w.key} className="inline-block whitespace-nowrap">
                          {w.chars.map((c) => (
                            <span
                              key={c.key}
                              className="dash-quote-char"
                              style={{ animationDelay: `${c.delayMs}ms` }}
                            >
                              {c.ch}
                            </span>
                          ))}
                        </span>
                      ),
                    )}
                  </span>
                ) : (
                  santaiQuote
                )}
              </span>
              {canEditQuotes && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenQuotesSheet();
                  }}
                  title="Edit quotes santai (Global)"
                  aria-label="Edit quotes santai"
                  className="ml-1.5 inline-flex h-6 w-6 align-middle items-center justify-center rounded-[8px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                >
                  <Pencil className="h-3 w-3" strokeWidth={2.5} />
                </button>
              )}
            </p>
          </div>

          <div
            ref={timeRef}
            className="mt-3 text-[11.5px] font-bold tracking-[0.02em] text-[var(--gray)]"
          >
            <span className="tabular font-extrabold text-[var(--ink)]">
              {jakartaTime} WIB
            </span>
            <span className="mx-1.5 opacity-60">·</span>
            <span>{jakartaDateShort}</span>
          </div>
        </div>
      </div>

      {/* Kartu Menu Favorit (lebih gede & sinkron dengan pin Sidebar) */}
      <div className="mx-auto w-full max-w-[1060px] min-w-0 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
              <Pin className="h-3.5 w-3.5" strokeWidth={2.6} />
            </span>
            <span className="truncate text-xs sm:text-[13px] font-black uppercase tracking-[0.08em] text-[var(--ink)]">
              Menu Favorit
            </span>
            <span className="tabular rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-black text-[var(--gray)]">
              {favoriteModules.length}/{MAX_PINS}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenFavSheet}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] nb-interactive-sm cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--red)]" />
            <span>Atur Favorit</span>
          </button>
        </div>

        {favoriteModules.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 osis-glass-card px-6 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)] shadow-[2.5px_2.5px_0_var(--sh)]">
              <Pin className="h-5 w-5" />
            </span>
            <div>
              <div className="text-base font-black">
                Belum ada menu favorit dipilih
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                Pilih sampai {MAX_PINS} halaman yang paling sering kamu buka
                biar langsung tampil di sini.
              </p>
            </div>
            <Button variant="yellow" onClick={onOpenFavSheet}>
              <Plus className="h-4 w-4" />
              <span>Pilih Menu Favorit</span>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 min-w-0">
            {favoriteModules.map((mod) => {
              const Icon = mod.icon;
              const canManage = mod.superOnly
                ? isSuper
                : mod.permission
                  ? isSuper ||
                    bisa(mod.permission) ||
                    ((mod.permission === "agenda" ||
                      mod.permission === "kalender" ||
                      mod.permission === "program") &&
                      Boolean(sekbidId))
                  : false;

              const cardClass =
                "group flex min-h-[146px] sm:min-h-[168px] min-w-0 flex-col justify-between gap-4 rounded-[22px] border-[3px] border-[var(--bd)] osis-glass-card hover:bg-[var(--card-bg-hover)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] nb-interactive";
              const cardBody = (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-[15px] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                        iconToneForModule(mod),
                      )}
                    >
                      <Icon
                        className="h-6 w-6 sm:h-7 sm:w-7"
                        strokeWidth={2.4}
                      />
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManage && !isSuper && (
                        <span
                          title="Kamu bisa mengelola modul ini"
                          className="h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-[var(--green)]"
                        />
                      )}
                      <ArrowUpRight className="h-5 w-5 text-[var(--gray)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-base sm:text-[1.15rem] font-black leading-tight tracking-[-0.02em] text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                      {mod.label}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-xs sm:text-[13px] font-semibold leading-snug text-[var(--gray)]">
                      {mod.description}
                    </p>
                  </div>
                </>
              );

              if (mod.external) {
                return (
                  <a
                    key={mod.id}
                    href={mod.path}
                    target="_blank"
                    rel="noreferrer"
                    className={cardClass}
                  >
                    {cardBody}
                  </a>
                );
              }

              return (
                <Link
                  key={mod.id}
                  to={mod.path}
                  onMouseEnter={() => preloadRoute(mod.path)}
                  onFocus={() => preloadRoute(mod.path)}
                  className={cardClass}
                >
                  {cardBody}
                </Link>
              );
            })}

            {/* Slot Tambah Favorit otomatis kalau belum penuh 6 */}
            {favoriteModules.length < MAX_PINS && (
              <button
                type="button"
                onClick={onOpenFavSheet}
                className="group flex min-h-[146px] sm:min-h-[168px] min-w-0 flex-col items-center justify-center gap-2.5 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 bg-[var(--paper)] p-4 sm:p-6 text-center transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-[var(--bd)] hover:bg-[var(--surface)] hover:shadow-[4px_4px_0_var(--sh)] cursor-pointer"
              >
                <span className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-[15px] border-2 border-dashed border-[var(--bd)]/65 bg-[var(--surface)] text-[var(--gray)] transition-colors group-hover:border-solid group-hover:bg-[var(--yellow)] group-hover:text-[var(--on-yellow)]">
                  <Plus className="h-6 w-6" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-black text-[var(--ink)]">
                    Tambah Favorit
                  </div>
                  <div className="mt-0.5 text-[11.5px] font-semibold text-[var(--gray)]">
                    Sisa {MAX_PINS - favoriteModules.length} slot kosong
                  </div>
                </div>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
