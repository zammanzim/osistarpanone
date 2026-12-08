import * as React from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Mail,
  Moon,
  Phone,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/contexts/ThemeContext";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

export type OsisCtxTone =
  | "default"
  | "red"
  | "green"
  | "blue"
  | "yellow"
  | "amber"
  | "purple";

export interface OsisCtxActionItem {
  type?: "item";
  label: string;
  icon?: LucideIcon;
  tone?: OsisCtxTone;
  shortcut?: string;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  onSelect: () => void;
}

export interface OsisCtxSeparator {
  type: "separator";
}

export interface OsisCtxLabel {
  type: "label";
  label: string;
}

export type OsisCtxItem = OsisCtxActionItem | OsisCtxSeparator | OsisCtxLabel;

export interface OsisCtxSpec {
  /** Header singkat di atas menu (mis. judul kartu / konteks elemen). */
  title?: string;
  subtitle?: string;
  badge?: string;
  items: OsisCtxItem[];
}

interface OpenEventPayload {
  spec: OsisCtxSpec;
  x: number;
  y: number;
  fromTouch?: boolean;
}

type CtxListener = (payload: OpenEventPayload | null) => void;
const listeners = new Set<CtxListener>();
let blockNextGhostClick = false;
let boundLongTimer: number | null = null;
let boundLongStartX = 0;
let boundLongStartY = 0;

function cancelBoundLongPress() {
  if (boundLongTimer !== null) {
    window.clearTimeout(boundLongTimer);
    boundLongTimer = null;
  }
}

/** Buka context menu kustom secara imperatif di koordinat (x, y). */
export function openContextMenu(
  spec: OsisCtxSpec,
  x: number,
  y: number,
  fromTouch = false,
) {
  const payload: OpenEventPayload = { spec, x, y, fromTouch };
  listeners.forEach((fn) => fn(payload));
}

/** Tutup context menu yang sedang terbuka. */
export function closeContextMenu() {
  listeners.forEach((fn) => fn(null));
}

/** Helper salin teks ke clipboard + toast notifikasi. */
export function copyToClipboard(text: string, okMsg = "Disalin ke clipboard!") {
  const s = String(text ?? "").trim();
  if (!s) return;
  const fallback = () => {
    try {
      const ta = document.createElement("textarea");
      ta.value = s;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) toast.success(okMsg);
      else toast.info(s);
    } catch {
      toast.info(s);
    }
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(s)
      .then(() => toast.success(okMsg))
      .catch(fallback);
  } else {
    fallback();
  }
}

function isEditableOrMediaTarget(target: EventTarget | null): boolean {
  let el: HTMLElement | null =
    target instanceof HTMLElement
      ? target
      : target instanceof Node
        ? target.parentElement
        : null;
  if (!el) return true;
  if (el.closest("[data-osis-ctx-menu]")) return true;
  const tag = el.tagName;
  if (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    tag === "OPTION" ||
    tag === "VIDEO" ||
    tag === "AUDIO" ||
    tag === "CANVAS"
  ) {
    return true;
  }
  if (el.isContentEditable || el.closest('[contenteditable="true"]')) {
    return true;
  }
  return false;
}

/**
 * Helper props untuk memasang context menu kustom pada kartu / baris item:
 * - Desktop: klik kanan langsung munculin menu item.
 * - HP/Tablet: tekan-tahan (~480ms) tanpa geser langsung munculin menu item + blok ghost click.
 */
export function bindContextMenu(getSpec: () => OsisCtxSpec | null) {
  return {
    "data-osis-ctx-bound": "1",
    onContextMenu: (e: React.MouseEvent) => {
      if (isEditableOrMediaTarget(e.target)) return;
      const spec = getSpec();
      if (!spec || !spec.items.length) return;
      e.preventDefault();
      e.stopPropagation();
      cancelBoundLongPress();
      openContextMenu(spec, e.clientX, e.clientY, false);
    },
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (e.button && e.button !== 0) return;
      if (isEditableOrMediaTarget(e.target)) return;
      cancelBoundLongPress();
      boundLongStartX = e.clientX;
      boundLongStartY = e.clientY;
      boundLongTimer = window.setTimeout(() => {
        boundLongTimer = null;
        const spec = getSpec();
        if (!spec || !spec.items.length) return;
        blockNextGhostClick = true;
        window.setTimeout(() => {
          blockNextGhostClick = false;
        }, 650);
        try {
          navigator.vibrate?.(12);
        } catch {
          // ignore
        }
        try {
          window.getSelection()?.removeAllRanges();
        } catch {
          // ignore
        }
        openContextMenu(spec, boundLongStartX, boundLongStartY, true);
      }, 480);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (boundLongTimer === null) return;
      if (
        Math.abs(e.clientX - boundLongStartX) > 10 ||
        Math.abs(e.clientY - boundLongStartY) > 10
      ) {
        cancelBoundLongPress();
      }
    },
    onPointerUp: cancelBoundLongPress,
    onPointerCancel: cancelBoundLongPress,
  };
}

function cleanItems(raw: OsisCtxItem[]): OsisCtxItem[] {
  const out: OsisCtxItem[] = [];
  for (const it of raw) {
    if (!it) continue;
    if (it.type === "separator") {
      if (!out.length || out[out.length - 1].type === "separator") continue;
      out.push(it);
      continue;
    }
    if (it.type === "label") {
      out.push(it);
      continue;
    }
    if (it.hidden) continue;
    out.push(it);
  }
  while (out.length && out[out.length - 1].type === "separator") {
    out.pop();
  }
  return out;
}

function resolveUrl(raw: string): string {
  try {
    return new URL(raw, window.location.href).href;
  } catch {
    return raw;
  }
}

function filenameFromUrl(url: string, fallback: string): string {
  try {
    if (!url.startsWith("data:")) {
      const p = new URL(url, window.location.href).pathname;
      const last = decodeURIComponent(p.split("/").pop() || "").trim();
      if (last && /\.[a-z0-9]{2,5}$/i.test(last)) return last;
    }
  } catch {
    // ignore
  }
  const clean = fallback
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  return `${clean || "gambar-osis"}.jpg`;
}

function downloadImage(url: string, name: string) {
  fetch(url, { mode: "cors" })
    .then((r) => {
      if (!r.ok) throw new Error("fail");
      return r.blob();
    })
    .then((b) => {
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.info("Mengunduh gambar…");
      window.setTimeout(() => URL.revokeObjectURL(u), 5000);
    })
    .catch(() => {
      window.open(url, "_blank", "noopener,noreferrer");
      toast.info("Dibuka di tab baru — simpan manual.");
    });
}

function findLink(target: HTMLElement | null) {
  const a = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a) return null;
  const raw = (a.getAttribute("href") || "").trim();
  if (!raw || raw === "#" || /^javascript:/i.test(raw)) return null;
  if (/^mailto:/i.test(raw)) {
    return {
      kind: "mailto" as const,
      url: raw,
      val: raw.replace(/^mailto:/i, "").split("?")[0],
      label: (a.textContent || "").trim(),
    };
  }
  if (/^tel:/i.test(raw)) {
    return {
      kind: "tel" as const,
      url: raw,
      val: raw.replace(/^tel:/i, ""),
      label: (a.textContent || "").trim(),
    };
  }
  return {
    kind: "url" as const,
    url: resolveUrl(raw),
    val: resolveUrl(raw),
    label: (a.textContent || "").trim(),
  };
}

function findImage(target: HTMLElement | null) {
  const img =
    target?.tagName === "IMG"
      ? (target as HTMLImageElement)
      : (target?.closest?.("figure, .poster-img, .agenda-detail-stage")?.querySelector("img") as HTMLImageElement | null);
  if (!img) return null;
  const raw = img.currentSrc || img.getAttribute("src") || "";
  if (!raw || raw.startsWith("data:image/svg+xml")) return null;
  const isData = raw.startsWith("data:");
  const url = isData ? raw : resolveUrl(raw);
  return {
    url,
    isData,
    alt: (img.getAttribute("alt") || "").trim(),
    name: filenameFromUrl(url, img.getAttribute("alt") || "gambar-osis"),
  };
}

function getSelectedText(menuEl: HTMLElement | null): string {
  try {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return "";
    if (menuEl && sel.anchorNode && menuEl.contains(sel.anchorNode)) return "";
    return sel.toString().trim();
  } catch {
    return "";
  }
}

function getScrollTop(): number {
  const mainPane = document.querySelector<HTMLElement>(".osis-main");
  const paneY = mainPane ? mainPane.scrollTop : 0;
  const winY =
    window.scrollY ||
    document.documentElement.scrollTop ||
    document.body.scrollTop ||
    0;
  return Math.max(winY, paneY);
}

function scrollToTop() {
  try {
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch {
    window.scrollTo(0, 0);
  }
  const panes = document.querySelectorAll<HTMLElement>(".osis-main, .osis-side");
  panes.forEach((p) => {
    try {
      p.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      p.scrollTop = 0;
    }
  });
}

const TONE_CLS: Record<OsisCtxTone, string> = {
  default: "tone-default",
  red: "tone-red",
  green: "tone-green",
  blue: "tone-blue",
  yellow: "tone-yellow",
  amber: "tone-amber",
  purple: "tone-purple",
};

/**
 * Global + Custom Context Menu Universal — OSIS TARPAN ONE (internal-app)
 * Pasang sekali di dalam <BrowserRouter> (App.tsx).
 */
export function OsisContextMenu() {
  const location = useLocation();
  const { isDark, setTheme } = useTheme();

  const [open, setOpen] = React.useState(false);
  const [rendered, setRendered] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const [spec, setSpec] = React.useState<OsisCtxSpec | null>(null);
  const [anchor, setAnchor] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pos, setPos] = React.useState<{
    left: number;
    top: number;
    origin: string;
  }>({ left: 12, top: 12, origin: "top left" });

  const menuRef = React.useRef<HTMLDivElement>(null);
  const lastTouchRef = React.useRef(0);
  const longPressTimerRef = React.useRef<number | null>(null);
  const touchStartRef = React.useRef<{ x: number; y: number; target: HTMLElement | null }>({
    x: 0,
    y: 0,
    target: null,
  });

  const buildAutomaticSpec = React.useCallback(
    (target: HTMLElement | null): OsisCtxSpec => {
      const selText = getSelectedText(menuRef.current);
      const link = findLink(target);
      const img = findImage(target);
      const items: OsisCtxItem[] = [];

      if (selText) {
        items.push({
          label: "Salin teks",
          icon: Copy,
          tone: "yellow",
          shortcut: "Ctrl+C",
          onSelect: () => copyToClipboard(selText, "Teks disalin!"),
        });
        items.push({ type: "separator" });
      }

      if (link || img) {
        if (link) {
          if (link.kind === "mailto") {
            items.push({
              label: "Kirim email",
              icon: Mail,
              tone: "blue",
              onSelect: () => {
                window.location.href = link.url;
              },
            });
            items.push({
              label: "Salin alamat email",
              icon: Copy,
              tone: "default",
              onSelect: () => copyToClipboard(link.val, "Email disalin!"),
            });
          } else if (link.kind === "tel") {
            items.push({
              label: "Hubungi nomor",
              icon: Phone,
              tone: "green",
              onSelect: () => {
                window.location.href = link.url;
              },
            });
            items.push({
              label: "Salin nomor telepon",
              icon: Copy,
              tone: "default",
              onSelect: () => copyToClipboard(link.val, "Nomor disalin!"),
            });
          } else {
            items.push({
              label: "Buka di tab baru",
              icon: ExternalLink,
              tone: "blue",
              onSelect: () => {
                window.open(link.url, "_blank", "noopener,noreferrer");
              },
            });
            items.push({
              label: "Salin alamat tautan",
              icon: Link2,
              tone: "default",
              onSelect: () => copyToClipboard(link.url, "Alamat tautan disalin!"),
            });
          }
        }

        if (img) {
          if (link) items.push({ type: "separator" });
          items.push({
            label: "Buka gambar di tab baru",
            icon: ImageIcon,
            tone: "blue",
            onSelect: () => window.open(img.url, "_blank", "noopener,noreferrer"),
          });
          items.push({
            label: "Unduh gambar",
            icon: Download,
            tone: "green",
            onSelect: () => downloadImage(img.url, img.name),
          });
          if (!img.isData) {
            items.push({
              label: "Salin URL gambar",
              icon: Copy,
              tone: "default",
              onSelect: () => copyToClipboard(img.url, "URL gambar disalin!"),
            });
          }
        }

        return {
          title: img ? img.alt || "Gambar" : link?.label || "Tautan",
          subtitle: img ? img.name : link?.val,
          badge: img ? "Media" : "Tautan",
          items,
        };
      }

      // Menu halaman default (ringkas: navigasi riwayat, salin tautan | tema)
      items.push(
        {
          label: "Kembali",
          icon: ArrowLeft,
          shortcut: "Alt+←",
          disabled: window.history.length <= 1,
          onSelect: () => window.history.back(),
        },
        {
          label: "Maju",
          icon: ArrowRight,
          shortcut: "Alt+→",
          onSelect: () => window.history.forward(),
        },
        {
          label: "Ke paling atas",
          icon: ArrowUp,
          tone: "yellow",
          hidden: getScrollTop() <= 140,
          onSelect: scrollToTop,
        },
        {
          label: "Salin tautan halaman",
          icon: Link2,
          onSelect: () => copyToClipboard(window.location.href, "Tautan halaman disalin!"),
        },
        { type: "separator" },
        {
          label: isDark ? "Ganti Tema Terang" : "Ganti Mode Gelap",
          icon: isDark ? Sun : Moon,
          tone: isDark ? "amber" : "purple",
          onSelect: () => setTheme(isDark ? "light" : "dark"),
        },
      );

      return { items };
    },
    [isDark, setTheme],
  );

  const openWith = React.useCallback((payload: OpenEventPayload) => {
    const cleaned = cleanItems(payload.spec.items);
    if (!cleaned.some((it) => it.type !== "separator" && it.type !== "label")) {
      return;
    }
    setSpec({ ...payload.spec, items: cleaned });
    setAnchor({ x: payload.x, y: payload.y });
    setRendered(true);
    setShown(false);
    setOpen(true);
  }, []);

  const closeNow = React.useCallback(() => {
    setOpen(false);
  }, []);

  // Subscribe imperative open/close events
  React.useEffect(() => {
    const handler: CtxListener = (payload) => {
      if (!payload) {
        setOpen(false);
        return;
      }
      openWith(payload);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [openWith]);

  // Tutup saat ganti rute
  React.useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  // Unmount setelah fade-out (130ms)
  React.useEffect(() => {
    if (open) return;
    setShown(false);
    const t = window.setTimeout(() => {
      setRendered(false);
    }, 130);
    return () => window.clearTimeout(t);
  }, [open]);

  // Hitung clamp posisi + origin sudut kursor + trigger fade-in instan di frame 1
  React.useLayoutEffect(() => {
    if (!rendered || !open || !menuRef.current) return;
    const el = menuRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;
    const w = el.offsetWidth || 236;
    const h = el.offsetHeight || 240;

    let left = anchor.x;
    let top = anchor.y;
    let ox: "left" | "right" = "left";
    let oy: "top" | "bottom" = "top";

    if (left + w > vw - pad) {
      left = Math.max(pad, anchor.x - w);
      ox = "right";
    }
    if (top + h > vh - pad) {
      top = Math.max(pad, anchor.y - h);
      oy = "bottom";
    }
    left = Math.max(pad, Math.min(left, vw - w - pad));
    top = Math.max(pad, Math.min(top, vh - h - pad));

    setPos({ left: Math.round(left), top: Math.round(top), origin: `${oy} ${ox}` });
    void el.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      setShown(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [rendered, open, anchor, spec]);

  // Global desktop right-click + mobile long-press (link/gambar) + outside click/scroll/keyboard
  React.useEffect(() => {
    const cancelLong = () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      cancelLong();
      if (e.defaultPrevented) return;
      const target =
        e.target instanceof HTMLElement
          ? e.target
          : e.target instanceof Node
            ? e.target.parentElement
            : null;
      if (target?.closest("[data-osis-ctx-menu]")) {
        e.preventDefault();
        return;
      }
      if (isEditableOrMediaTarget(target)) return;

      const fromTouch = Date.now() - lastTouchRef.current < 1200;
      if (fromTouch && !findLink(target) && !findImage(target)) {
        // Biarin seleksi/copy teks native di HP
        return;
      }
      e.preventDefault();
      const autoSpec = buildAutomaticSpec(target);
      openWith({ spec: autoSpec, x: e.clientX, y: e.clientY, fromTouch });
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        lastTouchRef.current = 0;
        return;
      }
      lastTouchRef.current = Date.now();
      cancelLong();
      const target =
        e.target instanceof HTMLElement
          ? e.target
          : e.target instanceof Node
            ? e.target.parentElement
            : null;
      if (!target || target.closest("[data-osis-ctx-menu]") || target.closest("[data-osis-ctx-bound]")) {
        return;
      }
      if (isEditableOrMediaTarget(target)) return;
      if (!findLink(target) && !findImage(target)) return;

      touchStartRef.current = { x: e.clientX, y: e.clientY, target };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        const { x, y, target: t } = touchStartRef.current;
        blockNextGhostClick = true;
        window.setTimeout(() => {
          blockNextGhostClick = false;
        }, 650);
        try {
          navigator.vibrate?.(12);
          window.getSelection()?.removeAllRanges();
        } catch {
          // ignore
        }
        openWith({ spec: buildAutomaticSpec(t), x, y, fromTouch: true });
      }, 500);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (longPressTimerRef.current === null) return;
      if (
        Math.abs(e.clientX - touchStartRef.current.x) > 10 ||
        Math.abs(e.clientY - touchStartRef.current.y) > 10
      ) {
        cancelLong();
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (blockNextGhostClick) {
        if (menuRef.current?.contains(target)) {
          blockNextGhostClick = false;
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        blockNextGhostClick = false;
        return;
      }
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const onMouseDownCapture = (e: MouseEvent) => {
      if (e.button === 2) return;
      const target = e.target as Node | null;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const onScroll = (e: Event) => {
      cancelLong();
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      setOpen(false);
    };

    const onResizeOrBlur = () => setOpen(false);

    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerup", cancelLong, { passive: true });
    document.addEventListener("pointercancel", cancelLong, { passive: true });
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("mousedown", onMouseDownCapture, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResizeOrBlur);
    window.addEventListener("blur", onResizeOrBlur);

    return () => {
      cancelLong();
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", cancelLong);
      document.removeEventListener("pointercancel", cancelLong);
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("mousedown", onMouseDownCapture, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResizeOrBlur);
      window.removeEventListener("blur", onResizeOrBlur);
    };
  }, [buildAutomaticSpec, openWith]);

  // Tombol Back HP / browser menutup context menu
  useOverlayBackClose(open, closeNow);

  // Keyboard nav saat menu terbuka
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeNow();
        return;
      }
      if (
        e.key !== "ArrowDown" &&
        e.key !== "ArrowUp" &&
        e.key !== "Home" &&
        e.key !== "End"
      ) {
        return;
      }
      const list = menuRef.current?.querySelectorAll<HTMLButtonElement>(
        ".osis-ctx-item:not(:disabled)",
      );
      if (!list || !list.length) return;
      e.preventDefault();
      if (e.key === "Home") {
        list[0].focus({ preventScroll: true });
        return;
      }
      if (e.key === "End") {
        list[list.length - 1].focus({ preventScroll: true });
        return;
      }
      const arr = Array.from(list);
      const cur = arr.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        cur < 0
          ? e.key === "ArrowDown"
            ? 0
            : arr.length - 1
          : (cur + (e.key === "ArrowDown" ? 1 : -1) + arr.length) % arr.length;
      arr[next].focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, closeNow]);

  const sections = React.useMemo(() => {
    if (!spec) return [];
    const groups: OsisCtxItem[][] = [];
    let cur: OsisCtxItem[] = [];
    for (const it of spec.items) {
      if (it.type === "separator") {
        if (cur.length) {
          groups.push(cur);
          cur = [];
        }
        continue;
      }
      cur.push(it);
    }
    if (cur.length) groups.push(cur);
    return groups;
  }, [spec]);

  if (!rendered || !spec) return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={spec.title || "Menu konteks"}
      data-osis-ctx-menu={open ? "open" : "closing"}
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        transformOrigin: pos.origin,
      }}
      className={cn("osis-ctx", shown && "is-shown")}
      onContextMenu={(e) => e.preventDefault()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="osis-ctx-body">
        {sections.map((group, gIdx) => (
          <div
            key={`grp-${gIdx}`}
            className={cn(
              "osis-ctx-group",
              gIdx === 0 ? "is-first" : "is-rest",
            )}
          >
            {group.map((it, idx) => {
              if (it.type === "separator") return null;
              if (it.type === "label") {
                return (
                  <div key={`lbl-${gIdx}-${idx}`} className="osis-ctx-sec">
                    {it.label}
                  </div>
                );
              }
              const Icon = it.icon;
              const tone: OsisCtxTone = it.danger
                ? "red"
                : it.active
                  ? "green"
                  : it.tone || "default";

              return (
                <button
                  key={`${it.label}-${gIdx}-${idx}`}
                  type="button"
                  role="menuitem"
                  disabled={it.disabled}
                  className={cn(
                    "osis-ctx-item",
                    it.danger && "is-danger",
                    it.active && "is-active",
                  )}
                  onClick={() => {
                    if (it.disabled) return;
                    closeNow();
                    it.onSelect();
                  }}
                >
                  {Icon && (
                    <span className={cn("osis-ctx-ico", TONE_CLS[tone])}>
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                  )}
                  <span className="osis-ctx-lbl">{it.label}</span>
                  {it.shortcut && (
                    <span className="osis-ctx-kbd">{it.shortcut}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
