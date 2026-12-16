import * as React from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { EditableText, useSiteEdit } from "@/contexts/SiteEditContext";
import { useTheme } from "@/contexts/ThemeContext";
import { aktivitasCatat, aktivitasHeartbeat } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import { SIM_HAL_OSIS, SIM_HAL_WEB, type SimulasiState } from "@/types/auth";
import { BottomNav, routeFromPathname } from "./BottomNav";
import { ContextMenu } from "./ContextMenu";
import { PublicPageSkeleton } from "./PublicSkeleton";
import { useVisitorTracker, VisitorPopup } from "./VisitorPopup";

const ROUTE_LABEL: Record<string, string> = {
  home: "Beranda",
  pengurus: "Pengurus",
  sekbid: "Sekbid",
  galeri: "Galeri",
  feed: "Feed",
  arsip: "Arsip",
  pelantikan: "Pelantikan",
  aspirasi: "Aspirasi",
  kontak: "Kontak",
  musik: "Musik",
  informasi: "Informasi",
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PublicShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isOsis, isSuper, isSuperAsli, isSimulasi, simulasi, setSimulasiState, logout } =
    useAuth();
  const { isDark, setTheme } = useTheme();
  const { editMode, setEditMode, getWebFotoUrl } = useSiteEdit();
  const visitor = useVisitorTracker();

  const [moreOpen, setMoreOpen] = React.useState(false);
  const [visitorOpen, setVisitorOpen] = React.useState(false);
  const [simOpen, setSimOpen] = React.useState(false);
  const [simHalaman, setSimHalaman] = React.useState<string[]>([]);
  const [isNarrow, setIsNarrow] = React.useState(
    () => typeof window !== "undefined" && window.innerWidth <= 700,
  );
  const [installEvt, setInstallEvt] = React.useState<BeforeInstallPromptEvent | null>(null);

  const moreWrapRef = React.useRef<HTMLDivElement>(null);
  const currentRoute = routeFromPathname(location.pathname);
  const logoSrc = getWebFotoUrl("logo1") || "/logo.png";

  // Responsive listener untuk narrow header rules (<=700px)
  React.useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth <= 700);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // PWA install prompt capture
  React.useEffect(() => {
    const onBip = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  // Scroll ke atas setiap pindah halaman + aktivitas heartbeat
  React.useEffect(() => {
    window.scrollTo(0, 0);
    setMoreOpen(false);
    const label = ROUTE_LABEL[currentRoute] || currentRoute;
    void aktivitasHeartbeat(label, user);
    void aktivitasCatat("buka_halaman", label, "", user);
  }, [location.pathname, currentRoute, user]);

  // Heartbeat periodik tiap 60 detik
  React.useEffect(() => {
    const label = ROUTE_LABEL[currentRoute] || currentRoute;
    const t = window.setInterval(() => {
      if (!document.hidden) void aktivitasHeartbeat(label, user);
    }, 60_000);
    const onVis = () => {
      if (!document.hidden) void aktivitasHeartbeat(label, user);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [currentRoute, user]);

  // Tutup #headerMoreMenu jika klik di luar atau Escape
  React.useEffect(() => {
    if (!moreOpen) return;
    const onClick = (e: MouseEvent) => {
      if (moreWrapRef.current && !moreWrapRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const handleLogout = () => {
    setMoreOpen(false);
    if (!window.confirm("Yakin mau logout?")) return;
    void logout().then(() => {
      toast.success("Berhasil keluar.");
    });
  };

  const handleInstall = async () => {
    setMoreOpen(false);
    if (!installEvt) return;
    try {
      await installEvt.prompt();
      await installEvt.userChoice;
      setInstallEvt(null);
    } catch {
      // ignore
    }
  };

  const openSimPopup = () => {
    setSimHalaman(simulasi?.halaman || []);
    setMoreOpen(false);
    setSimOpen(true);
  };

  const applySim = (next: SimulasiState | null) => {
    setSimulasiState(next);
    setSimOpen(false);
    toast.success(next ? "Mode Uji OSIS diaktifkan" : "Mode Uji OSIS dimatikan");
  };

  const displayName = user?.nama || user?.username || "";

  return (
    <>
      {/* ===== PERSISTENT NOTICE PILLS (Edit Mode / Mode Uji) ===== */}
      {(editMode || isSimulasi) && (
        <div id="notice-stack" style={{ position: "fixed", top: 76, right: 14, zIndex: 130, display: "flex", flexDirection: "column", gap: 6 }}>
          {editMode && (
            <button
              type="button"
              className="notice-pill notice-yellow show"
              onClick={() => setEditMode(false)}
              title="Klik untuk keluar dari Mode Edit"
              style={{ cursor: "pointer" }}
            >
              <i className="fa-solid fa-pen" />
              <span>Sedang edit mode — klik teks/foto buat ubah</span>
            </button>
          )}
          {isSimulasi && (
            <button
              type="button"
              className="notice-pill notice-yellow show"
              onClick={openSimPopup}
              style={{ cursor: "pointer" }}
            >
              <i className="fa-solid fa-flask" />
              <span>Mode Uji OSIS aktif ({simulasi?.mode === "baca" ? "Read-Only" : `${simulasi?.halaman.length || 0} hak`})</span>
            </button>
          )}
        </div>
      )}

      {/* ===== TOP HEADER (1:1 index.html) ===== */}
      <header className="top-nav">
        <Link to="/" className="brand">
          <div className="logo-box">
            <img src={logoSrc} data-foto="logo1" alt="Logo OSIS" />
          </div>
          <div className="brand-text">
            <h2>OSIS TARPAN ONE</h2>
            <p>SMK Taruna Harapan 1 Cipatat</p>
          </div>
        </Link>

        <div className="top-nav-extra">
          <button
            type="button"
            className="visitor-trigger"
            id="visitorTrigger"
            onClick={() => setVisitorOpen(true)}
            title="Pengunjung hari ini"
          >
            <i className="fa-solid fa-eye" />
            <span id="headerVisitorCount">
              {visitor.isLoading ? "-" : visitor.todayCount.toLocaleString("id-ID")}
            </span>
          </button>

          {isOsis && !isNarrow && (
            <nav className="osis-nav" id="rootOsisNav" aria-label="Menu OSIS" style={{ display: "flex" }}>
              <a
                href={APP_CONFIG.INTERNAL_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="osis-nav-link"
                id="rootOsisDash"
              >
                <i className="fa-solid fa-grip" /> Dashboard OSIS
              </a>
            </nav>
          )}

          <div id="areaAuth">
            {!user ? (
              <Link to="/login" className="btn btn-red btn-sm">
                <i className="fa-solid fa-right-to-bracket" /> Masuk
              </Link>
            ) : (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {isOsis ? (
                  <a
                    href={`${APP_CONFIG.INTERNAL_APP_URL}/profil`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="user-chip"
                    title={`${user.jabatan || "Pengurus OSIS"} — klik untuk buka profil`}
                  >
                    <i className="fa-solid fa-id-card" /> {displayName}
                  </a>
                ) : (
                  <span className="user-chip" title="Akun Siswa">
                    <i className="fa-solid fa-user" /> {displayName}
                  </span>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  title="Keluar"
                  onClick={handleLogout}
                >
                  <i className="fa-solid fa-arrow-right-from-bracket" />
                </button>
              </div>
            )}
          </div>

          {isSuper && !isNarrow && (
            <label className="edit-toggle-wrap" id="editToggleWrap" style={{ display: "inline-flex" }}>
              <input
                type="checkbox"
                id="editToggle"
                checked={editMode}
                onChange={(e) => setEditMode(e.target.checked)}
                autoComplete="off"
              />
              <span className="edit-slider" />
              <span>Edit</span>
            </label>
          )}

          <div ref={moreWrapRef} className="header-more-wrap show" id="headerMoreWrap" style={{ display: "inline-flex" }}>
            <button
              type="button"
              className={`icon-btn${moreOpen ? " active" : ""}`}
              id="headerMoreBtn"
              onClick={() => setMoreOpen((v) => !v)}
              title="Menu"
              aria-expanded={moreOpen}
            >
              <i className="fa-solid fa-ellipsis-vertical" />
            </button>

            <div className={`header-more-menu${moreOpen ? " open" : ""}`} id="headerMoreMenu">
              <label className="header-more-item" id="headerMoreThemeRow">
                <span className="more-lbl-ico">
                  <i className={`fa-solid ${isDark ? "fa-sun" : "fa-moon"}`} id="headerMoreThemeIcon" /> Mode Gelap
                </span>
                <span className="edit-toggle-wrap small">
                  <input
                    type="checkbox"
                    id="headerMoreThemeToggle"
                    checked={isDark}
                    onChange={(e) => setTheme(e.target.checked ? "dark" : "light")}
                    autoComplete="off"
                  />
                  <span className="edit-slider" />
                </span>
              </label>

              {isSuperAsli && (
                <label className="header-more-item" id="headerMoreSimRow" style={{ display: "flex" }}>
                  <span className="more-lbl-ico">
                    <i className="fa-solid fa-flask" style={{ color: "var(--red)" }} /> Mode Uji OSIS
                  </span>
                  <span className="edit-toggle-wrap small">
                    <input
                      type="checkbox"
                      id="headerMoreSimToggle"
                      checked={isSimulasi}
                      onChange={(e) => {
                        if (e.target.checked) openSimPopup();
                        else applySim(null);
                      }}
                      autoComplete="off"
                    />
                    <span className="edit-slider" />
                  </span>
                </label>
              )}

              <Link
                to="/pengaturan"
                className="header-more-item"
                id="headerMorePengaturan"
                onClick={() => setMoreOpen(false)}
              >
                <i className="fa-solid fa-sliders" /> Pengaturan
              </Link>

              {isOsis && isNarrow && (
                <a
                  href={APP_CONFIG.INTERNAL_APP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="header-more-item"
                  id="headerMoreOsisDash"
                  style={{ display: "flex" }}
                  onClick={() => setMoreOpen(false)}
                >
                  <i className="fa-solid fa-grip" /> Dashboard OSIS
                </a>
              )}

              {isNarrow && (
                <button
                  type="button"
                  className="header-more-item"
                  id="headerMoreVisitor"
                  style={{ display: "flex" }}
                  onClick={() => {
                    setMoreOpen(false);
                    setVisitorOpen(true);
                  }}
                >
                  <span>
                    <i className="fa-solid fa-eye" /> Visitor
                  </span>
                  <b id="headerMoreVisitorCount">
                    {visitor.isLoading ? "-" : visitor.todayCount.toLocaleString("id-ID")}
                  </b>
                </button>
              )}

              {isSuper && isNarrow && (
                <label className="header-more-item" id="headerMoreEditRow" style={{ display: "flex" }}>
                  <span>Edit mode</span>
                  <span className="edit-toggle-wrap small">
                    <input
                      type="checkbox"
                      id="headerMoreEditToggle"
                      checked={editMode}
                      onChange={(e) => setEditMode(e.target.checked)}
                      autoComplete="off"
                    />
                    <span className="edit-slider" />
                  </span>
                </label>
              )}

              {installEvt && (
                <button
                  type="button"
                  className="header-more-item"
                  id="headerMoreInstall"
                  style={{ display: "flex" }}
                  onClick={() => void handleInstall()}
                >
                  <i className="fa-solid fa-download" /> Install App
                </button>
              )}

              {user ? (
                <button
                  type="button"
                  className="header-more-item danger"
                  id="headerMoreLogout"
                  style={{ display: "flex" }}
                  onClick={handleLogout}
                >
                  <i className="fa-solid fa-arrow-right-from-bracket" /> Keluar
                </button>
              ) : (
                <button
                  type="button"
                  className="header-more-item"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate("/login");
                  }}
                >
                  <i className="fa-solid fa-right-to-bracket" /> Masuk / Daftar
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ===== ACTIVE VIEW CONTENT ===== */}
      <React.Suspense fallback={<PublicPageSkeleton />}>
        <Outlet context={{ visitorTodayCount: visitor.todayCount }} />
      </React.Suspense>

      {/* ===== SITE FOOTER (1:1 index.html) ===== */}
      <footer className="site-footer">
        <div className="site-footer-stripes" aria-hidden="true" />
        <div className="site-footer-inner">
          <div className="site-footer-top">
            <div className="site-footer-brand">
              <Link to="/" className="site-footer-logo">
                <div className="site-footer-logo-box">
                  <img src={logoSrc} data-foto="logo1" alt="Logo OSIS" />
                </div>
                <div className="site-footer-titles">
                  <strong>OSIS TARPAN ONE</strong>
                  <span>SMK Taruna Harapan 1 Cipatat</span>
                </div>
              </Link>
              <p className="site-footer-desc">
                Wadah kreativitas, kepemimpinan, dan aspirasi siswa SMK Taruna
                Harapan 1 Cipatat — Satu Keluarga, Generasi Emas Penuh Aksi.
              </p>
            </div>

            <div className="site-footer-social">
              <span className="site-footer-label">Ikuti Kami</span>
              <div className="site-footer-icons">
                <a
                  className="site-footer-soc"
                  href="https://instagram.com/osis_smktarpanone"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  title="Instagram"
                >
                  <i className="fa-brands fa-instagram" />
                </a>
                <a
                  className="site-footer-soc"
                  href="https://tiktok.com/@osis_tarpan"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  title="TikTok"
                >
                  <i className="fa-brands fa-tiktok" />
                </a>
                <a
                  className="site-footer-soc"
                  href="https://youtube.com/@osisrinyuhtarpanone"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  title="YouTube"
                >
                  <i className="fa-brands fa-youtube" />
                </a>
                <a
                  className="site-footer-soc"
                  href="https://whatsapp.com/channel/0029VavIK3L5a23uXQChYz02"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  title="Saluran WhatsApp"
                >
                  <i className="fa-brands fa-whatsapp" />
                </a>
                <a
                  className="site-footer-soc"
                  href="mailto:osisrinyuh10@gmail.com"
                  aria-label="E-Mail"
                  title="Kirim Email"
                >
                  <i className="fa-solid fa-envelope" />
                </a>
              </div>
              <p className="site-footer-credit">made by Nizam F. Arafli</p>
            </div>
          </div>

          <div className="site-footer-bottom">
            <span>&copy; 2026 OSIS TARPAN ONE &bull; SMK Taruna Harapan 1 Cipatat</span>
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <EditableText
                as="span"
                className="site-footer-motto"
                editKey="footer_version"
                fallback="v14.1.0"
              />
              <Link
                to="/informasi"
                style={{ color: "inherit", fontSize: "0.72rem", fontWeight: 800, opacity: 0.85 }}
              >
                Informasi
              </Link>
              <span style={{ opacity: 0.5 }}>•</span>
              <Link
                to="/changelog"
                style={{ color: "inherit", fontSize: "0.72rem", fontWeight: 800, opacity: 0.85 }}
              >
                Changelog
              </Link>
              <span style={{ opacity: 0.5 }}>•</span>
              <Link
                to="/pengaturan"
                style={{ color: "inherit", fontSize: "0.72rem", fontWeight: 800, opacity: 0.85 }}
              >
                Pengaturan
              </Link>
            </span>
          </div>
        </div>
      </footer>

      {/* ===== FLOATING BOTTOM NAV + MORE SHEET ===== */}
      <BottomNav />

      {/* ===== VISITOR POPUP ===== */}
      <VisitorPopup open={visitorOpen} onClose={() => setVisitorOpen(false)} rows={visitor.rows} />

      {/* ===== CUSTOM CONTEXT MENU ===== */}
      <ContextMenu canInstall={Boolean(installEvt)} onOpenInstall={() => void handleInstall()} />

      {/* ===== MODE UJI SIMULASI MODAL (Super Admin only) ===== */}
      {simOpen && isSuperAsli && (
        <div
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSimOpen(false);
          }}
        >
          <div className="prestasi-form-box" style={{ maxWidth: 520, maxHeight: "90vh", overflowY: "auto" }}>
            <div className="form-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <i className="fa-solid fa-flask" /> Mode Uji Akses OSIS
              </span>
              <button type="button" className="icon-btn" onClick={() => setSimOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
              <button type="button" className="btn btn-white btn-sm" onClick={() => setSimHalaman([])}>
                Read-Only (Kosong)
              </button>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => setSimHalaman(["galeri", "kegiatan", "prestasi", "poster", "informasi"])}
              >
                Preset Publik
              </button>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => setSimHalaman(["absensi", "notulensi", "dokumen", "anggota"])}
              >
                Preset Sekretaris
              </button>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => setSimHalaman(["keuangan", "uang-kas", "tabungan"])}
              >
                Preset Bendahara
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {[...SIM_HAL_WEB, ...SIM_HAL_OSIS].map(([key, lbl]) => {
                const checked = simHalaman.includes(key);
                return (
                  <label
                    key={key}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      padding: "6px 9px",
                      border: "2px solid var(--line)",
                      borderRadius: 10,
                      cursor: "pointer",
                      background: checked ? "var(--yellow)" : "var(--paper)",
                      color: checked ? "var(--on-yellow)" : "var(--ink)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setSimHalaman((prev) =>
                          e.target.checked ? [...prev, key] : prev.filter((x) => x !== key),
                        );
                      }}
                    />
                    <span>{lbl}</span>
                  </label>
                );
              })}
            </div>

            <div className="form-actions-row" style={{ marginTop: 14, justifyContent: "space-between" }}>
              <button type="button" className="btn btn-white" onClick={() => applySim(null)}>
                Matikan Uji
              </button>
              <button
                type="button"
                className="btn btn-red"
                onClick={() =>
                  applySim({
                    aktif: true,
                    mode: simHalaman.length === 0 ? "baca" : "custom",
                    halaman: simHalaman,
                  })
                }
              >
                <i className="fa-solid fa-check" /> Terapkan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
