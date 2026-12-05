import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  ClipboardCheck,
  LayoutGrid,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { findModuleByPath } from "@/lib/menu";
import { preloadRoute } from "@/lib/route-preload";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  mobileOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
}

interface QuickTab {
  key: string;
  to: string;
  label: string;
  icon: LucideIcon;
  matchPrefix?: string;
}

const LEFT_TABS: QuickTab[] = [
  { key: "index", to: "/", label: "Dashboard", icon: LayoutGrid },
  { key: "kalender", to: "/kalender", label: "Kalender", icon: CalendarCheck },
];

const RIGHT_TABS: QuickTab[] = [
  {
    key: "absensi",
    to: "/absensi",
    label: "Absensi",
    icon: ClipboardCheck,
    matchPrefix: "/absensi",
  },
  { key: "keuangan", to: "/keuangan", label: "Keuangan", icon: Wallet },
];

const ALL_TABS: QuickTab[] = [...LEFT_TABS, ...RIGHT_TABS];

function shortLabel(raw: string): string {
  const s = raw.trim();
  if (s.length <= 9) return s || "Menu";
  const first = s.split(/\s+/)[0] || s;
  return first.length >= 3 && first.length <= 9 ? first : s.slice(0, 9);
}

/**
 * Solid Capsule Bottom Navbar 1:1 (paritas OsisNavbar di osis-navbar.js + osis2.css):
 * - Gliding red pill (.osis-nav-glider) + squash-stretch animation (osisNavStretch)
 * - Hold-Scrub 60fps: tahan & geser jari sepanjang kapsul, rubber-band ujung,
 *   dan liquid merge magnetis ke tombol tengah!
 * - Tombol tengah besar kuning + label pill hitam (#osisNavCenterLbl)
 */
export function MobileBottomNav({
  mobileOpen,
  onToggleMenu,
  onCloseMenu,
}: MobileBottomNavProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const navRef = React.useRef<HTMLDivElement>(null);
  const gliderRef = React.useRef<HTMLDivElement>(null);
  const gliderBodyRef = React.useRef<HTMLSpanElement>(null);
  const centerBtnRef = React.useRef<HTMLButtonElement>(null);

  const glideStateRef = React.useRef({
    ready: false,
    scrubbing: false,
    left: 0,
    width: 0,
    key: "",
    glideTimer: 0,
  });

  const activeTabKey = React.useMemo(() => {
    const p = location.pathname;
    if (p === "/") return "index";
    if (p === "/kalender") return "kalender";
    if (p === "/absensi") return "absensi";
    if (p === "/keuangan") return "keuangan";
    return "";
  }, [location.pathname]);

  const isInExtra = activeTabKey === "";
  const currentMod = findModuleByPath(location.pathname);
  const CenterIcon: LucideIcon = mobileOpen
    ? X
    : isInExtra && currentMod
      ? currentMod.icon
      : LayoutGrid;
  const centerLbl = mobileOpen
    ? "Tutup"
    : isInExtra && currentMod
      ? shortLabel(currentMod.label)
      : "Menu";

  // Posisikan gliding pill merah mengikuti tab aktif
  const syncGlider = React.useCallback((animate: boolean) => {
    const nav = navRef.current;
    const glider = gliderRef.current;
    const body = gliderBodyRef.current;
    const centerBtn = centerBtnRef.current;
    const st = glideStateRef.current;
    if (!nav || !glider || !body || st.scrubbing) return;

    const activeEl = activeTabKey
      ? nav.querySelector<HTMLElement>(`[data-nav-key="${activeTabKey}"]`)
      : null;

    if (activeEl && activeEl.offsetWidth > 0) {
      const destLeft = activeEl.offsetLeft;
      const destWidth = activeEl.offsetWidth;
      const moved = st.ready && Math.abs(destLeft - st.left) > 2;

      nav.classList.add("glider-ready");
      if (!animate) glider.classList.add("is-scrubbing");

      glider.style.width = `${destWidth}px`;
      glider.style.transform = `translate3d(${destLeft}px, 0, 0)`;
      glider.style.opacity = "1";

      if (!animate) {
        void glider.offsetWidth;
        glider.classList.remove("is-scrubbing");
      } else if (moved) {
        glider.classList.remove("is-gliding");
        void glider.offsetWidth;
        glider.classList.add("is-gliding");
        window.clearTimeout(st.glideTimer);
        st.glideTimer = window.setTimeout(() => {
          glider.classList.remove("is-gliding");
        }, 440);
      }

      st.ready = true;
      st.left = destLeft;
      st.width = destWidth;
      st.key = activeTabKey;
    } else if (centerBtn && centerBtn.offsetWidth > 0) {
      // Halaman di luar 4 tab: lebur halus ke balik tombol tengah
      const cW = centerBtn.offsetWidth * 0.74;
      const cLeft = centerBtn.offsetLeft + centerBtn.offsetWidth * 0.5 - cW * 0.5;
      glider.style.width = `${cW}px`;
      glider.style.transform = `translate3d(${cLeft.toFixed(1)}px, -9px, 0)`;
      glider.style.opacity = "0";
      st.ready = false;
      st.key = "";
    }
  }, [activeTabKey]);

  React.useLayoutEffect(() => {
    syncGlider(glideStateRef.current.ready);
  }, [syncGlider]);

  React.useEffect(() => {
    const onResize = () => syncGlider(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [syncGlider]);

  // Hold-Scrub 60fps + Edge Rubber-Band + Liquid Merge (paritas osis-navbar.js)
  React.useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;

    const st = glideStateRef.current;
    let activePointerId: number | null = null;
    let holdTimer = 0;
    let rafId = 0;

    let startX = 0;
    let lastX = 0;
    let latestX = 0;
    let latestVx = 0;
    let lastTime = 0;
    let lastFrameTs = 0;
    let smoothRelX = 0;
    let smoothVx = 0;
    let currentCenter = 0;
    let currentY = 0;

    let cachedNavLeft = 0;
    let cachedNavWidth = 0;
    let baseGliderWidth = 72;
    let gliderHeight = 40;
    let centerDeltaY = -9;

    interface SlotGeo {
      el: HTMLElement;
      key: string;
      to: string;
      left: number;
      width: number;
      center: number;
      centerY: number;
      isCenter: boolean;
    }

    let cachedSlots: SlotGeo[] = [];
    let tabSlots: SlotGeo[] = [];
    let centerSlot: SlotGeo | null = null;
    let focusedSlot: SlotGeo | null = null;
    let suppressClickUntil = 0;

    const rubber = (dist: number, max: number) =>
      max * Math.tanh(dist / Math.max(1, max * 2.35));

    const resetEdgeAndCenter = () => {
      navEl.classList.remove("is-edge-tug");
      navEl.style.transform = "";
      navEl.style.transformOrigin = "";
      const cBtn = centerBtnRef.current;
      if (cBtn) {
        cBtn.classList.remove("is-merging");
        cBtn.style.transform = "";
      }
    };

    const snapshotGeometry = () => {
      const gliderEl = gliderRef.current;
      const rect = navEl.getBoundingClientRect();
      cachedNavLeft = rect.left;
      cachedNavWidth = navEl.clientWidth || rect.width;
      const navH = navEl.clientHeight || rect.height;

      cachedSlots = Array.from(
        navEl.querySelectorAll<HTMLElement>("[data-nav-key]"),
      ).map((el) => {
        const left = el.offsetLeft;
        const width = el.offsetWidth;
        const top = el.offsetTop;
        const height = el.offsetHeight;
        const key = el.dataset.navKey || "";
        return {
          el,
          key,
          to: el.dataset.navTo || "",
          left,
          width,
          center: left + width * 0.5,
          centerY: top + height * 0.5,
          isCenter: key === "__menu__",
        };
      });

      tabSlots = cachedSlots.filter((s) => !s.isCenter);
      centerSlot = cachedSlots.find((s) => s.isCenter) || null;

      const gTop = gliderEl?.offsetTop || 5;
      gliderHeight = gliderEl?.offsetHeight || Math.max(32, navH - gTop * 2);
      const gliderCenterY = gTop + gliderHeight * 0.5;
      centerDeltaY = centerSlot ? centerSlot.centerY - gliderCenterY : -9;
      baseGliderWidth = st.width || tabSlots[0]?.width || 72;
      if (gliderEl && baseGliderWidth > 0) {
        gliderEl.style.width = `${baseGliderWidth}px`;
      }
    };

    const flushFrame = (ts: number) => {
      rafId = 0;
      const gliderEl = gliderRef.current;
      const gliderBodyEl = gliderBodyRef.current;
      const centerBtnEl = centerBtnRef.current;
      if (!st.scrubbing || !gliderEl || !gliderBodyEl || !cachedSlots.length) {
        return;
      }

      const now = ts || performance.now();
      const dt = lastFrameTs ? Math.min(42, Math.max(5, now - lastFrameTs)) : 16.67;
      lastFrameTs = now;

      const targetRelX = latestX - cachedNavLeft;
      const alpha = 1 - Math.pow(1 - 0.36, dt / 16.67);
      const prevSmoothX = smoothRelX;
      smoothRelX += (targetRelX - smoothRelX) * alpha;
      smoothVx = (smoothRelX - prevSmoothX) / dt;
      latestVx *= 0.84;

      let nearest = cachedSlots[0];
      let bestDist = Math.abs(smoothRelX - nearest.center);
      for (let i = 1; i < cachedSlots.length; i++) {
        const d = Math.abs(smoothRelX - cachedSlots[i].center);
        if (d < bestDist) {
          bestDist = d;
          nearest = cachedSlots[i];
        }
      }

      if (nearest !== focusedSlot) {
        focusedSlot?.el.classList.remove("scrub-focus");
        nearest.el.classList.add("scrub-focus");
        focusedSlot = nearest;
      }

      let mergeT = 0;
      let spanToInner = 72;
      if (centerSlot && tabSlots.length >= 2) {
        const leftInner = tabSlots[Math.floor(tabSlots.length / 2) - 1] || tabSlots[0];
        const rightInner =
          tabSlots[Math.floor(tabSlots.length / 2)] || tabSlots[tabSlots.length - 1];
        spanToInner =
          smoothRelX <= centerSlot.center
            ? Math.max(36, centerSlot.center - leftInner.center)
            : Math.max(36, rightInner.center - centerSlot.center);

        const mergeOuter = spanToInner * 0.84;
        const mergeInner = centerSlot.width * 0.14;
        const distC = Math.abs(smoothRelX - centerSlot.center);
        const rawT = Math.max(
          0,
          Math.min(1, 1 - (distC - mergeInner) / Math.max(10, mergeOuter - mergeInner)),
        );
        mergeT = rawT * rawT * (3 - 2 * rawT);
      }

      if (centerBtnEl && centerSlot) {
        if (mergeT > 0.004) {
          const dir = (smoothRelX - centerSlot.center) / Math.max(1, spanToInner);
          const pullX = Math.max(-1, Math.min(1, dir)) * 4.2 * Math.sin(mergeT * Math.PI);
          const liftY = -3.5 * mergeT;
          const cScale = 1 + 0.1 * mergeT;
          centerBtnEl.style.transform = `translate3d(${pullX.toFixed(2)}px, ${liftY.toFixed(2)}px, 0) scale(${cScale.toFixed(3)})`;
          centerBtnEl.classList.toggle("is-merging", mergeT > 0.34);
        } else {
          centerBtnEl.style.transform = "";
          centerBtnEl.classList.remove("is-merging");
        }
      }

      let refTab = nearest.isCenter ? null : nearest;
      if (!refTab && tabSlots.length) {
        refTab = tabSlots[0];
        let minD = Math.abs(smoothRelX - refTab.center);
        for (let i = 1; i < tabSlots.length; i++) {
          const d = Math.abs(smoothRelX - tabSlots[i].center);
          if (d < minD) {
            minD = d;
            refTab = tabSlots[i];
          }
        }
      }
      const refTabW = refTab?.width || baseGliderWidth;

      const firstTab = tabSlots[0];
      const lastTab = tabSlots[tabSlots.length - 1];
      let baseCenterX = smoothRelX * 0.72 + (refTab ? refTab.center : smoothRelX) * 0.28;
      let edgeSquish = 0;

      if (firstTab && lastTab) {
        const overLeft = firstTab.center - smoothRelX;
        const overRight = smoothRelX - lastTab.center;

        if (overLeft > 0) {
          edgeSquish = Math.min(0.2, Math.tanh(overLeft / 65) * 0.2);
          const effW = refTabW * (1 - edgeSquish);
          const wallGap = Math.max(2, firstTab.left - 1);
          const maxShift = wallGap + (refTabW - effW) * 0.5;
          baseCenterX = firstTab.center - rubber(overLeft, maxShift);

          const tugX = -rubber(overLeft, 10);
          const tugStretch = Math.min(0.03, Math.tanh(overLeft / 95) * 0.03);
          navEl.classList.add("is-edge-tug");
          navEl.style.transformOrigin = "right center";
          navEl.style.transform = `translate3d(${tugX.toFixed(2)}px, 0, 0) scale3d(${(1 + tugStretch).toFixed(4)}, ${(1 - tugStretch * 0.48).toFixed(4)}, 1)`;
        } else if (overRight > 0) {
          edgeSquish = Math.min(0.2, Math.tanh(overRight / 65) * 0.2);
          const effW = refTabW * (1 - edgeSquish);
          const rightWallGap = Math.max(2, cachedNavWidth - (lastTab.left + lastTab.width) - 1);
          const maxShift = rightWallGap + (refTabW - effW) * 0.5;
          baseCenterX = lastTab.center + rubber(overRight, maxShift);

          const tugX = rubber(overRight, 10);
          const tugStretch = Math.min(0.03, Math.tanh(overRight / 95) * 0.03);
          navEl.classList.add("is-edge-tug");
          navEl.style.transformOrigin = "left center";
          navEl.style.transform = `translate3d(${tugX.toFixed(2)}px, 0, 0) scale3d(${(1 + tugStretch).toFixed(4)}, ${(1 - tugStretch * 0.48).toFixed(4)}, 1)`;
        } else if (navEl.classList.contains("is-edge-tug")) {
          navEl.classList.remove("is-edge-tug");
          navEl.style.transform = "";
          navEl.style.transformOrigin = "";
        }
      }

      const finalCenterX = centerSlot
        ? baseCenterX * (1 - mergeT) + centerSlot.center * mergeT
        : baseCenterX;
      const finalY = centerDeltaY * mergeT;

      const centerCoreSize = centerSlot ? centerSlot.width * 0.74 : gliderHeight;
      const velStretch =
        Math.min(0.11, Math.abs(smoothVx + latestVx * 0.35) * 0.065) *
        (1 - mergeT) *
        (1 - edgeSquish * 3);

      const targetW =
        refTabW * (1 - edgeSquish) * (1 + velStretch) * (1 - mergeT) +
        centerCoreSize * mergeT;
      const targetH =
        gliderHeight * (1 + edgeSquish * 0.55) * (1 - velStretch * 0.38) * (1 - mergeT) +
        centerCoreSize * mergeT;

      const sx = baseGliderWidth > 0 ? targetW / baseGliderWidth : 1;
      const sy = gliderHeight > 0 ? targetH / gliderHeight : 1;
      const tx = finalCenterX - baseGliderWidth * 0.5;

      let opacity = 1;
      if (mergeT > 0.52) {
        const fadeP = (mergeT - 0.52) / 0.48;
        opacity = Math.max(0, 1 - Math.pow(fadeP, 1.55));
      }

      currentCenter = finalCenterX;
      currentY = finalY;

      gliderEl.classList.toggle("is-into-center", mergeT > 0.32);
      gliderEl.style.opacity = opacity.toFixed(3);
      gliderEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${finalY.toFixed(2)}px, 0)`;
      gliderBodyEl.style.transform = `scale3d(${sx.toFixed(3)}, ${sy.toFixed(3)}, 1)`;

      if (Math.abs(targetRelX - smoothRelX) > 0.3 || Math.abs(smoothVx) > 0.015) {
        rafId = requestAnimationFrame(flushFrame);
      }
    };

    const scheduleFrame = () => {
      if (!rafId) rafId = requestAnimationFrame(flushFrame);
    };

    const enterScrub = (clientX: number) => {
      if (st.scrubbing) return;
      if (!cachedSlots.length) snapshotGeometry();
      const gliderEl = gliderRef.current;
      if (!gliderEl || !cachedSlots.length) return;

      st.scrubbing = true;
      latestX = clientX;
      latestVx = 0;
      smoothVx = 0;
      lastFrameTs = 0;
      window.clearTimeout(st.glideTimer);

      const fingerRelX = clientX - cachedNavLeft;
      if (st.ready && st.width > 0) {
        const activeCenter = st.left + st.width * 0.5;
        smoothRelX = activeCenter * 0.55 + fingerRelX * 0.45;
      } else if (centerSlot) {
        smoothRelX = centerSlot.center * 0.7 + fingerRelX * 0.3;
      } else {
        smoothRelX = fingerRelX;
      }

      navEl.classList.add("is-scrub-mode", "glider-ready");
      gliderEl.classList.remove("is-gliding");
      gliderEl.classList.add("is-scrubbing");

      if (activePointerId !== null) {
        try {
          navEl.setPointerCapture(activePointerId);
        } catch {
          // Abaikan
        }
      }
      scheduleFrame();
    };

    const finishInteraction = (e: PointerEvent, cancelled: boolean) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;

      window.clearTimeout(holdTimer);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }

      const pid = activePointerId;
      activePointerId = null;

      if (!st.scrubbing) return;

      st.scrubbing = false;
      suppressClickUntil = performance.now() + 340;

      try {
        if (navEl.hasPointerCapture(pid)) navEl.releasePointerCapture(pid);
      } catch {
        // Abaikan
      }

      focusedSlot?.el.classList.remove("scrub-focus");
      navEl.classList.remove("is-scrub-mode");
      resetEdgeAndCenter();

      const chosen = !cancelled ? focusedSlot : null;
      focusedSlot = null;

      const gliderEl = gliderRef.current;
      const gliderBodyEl = gliderBodyRef.current;
      if (!gliderEl || !gliderBodyEl) return;

      if (!chosen || chosen.isCenter) {
        gliderEl.classList.remove("is-scrubbing", "is-into-center");
        gliderBodyEl.style.transform = "";
        syncGlider(true);
        if (!cancelled && chosen?.isCenter) onToggleMenu();
        return;
      }

      const startSettleLeft = currentCenter - chosen.width * 0.5;
      gliderEl.style.width = `${chosen.width}px`;
      gliderEl.style.transform = `translate3d(${startSettleLeft.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
      gliderEl.style.opacity = "1";
      void gliderEl.offsetWidth;

      gliderEl.classList.remove("is-scrubbing", "is-into-center");
      gliderBodyEl.style.transform = "";
      gliderEl.style.transform = `translate3d(${chosen.left}px, 0, 0)`;

      st.left = chosen.left;
      st.width = chosen.width;
      st.key = chosen.key;
      st.ready = true;

      onCloseMenu();
      if (chosen.to) {
        if (chosen.key === activeTabKey) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          navigate(chosen.to);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      activePointerId = e.pointerId;
      startX = e.clientX;
      lastX = e.clientX;
      latestX = e.clientX;
      latestVx = 0;
      lastTime = performance.now();
      focusedSlot = null;
      snapshotGeometry();

      const slot = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-nav-key]");
      if (slot?.dataset.navKey === "__menu__") return;

      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        if (activePointerId !== null) enterScrub(latestX);
      }, 115);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      latestVx = (e.clientX - lastX) / dt;
      lastX = e.clientX;
      latestX = e.clientX;
      lastTime = now;

      if (!st.scrubbing && Math.abs(e.clientX - startX) > 6) {
        window.clearTimeout(holdTimer);
        enterScrub(e.clientX);
        return;
      }
      if (st.scrubbing) scheduleFrame();
    };

    const onClickCapture = (e: MouseEvent) => {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onPointerUp = (e: PointerEvent) => finishInteraction(e, false);
    const onPointerCancel = (e: PointerEvent) => finishInteraction(e, true);

    navEl.addEventListener("pointerdown", onPointerDown);
    navEl.addEventListener("pointermove", onPointerMove, { passive: true });
    navEl.addEventListener("pointerup", onPointerUp, { passive: true });
    navEl.addEventListener("pointercancel", onPointerCancel, { passive: true });
    navEl.addEventListener("click", onClickCapture, true);

    return () => {
      window.clearTimeout(holdTimer);
      if (rafId) cancelAnimationFrame(rafId);
      navEl.removeEventListener("pointerdown", onPointerDown);
      navEl.removeEventListener("pointermove", onPointerMove);
      navEl.removeEventListener("pointerup", onPointerUp);
      navEl.removeEventListener("pointercancel", onPointerCancel);
      navEl.removeEventListener("click", onClickCapture, true);
    };
  }, [activeTabKey, navigate, onCloseMenu, onToggleMenu, syncGlider]);

  const renderTab = (tab: QuickTab) => {
    const Icon = tab.icon;
    const isActive = tab.key === activeTabKey;
    return (
      <Link
        key={tab.key}
        to={tab.to}
        data-nav-key={tab.key}
        data-nav-to={tab.to}
        onMouseEnter={() => preloadRoute(tab.to)}
        onPointerDown={() => preloadRoute(tab.to)}
        onClick={(e) => {
          onCloseMenu();
          if (isActive) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }}
        className={cn("osis-nav-tab", isActive && "active")}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.4} />
        <span>{tab.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navigasi bawah cepat"
      className="lg:hidden print:hidden"
    >
      <div ref={navRef} className="osis-navbar mx-auto max-w-md">
        {/* Sliding Red Pill Glider (.osis-nav-glider) */}
        <div ref={gliderRef} className="osis-nav-glider" aria-hidden="true">
          <span ref={gliderBodyRef} className="osis-nav-glider-body" />
        </div>

        {LEFT_TABS.map(renderTab)}

        {/* Elevated Center Button (.osis-nav-center + pill label hitam) */}
        <button
          ref={centerBtnRef}
          type="button"
          data-nav-key="__menu__"
          onClick={onToggleMenu}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Tutup menu" : "Buka semua menu OSIS"}
          className={cn(
            "osis-nav-center",
            mobileOpen && "is-open",
            !mobileOpen && isInExtra && "is-in-extra",
          )}
        >
          <CenterIcon className="h-[22px] w-[22px]" strokeWidth={2.5} />
          <span className="osis-nav-center-lbl">{centerLbl}</span>
        </button>

        {RIGHT_TABS.map(renderTab)}
      </div>
    </nav>
  );
}

export { ALL_TABS };
