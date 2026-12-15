import * as React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  History,
  KeyRound,
  Layers,
  Lightbulb,
  MessageSquare,
  Printer,
  RotateCcw,
  ShieldAlert,
  Timer,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  getQuizMediaUrl,
  type QuizHasilDetailResponse,
  type QuizLeaderboardRow,
} from "@/api/quiz";
import {
  ekstrakAspekSoal,
  exportQuizDetailCsv,
  fmtAngka,
  fmtDurasiPanjang,
  fmtWaktu,
  formatJawabanTeks,
  formatKunciTeks,
  hitungAspekScores,
  hitungDurasiDetik,
  printQuizDetailPdf,
  tipeMeta,
} from "@/components/quiz/quiz-helpers";
import { OsisPanel } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ReviewFilter = "all" | "salah" | "benar" | "essay";

interface QuizResultViewProps {
  detail: QuizHasilDetailResponse;
  canManage: boolean;
  canRetry: boolean;
  leaderboard?: QuizLeaderboardRow[];
  backLabel?: string;
  onBack: () => void;
  onRetry?: () => void;
}

export function QuizResultView({
  detail,
  canManage,
  canRetry,
  leaderboard = [],
  backLabel = "Daftar Quiz",
  onBack,
  onRetry,
}: QuizResultViewProps) {
  const { tes, peserta, soal, hasil } = detail;
  const cfg = tes.pengaturan;
  const [filter, setFilter] = React.useState<ReviewFilter>("all");

  const showNilai = canManage || cfg.tampil_nilai;
  const showKunci = canManage || cfg.tampil_kunci;
  const maks = Number(hasil.skor_maks || 0);
  const total = hasil.skor_total;
  const persen = maks > 0 && total !== null ? Math.round((total / maks) * 100) : null;
  const durDetik = hitungDurasiDetik(hasil.mulai_at, hasil.selesai_at);
  const aspekRows = React.useMemo(
    () => (showNilai ? hitungAspekScores(soal, hasil.penilaian || {}) : []),
    [soal, hasil.penilaian, showNilai],
  );

  const filteredSoal = React.useMemo(() => {
    return soal
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => {
        if (filter === "all") return true;
        if (filter === "essay") return s.tipe === "essay";
        const p = s.id != null ? hasil.penilaian?.[String(s.id)] : undefined;
        if (filter === "benar") return p?.benar === true;
        if (filter === "salah") return p?.benar === false;
        return true;
      });
  }, [soal, hasil.penilaian, filter]);

  return (
    <div className="space-y-4">
      {/* Topbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[18px] border-[3px] border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[4px_4px_0_var(--sh)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-sm sm:text-base font-black text-[var(--ink)]">
              Hasil: {tes.judul}
            </h2>
            <p className="text-[11px] font-bold text-[var(--gray)]">
              {fmtWaktu(hasil.selesai_at)} · Percobaan ke-{hasil.percobaan_ke}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(canManage || (showNilai && showKunci)) && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportQuizDetailCsv(detail, showNilai, showKunci)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => printQuizDetailPdf(detail, showNilai, showKunci)}
              >
                <Printer className="h-3.5 w-3.5" />
                <span>PDF</span>
              </Button>
            </>
          )}
          {canRetry && onRetry && (
            <Button type="button" size="sm" onClick={onRetry}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Kerjakan Ulang</span>
            </Button>
          )}
        </div>
      </div>

      {/* Hero Skor */}
      <section className="rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-5 shadow-[5px_5px_0_var(--sh)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={
                  hasil.status === "menunggu_koreksi" ? "yellow" : "green"
                }
              >
                {hasil.status === "menunggu_koreksi"
                  ? "Menunggu Koreksi Essay"
                  : "Selesai"}
              </Badge>
              <Badge variant="outline">
                {peserta.nama}
                {peserta.kelas || peserta.jabatan
                  ? ` · ${peserta.kelas || peserta.jabatan}`
                  : ""}
              </Badge>
              {showNilai && hasil.lulus === true && (
                <Badge variant="green">
                  <CheckCircle2 className="h-3 w-3" /> Lulus KKM ({cfg.kkm}%)
                </Badge>
              )}
              {showNilai && hasil.lulus === false && (
                <Badge variant="default">
                  <XCircle className="h-3 w-3" /> Belum Lulus KKM ({cfg.kkm}%)
                </Badge>
              )}
              {hasil.tab_switch_count > 0 && (
                <Badge variant="default">
                  <ShieldAlert className="h-3 w-3" /> Pindah tab {hasil.tab_switch_count}x
                </Badge>
              )}
            </div>

            <h3 className="text-xl font-black tracking-tight text-[var(--ink)]">
              {tes.judul}
            </h3>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[var(--gray)]">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Mulai: {fmtWaktu(hasil.mulai_at)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Timer className="h-3.5 w-3.5" />
                Durasi: {fmtDurasiPanjang(durDetik)}
              </span>
            </div>

            {hasil.catatan_koreksi && (
              <div className="mt-2 flex items-start gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3 text-xs font-bold text-[var(--ink)]">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--red)]" />
                <div>
                  <div className="text-[10px] font-black uppercase text-[var(--gray)]">
                    Catatan Korektor
                  </div>
                  <div className="whitespace-pre-wrap">{hasil.catatan_koreksi}</div>
                </div>
              </div>
            )}
          </div>

          {/* Score Box */}
          <div
            className={cn(
              "flex min-w-[165px] shrink-0 flex-col items-center justify-center rounded-[18px] border-[3px] border-[var(--bd)] px-5 py-4 text-center shadow-[4px_4px_0_var(--sh)]",
              !showNilai
                ? "bg-[var(--paper-2)] text-[var(--ink)]"
                : hasil.lulus === true
                  ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                  : hasil.lulus === false
                    ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                    : "bg-[var(--yellow)] text-[var(--on-yellow)]",
            )}
          >
            {!showNilai ? (
              <>
                <div className="text-lg font-black">Terkumpul</div>
                <div className="text-[11px] font-bold opacity-80">
                  Nilai disembunyikan
                </div>
              </>
            ) : maks === 0 ? (
              <>
                <div className="text-lg font-black">Selesai</div>
                <div className="text-[11px] font-bold opacity-80">Tanpa Skor</div>
              </>
            ) : (
              <>
                <div className="tabular text-2xl sm:text-3xl font-black leading-none">
                  {fmtAngka(total)}
                  <span className="text-sm font-extrabold opacity-75">
                    {" "}
                    / {fmtAngka(maks)}
                  </span>
                </div>
                <div className="mt-1 text-xs font-black">
                  {persen}% ·{" "}
                  {hasil.status === "menunggu_koreksi" ? "Sementara" : "Skor Akhir"}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Ringkasan Skor per Aspek / Bagian */}
      {aspekRows.length >= 2 && (
        <OsisPanel
          title="Ringkasan Skor per Bagian / Aspek"
          icon={Layers}
          iconTone="purple"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {aspekRows.map((a) => (
              <div
                key={a.nama}
                className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span className="truncate text-[var(--ink)]">{a.nama}</span>
                  <span className="tabular shrink-0 text-[var(--red)]">
                    {a.pct}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                  <div
                    className="h-full bg-[var(--yellow)]"
                    style={{ width: `${Math.min(100, a.pct)}%` }}
                  />
                </div>
                <div className="text-[11px] font-bold text-[var(--gray)]">
                  {fmtAngka(a.skor)} / {fmtAngka(a.maks)} poin · {a.jml} soal
                </div>
              </div>
            ))}
          </div>
        </OsisPanel>
      )}

      {/* Riwayat Percobaan */}
      {hasil.riwayat.length > 0 && showNilai && (
        <OsisPanel
          title={`Riwayat Percobaan (${hasil.riwayat.length + 1}x)`}
          icon={History}
          iconTone="blue"
        >
          <div className="flex flex-wrap gap-2">
            {hasil.riwayat.map((rw, i) => {
              const rp =
                rw.skor_maks > 0
                  ? Math.round((rw.skor_total / rw.skor_maks) * 100)
                  : null;
              return (
                <div
                  key={i}
                  className="rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-bold"
                >
                  <div className="font-black text-[var(--ink)]">
                    Percobaan #{rw.percobaan_ke}
                  </div>
                  <div className="text-[var(--gray)]">
                    {fmtAngka(rw.skor_total)}/{fmtAngka(rw.skor_maks)}
                    {rp !== null ? ` (${rp}%)` : ""} ·{" "}
                    {fmtDurasiPanjang(rw.durasi_detik)}
                  </div>
                </div>
              );
            })}
          </div>
        </OsisPanel>
      )}

      {/* Leaderboard (jika aktif) */}
      {leaderboard.length > 0 && (
        <OsisPanel
          title="Papan Peringkat (Leaderboard)"
          subtitle="Urutan berdasarkan skor tertinggi & durasi tercepat"
          icon={Trophy}
          iconTone="yellow"
        >
          <div className="space-y-2">
            {leaderboard.slice(0, 15).map((row, i) => {
              const rp =
                row.skor_maks > 0
                  ? Math.round((row.skor_total / row.skor_maks) * 100)
                  : 0;
              return (
                <div
                  key={row.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-[14px] border-2 px-3 py-2",
                    row.is_me
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--paper)]",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] text-xs font-black",
                        i === 0
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : i === 1
                            ? "bg-[var(--paper-2)] text-[var(--ink)]"
                            : i === 2
                              ? "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]"
                              : "bg-[var(--surface)] text-[var(--gray)]",
                      )}
                    >
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs sm:text-sm font-black">
                        {row.nama}
                        {row.is_me && " (Kamu)"}
                      </div>
                      <div className="truncate text-[11px] font-bold opacity-75">
                        {row.sub_label}
                        {row.durasi_detik !== null
                          ? ` · ${fmtDurasiPanjang(row.durasi_detik)}`
                          : ""}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabular text-sm font-black">
                      {fmtAngka(row.skor_total)}/{fmtAngka(row.skor_maks)}
                    </div>
                    <div className="text-[10.5px] font-bold opacity-75">{rp}%</div>
                  </div>
                </div>
              );
            })}
          </div>
        </OsisPanel>
      )}

      {/* Review Rincian Jawaban */}
      {showKunci ? (
        <OsisPanel
          title="Rincian Jawaban & Pembahasan"
          icon={FileText}
          iconTone="red"
          action={
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["all", "Semua"],
                  ["salah", "Salah"],
                  ["benar", "Benar"],
                  ["essay", "Essay"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    "rounded-full border-2 px-2.5 py-0.5 text-[11px] font-black transition-colors cursor-pointer",
                    filter === k
                      ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)]"
                      : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-3">
            {filteredSoal.length === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-[var(--gray)]">
                Tidak ada soal untuk filter ini.
              </div>
            ) : (
              filteredSoal.map(({ s, idx }) => {
                const sid = s.id != null ? String(s.id) : "";
                const val = sid ? hasil.jawaban?.[sid] : undefined;
                const ansText = formatJawabanTeks(s, val);
                const p = sid ? hasil.penilaian?.[sid] : undefined;
                const kunciText = formatKunciTeks(s);
                const aspek = ekstrakAspekSoal(s);
                const mediaUrl = s.media_path ? getQuizMediaUrl(s.media_path) : "";

                return (
                  <div
                    key={sid || idx}
                    className={cn(
                      "rounded-[16px] border-2 border-[var(--bd)] p-3.5 sm:p-4 space-y-2",
                      p?.benar === true
                        ? "bg-[var(--tone-green-bg)]/45"
                        : p?.benar === false
                          ? "bg-[var(--tone-red-bg)]/45"
                          : "bg-[var(--paper)]",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="dark">#{idx + 1}</Badge>
                        <Badge variant="outline">{tipeMeta(s.tipe).label}</Badge>
                        {aspek && <Badge variant="secondary">{aspek}</Badge>}
                      </div>
                      {showNilai && s.poin > 0 && (
                        <Badge
                          variant={
                            p?.benar === true
                              ? "green"
                              : p?.benar === false
                                ? "default"
                                : "yellow"
                          }
                        >
                          {fmtAngka(p?.poin ?? 0)} / {fmtAngka(p?.maks ?? s.poin)} poin
                        </Badge>
                      )}
                    </div>

                    <div className="whitespace-pre-wrap break-words text-sm font-extrabold text-[var(--ink)]">
                      {s.pertanyaan}
                    </div>

                    {mediaUrl && s.media_type === "image" && (
                      <img
                        src={mediaUrl}
                        alt=""
                        className="max-h-44 rounded-[10px] border border-[var(--bd)] object-contain"
                      />
                    )}
                    {mediaUrl && s.media_type === "audio" && (
                      <audio controls src={mediaUrl} className="w-full h-9" />
                    )}

                    <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--ink)] whitespace-pre-wrap break-words">
                      <span className="text-[10px] font-black uppercase text-[var(--gray)] block mb-0.5">
                        Jawaban Kamu
                      </span>
                      {ansText || (
                        <span className="italic text-[var(--gray)]">
                          Tidak dijawab
                        </span>
                      )}
                    </div>

                    {kunciText && (
                      <div className="flex items-start gap-1.5 text-xs font-extrabold text-[var(--tone-green-fg)]">
                        <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Kunci: {kunciText}</span>
                      </div>
                    )}

                    {s.pembahasan && (
                      <div className="flex items-start gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 text-xs font-semibold text-[var(--ink)]">
                        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
                        <span className="whitespace-pre-wrap">{s.pembahasan}</span>
                      </div>
                    )}

                    {p?.catatan && (
                      <div className="flex items-start gap-1.5 rounded-[10px] border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]">
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Catatan korektor: {p.catatan}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </OsisPanel>
      ) : (
        <div className="rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)] p-6 text-center text-xs font-bold text-[var(--gray)]">
          Kunci jawaban dan rincian pembahasan tidak ditampilkan untuk quiz ini.
        </div>
      )}
    </div>
  );
}
