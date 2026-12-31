import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { APP_CONFIG } from "@/lib/config";
import { smoothScrollToTop } from "@/lib/smooth-scroll";
import { cekOk, supabase } from "@/lib/supabase";

export interface BottomNavItem {
  route?: string;
  href?: string;
  label: string;
  icon: string;
  sub?: string;
  short?: string;
}

export interface BottomNavConfig {
  tabs: BottomNavItem[];
  sheet: BottomNavItem[];
}

export const ALL_PUBLIC_ROUTES: Array<{ route: string; label: string; icon: string }> = [
  { route: "home", label: "Home", icon: "fa-solid fa-house" },
  { route: "sekbid", label: "Sekbid", icon: "fa-solid fa-folder-open" },
  { route: "galeri", label: "Galeri", icon: "fa-solid fa-images" },
  { route: "kontak", label: "Kontak", icon: "fa-solid fa-phone" },
  { route: "informasi", label: "Informasi", icon: "fa-solid fa-bullhorn" },
  { route: "pengurus", label: "Pengurus", icon: "fa-solid fa-users" },
  { route: "aspirasi", label: "Aspirasi", icon: "fa-solid fa-comments" },
  { route: "musik", label: "Musik", icon: "fa-solid fa-music" },
  { route: "arsip", label: "Arsip Galeri", icon: "fa-solid fa-box-archive" },
  { route: "pelantikan", label: "Pelantikan", icon: "fa-solid fa-lock" },
];

export const DEFAULT_BOTTOMNAV: BottomNavConfig = {
  tabs: [
    { route: "home", label: "Home", icon: "fa-solid fa-house" },
    { route: "sekbid", label: "Sekbid", icon: "fa-solid fa-folder-open" },
    { route: "galeri", label: "Galeri", icon: "fa-solid fa-images" },
    { route: "kontak", label: "Kontak", icon: "fa-solid fa-phone" },
  ],
  sheet: [
    { route: "informasi", label: "Informasi", sub: "Pengumuman resmi OSIS", icon: "fa-solid fa-bullhorn", short: "Info" },
    { route: "pengurus", label: "Pengurus", sub: "Struktur & biodata", icon: "fa-solid fa-users", short: "Pengurus" },
    { route: "aspirasi", label: "Aspirasi", sub: "Suara siswa Tarpan", icon: "fa-solid fa-comments", short: "Aspirasi" },
    { route: "musik", label: "Musik", sub: "Request lagu sekolah", icon: "fa-solid fa-music", short: "Musik" },
    { route: "arsip", label: "Arsip Galeri", sub: "Semua dokumentasi", icon: "fa-solid fa-box-archive", short: "Arsip" },
  ],
};

const ROUTE_SET = new Set(ALL_PUBLIC_ROUTES.map((r) => r.route));

function pathOfRoute(route: string): string {
  return route === "home" ? "/" : `/${route}`;
}

export function routeFromPathname(pathname: string): string {
  const clean = pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!clean || clean === "index" || clean === "home") return "home";
  return ROUTE_SET.has(clean) ? clean : "home";
}

// Menu lama bisa menyimpan halaman publik sebagai tautan absolut.
function isRetiredLink(href: string): boolean {
  try {
    const url = new URL(href);
    if (url.origin !== window.location.origin && url.origin !== new URL(APP_CONFIG.PUBLIC_SITE_URL).origin) {
      return false;
    }
    const path = url.hash.startsWith("#/") ? url.hash.slice(1).split("?")[0] : url.pathname;
    return /^\/(feed|polling)(\.html)?\/?$/i.test(path);
  } catch {
    return false;
  }
}

export function sanitizeBottomNav(raw: unknown): BottomNavConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_BOTTOMNAV;
  const obj = raw as { tabs?: unknown; sheet?: unknown };
  const usedRoutes = new Set<string>();

  const cleanTabs: BottomNavItem[] = [];
  if (Array.isArray(obj.tabs)) {
    for (const t of obj.tabs) {
      if (!t || typeof t !== "object") continue;
      const it = t as Partial<BottomNavItem>;
      const route = String(it.route || "").trim().toLowerCase();
      if (!ROUTE_SET.has(route) || usedRoutes.has(route)) continue;
      usedRoutes.add(route);
      cleanTabs.push({
        route,
        label: String(it.label || route).trim().slice(0, 20),
        icon: String(it.icon || "fa-solid fa-link").trim().slice(0, 80),
      });
      if (cleanTabs.length >= 4) break;
    }
  }

  const cleanSheet: BottomNavItem[] = [];
  if (Array.isArray(obj.sheet)) {
    for (const s of obj.sheet) {
      if (!s || typeof s !== "object") continue;
      const it = s as Partial<BottomNavItem>;
      const route = String(it.route || "").trim().toLowerCase();
      const href = String(it.href || "").trim();
      if (route && ROUTE_SET.has(route) && !usedRoutes.has(route)) {
        usedRoutes.add(route);
        cleanSheet.push({
          route,
          label: String(it.label || route).trim().slice(0, 20),
          sub: String(it.sub || "").trim().slice(0, 40),
          short: String(it.short || it.label || route).trim().slice(0, 12),
          icon: String(it.icon || "fa-solid fa-link").trim().slice(0, 80),
        });
      } else if (/^(https?:\/\/|mailto:)/i.test(href) && !isRetiredLink(href)) {
        cleanSheet.push({
          href: href.slice(0, 200),
          label: String(it.label || "Tautan").trim().slice(0, 20),
          sub: String(it.sub || "").trim().slice(0, 40),
          short: String(it.short || it.label || "Link").trim().slice(0, 12),
          icon: String(it.icon || "fa-solid fa-link").trim().slice(0, 80),
        });
      }
      if (cleanSheet.length >= 12) break;
    }
  }

  if (cleanTabs.length === 0) return DEFAULT_BOTTOMNAV;
  return { tabs: cleanTabs, sheet: cleanSheet };
}

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, bisa } = useAuth();
  const queryClient = useQueryClient();
  const currentRoute = routeFromPathname(location.pathname);

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [aturOpen, setAturOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<BottomNavConfig>(DEFAULT_BOTTOMNAV);
  const [saving, setSaving] = React.useState(false);
  const [showCoach, setShowCoach] = React.useState(() => {
    try {
      return localStorage.getItem("navMoreOpened") !== "1";
    } catch {
      return false;
    }
  });

  const wrapRef = React.useRef<HTMLDivElement>(null);
  const navRef = React.useRef<HTMLElement>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);
  const pillBodyRef = React.useRef<HTMLSpanElement>(null);
  const compactRef = React.useRef(false);
  const glideRef = React.useRef({
    ready: false,
    scrubbing: false,
    left: 0,
    width: 0,
    timer: 0,
  });

  const setCompactDom = React.useCallback((next: boolean) => {
    if (compactRef.current === next) return;
    compactRef.current = next;
    wrapRef.current?.classList.toggle("is-compact", next);
  }, []);

  const navQuery = useQuery<BottomNavConfig>({
    queryKey: ["bottomnav"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_content")
        .select("nilai")
        .eq("kunci", "bottomnav_menu")
        .maybeSingle();
      if (error || !data?.nilai) return DEFAULT_BOTTOMNAV;
      try {
        return JSON.parse(String(data.nilai)) as BottomNavConfig;
      } catch {
        return DEFAULT_BOTTOMNAV;
      }
    },
    select: sanitizeBottomNav,
    staleTime: 5 * 60_000,
  });

  const cfg = navQuery.data || DEFAULT_BOTTOMNAV;

  const activeSheetItem = cfg.sheet.find((s) => s.route === currentRoute);
  const isInSheet = Boolean(activeSheetItem);

  // Tutup sheet saat rute berubah
  React.useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname]);

  // ESC nutup sheet / editor
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
        setAturOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Geser pill navigasi ala internal-app: GPU translate3d + squash-and-stretch
  const updatePill = React.useCallback(
    (animate = true) => {
      const nav = navRef.current;
      const pill = pillRef.current;
      const st = glideRef.current;
      if (!nav || !pill || st.scrubbing) return;
      const target = !sheetOpen
        ? nav.querySelector<HTMLElement>(`.tab-item[data-route="${currentRoute}"]`)
        : null;
      if (!target || target.offsetWidth <= 0) {
        pill.style.opacity = "0";
        st.ready = false;
        return;
      }
      const destLeft = target.offsetLeft;
      const destWidth = target.offsetWidth;
      const moved = st.ready && Math.abs(destLeft - st.left) > 2;

      nav.classList.add("glider-ready");
      if (!animate) pill.classList.add("no-anim");

      if (Math.abs(destWidth - st.width) > 0.5) {
        pill.style.width = `${destWidth}px`;
      }
      pill.style.transform = `translate3d(${destLeft}px, 0, 0)`;
      pill.style.opacity = "1";

      if (!animate) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => pill.classList.remove("no-anim"));
        });
      } else if (moved) {
        pill.classList.remove("is-gliding");
        requestAnimationFrame(() => pill.classList.add("is-gliding"));
        window.clearTimeout(st.timer);
        st.timer = window.setTimeout(() => pill.classList.remove("is-gliding"), 380);
      }

      st.ready = true;
      st.left = destLeft;
      st.width = destWidth;
    },
    [currentRoute, sheetOpen],
  );

  React.useLayoutEffect(() => {
    updatePill(glideRef.current.ready);
  }, [updatePill, cfg]);

  React.useEffect(() => {
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => updatePill(false), 80);
    };
    window.addEventListener("resize", onResize, { passive: true });
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => updatePill(false));
    }
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(glideRef.current.timer);
      window.removeEventListener("resize", onResize);
    };
  }, [updatePill]);

  // Pindah rute atau buka sheet -> pastikan expanded
  React.useEffect(() => {
    setCompactDom(false);
  }, [currentRoute, sheetOpen, setCompactDom]);

  // Compact-on-scroll GPU transform (identik dengan MobileBottomNav internal-app)
  React.useEffect(() => {
    let lastWinY = Math.max(0, window.scrollY || 0);
    let winAccum = 0;
    let winDir = 0;
    let rafId = 0;

    const onWindowScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const curY = Math.max(0, window.scrollY || 0);
        if (curY <= 24) {
          setCompactDom(false);
          lastWinY = curY;
          winAccum = 0;
          winDir = 0;
          return;
        }
        const dy = curY - lastWinY;
        if (dy > -0.5 && dy < 0.5) return;
        const dir = dy > 0 ? 1 : -1;
        winAccum = dir === winDir ? winAccum + Math.abs(dy) : Math.abs(dy);
        if (!sheetOpen && !glideRef.current.scrubbing) {
          if (dir === 1 && curY > 56 && winAccum >= 20) {
            setCompactDom(true);
          } else if (dir === -1 && winAccum >= 22) {
            setCompactDom(false);
          }
        }
        lastWinY = curY;
        winDir = dir;
      });
    };

    window.addEventListener("scroll", onWindowScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onWindowScroll);
    };
  }, [sheetOpen, setCompactDom]);

  // Hold-Scrub 60fps + 2D Edge Rubber-Band (identik MobileBottomNav internal-app)
  React.useEffect(() => {
    const dockEl = navRef.current;
    if (!dockEl) return;

    const COMPACT_S = 0.8;
    const st = glideRef.current;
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
    let baseDockS = 1;

    interface SlotGeo {
      el: HTMLElement;
      route: string;
      to: string;
      left: number;
      width: number;
      center: number;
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
      const gliderEl = pillRef.current;
      baseDockS = compactRef.current ? COMPACT_S : 1;

      const rect = dockEl.getBoundingClientRect();
      const layoutW = dockEl.offsetWidth || rect.width || 1;
      const layoutH = dockEl.offsetHeight || rect.height || 1;

      cachedScaleX = rect.width > 0 ? layoutW / rect.width : 1;
      cachedScaleY = rect.height > 0 ? layoutH / rect.height : 1;
      cachedRectLeft = rect.left + (dockEl.clientLeft || 0) / cachedScaleX;
      cachedRectTop = rect.top + (dockEl.clientTop || 0) / cachedScaleY;
      cachedDockWidth = dockEl.clientWidth || layoutW;
      cachedDockHeight = dockEl.clientHeight || layoutH;

      cachedSlots = Array.from(dockEl.querySelectorAll<HTMLElement>(".tab-item[data-route]")).map(
        (el) => {
          const left = el.offsetLeft;
          const width = el.offsetWidth;
          const route = el.dataset.route || "home";
          return {
            el,
            route,
            to: pathOfRoute(route),
            left,
            width,
            center: left + width * 0.5,
          };
        },
      );

      const gTop = gliderEl?.offsetTop || 5;
      gliderHeight = gliderEl?.offsetHeight || Math.max(30, cachedDockHeight - gTop * 2);
      baseGliderWidth = st.width || cachedSlots[0]?.width || 60;
      if (gliderEl && baseGliderWidth > 0) {
        gliderEl.style.width = `${baseGliderWidth}px`;
      }
    };

    const flushFrame = (ts: number) => {
      rafId = 0;
      const gliderEl = pillRef.current;
      const gliderBodyEl = pillBodyRef.current;
      if (!st.scrubbing || !gliderEl || !gliderBodyEl || !cachedSlots.length) return;

      const now = ts || performance.now();
      const dt = lastFrameTs ? Math.min(42, Math.max(5, now - lastFrameTs)) : 16.67;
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
      } else if (nearest !== focusedSlot) {
        const curDist = Math.abs(smoothRelX - focusedSlot.center);
        if (curDist - bestDist > 4) {
          focusedSlot.el.classList.remove("scrub-focus");
          nearest.el.classList.add("scrub-focus");
          focusedSlot = nearest;
        }
      }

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

          tugX = -rubber(overLeft, 8);
          tugStretchX = Math.min(0.03, Math.tanh(overLeft / 90) * 0.03);
          originX = "right";
        } else if (overRight > 0) {
          edgeSquishX = Math.min(0.2, Math.tanh(overRight / 60) * 0.2);
          const effW = refW * (1 - edgeSquishX);
          const rightWallGap = Math.max(2, cachedDockWidth - (lastSlot.left + lastSlot.width) - 1);
          const maxShift = rightWallGap + (refW - effW) * 0.5;
          baseCenterX = lastSlot.center + rubber(overRight, maxShift);

          tugX = rubber(overRight, 8);
          tugStretchX = Math.min(0.03, Math.tanh(overRight / 90) * 0.03);
          originX = "left";
        }
      }

      const overUp = cachedDockHeight * 0.25 - smoothRelY;
      const overDown = smoothRelY - cachedDockHeight * 0.85;

      if (overUp > 0) {
        edgeSquishY = Math.min(0.14, Math.tanh(overUp / 65) * 0.14);
        gliderY = -rubber(overUp, 4.5);
        tugY = -rubber(overUp, 9);
        tugStretchY = Math.min(0.055, Math.tanh(overUp / 85) * 0.055);
        originY = "bottom";
      } else if (overDown > 0) {
        edgeSquishY = Math.min(0.08, Math.tanh(overDown / 65) * 0.08);
        gliderY = rubber(overDown, 2.5);
        tugY = rubber(overDown, 3);
        tugStretchY = Math.min(0.02, Math.tanh(overDown / 85) * 0.02);
        originY = "top";
      }

      if (Math.abs(tugX) > 0.05 || Math.abs(tugY) > 0.05) {
        const inv = baseDockS > 0 ? 1 / baseDockS : 1;
        const dockSx = 1 + tugStretchX - tugStretchY * 0.38;
        const dockSy = 1 - tugStretchX * 0.48 + tugStretchY;
        dockEl.classList.add("is-edge-tug");
        dockEl.style.transformOrigin = `${originX} ${originY}`;
        dockEl.style.transform = `translate3d(${(tugX * inv).toFixed(2)}px, ${(tugY * inv).toFixed(2)}px, 0) scale3d(${dockSx.toFixed(4)}, ${dockSy.toFixed(4)}, 1)`;
      } else if (dockEl.classList.contains("is-edge-tug")) {
        resetEdgeTug();
      }

      const velStretch =
        Math.min(0.12, Math.abs(smoothVx + latestVx * 0.35) * 0.068) * (1 - edgeSquishX * 3);

      const targetW = refW * (1 - edgeSquishX) * (1 + edgeSquishY * 0.42) * (1 + velStretch);
      const targetH =
        gliderHeight * (1 + edgeSquishX * 0.5) * (1 - edgeSquishY * 0.72) * (1 - velStretch * 0.34);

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
      const gliderEl = pillRef.current;
      if (!gliderEl || !cachedSlots.length) return;

      st.scrubbing = true;
      latestX = clientX;
      latestY = clientY;
      latestVx = 0;
      smoothVx = 0;
      currentY = 0;
      lastFrameTs = 0;
      window.clearTimeout(st.timer);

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

      const gliderEl = pillRef.current;
      const gliderBodyEl = pillBodyRef.current;
      if (!gliderEl || !gliderBodyEl) return;

      if (!chosen) {
        gliderEl.classList.remove("is-scrubbing");
        gliderBodyEl.style.transform = "";
        updatePill(true);
        return;
      }

      const startSettleLeft = currentCenter - chosen.width * 0.5;
      gliderEl.style.width = `${chosen.width}px`;
      gliderEl.style.transform = `translate3d(${startSettleLeft.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
      gliderEl.style.opacity = "1";

      requestAnimationFrame(() => {
        gliderEl.classList.remove("is-scrubbing");
        gliderBodyEl.style.transform = "";
        gliderEl.style.transform = `translate3d(${chosen.left}px, 0, 0)`;
      });

      st.left = chosen.left;
      st.width = chosen.width;
      st.ready = true;

      setSheetOpen(false);
      if (chosen.route === currentRoute) {
        smoothScrollToTop();
      } else {
        navigate(chosen.to);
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
  }, [currentRoute, navigate, updatePill]);

  React.useEffect(() => {
    const onOpenMore = () => {
      setSheetOpen(true);
      if (showCoach) {
        setShowCoach(false);
        try {
          localStorage.setItem("navMoreOpened", "1");
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("osis:open-more-sheet", onOpenMore);
    return () => window.removeEventListener("osis:open-more-sheet", onOpenMore);
  }, [showCoach]);

  const toggleSheet = () => {
    setSheetOpen((v) => {
      const next = !v;
      if (next && showCoach) {
        setShowCoach(false);
        try {
          localStorage.setItem("navMoreOpened", "1");
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const canAtur = bisa("site");

  const openAtur = () => {
    setDraft(JSON.parse(JSON.stringify(cfg)) as BottomNavConfig);
    setSheetOpen(false);
    setAturOpen(true);
  };

  const moveItem = (
    listKey: "tabs" | "sheet",
    idx: number,
    dir: -1 | 1,
  ) => {
    setDraft((prev) => {
      const arr = [...prev[listKey]];
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return prev;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...prev, [listKey]: arr };
    });
  };

  const swapSection = (from: "tabs" | "sheet", idx: number) => {
    setDraft((prev) => {
      if (from === "tabs") {
        if (prev.tabs.length <= 1) {
          toast.error("Minimal 1 tab di bar bawah");
          return prev;
        }
        const item = prev.tabs[idx];
        return {
          tabs: prev.tabs.filter((_, i) => i !== idx),
          sheet: [...prev.sheet, { ...item, short: item.label.slice(0, 12) }],
        };
      } else {
        const item = prev.sheet[idx];
        if (!item.route) {
          toast.error("Tautan eksternal hanya boleh di Menu Lainnya");
          return prev;
        }
        if (prev.tabs.length >= 4) {
          toast.error("Maksimal 4 tab di bar bawah");
          return prev;
        }
        return {
          tabs: [...prev.tabs, { route: item.route, label: item.label, icon: item.icon }],
          sheet: prev.sheet.filter((_, i) => i !== idx),
        };
      }
    });
  };

  const saveAtur = async () => {
    if (!user || user.mode !== "osis") return;
    setSaving(true);
    try {
      const clean = sanitizeBottomNav(draft);
      const { data, error } = await supabase.rpc("simpan_bottomnav", {
        p_user_id: user.id,
        p_menu: clean,
      });
      if (error) throw error;
      cekOk(data);
      queryClient.setQueryData(["bottomnav"], clean);
      setAturOpen(false);
      toast.success("Navigasi bawah disimpan!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan navigasi");
    } finally {
      setSaving(false);
    }
  };

  const centerIcon = sheetOpen
    ? "fa-solid fa-xmark"
    : activeSheetItem?.icon || "fa-solid fa-table-cells-large";
  const centerLabel = activeSheetItem
    ? activeSheetItem.short || activeSheetItem.label
    : "Menu Lain";

  return (
    <>
      <div ref={wrapRef} className="bottom-dock-wrap">
        <nav ref={navRef} className="bottom-nav" id="bottomNav" aria-label="Navigasi utama">
          <span ref={pillRef} className="nav-pill" id="navPill" aria-hidden="true">
            <span ref={pillBodyRef} className="nav-pill-body" />
          </span>

          {cfg.tabs.map((t) => {
            const isActive = !sheetOpen && currentRoute === t.route;
            return (
              <Link
                key={t.route}
                to={pathOfRoute(t.route || "home")}
                className={`tab-item${isActive ? " active" : ""}`}
                data-route={t.route}
                aria-current={isActive ? "page" : undefined}
                onClick={(e) => {
                  setSheetOpen(false);
                  if (currentRoute === t.route) {
                    e.preventDefault();
                    smoothScrollToTop();
                  }
                }}
              >
                <span className="ico">
                  <i className={t.icon} />
                </span>
                <span className="tab-lbl">{t.label}</span>
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          className={`nav-more-btn${sheetOpen ? " open" : ""}${isInSheet ? " is-in-sheet" : ""}`}
          id="navMoreBtn"
          onClick={toggleSheet}
          aria-label={centerLabel}
          title={centerLabel}
          aria-expanded={sheetOpen}
          aria-controls="navSheet"
        >
          <i className={centerIcon} id="navMoreIcon" />
          <span className="nav-more-lbl">{sheetOpen ? "Tutup" : centerLabel}</span>
          <span className="nav-more-dot" id="navMoreDot" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`nav-sheet-backdrop${sheetOpen ? " open" : ""}`}
        id="navSheetBackdrop"
        onClick={() => setSheetOpen(false)}
      />

      <div
        className={`nav-sheet${sheetOpen ? " open" : ""}`}
        id="navSheet"
        role="dialog"
        aria-modal="true"
        aria-label="Menu lainnya"
      >
        <div className="nav-sheet-handle" aria-hidden="true" />
        <div className="nav-sheet-head">
          <b>Menu Lainnya</b>
          {canAtur && (
            <button
              type="button"
              id="navAturBtn"
              className="nav-sheet-gear"
              title="Atur susunan navigasi"
              onClick={openAtur}
            >
              <i className="fa-solid fa-gear" />
            </button>
          )}
          <button
            type="button"
            className="nav-sheet-close"
            onClick={() => setSheetOpen(false)}
            aria-label="Tutup menu"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="nav-sheet-grid">
          {cfg.sheet.map((s, idx) =>
            s.href ? (
              <a
                key={`ext-${idx}`}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="nav-sheet-item"
                onClick={() => setSheetOpen(false)}
              >
                <span className="nsi-ico">
                  <i className={s.icon} />
                </span>
                <span className="nsi-text">
                  <b>{s.label}</b>
                  {s.sub && <small>{s.sub}</small>}
                </span>
              </a>
            ) : (
              <Link
                key={s.route}
                to={pathOfRoute(s.route || "home")}
                className={`nav-sheet-item${currentRoute === s.route ? " active" : ""}`}
                data-route={s.route}
                data-short={s.short || s.label}
                onClick={() => setSheetOpen(false)}
              >
                <span className="nsi-ico">
                  <i className={s.icon} />
                </span>
                <span className="nsi-text">
                  <b>{s.label}</b>
                  {s.sub && <small>{s.sub}</small>}
                </span>
              </Link>
            ),
          )}
        </div>
      </div>

      {/* Modal Editor Navigasi (NavAtur — hak "site") */}
      {aturOpen && (
        <div
          className="prestasi-form-overlay active"
          id="navAturOverlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAturOpen(false);
          }}
        >
          <div className="prestasi-form-box" style={{ maxWidth: 540, maxHeight: "90vh", overflowY: "auto" }}>
            <div className="form-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <i className="fa-solid fa-sliders" /> Atur Navigasi Bawah
              </span>
              <button type="button" className="icon-btn" onClick={() => setAturOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="field">
              <label>Bar Bawah (1–4 tab)</label>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {draft.tabs.map((it, i) => (
                  <div
                    key={it.route}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px",
                      border: "2px solid var(--bd)",
                      borderRadius: 12,
                      background: "var(--paper)",
                    }}
                  >
                    <i className={it.icon} />
                    <b style={{ flex: 1, fontSize: "0.85rem" }}>{it.label}</b>
                    <button type="button" className="btn btn-white btn-sm" onClick={() => moveItem("tabs", i, -1)} disabled={i === 0}>
                      <i className="fa-solid fa-arrow-up" />
                    </button>
                    <button type="button" className="btn btn-white btn-sm" onClick={() => moveItem("tabs", i, 1)} disabled={i === draft.tabs.length - 1}>
                      <i className="fa-solid fa-arrow-down" />
                    </button>
                    <button type="button" className="btn btn-white btn-sm" onClick={() => swapSection("tabs", i)} title="Pindah ke Menu Lainnya">
                      <i className="fa-solid fa-arrow-right-from-bracket" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label>Menu Lainnya (Sheet)</label>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {draft.sheet.map((it, i) => (
                  <div
                    key={it.route || it.href || i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px",
                      border: "2px solid var(--line)",
                      borderRadius: 12,
                      background: "var(--paper)",
                    }}
                  >
                    <i className={it.icon} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ fontSize: "0.85rem", display: "block" }}>{it.label}</b>
                      {it.sub && <small style={{ color: "var(--gray)", fontSize: "0.72rem" }}>{it.sub}</small>}
                    </div>
                    <button type="button" className="btn btn-white btn-sm" onClick={() => moveItem("sheet", i, -1)} disabled={i === 0}>
                      <i className="fa-solid fa-arrow-up" />
                    </button>
                    <button type="button" className="btn btn-white btn-sm" onClick={() => moveItem("sheet", i, 1)} disabled={i === draft.sheet.length - 1}>
                      <i className="fa-solid fa-arrow-down" />
                    </button>
                    {it.route && (
                      <button type="button" className="btn btn-white btn-sm" onClick={() => swapSection("sheet", i)} title="Naikkan ke Bar Bawah">
                        <i className="fa-solid fa-arrow-up-from-bracket" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="form-actions-row" style={{ marginTop: 14, justifyContent: "space-between" }}>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => setDraft(DEFAULT_BOTTOMNAV)}
              >
                <i className="fa-solid fa-rotate-left" /> Reset Default
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-white" onClick={() => setAturOpen(false)}>
                  Batal
                </button>
                <button type="button" className="btn btn-red" disabled={saving} onClick={() => void saveAtur()}>
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
