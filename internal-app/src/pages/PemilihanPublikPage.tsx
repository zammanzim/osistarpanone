import * as React from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trophy,
  Vote,
} from "lucide-react";
import { toast } from "sonner";
import {
  cekTokenPemilihanPublik,
  fetchPemilihanPublikHasil,
  fetchPemilihanPublikInfo,
  getPemilihanFotoUrl,
  submitPemilihanPublik,
  translatePemilihanError,
  type PemilihanKandidat,
  type PemilihanMode,
  type PemilihanPosisi,
  type PemilihanPublikSubmitResponse,
  type PemilihanRekapKandidat,
  type PemilihanStatus,
} from "@/api/pemilihan";
import { OsisSheet } from "@/components/osis/OsisSheet";
import {
  aturanPilihLabel,
  fmtDateTimeShort,
  PEMILIHAN_STATUS_META,
} from "@/components/pemilihan/pemilihan-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getDeviceId } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import "@/styles/login.css";
import "@/styles/pemilihan-publik.css";

type BoothStep = "landing" | "vote" | "confirm" | "done";

const AVATAR_PALETTES = [
  { bg: "#ffe4e6", accent: "#e11d2e" },
  { bg: "#dbeafe", accent: "#2563eb" },
  { bg: "#dcfce7", accent: "#16a34a" },
  { bg: "#fef3c7", accent: "#d97706" },
  { bg: "#ede9fe", accent: "#7c3aed" },
] as const;

const MODE_SHORT_LABEL: Record<PemilihanMode, string> = {
  token: "Token Sekali Pakai",
  bilik: "Bilik TPS",
  terbuka: "Mode Terbuka",
};

function getPalette(noUrut: number) {
  const idx = Math.abs((noUrut || 1) - 1) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
}

function getInitials(nama: string): string {
  const parts = String(nama || "")
    .trim()
    .split(/\s+/)
    .filter((w) => w && w !== "&" && w !== "-");
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function parseMisiLines(raw: string): string[] {
  return String(raw || "")
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^\d+[.)]\s*/, "").replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function formatCountdown(targetIso: string | null | undefined, nowMs: number): string {
  if (!targetIso) return "";
  const target = new Date(targetIso).getTime();
  if (Number.isNaN(target)) return "";
  const diff = Math.max(0, target - nowMs);
  if (diff <= 0) return "";
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}h ${h}j ${m}m`;
  if (h > 0) return `${h}j ${m}m ${s}d`;
  return `${m}m ${s}d`;
}

function OfficialLogoPair({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const cls =
    size === "sm"
      ? "h-8 w-8"
      : size === "lg"
        ? "h-14 w-14 sm:h-16 sm:w-16"
        : "h-10 w-10";
  return (
    <div className={cn("inline-flex shrink-0 items-center gap-2", className)}>
      <img
        src="/logo-sekolah.svg"
        alt="Logo SMKS Taruna Harapan 1 Cipatat"
        className={cn(cls, "block object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]")}
      />
      <img
        src="/logo-osis.svg"
        alt="Logo OSIS SMK Taruna Harapan 1 Cipatat"
        className={cn(cls, "block object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]")}
      />
    </div>
  );
}

function KandidatPortrait({
  nama,
  noUrut,
  fotoPath,
  subjudul,
  className,
}: {
  nama: string;
  noUrut: number;
  fotoPath?: string;
  subjudul?: string;
  className?: string;
}) {
  const fotoUrl = getPemilihanFotoUrl(fotoPath);
  const palette = getPalette(noUrut);
  const labelBadge = subjudul ? subjudul.split("·")[0].trim().slice(0, 16) : "";

  if (fotoUrl) {
    return (
      <div className={cn("relative h-full w-full overflow-hidden", className)}>
        <img
          src={fotoUrl}
          alt={nama}
          className="h-full w-full object-cover"
        />
        {labelBadge && (
          <div className="pml-tilt-badge absolute bottom-3 right-3 rounded-[9px] border-[2.5px] border-[#161112] bg-[#ffd11a] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#161112] shadow-[2px_2px_0_#161112]">
            {labelBadge}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "pml-portrait-grid relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-5 select-none",
        className,
      )}
      style={{ backgroundColor: palette.bg }}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-20"
        style={{ backgroundColor: palette.accent }}
      />
      <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-[#ffd11a] opacity-40" />
      <div
        className="relative flex h-28 w-28 items-center justify-center rounded-full border-[4px] border-[#161112] text-4xl font-black text-white shadow-[4px_4px_0_#161112]"
        style={{ backgroundColor: palette.accent }}
      >
        {getInitials(nama)}
      </div>
      {labelBadge && (
        <div className="pml-tilt-badge relative mt-4 rounded-[9px] border-[2.5px] border-[#161112] bg-[#ffd11a] px-3 py-1 text-xs font-black uppercase tracking-wide text-[#161112] shadow-[2px_2px_0_#161112]">
          {labelBadge}
        </div>
      )}
    </div>
  );
}

function EditorialKandidatCard({
  k,
  mode,
  selected = false,
  onSelect,
}: {
  k: PemilihanKandidat;
  mode: "preview" | "vote";
  selected?: boolean;
  onSelect?: () => void;
}) {
  const noStr = String(k.no_urut).padStart(2, "0");
  const misiList = parseMisiLines(k.misi);

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[24px] border-[3px] border-[var(--bd)] bg-[var(--card)] transition-all",
        selected
          ? "shadow-[6px_6px_0_var(--sh)] ring-4 ring-[#16a34a] ring-offset-2 ring-offset-[var(--paper)]"
          : "shadow-[5px_5px_0_var(--sh)]",
      )}
    >
      {/* Strip atas lembaran surat suara */}
      <div
        className={cn(
          selected ? "h-[8px] border-b-[2.5px] border-[var(--bd)] bg-[#16a34a]" : "osis-stripe",
        )}
        aria-hidden="true"
      />

      {selected && (
        <div
          className="pml-stamp pointer-events-none absolute right-4 top-5 z-10 rounded-[10px] border-[3.5px] border-[#16a34a] bg-[var(--surface)] px-3 py-1 text-xs font-black uppercase tracking-[0.14em] text-[#16a34a] shadow-[3px_3px_0_var(--sh)] sm:text-sm"
          aria-hidden="true"
        >
          DICOBLOS ✓
        </div>
      )}

      <div className="grid md:grid-cols-[290px_1fr]">
        {/* Kiri: Portrait Stage + Garis Sobekan Perforasi */}
        <div className="pml-perforation relative">
          <div className="aspect-[4/4] min-h-[260px] w-full md:aspect-auto md:h-full">
            <KandidatPortrait
              nama={k.nama}
              noUrut={k.no_urut}
              fotoPath={k.foto_path}
              subjudul={k.subjudul}
            />
          </div>
          <div className="absolute left-3.5 top-3.5 rounded-[12px] border-[2.5px] border-[#161112] bg-[var(--yellow)] px-3.5 py-1.5 text-2xl font-black leading-none text-[var(--on-yellow)] shadow-[3px_3px_0_#161112]">
            {noStr}
          </div>
        </div>

        {/* Kanan: Visi, Misi & Program Langsung Terbuka (Tanpa Popup) */}
        <div className="relative flex flex-col justify-between gap-5 overflow-hidden p-5 sm:p-7">
          {/* Watermark angka urut raksasa */}
          <div className="pml-watermark-num" aria-hidden="true">
            {noStr}
          </div>

          <div className="relative space-y-4">
            <div className={cn(selected && "pr-28")}>
              {k.subjudul && (
                <div className="text-xs font-black uppercase tracking-[0.1em] text-[var(--red)]">
                  {k.subjudul}
                </div>
              )}
              <h3 className="mt-0.5 text-2xl font-black leading-tight tracking-tight text-[var(--ink)] sm:text-3xl">
                {k.nama}
              </h3>
            </div>

            {Array.isArray(k.anggota) && k.anggota.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {k.anggota.map((a, idx) => (
                  <div
                    key={idx}
                    className="rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-3 py-2"
                  >
                    {a.peran && (
                      <div className="text-[11px] font-black uppercase tracking-wider text-[var(--red)]">
                        {a.peran}
                      </div>
                    )}
                    <div className="text-sm font-black text-[var(--ink)]">
                      {a.nama}
                    </div>
                    {a.kelas && (
                      <div className="text-xs font-bold text-[var(--gray)]">
                        {a.kelas}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {k.visi && (
              <blockquote className="rounded-r-[12px] border-l-[5px] border-[var(--yellow)] bg-[var(--paper-2)]/65 py-2.5 pl-4 pr-3 text-sm font-bold leading-relaxed text-[var(--ink)] sm:text-base">
                &ldquo;{k.visi}&rdquo;
              </blockquote>
            )}

            {misiList.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                  Misi Utama
                </div>
                <ol className="space-y-2 text-xs font-semibold leading-snug text-[var(--ink)] sm:text-sm">
                  {misiList.map((m, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[11px] font-black text-[var(--on-yellow)]">
                        {i + 1}
                      </span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {k.program && (
              <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-3.5 py-2 text-xs font-bold text-[var(--ink)]">
                <span className="font-black uppercase tracking-wider text-[var(--red)]">
                  Program Andalan:
                </span>
                <span>{k.program}</span>
              </div>
            )}

            {!k.visi && misiList.length === 0 && !k.program && (
              <p className="text-xs font-bold italic text-[var(--gray)]">
                Belum ada rincian visi &amp; misi yang ditambahkan.
              </p>
            )}
          </div>

          <div className="relative space-y-3">
            {mode === "vote" && onSelect && (
              <button
                type="button"
                onClick={onSelect}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-center gap-2 rounded-[16px] border-[3px] border-[var(--bd)] px-5 py-4 text-sm font-black uppercase tracking-wide transition-all sm:text-base",
                  selected
                    ? "translate-x-[2px] translate-y-[2px] bg-[#16a34a] text-white shadow-[2px_2px_0_var(--sh)]"
                    : "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[4px_4px_0_var(--sh)] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[5px_5px_0_var(--sh)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_var(--sh)]",
                )}
              >
                {selected ? (
                  <>
                    <Check className="h-5 w-5" strokeWidth={3} />
                    <span>
                      Terpilih — No. {noStr} {k.nama}
                    </span>
                  </>
                ) : (
                  <>
                    <Vote className="h-5 w-5" strokeWidth={2.5} />
                    <span>
                      Coblos No. {noStr} — {k.nama}
                    </span>
                  </>
                )}
              </button>
            )}

            {/* Segel kecil khas surat suara sah */}
            <div className="flex items-center justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[var(--gray)]">
              <span className="inline-flex items-center gap-1.5">
                <img
                  src="/logo-osis.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-4 w-4 object-contain opacity-80"
                />
                <span>Surat Suara Sah · OSIS Tarpan One</span>
              </span>
              <span className="font-mono">NO. {noStr}</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function PublicTopBar({
  kode,
  isHasil,
  bolehHasil,
}: {
  kode: string;
  isHasil: boolean;
  bolehHasil?: boolean;
}) {
  const { isDark, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  return (
    <header className="mx-auto mb-5 flex w-full max-w-5xl items-center justify-between gap-3">
      <Link
        to={`/pilih/${encodeURIComponent(kode)}`}
        className="flex min-w-0 items-center gap-2.5 text-left"
      >
        <OfficialLogoPair size="sm" />
        <div className="min-w-0">
          <div className="truncate text-[10.5px] font-black uppercase tracking-[0.1em] text-[var(--red)]">
            OSIS TARPAN ONE
          </div>
          <div className="truncate text-xs font-black leading-tight text-[var(--ink)] sm:text-sm">
            {isHasil ? "Hasil Pemilihan Resmi" : "Bilik E-Voting Resmi"}
          </div>
        </div>
      </Link>

      <div className="flex shrink-0 items-center gap-2">
        {isAuthenticated && (
          <Button asChild size="sm" variant="yellow" className="hidden sm:inline-flex">
            <Link to="/pemilihan">
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Kelola di OSIS</span>
            </Link>
          </Button>
        )}
        {!isHasil && bolehHasil && (
          <Button asChild size="sm" variant="outline">
            <Link to={`/pilih/${encodeURIComponent(kode)}/hasil`}>
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lihat Hasil</span>
            </Link>
          </Button>
        )}
        {isHasil && (
          <Button asChild size="sm" variant="outline">
            <Link to={`/pilih/${encodeURIComponent(kode)}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kembali</span>
            </Link>
          </Button>
        )}
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="Ganti tema"
          onClick={toggleTheme}
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-[var(--yellow)]" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>
      </div>
    </header>
  );
}

function HeroKopResmi({
  kode,
  judul,
  deskripsi,
  status,
  isLiveNow,
  countdownLabel,
  stripItems,
  ctaSlot,
}: {
  kode: string;
  judul: string;
  deskripsi?: string;
  status: PemilihanStatus;
  isLiveNow?: boolean;
  countdownLabel?: string;
  stripItems: string[];
  ctaSlot?: React.ReactNode;
}) {
  return (
    <section className="pml-hero-kop">
      <div className="osis-login-stripes" aria-hidden="true" />

      <div className="p-5 sm:p-7">
        {/* Duet logo mobile (di atas judul) */}
        <div className="mb-4 flex items-center justify-center gap-3 md:hidden">
          <img
            src="/logo-sekolah.svg"
            alt="Logo SMKS Taruna Harapan 1 Cipatat"
            className="h-12 w-12 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)]"
          />
          <span className="h-8 w-[2px] rounded-full bg-white/25" aria-hidden="true" />
          <img
            src="/logo-osis.svg"
            alt="Logo OSIS SMK Taruna Harapan 1 Cipatat"
            className="h-12 w-12 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)]"
          />
        </div>

        <div className="grid items-center gap-5 md:grid-cols-[84px_1fr_84px]">
          <div className="hidden justify-center md:flex">
            <img
              src="/logo-sekolah.svg"
              alt="Logo SMKS Taruna Harapan 1 Cipatat"
              className="h-20 w-20 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.4)]"
            />
          </div>

          <div className="text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yellow)] px-3 py-1 text-[10.5px] font-black uppercase tracking-[0.1em] text-[var(--on-yellow)] shadow-[2px_2px_0_rgba(0,0,0,0.4)]">
              <GraduationCap className="h-3.5 w-3.5" strokeWidth={2.6} />
              <span>SMKS Taruna Harapan 1 Cipatat</span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              {isLiveNow ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[var(--red)]/90 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-white">
                  <span className="pml-live-dot h-2 w-2 rounded-full bg-white" />
                  <span>Sedang Berlangsung</span>
                </span>
              ) : (
                <Badge
                  className={cn(
                    "border",
                    PEMILIHAN_STATUS_META[status].className,
                  )}
                >
                  {PEMILIHAN_STATUS_META[status].label}
                </Badge>
              )}
              <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 font-mono text-[10.5px] font-black text-white">
                {kode}
              </span>
              {countdownLabel && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yellow)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)]">
                  <Clock className="h-3 w-3" />
                  <span>{countdownLabel}</span>
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-black leading-[1.1] tracking-tight text-white sm:text-4xl">
              {judul}
            </h1>
            {deskripsi && (
              <p className="mx-auto mt-2 max-w-2xl text-xs font-medium leading-relaxed text-white/78 sm:text-sm">
                {deskripsi}
              </p>
            )}
          </div>

          <div className="hidden justify-center md:flex">
            <img
              src="/logo-osis.svg"
              alt="Logo OSIS SMK Taruna Harapan 1 Cipatat"
              className="h-20 w-20 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.4)]"
            />
          </div>
        </div>
      </div>

      {/* Strip Asas & Aksi Bawah Kop */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-[2.5px] border-white/18 bg-black/35 px-5 py-3.5 sm:px-7">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-black uppercase tracking-[0.08em] text-[var(--yellow)]">
          {stripItems.map((item, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-white/35">·</span>}
              <span>{item}</span>
            </React.Fragment>
          ))}
        </div>
        {ctaSlot && <div className="w-full sm:w-auto">{ctaSlot}</div>}
      </div>
    </section>
  );
}

function OfficialFooter() {
  return (
    <footer className="mx-auto mt-10 flex w-full max-w-5xl flex-col items-center justify-center gap-2 border-t-2 border-dashed border-[var(--line)] pt-5 text-center">
      <OfficialLogoPair size="sm" />
      <div className="text-xs font-black uppercase tracking-[0.08em] text-[var(--ink)]">
        Panitia Pemilihan Umum OSIS
      </div>
      <div className="text-[11px] font-semibold text-[var(--gray)]">
        SMKS Taruna Harapan 1 Cipatat · Sistem E-Voting Resmi &amp; Anonim
      </div>
    </footer>
  );
}

function HasilPublikSection({ kode }: { kode: string }) {
  const hasilQuery = useQuery({
    queryKey: ["pemilihan-publik-hasil", kode],
    queryFn: () => fetchPemilihanPublikHasil(kode),
    enabled: Boolean(kode),
    refetchInterval: (q) => {
      const ev = q.state.data?.event;
      return ev && ev.hasil_visibilitas === "live" && ev.status === "aktif"
        ? 10_000
        : false;
    },
  });

  if (hasilQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl rounded-[24px] border-[3px] border-[var(--bd)] osis-glass-card p-12 text-center shadow-[5px_5px_0_var(--sh)]">
        <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-[var(--gray)]" />
        <div className="text-sm font-black">Memuat hasil pemilihan...</div>
      </div>
    );
  }

  if (hasilQuery.isError || !hasilQuery.data) {
    return (
      <div className="mx-auto max-w-xl rounded-[24px] border-[3px] border-[var(--bd)] osis-glass-card p-8 text-center shadow-[5px_5px_0_var(--sh)]">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-[var(--red)]" />
        <div className="text-base font-black">Pemilihan tidak ditemukan</div>
        <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
          {translatePemilihanError(hasilQuery.error)}
        </p>
      </div>
    );
  }

  const { event: ev, hasil } = hasilQuery.data;
  const isFinal = ev.status === "ditutup" || ev.status === "diumumkan";
  const isLiveNow = ev.status === "aktif" && ev.hasil_visibilitas === "live";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <HeroKopResmi
        kode={ev.kode}
        judul={ev.judul}
        deskripsi={ev.deskripsi}
        status={ev.status}
        isLiveNow={isLiveNow}
        stripItems={[
          "Hasil Resmi",
          isFinal ? "Perhitungan Akhir" : ev.hasil_visibilitas === "live" ? "Live Count" : "Terkunci",
          "LUBER JURDIL",
        ]}
        ctaSlot={
          <Button
            type="button"
            size="sm"
            variant="yellow"
            className="w-full sm:w-auto"
            onClick={() => void hasilQuery.refetch()}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", hasilQuery.isFetching && "animate-spin")}
            />
            <span>Muat Ulang</span>
          </Button>
        }
      />

      {!ev.boleh_lihat_hasil || !hasil ? (
        <div className="rounded-[24px] border-[3px] border-[var(--bd)] osis-glass-card p-10 text-center shadow-[5px_5px_0_var(--sh)]">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-[18px] border-[3px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[4px_4px_0_var(--sh)]">
            <Lock className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-black">Hasil Masih Dikunci Panitia</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm font-semibold text-[var(--gray)]">
            {ev.hasil_visibilitas === "setelah_tutup"
              ? `Perolehan suara akan otomatis dibuka setelah pemungutan ditutup${ev.tutup_at ? ` (${fmtDateTimeShort(ev.tutup_at)})` : ""}.`
              : "Perolehan suara belum diumumkan. Silakan cek kembali setelah panitia mengumumkan hasil resmi."}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--inv-bg)] px-6 py-4 text-white shadow-[5px_5px_0_var(--sh)]">
            <div className="flex items-center gap-3">
              <img
                src="/logo-osis.svg"
                alt=""
                aria-hidden="true"
                className="h-9 w-9 object-contain"
              />
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--yellow)]">
                  Total Suara Sah Masuk
                </div>
                <div className="text-xs font-semibold text-white/70">
                  Data dihitung langsung dari kotak suara anonim
                </div>
              </div>
            </div>
            <div className="tabular text-4xl font-black leading-none text-white">
              {hasil.total_suara_masuk}
            </div>
          </div>

          {hasil.posisi.map((pos) => {
            const sorted: PemilihanRekapKandidat[] = [...pos.kandidat].sort(
              (a, b) => b.suara - a.suara || a.no_urut - b.no_urut,
            );
            const hasVotes = pos.total_pilih > 0 && sorted.length > 0;
            const leader = hasVotes ? sorted[0] : null;
            const rest = hasVotes ? sorted.slice(1) : sorted;

            return (
              <section key={pos.id} className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-[var(--bd)] pb-2">
                  <h2 className="text-xl font-black tracking-tight text-[var(--ink)] sm:text-2xl">
                    {pos.nama}
                  </h2>
                  <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                    {pos.total_pilih} total pilihan
                  </span>
                </div>

                {/* Winner Spotlight Podium */}
                {leader && (
                  <div className="overflow-hidden rounded-[24px] border-[3px] border-[#161112] bg-[#ffd11a] text-[#161112] shadow-[6px_6px_0_#161112]">
                    <div className="osis-stripe" aria-hidden="true" />
                    <div className="grid items-center gap-5 p-5 sm:p-7 md:grid-cols-[200px_1fr]">
                      <div className="mx-auto aspect-square w-44 overflow-hidden rounded-[18px] border-[3px] border-[#161112] shadow-[4px_4px_0_#161112] sm:w-48">
                        <KandidatPortrait
                          nama={leader.nama}
                          noUrut={leader.no_urut}
                          fotoPath={leader.foto_path}
                          subjudul={leader.subjudul}
                        />
                      </div>
                      <div className="space-y-2 text-center md:text-left">
                        <span className="inline-flex items-center gap-1.5 rounded-[9px] border-2 border-[#161112] bg-white px-3 py-1 text-xs font-black uppercase tracking-wider text-[#161112]">
                          <Trophy className="h-3.5 w-3.5" />
                          {isFinal ? "Perolehan Tertinggi" : "Memimpin Sementara"}
                        </span>
                        <h3 className="text-3xl font-black tracking-tight text-[#161112] sm:text-4xl">
                          {String(leader.no_urut).padStart(2, "0")} · {leader.nama}
                        </h3>
                        {leader.subjudul && (
                          <div className="text-xs font-extrabold uppercase tracking-wider text-[#161112]/75">
                            {leader.subjudul}
                          </div>
                        )}
                        <div className="flex flex-wrap items-baseline justify-center gap-3 pt-1 md:justify-start">
                          <span className="tabular text-5xl font-black leading-none text-[#161112] sm:text-6xl">
                            {leader.persen}%
                          </span>
                          <span className="tabular text-sm font-extrabold text-[#161112]/80 sm:text-base">
                            {leader.suara} dari {pos.total_pilih} pilihan
                          </span>
                        </div>
                        <div className="mt-2 h-5 w-full overflow-hidden rounded-full border-[3px] border-[#161112] bg-white">
                          <div
                            className="h-full bg-[#16a34a] transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(0, leader.persen))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Other Candidates */}
                <div className="space-y-3">
                  {rest.map((k, idx) => {
                    const rank = leader ? idx + 2 : idx + 1;
                    const palette = getPalette(k.no_urut);
                    return (
                      <div
                        key={k.id}
                        className="flex flex-col gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--card)] p-4 shadow-[4px_4px_0_var(--sh)]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-sm font-black">
                              #{rank}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-base font-black text-[var(--ink)]">
                                {String(k.no_urut).padStart(2, "0")} · {k.nama}
                              </div>
                              {k.subjudul && (
                                <div className="truncate text-xs font-bold text-[var(--gray)]">
                                  {k.subjudul}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular">
                            <div className="text-2xl font-black leading-none text-[var(--ink)]">
                              {k.persen}%
                            </div>
                            <div className="text-xs font-bold text-[var(--gray)]">
                              {k.suara} suara
                            </div>
                          </div>
                        </div>
                        <div className="h-4 w-full overflow-hidden rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                          <div
                            className="h-full transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(0, k.persen))}%`,
                              backgroundColor: palette.accent,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PemilihanPublikPage() {
  const { kode = "" } = useParams<{ kode: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const kodeClean = React.useMemo(
    () => decodeURIComponent(kode || "").trim().toUpperCase(),
    [kode],
  );
  const isHasilRoute = location.pathname.replace(/\/+$/, "").endsWith("/hasil");
  const isBilikMode = searchParams.get("bilik") === "1";
  const queryToken = (searchParams.get("token") || "").trim().toUpperCase();
  const deviceId = React.useMemo(() => getDeviceId(), []);

  const [step, setStep] = React.useState<BoothStep>("landing");
  const [posIdx, setPosIdx] = React.useState(0);
  const [previewPosIdx, setPreviewPosIdx] = React.useState(0);
  const [authSheetOpen, setAuthSheetOpen] = React.useState(false);
  const [token, setToken] = React.useState(queryToken);
  const [voterNama, setVoterNama] = React.useState("");
  const [voterKelas, setVoterKelas] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [pilihan, setPilihan] = React.useState<Record<string, number[]>>({});
  const [submitResult, setSubmitResult] =
    React.useState<PemilihanPublikSubmitResponse | null>(null);
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const autoCheckedRef = React.useRef(false);

  React.useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  React.useEffect(() => {
    if (queryToken) setToken(queryToken);
  }, [queryToken]);

  const infoQuery = useQuery({
    queryKey: ["pemilihan-publik-info", kodeClean, deviceId],
    queryFn: () => fetchPemilihanPublikInfo(kodeClean, deviceId),
    enabled: Boolean(kodeClean && !isHasilRoute),
  });

  const ev = infoQuery.data?.event;
  const posisiList: PemilihanPosisi[] = infoQuery.data?.posisi ?? [];

  const handleEnterBooth = React.useCallback(
    async (overrideToken?: string) => {
      if (!ev) return;
      const tok = (overrideToken ?? token).trim().toUpperCase();

      if (ev.mode_verifikasi === "terbuka") {
        if (!voterNama.trim()) {
          toast.error("Masukkan nama kamu terlebih dahulu.");
          return;
        }
        if (ev.wajib_kelas && !voterKelas.trim()) {
          toast.error("Masukkan kelas kamu terlebih dahulu.");
          return;
        }
        if (ev.sudah_memilih_device) {
          toast.error("Perangkat ini sudah digunakan untuk memilih.");
          return;
        }
        setPilihan({});
        setPosIdx(0);
        setAuthSheetOpen(false);
        setStep("vote");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (!tok) {
        toast.error("Masukkan kode token pemilih.");
        return;
      }

      setVerifying(true);
      try {
        const res = await cekTokenPemilihanPublik(kodeClean, tok);
        setToken(tok);
        if (res.nama) setVoterNama(res.nama);
        if (res.kelas) setVoterKelas(res.kelas);
        setPilihan({});
        setPosIdx(0);
        setAuthSheetOpen(false);
        setStep("vote");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        toast.error(translatePemilihanError(err));
      } finally {
        setVerifying(false);
      }
    },
    [ev, token, voterNama, voterKelas, kodeClean],
  );

  // Auto-masuk bilik bila link datang dari operator (?token=XXX&bilik=1)
  React.useEffect(() => {
    if (
      !isHasilRoute &&
      isBilikMode &&
      queryToken &&
      ev &&
      ev.status === "aktif" &&
      ev.jadwal_state === "berlangsung" &&
      ev.mode_verifikasi !== "terbuka" &&
      step === "landing" &&
      !autoCheckedRef.current
    ) {
      autoCheckedRef.current = true;
      void handleEnterBooth(queryToken);
    }
  }, [isHasilRoute, isBilikMode, queryToken, ev, step, handleEnterBooth]);

  function togglePick(pos: PemilihanPosisi, kandidatId: number) {
    if (!pos.id) return;
    const key = String(pos.id);
    const kand = pos.kandidat.find((item) => item.id === kandidatId);
    setPilihan((prev) => {
      const cur = prev[key] || [];
      if (pos.max_pilih === 1) {
        if (cur.includes(kandidatId)) {
          return { ...prev, [key]: pos.wajib ? cur : [] };
        }
        if (kand) {
          toast.success(
            `No. ${String(kand.no_urut).padStart(2, "0")} ${kand.nama} dicoblos!`,
          );
        }
        return { ...prev, [key]: [kandidatId] };
      }
      if (cur.includes(kandidatId)) {
        return { ...prev, [key]: cur.filter((id) => id !== kandidatId) };
      }
      if (cur.length >= pos.max_pilih) {
        toast.warning(`Maksimal pilih ${pos.max_pilih} kandidat di posisi ini.`);
        return prev;
      }
      if (kand) {
        toast.success(
          `No. ${String(kand.no_urut).padStart(2, "0")} ${kand.nama} dipilih.`,
        );
      }
      return { ...prev, [key]: [...cur, kandidatId] };
    });
  }

  function isPosisiValid(pos: PemilihanPosisi): boolean {
    if (!pos.id) return true;
    const count = (pilihan[String(pos.id)] || []).length;
    if (pos.wajib && count < Math.max(1, pos.min_pilih)) return false;
    if (!pos.wajib && count > 0 && count < pos.min_pilih) return false;
    if (count > pos.max_pilih) return false;
    return true;
  }

  function handleNextStep() {
    const pos = posisiList[posIdx];
    if (pos && !isPosisiValid(pos)) {
      toast.error(`Aturan posisi ini: ${aturanPilihLabel(pos)}.`);
      return;
    }
    if (posIdx < posisiList.length - 1) {
      setPosIdx((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setStep("confirm");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleSubmitVote() {
    if (!ev) return;
    const invalid = posisiList.find((p) => !isPosisiValid(p));
    if (invalid) {
      toast.error(`Pilihan untuk "${invalid.nama}" belum sesuai aturan.`);
      setStep("vote");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPemilihanPublik({
        kode: kodeClean,
        pilihan,
        token: ev.mode_verifikasi === "terbuka" ? "" : token,
        nama: voterNama,
        kelas: voterKelas,
        deviceId,
      });
      setSubmitResult(res);
      setStep("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(translatePemilihanError(err));
    } finally {
      setSubmitting(false);
    }
  }

  function resetBilik() {
    setToken("");
    setVoterNama("");
    setVoterKelas("");
    setPilihan({});
    setPosIdx(0);
    setSubmitResult(null);
    setStep("landing");
    autoCheckedRef.current = false;
    if (queryToken) {
      navigate(`/pilih/${encodeURIComponent(kodeClean)}`, { replace: true });
    }
  }

  const activePos = posisiList[posIdx];
  const previewPos = posisiList[previewPosIdx] || posisiList[0];
  const isLiveNow =
    Boolean(ev) && ev!.status === "aktif" && ev!.jadwal_state === "berlangsung";
  const canVoteNow =
    isLiveNow && !(ev!.mode_verifikasi === "terbuka" && ev!.sudah_memilih_device);

  const countdownText =
    ev?.jadwal_state === "belum_buka"
      ? formatCountdown(ev.buka_at, nowMs)
      : ev?.jadwal_state === "berlangsung" && ev.tutup_at
        ? formatCountdown(ev.tutup_at, nowMs)
        : "";
  const countdownLabel = countdownText
    ? ev?.jadwal_state === "belum_buka"
      ? `Buka dalam ${countdownText}`
      : `Tutup dalam ${countdownText}`
    : undefined;

  const activePickedIds = activePos?.id ? pilihan[String(activePos.id)] || [] : [];
  const activePickedNames = activePos
    ? activePos.kandidat
        .filter((k) => activePickedIds.includes(k.id!))
        .map((k) => `${String(k.no_urut).padStart(2, "0")} ${k.nama}`)
    : [];

  return (
    <div className="pml-canvas relative flex min-h-dvh flex-col overflow-x-clip text-[var(--ink)]">
      {/* Strip diagonal khas OSIS di paling atas layar */}
      <div className="osis-login-stripes sticky top-0 z-30 w-full" aria-hidden="true" />

      {/* Watermark logo OSIS tipis di latar kanvas */}
      <img
        src="/logo-osis.svg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 -right-24 z-0 h-[380px] w-[380px] select-none object-contain opacity-[0.035] dark:opacity-[0.045]"
      />

      <div
        className={cn(
          "relative z-10 flex-1 px-4 pt-5 sm:px-6 sm:pt-7",
          !isHasilRoute && (step === "vote" || (step === "landing" && canVoteNow))
            ? "pb-32"
            : "pb-10",
        )}
      >
        <PublicTopBar
          kode={kodeClean}
          isHasil={isHasilRoute}
          bolehHasil={ev?.boleh_lihat_hasil}
        />

        {isHasilRoute ? (
          <HasilPublikSection kode={kodeClean} />
        ) : infoQuery.isLoading ? (
          <div className="mx-auto max-w-5xl rounded-[24px] border-[3px] border-[var(--bd)] osis-glass-card p-12 text-center shadow-[5px_5px_0_var(--sh)]">
            <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-[var(--gray)]" />
            <div className="text-sm font-black">Menyiapkan bilik suara...</div>
          </div>
        ) : infoQuery.isError || !ev ? (
          <div className="mx-auto max-w-xl rounded-[24px] border-[3px] border-[var(--bd)] osis-glass-card p-8 text-center shadow-[5px_5px_0_var(--sh)]">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-[var(--red)]" />
            <h1 className="text-lg font-black">Pemilihan Tidak Ditemukan</h1>
            <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
              {translatePemilihanError(infoQuery.error)}
            </p>
          </div>
        ) : (
          <main className="mx-auto max-w-5xl space-y-6">
            {/* LANDING — Kop Resmi + Kampanye First */}
            {step === "landing" && (
              <>
                <HeroKopResmi
                  kode={ev.kode}
                  judul={ev.judul}
                  deskripsi={ev.deskripsi}
                  status={ev.status}
                  isLiveNow={isLiveNow}
                  countdownLabel={countdownLabel}
                  stripItems={[
                    "LUBER JURDIL",
                    "100% Anonim",
                    `${posisiList.length} Surat Suara`,
                    MODE_SHORT_LABEL[ev.mode_verifikasi],
                  ]}
                  ctaSlot={
                    canVoteNow ? (
                      <Button
                        type="button"
                        size="lg"
                        variant="yellow"
                        onClick={() => setAuthSheetOpen(true)}
                        className="w-full sm:w-auto"
                      >
                        <Vote className="h-4 w-4" />
                        <span>Mulai Memilih →</span>
                      </Button>
                    ) : ev.boleh_lihat_hasil ? (
                      <Button asChild size="sm" variant="yellow" className="w-full sm:w-auto">
                        <Link to={`/pilih/${encodeURIComponent(kodeClean)}/hasil`}>
                          <BarChart3 className="h-3.5 w-3.5" />
                          <span>Lihat Hasil</span>
                        </Link>
                      </Button>
                    ) : undefined
                  }
                />

                {(ev.buka_at || ev.tutup_at) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-center text-xs font-bold text-[var(--gray)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>
                      Jadwal: {fmtDateTimeShort(ev.buka_at)} —{" "}
                      {fmtDateTimeShort(ev.tutup_at)}
                    </span>
                  </div>
                )}

                {ev.mode_verifikasi === "terbuka" && ev.sudah_memilih_device && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--tone-green-bg)] p-5 text-[var(--tone-green-fg)] shadow-[4px_4px_0_var(--sh)]">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-8 w-8 shrink-0" />
                      <div>
                        <div className="text-base font-black">
                          Kamu Sudah Menggunakan Hak Pilih
                        </div>
                        <div className="text-xs font-bold">
                          Perangkat ini sudah tercatat mengirim suara.
                          {ev.resi_device && (
                            <>
                              {" "}
                              Resi: <span className="font-mono">{ev.resi_device}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    {ev.boleh_lihat_hasil && (
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/pilih/${encodeURIComponent(kodeClean)}/hasil`}>
                          Lihat Hasil
                        </Link>
                      </Button>
                    )}
                  </div>
                )}

                {!isLiveNow && (
                  <div className="rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-6 text-center shadow-[4px_4px_0_var(--sh)]">
                    <Lock className="mx-auto mb-2 h-8 w-8 text-[var(--gray)]" />
                    <div className="text-base font-black">
                      {ev.jadwal_state === "belum_buka"
                        ? "Pemungutan Suara Belum Dibuka"
                        : "Pemungutan Suara Sudah Ditutup"}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                      {ev.jadwal_state === "belum_buka"
                        ? "Silakan kenali profil, visi, dan misi seluruh kandidat di bawah terlebih dahulu."
                        : ev.boleh_lihat_hasil
                          ? "Silakan buka halaman hasil untuk melihat perolehan suara."
                          : "Terima kasih atas partisipasinya. Nantikan pengumuman resmi dari panitia."}
                    </p>
                  </div>
                )}

                {/* Etalase Lembaran Surat Suara */}
                {posisiList.length > 0 && previewPos && (
                  <section className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
                          Etalase Kandidat
                        </div>
                        <h2 className="text-lg font-black uppercase tracking-tight text-[var(--ink)] sm:text-xl">
                          Profil &amp; Visi-Misi Kandidat
                        </h2>
                      </div>
                      {posisiList.length > 1 && (
                        <div className="flex flex-wrap gap-2">
                          {posisiList.map((p, idx) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setPreviewPosIdx(idx)}
                              className={cn(
                                "cursor-pointer rounded-[12px] border-[2.5px] border-[var(--bd)] px-3.5 py-2 text-xs font-black transition-all",
                                idx === previewPosIdx
                                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                                  : "bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                              )}
                            >
                              {p.nama}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] px-4 py-2.5 text-xs font-bold text-[var(--gray)]">
                      <span className="font-black text-[var(--ink)]">
                        {previewPos.nama}
                      </span>
                      <span>{aturanPilihLabel(previewPos)}</span>
                    </div>

                    <div className="space-y-6">
                      {previewPos.kandidat.map((k) => (
                        <EditorialKandidatCard key={k.id} k={k} mode="preview" />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* VOTE STEPPER — Lembaran Surat Suara */}
            {step === "vote" && activePos && (
              <section className="space-y-6">
                <div className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--inv-bg)] text-white shadow-[5px_5px_0_var(--red)]">
                  <div className="osis-login-stripes" aria-hidden="true" />
                  <div className="space-y-3 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.1em] text-[var(--yellow)]">
                        <img
                          src="/logo-osis.svg"
                          alt=""
                          aria-hidden="true"
                          className="h-5 w-5 object-contain"
                        />
                        <span>
                          Surat Suara {posIdx + 1} / {posisiList.length}
                        </span>
                      </div>
                      <Badge className="border border-[#161112] bg-[var(--yellow)] text-[var(--on-yellow)]">
                        Terpilih {activePickedIds.length} / {activePos.max_pilih}
                      </Badge>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full border-2 border-white/25 bg-white/10">
                      <div
                        className="h-full bg-[var(--yellow)] transition-all duration-300"
                        style={{
                          width: `${((posIdx + 1) / Math.max(1, posisiList.length)) * 100}%`,
                        }}
                      />
                    </div>
                    <div>
                      <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                        {activePos.nama}
                      </h1>
                      <p className="mt-0.5 text-xs font-semibold text-white/78 sm:text-sm">
                        {activePos.deskripsi || aturanPilihLabel(activePos)} ·{" "}
                        <b className="text-[var(--yellow)]">
                          {aturanPilihLabel(activePos)}
                        </b>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  {activePos.kandidat.map((k) => (
                    <EditorialKandidatCard
                      key={k.id}
                      k={k}
                      mode="vote"
                      selected={activePickedIds.includes(k.id!)}
                      onSelect={() => togglePick(activePos, k.id!)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* CONFIRM */}
            {step === "confirm" && (
              <section className="mx-auto max-w-3xl overflow-hidden rounded-[24px] border-[3px] border-[var(--bd)] osis-glass-card shadow-[6px_6px_0_var(--sh)]">
                <div className="osis-stripe" aria-hidden="true" />
                <div className="space-y-5 p-5 sm:p-7">
                  <div>
                    <div className="text-xs font-black uppercase tracking-[0.1em] text-[var(--red)]">
                      Langkah Terakhir
                    </div>
                    <h1 className="mt-0.5 text-2xl font-black tracking-tight">
                      Konfirmasi Akhir Pilihan
                    </h1>
                    <p className="mt-1 text-sm font-semibold text-[var(--gray)]">
                      Periksa kembali semua pilihanmu. Setelah dikirim, suara{" "}
                      <b className="text-[var(--red)]">tidak dapat diubah</b>.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {posisiList.map((pos, idx) => {
                      const pickedIds = pilihan[String(pos.id)] || [];
                      const picked = pos.kandidat.filter((k) =>
                        pickedIds.includes(k.id!),
                      );
                      return (
                        <div
                          key={pos.id}
                          className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                              {pos.nama}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPosIdx(idx);
                                setStep("vote");
                              }}
                              className="cursor-pointer text-xs font-black text-[var(--red)] underline"
                            >
                              Ubah
                            </button>
                          </div>
                          {picked.length === 0 ? (
                            <div className="mt-2 text-sm font-bold italic text-[var(--gray)]">
                              Abstain / Tidak memilih
                            </div>
                          ) : (
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {picked.map((k) => (
                                <div
                                  key={k.id}
                                  className="inline-flex items-center gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 py-1.5 text-sm font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                                >
                                  <span>{String(k.no_urut).padStart(2, "0")}</span>
                                  <span>·</span>
                                  <span>{k.nama}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submitting}
                      onClick={() => setStep("vote")}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Kembali</span>
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      disabled={submitting}
                      onClick={() => void handleSubmitVote()}
                      className="w-full sm:w-auto"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>Kirim Suara Sekarang</span>
                    </Button>
                  </div>
                </div>
              </section>
            )}

            {/* DONE — Kartu Bukti Coblosan / Resi Resmi */}
            {step === "done" && submitResult && (
              <section className="mx-auto max-w-xl overflow-hidden rounded-[24px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[7px_7px_0_var(--sh)]">
                <div className="osis-login-stripes" aria-hidden="true" />
                <div className="flex flex-col items-center gap-3 bg-[var(--inv-bg)] px-6 py-6 text-center text-white">
                  <OfficialLogoPair size="md" />
                  <div>
                    <div className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[var(--yellow)]">
                      Kartu Bukti Coblosan
                    </div>
                    <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                      Suara Berhasil Dicatat!
                    </h1>
                  </div>
                  <div className="pml-stamp mt-1 inline-flex items-center gap-1.5 rounded-[10px] border-[3px] border-[#16a34a] bg-white px-3.5 py-1 text-xs font-black uppercase tracking-[0.12em] text-[#16a34a]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Sah · Sudah Memilih ✓</span>
                  </div>
                </div>

                {/* Garis sobekan tiket horizontal */}
                <div className="pml-receipt-tear" aria-hidden="true" />

                <div className="space-y-4 px-6 py-6 text-center">
                  <p className="text-sm font-semibold text-[var(--gray)]">
                    {ev.pengaturan?.pesan_sukses ||
                      "Terima kasih telah menggunakan hak suaramu secara jujur dan bertanggung jawab."}
                  </p>

                  <div className="rounded-[16px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--paper-2)] p-5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                      Kode Resi Anonim
                    </div>
                    <div className="mt-1 font-mono text-2xl font-black tracking-[0.14em] text-[var(--ink)] sm:text-3xl">
                      {submitResult.resi_kode}
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-[var(--gray)]">
                      Simpan screenshot kartu ini sebagai bukti sudah memilih. Pilihan tetap rahasia.
                    </div>
                  </div>

                  <div className="text-xs font-bold text-[var(--gray)]">
                    {ev.judul}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    {submitResult.boleh_lihat_hasil && (
                      <Button asChild size="lg">
                        <Link to={`/pilih/${encodeURIComponent(kodeClean)}/hasil`}>
                          <BarChart3 className="h-4 w-4" />
                          <span>Lihat Hasil</span>
                        </Link>
                      </Button>
                    )}
                    {isBilikMode && (
                      <Button
                        type="button"
                        size="lg"
                        variant="yellow"
                        onClick={resetBilik}
                      >
                        <Lock className="h-4 w-4" />
                        <span>Kunci &amp; Reset Bilik</span>
                      </Button>
                    )}
                  </div>
                </div>
              </section>
            )}
          </main>
        )}

        <OfficialFooter />
      </div>

      {/* Sticky Bottom Bar — Landing */}
      {!isHasilRoute && step === "landing" && canVoteNow && ev && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-[var(--bd)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/logo-osis.svg"
                alt=""
                aria-hidden="true"
                className="hidden h-8 w-8 shrink-0 object-contain sm:block"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-black uppercase tracking-wider text-[var(--red)]">
                  Siap Memilih?
                </div>
                <div className="truncate text-sm font-black text-[var(--ink)]">
                  {posisiList.length} surat suara ·{" "}
                  {ev.mode_verifikasi === "terbuka"
                    ? "Isi nama & kelas"
                    : "Masukkan token"}
                </div>
              </div>
            </div>
            <Button
              type="button"
              size="lg"
              onClick={() => setAuthSheetOpen(true)}
              className="shrink-0"
            >
              <Vote className="h-4 w-4" />
              <span>Mulai Memilih →</span>
            </Button>
          </div>
        </div>
      )}

      {/* Sticky Bottom Bar — Bilik Suara */}
      {!isHasilRoute && step === "vote" && activePos && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-[var(--bd)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label={posIdx === 0 ? "Batal" : "Sebelumnya"}
                onClick={() => {
                  if (posIdx === 0) setStep("landing");
                  else setPosIdx((i) => i - 1);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  {posIdx + 1}/{posisiList.length} · {activePos.nama}
                </div>
                <div className="truncate text-sm font-black text-[var(--ink)]">
                  {activePickedNames.length > 0
                    ? activePos.max_pilih === 1
                      ? `Dipilih: ${activePickedNames[0]}`
                      : `${activePickedNames.length}/${activePos.max_pilih} kandidat dipilih`
                    : "Belum ada calon dipilih"}
                </div>
              </div>
            </div>
            <Button
              type="button"
              size="lg"
              disabled={!isPosisiValid(activePos)}
              onClick={handleNextStep}
              className="shrink-0"
            >
              <span>
                {posIdx < posisiList.length - 1
                  ? `Lanjut ke ${posisiList[posIdx + 1].nama.split(" ")[0]}`
                  : "Tinjau Pilihan"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* OsisSheet Verifikasi Masuk Bilik */}
      {ev && (
        <OsisSheet
          open={authSheetOpen}
          onOpenChange={setAuthSheetOpen}
          title={
            ev.mode_verifikasi === "terbuka"
              ? "Data Pemilih"
              : "Verifikasi Token Pemilih"
          }
          subtitle={ev.judul}
          icon={ShieldCheck}
          iconTone="yellow"
          size="compact"
          onSubmitShortcut={() => void handleEnterBooth()}
          footer={
            <Button
              type="button"
              size="lg"
              disabled={verifying}
              onClick={() => void handleEnterBooth()}
              className="w-full"
            >
              {verifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : ev.mode_verifikasi === "terbuka" ? (
                <Vote className="h-4 w-4" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Masuk Bilik Suara</span>
            </Button>
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleEnterBooth();
            }}
            className="space-y-4"
          >
            {ev.mode_verifikasi === "terbuka" ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="pub-nama">Nama Lengkap *</Label>
                  <Input
                    id="pub-nama"
                    placeholder="Masukkan nama kamu"
                    value={voterNama}
                    onChange={(e) => setVoterNama(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pub-kelas">
                    Kelas {ev.wajib_kelas ? "*" : "(Opsional)"}
                  </Label>
                  <Input
                    id="pub-kelas"
                    placeholder="cth: XI TKJ 1"
                    value={voterKelas}
                    onChange={(e) => setVoterKelas(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="pub-token">Kode Token Sekali Pakai</Label>
                <Input
                  id="pub-token"
                  className="font-mono text-xl font-black uppercase tracking-[0.2em]"
                  placeholder="DEMO01"
                  value={token}
                  onChange={(e) =>
                    setToken(e.target.value.toUpperCase().replace(/\s+/g, ""))
                  }
                  autoFocus
                />
              </div>
            )}
            <p className="text-xs font-semibold leading-relaxed text-[var(--gray)]">
              Pilihanmu disimpan secara <b>anonim</b> dan tidak terhubung dengan identitas atau token.
            </p>
          </form>
        </OsisSheet>
      )}
    </div>
  );
}
