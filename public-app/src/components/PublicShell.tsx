import * as React from "react";
import { Eye, History, Menu, Moon, Settings2, Sun, X } from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { EditableText, FOTO_DEFAULT, useSiteEdit } from "@/contexts/SiteEditContext";
import { useTheme } from "@/contexts/ThemeContext";
import { aktivitasCatat, aktivitasHeartbeat } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import { smoothScrollToTop } from "@/lib/smooth-scroll";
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
  const { user, isOsis, isSuper, isSuperAsli, isSimulasi, simulasi, setSimulasiState, logout } =
    useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { editMode, setEditMode, photos, getWebFotoUrl } = useSiteEdit();
  const visitor = useVisitorTracker();

  const [moreOpen, setMoreOpen] = React.useState(false);
  const [visitorOpen, setVisitorOpen] = React.useState(false);
  const [simOpen, setSimOpen] = React.useState(false);
  const [simHalaman, setSimHalaman] = React.useState<string[]>([]);
  const compactWidth = user ? 1220 : 700;
  const [isNarrow, setIsNarrow] = React.useState(() => window.innerWidth <= compactWidth);
  const [installEvt, setInstallEvt] = React.useState<BeforeInstallPromptEvent | null>(null);

  const moreWrapRef = React.useRef<HTMLDivElement>(null);
  const currentRoute = routeFromPathname(location.pathname);
  const logoSrc = photos.logo1 === FOTO_DEFAULT.logo1 ? "/logo-osis.svg" : getWebFotoUrl("logo1") || "/logo.png";

  // Sisakan ruang untuk profil dan kontrol pengurus.
  React.useEffect(() => {
    const media = window.matchMedia(`(max-width: ${compactWidth}px)`);
    const sync = () => setIsNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [compactWidth]);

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
    smoothScrollToTop(true);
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
      if (e.key === "Escape") {
        setMoreOpen(false);
        moreWrapRef.current?.querySelector("button")?.focus();
      }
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
  const visitorCount = visitor.isLoading ? "…" : visitor.todayCount.toLocaleString("id-ID");
  const themeLabel = isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap";
  const profile = user && (
    <div id="areaAuth">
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
    </div>
  );

  return (
    <>
      {/* ===== PERSISTENT NOTICE PILLS (Edit Mode / Mode Uji) ===== */}
      {(editMode || isSimulasi) && (
        <div id="notice-stack">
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

      <header className="top-nav public-header">
        <Link to="/" className="brand" aria-label="Beranda OSIS Tarpan One">
          <div className="logo-box">
            <img src={logoSrc} data-foto="logo1" alt="" />
          </div>
          <div className="brand-text">
            <strong>OSIS TARPAN <span>ONE</span></strong>
            <p>SMK Taruna Harapan 1 Cipatat</p>
          </div>
        </Link>

        <div className="top-nav-extra">
          {!isNarrow && (
            <button
              type="button"
              className="visitor-trigger"
              id="visitorTrigger"
              onClick={() => setVisitorOpen(true)}
              aria-haspopup="dialog"
            >
              <Eye size={20} aria-hidden="true" />
              <span><b>{visitorCount}</b> pengunjung hari ini</span>
            </button>
          )}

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

          {!isNarrow && profile}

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

          <button
            type="button"
            className="icon-btn header-theme"
            onClick={toggleTheme}
            title={themeLabel}
            aria-label={themeLabel}
          >
            {isDark ? <Sun size={21} /> : <Moon size={21} />}
          </button>

          <div ref={moreWrapRef} id="headerMoreWrap">
            <button
              type="button"
              className="icon-btn header-menu-btn"
              id="headerMoreBtn"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label={moreOpen ? "Tutup menu" : "Menu"}
              aria-controls="headerMoreMenu"
              aria-expanded={moreOpen}
            >
              {moreOpen ? <X size={22} strokeWidth={2.75} /> : <Menu size={22} strokeWidth={2.75} />}
              <span>Menu</span>
            </button>

            <div className={`header-more-menu${moreOpen ? " open" : ""}`} id="headerMoreMenu">
              {isNarrow && profile}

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
                <Settings2 size={19} /> Pengaturan
              </Link>

              <Link to="/changelog" className="header-more-item" onClick={() => setMoreOpen(false)}>
                <History size={19} /> Riwayat pembaruan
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
                    <Eye size={19} /> Pengunjung hari ini
                  </span>
                  <b id="headerMoreVisitorCount">
                    {visitorCount}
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

              {user && (
                <button
                  type="button"
                  className="header-more-item danger"
                  id="headerMoreLogout"
                  style={{ display: "flex" }}
                  onClick={handleLogout}
                >
                  <i className="fa-solid fa-arrow-right-from-bracket" /> Keluar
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
