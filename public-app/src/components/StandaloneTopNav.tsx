import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { useTheme } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";

interface StandaloneTopNavProps {
  subtitle?: string;
  extraBefore?: React.ReactNode;
  showThemeToggle?: boolean;
}

/**
 * Header atas 1:1 untuk halaman standalone publik (Changelog, Polling,
 * Hasil Wawancara, Pengaturan) — memakai .top-nav tanpa BottomNav.
 */
export function StandaloneTopNav({
  subtitle = "SMK Taruna Harapan 1 Cipatat",
  extraBefore,
  showThemeToggle = false,
}: StandaloneTopNavProps) {
  const location = useLocation();
  const { user, isOsis, logout } = useAuth();
  const { getWebFotoUrl } = useSiteEdit();
  const { isDark, setTheme } = useTheme();

  const logoSrc = getWebFotoUrl("logo1") || "/logo.png";
  const displayName = user?.nama || user?.username || "";

  const saveBack = () => {
    try {
      const target = `${location.pathname}${location.search || ""}`;
      if (target.startsWith("/")) {
        sessionStorage.setItem("osis_login_back", target);
      }
    } catch {
      // Abaikan
    }
  };

  const handleLogout = () => {
    if (!window.confirm("Yakin mau logout?")) return;
    void logout().then(() => {
      toast.success("Berhasil keluar.");
    });
  };

  return (
    <header className="top-nav">
      <Link to="/" className="brand">
        <div className="logo-box">
          <img src={logoSrc} data-foto="logo1" alt="Logo OSIS" />
        </div>
        <div className="brand-text">
          <h2>OSIS TARPAN ONE</h2>
          <p>{subtitle}</p>
        </div>
      </Link>

      <div className="top-nav-extra">
        {extraBefore}

        {showThemeToggle && (
          <button
            type="button"
            className="icon-btn"
            title={isDark ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
            aria-label={isDark ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
            onClick={() => setTheme(isDark ? "light" : "dark")}
          >
            <i className={`fa-solid ${isDark ? "fa-sun" : "fa-moon"}`} />
          </button>
        )}

        <div id="areaAuth">
          {!user ? (
            <Link to="/login" className="btn btn-red btn-sm" onClick={saveBack}>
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
                aria-label="Keluar"
                onClick={handleLogout}
              >
                <i className="fa-solid fa-arrow-right-from-bracket" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
