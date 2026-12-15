import {
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  Hourglass,
  KeyRound,
  ListChecks,
  PauseCircle,
  PenSquare,
  Play,
  RotateCcw,
  Share2,
  ShieldAlert,
  Timer,
  Trash2,
  Trophy,
  UserPen,
  Users,
  XCircle,
} from "lucide-react";
import type { QuizSummary } from "@/api/quiz";
import {
  fmtAngka,
  fmtDurasiPanjang,
  fmtWaktu,
  getQuizScheduleState,
  hitungDurasiDetik,
  QUIZ_MODE_META,
  QUIZ_STATUS_LABEL,
} from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuizListCardProps {
  tes: QuizSummary;
  canManageItem: boolean;
  hasLocalDraft: boolean;
  onStart: (tes: QuizSummary) => void;
  onViewMyResult: (tes: QuizSummary, hasilId: number) => void;
  onOpenShare: (tes: QuizSummary) => void;
  onOpenRekap: (tes: QuizSummary) => void;
  onOpenEdit: (tes: QuizSummary) => void;
  onDuplicate: (tes: QuizSummary) => void;
  onDelete: (tes: QuizSummary) => void;
}

export function QuizListCard({
  tes,
  canManageItem,
  hasLocalDraft,
  onStart,
  onViewMyResult,
  onOpenShare,
  onOpenRekap,
  onOpenEdit,
  onDuplicate,
  onDelete,
}: QuizListCardProps) {
  const cfg = tes.pengaturan;
  const h = tes.saya_hasil;
  const sched = getQuizScheduleState(tes);
  const modeMeta = QUIZ_MODE_META[tes.mode] || QUIZ_MODE_META.ujian;
  const maksCoba = cfg.maks_percobaan;
  const canRetry =
    !h || maksCoba === 0 || h.percobaan_ke < maksCoba;
  const durSaya = h ? hitungDurasiDetik(h.mulai_at, h.selesai_at) : null;

  const statusBadge = (() => {
    if (sched === "waktu_habis") {
      return <Badge variant="secondary">Waktu Habis</Badge>;
    }
    if (sched === "belum_buka") {
      return <Badge variant="yellow">Terjadwal</Badge>;
    }
    if (tes.status === "aktif") {
      return <Badge variant="green">{QUIZ_STATUS_LABEL.aktif}</Badge>;
    }
    if (tes.status === "draft") {
      return <Badge variant="yellow">{QUIZ_STATUS_LABEL.draft}</Badge>;
    }
    return <Badge variant="secondary">{QUIZ_STATUS_LABEL.ditutup}</Badge>;
  })();

  const waktuText = (() => {
    const parts: string[] = [];
    if (cfg.durasi_menit > 0) parts.push(`${cfg.durasi_menit} menit`);
    if (cfg.buka_at && sched === "belum_buka") {
      parts.push(`Buka: ${fmtWaktu(cfg.buka_at)}`);
    }
    if (cfg.tutup_at) parts.push(`Batas: ${fmtWaktu(cfg.tutup_at)}`);
    return parts.length ? parts.join(" · ") : "Tanpa batas waktu";
  })();

  return (
    <article
      className={cn(
        "rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] transition-transform",
        sched === "aktif" && "hover:-translate-y-0.5",
      )}
    >
      {/* Top Row: Judul & Badges */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={modeMeta.badgeTone}>{modeMeta.label}</Badge>
            {statusBadge}
            {tes.global ? (
              <Badge variant="outline">
                <Globe className="h-3 w-3" /> Global
              </Badge>
            ) : (
              <Badge variant="secondary">Angkatan</Badge>
            )}
            {tes.allow_publik && tes.kode_publik && (
              <Badge variant="dark">
                <Share2 className="h-3 w-3" /> Publik · {tes.kode_publik}
              </Badge>
            )}
            {tes.kategori && <Badge variant="outline">{tes.kategori}</Badge>}
          </div>

          <h3 className="text-base sm:text-lg font-black leading-snug tracking-tight text-[var(--ink)] break-words">
            {tes.judul}
          </h3>
        </div>
      </div>

      {tes.deskripsi && (
        <p className="mt-1.5 line-clamp-2 text-xs sm:text-[13px] font-semibold leading-relaxed text-[var(--gray)]">
          {tes.deskripsi}
        </p>
      )}

      {/* Status Peserta & Alert Koreksi */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {hasLocalDraft && sched === "aktif" && (
          <Badge variant="yellow">
            <PauseCircle className="h-3 w-3" /> Sedang Dikerjakan (Draft)
          </Badge>
        )}

        {h && !hasLocalDraft && (
          <>
            {h.status === "menunggu_koreksi" ? (
              <Badge variant="yellow">
                <Hourglass className="h-3 w-3" /> Menunggu Koreksi Essay
              </Badge>
            ) : h.skor_total !== null ? (
              <Badge variant="green">
                <Trophy className="h-3 w-3" /> Nilai:{" "}
                {h.skor_maks > 0
                  ? `${fmtAngka(h.skor_total)} / ${fmtAngka(h.skor_maks)}`
                  : "Selesai"}
              </Badge>
            ) : (
              <Badge variant="green">
                <CheckCircle2 className="h-3 w-3" /> Sudah Dikumpulkan
              </Badge>
            )}

            {h.lulus === true && (
              <Badge variant="green">
                <CheckCircle2 className="h-3 w-3" /> Lulus KKM
              </Badge>
            )}
            {h.lulus === false && (
              <Badge variant="default">
                <XCircle className="h-3 w-3" /> Belum Lulus KKM
              </Badge>
            )}
          </>
        )}

        {cfg.kkm > 0 && (
          <Badge variant="outline">KKM {fmtAngka(cfg.kkm)}%</Badge>
        )}
        {cfg.anti_cheat && (
          <Badge variant="outline">
            <ShieldAlert className="h-3 w-3 text-[var(--red)]" /> Anti-Cheat
          </Badge>
        )}
        {tes.butuh_pin && tes.allow_publik && (
          <Badge variant="outline">
            <KeyRound className="h-3 w-3" /> PIN Publik
          </Badge>
        )}
        {canManageItem && Number(tes.menunggu_koreksi_count || 0) > 0 && (
          <Badge variant="default">
            {tes.menunggu_koreksi_count} Perlu Koreksi
          </Badge>
        )}
      </div>

      {/* Meta Specs */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t-2 border-dashed border-[var(--line)] pt-2.5 text-[11.5px] font-bold text-[var(--gray)]">
        <span className="inline-flex items-center gap-1">
          <ListChecks className="h-3.5 w-3.5 text-[var(--ink)]" />
          {tes.soal_count} soal
        </span>
        <span className="inline-flex items-center gap-1">
          <Award className="h-3.5 w-3.5 text-[var(--red)]" />
          {fmtAngka(tes.poin_maks)} poin maks
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {waktuText}
        </span>
        {durSaya !== null && (
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3.5 w-3.5" />
            Durasi saya: {fmtDurasiPanjang(durSaya)}
          </span>
        )}
        {canManageItem && (
          <span className="inline-flex items-center gap-1 text-[var(--ink)]">
            <Users className="h-3.5 w-3.5 text-[var(--green)]" />
            {Number(tes.peserta_count || 0)} peserta
            {Number(tes.peserta_publik_count || 0) > 0
              ? ` (${tes.peserta_publik_count} publik)`
              : ""}
          </span>
        )}
        {tes.pengunggah && (
          <span className="inline-flex items-center gap-1">
            <UserPen className="h-3.5 w-3.5" />
            {tes.pengunggah}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {sched === "aktif" ? (
            <>
              {hasLocalDraft ? (
                <>
                  {h && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onViewMyResult(tes, h.id)}
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>Hasil Saya</span>
                    </Button>
                  )}
                  <Button type="button" size="sm" onClick={() => onStart(tes)}>
                    <Play className="h-3.5 w-3.5" />
                    <span>Lanjutkan Quiz</span>
                  </Button>
                </>
              ) : !h ? (
                <Button type="button" size="sm" onClick={() => onStart(tes)}>
                  <Play className="h-3.5 w-3.5" />
                  <span>Mulai Quiz</span>
                </Button>
              ) : canRetry ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onViewMyResult(tes, h.id)}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Hasil Saya</span>
                  </Button>
                  <Button type="button" size="sm" onClick={() => onStart(tes)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      Ulangi
                      {maksCoba > 1 ? ` (${h.percobaan_ke}/${maksCoba})` : ""}
                    </span>
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onViewMyResult(tes, h.id)}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>Lihat Hasil</span>
                </Button>
              )}
            </>
          ) : h ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onViewMyResult(tes, h.id)}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Lihat Hasil</span>
            </Button>
          ) : (
            <span className="text-xs font-bold text-[var(--gray)]">
              {sched === "draft"
                ? "Masih draft (belum dibuka)"
                : sched === "belum_buka"
                  ? `Dibuka ${fmtWaktu(cfg.buka_at)}`
                  : sched === "waktu_habis"
                    ? "Batas waktu quiz sudah berakhir"
                    : "Quiz sudah ditutup"}
            </span>
          )}
        </div>

        {canManageItem && (
          <div className="flex flex-wrap items-center gap-1.5">
            {tes.allow_publik && tes.kode_publik && (
              <Button
                type="button"
                variant="yellow"
                size="sm"
                onClick={() => onOpenShare(tes)}
                title="Bagikan link & QR publik"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Bagikan</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenRekap(tes)}
              title="Rekap, analitik, & koreksi peserta"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Rekap</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenEdit(tes)}
              title="Edit soal & pengaturan"
            >
              <PenSquare className="h-3.5 w-3.5" />
              <span>Edit</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => onDuplicate(tes)}
              title="Duplikat quiz jadi draft baru"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => onDelete(tes)}
              title="Hapus quiz"
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
