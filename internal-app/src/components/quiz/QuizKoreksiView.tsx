import * as React from "react";
import {
  ArrowLeft,
  CheckCheck,
  Download,
  KeyRound,
  Lightbulb,
  Loader2,
  PenLine,
  Printer,
  ShieldAlert,
  Timer,
  Trash2,
} from "lucide-react";
import {
  getQuizMediaUrl,
  type QuizHasilDetailResponse,
} from "@/api/quiz";
import {
  ekstrakAspekSoal,
  exportQuizDetailCsv,
  fmtAngka,
  fmtDurasiPanjang,
  fmtWaktu,
  formatJawabanTeks,
  formatKunciTeks,
  hitungDurasiDetik,
  printQuizDetailPdf,
  tipeMeta,
} from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface QuizKoreksiViewProps {
  detail: QuizHasilDetailResponse;
  saving: boolean;
  onBack: () => void;
  onSave: (params: {
    koreksi: Record<string, { poin: number; catatan: string }>;
    catatan: string;
    selesai: boolean;
  }) => Promise<void>;
  onDelete: () => void;
}

export function QuizKoreksiView({
  detail,
  saving,
  onBack,
  onSave,
  onDelete,
}: QuizKoreksiViewProps) {
  const { tes, peserta, soal, hasil } = detail;

  const [koreksiMap, setKoreksiMap] = React.useState<
    Record<string, { poin: number; catatan: string }>
  >(() => {
    const init: Record<string, { poin: number; catatan: string }> = {};
    for (const s of soal) {
      if (s.id == null) continue;
      const p = hasil.penilaian?.[String(s.id)];
      if (s.tipe === "essay" || p?.manual) {
        init[String(s.id)] = {
          poin: Number(p?.poin ?? 0),
          catatan: String(p?.catatan || ""),
        };
      }
    }
    return init;
  });

  const [catatanGlobal, setCatatanGlobal] = React.useState(
    hasil.catatan_koreksi || "",
  );

  const durDetik = hitungDurasiDetik(hasil.mulai_at, hasil.selesai_at);

  // Hitung estimasi skor live saat korektor mengetik
  const liveScore = React.useMemo(() => {
    let total = 0;
    let maks = 0;
    for (const s of soal) {
      if (s.id == null || s.poin <= 0) continue;
      const sid = String(s.id);
      const km = koreksiMap[sid];
      const p = hasil.penilaian?.[sid];
      if (km) {
        total += Number(km.poin || 0);
        maks += s.poin;
      } else if (p && (p.benar !== null || s.tipe === "bobot" || p.manual)) {
        total += Number(p.poin || 0);
        maks += Number(p.maks ?? s.poin);
      }
    }
    return { total, maks };
  }, [soal, koreksiMap, hasil.penilaian]);

  const livePct =
    liveScore.maks > 0 ? Math.round((liveScore.total / liveScore.maks) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Topbar */}
      <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-[18px] border-[3px] border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[4px_4px_0_var(--sh)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Rekap</span>
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-sm sm:text-base font-black text-[var(--ink)]">
              Koreksi: {peserta.nama}
            </h2>
            <p className="text-[11px] font-bold text-[var(--gray)]">
              {peserta.kelas || peserta.jabatan || (peserta.sumber === "publik" ? "Peserta Publik" : "Pengurus OSIS")}{" "}
              · Durasi {fmtDurasiPanjang(durDetik)} · Percobaan #{hasil.percobaan_ke}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="yellow" className="font-mono text-xs px-3 py-1">
            Skor: {fmtAngka(liveScore.total)} / {fmtAngka(liveScore.maks)} ({livePct}%)
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportQuizDetailCsv(detail, true, true)}
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => printQuizDetailPdf(detail, true, true)}
          >
            <Printer className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onDelete}
            title="Hapus hasil peserta"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
          </Button>
        </div>
      </div>

      {/* Ringkasan & Catatan Korektor */}
      <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={hasil.status === "menunggu_koreksi" ? "yellow" : "green"}>
            {hasil.status === "menunggu_koreksi" ? "Menunggu Koreksi" : "Selesai"}
          </Badge>
          <Badge variant="outline">
            <Timer className="h-3 w-3" /> {fmtWaktu(hasil.selesai_at)}
          </Badge>
          {hasil.tab_switch_count > 0 && (
            <Badge variant="default">
              <ShieldAlert className="h-3 w-3" /> Pindah tab {hasil.tab_switch_count}x
            </Badge>
          )}
          {tes.pengaturan.kkm > 0 && (
            <Badge variant={livePct >= tes.pengaturan.kkm ? "green" : "default"}>
              KKM {tes.pengaturan.kkm}% →{" "}
              {livePct >= tes.pengaturan.kkm ? "Lulus" : "Belum Lulus"}
            </Badge>
          )}
        </div>

        <div className="space-y-1">
          <Label>Catatan Keseluruhan Korektor (opsional)</Label>
          <Textarea
            rows={2}
            maxLength={1000}
            value={catatanGlobal}
            onChange={(e) => setCatatanGlobal(e.target.value)}
            placeholder="Feedback umum untuk peserta ini..."
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() =>
              void onSave({
                koreksi: koreksiMap,
                catatan: catatanGlobal,
                selesai: false,
              })
            }
          >
            Simpan Draft Koreksi
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={() =>
              void onSave({
                koreksi: koreksiMap,
                catatan: catatanGlobal,
                selesai: true,
              })
            }
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCheck className="h-4 w-4" />
            )}
            <span>Simpan & Selesaikan Koreksi</span>
          </Button>
        </div>
      </div>

      {/* Daftar Jawaban & Input Nilai */}
      <div className="space-y-3">
        {soal.map((s, idx) => {
          const sid = s.id != null ? String(s.id) : "";
          const p = sid ? hasil.penilaian?.[sid] : undefined;
          const km = sid ? koreksiMap[sid] : undefined;
          const ansText = formatJawabanTeks(s, sid ? hasil.jawaban?.[sid] : undefined);
          const kunciText = formatKunciTeks(s);
          const aspek = ekstrakAspekSoal(s);
          const mediaUrl = s.media_path ? getQuizMediaUrl(s.media_path) : "";
          const poinShown = km ? km.poin : Number(p?.poin ?? 0);

          return (
            <div
              key={sid || idx}
              className={cn(
                "rounded-[18px] border-[2.5px] border-[var(--bd)] p-4 space-y-2.5",
                s.tipe === "essay"
                  ? "bg-[var(--tone-amber-bg)]/45"
                  : p?.benar === true
                    ? "bg-[var(--tone-green-bg)]/40"
                    : p?.benar === false
                      ? "bg-[var(--tone-red-bg)]/40"
                      : "bg-[var(--surface)]",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="dark">#{idx + 1}</Badge>
                  <Badge variant="outline">{tipeMeta(s.tipe).label}</Badge>
                  {aspek && <Badge variant="secondary">{aspek}</Badge>}
                </div>
                {s.poin > 0 && (
                  <Badge variant="yellow">
                    {fmtAngka(poinShown)} / {fmtAngka(s.poin)} poin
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
                  className="max-h-40 rounded-[10px] border border-[var(--bd)] object-contain"
                />
              )}

              <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3 text-xs font-bold text-[var(--ink)] whitespace-pre-wrap break-words">
                <span className="text-[10px] font-black uppercase text-[var(--gray)] block mb-0.5">
                  Jawaban Peserta
                </span>
                {ansText || (
                  <span className="italic text-[var(--gray)]">Tidak dijawab</span>
                )}
              </div>

              {kunciText && (
                <div className="flex items-start gap-1.5 text-xs font-extrabold text-[var(--tone-green-fg)]">
                  <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>Kunci: {kunciText}</span>
                </div>
              )}

              {s.pembahasan && (
                <div className="flex items-start gap-1.5 text-xs font-semibold text-[var(--gray)]">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
                  <span>Pembahasan: {s.pembahasan}</span>
                </div>
              )}

              {sid && s.poin > 0 && (
                km || s.tipe === "essay" ? (
                  <div className="grid grid-cols-1 gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3 sm:grid-cols-[140px_1fr]">
                    <div className="space-y-1">
                      <Label>Nilai (0–{fmtAngka(s.poin)})</Label>
                      <Input
                        type="number"
                        min={0}
                        max={s.poin}
                        step={0.5}
                        value={km?.poin ?? 0}
                        onChange={(e) =>
                          setKoreksiMap((prev) => ({
                            ...prev,
                            [sid]: {
                              poin: Math.max(
                                0,
                                Math.min(s.poin, Number(e.target.value) || 0),
                              ),
                              catatan: prev[sid]?.catatan || "",
                            },
                          }))
                        }
                        className="h-9 text-xs font-black"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Catatan Soal (opsional)</Label>
                      <Input
                        maxLength={500}
                        value={km?.catatan || ""}
                        onChange={(e) =>
                          setKoreksiMap((prev) => ({
                            ...prev,
                            [sid]: {
                              poin: prev[sid]?.poin ?? 0,
                              catatan: e.target.value,
                            },
                          }))
                        }
                        placeholder="Komentar untuk jawaban ini..."
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setKoreksiMap((prev) => ({
                          ...prev,
                          [sid]: {
                            poin: Number(p?.poin ?? 0),
                            catatan: String(p?.catatan || ""),
                          },
                        }))
                      }
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      <span>Koreksi / Ubah Nilai Manual</span>
                    </Button>
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
