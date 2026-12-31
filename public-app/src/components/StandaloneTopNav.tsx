import * as React from "react";
import { Link } from "react-router-dom";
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
 * Header halaman Changelog dan Pengaturan tanpa BottomNav.
 */
export function StandaloneTopNav({
  subtitle = "SMK Taruna Harapan 1 Cipatat",
  extraBefore,
  showThemeToggle = false,
}: StandaloneTopNavProps) {
  const { user, isOsis, logout } = useAuth();
  const { getWebFotoUrl } = useSiteEdit();
  const { isDark, setTheme } = useTheme();

  const logoSrc = getWebFotoUrl("logo1") || "/logo.png";
  const displayName = user?.nama || user?.username || "";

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

        {user && (
          <div id="areaAuth">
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
          </div>
        )}
      </div>
    </header>
  );
}
