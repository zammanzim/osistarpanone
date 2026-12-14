import * as React from "react";

const COLS_SEL = ".osis-cols";
const PANE_SEL = ".osis-main, .osis-side";
const IGNORE_SEL =
  "[data-osis-sidebar], [data-osis-dd-portal], [data-osis-dp-portal], [data-osis-ctx-menu], [data-osis-detail-dialog], .osis-sheet, .osis-sb-panel, .osis-more-menu, [role='dialog'], [data-radix-popper-content-wrapper]";

/**
 * Split Scroll Desktop 1:1 (port langsung dari OsisSplitScroll di assets/js/osis/shell/osis-sidebar.js):
 * 1. Saat .osis-hero masih terlihat (>= 960px), scroll turun menaikkan hero sampai ngumpet
 *    di balik header dulu supaya workspace terbuka 1 layar penuh (sisa delta diteruskan ke pane).
 * 2. Begitu hero ngumpet, scroll dikunci per section (kursor kiri = kiri saja, kursor kanan = kanan saja).
 * 3. Saat section di bawah kursor mentok paling atas & lanjut scroll ke atas, hero turun nongol kembali.
 */
export function useOsisSplitScroll(routeKey: string) {
  React.useEffect(() => {
    if (typeof window === "undefined" || !document.body) return;

    let rafId = 0;
    let lastTs = 0;
    let targetWinY = 0;
    let carryPane: HTMLElement | null = null;
    let carryLeft = 0;

    function hentiAnim() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
      carryPane = null;
      carryLeft = 0;
    }

    function syncNavHeight() {
      const nav = document.querySelector("header[data-osis-header]");
      if (nav) {
        const h = nav.getBoundingClientRect().height;
        if (h > 0) {
          document.documentElement.style.setProperty(
            "--osis-nav-h",
            `${h.toFixed(1)}px`,
          );
        }
      }
    }

    function cariColsAktif(): HTMLElement | null {
      if (window.innerWidth < 960) return null;
      const list = document.querySelectorAll<HTMLElement>(COLS_SEL);
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (el.offsetParent === null) continue;
        return el;
      }
      return null;
    }

    function sinkronMode() {
      syncNavHeight();
      const aktif = Boolean(cariColsAktif());
      document.body.classList.toggle("osis-split-active", aktif);
      if (!aktif) hentiAnim();
    }

    function gerakHalus(
      nextTargetWinY: number,
      pane: HTMLElement | null,
      sisaPane: number,
    ) {
      targetWinY = nextTargetWinY;
      if (pane && sisaPane > 0.5) {
        if (carryPane === pane) {
          carryLeft += sisaPane;
        } else {
          carryPane = pane;
          carryLeft = sisaPane;
        }
      }
      if (rafId) return;
      lastTs = performance.now();

      const step = (ts: number) => {
        const dt = Math.min(48, Math.max(4, ts - lastTs));
        lastTs = ts;
        const k = 1 - Math.pow(1 - 0.3, dt / 16.67);

        const curY = window.scrollY || document.documentElement.scrollTop || 0;
        const diffY = targetWinY - curY;
        let masihJalan = false;

        if (Math.abs(diffY) > 0.6) {
          window.scrollTo({ top: curY + diffY * k, behavior: "instant" });
          const afterY =
            window.scrollY || document.documentElement.scrollTop || 0;
          // Jika browser sudah mentok batas scroll (mis. pembulatan DPI 125%/150%), jangan loop selamanya
          if (Math.abs(afterY - curY) > 0.05) {
            masihJalan = true;
          } else {
            targetWinY = afterY;
          }
        } else if (Math.abs(diffY) > 0.05) {
          window.scrollTo({ top: targetWinY, behavior: "instant" });
        }

        if (carryPane && carryLeft > 0.6) {
          const ambil = carryLeft * k;
          carryPane.scrollTop += ambil;
          carryLeft -= ambil;
          masihJalan = true;
        } else if (carryPane && carryLeft > 0) {
          carryPane.scrollTop += carryLeft;
          carryLeft = 0;
          carryPane = null;
        }

        if (masihJalan) {
          rafId = requestAnimationFrame(step);
        } else {
          hentiAnim();
        }
      };

      rafId = requestAnimationFrame(step);
    }

    function adaNestedScrollable(
      tgt: Element,
      pane: HTMLElement,
      dy: number,
    ): boolean {
      let cur: Element | null = tgt;
      while (cur && cur !== pane) {
        const sh = cur.scrollHeight;
        const ch = cur.clientHeight;
        if (sh > ch + 1) {
          const oy =
            cur.tagName === "TEXTAREA"
              ? "auto"
              : window.getComputedStyle(cur).overflowY;
          if (oy === "auto" || oy === "scroll") {
            if (
              (dy < 0 && cur.scrollTop > 0) ||
              (dy > 0 && cur.scrollTop + ch < sh - 1)
            ) {
              return true;
            }
          }
        }
        cur = cur.parentElement;
      }
      return false;
    }

    function onWheel(e: WheelEvent) {
      if (
        window.innerWidth < 960 ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey
      ) {
        return;
      }

      let dy = e.deltaY;
      if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
      const isTrackpad = e.deltaMode === 0 && Math.abs(dy) < 50;
      if (e.deltaMode === 1) dy *= 36;
      else if (e.deltaMode === 2) dy *= window.innerHeight;

      const tgt = e.target;
      if (!(tgt instanceof Element)) return;
      if (tgt.closest(IGNORE_SEL)) return;

      const cols = cariColsAktif();
      if (!cols) return;
      const pane = tgt.closest<HTMLElement>(PANE_SEL);
      if (!pane || !cols.contains(pane)) return;
      if (adaNestedScrollable(tgt, pane, dy)) return;

      const docEl = document.documentElement;
      const winY = window.scrollY || docEl.scrollTop || 0;
      const maxWinY = Math.max(
        0,
        Math.ceil(docEl.scrollHeight - window.innerHeight),
      );
      const nav = document.querySelector("header[data-osis-header]");
      const navH = nav ? nav.getBoundingClientRect().height : 76.4;
      // Dock pas di bawah border header (pakai batas atas pane aktual yang sudah termasuk margin negatif)
      const paneTop = Math.min(
        cols.getBoundingClientRect().top,
        pane.getBoundingClientRect().top,
      );
      const paneDocTop = winY + paneTop;
      const dockY = Math.max(0, Math.min(Math.ceil(paneDocTop - navH), maxWinY));
      const effWinY = rafId ? targetWinY : winY;
      const paneBisaScroll = pane.scrollHeight > pane.clientHeight + 1;

      if (dy > 0) {
        if (effWinY < dockY - 0.5) {
          e.preventDefault();
          const pakaiWin = Math.min(dy, dockY - effWinY);
          const sisaPane = dy - pakaiWin;
          if (isTrackpad) {
            hentiAnim();
            window.scrollTo({
              top: Math.min(dockY, winY + pakaiWin),
              behavior: "instant",
            });
            if (sisaPane > 0.5 && paneBisaScroll) {
              pane.scrollTop += sisaPane;
            }
          } else {
            gerakHalus(
              Math.min(dockY, effWinY + pakaiWin),
              paneBisaScroll ? pane : null,
              sisaPane,
            );
          }
          return;
        }
        if (rafId && targetWinY >= dockY - 0.5) {
          hentiAnim();
          if (Math.abs(winY - dockY) > 0.5) {
            window.scrollTo({ top: dockY, behavior: "instant" });
          }
        } else if (winY < dockY && dockY - winY <= 1.5) {
          window.scrollTo({ top: dockY, behavior: "instant" });
        }
        if (!paneBisaScroll) e.preventDefault();
        return;
      }

      // dy < 0 (scroll ke atas)
      if (pane.scrollTop > 0.5 && !(rafId && targetWinY < winY)) {
        return;
      }
      if (effWinY > 0.5) {
        e.preventDefault();
        const targetBaru = Math.max(0, effWinY + dy);
        if (isTrackpad) {
          hentiAnim();
          window.scrollTo({
            top: Math.max(0, winY + dy),
            behavior: "instant",
          });
        } else {
          gerakHalus(targetBaru, null, 0);
        }
      }
    }

    // Sinkron awal + pantau perubahan DOM (mis. chunk lazy Suspense selesai render .osis-cols)
    sinkronMode();
    const mainEl = document.querySelector(".osis-app-main");
    const mo = mainEl
      ? new MutationObserver(() => sinkronMode())
      : null;
    if (mo && mainEl) {
      mo.observe(mainEl, { childList: true, subtree: true });
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", sinkronMode, { passive: true });

    return () => {
      hentiAnim();
      mo?.disconnect();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", sinkronMode);
      document.body.classList.remove("osis-split-active");
    };
  }, [routeKey]);
}
