import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardPen,
  Clock,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Lock,
  LogIn,
  Moon,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trophy,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchQuizPublikHasil,
  fetchQuizPublikInfo,
  submitQuizPublik,
  translateQuizError,
  type QuizHasilDetailResponse,
  type QuizPublikMyResult,
} from "@/api/quiz";
import { QuizResultView } from "@/components/quiz/QuizResultView";
import {
  clearQuizRunnerDraft,
  makeQuizRunnerDraftKey,
  QuizRunnerView,
  readQuizRunnerDraft,
} from "@/components/quiz/QuizRunnerView";
import {
  fmtAngka,
  fmtWaktu,
  QUIZ_MODE_META,
} from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getDeviceId } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import "@/styles/login.css";

const GUEST_PREF_KEY = "osis_quiz_publik_guest_v1";

interface GuestPref {
  nama?: string;
  kelas?: string;
  info?: string;
}

function loadGuestPref(): GuestPref {
  try {
    const raw = localStorage.getItem(GUEST_PREF_KEY);
    return raw ? (JSON.parse(raw) as GuestPref) : {};
  } catch {
    return {};
  }
}

function saveGuestPref(pref: GuestPref): void {
  try {
    localStorage.setItem(GUEST_PREF_KEY, JSON.stringify(pref));
  } catch {
    // Abaikan error storage
  }
}

export function QuizPublikPage() {
  const { kode = "" } = useParams<{ kode: string }>();
  const kodeClean = React.useMemo(
    () => decodeURIComponent(kode || "").trim().toUpperCase(),
    [kode],
  );
  const deviceId = React.useMemo(() => getDeviceId(), []);
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  // State interaksi
  const [pinInput, setPinInput] = React.useState("");
  const [appliedPin, setAppliedPin] = React.useState("");
  const [pinErr, setPinErr] = React.useState("");

  const [overrideMe, setOverrideMe] = React.useState(false);
  const [guestNama, setGuestNama] = React.useState(() => loadGuestPref().nama || "");
  const [guestKelas, setGuestKelas] = React.useState(() => loadGuestPref().kelas || "");
  const [guestInfo, setGuestInfo] = React.useState(() => loadGuestPref().info || "");
  const [formErr, setFormErr] = React.useState("");

  const [stage, setStage] = React.useState<"lobby" | "run" | "result">("lobby");
  const [submitting, setSubmitting] = React.useState(false);
  const [resultDetail, setResultDetail] =
    React.useState<QuizHasilDetailResponse | null>(null);
  const [loadingResult, setLoadingResult] = React.useState(false);

  const {
    data: info,
    isLoading,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["quiz-publik-info", kodeClean, deviceId, appliedPin, isAuthenticated],
    enabled: Boolean(kodeClean) && !authLoading,
    queryFn: () => fetchQuizPublikInfo(kodeClean, deviceId, appliedPin),
    staleTime: 10_000,
    retry: 1,
  });

  // Reset bila kode berubah
  React.useEffect(() => {
    setStage("lobby");
    setResultDetail(null);
    setPinInput("");
    setAppliedPin("");
    setPinErr("");
    setFormErr("");
  }, [kodeClean]);

  const tes = info?.tes || null;
  const me = info?.me || null;
  const useLoggedInMe = Boolean(me && !overrideMe);
  const myResults = info?.my_results || [];
  const leaderboard = info?.leaderboard || [];

  const draftKey = tes
    ? makeQuizRunnerDraftKey(`pub_${deviceId}`, tes.id)
    : null;
  const hasDraft = Boolean(readQuizRunnerDraft(draftKey));

  // Cek apakah identitas yang dipilih sudah habis percobaannya
  const matchingExistingResult = React.useMemo<QuizPublikMyResult | null>(() => {
    if (!myResults.length) return null;
    if (useLoggedInMe && me) {
      return myResults.find((r) => r.sumber === "internal") || null;
    }
    const nm = guestNama.trim().toLowerCase();
    if (!nm) return null;
    return (
      myResults.find(
        (r) => r.sumber === "publik" && r.nama.trim().toLowerCase() === nm,
      ) || null
    );
  }, [myResults, useLoggedInMe, me, guestNama]);

  const maksCoba = tes?.pengaturan.maks_percobaan ?? 0;
  const attemptLimitReached = Boolean(
    matchingExistingResult &&
      maksCoba > 0 &&
      matchingExistingResult.percobaan_ke >= maksCoba,
  );

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = pinInput.trim().toUpperCase();
    if (cleaned.length < 3) {
      setPinErr("Masukkan PIN yang diberikan panitia.");
      return;
    }
    setPinErr("");
    try {
      const res = await fetchQuizPublikInfo(kodeClean, deviceId, cleaned);
      if (res.butuh_pin && !res.pin_valid) {
        setPinErr("PIN salah. Cek kembali huruf/angka PIN dari panitia.");
        toast.error("PIN quiz salah.");
        return;
      }
      setAppliedPin(cleaned);
      toast.success("PIN benar! Quiz siap dikerjakan.");
    } catch (err) {
      setPinErr(translateQuizError(err));
    }
  }

  function handleStartQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!tes) return;
    setFormErr("");

    if (!useLoggedInMe) {
      if (guestNama.trim().length < 2) {
        setFormErr("Isi nama lengkap minimal 2 huruf dulu ya.");
        return;
      }
      if (tes.pengaturan.publik_wajib_kelas && !guestKelas.trim()) {
        setFormErr("Isi kelas / asal kamu dulu ya.");
        return;
      }
      if (tes.pengaturan.publik_wajib_info && !guestInfo.trim()) {
        setFormErr(
          `Kolom "${tes.pengaturan.publik_label_info || "Info tambahan"}" wajib diisi.`,
        );
        return;
      }
      saveGuestPref({
        nama: guestNama.trim(),
        kelas: guestKelas.trim(),
        info: guestInfo.trim(),
      });
    }

    if (attemptLimitReached) {
      setFormErr("Batas percobaan untuk identitas ini sudah habis.");
      return;
    }

    if (!info?.soal?.length) {
      setFormErr("Quiz ini belum memiliki soal.");
      return;
    }

    setStage("run");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function openPublicResult(hasilId: number) {
    setLoadingResult(true);
    try {
      const detail = await fetchQuizPublikHasil(kodeClean, hasilId, deviceId);
      setResultDetail(detail);
      setStage("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(translateQuizError(err));
    } finally {
      setLoadingResult(false);
    }
  }

  async function handleSubmitQuiz(payload: {
    jawaban: Record<string, unknown>;
    startedAt: string;
    tabSwitchCount: number;
  }) {
    if (!tes || submitting) return;
    setSubmitting(true);
    try {
      const res = await submitQuizPublik({
        kode: kodeClean,
        nama: useLoggedInMe && me ? me.nama : guestNama.trim(),
        kelas: guestKelas.trim(),
        info: guestInfo.trim(),
        pin: appliedPin,
        deviceId,
        jawaban: payload.jawaban,
        mulaiAt: payload.startedAt,
        tabSwitch: payload.tabSwitchCount,
        pakaiAkun: useLoggedInMe,
      });

      clearQuizRunnerDraft(draftKey);
      toast.success(
        res.pertahankan_tertinggi
          ? "Jawaban terkumpul! Skor tertinggi sebelumnya tetap disimpan."
          : "Jawaban berhasil dikumpulkan!",
      );
      void refetch();
      await openPublicResult(res.hasil_id);
    } catch (err) {
      toast.error(translateQuizError(err));
    } finally {
      setSubmitting(false);
    }
  }

  // Full-width wrapper saat Runner / Result aktif
  if (stage === "run" && tes && info?.soal) {
    return (
      <div className="min-h-dvh bg-[var(--paper)] px-3 py-4 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-5xl">
          <QuizRunnerView
            tes={tes}
            rawSoal={info.soal}
            serverNowIso={info.server_now}
            draftStorageKey={draftKey}
            submitting={submitting}
            backLabel="Info Quiz"
            onBack={() => setStage("lobby")}
            onSubmit={handleSubmitQuiz}
          />
        </div>
      </div>
    );
  }

  if (stage === "result" && resultDetail) {
    const canRetry =
      info?.status === "OK" &&
      (maksCoba === 0 || resultDetail.hasil.percobaan_ke < maksCoba);
    return (
      <div className="min-h-dvh bg-[var(--paper)] px-3 py-4 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-4xl">
          <QuizResultView
            detail={resultDetail}
            canManage={false}
            canRetry={canRetry}
            leaderboard={leaderboard}
            backLabel="Halaman Quiz"
            onBack={() => {
              setStage("lobby");
              void refetch();
            }}
            onRetry={() => setStage("run")}
          />
        </div>
      </div>
    );
  }

  // Lobby / PIN / Error Card (gaya neo-brutalism serasi AbsenPublikPage)
  return (
    <div className="osis-login-bg flex min-h-dvh flex-col items-center justify-center px-3 py-5 sm:p-6">
      <div className="osis-view-enter w-full max-w-[580px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[7px_7px_0_var(--sh)]">
        <div className="osis-login-stripes" aria-hidden="true" />

        {/* Header */}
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
                <span>Quiz Publik OSIS</span>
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
            title={isDark ? "Mode terang" : "Mode gelap"}
            aria-label="Ganti tema"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-[var(--yellow)]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        <main className="p-4 sm:p-6">
          {!kodeClean ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <AlertCircle className="h-10 w-10 text-[var(--red)]" />
              <h2 className="text-base font-black">Kode Quiz Kosong</h2>
              <p className="max-w-xs text-xs font-semibold text-[var(--gray)]">
                Buka link quiz lengkap yang dibagikan panitia atau scan QR Code.
              </p>
            </div>
          ) : authLoading || isLoading || loadingResult ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
              <div className="text-sm font-black text-[var(--ink)]">
                Memuat quiz...
              </div>
              <div className="font-mono text-xs font-bold text-[var(--gray)]">
                Kode: {kodeClean}
              </div>
            </div>
          ) : isError || !info ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <AlertCircle className="h-10 w-10 text-[var(--red)]" />
              <h2 className="text-base font-black">Gagal Memuat Quiz</h2>
              <p className="max-w-sm text-xs font-semibold text-[var(--gray)]">
                {translateQuizError(queryError)}
              </p>
              <Button type="button" size="sm" onClick={() => void refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </Button>
            </div>
          ) : info.status === "ERR_NOT_FOUND" || info.status === "ERR_NOT_PUBLIC" ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--red)] shadow-[3px_3px_0_var(--sh)]">
                <Lock className="h-7 w-7" />
              </div>
              <h2 className="text-base font-black text-[var(--ink)]">
                {info.status === "ERR_NOT_PUBLIC"
                  ? "Link Publik Tidak Aktif"
                  : "Quiz Tidak Ditemukan"}
              </h2>
              <p className="max-w-sm text-xs font-semibold text-[var(--gray)]">
                {info.status === "ERR_NOT_PUBLIC"
                  ? "Panitia mematikan akses link publik untuk quiz ini."
                  : `Kode "${kodeClean}" tidak cocok dengan quiz mana pun.`}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {isAuthenticated ? (
                  <Button asChild size="sm">
                    <Link to="/quiz">
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      <span>Ke Halaman Quiz</span>
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="yellow">
                    <a href={APP_CONFIG.PUBLIC_SITE_URL}>
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Web OSIS</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>
          ) : tes && (info.status === "CLOSED" || info.status === "NOT_STARTED") ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-5 text-center">
                <Lock className="h-8 w-8 text-[var(--red)]" />
                <Badge variant={info.status === "NOT_STARTED" ? "yellow" : "default"}>
                  {info.status === "NOT_STARTED" ? "Belum Dimulai" : "Quiz Ditutup"}
                </Badge>
                <h2 className="text-lg font-black text-[var(--ink)]">{tes.judul}</h2>
                <p className="max-w-sm text-xs font-semibold text-[var(--gray)]">
                  {info.status === "NOT_STARTED"
                    ? `Quiz ini baru akan dibuka pada ${fmtWaktu(tes.pengaturan.buka_at)}.`
                    : "Waktu pengerjaan quiz sudah berakhir atau ditutup oleh panitia."}
                </p>
              </div>

              {myResults.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-black uppercase text-[var(--gray)]">
                    Riwayat Hasil Kamu di Perangkat Ini
                  </div>
                  {myResults.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)]/50 p-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black">{r.nama}</div>
                        <div className="text-xs font-bold text-[var(--gray)]">
                          {r.skor_total !== null
                            ? `Nilai: ${fmtAngka(r.skor_total)} / ${fmtAngka(r.skor_maks)}`
                            : "Sudah dikumpulkan"}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void openPublicResult(r.id)}
                      >
                        Lihat Hasil
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tes && info.butuh_pin && !info.pin_valid ? (
            /* ===== PIN GATE ===== */
            <form onSubmit={(e) => void handleVerifyPin(e)} className="space-y-4">
              <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-4 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="dark" className="font-mono">
                    {tes.kode_publik}
                  </Badge>
                  <Badge variant={QUIZ_MODE_META[tes.mode].badgeTone}>
                    {QUIZ_MODE_META[tes.mode].label}
                  </Badge>
                </div>
                <h2 className="text-lg font-black text-[var(--ink)]">{tes.judul}</h2>
                {tes.deskripsi && (
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    {tes.deskripsi}
                  </p>
                )}
              </div>

              <div className="space-y-2 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-4">
                <Label className="flex items-center gap-1.5 text-xs font-black uppercase">
                  <KeyRound className="h-4 w-4 text-[var(--red)]" />
                  <span>Masukkan PIN Akses Quiz</span>
                </Label>
                <Input
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.toUpperCase());
                    setPinErr("");
                  }}
                  maxLength={8}
                  placeholder="Contoh: 7K4M9A"
                  className="h-12 text-center font-mono text-lg font-black tracking-[0.25em] uppercase"
                  autoFocus
                />
                {pinErr && (
                  <p className="text-xs font-bold text-[var(--red)]">{pinErr}</p>
                )}
                <Button type="submit" className="w-full" size="lg">
                  <KeyRound className="h-4 w-4" />
                  <span>Buka Quiz</span>
                </Button>
              </div>
            </form>
          ) : tes ? (
            /* ===== LOBBY IDENTITAS & INFO ===== */
            <form onSubmit={handleStartQuiz} className="space-y-4">
              {/* Info Quiz */}
              <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="dark" className="font-mono">
                    {tes.kode_publik}
                  </Badge>
                  <Badge variant={QUIZ_MODE_META[tes.mode].badgeTone}>
                    {QUIZ_MODE_META[tes.mode].label}
                  </Badge>
                  {tes.kategori && <Badge variant="outline">{tes.kategori}</Badge>}
                  {tes.pengaturan.kkm > 0 && (
                    <Badge variant="yellow">KKM {tes.pengaturan.kkm}%</Badge>
                  )}
                </div>
                <h2 className="text-lg font-black leading-snug text-[var(--ink)]">
                  {tes.judul}
                </h2>
                {tes.deskripsi && (
                  <p className="text-xs font-semibold leading-relaxed text-[var(--gray)] whitespace-pre-wrap">
                    {tes.deskripsi}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-[var(--line)] pt-2 text-[11.5px] font-bold text-[var(--gray)]">
                  <span className="inline-flex items-center gap-1">
                    <ListChecks className="h-3.5 w-3.5 text-[var(--ink)]" />
                    {tes.soal_count} soal
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-[var(--red)]" />
                    {fmtAngka(tes.poin_maks)} poin
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {tes.pengaturan.durasi_menit > 0
                      ? `${tes.pengaturan.durasi_menit} menit`
                      : "Tanpa batas waktu"}
                  </span>
                </div>
                {tes.pengaturan.anti_cheat && (
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-[var(--red)]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Mode Anti-Cheat aktif: aktivitas pindah tab akan tercatat.
                    </span>
                  </div>
                )}
              </div>

              {/* Identitas Peserta */}
              {useLoggedInMe && me ? (
                <div className="space-y-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-green-bg)]/50 p-3.5 shadow-[3px_3px_0_var(--sh)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase text-[var(--tone-green-fg)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Akun Pengurus Terdeteksi</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setOverrideMe(true)}
                      className="text-[11px] font-extrabold text-[var(--gray)] underline hover:text-[var(--ink)] cursor-pointer"
                    >
                      Kerjakan sbg tamu?
                    </button>
                  </div>
                  <div className="text-sm font-black text-[var(--ink)]">
                    {me.nama}
                  </div>
                  <div className="text-xs font-semibold text-[var(--gray)]">
                    {[me.angkatan, me.jabatan].filter(Boolean).join(" · ") ||
                      "Pengurus OSIS"}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-[var(--ink)]">
                      <UserCheck className="h-4 w-4 text-[var(--red)]" />
                      <span>Identitas Peserta</span>
                    </span>
                    {me && overrideMe && (
                      <button
                        type="button"
                        onClick={() => setOverrideMe(false)}
                        className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                      >
                        Pakai akun {me.nama.split(" ")[0]}
                      </button>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label>Nama Lengkap *</Label>
                    <Input
                      maxLength={80}
                      value={guestNama}
                      onChange={(e) => {
                        setGuestNama(e.target.value);
                        setFormErr("");
                      }}
                      placeholder="Ketik nama lengkap kamu..."
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>
                      Kelas / Asal
                      {tes.pengaturan.publik_wajib_kelas ? " *" : " (opsional)"}
                    </Label>
                    <Input
                      maxLength={60}
                      value={guestKelas}
                      onChange={(e) => {
                        setGuestKelas(e.target.value);
                        setFormErr("");
                      }}
                      placeholder="cth: X PPLG 1 / XI TKJ 2"
                    />
                  </div>

                  {tes.pengaturan.publik_wajib_info && (
                    <div className="space-y-1">
                      <Label>
                        {tes.pengaturan.publik_label_info || "Info Tambahan"} *
                      </Label>
                      <Input
                        maxLength={120}
                        value={guestInfo}
                        onChange={(e) => {
                          setGuestInfo(e.target.value);
                          setFormErr("");
                        }}
                        placeholder={`Isi ${tes.pengaturan.publik_label_info || "info tambahan"}...`}
                      />
                    </div>
                  )}
                </div>
              )}

              {formErr && (
                <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] p-3 text-xs font-bold text-[var(--tone-red-fg)]">
                  {formErr}
                </div>
              )}

              {attemptLimitReached && matchingExistingResult ? (
                <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3.5 text-center">
                  <div className="text-xs font-black text-[var(--ink)]">
                    Kamu sudah menyelesaikan quiz ini ({matchingExistingResult.percobaan_ke}/
                    {maksCoba} percobaan).
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void openPublicResult(matchingExistingResult.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Lihat Hasil Saya</span>
                  </Button>
                </div>
              ) : (
                <Button type="submit" size="lg" className="w-full">
                  <Play className="h-4 w-4" />
                  <span>{hasDraft ? "Lanjutkan Quiz" : "Mulai Quiz Sekarang"}</span>
                </Button>
              )}

              {/* Riwayat di perangkat ini */}
              {myResults.length > 0 && (
                <div className="space-y-2 border-t-2 border-dashed border-[var(--line)] pt-3">
                  <div className="text-[11px] font-black uppercase text-[var(--gray)]">
                    Hasil Tersimpan di Perangkat Ini
                  </div>
                  {myResults.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-[var(--ink)]">
                          {r.nama} {r.kelas ? `· ${r.kelas}` : ""}
                        </div>
                        <div className="text-[11px] font-bold text-[var(--gray)]">
                          {r.skor_total !== null
                            ? `Skor: ${fmtAngka(r.skor_total)}/${fmtAngka(r.skor_maks)}`
                            : "Sudah dikumpulkan"}{" "}
                          · Coba {r.percobaan_ke}x
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void openPublicResult(r.id)}
                      >
                        Lihat
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* Top 5 Leaderboard Preview */}
              {leaderboard.length > 0 && (
                <div className="space-y-2 border-t-2 border-dashed border-[var(--line)] pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase text-[var(--gray)]">
                    <Trophy className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>Top Peringkat Sementara</span>
                  </div>
                  <div className="space-y-1.5">
                    {leaderboard.slice(0, 5).map((row, idx) => (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs font-bold"
                      >
                        <span className="truncate">
                          <b className="mr-1.5">#{idx + 1}</b>
                          {row.nama}
                        </span>
                        <span className="tabular font-black text-[var(--ink)]">
                          {fmtAngka(row.skor_total)}/{fmtAngka(row.skor_maks)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Footer Links */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {isAuthenticated ? (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/quiz">
                      <ClipboardPen className="h-3.5 w-3.5" />
                      <span>Portal Quiz Internal</span>
                    </Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/login">
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Login Pengurus OSIS</span>
                    </Link>
                  </Button>
                )}
              </div>
            </form>
          ) : null}
        </main>
      </div>
    </div>
  );
}
