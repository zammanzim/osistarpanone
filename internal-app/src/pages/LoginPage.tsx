import * as React from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  Eye,
  EyeOff,
  GraduationCap,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";
import {
  forgetRememberedAccount,
  isRememberEnabled,
  readRememberedAccount,
} from "@/lib/remembered-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "@/styles/login.css";

/**
 * Halaman Login 1:1 (paritas login.html + assets/css/public/login.css):
 * Split Bento Neo-Brutalism — Panel Brand gelap di kiri (ringkas di mobile),
 * Panel Form Masuk di kanan dengan input berikon, hint dashed, dan footer.
 */
export function LoginPage() {
  const { isAuthenticated, loading, login, resumeRemembered } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [remember, setRemember] = React.useState(isRememberEnabled);
  const [account, setAccount] = React.useState(readRememberedAccount);

  async function handleResume() {
    if (submitting) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      await resumeRemembered();
      toast.success("Berhasil masuk! Selamat bertugas.");
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal masuk. Cek koneksi.",
      );
      setAccount(readRememberedAccount());
    } finally {
      setSubmitting(false);
    }
  }

  function handleOtherAccount() {
    forgetRememberedAccount();
    setAccount(null);
    setPassword("");
    setErrorMsg("");
  }

  const fromLoc = (
    location.state as {
      from?: { pathname?: string; search?: string; hash?: string };
    } | null
  )?.from;
  const from = fromLoc?.pathname
    ? `${fromLoc.pathname}${fromLoc.search || ""}${fromLoc.hash || ""}`
    : "/";

  if (!loading && isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg("");

    if (!username.trim() && !account) {
      setErrorMsg("Username diisi dulu yaa.");
      return;
    }
    if (!password) {
      setErrorMsg("Password diisi dulu yaa.");
      return;
    }

    setSubmitting(true);
    try {
      await login(account ? account.username : username, password, remember);
      toast.success("Berhasil masuk! Selamat bertugas.");
      navigate(from, { replace: true });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal masuk. Cek koneksi.";
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="osis-login-bg flex min-h-dvh items-center justify-center p-[18px]">
      <div className="flex w-full justify-center">
        <div className="osis-view-enter grid w-full max-w-[860px] grid-cols-1 overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[7px_7px_0_var(--sh)] md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          {/* ===== PANEL KIRI: Identitas OSIS (Gelap di Desktop, Header Ringkas di Mobile) ===== */}
          <section
            aria-label="Tentang OSIS TARPAN ONE"
            className="relative flex flex-col justify-between border-b-[3px] border-[var(--bd)] bg-[var(--inv-bg)] text-white md:border-b-0 md:border-r-[3px]"
          >
            <div className="osis-login-stripes" aria-hidden="true" />

            <div className="flex flex-1 flex-col gap-3.5 px-[18px] py-4 md:justify-between md:px-[26px] md:pt-7 md:pb-6">
              <div>
                <div className="flex items-center gap-[13px] md:flex-col md:items-start md:gap-3.5">
                  <img
                    src="/logo.png"
                    alt="Logo OSIS"
                    className="block h-[60px] w-[60px] shrink-0 object-contain md:h-[86px] md:w-[86px]"
                  />
                  <div className="min-w-0">
                    <span className="mb-[5px] inline-flex items-center gap-1.5 rounded-full bg-[var(--yellow)] px-[9px] py-[2px] text-[0.6rem] font-black uppercase tracking-[0.06em] text-[var(--on-yellow)]">
                      <GraduationCap className="h-3 w-3" strokeWidth={2.6} />
                      <span>SMKS Taruna Harapan 1 Cipatat</span>
                    </span>
                    <h2 className="m-0 text-[clamp(1.08rem,3vw,1.55rem)] font-black leading-[1.08] tracking-[-0.02em] text-white">
                      OSIS TARPAN ONE
                    </h2>
                  </div>
                </div>

                <p className="mt-2 hidden text-[0.84rem] font-medium leading-[1.5] text-white/78 md:block">
                  Portal internal resmi untuk pengurus OSIS SMK Taruna Harapan 1
                  Cipatat.
                </p>
              </div>

              {/* 3 Perk Cards (Desktop >=768px) */}
              <div className="mt-2 hidden flex-col gap-[9px] md:flex">
                <div className="flex items-start gap-2.5 rounded-[13px] border-[1.5px] border-white/16 bg-white/[0.07] px-[11px] py-2.5">
                  <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-[var(--red)] text-white">
                    <LayoutGrid className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <b className="block text-[0.78rem] font-extrabold leading-tight text-white">
                      Dashboard Pengurus OSIS
                    </b>
                    <small className="mt-0.5 block text-[0.68rem] font-semibold leading-[1.35] text-white/70">
                      Kelola program, keuangan, absensi, agenda, &amp; poster
                      sesuai hak akses.
                    </small>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-[13px] border-[1.5px] border-white/16 bg-white/[0.07] px-[11px] py-2.5">
                  <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-[var(--yellow)] text-[var(--on-yellow)]">
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <b className="block text-[0.78rem] font-extrabold leading-tight text-white">
                      Akses Per Sekbid &amp; Angkatan
                    </b>
                    <small className="mt-0.5 block text-[0.68rem] font-semibold leading-[1.35] text-white/70">
                      Hak kendali RBAC &amp; scope angkatan otomatis sesuai akun
                      pengurusmu.
                    </small>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-[13px] border-[1.5px] border-white/16 bg-white/[0.07] px-[11px] py-2.5">
                  <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-[#7ee2a0] text-[#0b3b18]">
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <b className="block text-[0.78rem] font-extrabold leading-tight text-white">
                      Cepat, Ringan &amp; Tersinkron
                    </b>
                    <small className="mt-0.5 block text-[0.68rem] font-semibold leading-[1.35] text-white/70">
                      Terhubung langsung ke database OSIS &amp; penyimpanan
                      media R2.
                    </small>
                  </div>
                </div>
              </div>

              <div className="hidden border-t-[1.5px] border-dashed border-white/20 pt-2.5 text-[0.68rem] font-bold text-white/56 md:block">
                osistarpanone.my.id · Portal Internal OSIS
              </div>
            </div>
          </section>

          {/* ===== PANEL KANAN: Form Masuk Pengurus ===== */}
          <main className="flex flex-col justify-between bg-[var(--surface)] px-5 pt-[22px] pb-5 text-left md:px-7 md:pt-7 md:pb-6">
            <div>
              {/* Top Pill Indicator (paritas visual tab bar atas) */}
              <div className="mb-[18px] flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] px-3 py-1.5 text-[0.76rem] font-black text-[var(--yellow)] shadow-[2.5px_2.5px_0_var(--sh)]">
                  <LogIn className="h-3.5 w-3.5" strokeWidth={2.6} />
                  <span>Masuk Pengurus OSIS</span>
                </div>

                <button
                  type="button"
                  onClick={toggleTheme}
                  title={isDark ? "Ubah ke Mode Terang" : "Ubah ke Mode Gelap"}
                  aria-label={isDark ? "Mode terang" : "Mode gelap"}
                  className="osis-top-ctrl grid h-9 w-9 shrink-0 place-items-center rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] cursor-pointer"
                >
                  {isDark ? (
                    <Sun className="h-4 w-4 text-[var(--yellow)]" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Heading */}
              <div className="mb-4">
                <h1 className="m-0 text-[1.42rem] font-black leading-[1.15] tracking-[-0.01em] text-[var(--ink)]">
                  {account ? "Selamat Datang Kembali!" : "Selamat Datang!"}
                </h1>
                <p className="mt-1 text-[0.8rem] font-semibold text-[var(--gray)]">
                  {account
                    ? account.refreshToken
                      ? "Lanjut pakai akun yang terakhir dipakai di perangkat ini."
                      : "Sesi kamu habis. Masukkan password untuk lanjut."
                    : "Masuk pakai username & password akun pengurus OSIS kamu."}
                </p>
              </div>

              {/* Form */}
              {account && (
                <div className="mb-3 flex items-center gap-3 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-3 shadow-[3px_3px_0_var(--sh)]">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] text-base font-black text-[var(--on-yellow)]">
                    {(account.nama || account.username).trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-black text-[var(--ink)]">
                      {account.nama}
                    </div>
                    <div className="truncate text-[0.72rem] font-bold text-[var(--gray)]">
                      @{account.username}
                      {account.jabatan ? ` · ${account.jabatan}` : ""}
                    </div>
                  </div>
                </div>
              )}

              {account && account.refreshToken && (
                <div className="space-y-3">
                  <Button
                    type="button"
                    size="lg"
                    className="min-h-[44px] w-full text-[0.9rem] font-black"
                    disabled={submitting}
                    onClick={() => void handleResume()}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Memproses...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4" strokeWidth={2.5} />
                        <span>
                          Masuk sebagai{" "}
                          {account.nama.trim().split(/\s+/)[0] || account.username}
                        </span>
                      </>
                    )}
                  </Button>
                  {errorMsg && (
                    <div
                      role="alert"
                      className="osis-view-enter flex items-start gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3 py-[9px] text-[0.78rem] font-extrabold leading-[1.4] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleOtherAccount}
                    disabled={submitting}
                    className="w-full cursor-pointer text-center text-[0.78rem] font-extrabold text-[var(--gray)] underline-offset-2 hover:text-[var(--ink)] hover:underline"
                  >
                    Pakai akun lain
                  </button>
                </div>
              )}

              {!(account && account.refreshToken) && (
              <form onSubmit={handleSubmit} className="space-y-3">
                {!account && (
                <div>
                  <label
                    htmlFor="login-username"
                    className="mb-[5px] block text-[0.7rem] font-black uppercase tracking-[0.05em] text-[var(--ink)]"
                  >
                    Username
                  </label>
                  <div className="relative flex items-center">
                    <AtSign
                      aria-hidden="true"
                      className="pointer-events-none absolute left-[13px] h-4 w-4 text-[var(--gray)]"
                    />
                    <Input
                      id="login-username"
                      type="text"
                      maxLength={30}
                      autoComplete="username"
                      autoFocus
                      placeholder="Masukkan username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={submitting}
                      className="h-11 pl-[38px]"
                    />
                  </div>
                </div>
                )}

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-[5px] block text-[0.7rem] font-black uppercase tracking-[0.05em] text-[var(--ink)]"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute left-[13px] h-4 w-4 text-[var(--gray)]"
                    />
                    <Input
                      id="login-password"
                      type={showPw ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Masukkan password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={submitting}
                      className="h-11 pl-[38px] pr-[42px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      title={
                        showPw ? "Sembunyikan password" : "Tampilkan password"
                      }
                      aria-label={
                        showPw ? "Sembunyikan password" : "Tampilkan password"
                      }
                      className="absolute right-[7px] grid h-[30px] w-[30px] place-items-center rounded-[8px] text-[var(--gray)] transition-colors hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {showPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {!account && (
                  <label className="flex cursor-pointer select-none items-center gap-2 text-[0.8rem] font-extrabold text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      disabled={submitting}
                      className="h-4 w-4 cursor-pointer accent-[var(--red)]"
                    />
                    <span>Ingat saya</span>
                  </label>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="mt-1 min-h-[44px] w-full text-[0.9rem] font-black"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" strokeWidth={2.5} />
                      <span>Masuk Sekarang</span>
                    </>
                  )}
                </Button>

                {/* Error Alert Box (.login-error) */}
                {errorMsg && (
                  <div
                    role="alert"
                    className="osis-view-enter mt-3 flex items-start gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3 py-[9px] text-[0.78rem] font-extrabold leading-[1.4] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}
                {account && (
                  <button
                    type="button"
                    onClick={handleOtherAccount}
                    disabled={submitting}
                    className="w-full cursor-pointer text-center text-[0.78rem] font-extrabold text-[var(--gray)] underline-offset-2 hover:text-[var(--ink)] hover:underline"
                  >
                    Pakai akun lain
                  </button>
                )}
              </form>
              )}
            </div>

            {/* Footer (.login-foot) */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-dashed border-[var(--line)] pt-[13px]">
              <a
                href={APP_CONFIG.PUBLIC_SITE_URL}
                className="inline-flex items-center gap-1.5 text-[0.78rem] font-extrabold text-[var(--gray)] transition-colors hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke beranda</span>
              </a>
              <span className="text-[0.72rem] font-extrabold text-[var(--red-dark)]">
                osistarpanone.my.id
              </span>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
