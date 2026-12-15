import * as React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  Moon,
  PenLine,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  fmtJam,
  fmtTanggalPendek,
  labelAbsensiStatus,
  normText,
  pesanQr,
  qrAbsenPublikInfo,
  qrAbsenPublikSubmit,
  type QrPublikAngkatanItem,
  type QrPublikMyDraft,
  type QrPublikRosterItem,
} from "@/api/absensi";
import {
  fmtCountdown,
  statusBadgeVariant,
  targetLabel,
} from "@/components/absensi/AbsensiQrShared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getDeviceId } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import { cn } from "@/lib/utils";
import "@/styles/login.css";

const PREF_STORAGE_KEY = "osis_absen_publik_pref_v1";

interface SavedPublikPref {
  angkatanId?: number | null;
  manualKelas?: string;
}

function loadPublikPref(): SavedPublikPref {
  try {
    const raw = localStorage.getItem(PREF_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SavedPublikPref;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function savePublikPref(pref: SavedPublikPref): void {
  try {
    localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // Abaikan jika storage diblokir
  }
}

function initialsOf(nama: string): string {
  const parts = String(nama || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "OS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AbsenPublikPage() {
  const { kode = "" } = useParams<{ kode: string }>();
  const location = useLocation();
  const kodeClean = React.useMemo(
    () => decodeURIComponent(kode || "").trim().toUpperCase(),
    [kode],
  );
  const deviceId = React.useMemo(() => getDeviceId(), []);
  const {
    isAuthenticated,
    loading: authLoading,
    isSimulasi,
    simulasi,
  } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");
  const { isDark, toggleTheme } = useTheme();

  // State interaksi form
  const [overrideMe, setOverrideMe] = React.useState(false);
  const [manualMode, setManualMode] = React.useState(false);
  const [angkatanFilter, setAngkatanFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [selectedRoster, setSelectedRoster] =
    React.useState<QrPublikRosterItem | null>(null);

  // Input manual (hanya untuk mode Terbuka jika nama tidak ada di DB)
  const [manualNama, setManualNama] = React.useState("");
  const [manualKelas, setManualKelas] = React.useState(
    () => loadPublikPref().manualKelas || "",
  );
  const [manualAngkatanKey, setManualAngkatanKey] =
    React.useState<string>("tamu");

  // Status kehadiran & PIN
  const [statusAbsen, setStatusAbsen] = React.useState<
    "hadir" | "izin" | "sakit"
  >("hadir");
  const [alasan, setAlasan] = React.useState("");
  const [pinInput, setPinInput] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [submittedDraft, setSubmittedDraft] =
    React.useState<QrPublikMyDraft | null>(null);

  const pinInputRef = React.useRef<HTMLInputElement | null>(null);
  const clockOffsetRef = React.useRef(0);
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const prefAppliedRef = React.useRef(false);

  // Query info sesi (tunggu auth hydration selesai agar akun OSIS langsung terdeteksi)
  const {
    data: info,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["qr-publik-info", kodeClean, deviceId, isAuthenticated],
    enabled: Boolean(kodeClean) && !authLoading,
    queryFn: () => qrAbsenPublikInfo(kodeClean, deviceId),
    staleTime: 10_000,
    retry: 1,
  });

  // Sync clock offset server & ticker 1 detik untuk countdown
  React.useEffect(() => {
    if (info?.server_now) {
      const ms = new Date(info.server_now).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
  }, [info?.server_now]);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + clockOffsetRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const angkatanList = React.useMemo<QrPublikAngkatanItem[]>(
    () => info?.angkatan || [],
    [info?.angkatan],
  );
  const roster = React.useMemo<QrPublikRosterItem[]>(
    () => info?.roster || [],
    [info?.roster],
  );

  React.useEffect(() => {
    if (prefAppliedRef.current || angkatanList.length === 0) return;
    prefAppliedRef.current = true;
    const saved = loadPublikPref();
    if (saved.angkatanId) {
      const exists = angkatanList.some((a) => a.id === saved.angkatanId);
      if (exists) {
        setAngkatanFilter(String(saved.angkatanId));
        setManualAngkatanKey(String(saved.angkatanId));
      }
    } else if (angkatanList[0]) {
      setManualAngkatanKey(String(angkatanList[0].id));
    }
  }, [angkatanList]);

  // Reset saat kode URL berubah
  React.useEffect(() => {
    setSubmittedDraft(null);
    setSelectedRoster(null);
    setErrorMsg("");
    setPinInput("");
    setOverrideMe(false);
    setManualMode(false);
    setSearchQ("");
    setStatusAbsen("hadir");
    setAlasan("");
  }, [kodeClean]);

  const sesi = info?.sesi || null;
  const me = info?.me || null;
  const isTerbuka = Boolean(sesi?.allow_publik);
  const isEligible = info?.eligible !== false;
  const activeDraft = submittedDraft || info?.my_draft || null;
  // Di mode Wajib Login, identitas selalu terkunci ke akun login (tidak bisa override)
  const useLoggedInMe = Boolean(me && (!isTerbuka || !overrideMe));
  const sesiJudul =
    sesi?.kegiatan ||
    sesi?.nama_acara ||
    (sesi ? targetLabel(sesi.target) : "Absensi OSIS");

  const countByAngkatan = React.useMemo(() => {
    const m = new Map<number, number>();
    for (const r of roster) {
      if (r.angkatan_id != null) {
        m.set(r.angkatan_id, (m.get(r.angkatan_id) || 0) + 1);
      }
    }
    return m;
  }, [roster]);

  const filteredRoster = React.useMemo(() => {
    const q = normText(searchQ);
    return roster.filter((r) => {
      if (
        angkatanFilter !== "all" &&
        String(r.angkatan_id ?? "") !== angkatanFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        normText(r.nama).includes(q) ||
        normText(r.kelas).includes(q) ||
        normText(r.jabatan).includes(q) ||
        normText(r.angkatan_nama).includes(q)
      );
    });
  }, [roster, angkatanFilter, searchQ]);

  const selectedManualAngkatan = React.useMemo(() => {
    if (manualAngkatanKey === "tamu") return null;
    const id = Number(manualAngkatanKey);
    return angkatanList.find((a) => a.id === id) || null;
  }, [manualAngkatanKey, angkatanList]);

  const needsPin = Boolean(sesi?.butuh_pin);
  const targetNamaReady = useLoggedInMe
    ? Boolean(me?.nama)
    : manualMode
      ? manualNama.trim().length >= 2
      : Boolean(selectedRoster);
  const canSubmit =
    !submitting &&
    isEligible &&
    targetNamaReady &&
    (!needsPin || pinInput.trim().length >= 4);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sesi || submitting) return;
    setErrorMsg("");

    let nama = "";
    let kelas = "";
    let tahun: number | null = null;
    let angkatanLabel = "";
    let panitiaId: number | null = null;
    let saveAngkatanId: number | null = null;

    if (useLoggedInMe && me) {
      nama = me.nama;
      kelas = me.kelas || "";
      tahun = me.tahun ?? null;
      angkatanLabel = me.angkatan_nama || "";
      saveAngkatanId = me.angkatan_id ?? null;
    } else if (manualMode) {
      nama = manualNama.trim();
      if (nama.length < 2) {
        setErrorMsg("Isi nama lengkap minimal 2 huruf dulu ya.");
        return;
      }
      kelas = manualKelas.trim();
      if (selectedManualAngkatan) {
        tahun = selectedManualAngkatan.tahun ?? null;
        angkatanLabel = selectedManualAngkatan.nama;
        saveAngkatanId = selectedManualAngkatan.id;
      } else {
        tahun = null;
        angkatanLabel = "Tamu / Pembina";
      }
    } else if (selectedRoster) {
      nama = selectedRoster.nama;
      kelas = selectedRoster.kelas || "";
      tahun = selectedRoster.tahun ?? null;
      angkatanLabel = selectedRoster.angkatan_nama || "";
      panitiaId = selectedRoster.panitia_id ?? null;
      saveAngkatanId = selectedRoster.angkatan_id ?? null;
    } else {
      setErrorMsg(
        "Pilih namamu dari daftar dulu, atau klik mode ketik manual.",
      );
      return;
    }

    if (needsPin && pinInput.trim().length < 4) {
      setErrorMsg("Masukkan PIN sesi yang tampil di layar operator.");
      pinInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const r = await qrAbsenPublikSubmit({
        kode: kodeClean,
        nama,
        kelas,
        tahun,
        angkatanLabel,
        status: statusAbsen,
        alasan:
          statusAbsen === "hadir" ? "" : alasan.trim().slice(0, 200),
        pin: needsPin ? pinInput.trim().toUpperCase() : "",
        deviceId,
        panitiaId,
      });

      if (
        r.status === "OK" ||
        r.status === "OK_SUDAH" ||
        r.status === "OK_DEVICE_SUDAH"
      ) {
        savePublikPref({
          angkatanId: saveAngkatanId,
          manualKelas: manualMode ? kelas : loadPublikPref().manualKelas,
        });
        setSubmittedDraft({
          nama: r.nama || nama,
          kelas: r.kelas ?? kelas,
          tahun: r.tahun ?? tahun,
          angkatan_label: r.angkatan_label || angkatanLabel,
          status: r.status_absen || statusAbsen,
          alasan:
            r.alasan ?? (statusAbsen === "hadir" ? "" : alasan.trim()),
          scanned_at: r.scanned_at || new Date().toISOString(),
        });
        if (r.status === "OK") {
          toast.success(`Absensi tercatat atas nama ${r.nama || nama}!`);
        } else if (r.status === "OK_DEVICE_SUDAH") {
          toast.info(`Perangkat ini sudah absen atas nama ${r.nama || nama}.`);
        } else {
          toast.info(`${r.nama || nama} sudah tercatat sebelumnya.`);
        }
        void refetch();
        return;
      }

      if (r.status === "ERR_PIN_SALAH") {
        const msg = pesanQr("ERR_PIN_SALAH");
        setErrorMsg(msg);
        toast.error(msg);
        pinInputRef.current?.focus();
        pinInputRef.current?.select();
        return;
      }

      if (
        r.status === "ERR_SESI_PUBLISHED" ||
        r.status === "ERR_SESI_TUTUP"
      ) {
        const msg = pesanQr(r.status);
        setErrorMsg(msg);
        toast.error(msg);
        void refetch();
        return;
      }

      const msg = pesanQr(r.status, {
        nama: r.nama,
        tahun_sesi: r.tahun_sesi ?? sesi.tahun_roster ?? undefined,
      });
      setErrorMsg(msg);
      toast.error(msg);
    } catch (err) {
      const msg =
        "Gagal mengirim absensi: " +
        (err instanceof Error ? err.message : "cek koneksi internet");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const sesiInfoCard = sesi ? (
    <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="yellow" className="font-mono text-[10px]">
            {sesi.kode_publik || kodeClean}
          </Badge>
          <Badge
            variant={isTerbuka ? "outline" : "dark"}
            className="gap-1 text-[10px]"
          >
            {isTerbuka ? (
              <>
                <Globe className="h-2.5 w-2.5" />
                <span>Terbuka</span>
              </>
            ) : (
              <>
                <Lock className="h-2.5 w-2.5" />
                <span>Wajib Login OSIS</span>
              </>
            )}
          </Badge>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-extrabold text-[var(--gray)]">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-[var(--green)]" />
            <b className="text-[var(--ink)]">
              {sesi.target === "panitia" && sesi.panitia_total
                ? `${sesi.jumlah}/${sesi.panitia_total}`
                : sesi.jumlah}
            </b>{" "}
            masuk
          </span>
          {sesi.publish_at && (
            <span className="inline-flex items-center gap-1 font-mono text-[var(--red)]">
              <Clock className="h-3.5 w-3.5" />
              {fmtCountdown(sesi.publish_at, nowMs)}
            </span>
          )}
        </div>
      </div>
      <h2 className="mt-1.5 text-base font-black leading-snug text-[var(--ink)] sm:text-lg">
        {sesiJudul}
      </h2>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--gray)]">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" />
          {fmtTanggalPendek(sesi.tanggal)}
        </span>
        <span>·</span>
        <span>{targetLabel(sesi.target)}</span>
        {sesi.tahun_roster && (
          <>
            <span>·</span>
            <span>Periode {sesi.tahun_roster}</span>
          </>
        )}
        {needsPin && (
          <>
            <span>·</span>
            <span className="inline-flex items-center gap-1 font-extrabold text-[var(--red)]">
              <KeyRound className="h-3 w-3" />
              Wajib PIN
            </span>
          </>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className="osis-login-bg flex min-h-dvh flex-col items-center justify-center px-3 py-5 sm:p-6">
      <div className="osis-view-enter w-full max-w-[560px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[7px_7px_0_var(--sh)]">
        {/* Top Neo-Brutalist Stripes */}
        <div className="osis-login-stripes" aria-hidden="true" />

        {/* Compact Brand Header */}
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
                <span>Absensi QR OSIS</span>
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

        {/* Body Content */}
        <main className="p-4 sm:p-6">
          {!kodeClean ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-rose-bg)] text-[var(--red)] shadow-[3px_3px_0_var(--sh)]">
                <AlertCircle className="h-7 w-7" />
              </div>
              <h2 className="text-base font-black text-[var(--ink)]">
                Kode Absensi Kosong
              </h2>
              <p className="max-w-xs text-xs font-semibold text-[var(--gray)]">
                Scan QR absensi dari layar operator atau buka link lengkap yang
                dibagikan.
              </p>
            </div>
          ) : authLoading || isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
              <div className="text-sm font-black text-[var(--ink)]">
                Memuat sesi absensi...
              </div>
              <div className="font-mono text-xs font-bold text-[var(--gray)]">
                Kode: {kodeClean}
              </div>
            </div>
          ) : isError || !info ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-rose-bg)] text-[var(--red)] shadow-[3px_3px_0_var(--sh)]">
                <AlertCircle className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-black text-[var(--ink)]">
                  Gagal Memuat Sesi
                </h2>
                <p className="max-w-xs text-xs font-semibold text-[var(--gray)]">
                  Koneksi lagi bermasalah. Coba muat ulang sebentar lagi.
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => void refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </Button>
            </div>
          ) : info.status === "LOGIN_REQUIRED" ? (
            /* ===== WAJIB LOGIN PENGURUS OSIS ===== */
            <div className="space-y-4">
              {sesiInfoCard}

              <div className="flex flex-col items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] p-5 text-center shadow-[4px_4px_0_var(--sh)]">
                <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[3px_3px_0_var(--sh)]">
                  <Lock className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-black text-[var(--ink)]">
                    Login Pengurus OSIS untuk Absen
                  </h2>
                  <p className="max-w-sm text-xs font-semibold leading-relaxed text-[var(--gray)]">
                    Sesi ini hanya untuk pengurus yang sudah login. Setelah
                    login, kamu akan otomatis kembali ke halaman absen ini.
                  </p>
                </div>
                <Button asChild size="lg" className="mt-1 w-full sm:w-auto">
                  <Link to="/login" state={{ from: location }}>
                    <LogIn className="h-4 w-4" />
                    <span>Login Pengurus OSIS</span>
                  </Link>
                </Button>
              </div>
            </div>
          ) : info.status !== "OK" && info.status !== "CLOSED" ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--red)] shadow-[3px_3px_0_var(--sh)]">
                <Lock className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-black text-[var(--ink)]">
                  {info.status === "ERR_NOT_PUBLIC"
                    ? "Sesi Membutuhkan Login"
                    : "Sesi Absensi Tidak Ditemukan"}
                </h2>
                <p className="max-w-sm text-xs font-semibold leading-relaxed text-[var(--gray)]">
                  {pesanQr(info.status)}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void refetch()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Cek Ulang</span>
                </Button>
                {isAuthenticated ? (
                  <Button asChild size="sm">
                    <Link to="/">
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      <span>Ke Dashboard</span>
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="yellow">
                    <Link to="/login" state={{ from: location }}>
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Login Pengurus</span>
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ) : info.status === "CLOSED" ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-5 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[3px_3px_0_var(--sh)]">
                  <Lock className="h-7 w-7 text-[var(--red)]" />
                </div>
                <Badge variant="default" className="uppercase">
                  Sesi Ditutup
                </Badge>
                <div className="space-y-1">
                  <h2 className="text-lg font-black leading-snug text-[var(--ink)]">
                    {sesiJudul}
                  </h2>
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    {sesi ? fmtTanggalPendek(sesi.tanggal) : ""} ·{" "}
                    {sesi?.jumlah || 0} orang tercatat
                  </p>
                </div>
                <p className="max-w-sm text-xs font-semibold leading-relaxed text-[var(--gray)]">
                  {info.closed_reason === "batal"
                    ? "Sesi absensi ini dibatalkan oleh operator."
                    : "Waktu absensi sudah selesai dan data kehadiran sudah masuk ke rekap absensi OSIS."}
                </p>
              </div>

              {activeDraft && (
                <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--tone-mint-bg)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-black text-[var(--green)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Tenang, kehadiranmu sudah tercatat!</span>
                    </div>
                    <Badge
                      variant={statusBadgeVariant(activeDraft.status)}
                      className="uppercase"
                    >
                      {labelAbsensiStatus(activeDraft.status)}
                    </Badge>
                  </div>
                  <div className="mt-2 text-sm font-black text-[var(--ink)]">
                    {activeDraft.nama}
                  </div>
                  <div className="text-xs font-semibold text-[var(--gray)]">
                    {[
                      activeDraft.angkatan_label,
                      activeDraft.kelas,
                      `Jam ${fmtJam(activeDraft.scanned_at)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2">
                {isAuthenticated ? (
                  <Button asChild size="sm">
                    <Link to="/">
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      <span>Buka Dashboard OSIS</span>
                    </Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <a href={APP_CONFIG.PUBLIC_SITE_URL}>
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Kembali ke Web OSIS</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>
          ) : activeDraft ? (
            /* ===== BUKTI KEHADIRAN TERCATAT ===== */
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-mint-bg)] p-5 text-center shadow-[4px_4px_0_var(--sh)]">
                <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--green)] text-white shadow-[3px_3px_0_var(--sh)]">
                  <CheckCircle2 className="h-8 w-8" strokeWidth={2.6} />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-black tracking-tight text-[var(--ink)]">
                    Absensi Berhasil Tercatat!
                  </h2>
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    Data kehadiranmu sudah masuk ke draft sesi ini.
                  </p>
                </div>

                <div className="w-full space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3.5 text-left">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[var(--gray)]">
                        Nama Peserta
                      </div>
                      <div className="truncate text-base font-black text-[var(--ink)]">
                        {activeDraft.nama}
                      </div>
                    </div>
                    <Badge
                      variant={statusBadgeVariant(activeDraft.status)}
                      className="shrink-0 uppercase"
                    >
                      {labelAbsensiStatus(activeDraft.status)}
                    </Badge>
                  </div>

                  {(activeDraft.angkatan_label || activeDraft.kelas) && (
                    <div className="text-xs font-bold text-[var(--gray)]">
                      {[activeDraft.angkatan_label, activeDraft.kelas]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}

                  {activeDraft.alasan && (
                    <div className="rounded-[9px] border border-[var(--line)] bg-[var(--paper-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)]">
                      Catatan: {activeDraft.alasan}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2 text-[11px] font-bold text-[var(--gray)]">
                    <span className="truncate">{sesiJudul}</span>
                    <span className="shrink-0 font-mono text-[var(--ink)]">
                      {fmtJam(activeDraft.scanned_at)} WIB
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {isAuthenticated ? (
                  <>
                    <Button asChild size="sm">
                      <Link to="/">
                        <LayoutDashboard className="h-3.5 w-3.5" />
                        <span>Buka Dashboard OSIS</span>
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/absensi-qr">
                        <span>Halaman Absensi QR</span>
                      </Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild variant="yellow" size="sm">
                      <a href={APP_CONFIG.PUBLIC_SITE_URL}>
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Kembali ke osistarpanone.my.id</span>
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/login" state={{ from: location }}>
                        <LogIn className="h-3.5 w-3.5" />
                        <span>Login Pengurus</span>
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : !isEligible ? (
            /* ===== LOGIN OSIS TAPI TIDAK TERDAFTAR DI TARGET SESI ===== */
            <div className="space-y-4">
              {sesiInfoCard}
              <div className="flex flex-col items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--red)] bg-[var(--tone-rose-bg)] p-5 text-center">
                <AlertCircle className="h-8 w-8 text-[var(--red)]" />
                <div className="space-y-1">
                  <h2 className="text-base font-black text-[var(--ink)]">
                    Akun Tidak Masuk Daftar Sesi Ini
                  </h2>
                  <p className="max-w-sm text-xs font-semibold leading-relaxed text-[var(--gray)]">
                    {pesanQr(info.ineligible_reason, {
                      nama: me?.nama,
                      tahun_sesi: sesi?.tahun_roster ?? undefined,
                    })}
                  </p>
                </div>
                {me && (
                  <div className="rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink)]">
                    Login sebagai: {me.nama}
                    {me.angkatan_nama ? ` (${me.angkatan_nama})` : ""}
                  </div>
                )}
                <Button asChild size="sm" variant="outline">
                  <Link to="/absensi-qr">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Kembali ke Absensi QR</span>
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            /* ===== FORM ABSENSI AKTIF ===== */
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {sesiInfoCard}

              {isSimulasiUser && (
                <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)]/25 px-3 py-2 text-xs font-bold text-[var(--ink)]">
                  Mode Uji aktif: absensi tetap memakai akun login asli di
                  server, bukan akun yang sedang disimulasikan.
                </div>
              )}

              {/* IDENTITAS PESERTA */}
              {useLoggedInMe && me ? (
                <div className="space-y-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-mint-bg)] p-3.5 shadow-[3px_3px_0_var(--sh)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--green)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Akun OSIS Terverifikasi · 1-Klik</span>
                    </span>
                    {isTerbuka && (
                      <button
                        type="button"
                        onClick={() => setOverrideMe(true)}
                        className="text-[11px] font-extrabold text-[var(--gray)] underline hover:text-[var(--ink)] cursor-pointer"
                      >
                        Bukan kamu?
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--red)] text-sm font-black text-white shadow-[2px_2px_0_var(--sh)]">
                      {initialsOf(me.nama)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-black text-[var(--ink)]">
                        {me.nama}
                      </div>
                      <div className="truncate text-xs font-semibold text-[var(--gray)]">
                        {[me.angkatan_nama, me.jabatan, me.kelas]
                          .filter(Boolean)
                          .join(" · ") || "Pengurus OSIS"}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                      <UserCheck className="h-3.5 w-3.5 text-[var(--red)]" />
                      <span>
                        {manualMode ? "Isi Nama Manual" : "Pilih Namamu"}
                      </span>
                    </Label>
                    {me && overrideMe && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideMe(false);
                          setErrorMsg("");
                        }}
                        className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                      >
                        Pakai akun {me.nama.split(" ")[0]}
                      </button>
                    )}
                  </div>

                  {!manualMode ? (
                    <>
                      {angkatanList.length > 0 && sesi?.target !== "panitia" && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAngkatanFilter("all")}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer",
                              angkatanFilter === "all"
                                ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                            )}
                          >
                            <span>Semua</span>
                            <span className="opacity-75">({roster.length})</span>
                          </button>
                          {angkatanList.map((a) => {
                            const cnt = countByAngkatan.get(a.id) || 0;
                            if (cnt === 0) return null;
                            const active = angkatanFilter === String(a.id);
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => setAngkatanFilter(String(a.id))}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer",
                                  active
                                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                                    : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                                )}
                              >
                                <span>{a.nama}</span>
                                <span className="opacity-75">({cnt})</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {selectedRoster ? (
                        <div className="flex items-center justify-between gap-2.5 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-3.5 py-2.5 text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-black">
                              <Check className="h-4 w-4 shrink-0" strokeWidth={3} />
                              <span className="truncate">
                                {selectedRoster.nama}
                              </span>
                            </div>
                            <div className="truncate text-[11px] font-bold opacity-80">
                              {[
                                selectedRoster.angkatan_nama,
                                selectedRoster.kelas,
                                selectedRoster.jabatan,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 shrink-0 border-[var(--bd)] bg-[var(--surface)] px-2.5 text-[11px] text-[var(--ink)]"
                            onClick={() => setSelectedRoster(null)}
                          >
                            Ganti
                          </Button>
                        </div>
                      ) : (
                        <>
                          <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--gray)]" />
                            <Input
                              value={searchQ}
                              onChange={(e) => setSearchQ(e.target.value)}
                              placeholder="Cari namamu atau kelas..."
                              className="h-10 pr-9 pl-9 text-sm font-semibold"
                              autoComplete="off"
                            />
                            {searchQ && (
                              <button
                                type="button"
                                onClick={() => setSearchQ("")}
                                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
                                aria-label="Hapus pencarian"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="max-h-[240px] space-y-1.5 overflow-y-auto rounded-[13px] border-2 border-[var(--line)] bg-[var(--paper-2)]/70 p-2">
                            {filteredRoster.length === 0 ? (
                              <div className="flex flex-col items-center gap-2 py-6 text-center">
                                <div className="text-xs font-bold text-[var(--gray)]">
                                  {searchQ
                                    ? `Nama "${searchQ}" tidak ditemukan di daftar.`
                                    : "Belum ada data nama di filter ini."}
                                </div>
                                <Button
                                  type="button"
                                  variant="yellow"
                                  size="sm"
                                  onClick={() => {
                                    setManualNama(searchQ.trim());
                                    setManualMode(true);
                                  }}
                                >
                                  <PenLine className="h-3.5 w-3.5" />
                                  <span>Ketik Nama Manual</span>
                                </Button>
                              </div>
                            ) : (
                              filteredRoster.map((item, idx) => {
                                const disabled = item.sudah_absen;
                                return (
                                  <button
                                    key={`${item.angkatan_id ?? "p"}-${item.nama}-${idx}`}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => {
                                      setSelectedRoster(item);
                                      setErrorMsg("");
                                    }}
                                    className={cn(
                                      "flex w-full items-center justify-between gap-2 rounded-[10px] border-2 px-3 py-2 text-left transition-all",
                                      disabled
                                        ? "cursor-not-allowed border-transparent bg-[var(--surface)]/55 opacity-65"
                                        : "cursor-pointer border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)] hover:bg-[var(--yellow)]/25",
                                    )}
                                  >
                                    <div className="min-w-0">
                                      <div className="truncate text-xs font-extrabold text-[var(--ink)] sm:text-[13px]">
                                        {item.nama}
                                      </div>
                                      <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                                        {[
                                          item.angkatan_nama,
                                          item.kelas,
                                          item.jabatan,
                                        ]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </div>
                                    </div>
                                    {disabled ? (
                                      <Badge
                                        variant="green"
                                        className="shrink-0 text-[10px]"
                                      >
                                        Sudah Absen
                                      </Badge>
                                    ) : (
                                      <span className="shrink-0 rounded-md border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-black text-[var(--ink)]">
                                        Pilih
                                      </span>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoster(null);
                          setManualNama(searchQ.trim());
                          setManualMode(true);
                          setErrorMsg("");
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-[11px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/60 px-3 py-2 text-xs font-extrabold text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <PenLine className="h-3.5 w-3.5 text-[var(--red)]" />
                        <span>Namamu belum ada di daftar? Ketik manual</span>
                      </button>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          setManualMode(false);
                          setErrorMsg("");
                        }}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--red)] hover:underline cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Kembali pilih dari daftar anggota</span>
                      </button>

                      <div className="space-y-1">
                        <Label htmlFor="absen-manual-nama">Nama Lengkap</Label>
                        <Input
                          id="absen-manual-nama"
                          value={manualNama}
                          onChange={(e) => setManualNama(e.target.value)}
                          placeholder="Ketik nama lengkapmu..."
                          maxLength={100}
                          required
                          autoFocus
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="absen-manual-kelas">
                          Kelas / Keterangan (Opsional)
                        </Label>
                        <Input
                          id="absen-manual-kelas"
                          value={manualKelas}
                          onChange={(e) => setManualKelas(e.target.value)}
                          placeholder="cth: X PPLG 2 / Pembina"
                          maxLength={60}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label>Angkatan / Kelompok</Label>
                        <div className="flex flex-wrap gap-1.5">
                          {angkatanList.map((a) => {
                            const active = manualAngkatanKey === String(a.id);
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => setManualAngkatanKey(String(a.id))}
                                className={cn(
                                  "rounded-full border-2 px-3 py-1 text-[11px] font-black transition-all cursor-pointer",
                                  active
                                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                                    : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                                )}
                              >
                                {a.nama}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setManualAngkatanKey("tamu")}
                            className={cn(
                              "rounded-full border-2 px-3 py-1 text-[11px] font-black transition-all cursor-pointer",
                              manualAngkatanKey === "tamu"
                                ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                            )}
                          >
                            Tamu / Pembina
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STATUS KEHADIRAN (Hadir / Izin / Sakit) */}
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                  Status Kehadiran
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatusAbsen("hadir")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-[13px] border-[2.5px] px-2.5 py-2.5 text-xs sm:text-sm font-black transition-all cursor-pointer",
                      statusAbsen === "hadir"
                        ? "border-[var(--bd)] bg-[var(--green)] text-white shadow-[3px_3px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                    )}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Hadir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusAbsen("izin")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-[13px] border-[2.5px] px-2.5 py-2.5 text-xs sm:text-sm font-black transition-all cursor-pointer",
                      statusAbsen === "izin"
                        ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                    )}
                  >
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>Izin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusAbsen("sakit")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-[13px] border-[2.5px] px-2.5 py-2.5 text-xs sm:text-sm font-black transition-all cursor-pointer",
                      statusAbsen === "sakit"
                        ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[3px_3px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                    )}
                  >
                    <Stethoscope className="h-4 w-4 shrink-0" />
                    <span>Sakit</span>
                  </button>
                </div>

                {(statusAbsen === "izin" || statusAbsen === "sakit") && (
                  <Input
                    value={alasan}
                    onChange={(e) => setAlasan(e.target.value)}
                    placeholder={
                      statusAbsen === "sakit"
                        ? "Keterangan sakit (opsional, cth: demam / istirahat di rumah)"
                        : "Alasan izin (opsional, cth: kendala jaringan / acara keluarga)"
                    }
                    maxLength={200}
                  />
                )}
              </div>

              {/* INPUT PIN SESI (OPSIONAL — BERLAKU DI WAJIB LOGIN MAUPUN TERBUKA) */}
              {needsPin && (
                <div className="space-y-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3.5">
                  <Label
                    htmlFor="absen-pin-input"
                    className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>PIN Sesi (Lihat di Layar Operator)</span>
                  </Label>
                  <Input
                    ref={pinInputRef}
                    id="absen-pin-input"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, "")
                          .slice(0, 8),
                      );
                      if (errorMsg) setErrorMsg("");
                    }}
                    placeholder="Masukkan PIN..."
                    maxLength={8}
                    autoComplete="one-time-code"
                    className="h-12 bg-[var(--surface)] text-center font-mono text-xl font-black tracking-[0.28em]"
                    required
                  />
                </div>
              )}

              {/* Error Banner */}
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[13px] border-2 border-[var(--red)] bg-[var(--tone-rose-bg)] px-3.5 py-2.5 text-xs font-extrabold text-[var(--red)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                size="lg"
                className="h-12 w-full text-sm font-black"
                disabled={!canSubmit}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {submitting
                    ? "Mengirim Absensi..."
                    : useLoggedInMe
                      ? statusAbsen === "hadir"
                        ? "Konfirmasi Hadir Sekarang"
                        : statusAbsen === "izin"
                          ? "Kirim Izin Sekarang"
                          : "Kirim Keterangan Sakit"
                      : "Kirim Absensi Sekarang"}
                </span>
              </Button>

              <p className="text-center text-[11px] font-semibold text-[var(--gray)]">
                {isTerbuka
                  ? "1 perangkat hanya bisa mengirim 1 absensi per sesi."
                  : "Kehadiran tercatat otomatis atas akun pengurus OSIS yang sedang login."}
              </p>
            </form>
          )}
        </main>
      </div>

      {/* Subtle Footer */}
      <footer className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-[var(--gray)]">
        <span>SMK Taruna Harapan 1 Cipatat</span>
        <span>·</span>
        {isAuthenticated ? (
          <Link to="/" className="text-[var(--ink)] hover:underline">
            Dashboard Pengurus
          </Link>
        ) : (
          <Link
            to="/login"
            state={{ from: location }}
            className="text-[var(--ink)] hover:underline"
          >
            Login Pengurus
          </Link>
        )}
      </footer>
    </div>
  );
}
