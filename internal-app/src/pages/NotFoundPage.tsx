import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  Megaphone,
  MessagesSquare,
  Moon,
  QrCode,
  Sun,
} from "lucide-react";
import { OsisGoPill } from "@/components/osis/OsisKit";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";
import "@/styles/login.css";

interface NotFoundPageProps {
  /** Tampilkan sebagai kartu di dalam AppShell (tanpa header/background penuh). */
  embedded?: boolean;
}

export function NotFoundPage({ embedded = false }: NotFoundPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const wrongPath = `${location.pathname}${location.search || ""}`;

  React.useEffect(() => {
    const prev = document.title;
    document.title = "404 — Halaman Tidak Ditemukan · OSIS TARPAN ONE";
    return () => {
      document.title = prev;
    };
  }, []);

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(isAuthenticated ? "/" : "/login", { replace: true });
    }
  }

  const body = (
    <div className="flex flex-col items-center gap-4 text-center">
      {/* 404 Neo-Brutalist Stamp */}
      <div className="relative inline-flex items-center justify-center">
        <div className="flex items-center gap-3 rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--yellow)] px-6 py-3 text-[var(--on-yellow)] shadow-[6px_6px_0_var(--sh)] -rotate-2">
          <Compass className="h-9 w-9 sm:h-11 sm:w-11 shrink-0" strokeWidth={2.6} />
          <span className="font-mono text-5xl sm:text-6xl font-black leading-none tracking-tight">
            404
          </span>
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--ink)]">
          Halaman Tidak Ditemukan
        </h2>
        <p className="mx-auto max-w-md text-xs sm:text-sm font-semibold leading-relaxed text-[var(--gray)]">
          Alamat yang kamu buka gak terdaftar di Portal OSIS atau mungkin udah
          berubah. Cek lagi URL-nya ya.
        </p>
      </div>

      {/* Path yang diakses */}
      <div className="w-full max-w-md overflow-x-auto rounded-[12px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] px-3.5 py-2 font-mono text-xs font-extrabold text-[var(--red)]">
        {wrongPath}
      </div>

      {/* Tombol Aksi Utama */}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Button type="button" variant="outline" size="sm" onClick={handleBack}>
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </Button>

        {isAuthenticated ? (
          <Button asChild size="sm">
            <Link to="/">
              <LayoutDashboard className="h-4 w-4" />
              <span>Ke Dashboard</span>
            </Link>
          </Button>
        ) : (
          <>
            <Button asChild size="sm">
              <Link to="/login">
                <LogIn className="h-4 w-4" />
                <span>Login Pengurus</span>
              </Link>
            </Button>
            <Button asChild variant="yellow" size="sm">
              <a href={APP_CONFIG.PUBLIC_SITE_URL}>
                <span>Web OSIS</span>
              </a>
            </Button>
          </>
        )}
      </div>

      {/* Pintasan cepat saat sudah login */}
      {isAuthenticated && (
        <div className="mt-2 w-full border-t-2 border-dashed border-[var(--line)] pt-4 space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--gray)]">
            Atau langsung ke halaman ini
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <OsisGoPill to="/kalender">
              <CalendarCheck className="h-3.5 w-3.5" />
              <span>Kalender</span>
            </OsisGoPill>
            <OsisGoPill to="/absensi-qr">
              <QrCode className="h-3.5 w-3.5" />
              <span>Absen QR</span>
            </OsisGoPill>
            <OsisGoPill to="/informasi">
              <Megaphone className="h-3.5 w-3.5" />
              <span>Informasi</span>
            </OsisGoPill>
            <OsisGoPill to="/wawancara">
              <MessagesSquare className="h-3.5 w-3.5" />
              <span>Wawancara</span>
            </OsisGoPill>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center py-6">
        <div className="osis-view-enter w-full max-w-[560px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]">
          <div className="osis-login-stripes" aria-hidden="true" />
          <div className="p-6 sm:p-8">{body}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="osis-login-bg flex min-h-dvh flex-col items-center justify-center px-3 py-6 sm:p-6">
      <div className="osis-view-enter w-full max-w-[560px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[7px_7px_0_var(--sh)]">
        <div className="osis-login-stripes" aria-hidden="true" />

        <header className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--bd)] bg-[var(--inv-bg)] px-4 py-3.5 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/logo.png"
              alt="Logo OSIS"
              className="block h-11 w-11 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yellow)] px-2 py-0.5 text-[9.5px] font-black uppercase tracking-[0.08em] text-[var(--on-yellow)]">
                <GraduationCap className="h-2.5 w-2.5" strokeWidth={2.8} />
                <span>Portal Internal OSIS</span>
              </span>
              <h1 className="mt-0.5 truncate text-base font-black leading-tight tracking-tight text-white sm:text-lg">
                OSIS TARPAN ONE
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border-2 border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
            title={isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
            aria-label="Ganti tema"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-[var(--yellow)]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        <main className="p-6 sm:p-8">{body}</main>
      </div>
    </div>
  );
}
