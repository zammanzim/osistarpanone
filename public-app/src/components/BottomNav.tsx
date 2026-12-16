import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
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
  { route: "feed", label: "Feed", icon: "fa-solid fa-fire" },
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
    { route: "feed", label: "Feed", sub: "Scrolling foto & video", icon: "fa-solid fa-fire", short: "Feed" },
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

function sanitizeConfig(raw: unknown): BottomNavConfig {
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
      } else if (/^(https?:\/\/|mailto:)/i.test(href)) {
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

  const navRef = React.useRef<HTMLElement>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);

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
        return sanitizeConfig(JSON.parse(String(data.nilai)));
      } catch {
        return DEFAULT_BOTTOMNAV;
      }
    },
    staleTime: 5 * 60_000,
  });

  const cfg = navQuery.data || DEFAULT_BOTTOMNAV;
  const splitIdx = Math.ceil(cfg.tabs.length / 2);
  const leftTabs = cfg.tabs.slice(0, splitIdx);
  const rightTabs = cfg.tabs.slice(splitIdx);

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

  // Geser pill navigasi secara halus 1:1 dengan Router.geserPill (app.js)
  const updatePill = React.useCallback(
    (animate = true) => {
      const nav = navRef.current;
      const pill = pillRef.current;
      if (!nav || !pill) return;
      const target =
        nav.querySelector<HTMLElement>(`.tab-item[data-route="${currentRoute}"]`) ||
        nav.querySelector<HTMLElement>("#navMoreBtn");
      if (!target) {
        pill.style.opacity = "0";
        return;
      }
      if (!animate) pill.classList.add("no-anim");
      pill.style.opacity = "1";
      if (target.id === "navMoreBtn") {
        const s = Math.min(target.offsetWidth, target.offsetHeight) || 56;
        pill.style.width = `${s}px`;
        pill.style.height = `${s}px`;
        pill.style.top = `${target.offsetTop}px`;
        pill.style.bottom = "auto";
        pill.style.borderRadius = "50%";
      } else {
        pill.style.height = "";
        pill.style.top = "";
        pill.style.bottom = "";
        pill.style.borderRadius = "";
        pill.style.width = `${target.offsetWidth}px`;
      }
      pill.style.transform = `translateX(${target.offsetLeft}px)`;
      if (!animate) {
        requestAnimationFrame(() => pill.classList.remove("no-anim"));
      }
    },
    [currentRoute],
  );

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => updatePill(true));
    const onResize = () => updatePill(false);
    window.addEventListener("resize", onResize);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => updatePill(false));
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [updatePill, cfg]);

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
      const clean = sanitizeConfig(draft);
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
    : "Menu Lainnya";

  return (
    <>
      <nav ref={navRef} className="bottom-nav" id="bottomNav">
        <span ref={pillRef} className="nav-pill" id="navPill" />

        {leftTabs.map((t) => (
          <Link
            key={t.route}
            to={pathOfRoute(t.route || "home")}
            className={`tab-item${currentRoute === t.route ? " active" : ""}`}
            data-route={t.route}
          >
            <span className="ico">
              <i className={t.icon} />
            </span>
            {t.label}
          </Link>
        ))}

        <button
          type="button"
          className={`nav-more-btn${sheetOpen ? " open" : ""}${isInSheet ? " is-in-sheet" : ""}${showCoach ? " attn" : ""}`}
          id="navMoreBtn"
          onClick={toggleSheet}
          aria-label="Menu lainnya"
          aria-expanded={sheetOpen}
          aria-controls="navSheet"
        >
          <i className={centerIcon} id="navMoreIcon" />
          <small id="navMoreLabel">{centerLabel}</small>
          <span className="nav-more-dot" id="navMoreDot" aria-hidden="true" />
          <span className="nav-more-tip" id="navMoreTip" aria-hidden="true">
            Ketuk buat menu lain
          </span>
        </button>

        {rightTabs.map((t) => (
          <Link
            key={t.route}
            to={pathOfRoute(t.route || "home")}
            className={`tab-item${currentRoute === t.route ? " active" : ""}`}
            data-route={t.route}
          >
            <span className="ico">
              <i className={t.icon} />
            </span>
            {t.label}
          </Link>
        ))}
      </nav>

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
