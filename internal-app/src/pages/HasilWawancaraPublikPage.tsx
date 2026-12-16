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
  Calendar,
  Clock,
  Eye,
  EyeOff,
  FileBarChart,
  GraduationCap,
  Hourglass,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  MailOpen,
  MessageCircle,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Unlock,
  Users,
  UserX,
  X,
} from "lucide-react";
import {
  fetchWawancaraHasilPublik,
  type WawancaraHasilPublikItem,
} from "@/api/wawancara";
import {
  buildWaKakasuhHref,
  cariPengurusKakakAsuh,
  fmtTanggalPanjang,
  fmtWaktuSingkat,
  inisialNama,
  normTeks,
  parseKakasuhList,
  slugNama,
} from "@/components/wawancara/wawancara-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";
import { cn } from "@/lib/utils";
import "@/styles/login.css";

function jarakLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const biaya = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + biaya);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function mirip(a: string, b: string): number {
  const max = Math.max(a.length, b.length);
  if (!max) return 0;
  return 1 - jarakLevenshtein(a, b) / max;
}

function cariCalonPublik(
  list: WawancaraHasilPublikItem[],
  q: string,
): Array<{ calon: WawancaraHasilPublikItem; skor: number }> {
  const nq = normTeks(q);
  const slugQ = slugNama(q);
  if (!nq) return [];
  const out: Array<{ calon: WawancaraHasilPublikItem; skor: number }> = [];
  for (const c of list) {
    const nn = normTeks(c.nama);
    const slug = slugNama(c.nama);
    const tokens = nn.split(" ").filter(Boolean);
    let skor = 0;
    if (slug === slugQ || nn === nq) skor = 100;
    else if (tokens.includes(nq)) skor = 90;
    else if (tokens.some((t) => t.startsWith(nq))) skor = 80;
    else if (nn.includes(nq)) skor = 70;
    else if (nq.length >= 4) {
      for (const t of tokens) {
        if (t.length < 4) continue;
        const m = mirip(t, nq);
        if (m >= 0.72) skor = Math.max(skor, Math.round(m * 60));
      }
    }
    if (skor > 0) out.push({ calon: c, skor });
  }
  return out.sort((a, b) => b.skor - a.skor || a.calon.nama.localeCompare(b.calon.nama));
}

function urlCalonPublik(c: WawancaraHasilPublikItem): string {
  const slug = slugNama(c.nama) || `calon-${c.id}`;
  return `/hasil/${encodeURIComponent(slug)}`;
}

function urlBukaPublik(c: WawancaraHasilPublikItem): string {
  return `${urlCalonPublik(c)}/buka`;
}

/**
 * Halaman publik pengumuman hasil wawancara calon pengurus OSIS.
 * Dapat diakses TANPA login di `/hasil`, `/hasil/:slug`, dan `/hasil/:slug/buka`
 * (mendukung fallback query lama `?n=<slug>&opened=true`),
 * serasi dengan pola AbsenPublikPage (`/absen/:kode`) & QuizPublikPage (`/quiz/:kode`).
 */
export function HasilWawancaraPublikPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { slug: routeSlug = "" } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [searchQ, setSearchQ] = React.useState("");

  const isBukaRoute = location.pathname.replace(/\/+$/, "").endsWith("/buka");
  const legacyN = (searchParams.get("n") || "").trim();
  const legacyOpened = searchParams.get("opened") === "true";

  // Backward-compat: alihkan ?n=<slug>&opened=true ke clean URL /hasil/:slug(/buka)
  React.useEffect(() => {
    if (!legacyN && !legacyOpened) return;
    const targetSlug = legacyN || decodeURIComponent(routeSlug || "").trim();
    if (!targetSlug) {
      navigate("/hasil", { replace: true });
      return;
    }
    const cleanPath = `/hasil/${encodeURIComponent(targetSlug)}${
      legacyOpened || isBukaRoute ? "/buka" : ""
    }`;
    navigate(cleanPath, { replace: true });
  }, [legacyN, legacyOpened, routeSlug, isBukaRoute, navigate]);

  const nParam = (decodeURIComponent(routeSlug || "") || legacyN).trim();
  const opened = isBukaRoute || legacyOpened;

  React.useEffect(() => {
    const prev = document.title;
    document.title = "Hasil Wawancara Calon OSIS — OSIS TARPAN ONE";
    return () => {
      document.title = prev;
    };
  }, []);

  const query = useQuery({
    queryKey: ["wawancara-hasil-publik"],
    queryFn: () => fetchWawancaraHasilPublik(),
    staleTime: 60_000,
  });

  const data = query.data;
  const calonList = data?.calon || [];

  const filteredList = React.useMemo(() => {
    const nq = normTeks(searchQ);
    if (!nq) return calonList;
    return calonList.filter((c) => normTeks(`${c.nama} ${c.kelas}`).includes(nq));
  }, [calonList, searchQ]);

  const matchState = React.useMemo(() => {
    if (!nParam) return { kind: "list" as const };
    const cocok = cariCalonPublik(calonList, nParam);
    if (!cocok.length) return { kind: "not_found" as const };
    const skorTop = cocok[0].skor;
    const teratas = cocok.filter((x) => x.skor === skorTop);
    if (teratas.length > 1) return { kind: "pick" as const, choices: teratas.slice(0, 8) };
    return { kind: "single" as const, calon: teratas[0].calon };
  }, [calonList, nParam]);

  const isLetterOpen = opened && matchState.kind === "single";

  function renderSurat(c: WawancaraHasilPublikItem) {
    const raw =
      c.hasil === "lolos"
        ? data?.templates.lanjut || ""
        : c.hasil === "tidak_lolos"
          ? data?.templates.gagal || ""
          : "";
    if (!raw) {
      return (
        <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-6 text-center space-y-2">
          <Hourglass className="mx-auto h-7 w-7 text-[var(--gray)]" />
          <p className="text-xs font-bold text-[var(--gray)]">
            Hasil belum diputuskan. Pesan otomatis akan muncul begitu statusnya diisi.
          </p>
        </div>
      );
    }
    const tanggal = fmtTanggalPanjang(c.tanggal) || "-";
    const kaList = parseKakasuhList(c.hasil_kakasuh);

    return raw.split("\n").map((baris, idx) => {
      const replaced = baris.replace(/\{tanggal\}/gi, tanggal);
      if (!replaced.trim()) return null;
      const polos = replaced.replace(/\{kakasuh\}/gi, "").trim();
      if (polos === "LANJUT" || polos === "GAGAL") {
        return (
          <div key={idx} className="py-1">
            <span
              className={cn(
                "inline-block rounded-[14px] border-[3px] border-[var(--bd)] px-5 py-1.5 text-lg font-black tracking-[0.14em] shadow-[3.5px_3.5px_0_var(--sh)]",
                c.hasil === "lolos"
                  ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                  : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
              )}
            >
              {polos}
            </span>
          </div>
        );
      }
      const parts = replaced.split(/(\{kakasuh\})/gi);
      return (
        <p key={idx} className="text-sm font-semibold leading-relaxed text-[var(--ink)]">
          {parts.map((part, pIdx) => {
            if (part.toLowerCase() === "{kakasuh}") {
              if (kaList.length === 0) {
                return (
                  <span key={pIdx} className="italic font-bold text-[var(--gray)]">
                    belum ditentukan
                  </span>
                );
              }
              return (
                <strong key={pIdx} className="font-black text-[var(--ink)]">
                  {kaList.join(", ")}
                </strong>
              );
            }
            return <React.Fragment key={pIdx}>{part}</React.Fragment>;
          })}
        </p>
      );
    });
  }

  return (
    <div className="osis-login-bg flex min-h-dvh flex-col items-center px-3 py-5 sm:px-6 sm:py-8">
      <div className="osis-view-enter w-full max-w-[880px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[7px_7px_0_var(--sh)]">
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
                <span>Pengumuman Wawancara</span>
              </span>
              <h1 className="mt-0.5 truncate text-base font-black leading-tight tracking-tight text-white sm:text-lg">
                OSIS TARPAN ONE
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAuthenticated && (
              <Button asChild variant="yellow" size="sm" className="hidden sm:inline-flex">
                <Link to="/hasil-wawancara">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Kelola di OSIS</span>
                </Link>
              </Button>
            )}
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
          </div>
        </header>

        <main className="p-4 sm:p-6 space-y-4">
          {/* Intro Banner — disembunyikan saat surat dibuka agar fokus ke hasil */}
          {!isLetterOpen && (
            <div className="flex flex-wrap items-center gap-3.5 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-4 shadow-[3px_3px_0_var(--sh)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] -rotate-2">
                <FileBarChart className="h-6 w-6" strokeWidth={2.4} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink)]">
                  HASIL WAWANCARA CALON OSIS
                </h2>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Pengumuman resmi hasil seleksi wawancara calon pengurus OSIS SMK Taruna Harapan 1
                  Cipatat.
                </p>
              </div>
              {calonList.length > 0 && (
                <Badge variant="dark" className="shrink-0">
                  {calonList.length} Calon Diumumkan
                </Badge>
              )}
            </div>
          )}

          {/* LOADING / ERROR */}
          {query.isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
              <div className="text-sm font-black text-[var(--ink)]">
                Memuat hasil wawancara...
              </div>
            </div>
          ) : query.isError ? (
            <div className="flex flex-col items-center gap-3 rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] py-10 px-4 text-center">
              <AlertCircle className="h-9 w-9 text-[var(--red)]" />
              <h3 className="text-base font-black text-[var(--ink)]">
                Hasil Wawancara Belum Bisa Dimuat
              </h3>
              <p className="max-w-sm text-xs font-semibold text-[var(--gray)]">
                Periksa koneksi internet kamu lalu coba muat ulang halaman ini.
              </p>
              <Button type="button" size="sm" onClick={() => void query.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </Button>
            </div>
          ) : matchState.kind === "list" ? (
            /* DAFTAR SEMUA CALON YANG DIUMUMKAN (NETRAL, TANPA SPOILER) */
            <div className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gray)]" />
                <Input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Cari nama atau kelas kamu..."
                  autoComplete="off"
                  className="pl-10 pr-9"
                />
                {searchQ && (
                  <button
                    type="button"
                    onClick={() => setSearchQ("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {filteredList.length === 0 ? (
                <div className="rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] py-12 px-4 text-center space-y-2">
                  <Search className="mx-auto h-8 w-8 text-[var(--gray)]/60" />
                  <p className="text-xs font-bold text-[var(--gray)]">
                    {calonList.length > 0
                      ? `Tidak ada calon yang cocok dengan "${searchQ}".`
                      : "Belum ada hasil wawancara yang diumumkan."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredList.map((c) => {
                    const tgl = fmtTanggalPanjang(c.tanggal);
                    return (
                      <article
                        key={c.id}
                        className="flex flex-col justify-between gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] transition-transform hover:-translate-y-0.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-sm font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                            {inisialNama(c.nama)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-black leading-snug text-[var(--ink)] break-words">
                              {c.nama || "-"}
                            </h3>
                            <p className="mt-0.5 text-xs font-bold text-[var(--gray)] break-words">
                              {c.kelas || "-"}
                              {tgl ? ` · ${tgl}` : ""}
                            </p>
                          </div>
                        </div>
                        <Button asChild size="sm" className="w-full">
                          <Link to={urlCalonPublik(c)}>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Liat Hasil</span>
                          </Link>
                        </Button>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ) : matchState.kind === "not_found" ? (
            /* TIDAK DITEMUKAN */
            <div className="flex flex-col items-center gap-3 rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] py-10 px-4 text-center">
              <UserX className="h-9 w-9 text-[var(--gray)]" />
              <p className="text-sm font-bold text-[var(--gray)]">
                Hasil untuk <b className="text-[var(--ink)]">{nParam}</b> belum diumumkan atau nama
                tidak ditemukan.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link to="/hasil">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Liat semua hasil</span>
                </Link>
              </Button>
            </div>
          ) : matchState.kind === "pick" ? (
            /* BEBERAPA NAMA COCOK */
            <div className="space-y-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-4">
              <div>
                <h3 className="text-base font-black text-[var(--ink)]">
                  Pilih calon yang dimaksud
                </h3>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Ada beberapa nama yang cocok dengan <b className="text-[var(--ink)]">{nParam}</b>.
                  Pilih salah satu:
                </p>
              </div>
              <div className="space-y-2">
                {matchState.choices.map(({ calon: c }) => (
                  <Link
                    key={c.id}
                    to={urlCalonPublik(c)}
                    className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 transition-colors hover:border-[var(--bd)]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)]">
                      {inisialNama(c.nama)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-black text-[var(--ink)]">
                        {c.nama}
                      </span>
                      <span className="block truncate text-xs font-bold text-[var(--gray)]">
                        {c.kelas || "-"}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : !opened ? (
            /* STEP 1: KUNCI HASIL (NETRAL TANPA SPOILER) */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link to="/hasil">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Semua hasil</span>
                  </Link>
                </Button>
              </div>

              <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
                <div className="flex flex-wrap items-center gap-3.5 border-b-[3px] border-[var(--bd)] bg-[var(--paper-2)] p-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-xl font-black text-[var(--ink)] shadow-[3px_3px_0_var(--sh)]">
                    {inisialNama(matchState.calon.nama)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--ink)] break-words">
                      {matchState.calon.nama || "-"}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--gray)]">
                      <Badge variant="dark">{matchState.calon.kelas || "-"}</Badge>
                      {fmtTanggalPanjang(matchState.calon.tanggal) && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {fmtTanggalPanjang(matchState.calon.tanggal)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-[18px] border-[3px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[4px_4px_0_var(--sh)]">
                    <Lock className="h-7 w-7" strokeWidth={2.5} />
                  </div>
                  <h3 className="mt-1 text-lg font-black text-[var(--ink)]">Buka Hasil Kamu?</h3>
                  <p className="max-w-sm text-xs sm:text-sm font-semibold text-[var(--gray)]">
                    Klik tombol di bawah buat lihat hasil wawancara kamu. Good luck yaa!
                  </p>
                  <Button asChild className="mt-2">
                    <Link
                      to={urlBukaPublik(matchState.calon)}
                      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    >
                      <Unlock className="h-4 w-4" />
                      <span>Buka Hasil</span>
                    </Link>
                  </Button>
                </div>
              </section>
            </div>
          ) : (
            /* STEP 2: SURAT KEPUTUSAN TERBUKA */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link to="/hasil">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Semua hasil</span>
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to={urlCalonPublik(matchState.calon)}>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Sembunyikan hasil</span>
                  </Link>
                </Button>
              </div>

              <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
                <div
                  className={cn(
                    "h-2.5 w-full",
                    matchState.calon.hasil === "lolos"
                      ? "bg-[#16a34a]"
                      : matchState.calon.hasil === "tidak_lolos"
                        ? "bg-[var(--red)]"
                        : "bg-[var(--yellow)]",
                  )}
                />

                <div
                  className={cn(
                    "flex flex-wrap items-center gap-3.5 border-b-[3px] border-[var(--bd)] p-5",
                    matchState.calon.hasil === "lolos"
                      ? "bg-[var(--tone-green-bg)]"
                      : matchState.calon.hasil === "tidak_lolos"
                        ? "bg-[var(--tone-red-bg)]"
                        : "bg-[var(--paper-2)]",
                  )}
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-xl font-black text-[var(--ink)] shadow-[3px_3px_0_var(--sh)]">
                    {inisialNama(matchState.calon.nama)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--ink)] break-words">
                      {matchState.calon.nama || "-"}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--gray)]">
                      <Badge variant="dark">{matchState.calon.kelas || "-"}</Badge>
                      {fmtTanggalPanjang(matchState.calon.tanggal) && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {fmtTanggalPanjang(matchState.calon.tanggal)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Kop Surat */}
                <div className="flex items-center gap-2 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-5 py-2.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  <MailOpen className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                  <span>
                    Surat Keterangan Hasil Wawancara · OSIS SMK Taruna Harapan 1 Cipatat
                  </span>
                </div>

                {/* Isi Surat */}
                <div className="p-5 sm:p-6 space-y-3">{renderSurat(matchState.calon)}</div>

                {/* Panel Kakak Asuh (khusus LANJUT) */}
                {matchState.calon.hasil === "lolos" &&
                  parseKakasuhList(matchState.calon.hasil_kakasuh).length > 0 && (
                    <div className="border-t-2 border-[var(--line)] bg-[var(--paper)] p-5 space-y-3">
                      <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                        <Users className="h-4 w-4 text-[#16a34a]" />
                        <span>Kakak Asuh</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {parseKakasuhList(matchState.calon.hasil_kakasuh).map((namaKa) => {
                          const p = cariPengurusKakakAsuh(
                            namaKa,
                            data?.pengurusAktif || [],
                            data?.pengurusSemua || [],
                          );
                          const href = buildWaKakasuhHref(
                            matchState.calon.nama,
                            namaKa,
                            p?.wa || "",
                          );
                          return (
                            <a
                              key={namaKa}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3 shadow-[3px_3px_0_var(--sh)] transition-transform hover:-translate-y-0.5"
                            >
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] text-xs font-black text-[var(--tone-green-fg)]">
                                {inisialNama(namaKa)}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-black text-[var(--ink)]">
                                  {namaKa}
                                </div>
                                {p?.jabatan && (
                                  <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                                    {p.jabatan}
                                  </div>
                                )}
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[#25d366] px-3 py-1 text-[11px] font-black text-white">
                                <MessageCircle className="h-3 w-3" />
                                Chat
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Meta Footer */}
                {fmtWaktuSingkat(matchState.calon.hasil_updated_at) && (
                  <div className="flex flex-wrap items-center gap-2 border-t-2 border-[var(--line)] bg-[var(--paper-2)]/60 px-5 py-3 text-[11px] font-bold text-[var(--gray)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Diperbarui {fmtWaktuSingkat(matchState.calon.hasil_updated_at)}
                    </span>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-center gap-2 border-t-2 border-dashed border-[var(--line)] pt-4">
            <Button asChild variant="outline" size="sm">
              <a href={APP_CONFIG.PUBLIC_SITE_URL}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Web OSIS</span>
              </a>
            </Button>
            {isAuthenticated ? (
              <Button asChild variant="yellow" size="sm">
                <Link to="/hasil-wawancara">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Portal Wawancara Internal</span>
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
        </main>
      </div>
    </div>
  );
}
