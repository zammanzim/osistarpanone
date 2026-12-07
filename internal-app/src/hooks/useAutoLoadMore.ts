import * as React from "react";

interface UseAutoLoadMoreOptions {
  /** Aktifkan auto-load hanya saat masih ada halaman berikutnya & tidak sedang fetch/error. */
  enabled: boolean;
  /** Dipanggil saat sentinel mendekati/mencapai batas bawah scroll container. */
  onLoadMore: () => void;
  /** Margin pemicu sebelum benar-benar mentok bawah (default 240px). */
  rootMargin?: string;
  /**
   * Jika true (mis. sedang ada filter lokal di client), hanya auto-load bila
   * user benar-benar sudah scroll agar tidak memicu cascade fetch beruntun.
   */
  requireScrolled?: boolean;
}

function findScrollRoot(el: HTMLElement | null): HTMLElement | null {
  if (!el || typeof window === "undefined") return null;
  // Di desktop (>=960px), .osis-main punya overflow-y: auto sendiri (split-scroll).
  // Di mobile (<960px), scroll terjadi di window (root = null).
  if (window.innerWidth < 960) return null;
  const pane = el.closest<HTMLElement>(".osis-main");
  if (!pane) return null;
  const oy = window.getComputedStyle(pane).overflowY;
  return oy === "auto" || oy === "scroll" ? pane : null;
}

function getScrollOffset(root: HTMLElement | null): number {
  if (root) return root.scrollTop;
  return window.scrollY || document.documentElement.scrollTop || 0;
}

/**
 * Infinite scroll observer yang kompatibel dengan split-scroll desktop (.osis-main)
 * sekaligus scroll window biasa di mobile (<960px).
 */
export function useAutoLoadMore({
  enabled,
  onLoadMore,
  rootMargin = "0px 0px 240px 0px",
  requireScrolled = false,
}: UseAutoLoadMoreOptions): React.RefObject<HTMLDivElement | null> {
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = React.useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  const [isDesktopSplit, setIsDesktopSplit] = React.useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 960 : false,
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 960px)");
    const sync = () => setIsDesktopSplit(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  React.useEffect(() => {
    if (!enabled) return;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const root = isDesktopSplit ? findScrollRoot(sentinel) : null;
    let fired = false;
    let isVisible = false;

    const trigger = () => {
      if (fired || !isVisible) return;
      if (requireScrolled && getScrollOffset(root) < 24) return;
      fired = true;
      onLoadMoreRef.current();
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
          if (entry.isIntersecting) {
            trigger();
            break;
          }
        }
      },
      {
        root,
        rootMargin,
        threshold: 0,
      },
    );

    io.observe(sentinel);

    if (requireScrolled) {
      const scrollTarget: EventTarget = root ?? window;
      scrollTarget.addEventListener("scroll", trigger, { passive: true });
      return () => {
        io.disconnect();
        scrollTarget.removeEventListener("scroll", trigger);
      };
    }

    return () => io.disconnect();
  }, [enabled, isDesktopSplit, rootMargin, requireScrolled]);

  return sentinelRef;
}
