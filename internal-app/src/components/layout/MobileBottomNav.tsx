import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Grip, LayoutGrid, X, type LucideIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import {
  DASHBOARD_ITEM,
  SIDEBAR_MODULES,
  findModuleByPath,
  type MenuItemDef,
} from "@/lib/menu";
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
}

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
 * Compact Inverted Command Pill (khusus portal internal OSIS):
 * - Expanded (puncak / scroll ke atas): dock gelap 58px dengan ikon + label
 * - Compact (scroll ke bawah): morph halus jadi kapsul 46px ikon saja
 * - Isi otomatis: Dashboard + 4 Menu Favorit teratas user (sinkron DB)
 * - Gliding Pill + Hold-Scrub 60fps: tekan tahan (~115ms) atau langsung geser jari
 *   sepanjang dock, pill meluncur elastis dengan velocity squash-stretch & edge rubber-band!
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

  const dockRef = React.useRef<HTMLDivElement>(null);
  const gliderRef = React.useRef<HTMLDivElement>(null);
  const gliderBodyRef = React.useRef<HTMLSpanElement>(null);

  const [isCompact, setIsCompact] = React.useState(false);

  const glideStateRef = React.useRef({
    ready: false,
    scrubbing: false,
    left: 0,
    width: 0,
    key: "",
    glideTimer: 0,
  });

  const quickTabs = React.useMemo<QuickTab[]>(() => {
    const available = SIDEBAR_MODULES.filter((m) => !m.superOnly || isSuper);
    const favMods = menuFavorit
      .filter((id) => id !== "index")
      .map((id) => available.find((m) => m.id === id))
      .filter((m): m is MenuItemDef => Boolean(m))
      .slice(0, 4);

    const mods: MenuItemDef[] = [DASHBOARD_ITEM, ...favMods];
    return mods.map((m) => ({
      key: m.id,
      to: m.path,
      label: m.label,
      shortLabel: getShortLabel(m.id, m.label),
      icon: m.icon,
    }));
  }, [menuFavorit, isSuper]);

  const cleanPath =
    location.pathname === "/" ? "/" : location.pathname.replace(/\/+$/, "");

  const activeTabKey = React.useMemo(() => {
    const found = quickTabs.find((t) => t.to === cleanPath);
    return found ? found.key : "";
  }, [quickTabs, cleanPath]);

  const isInExtra = activeTabKey === "";
  const activeSlotKey = mobileOpen || isInExtra ? "__menu__" : activeTabKey;
  const currentMod = findModuleByPath(cleanPath);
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

  const compactActive = isCompact && !mobileOpen;

  // Posisikan gliding pill tepat di slot aktif (termasuk segmen Menu saat ekstra/drawer terbuka)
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

      if (targetEl && targetEl.offsetWidth > 0) {
        const destLeft = targetEl.offsetLeft;
        const destWidth = targetEl.offsetWidth;
        const moved = st.ready && Math.abs(destLeft - st.left) > 2;
        const isAccent = activeSlotKey === "__menu__";

        dock.classList.add("glider-ready");
        glider.classList.toggle("is-accent", isAccent);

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
          }, 420);
        }

        st.ready = true;
        st.left = destLeft;
        st.width = destWidth;
        st.key = activeSlotKey;
      }
    },
    [activeSlotKey],
  );

  const syncGliderRef = React.useRef(syncGlider);
  syncGliderRef.current = syncGlider;

  // Sync glider setiap rute, drawer, atau daftar tab favorit berubah
  React.useLayoutEffect(() => {
    syncGlider(glideStateRef.current.ready);
  }, [syncGlider, quickTabs]);

  // Saat dock benar-benar morph compact <-> expanded, tracking 60fps sepanjang durasi
  // transisi (430ms) biar glider nempel presisi tanpa mengganggu glide saat klik tab
  const prevCompactRef = React.useRef(compactActive);
  React.useEffect(() => {
    if (prevCompactRef.current === compactActive) return;
    prevCompactRef.current = compactActive;

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (!glideStateRef.current.scrubbing) {
        syncGliderRef.current(false);
      }
      if (now - start < 430) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [compactActive]);

  // ResizeObserver & window resize biar selalu pas saat orientasi layar berubah
  React.useEffect(() => {
    const dock = dockRef.current;
    const onResize = () => syncGlider(false);
    window.addEventListener("resize", onResize);

    let ro: ResizeObserver | null = null;
    if (dock && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        if (!glideStateRef.current.scrubbing) syncGlider(false);
      });
      ro.observe(dock);
    }

    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [syncGlider]);

  // Pindah halaman atau buka drawer selalu tampilkan navbar lengkap (dengan label)
  React.useEffect(() => {
    setIsCompact(false);
  }, [cleanPath, mobileOpen]);

  // Smooth morph: scroll ke bawah -> compact (ikon saja); scroll ke atas / puncak -> tampil label
  React.useEffect(() => {
    let lastWinY = Math.max(
      0,
      window.scrollY || document.documentElement.scrollTop || 0,
    );
    let winAccum = 0;
    let winDir = 0;
    let rafId = 0;

    const paneState = new WeakMap<
      Element,
      { lastY: number; accum: number; dir: number }
    >();

    const evaluate = (
      y: number,
      maxY: number,
      prevY: number,
      prevAccum: number,
      prevDir: number,
    ) => {
      const clampedY = Math.max(0, y);
      if (clampedY <= 24) {
        setIsCompact(false);
        return { lastY: clampedY, accum: 0, dir: 0 };
      }

      const dy = clampedY - prevY;
      if (Math.abs(dy) < 0.5) {
        return { lastY: clampedY, accum: prevAccum, dir: prevDir };
      }

      const dir = dy > 0 ? 1 : -1;
      const accum = dir === prevDir ? prevAccum + Math.abs(dy) : Math.abs(dy);

      if (!glideStateRef.current.scrubbing && !mobileOpen) {
        if (dir === 1 && clampedY > 56 && accum >= 18) {
          setIsCompact(true);
        } else if (dir === -1) {
          const nearBottom = maxY > 0 && clampedY >= maxY - 4;
          const upThreshold = nearBottom ? 36 : 14;
          if (accum >= upThreshold) {
            setIsCompact(false);
          }
        }
      }

      return { lastY: clampedY, accum, dir };
    };

    const onWindowScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const docEl = document.documentElement;
        const curY = window.scrollY || docEl.scrollTop || 0;
        const maxY = Math.max(0, docEl.scrollHeight - window.innerHeight);
        const next = evaluate(curY, maxY, lastWinY, winAccum, winDir);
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
      const maxY = Math.max(0, tgt.scrollHeight - tgt.clientHeight);
      const st = paneState.get(tgt) || { lastY: curY, accum: 0, dir: 0 };
      paneState.set(tgt, evaluate(curY, maxY, st.lastY, st.accum, st.dir));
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
  }, [mobileOpen, cleanPath]);

  // Hold-Scrub 60fps + Velocity Squash-Stretch + Edge Rubber-Band (ala navbar lama)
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

    let cachedDockLeft = 0;
    let cachedDockTop = 0;
    let cachedDockWidth = 0;
    let cachedDockHeight = 58;
    let baseGliderWidth = 64;
    let gliderHeight = 44;

    interface SlotGeo {
      el: HTMLElement;
      key: string;
      to: string;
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
      const rect = dockEl.getBoundingClientRect();
      cachedDockLeft = rect.left + (dockEl.clientLeft || 0);
      cachedDockTop = rect.top + (dockEl.clientTop || 0);
      cachedDockWidth = dockEl.clientWidth || rect.width;
      cachedDockHeight = dockEl.clientHeight || rect.height;
      const dockH = cachedDockHeight;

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
          left,
          width,
          center: left + width * 0.5,
          isMenu: key === "__menu__",
        };
      });

      const gTop = gliderEl?.offsetTop || 5;
      gliderHeight = gliderEl?.offsetHeight || Math.max(30, dockH - gTop * 2);
      baseGliderWidth = st.width || cachedSlots[0]?.width || 64;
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

      const targetRelX = latestX - cachedDockLeft;
      const targetRelY = latestY - cachedDockTop;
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

      // Hysteresis tipis (4px) khusus fokus label biar gak kedip saat jari diam tepat di tengah
      if (!focusedSlot) {
        nearest.el.classList.add("scrub-focus");
        focusedSlot = nearest;
        if (nearest.to) preloadRoute(nearest.to);
      } else if (nearest !== focusedSlot) {
        const curDist = Math.abs(smoothRelX - focusedSlot.center);
        if (curDist - bestDist > 4) {
          focusedSlot.el.classList.remove("scrub-focus");
          nearest.el.classList.add("scrub-focus");
          focusedSlot = nearest;
          if (nearest.to) preloadRoute(nearest.to);
        }
      }

      // Pill berubah aksen merah halus saat meluncur ke segmen Menu di kanan
      gliderEl.classList.toggle("is-accent", Boolean(focusedSlot?.isMenu));

      const firstSlot = cachedSlots[0];
      const lastSlot = cachedSlots[cachedSlots.length - 1];

      // Interpolasi kontinu lebar pill di antara 2 slot yang mengapit (nol loncatan 1px)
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

      // Posisi 100% kontinu mengikuti jari (bisa berhenti mulus di tengah-tengah antara 2 menu)
      let baseCenterX = smoothRelX;
      let edgeSquishX = 0;
      let edgeSquishY = 0;
      let tugX = 0;
      let tugY = 0;
      let tugStretchX = 0;
      let tugStretchY = 0;
      let gliderY = 0;
      let originX = "center";
      let originY = "center";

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
        const dockSx = 1 + tugStretchX - tugStretchY * 0.38;
        const dockSy = 1 - tugStretchX * 0.48 + tugStretchY;
        dockEl.classList.add("is-edge-tug");
        dockEl.style.transformOrigin = `${originX} ${originY}`;
        dockEl.style.transform = `translate3d(${tugX.toFixed(2)}px, ${tugY.toFixed(2)}px, 0) scale3d(${dockSx.toFixed(4)}, ${dockSy.toFixed(4)}, 1)`;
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

      const fingerRelX = clientX - cachedDockLeft;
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

      // Elastic settle dari posisi jari terakhir ke posisi slot tujuan
      const startSettleLeft = currentCenter - chosen.width * 0.5;
      gliderEl.style.width = `${chosen.width}px`;
      gliderEl.style.transform = `translate3d(${startSettleLeft.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
      gliderEl.style.opacity = "1";
      gliderEl.classList.toggle("is-accent", chosen.isMenu);
      void gliderEl.offsetWidth;

      gliderEl.classList.remove("is-scrubbing");
      gliderBodyEl.style.transform = "";
      gliderEl.style.transform = `translate3d(${chosen.left}px, 0, 0)`;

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
      latestVx = (e.clientX - lastX) / dt;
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
      <div
        ref={dockRef}
        className={cn("osis-cmd-dock", compactActive && "is-compact")}
      >
        {/* Gliding Pill (meluncur 60fps saat klik maupun tekan-geser) */}
        <div ref={gliderRef} className="osis-cmd-glider" aria-hidden="true">
          <span ref={gliderBodyRef} className="osis-cmd-glider-body" />
        </div>

        {quickTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = !mobileOpen && tab.key === activeTabKey;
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
