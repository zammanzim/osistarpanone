import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  Globe,
  Hourglass,
  Layers,
  Loader2,
  PenLine,
  PenSquare,
  Printer,
  Save,
  Search,
  Share2,
  ShieldAlert,
  Timer,
  Trash2,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type {
  QuizHasilDetailResponse,
  QuizHasilListRow,
  QuizSoal,
  QuizSummary,
} from "@/api/quiz";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisPanel, OsisStatCard, useOsisTabGlider } from "@/components/osis/OsisKit";
import {
  computeQuizAnalytics,
  exportQuizDetailCsv,
  exportQuizRekapCsv,
  fmtAngka,
  fmtDurasiPanjang,
  fmtWaktu,
  formatJawabanTeks,
  hitungDurasiDetik,
  printQuizRekapPdf,
  QUIZ_STATUS_LABEL,
  tipeMeta,
} from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type RekapSubTab = "peserta" | "analitik" | "koreksi-soal" | "leaderboard";

interface QuizRekapViewProps {
  tes: QuizSummary;
  soal: QuizSoal[];
  list: QuizHasilListRow[];
  embedded?: boolean;
  onBack: () => void;
  onEditQuiz: () => void;
  onShareQuiz?: () => void;
  onOpenKoreksi: (hasilId: number) => void;
  onDeleteHasil: (row: QuizHasilListRow) => void;
  onQuickGradeRow: (params: {
    hasilId: number;
    soalId: number;
    poin: number;
    catatan: string;
    selesai: boolean;
  }) => Promise<void>;
}

export function QuizRekapView({
  tes,
  soal,
  list,
  embedded = false,
  onBack,
  onEditQuiz,
  onShareQuiz,
  onOpenKoreksi,
  onDeleteHasil,
  onQuickGradeRow,
}: QuizRekapViewProps) {
  const [subTab, setSubTab] = React.useState<RekapSubTab>("peserta");
  const { containerRef: subTabsRef, gliderRef: subTabGliderRef } =
    useOsisTabGlider(subTab);
  const [subTabSwitched, setSubTabSwitched] = React.useState(false);
  const subTabContentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!subTabSwitched) return;
    const el = subTabContentRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => el.classList.remove("is-enter"), 1000);
    return () => window.clearTimeout(timer);
  }, [subTab, subTabSwitched]);

  function selectSubTab(next: RekapSubTab) {
    if (next === subTab) return;
    setSubTabSwitched(true);
    setSubTab(next);
  }
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [sumberFilter, setSumberFilter] = React.useState("");
  const [kkmFilter, setKkmFilter] = React.useState("");

  // State Koreksi per Soal
  const defaultGradableSoal = React.useMemo(() => {
    const essay = soal.find((s) => s.tipe === "essay");
    return String(essay?.id ?? soal[0]?.id ?? "");
  }, [soal]);
  const [selectedSoalId, setSelectedSoalId] = React.useState<string>(defaultGradableSoal);
  const [inlineDrafts, setInlineDrafts] = React.useState<
    Record<string, { poin: number; catatan: string }>
  >({});
  const [savingRowKey, setSavingRowKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!selectedSoalId && defaultGradableSoal) {
      setSelectedSoalId(defaultGradableSoal);
    }
  }, [selectedSoalId, defaultGradableSoal]);

  const stats = React.useMemo(
    () => computeQuizAnalytics(tes, soal, list),
    [tes, soal, list],
  );

  // Deteksi device_id publik dipakai >1 nama peserta
  const dupDeviceSet = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of list) {
      if (r.sumber === "publik" && r.device_id) {
        counts.set(r.device_id, (counts.get(r.device_id) || 0) + 1);
      }
    }
    const dup = new Set<string>();
    counts.forEach((c, d) => {
      if (c > 1) dup.add(d);
    });
    return dup;
  }, [list]);

  const filteredList = React.useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return list.filter((r) => {
      if (
        qLow &&
        !`${r.nama} ${r.username} ${r.jabatan} ${r.kelas} ${r.peserta_info}`
          .toLowerCase()
          .includes(qLow)
      ) {
        return false;
      }
      if (statusFilter && r.status !== statusFilter) return false;
      if (sumberFilter && r.sumber !== sumberFilter) return false;
      if (kkmFilter === "lulus" && r.lulus !== true) return false;
      if (kkmFilter === "tidak" && r.lulus !== false) return false;
      return true;
    });
  }, [list, q, statusFilter, sumberFilter, kkmFilter]);

  const leaderboardRows = React.useMemo(() => {
    return list.slice().sort((a, b) => {
      if (b.skor_total !== a.skor_total) return b.skor_total - a.skor_total;
      const da = hitungDurasiDetik(a.mulai_at, a.selesai_at) ?? 9999999;
      const db = hitungDurasiDetik(b.mulai_at, b.selesai_at) ?? 9999999;
      return da - db;
    });
  }, [list]);

  const activeSoalObj = React.useMemo(
    () => soal.find((s) => String(s.id) === selectedSoalId) || null,
    [soal, selectedSoalId],
  );

  function exportSingleRowCsv(r: QuizHasilListRow) {
    const detail: QuizHasilDetailResponse = {
      tes,
      peserta: {
        id: r.user_id,
        sumber: r.sumber,
        nama: r.nama,
        username: r.username,
        jabatan: r.jabatan,
        kelas: r.kelas,
        info: r.peserta_info,
      },
      soal,
      hasil: {
        id: r.id,
        tes_id: r.tes_id,
        user_id: r.user_id,
        sumber: r.sumber,
        jawaban: r.jawaban,
        penilaian: r.penilaian,
        skor_otomatis: r.skor_otomatis,
        skor_manual: r.skor_manual,
        skor_total: r.skor_total,
        skor_maks: r.skor_maks,
        lulus: r.lulus,
        status: r.status,
        catatan_koreksi: r.catatan_koreksi,
        percobaan_ke: r.percobaan_ke,
        tab_switch_count: r.tab_switch_count,
        riwayat: r.riwayat,
        mulai_at: r.mulai_at,
        selesai_at: r.selesai_at,
      },
    };
    exportQuizDetailCsv(detail, true, true);
    toast.success(`CSV ${r.nama} diunduh.`);
  }

  return (
    <div className="space-y-4">
      {/* Topbar (disembunyikan saat embedded di dalam Tab Jawaban editor) */}
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[18px] border-[3px] border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[4px_4px_0_var(--sh)]">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button type="button" variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Daftar Quiz</span>
            </Button>
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-black text-[var(--ink)]">
                Rekap: {tes.judul}
              </h2>
              <p className="text-[11px] font-bold text-[var(--gray)]">
                {stats.total} peserta ({stats.internalCount} internal · {stats.publikCount} publik) ·{" "}
                Status: {QUIZ_STATUS_LABEL[tes.status]}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {tes.allow_publik && tes.kode_publik && onShareQuiz && (
              <Button type="button" variant="yellow" size="sm" onClick={onShareQuiz}>
                <Share2 className="h-3.5 w-3.5" />
                <span>Bagikan</span>
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={onEditQuiz}>
              <PenSquare className="h-3.5 w-3.5" />
              <span>Edit Soal</span>
            </Button>
            {list.length > 0 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => printQuizRekapPdf(tes, list, stats)}
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    exportQuizRekapCsv(tes, soal, list);
                    toast.success(`Export CSV berhasil (${list.length} peserta).`);
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <OsisStatCard
          label="Total Peserta"
          value={stats.total}
          sub={
            stats.publikCount > 0
              ? `${stats.internalCount} internal · ${stats.publikCount} publik`
              : undefined
          }
          icon={Users}
          tone="blue"
        />
        <OsisStatCard
          label="Rata-rata"
          value={`${fmtAngka(stats.rataSkor)}`}
          sub={`${stats.rataPct}% · Median ${stats.medianPct}%`}
          icon={BarChart3}
          tone="yellow"
          surface="amber"
        />
        <OsisStatCard
          label="Skor Tertinggi"
          value={fmtAngka(stats.tertinggiSkor)}
          sub={`Terendah: ${fmtAngka(stats.terendahSkor)}`}
          icon={Trophy}
          tone="green"
          surface="mint"
        />
        <OsisStatCard
          label={stats.passRate !== null ? `Lulus KKM (${tes.pengaturan.kkm}%)` : "Rata-rata Durasi"}
          value={
            stats.passRate !== null
              ? `${stats.passRate}%`
              : fmtDurasiPanjang(stats.rataDurasiDetik)
          }
          sub={
            stats.passRate !== null
              ? `${stats.lulusCount} lulus · ${stats.tidakLulusCount} belum`
              : undefined
          }
          icon={stats.passRate !== null ? CheckCircle2 : Timer}
          tone="purple"
        />
        <OsisStatCard
          label="Perlu Koreksi"
          value={stats.perluKoreksi}
          sub={
            stats.tabSwitchAlertCount > 0
              ? `${stats.tabSwitchAlertCount} alert pindah tab`
              : "Semua sudah dinilai"
          }
          icon={Hourglass}
          tone={stats.perluKoreksi > 0 ? "red" : "green"}
        />
      </div>

      {/* Sub-Tabs */}
      <div
        ref={subTabsRef}
        role="tablist"
        aria-label="Sub-tab jawaban quiz"
        className="relative flex flex-wrap gap-1.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1.5 shadow-[3px_3px_0_var(--sh)]"
      >
        <span
          ref={subTabGliderRef}
          className="osis-tab-glider is-flex"
          style={{ opacity: 0 }}
          aria-hidden="true"
        />
        {(
          [
            ["peserta", "Peserta", Users, list.length],
            ["analitik", "Analitik & Butir Soal", BarChart3, soal.length],
            [
              "koreksi-soal",
              "Koreksi per Soal",
              PenLine,
              stats.perluKoreksi || undefined,
            ],
            ["leaderboard", "Leaderboard", Trophy, undefined],
          ] as const
        ).map(([k, lbl, Icon, count]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={subTab === k}
            onClick={() => selectSubTab(k)}
            className={cn(
              "relative z-10 inline-flex flex-1 min-w-[130px] items-center justify-center gap-1.5 rounded-[11px] border-2 border-transparent px-3 py-2 text-xs font-black transition-colors cursor-pointer",
              subTab === k
                ? "text-[var(--on-yellow)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{lbl}</span>
            {count !== undefined && (
              <span
                className={cn(
                  "tabular rounded-full px-1.5 py-0.5 text-[10px]",
                  subTab === k
                    ? "bg-[var(--inv-bg)] text-[var(--inv-fg)]"
                    : "bg-[var(--paper-2)] text-[var(--ink)]",
                )}
              >
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div
        key={subTab}
        ref={subTabContentRef}
        className={cn(
          "osis-page-stagger min-w-0",
          subTabSwitched && "is-enter",
        )}
      >
        {/* ================= TAB 1: PESERTA ================= */}
        {subTab === "peserta" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3 sm:grid-cols-[1fr_160px_145px_145px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama, kelas, jabatan, atau info..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <OsisDropdown
              value={statusFilter}
              onChange={setStatusFilter}
              searchable={false}
              size="sm"
              options={[
                { value: "", label: "Semua status" },
                { value: "menunggu_koreksi", label: "Perlu koreksi" },
                { value: "selesai", label: "Selesai" },
              ]}
            />
            <OsisDropdown
              value={sumberFilter}
              onChange={setSumberFilter}
              searchable={false}
              size="sm"
              options={[
                { value: "", label: "Semua sumber" },
                { value: "internal", label: "Internal OSIS" },
                { value: "publik", label: "Link Publik" },
              ]}
            />
            <OsisDropdown
              value={kkmFilter}
              onChange={setKkmFilter}
              searchable={false}
              size="sm"
              options={[
                { value: "", label: "Semua KKM" },
                { value: "lulus", label: "Lulus KKM" },
                { value: "tidak", label: "Belum Lulus" },
              ]}
            />
          </div>

          {filteredList.length === 0 ? (
            <div className="rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)] p-8 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada peserta yang cocok dengan filter ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredList.map((r) => {
                const dur = hitungDurasiDetik(r.mulai_at, r.selesai_at);
                const pct =
                  r.skor_maks > 0
                    ? Math.round((r.skor_total / r.skor_maks) * 100)
                    : null;
                const isDupDev =
                  r.sumber === "publik" && r.device_id && dupDeviceSet.has(r.device_id);
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[3px_3px_0_var(--sh)]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-[var(--ink)]">
                          {r.nama}
                        </span>
                        {r.sumber === "publik" ? (
                          <Badge variant="dark">
                            <Globe className="h-2.5 w-2.5" /> Publik
                          </Badge>
                        ) : (
                          <Badge variant="secondary">OSIS</Badge>
                        )}
                        {r.status === "menunggu_koreksi" ? (
                          <Badge variant="yellow">Perlu Koreksi</Badge>
                        ) : (
                          <Badge variant="green">Selesai</Badge>
                        )}
                        {r.lulus === true && (
                          <Badge variant="green">
                            <CheckCircle2 className="h-2.5 w-2.5" /> Lulus
                          </Badge>
                        )}
                        {r.lulus === false && (
                          <Badge variant="default">
                            <XCircle className="h-2.5 w-2.5" /> Belum Lulus
                          </Badge>
                        )}
                        {r.tab_switch_count > 0 && (
                          <Badge variant="default">
                            <ShieldAlert className="h-2.5 w-2.5" /> Tab{" "}
                            {r.tab_switch_count}x
                          </Badge>
                        )}
                        {isDupDev && (
                          <Badge
                            variant="yellow"
                            title="Perangkat yang sama dipakai >1 nama peserta"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" /> Perangkat Sama
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11.5px] font-bold text-[var(--gray)]">
                        {[
                          r.kelas || r.jabatan || (r.username ? `@${r.username}` : ""),
                          r.peserta_info,
                          fmtWaktu(r.selesai_at),
                          `Durasi: ${fmtDurasiPanjang(dur)}`,
                          `Coba ${r.percobaan_ke}x`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 py-1 text-center text-[var(--on-yellow)]">
                        <div className="tabular text-sm font-black leading-tight">
                          {fmtAngka(r.skor_total)} / {fmtAngka(r.skor_maks)}
                        </div>
                        {pct !== null && (
                          <div className="text-[10px] font-black opacity-80">
                            {pct}%
                          </div>
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => exportSingleRowCsv(r)}
                        title="Export CSV peserta ini"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onOpenKoreksi(r.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detail / Koreksi</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => onDeleteHasil(r)}
                        title="Hapus hasil peserta (izinkan ulang dari awal)"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: ANALITIK & BUTIR SOAL ================= */}
      {subTab === "analitik" && (
        <div className="space-y-4">
          {/* Distribusi Nilai Histogram */}
          <OsisPanel
            title="Distribusi Nilai Peserta"
            subtitle="Sebaran persentase skor seluruh peserta"
            icon={BarChart3}
            iconTone="yellow"
          >
            {stats.total === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada data peserta untuk dianalisis.
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2.5 items-end pt-3">
                {stats.buckets.map((b) => {
                  const maxBucket = Math.max(
                    1,
                    ...stats.buckets.map((x) => x.count),
                  );
                  const hPct = Math.max(8, Math.round((b.count / maxBucket) * 100));
                  return (
                    <div
                      key={b.label}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <div className="tabular text-xs font-black text-[var(--ink)]">
                        {b.count}
                        <span className="text-[10px] font-bold text-[var(--gray)]">
                          {" "}
                          ({b.pct}%)
                        </span>
                      </div>
                      <div className="flex h-36 w-full items-end justify-center rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-1.5">
                        <div
                          className={cn(
                            "w-full rounded-[8px] border-2 border-[var(--bd)] transition-all",
                            b.min >= 80
                              ? "bg-[var(--green)]"
                              : b.min >= 60
                                ? "bg-[var(--yellow)]"
                                : "bg-[var(--red)]",
                          )}
                          style={{ height: b.count > 0 ? `${hPct}%` : "4px" }}
                        />
                      </div>
                      <div className="text-[11px] font-black text-[var(--gray)]">
                        {b.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </OsisPanel>

          {/* Rata-rata per Aspek */}
          {stats.aspekAvg.length >= 2 && (
            <OsisPanel
              title="Rata-rata Skor per Bagian / Aspek"
              icon={Layers}
              iconTone="purple"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {stats.aspekAvg.map((a) => (
                  <div
                    key={a.nama}
                    className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="truncate text-[var(--ink)]">{a.nama}</span>
                      <span className="tabular text-[var(--red)]">{a.rataPct}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                      <div
                        className="h-full bg-[var(--yellow)]"
                        style={{ width: `${Math.min(100, a.rataPct)}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-bold text-[var(--gray)]">
                      {a.jmlSoal} soal
                    </div>
                  </div>
                ))}
              </div>
            </OsisPanel>
          )}

          {/* Analisis Butir Soal */}
          <OsisPanel
            title="Analisis Butir Soal"
            subtitle="Tingkat kesulitan & distribusi jawaban tiap soal"
            icon={BarChart3}
            iconTone="red"
          >
            <div className="space-y-3">
              {stats.butirSoal.map((b) => (
                <div
                  key={b.soalId}
                  className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="dark">#{b.nomor}</Badge>
                      <Badge variant="outline">{tipeMeta(b.tipe).label}</Badge>
                      {b.bagian && <Badge variant="secondary">{b.bagian}</Badge>}
                      {b.tingkat !== "netral" && (
                        <Badge
                          variant={
                            b.tingkat === "mudah"
                              ? "green"
                              : b.tingkat === "sedang"
                                ? "yellow"
                                : "default"
                          }
                        >
                          {b.tingkat === "mudah"
                            ? "Mudah"
                            : b.tingkat === "sedang"
                              ? "Sedang"
                              : "Sulit"}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs font-black text-[var(--ink)] tabular">
                      {b.pctBenar !== null
                        ? `${b.pctBenar}% benar (${b.benarCount}/${b.benarCount + b.salahCount})`
                        : `Rata-rata ${fmtAngka(b.rataPoin)} / ${fmtAngka(b.maksPoin)} poin`}
                    </div>
                  </div>

                  <div className="text-xs sm:text-sm font-extrabold text-[var(--ink)] line-clamp-2">
                    {b.pertanyaan}
                  </div>

                  {b.opsiDistribusi.length > 0 && stats.total > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {b.opsiDistribusi.map((o) => (
                        <div key={o.id} className="space-y-0.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                            <span
                              className={cn(
                                "truncate",
                                o.isKunci
                                  ? "font-black text-[var(--tone-green-fg)]"
                                  : "text-[var(--gray)]",
                              )}
                            >
                              {o.isKunci ? "✓ " : ""}
                              {o.teks}
                            </span>
                            <span className="tabular shrink-0 text-[var(--ink)]">
                              {o.count} ({o.pct}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[var(--paper-2)] border border-[var(--line)]">
                            <div
                              className={cn(
                                "h-full",
                                o.isKunci ? "bg-[var(--green)]" : "bg-[var(--gray)]/50",
                              )}
                              style={{ width: `${o.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </OsisPanel>
        </div>
      )}

      {/* ================= TAB 3: KOREKSI PER SOAL ================= */}
      {subTab === "koreksi-soal" && (
        <OsisPanel
          title="Koreksi Cepat per Soal"
          subtitle="Nilai 1 soal (mis. Essay) untuk semua peserta secara berurutan"
          icon={PenLine}
          iconTone="red"
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="text-[11px] font-black uppercase text-[var(--gray)]">
                Pilih Soal yang Ingin Dikoreksi
              </div>
              <OsisDropdown
                value={selectedSoalId}
                onChange={setSelectedSoalId}
                options={soal.map((s, idx) => ({
                  value: String(s.id ?? idx),
                  label: `#${idx + 1} [${tipeMeta(s.tipe).shortLabel} · ${fmtAngka(s.poin)}p] ${s.pertanyaan.slice(0, 75)}`,
                }))}
              />
            </div>

            {activeSoalObj && (
              <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 text-sm font-extrabold text-[var(--ink)] whitespace-pre-wrap">
                {activeSoalObj.pertanyaan}
              </div>
            )}

            {activeSoalObj && list.length > 0 ? (
              <div className="space-y-3">
                {list.map((r) => {
                  const sid = String(activeSoalObj.id ?? "");
                  const key = `${r.id}:${sid}`;
                  const p = r.penilaian?.[sid];
                  const draft = inlineDrafts[key] || {
                    poin: Number(p?.poin ?? 0),
                    catatan: String(p?.catatan || ""),
                  };
                  const ans = formatJawabanTeks(activeSoalObj, r.jawaban?.[sid]);
                  const isSaving = savingRowKey === key;

                  return (
                    <div
                      key={key}
                      className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-[var(--ink)]">
                            {r.nama}
                          </span>
                          <Badge
                            variant={
                              r.status === "menunggu_koreksi" ? "yellow" : "green"
                            }
                          >
                            {r.status === "menunggu_koreksi"
                              ? "Menunggu Koreksi"
                              : "Selesai"}
                          </Badge>
                        </div>
                        <span className="text-xs font-bold text-[var(--gray)]">
                          Total saat ini: <b>{fmtAngka(r.skor_total)}</b> /{" "}
                          {fmtAngka(r.skor_maks)}
                        </span>
                      </div>

                      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3 text-xs font-semibold text-[var(--ink)] whitespace-pre-wrap break-words">
                        {ans || (
                          <span className="italic text-[var(--gray)]">
                            Tidak dijawab
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[130px_1fr_auto] sm:items-end">
                        <div className="space-y-1">
                          <span className="text-[10.5px] font-black uppercase text-[var(--gray)]">
                            Nilai (0–{fmtAngka(activeSoalObj.poin)})
                          </span>
                          <Input
                            type="number"
                            min={0}
                            max={activeSoalObj.poin}
                            step={0.5}
                            value={draft.poin}
                            onChange={(e) =>
                              setInlineDrafts((prev) => ({
                                ...prev,
                                [key]: {
                                  ...draft,
                                  poin: Math.max(
                                    0,
                                    Math.min(
                                      activeSoalObj.poin,
                                      Number(e.target.value) || 0,
                                    ),
                                  ),
                                },
                              }))
                            }
                            className="h-9 text-xs font-black"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10.5px] font-black uppercase text-[var(--gray)]">
                            Catatan (opsional)
                          </span>
                          <Input
                            maxLength={500}
                            value={draft.catatan}
                            onChange={(e) =>
                              setInlineDrafts((prev) => ({
                                ...prev,
                                [key]: { ...draft, catatan: e.target.value },
                              }))
                            }
                            placeholder="Feedback singkat..."
                            className="h-9 text-xs"
                          />
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSaving || activeSoalObj.id == null}
                          onClick={async () => {
                            if (activeSoalObj.id == null) return;
                            setSavingRowKey(key);
                            try {
                              await onQuickGradeRow({
                                hasilId: r.id,
                                soalId: activeSoalObj.id,
                                poin: draft.poin,
                                catatan: draft.catatan,
                                selesai: true,
                              });
                            } finally {
                              setSavingRowKey(null);
                            }
                          }}
                        >
                          {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          <span>Simpan</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada peserta untuk dikoreksi.
              </div>
            )}
          </div>
        </OsisPanel>
      )}

      {/* ================= TAB 4: LEADERBOARD ================= */}
      {subTab === "leaderboard" && (
        <OsisPanel
          title="Papan Peringkat Quiz"
          subtitle="Diurutkan berdasarkan skor tertinggi lalu waktu tercepat"
          icon={Trophy}
          iconTone="yellow"
        >
          {leaderboardRows.length === 0 ? (
            <div className="py-6 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada peserta yang mengumpulkan.
            </div>
          ) : (
            <div className="space-y-2.5">
              {leaderboardRows.map((r, i) => {
                const dur = hitungDurasiDetik(r.mulai_at, r.selesai_at);
                const pct =
                  r.skor_maks > 0
                    ? Math.round((r.skor_total / r.skor_maks) * 100)
                    : 0;
                return (
                  <div
                    key={r.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-[14px] border-2 px-3.5 py-2.5",
                      i === 0
                        ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper)]",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] text-xs font-black",
                          i === 0
                            ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                            : i === 1
                              ? "bg-[var(--surface)] text-[var(--ink)]"
                              : i === 2
                                ? "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]"
                                : "bg-[var(--paper-2)] text-[var(--gray)]",
                        )}
                      >
                        #{i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black">
                          {r.nama}
                        </div>
                        <div className="truncate text-[11px] font-bold opacity-80">
                          {r.kelas || r.jabatan || (r.sumber === "publik" ? "Publik" : "OSIS")}
                          {dur !== null ? ` · ${fmtDurasiPanjang(dur)}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="tabular text-sm font-black">
                        {fmtAngka(r.skor_total)} / {fmtAngka(r.skor_maks)}
                      </div>
                      <div className="text-[11px] font-bold opacity-80">{pct}%</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </OsisPanel>
      )}
      </div>
    </div>
  );
}
