import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Info,
  LayoutDashboard,
  Loader2,
  LogIn,
  Moon,
  Smartphone,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getOsisUserByAuthId } from "@/lib/auth-api";
import { APP_CONFIG } from "@/lib/config";
import {
  captureMigrasiHandoffFromLocation,
  clearPendingMigrasiHandoff,
  getPendingMigrasiHandoff,
  type MigrasiHandoffPayload,
} from "@/lib/migrasi-handoff";
import { getFoto } from "@/lib/r2";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import "@/styles/login.css";

type HandoffState =
  | { status: "idle" }
  | { status: "processing" }
  | { status: "success"; nama: string }
  | { status: "error"; title: string; message: string; isNonOsis?: boolean };

const VALID_SLUGS: Record<string, string> = {
  anggota: "/anggota",
  informasi: "/informasi",
  kalender: "/kalender",
  agenda: "/agenda",
  keuangan: "/keuangan",
  "uang-kas": "/uang-kas",
  tabungan: "/tabungan",
  absensi: "/absensi",
  "absensi-kegiatan": "/absensi-kegiatan",
  "absensi-panitia": "/absensi-panitia",
  "absensi-qr": "/absensi-qr",
  notulensi: "/notulensi",
  "program-bulanan": "/program-bulanan",
  "program-tahunan": "/program-tahunan",
  poster: "/poster",
  wawancara: "/wawancara",
  "hasil-wawancara": "/hasil-wawancara",
  tes: "/tes",
  profil: "/profil",
  changelog: "/changelog",
  tema: "/tema",
  users: "/users",
  logs: "/logs",
  notifikasi: "/notifikasi",
};

function getInitials(name: string | null | undefined): string {
  const s = String(name || "OS").trim();
  if (!s) return "OS";
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

function detectPlatform() {
  if (typeof navigator === "undefined") {
    return { isAndroid: false, isIOS: false, isStandalone: false };
  }
  const ua = navigator.userAgent || "";
  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    Boolean(window.matchMedia?.("(display-mode: standalone)").matches) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return { isAndroid, isIOS, isStandalone };
}

// Deduplikasi eksekusi StrictMode agar setSession tidak terpanggil dua kali
let activeMigrationPromise: Promise<{
  ok: boolean;
  nama?: string;
  next?: string;
  title?: string;
  message?: string;
  isNonOsis?: boolean;
}> | null = null;

async function runSessionHandoff(payload: MigrasiHandoffPayload) {
  const { error: setErr } = await supabase.auth.setSession({
    access_token: payload.accessToken,
    refresh_token: payload.refreshToken,
  });

  if (setErr) {
    // Mungkin token handoff sudah pernah dipakai tapi browser ini sudah punya sesi valid
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session?.user?.id) {
      const existingRow = await getOsisUserByAuthId(existing.session.user.id);
      if (existingRow) {
        return {
          ok: true,
          nama: existingRow.nama || existingRow.username,
          next: payload.next || "/",
        };
      }
    }
    return {
      ok: false,
      title: "Sesi Lama Sudah Kedaluwarsa",
      message:
        "Link pindah akun sudah tidak berlaku atau pernah dipakai. Tenang — kamu tinggal masuk manual pakai username & password OSIS kamu.",
    };
  }

  const { data: sessData } = await supabase.auth.getSession();
  const authUid = sessData.session?.user?.id;
  if (!authUid) {
    return {
      ok: false,
      title: "Gagal Memindahkan Sesi",
      message:
        "Sesi akun belum terbaca. Silakan login manual pakai username & password OSIS kamu.",
    };
  }

  const osisRow = await getOsisUserByAuthId(authUid);
  if (!osisRow) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return {
      ok: false,
      isNonOsis: true,
      title: "Khusus Pengurus OSIS",
      message:
        "Akun yang kamu pakai di web lama bukan akun pengurus OSIS. Portal internal ini khusus untuk pengurus OSIS aktif.",
    };
  }

  return {
    ok: true,
    nama: osisRow.nama || osisRow.username,
    next: payload.next || "/",
  };
}

export function MigrasiPage() {
  const { user, isAuthenticated, loading, refreshAuth } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [handoffState, setHandoffState] = React.useState<HandoffState>(() => {
    const hasToken = Boolean(
      getPendingMigrasiHandoff() || captureMigrasiHandoffFromLocation(),
    );
    return hasToken ? { status: "processing" } : { status: "idle" };
  });
  const [apkClicked, setApkClicked] = React.useState(false);
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  const { isAndroid, isIOS, isStandalone } = React.useMemo(
    () => detectPlatform(),
    [],
  );

  const fromSlug = (searchParams.get("from") || "").trim().toLowerCase();
  const nextRoute = VALID_SLUGS[fromSlug] || "";
  const loginState = nextRoute ? { from: { pathname: nextRoute } } : undefined;
  const dashboardTarget = nextRoute || "/";
  const apkVer = APP_CONFIG.APK_LATEST_VERSION_NAME;

  React.useEffect(() => {
    document.title = "Pindah ke Aplikasi Baru — OSIS TARPAN ONE";
  }, []);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [user?.foto]);

  // Proses token auto-login (#at=...&rt=...) jika ada; jika tidak, tampilkan panduan migrasi
  React.useEffect(() => {
    let alive = true;
    const payload =
      getPendingMigrasiHandoff() || captureMigrasiHandoffFromLocation();

    if (!payload) {
      setHandoffState((prev) =>
        prev.status === "processing" ? { status: "idle" } : prev,
      );
      return;
    }

    setHandoffState({ status: "processing" });

    if (!activeMigrationPromise) {
      activeMigrationPromise = runSessionHandoff(payload).finally(() => {
        clearPendingMigrasiHandoff();
        window.setTimeout(() => {
          activeMigrationPromise = null;
        }, 1500);
      });
    }

    void activeMigrationPromise.then(async (res) => {
      if (!alive) return;
      if (!res.ok) {
        setHandoffState({
          status: "error",
          title: res.title || "Gagal Pindah Akun",
          message:
            res.message ||
            "Silakan login manual pakai username & password OSIS kamu.",
          isNonOsis: res.isNonOsis,
        });
        return;
      }

      await refreshAuth();
      if (!alive) return;

      const nama = res.nama || "Pengurus OSIS";
      setHandoffState({ status: "success", nama });
      toast.success(`Selamat datang di aplikasi baru, ${nama}!`);

      window.setTimeout(() => {
        if (alive) {
          navigate(res.next || "/", { replace: true });
        }
      }, 650);
    });

    return () => {
      alive = false;
    };
  }, [navigate, refreshAuth]);

  // Mode Auto-Login Handoff (#at=&rt=)
  if (handoffState.status !== "idle") {
    return (
      <div className="osis-login-bg flex min-h-dvh items-center justify-center px-4 py-8 text-[var(--ink)]">
        <div className="w-full max-w-[440px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]">
          <div className="osis-login-stripes" aria-hidden="true" />

          <div className="flex flex-col items-center p-6 text-center sm:p-7">
            {handoffState.status === "processing" && (
              <>
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
                  <Loader2 className="h-7 w-7 animate-spin" strokeWidth={2.5} />
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-[0.1em] text-[var(--red)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Auto-Login Migrasi
                </span>
                <h1 className="mt-1 text-xl font-black tracking-[-0.02em]">
                  Menyiapkan Akun Kamu...
                </h1>
                <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                  Memindahkan sesi pengurus OSIS dari web lama ke aplikasi baru.
                  Tunggu sebentar ya.
                </p>
              </>
            )}

            {handoffState.status === "success" && (
              <>
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] shadow-[3px_3px_0_var(--sh)]">
                  <CheckCircle2 className="h-7 w-7" strokeWidth={2.5} />
                </span>
                <span className="text-[11px] font-black uppercase tracking-[0.1em] text-[var(--green)]">
                  Berhasil Masuk
                </span>
                <h1 className="mt-1 text-xl font-black tracking-[-0.02em]">
                  Halo, {handoffState.nama}!
                </h1>
                <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                  Akun kamu sudah aktif di OSIS TARPAN ONE versi baru.
                  Mengarahkan ke dashboard...
                </p>
              </>
            )}

            {handoffState.status === "error" && (
              <>
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[3px_3px_0_var(--sh)]">
                  <AlertCircle className="h-7 w-7" strokeWidth={2.5} />
                </span>
                <h1 className="text-xl font-black tracking-[-0.02em]">
                  {handoffState.title}
                </h1>
                <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                  {handoffState.message}
                </p>

                <div className="mt-5 flex w-full flex-col gap-2">
                  {!handoffState.isNonOsis && (
                    <Button
                      asChild
                      size="lg"
                      className="min-h-[44px] w-full font-black"
                    >
                      <Link to="/login" state={loginState} replace>
                        <LogIn className="h-4 w-4" strokeWidth={2.5} />
                        <span>Masuk Manual</span>
                      </Link>
                    </Button>
                  )}
                  <a
                    href={APP_CONFIG.PUBLIC_SITE_URL}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-4 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Kembali ke Beranda Publik</span>
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Mode Halaman Panduan Migrasi & Download APK (app.osistarpanone.my.id/migrasi)
  const displayName = user?.nama || user?.username || "Pengurus OSIS";
  const metaParts: string[] = [];
  if (user?.username) metaParts.push(`@${user.username}`);
  if (user?.jabatan) metaParts.push(user.jabatan);
  if (user?.angkatan) metaParts.push(user.angkatan);
  const metaLine = metaParts.join(" · ") || "Pengurus OSIS";
  const fotoUrl = !avatarFailed && user?.foto ? getFoto(user.foto) : "";
  const showAndroidTwoStep = isAndroid && !isStandalone;

  return (
    <div className="osis-login-bg flex min-h-dvh flex-col items-center justify-center px-3.5 py-6 pb-8 text-[var(--ink)]">
      <main className="w-full max-w-[520px]">
        <section className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]">
          <div className="osis-login-stripes" aria-hidden="true" />

          <div className="p-5 sm:p-6">
            {/* Header Brand + Versi + Toggle Tema */}
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                <div className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center overflow-hidden rounded-[12px] sm:rounded-[13px] border-[2.5px] border-[var(--bd)] bg-white shadow-[3px_3px_0_var(--sh)]">
                  <img
                    src="/icons/icon-192.png"
                    alt="Logo OSIS TARPAN ONE"
                    className="h-[30px] w-[30px] sm:h-[34px] sm:w-[34px] object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-[0.92rem] sm:text-[1.02rem] font-black leading-[1.1] tracking-[-0.02em]">
                    OSIS TARPAN ONE
                  </h1>
                  <p className="mt-0.5 truncate text-[0.69rem] sm:text-[0.74rem] font-bold text-[var(--gray)]">
                    Dashboard Pengurus Baru
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 sm:px-2.5 sm:py-1 text-[0.68rem] sm:text-[0.72rem] font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                  <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={2.6} />
                  <span>v{apkVer}</span>
                </span>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
                  title={isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
                  aria-label="Ganti tema"
                >
                  {isDark ? (
                    <Sun className="h-4 w-4 text-[var(--yellow)]" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <h2 className="mb-1.5 text-[1.38rem] font-black leading-[1.15] tracking-[-0.025em]">
              Dashboard OSIS Sudah Pindah!
            </h2>
            <p className="mb-4 text-[0.86rem] font-semibold leading-[1.5] text-[var(--gray)]">
              Aplikasi operasional OSIS sekarang sudah pindah ke portal baru di{" "}
              <strong className="font-extrabold text-[var(--ink)]">
                app.osistarpanone.my.id
              </strong>
              .
            </p>

            {/* Loading cek sesi */}
            {loading && !isAuthenticated && (
              <div
                className="flex items-center justify-center gap-2.5 py-7 text-[0.88rem] font-extrabold text-[var(--gray)]"
                role="status"
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Mengecek akun OSIS kamu...</span>
              </div>
            )}

            {/* Kartu akun aktif jika sudah login */}
            {isAuthenticated && user && (
              <div className="mb-4 flex items-center gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] px-3.5 py-3">
                <div className="grid h-[42px] w-[42px] shrink-0 place-items-center overflow-hidden rounded-[12px] border-2 border-[var(--bd)] bg-[var(--red)] text-[0.95rem] font-black text-white">
                  {fotoUrl ? (
                    <img
                      src={fotoUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    getInitials(displayName)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.92rem] font-black">
                    {displayName}
                  </p>
                  <p className="mt-0.5 truncate text-[0.74rem] font-bold text-[var(--gray)]">
                    {metaLine}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-[9px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-1 text-[0.68rem] font-black text-[var(--tone-green-fg)]">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={2.6} />
                  <span>Aktif</span>
                </span>
              </div>
            )}

            {/* Alur Utama: Android (2 Langkah: Download APK -> Masuk / Buka App) vs iPhone/Desktop */}
            {(!loading || isAuthenticated) && (
              <>
                {showAndroidTwoStep ? (
                  <div className="flex flex-col gap-3">
                    <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-3.5 shadow-[3px_3px_0_var(--sh)]">
                      <div className="mb-2.5 flex items-center gap-2.5">
                        <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[0.78rem] font-black text-[var(--on-yellow)]">
                          1
                        </span>
                        <h3 className="text-[0.9rem] font-black">
                          Download &amp; Install Aplikasi Android
                        </h3>
                      </div>

                      <a
                        href={APP_CONFIG.APK_DOWNLOAD_URL}
                        rel="noopener noreferrer"
                        onClick={() => setApkClicked(true)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-4 py-2.5 text-[0.88rem] font-black text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--sh)]"
                      >
                        <Download className="h-4 w-4 shrink-0" strokeWidth={2.6} />
                        <span>Download OSIS-TARPAN-ONE.apk (v{apkVer})</span>
                      </a>

                      <p className="mt-2 text-[0.75rem] font-semibold leading-[1.45] text-[var(--gray)]">
                        Kalau Chrome/Play Protect memunculkan peringatan, klik{" "}
                        <strong className="font-extrabold text-[var(--ink)]">
                          Tetap download → Izinkan → Install
                        </strong>
                        .
                      </p>

                      {apkClicked && (
                        <div className="mt-2 flex items-center gap-1.5 text-[0.75rem] font-extrabold text-[var(--tone-green-fg)]">
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0"
                            strokeWidth={2.6}
                          />
                          <span>
                            Download dimulai — setelah selesai install, langsung
                            buka aplikasi atau klik Langkah 2!
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-3.5 shadow-[3px_3px_0_var(--sh)]">
                      <div className="mb-2.5 flex items-center gap-2.5">
                        <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--red)] text-[0.78rem] font-black text-white">
                          2
                        </span>
                        <h3 className="text-[0.9rem] font-black">
                          {isAuthenticated
                            ? "Buka Dashboard Pengurus"
                            : "Masuk ke Aplikasi Baru"}
                        </h3>
                      </div>

                      {isAuthenticated ? (
                        <Link
                          to={dashboardTarget}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--red)] px-4 py-2.5 text-[0.88rem] font-black text-white shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--sh)]"
                        >
                          <LayoutDashboard
                            className="h-4 w-4 shrink-0"
                            strokeWidth={2.5}
                          />
                          <span>Buka Dashboard Sekarang</span>
                        </Link>
                      ) : (
                        <Link
                          to="/login"
                          state={loginState}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--red)] px-4 py-2.5 text-[0.88rem] font-black text-white shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--sh)]"
                        >
                          <LogIn
                            className="h-4 w-4 shrink-0"
                            strokeWidth={2.5}
                          />
                          <span>Masuk ke Aplikasi Baru</span>
                        </Link>
                      )}

                      <p className="mt-2 text-[0.75rem] font-semibold leading-[1.45] text-[var(--gray)]">
                        {isAuthenticated
                          ? "Akun kamu sudah aktif di perangkat ini — tinggal langsung pakai aplikasi baru."
                          : "Setelah APK terpasang, buka aplikasi (atau klik tombol di atas) lalu masuk pakai username & password OSIS kamu."}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {isAuthenticated ? (
                      <Link
                        to={dashboardTarget}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--red)] px-4 py-2.5 text-[0.9rem] font-black text-white shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--sh)]"
                      >
                        <LayoutDashboard
                          className="h-4 w-4 shrink-0"
                          strokeWidth={2.5}
                        />
                        <span>Buka Dashboard OSIS</span>
                      </Link>
                    ) : (
                      <Link
                        to="/login"
                        state={loginState}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--red)] px-4 py-2.5 text-[0.9rem] font-black text-white shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--sh)]"
                      >
                        <LogIn
                          className="h-4 w-4 shrink-0"
                          strokeWidth={2.5}
                        />
                        <span>Masuk ke Aplikasi Baru</span>
                      </Link>
                    )}

                    {!isIOS && !isStandalone && (
                      <a
                        href={APP_CONFIG.APK_DOWNLOAD_URL}
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-4 py-2 text-[0.84rem] font-black text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--sh)]"
                      >
                        <Download
                          className="h-4 w-4 shrink-0"
                          strokeWidth={2.5}
                        />
                        <span>Download APK Android (v{apkVer})</span>
                      </a>
                    )}

                    {isIOS && !isStandalone && (
                      <div className="flex items-start gap-2 rounded-[13px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] px-3.5 py-3 text-[0.76rem] font-bold leading-[1.5]">
                        <Smartphone
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--red)]"
                          strokeWidth={2.4}
                        />
                        <span>
                          <strong className="font-black">
                            Pengguna iPhone:
                          </strong>{" "}
                          Tekan tombol{" "}
                          <strong className="font-black">Share</strong> (kotak
                          panah atas di Safari) → pilih{" "}
                          <strong className="font-black">
                            Tambah ke Layar Utama
                          </strong>{" "}
                          agar tampil penuh seperti aplikasi &amp; notifikasi
                          aktif.
                        </span>
                      </div>
                    )}

                    {!isAuthenticated && (
                      <div className="flex items-start gap-2 rounded-[13px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] px-3.5 py-3 text-[0.76rem] font-bold leading-[1.5]">
                        <Info
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--red)]"
                          strokeWidth={2.4}
                        />
                        <span>
                          Masuk menggunakan{" "}
                          <strong className="font-black">
                            username &amp; password pengurus OSIS
                          </strong>{" "}
                          kamu seperti biasa. Semua data, absensi, keuangan, &amp;
                          hak akses tetap tersimpan aman.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Footer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-dashed border-[var(--line)] pt-3.5 text-[0.76rem] font-extrabold">
              <a
                href={APP_CONFIG.PUBLIC_SITE_URL}
                className="inline-flex items-center gap-1.5 text-[var(--gray)] transition-colors hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke Beranda Publik</span>
              </a>
              <span className="inline-flex items-center gap-1 text-[var(--red)]">
                <span>app.osistarpanone.my.id</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
