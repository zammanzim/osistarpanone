import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import { supabase } from "@/lib/supabase";

interface OsisLookupRow {
  id: number;
  username?: string;
  nama?: string;
  jabatan?: string | null;
  foto?: string | null;
  bio?: string | null;
  angkatan?: string | null;
  angkatan_id?: number | null;
  auth_id?: string | null;
  auth_email?: string | null;
  sudah_tertaut?: boolean;
}

interface BiasaLookupRow {
  id: number;
  username?: string;
  nama?: string;
  auth_id?: string | null;
  auth_email?: string | null;
}

function emailKlaimOsis(id: number): string {
  return `osis-${id}@${APP_CONFIG.AUTH_EMAIL_DOMAIN}`;
}

function emailUntukOsis(row: OsisLookupRow): string {
  const saved = String(row.auth_email || "").trim();
  if (saved && saved.includes("@")) return saved;
  return emailKlaimOsis(row.id);
}

function emailKlaimBiasa(id: number): string {
  return `biasa-${id}@${APP_CONFIG.AUTH_EMAIL_DOMAIN}`;
}

function emailUntukBiasa(row: BiasaLookupRow): string {
  const saved = String(row.auth_email || "").trim();
  if (saved && saved.includes("@")) return saved;
  return emailKlaimBiasa(row.id);
}

async function getOsisUser(username: string): Promise<OsisLookupRow | null> {
  const { data, error } = await supabase.rpc("cari_osis_login", {
    p_username: username || "",
  });
  if (!error) return (data as OsisLookupRow | null) || null;
  if (!/cari_osis_login|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
    throw error;
  }
  const fallback = await supabase
    .from("osis_users")
    .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
    .eq("username", username)
    .maybeSingle();
  if (fallback.error) throw fallback.error;
  return (fallback.data as OsisLookupRow | null) || null;
}

async function getOsisUserById(id: number): Promise<OsisLookupRow | null> {
  const { data, error } = await supabase
    .from("osis_users")
    .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as OsisLookupRow | null) || null;
}

async function getOsisUserByAuthId(authId: string): Promise<OsisLookupRow | null> {
  if (!authId) return null;
  const { data, error } = await supabase
    .from("osis_users")
    .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
    .eq("auth_id", authId)
    .maybeSingle();
  if (error) return null;
  return (data as OsisLookupRow | null) || null;
}

async function getBiasaUser(username: string): Promise<BiasaLookupRow | null> {
  const { data, error } = await supabase.rpc("cari_biasa_login", {
    p_username: username || "",
  });
  if (!error) return (data as BiasaLookupRow | null) || null;
  if (!/cari_biasa_login|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
    throw error;
  }
  const fallback = await supabase
    .from("biasa_users")
    .select("id, username, nama, auth_id, auth_email")
    .eq("username", username)
    .maybeSingle();
  if (fallback.error) throw fallback.error;
  return (fallback.data as BiasaLookupRow | null) || null;
}

async function getBiasaUserById(id: number): Promise<BiasaLookupRow | null> {
  const { data, error } = await supabase
    .from("biasa_users")
    .select("id, username, nama, auth_id, auth_email")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as BiasaLookupRow | null) || null;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loginOsis, loginBiasa } = useAuth();
  const { getWebFotoUrl } = useSiteEdit();

  const [mode, setMode] = React.useState<"masuk" | "daftar">(() =>
    location.hash.toLowerCase() === "#daftar" ? "daftar" : "masuk",
  );
  const [sibuk, setSibuk] = React.useState(false);
  const [errMsg, setErrMsg] = React.useState("");

  // Masuk form
  const [loginUsername, setLoginUsername] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [showLoginPw, setShowLoginPw] = React.useState(false);

  // Daftar form
  const [daftarUsername, setDaftarUsername] = React.useState("");
  const [daftarNama, setDaftarNama] = React.useState("");
  const [daftarPassword, setDaftarPassword] = React.useState("");
  const [showDaftarPw, setShowDaftarPw] = React.useState(false);

  const step0Ref = React.useRef<HTMLDivElement>(null);
  const step1Ref = React.useRef<HTMLDivElement>(null);
  const loginPwRef = React.useRef<HTMLInputElement>(null);
  const daftarNamaRef = React.useRef<HTMLInputElement>(null);
  const daftarPwRef = React.useRef<HTMLInputElement>(null);
  const [winHeight, setWinHeight] = React.useState<number | undefined>(undefined);

  const backTarget = React.useMemo(() => {
    try {
      const saved = sessionStorage.getItem("osis_login_back");
      if (saved && saved.startsWith("/")) return saved;
    } catch {
      // ignore
    }
    return "/";
  }, []);

  // Body class login-body 1:1 login.html
  React.useEffect(() => {
    document.body.classList.add("login-body");
    document.title = "Masuk — OSIS TARPAN ONE";
    return () => {
      document.body.classList.remove("login-body");
      document.title = "OSIS TARPAN ONE — SMK Taruna Harapan 1 Cipatat";
    };
  }, []);

  // Redirect otomatis jika sudah login
  React.useEffect(() => {
    if (user && (user.mode === "osis" || user.mode === "biasa")) {
      try {
        sessionStorage.removeItem("osis_login_back");
      } catch {
        // ignore
      }
      navigate(backTarget, { replace: true });
    }
  }, [user, navigate, backTarget]);

  const measureHeight = React.useCallback(() => {
    const el = mode === "daftar" ? step1Ref.current : step0Ref.current;
    if (el) setWinHeight(el.offsetHeight);
  }, [mode]);

  React.useEffect(() => {
    measureHeight();
    const raf = requestAnimationFrame(measureHeight);
    window.addEventListener("resize", measureHeight);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measureHeight);
    };
  }, [measureHeight]);

  const switchMode = (next: "masuk" | "daftar") => {
    setErrMsg("");
    setMode(next);
  };

  const lanjutMasukOsis = async (osisId: number) => {
    const fresh = await getOsisUserById(osisId);
    if (!fresh) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setErrMsg("Akun tidak terdaftar sebagai OSIS.");
      return;
    }
    const payload = {
      id: Number(fresh.id),
      username: String(fresh.username || ""),
      nama: String(fresh.nama || fresh.username || ""),
      jabatan: fresh.jabatan,
      foto: fresh.foto,
      bio: fresh.bio,
      angkatan: fresh.angkatan,
      angkatan_id: fresh.angkatan_id,
      auth_id: fresh.auth_id,
      auth_email: fresh.auth_email,
    };
    await loginOsis(payload);
    await Promise.race([
      aktivitasCatat("login", "Login", "", { ...payload, mode: "osis" }),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => {});
    try {
      sessionStorage.removeItem("osis_login_back");
    } catch {
      // ignore
    }
    navigate(backTarget, { replace: true });
  };

  const lanjutMasukBiasa = async (biasaId: number) => {
    let fresh: BiasaLookupRow | null = null;
    try {
      fresh = await getBiasaUserById(biasaId);
    } catch {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setErrMsg("Gagal masuk. Cek koneksi.");
      return;
    }
    if (!fresh) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setErrMsg("Akun tidak ditemukan.");
      return;
    }
    const payload = {
      id: Number(fresh.id),
      username: String(fresh.username || ""),
      nama: String(fresh.nama || fresh.username || ""),
      auth_id: fresh.auth_id,
      auth_email: fresh.auth_email,
    };
    loginBiasa(payload);
    await Promise.race([
      aktivitasCatat("login", "Login", "", { ...payload, mode: "biasa" }),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => {});
    try {
      sessionStorage.removeItem("osis_login_back");
    } catch {
      // ignore
    }
    navigate(backTarget, { replace: true });
  };

  const lanjutSesudahSignInOsis = async (
    row: OsisLookupRow,
    username: string,
    pw: string,
    sesi: { user?: { id?: string; email?: string } } | null,
  ) => {
    const uid = sesi?.user?.id || "";
    const mailSesi = String(sesi?.user?.email || "").toLowerCase();
    if (row.auth_id && uid && row.auth_id === uid) {
      await lanjutMasukOsis(row.id);
      return;
    }
    if (!row.auth_id && uid) {
      const authed = await getOsisUserByAuthId(uid);
      if (authed && Number(authed.id) === Number(row.id)) {
        await lanjutMasukOsis(row.id);
        return;
      }
    }
    if (uid && mailSesi && mailSesi === emailKlaimOsis(row.id).toLowerCase()) {
      const { data: hasil, error: eLink } = await supabase.rpc("migrasi_link_auth", {
        p_username: username,
        p_password: pw,
        p_email: emailKlaimOsis(row.id),
      });
      if (!eLink && hasil === "OK") {
        await lanjutMasukOsis(row.id);
        return;
      }
      if (hasil === "ERR_SUDAH") {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        setErrMsg("Kamu masuk pakai akun duplikat. Pakai password aslimu, atau hubungi admin.");
        return;
      }
    }
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    setErrMsg("Akun login belum tertaut ke data OSIS. Hubungi admin untuk reset.");
  };

  const masukOsisFlow = async (row: OsisLookupRow, username: string, pw: string) => {
    const email = emailUntukOsis(row);
    const emailKlaim = emailKlaimOsis(row.id);
    try {
      const s1 = await supabase.auth.signInWithPassword({ email, password: pw });
      if (!s1.error) {
        await lanjutSesudahSignInOsis(row, username, pw, s1.data.session);
        return;
      }
      if (email !== emailKlaim) {
        const s1b = await supabase.auth.signInWithPassword({ email: emailKlaim, password: pw });
        if (!s1b.error) {
          await lanjutSesudahSignInOsis(row, username, pw, s1b.data.session);
          return;
        }
      }
      if (row.auth_id || row.sudah_tertaut) {
        setErrMsg("Password salah, coba lagi!");
        return;
      }
      const su = await supabase.auth.signUp({ email: emailKlaim, password: pw });
      const sudahAda = Boolean(su.error && /already|registered|exists|duplicate/i.test(su.error.message || ""));
      if (su.error && !sudahAda) {
        if (/at least|too short|minimum|password.*length|length.*password/i.test(su.error.message || "")) {
          setErrMsg("Password lamamu terlalu pendek untuk sistem baru. Hubungi admin untuk reset.");
          return;
        }
        setErrMsg("Gagal mengaktifkan akun. Hubungi admin.");
        return;
      }
      if (sudahAda) {
        setErrMsg("Password salah, coba lagi!");
        return;
      }
      if (!su.data?.session) {
        const s2 = await supabase.auth.signInWithPassword({ email: emailKlaim, password: pw });
        if (s2.error || !s2.data.session) {
          setErrMsg("Gagal mengaktifkan akun. Hubungi admin.");
          return;
        }
      }
      const { data: hasil, error: eLink } = await supabase.rpc("migrasi_link_auth", {
        p_username: username,
        p_password: pw,
        p_email: emailKlaim,
      });
      if (eLink || hasil !== "OK") {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        setErrMsg(eLink ? "Gagal mengaktifkan akun. Hubungi admin." : "Password salah, coba lagi!");
        return;
      }
      await lanjutMasukOsis(row.id);
    } catch {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setErrMsg("Gagal masuk. Cek koneksi.");
    }
  };

  const masukBiasaFlow = async (row: BiasaLookupRow, pw: string) => {
    const email = emailUntukBiasa(row);
    const emailKlaim = emailKlaimBiasa(row.id);
    try {
      let res = await supabase.auth.signInWithPassword({ email, password: pw });
      if (res.error && email !== emailKlaim) {
        const res2 = await supabase.auth.signInWithPassword({ email: emailKlaim, password: pw });
        if (!res2.error) res = res2;
      }
      if (res.error) {
        setErrMsg("Password salah, coba lagi!");
        return;
      }
      const sesi = res.data.session;
      const sesiUid = sesi?.user?.id || "";
      const sesiMail = String(sesi?.user?.email || "").toLowerCase();
      if (row.auth_id && sesiUid && row.auth_id === sesiUid) {
        await lanjutMasukBiasa(row.id);
        return;
      }
      if (sesiUid && sesiMail && sesiMail === emailKlaim.toLowerCase()) {
        const { data: hasil, error: eLink } = await supabase.rpc("link_auth_biasa", {
          p_user_id: row.id,
          p_email: emailKlaim,
        });
        if (!eLink && hasil === "OK") {
          await lanjutMasukBiasa(row.id);
          return;
        }
      }
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setErrMsg("Akun login belum tertaut. Coba daftar ulang atau hubungi admin.");
    } catch {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setErrMsg("Gagal masuk. Cek koneksi.");
    }
  };

  const handleMasuk = async () => {
    if (sibuk) return;
    const username = loginUsername.trim();
    const pw = loginPassword;
    setErrMsg("");
    if (!username) {
      setErrMsg("Username diisi dulu yaa.");
      return;
    }
    if (!pw) {
      setErrMsg("Password diisi dulu yaa.");
      return;
    }
    setSibuk(true);
    try {
      let osisRow: OsisLookupRow | null = null;
      try {
        osisRow = await getOsisUser(username);
      } catch {
        setErrMsg("Gagal cek akun. Cek koneksi.");
        return;
      }
      if (osisRow) {
        await masukOsisFlow(osisRow, username, pw);
        return;
      }

      let biasaRow: BiasaLookupRow | null = null;
      try {
        biasaRow = await getBiasaUser(username);
      } catch {
        setErrMsg("Gagal cek akun. Cek koneksi.");
        return;
      }
      if (!biasaRow) {
        setErrMsg("Akun tidak ditemukan. Belum punya akun? Daftar dulu di bawah.");
        return;
      }
      await masukBiasaFlow(biasaRow, pw);
    } finally {
      setSibuk(false);
    }
  };

  const handleDaftar = async () => {
    if (sibuk) return;
    const username = daftarUsername.trim();
    const nama = daftarNama.trim();
    const pw = daftarPassword;
    setErrMsg("");

    if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
      setErrMsg("Username 3-30 karakter: huruf, angka, titik, _ atau -.");
      return;
    }
    if (!nama) {
      setErrMsg("Nama diisi dulu yaa.");
      return;
    }
    if (pw.length < 6) {
      setErrMsg("Password minimal 6 karakter.");
      return;
    }

    setSibuk(true);
    try {
      const { data, error } = await supabase.rpc("daftar_biasa", {
        p_username: username,
        p_nama: nama,
      });
      if (error) {
        setErrMsg("Gagal daftar. Cek koneksi.");
        return;
      }
      const hasil = String(data || "");
      if (hasil === "ERR_TAKEN") {
        setErrMsg("Username sudah dipakai. Coba yang lain atau masuk di form atas.");
        return;
      }
      if (hasil === "ERR_INVALID") {
        setErrMsg("Username 3-30 karakter: huruf, angka, titik, _ atau -.");
        return;
      }
      if (hasil === "ERR_NO_NAMA") {
        setErrMsg("Nama diisi dulu yaa.");
        return;
      }
      const id = Number.parseInt(hasil, 10);
      if (!Number.isFinite(id) || id <= 0) {
        setErrMsg("Gagal daftar. Coba lagi.");
        return;
      }

      const email = emailKlaimBiasa(id);
      const su = await supabase.auth.signUp({ email, password: pw });
      const sudahAda = Boolean(su.error && /already|registered|exists|duplicate/i.test(su.error.message || ""));
      if (su.error && !sudahAda) {
        if (/at least|too short|minimum|password.*length|length.*password/i.test(su.error.message || "")) {
          setErrMsg("Password minimal 6 karakter.");
          return;
        }
        setErrMsg("Gagal daftar. Coba lagi.");
        return;
      }
      if (sudahAda || !su.data?.session) {
        const s2 = await supabase.auth.signInWithPassword({ email, password: pw });
        if (s2.error || !s2.data.session) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          setErrMsg("Username sudah terdaftar. Masuk aja di form atas.");
          return;
        }
      }

      const { data: linkRes, error: eLink } = await supabase.rpc("link_auth_biasa", {
        p_user_id: id,
        p_email: email,
      });
      if (eLink || linkRes !== "OK") {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        setMode("masuk");
        setErrMsg("Akun dibuat! Sekarang masuk pakai username + password barumu.");
        return;
      }

      await lanjutMasukBiasa(id);
    } catch {
      setErrMsg("Gagal daftar. Cek koneksi.");
    } finally {
      setSibuk(false);
    }
  };

  const logoSrc = getWebFotoUrl("logo1") || "/logo.png";

  return (
    <div className="login-wrap">
      <div className="login-shell">
        <section className="login-brand" aria-label="Tentang OSIS TARPAN ONE">
          <div className="login-stripes" aria-hidden="true" />
          <div className="login-brand-inner">
            <div>
              <div className="login-brand-top">
                <div className="login-logo-box">
                  <img src={logoSrc} data-foto="logo1" alt="Logo OSIS" />
                </div>
                <div className="login-brand-copy">
                  <span className="login-school-pill">
                    <i className="fa-solid fa-graduation-cap" /> SMK Tarhap 1 Cipatat
                  </span>
                  <h2>OSIS TARPAN ONE</h2>
                </div>
              </div>
              <p className="login-brand-desc">
                Satu pintu masuk resmi untuk pengurus OSIS maupun siswa SMK Taruna Harapan 1 Cipatat.
              </p>
            </div>

            <div className="login-perks">
              <div className="login-perk">
                <span className="login-perk-ico red">
                  <i className="fa-solid fa-grip" />
                </span>
                <div>
                  <b>Dashboard Pengurus OSIS</b>
                  <small>Kelola program, keuangan, absensi, agenda, &amp; arsip sesuai hak akses.</small>
                </div>
              </div>
              <div className="login-perk">
                <span className="login-perk-ico">
                  <i className="fa-solid fa-comments" />
                </span>
                <div>
                  <b>Akun Siswa &amp; Fitur Publik</b>
                  <small>Kirim aspirasi, pantau kegiatan, &amp; interaksi langsung dengan OSIS.</small>
                </div>
              </div>
              <div className="login-perk">
                <span className="login-perk-ico mint">
                  <i className="fa-solid fa-wand-magic-sparkles" />
                </span>
                <div>
                  <b>Deteksi Akun Otomatis</b>
                  <small>Cukup masuk pakai username — diarahkan sesuai jenis akunmu.</small>
                </div>
              </div>
            </div>

            <div className="login-brand-foot">osistarpanone.my.id · Portal Resmi OSIS</div>
          </div>
        </section>

        <main className="login-card">
          <div className="login-tabs" role="tablist" aria-label="Pilih mode masuk atau daftar">
            <button
              type="button"
              className={`login-tab${mode === "masuk" ? " active" : ""}`}
              role="tab"
              aria-selected={mode === "masuk"}
              onClick={() => switchMode("masuk")}
            >
              <i className="fa-solid fa-right-to-bracket" /> Masuk
            </button>
            <button
              type="button"
              className={`login-tab${mode === "daftar" ? " active" : ""}`}
              role="tab"
              aria-selected={mode === "daftar"}
              onClick={() => switchMode("daftar")}
            >
              <i className="fa-solid fa-user-plus" /> Daftar Akun
            </button>
          </div>

          <div className="login-form-head">
            <h1 id="loginTitle">{mode === "daftar" ? "Daftar Akun Baru" : "Selamat Datang!"}</h1>
            <p className="login-sub" id="loginSub">
              {mode === "daftar"
                ? "Buat akun siswa untuk akses aspirasi & fitur publik."
                : "Masuk pakai username & password akunmu."}
            </p>
          </div>

          <div className="slider-window" style={winHeight ? { height: winHeight } : undefined}>
            <div className={`slider-content${mode === "daftar" ? " step-1" : ""}`} id="mainSlider">
              <div className="slide-step" ref={step0Ref}>
                <div className="login-field">
                  <label className="lbl" htmlFor="loginUsername">
                    Username
                  </label>
                  <div className="login-inp-wrap">
                    <i className="fa-solid fa-at login-inp-ico" aria-hidden="true" />
                    <input
                      type="text"
                      id="loginUsername"
                      className="admin-input"
                      placeholder="Masukkan username"
                      maxLength={30}
                      autoComplete="username"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") loginPwRef.current?.focus();
                      }}
                    />
                  </div>
                </div>
                <div className="login-field">
                  <label className="lbl" htmlFor="loginPassword">
                    Password
                  </label>
                  <div className="login-inp-wrap has-eye">
                    <i className="fa-solid fa-lock login-inp-ico" aria-hidden="true" />
                    <input
                      ref={loginPwRef}
                      type={showLoginPw ? "text" : "password"}
                      id="loginPassword"
                      className="admin-input"
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleMasuk();
                      }}
                    />
                    <button
                      type="button"
                      className="login-pw-eye"
                      title={showLoginPw ? "Sembunyikan password" : "Tampilkan password"}
                      aria-label={showLoginPw ? "Sembunyikan password" : "Tampilkan password"}
                      onClick={() => setShowLoginPw((v) => !v)}
                    >
                      <i className={showLoginPw ? "fa-regular fa-eye-slash" : "fa-regular fa-eye"} />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-red btn-block login-submit"
                  id="btnMasuk"
                  disabled={sibuk}
                  onClick={() => void handleMasuk()}
                >
                  {sibuk ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" /> Memproses...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-right-to-bracket" /> Masuk Sekarang
                    </>
                  )}
                </button>
                <div className="login-hint">
                  <i className="fa-solid fa-circle-info" />
                  <span>
                    Akun pengurus otomatis diarahkan ke dashboard OSIS, sedangkan akun siswa ke halaman publik.
                  </span>
                </div>
              </div>

              <div className="slide-step" ref={step1Ref}>
                <div className="login-field">
                  <label className="lbl" htmlFor="daftarUsername">
                    Username
                  </label>
                  <div className="login-inp-wrap">
                    <i className="fa-solid fa-at login-inp-ico" aria-hidden="true" />
                    <input
                      type="text"
                      id="daftarUsername"
                      className="admin-input"
                      placeholder="Contoh: asep.rpl"
                      maxLength={30}
                      autoComplete="off"
                      value={daftarUsername}
                      onChange={(e) => setDaftarUsername(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") daftarNamaRef.current?.focus();
                      }}
                    />
                  </div>
                  <small className="login-field-hint">
                    3–30 karakter: huruf, angka, titik, garis bawah (_), atau strip (-).
                  </small>
                </div>
                <div className="login-field">
                  <label className="lbl" htmlFor="daftarNama">
                    Nama Lengkap
                  </label>
                  <div className="login-inp-wrap">
                    <i className="fa-solid fa-id-card login-inp-ico" aria-hidden="true" />
                    <input
                      ref={daftarNamaRef}
                      type="text"
                      id="daftarNama"
                      className="admin-input"
                      placeholder="Nama lengkap kamu"
                      maxLength={80}
                      autoComplete="off"
                      value={daftarNama}
                      onChange={(e) => setDaftarNama(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") daftarPwRef.current?.focus();
                      }}
                    />
                  </div>
                </div>
                <div className="login-field">
                  <label className="lbl" htmlFor="daftarPassword">
                    Password
                  </label>
                  <div className="login-inp-wrap has-eye">
                    <i className="fa-solid fa-lock login-inp-ico" aria-hidden="true" />
                    <input
                      ref={daftarPwRef}
                      type={showDaftarPw ? "text" : "password"}
                      id="daftarPassword"
                      className="admin-input"
                      placeholder="Minimal 6 karakter"
                      autoComplete="new-password"
                      value={daftarPassword}
                      onChange={(e) => setDaftarPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleDaftar();
                      }}
                    />
                    <button
                      type="button"
                      className="login-pw-eye"
                      title={showDaftarPw ? "Sembunyikan password" : "Tampilkan password"}
                      aria-label={showDaftarPw ? "Sembunyikan password" : "Tampilkan password"}
                      onClick={() => setShowDaftarPw((v) => !v)}
                    >
                      <i className={showDaftarPw ? "fa-regular fa-eye-slash" : "fa-regular fa-eye"} />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-red btn-block login-submit"
                  id="btnDaftar"
                  disabled={sibuk}
                  onClick={() => void handleDaftar()}
                >
                  {sibuk ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" /> Memproses...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-user-plus" /> Buat Akun Siswa
                    </>
                  )}
                </button>
                <div className="login-hint">
                  <i className="fa-solid fa-shield-halved" />
                  <span>
                    Pendaftaran ini untuk akun siswa (fitur publik). Akun pengurus OSIS dibuatkan oleh admin.
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div
            className="login-error"
            id="loginError"
            role="alert"
            style={{ display: errMsg ? "block" : "none" }}
          >
            {errMsg}
          </div>

          <div className="login-foot">
            <Link className="login-back" to="/">
              <i className="fa-solid fa-arrow-left" /> Kembali ke beranda
            </Link>
            <button
              type="button"
              className="login-mode-switch"
              id="loginModeAlt"
              onClick={() => switchMode(mode === "daftar" ? "masuk" : "daftar")}
            >
              {mode === "daftar" ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}{" "}
              <i className="fa-solid fa-chevron-right" />
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
