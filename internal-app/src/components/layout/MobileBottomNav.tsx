import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Grip, LayoutGrid, X, type LucideIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useSidebarConfig } from "@/contexts/SidebarConfigContext";
import { DASHBOARD_ITEM } from "@/lib/menu";
import type { ResolvedSidebarItem } from "@/lib/sidebar-config";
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
  shortLabel: string;
  icon: LucideIcon;
  external: boolean;
}

const COMPACT_SX = 0.78;
const COMPACT_SY = 0.8;
const COMPACT_TY = 4;

const SHORT_LABEL_MAP: Record<string, string> = {
  index: "Dashboard",
  kalender: "Kalender",
  agenda: "Agenda",
  informasi: "Info",
  anggota: "Anggota",
  "program-bulanan": "Bulanan",
  "program-tahunan": "Tahunan",
  poster: "Poster",
  wawancara: "Wawancara",
  "hasil-wawancara": "Hasil",
  tes: "Tes",
  absensi: "Absensi",
  "absensi-kegiatan": "Kegiatan",
  "absensi-panitia": "Panitia",
  "absensi-qr": "Absen QR",
  notulensi: "Notulen",
  dokumen: "Dokumen",
  keuangan: "Keuangan",
  tabungan: "Tabungan",
  "uang-kas": "Uang Kas",
  users: "Akun",
  logs: "Logs",
  notifikasi: "Notif",
  profil: "Profil",
  tema: "Tema",
};

function getShortLabel(id: string, fallback: string): string {
  if (SHORT_LABEL_MAP[id]) return SHORT_LABEL_MAP[id];
  const s = fallback.trim();
  if (s.length <= 9) return s || "Menu";
  const first = s.split(/\s+/)[0] || s;
  return first.length >= 3 && first.length <= 9 ? first : s.slice(0, 9);
}

/**
 * Compact Inverted Command Pill (GPU-composited 60-120fps, zero layout thrashing):
 * - Semua morph scroll & drag murni memakai GPU transform + opacity (0 reflow saat scroll!)
 * - Expanded (puncak / scroll ke atas): ikon + label
 * - Compact (scroll ke bawah): menyusut halus via scale3d, label fade-out, ikon center otomatis
 * - Isi otomatis: Dashboard + 4 Menu Favorit teratas user (sinkron DB)
 * - Gliding Pill + Hold-Scrub 60fps + 2D Edge Rubber-Band (kiri, kanan, atas, diagonal)
 */
export function MobileBottomNav({
  mobileOpen,
  onToggleMenu,
  onCloseMenu,
}: MobileBottomNavProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isSuper } = useAuth();
  const { menuFavorit } = usePreferences();
  const { resolved: sidebarResolved, findModule } = useSidebarConfig();

  const dockRef = React.useRef<HTMLDivElement>(null);
  const gliderRef = React.useRef<HTMLDivElement>(null);
  const gliderBodyRef = React.useRef<HTMLSpanElement>(null);

  // Compact dikelola via DOM class langsung (0 React re-render saat scroll!)
  const compactRef = React.useRef(false);

  const glideStateRef = React.useRef({
    ready: false,
    scrubbing: false,
    left: 0,
    width: 0,
    key: "",
    glideTimer: 0,
  });

  const setCompactDom = React.useCallback((next: boolean) => {
    if (compactRef.current === next) return;
    compactRef.current = next;
    const dock = dockRef.current;
    if (!dock) return;
    if (!dock.classList.contains("is-edge-tug")) {
      dock.style.transformOrigin = "";
    }
    dock.classList.toggle("is-compact", next);
  }, []);

  const quickTabs = React.useMemo<QuickTab[]>(() => {
    const available = sidebarResolved.visibleItems.filter(
      (m) => !m.superOnly || isSuper,
    );
    const favMods = menuFavorit
      .filter((id) => id !== "index")
      .map((id) => available.find((m) => m.id === id))
      .filter((m): m is ResolvedSidebarItem => Boolean(m))
      .slice(0, 4);

    const dashTab: QuickTab = {
      key: DASHBOARD_ITEM.id,
      to: DASHBOARD_ITEM.path,
      label: DASHBOARD_ITEM.label,
      shortLabel: getShortLabel(DASHBOARD_ITEM.id, DASHBOARD_ITEM.label),
      icon: DASHBOARD_ITEM.icon,
      external: false,
    };

    return [
      dashTab,
      ...favMods.map((m) => ({
        key: m.id,
        to: m.path,
        label: m.label,
        shortLabel: getShortLabel(m.id, m.label),
        icon: m.icon,
        external: m.external,
      })),
    ];
  }, [menuFavorit, isSuper, sidebarResolved.visibleItems]);

  const cleanPath =
    location.pathname === "/" ? "/" : location.pathname.replace(/\/+$/, "");

  const activeTabKey = React.useMemo(() => {
    const found =
      quickTabs.find((t) => !t.external && t.to === cleanPath) ||
      quickTabs.find(
        (t) =>
          !t.external && t.to !== "/" && cleanPath.startsWith(`${t.to}/`),
      );
    return found ? found.key : "";
  }, [quickTabs, cleanPath]);

  const isInExtra = activeTabKey === "";
  const activeSlotKey = mobileOpen || isInExtra ? "__menu__" : activeTabKey;
  const currentMod = findModule(cleanPath);
  const MenuIcon: LucideIcon = mobileOpen
    ? X
    : isInExtra && currentMod
      ? currentMod.icon
      : isInExtra
        ? LayoutGrid
        : Grip;
  const menuLabel = mobileOpen
    ? "Tutup"
    : isInExtra && currentMod
      ? getShortLabel(currentMod.id, currentMod.label)
      : "Menu";

  // Posisikan gliding pill tepat di slot aktif (hanya dipanggil saat ganti route/tab/resize,
  // TIDAK pernah dipanggil saat scroll karena morph pakai GPU scale3d!)
  const syncGlider = React.useCallback(
    (animate: boolean) => {
      const dock = dockRef.current;
      const glider = gliderRef.current;
      const body = gliderBodyRef.current;
      const st = glideStateRef.current;
      if (!dock || !glider || !body || st.scrubbing) return;

      const targetEl = activeSlotKey
        ? dock.querySelector<HTMLElement>(`[data-cmd-key="${activeSlotKey}"]`)
        : null;

      if (!targetEl || targetEl.offsetWidth <= 0) return;

      const destLeft = targetEl.offsetLeft;
      const destWidth = targetEl.offsetWidth;
      const moved = st.ready && Math.abs(destLeft - st.left) > 2;
      const isAccent = activeSlotKey === "__menu__";

      dock.classList.add("glider-ready");
      glider.classList.toggle("is-accent", isAccent);

      if (!animate) {
        glider.classList.add("is-scrubbing");
      }

      if (Math.abs(destWidth - st.width) > 0.5) {
        glider.style.width = `${destWidth}px`;
      }
      glider.style.transform = `translate3d(${destLeft}px, 0, 0)`;
      glider.style.opacity = "1";

      if (!animate) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!glideStateRef.current.scrubbing) {
              glider.classList.remove("is-scrubbing");
            }
          });
        });
      } else if (moved) {
        glider.classList.remove("is-gliding");
        requestAnimationFrame(() => {
          if (!glideStateRef.current.scrubbing) {
            glider.classList.add("is-gliding");
          }
        });
        window.clearTimeout(st.glideTimer);
        st.glideTimer = window.setTimeout(() => {
          glider.classList.remove("is-gliding");
        }, 380);
      }

      st.ready = true;
      st.left = destLeft;
      st.width = destWidth;
      st.key = activeSlotKey;
    },
    [activeSlotKey],
  );

  // Sync glider saat rute, drawer, atau daftar favorit berubah
  React.useLayoutEffect(() => {
    syncGlider(glideStateRef.current.ready);
  }, [syncGlider, quickTabs]);

  // Hanya re-sync saat ukuran viewport benar-benar berubah (rotasi/resize)
  React.useEffect(() => {
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => syncGlider(false), 80);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [syncGlider]);

  // Pindah halaman atau buka drawer -> pastikan expanded (tampil label)
  React.useEffect(() => {
    setCompactDom(false);
  }, [cleanPath, mobileOpen, setCompactDom]);

  // Scroll morph super ringan: 0 layout reads (tidak baca scrollHeight), 0 React re-render!
  React.useEffect(() => {
    let lastWinY = Math.max(0, window.scrollY || 0);
    let winAccum = 0;
    let winDir = 0;
    let rafId = 0;

    const paneState = new WeakMap<
      Element,
      { lastY: number; accum: number; dir: number }
    >();

    const evaluate = (
      y: number,
      prevY: number,
      prevAccum: number,
      prevDir: number,
    ) => {
      const clampedY = y < 0 ? 0 : y;
      if (clampedY <= 24) {
        setCompactDom(false);
        return { lastY: clampedY, accum: 0, dir: 0 };
      }

      const dy = clampedY - prevY;
      if (dy > -0.5 && dy < 0.5) {
        return { lastY: clampedY, accum: prevAccum, dir: prevDir };
      }

      const dir = dy > 0 ? 1 : -1;
      const accum = dir === prevDir ? prevAccum + Math.abs(dy) : Math.abs(dy);

      if (!glideStateRef.current.scrubbing && !mobileOpen) {
        if (dir === 1 && clampedY > 56 && accum >= 20) {
          setCompactDom(true);
        } else if (dir === -1 && accum >= 22) {
          setCompactDom(false);
        }
      }

      return { lastY: clampedY, accum, dir };
    };

    const onWindowScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const curY = window.scrollY || 0;
        const next = evaluate(curY, lastWinY, winAccum, winDir);
        lastWinY = next.lastY;
        winAccum = next.accum;
        winDir = next.dir;
      });
    };

    const onCaptureScroll = (e: Event) => {
      const tgt = e.target;
      if (!(tgt instanceof HTMLElement)) return;
      if (!tgt.matches(".osis-main, .osis-side")) return;
      const curY = tgt.scrollTop;
      const st = paneState.get(tgt) || { lastY: curY, accum: 0, dir: 0 };
      paneState.set(tgt, evaluate(curY, st.lastY, st.accum, st.dir));
    };

    window.addEventListener("scroll", onWindowScroll, { passive: true });
    document.addEventListener("scroll", onCaptureScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onWindowScroll);
      document.removeEventListener("scroll", onCaptureScroll, true);
    };
  }, [mobileOpen, cleanPath, setCompactDom]);

  // Hold-Scrub 60fps + 2D Edge Rubber-Band (0 DOM reads inside rAF loop!)
  React.useEffect(() => {
    const dockEl = dockRef.current;
    if (!dockEl) return;

    const st = glideStateRef.current;
    let activePointerId: number | null = null;
    let holdTimer = 0;
    let rafId = 0;

    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let latestX = 0;
    let latestY = 0;
    let latestVx = 0;
    let lastTime = 0;
    let lastFrameTs = 0;
    let smoothRelX = 0;
    let smoothRelY = 0;
    let smoothVx = 0;
    let currentCenter = 0;
    let currentY = 0;

    let cachedRectLeft = 0;
    let cachedRectTop = 0;
    let cachedScaleX = 1;
    let cachedScaleY = 1;
    let cachedDockWidth = 0;
    let cachedDockHeight = 56;
    let baseGliderWidth = 60;
    let gliderHeight = 42;
    let baseDockSx = 1;
    let baseDockSy = 1;
    let baseDockTy = 0;

    interface SlotGeo {
      el: HTMLElement;
      key: string;
      to: string;
      external: boolean;
      left: number;
      width: number;
      center: number;
      isMenu: boolean;
    }

    let cachedSlots: SlotGeo[] = [];
    let focusedSlot: SlotGeo | null = null;
    let suppressClickUntil = 0;

    const rubber = (dist: number, max: number) =>
      max * Math.tanh(dist / Math.max(1, max * 2.35));

    const resetEdgeTug = () => {
      dockEl.classList.remove("is-edge-tug");
      dockEl.style.transform = "";
    };

    const snapshotGeometry = () => {
      const gliderEl = gliderRef.current;
      const isCmp = compactRef.current;
      baseDockSx = isCmp ? COMPACT_SX : 1;
      baseDockSy = isCmp ? COMPACT_SY : 1;
      baseDockTy = isCmp ? COMPACT_TY : 0;

      const rect = dockEl.getBoundingClientRect();
      const layoutW = dockEl.offsetWidth || rect.width || 1;
      const layoutH = dockEl.offsetHeight || rect.height || 1;

      // Faktor konversi koordinat layar -> koordinat lokal dock (akurat walau sedang compact scale3d!)
      cachedScaleX = rect.width > 0 ? layoutW / rect.width : 1;
      cachedScaleY = rect.height > 0 ? layoutH / rect.height : 1;
      cachedRectLeft = rect.left + (dockEl.clientLeft || 0) / cachedScaleX;
      cachedRectTop = rect.top + (dockEl.clientTop || 0) / cachedScaleY;
      cachedDockWidth = dockEl.clientWidth || layoutW;
      cachedDockHeight = dockEl.clientHeight || layoutH;

      cachedSlots = Array.from(
        dockEl.querySelectorAll<HTMLElement>("[data-cmd-key]"),
      ).map((el) => {
        const left = el.offsetLeft;
        const width = el.offsetWidth;
        const key = el.dataset.cmdKey || "";
        return {
          el,
          key,
          to: el.dataset.cmdTo || "",
          external: el.dataset.cmdExt === "1",
          left,
          width,
          center: left + width * 0.5,
          isMenu: key === "__menu__",
        };
      });

      const gTop = gliderEl?.offsetTop || 5;
      gliderHeight =
        gliderEl?.offsetHeight || Math.max(30, cachedDockHeight - gTop * 2);
      baseGliderWidth = st.width || cachedSlots[0]?.width || 60;
      if (gliderEl && baseGliderWidth > 0) {
        gliderEl.style.width = `${baseGliderWidth}px`;
      }
    };

    const flushFrame = (ts: number) => {
      rafId = 0;
      const gliderEl = gliderRef.current;
      const gliderBodyEl = gliderBodyRef.current;
      if (!st.scrubbing || !gliderEl || !gliderBodyEl || !cachedSlots.length) {
        return;
      }

      const now = ts || performance.now();
      const dt = lastFrameTs
        ? Math.min(42, Math.max(5, now - lastFrameTs))
        : 16.67;
      lastFrameTs = now;

      const targetRelX = (latestX - cachedRectLeft) * cachedScaleX;
      const targetRelY = (latestY - cachedRectTop) * cachedScaleY;
      const alpha = 1 - Math.pow(1 - 0.42, dt / 16.67);
      const prevSmoothX = smoothRelX;
      smoothRelX += (targetRelX - smoothRelX) * alpha;
      smoothRelY += (targetRelY - smoothRelY) * alpha;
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

      if (!focusedSlot) {
        nearest.el.classList.add("scrub-focus");
        focusedSlot = nearest;
        if (nearest.to && !nearest.external) preloadRoute(nearest.to);
      } else if (nearest !== focusedSlot) {
        const curDist = Math.abs(smoothRelX - focusedSlot.center);
        if (curDist - bestDist > 4) {
          focusedSlot.el.classList.remove("scrub-focus");
          nearest.el.classList.add("scrub-focus");
          focusedSlot = nearest;
          if (nearest.to && !nearest.external) preloadRoute(nearest.to);
        }
      }

      gliderEl.classList.toggle("is-accent", Boolean(focusedSlot?.isMenu));

      const firstSlot = cachedSlots[0];
      const lastSlot = cachedSlots[cachedSlots.length - 1];

      let refW = nearest.width || baseGliderWidth;
      for (let i = 0; i < cachedSlots.length - 1; i++) {
        const a = cachedSlots[i];
        const b = cachedSlots[i + 1];
        if (smoothRelX >= a.center && smoothRelX <= b.center) {
          const span = Math.max(1, b.center - a.center);
          const t = (smoothRelX - a.center) / span;
          refW = a.width * (1 - t) + b.width * t;
          break;
        }
      }

      // Posisi 100% kontinu mengikuti jari (bebas sleb di tengah-tengah antar menu)
      let baseCenterX = smoothRelX;
      let edgeSquishX = 0;
      let edgeSquishY = 0;
      let tugX = 0;
      let tugY = 0;
      let tugStretchX = 0;
      let tugStretchY = 0;
      let gliderY = 0;
      let originX = "center";
      let originY = "bottom";

      if (firstSlot && lastSlot) {
        const overLeft = firstSlot.center - smoothRelX;
        const overRight = smoothRelX - lastSlot.center;

        if (overLeft > 0) {
          edgeSquishX = Math.min(0.2, Math.tanh(overLeft / 60) * 0.2);
          const effW = refW * (1 - edgeSquishX);
          const wallGap = Math.max(2, firstSlot.left - 1);
          const maxShift = wallGap + (refW - effW) * 0.5;
          baseCenterX = firstSlot.center - rubber(overLeft, maxShift);

          tugX = -rubber(overLeft, 9);
          tugStretchX = Math.min(0.03, Math.tanh(overLeft / 90) * 0.03);
          originX = "right";
        } else if (overRight > 0) {
          edgeSquishX = Math.min(0.2, Math.tanh(overRight / 60) * 0.2);
          const effW = refW * (1 - edgeSquishX);
          const rightWallGap = Math.max(
            2,
            cachedDockWidth - (lastSlot.left + lastSlot.width) - 1,
          );
          const maxShift = rightWallGap + (refW - effW) * 0.5;
          baseCenterX = lastSlot.center + rubber(overRight, maxShift);

          tugX = rubber(overRight, 9);
          tugStretchX = Math.min(0.03, Math.tanh(overRight / 90) * 0.03);
          originX = "left";
        }
      }

      // Rubber-band vertikal saat ditarik ke atas (dan subtle ke bawah)
      const overUp = cachedDockHeight * 0.25 - smoothRelY;
      const overDown = smoothRelY - cachedDockHeight * 0.85;

      if (overUp > 0) {
        edgeSquishY = Math.min(0.14, Math.tanh(overUp / 65) * 0.14);
        gliderY = -rubber(overUp, 4.5);
        tugY = -rubber(overUp, 11);
        tugStretchY = Math.min(0.065, Math.tanh(overUp / 85) * 0.065);
        originY = "bottom";
      } else if (overDown > 0) {
        edgeSquishY = Math.min(0.08, Math.tanh(overDown / 65) * 0.08);
        gliderY = rubber(overDown, 2.5);
        tugY = rubber(overDown, 3.5);
        tugStretchY = Math.min(0.025, Math.tanh(overDown / 85) * 0.025);
        originY = "top";
      }

      if (Math.abs(tugX) > 0.05 || Math.abs(tugY) > 0.05) {
        const dockSx = baseDockSx * (1 + tugStretchX - tugStretchY * 0.38);
        const dockSy = baseDockSy * (1 - tugStretchX * 0.48 + tugStretchY);
        const finalTy = baseDockTy + tugY;
        dockEl.classList.add("is-edge-tug");
        dockEl.style.transformOrigin = `${originX} ${originY}`;
        dockEl.style.transform = `translate3d(${tugX.toFixed(2)}px, ${finalTy.toFixed(2)}px, 0) scale3d(${dockSx.toFixed(4)}, ${dockSy.toFixed(4)}, 1)`;
      } else if (dockEl.classList.contains("is-edge-tug")) {
        resetEdgeTug();
      }

      const velStretch =
        Math.min(0.12, Math.abs(smoothVx + latestVx * 0.35) * 0.068) *
        (1 - edgeSquishX * 3);

      const targetW =
        refW * (1 - edgeSquishX) * (1 + edgeSquishY * 0.42) * (1 + velStretch);
      const targetH =
        gliderHeight *
        (1 + edgeSquishX * 0.5) *
        (1 - edgeSquishY * 0.72) *
        (1 - velStretch * 0.34);

      const sx = baseGliderWidth > 0 ? targetW / baseGliderWidth : 1;
      const sy = gliderHeight > 0 ? targetH / gliderHeight : 1;
      const tx = baseCenterX - baseGliderWidth * 0.5;

      currentCenter = baseCenterX;
      currentY = gliderY;

      gliderEl.style.opacity = "1";
      gliderEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${gliderY.toFixed(2)}px, 0)`;
      gliderBodyEl.style.transform = `scale3d(${(sx * 1.03).toFixed(3)}, ${(sy * 1.03).toFixed(3)}, 1)`;

      if (
        Math.abs(targetRelX - smoothRelX) > 0.3 ||
        Math.abs(targetRelY - smoothRelY) > 0.3 ||
        Math.abs(smoothVx) > 0.015
      ) {
        rafId = requestAnimationFrame(flushFrame);
      }
    };

    const scheduleFrame = () => {
      if (!rafId) rafId = requestAnimationFrame(flushFrame);
    };

    const enterScrub = (clientX: number, clientY: number) => {
      if (st.scrubbing) return;
      if (!cachedSlots.length) snapshotGeometry();
      const gliderEl = gliderRef.current;
      if (!gliderEl || !cachedSlots.length) return;

      st.scrubbing = true;
      latestX = clientX;
      latestY = clientY;
      latestVx = 0;
      smoothVx = 0;
      currentY = 0;
      lastFrameTs = 0;
      window.clearTimeout(st.glideTimer);

      const fingerRelX = (clientX - cachedRectLeft) * cachedScaleX;
      if (st.ready && st.width > 0) {
        const activeCenter = st.left + st.width * 0.5;
        smoothRelX = activeCenter * 0.52 + fingerRelX * 0.48;
      } else {
        smoothRelX = fingerRelX;
      }
      smoothRelY = cachedDockHeight * 0.5;

      dockEl.classList.add("is-scrub-mode", "glider-ready");
      gliderEl.classList.remove("is-gliding");
      gliderEl.classList.add("is-scrubbing");

      if (activePointerId !== null) {
        try {
          dockEl.setPointerCapture(activePointerId);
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
        if (dockEl.hasPointerCapture(pid)) dockEl.releasePointerCapture(pid);
      } catch {
        // Abaikan
      }

      focusedSlot?.el.classList.remove("scrub-focus");
      dockEl.classList.remove("is-scrub-mode");
      resetEdgeTug();

      const chosen = !cancelled ? focusedSlot : null;
      focusedSlot = null;

      const gliderEl = gliderRef.current;
      const gliderBodyEl = gliderBodyRef.current;
      if (!gliderEl || !gliderBodyEl) return;

      if (!chosen) {
        gliderEl.classList.remove("is-scrubbing");
        gliderBodyEl.style.transform = "";
        syncGlider(true);
        return;
      }

      const startSettleLeft = currentCenter - chosen.width * 0.5;
      gliderEl.style.width = `${chosen.width}px`;
      gliderEl.style.transform = `translate3d(${startSettleLeft.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
      gliderEl.style.opacity = "1";
      gliderEl.classList.toggle("is-accent", chosen.isMenu);

      requestAnimationFrame(() => {
        gliderEl.classList.remove("is-scrubbing");
        gliderBodyEl.style.transform = "";
        gliderEl.style.transform = `translate3d(${chosen.left}px, 0, 0)`;
      });

      st.left = chosen.left;
      st.width = chosen.width;
      st.key = chosen.key;
      st.ready = true;

      if (chosen.isMenu) {
        onToggleMenu();
        return;
      }

      onCloseMenu();
      if (chosen.to) {
        if (chosen.external) {
          window.open(chosen.to, "_blank", "noopener,noreferrer");
          syncGlider(true);
        } else if (chosen.key === activeTabKey) {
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
      startY = e.clientY;
      lastX = e.clientX;
      latestX = e.clientX;
      latestY = e.clientY;
      latestVx = 0;
      lastTime = performance.now();
      focusedSlot = null;
      dockEl.style.transformOrigin = "";
      snapshotGeometry();

      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        if (activePointerId !== null) enterScrub(latestX, latestY);
      }, 115);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      latestVx = ((e.clientX - lastX) * cachedScaleX) / dt;
      lastX = e.clientX;
      latestX = e.clientX;
      latestY = e.clientY;
      lastTime = now;

      if (
        !st.scrubbing &&
        (Math.abs(e.clientX - startX) > 6 || Math.abs(e.clientY - startY) > 7)
      ) {
        window.clearTimeout(holdTimer);
        enterScrub(e.clientX, e.clientY);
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

    dockEl.addEventListener("pointerdown", onPointerDown);
    dockEl.addEventListener("pointermove", onPointerMove, { passive: true });
    dockEl.addEventListener("pointerup", onPointerUp, { passive: true });
    dockEl.addEventListener("pointercancel", onPointerCancel, { passive: true });
    dockEl.addEventListener("click", onClickCapture, true);

    return () => {
      window.clearTimeout(holdTimer);
      if (rafId) cancelAnimationFrame(rafId);
      dockEl.removeEventListener("pointerdown", onPointerDown);
      dockEl.removeEventListener("pointermove", onPointerMove);
      dockEl.removeEventListener("pointerup", onPointerUp);
      dockEl.removeEventListener("pointercancel", onPointerCancel);
      dockEl.removeEventListener("click", onClickCapture, true);
    };
  }, [activeTabKey, navigate, onCloseMenu, onToggleMenu, syncGlider]);

  return (
    <nav
      aria-label="Navigasi bawah cepat"
      className="osis-cmd-wrap lg:hidden print:hidden"
    >
      <div ref={dockRef} className="osis-cmd-dock">
        {/* Gliding Pill (100% GPU transform) */}
        <div ref={gliderRef} className="osis-cmd-glider" aria-hidden="true">
          <span ref={gliderBodyRef} className="osis-cmd-glider-body" />
        </div>

        {quickTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = !mobileOpen && tab.key === activeTabKey;
          if (tab.external) {
            return (
              <a
                key={tab.key}
                href={tab.to}
                target="_blank"
                rel="noreferrer"
                title={tab.label}
                aria-label={tab.label}
                data-cmd-key={tab.key}
                data-cmd-to={tab.to}
                data-cmd-ext="1"
                onClick={() => onCloseMenu()}
                className="osis-cmd-tab"
              >
                <Icon className="osis-cmd-ico" strokeWidth={2.45} />
                <span className="osis-cmd-lbl">{tab.shortLabel}</span>
              </a>
            );
          }
          return (
            <Link
              key={tab.key}
              to={tab.to}
              title={tab.label}
              aria-label={tab.label}
              aria-current={isActive ? "page" : undefined}
              data-cmd-key={tab.key}
              data-cmd-to={tab.to}
              onMouseEnter={() => preloadRoute(tab.to)}
              onPointerDown={() => preloadRoute(tab.to)}
              onClick={(e) => {
                onCloseMenu();
                if (tab.key === activeTabKey) {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
              className={cn("osis-cmd-tab", isActive && "active")}
            >
              <Icon className="osis-cmd-ico" strokeWidth={2.45} />
              <span className="osis-cmd-lbl">{tab.shortLabel}</span>
            </Link>
          );
        })}

        <span className="osis-cmd-sep" aria-hidden="true" />

        <button
          type="button"
          data-cmd-key="__menu__"
          onClick={onToggleMenu}
          aria-expanded={mobileOpen}
          aria-label={
            mobileOpen
              ? "Tutup daftar menu"
              : isInExtra && currentMod
                ? `Menu lainnya (sedang di ${currentMod.label})`
                : "Buka semua menu OSIS"
          }
          title={mobileOpen ? "Tutup menu" : "Semua menu OSIS"}
          className={cn(
            "osis-cmd-menu",
            mobileOpen && "is-open",
            !mobileOpen && isInExtra && "is-extra",
          )}
        >
          <MenuIcon className="osis-cmd-ico" strokeWidth={2.5} />
          <span className="osis-cmd-menu-lbl">{menuLabel}</span>
        </button>
      </div>
    </nav>
  );
}
