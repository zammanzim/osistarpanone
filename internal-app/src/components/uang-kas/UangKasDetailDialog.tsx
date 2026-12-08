import * as React from "react";
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  Coins,
  Eye,
  EyeOff,
  FastForward,
  Loader2,
  NotebookPen,
  Palmtree,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  fmtPendek,
  fmtRentang,
  fmtSlash,
  hariIniYmd,
  hitungProgres,
  normNama,
  seninDari,
  type UangKasConfig,
  type UangKasMemberSummary,
  type UangKasSetoranRow,
} from "@/api/uang-kas";
import { cn, formatRupiah } from "@/lib/utils";
import { OsisKvTile } from "@/components/osis/OsisKit";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildSkipMulaiOptions,
  groupWeeksByMonth,
  progressBarColorClass,
} from "./uang-kas-helpers";

export interface UangKasDetailDialogProps {
  detailNama: string | null;
  detailMember: UangKasMemberSummary | null;
  cfg: UangKasConfig;
  setoran: UangKasSetoranRow[];
  canManage: boolean;
  skipMode: boolean;
  draftSkipMulai: string;
  setDraftSkipMulai: React.Dispatch<React.SetStateAction<string>>;
  draftSkipMinggu: string[];
  setDraftSkipMinggu: React.Dispatch<React.SetStateAction<string[]>>;
  isSavingSkip: boolean;
  quickSetorSenin: string | null;
  savingNoteId: number | null;
  onClose: () => void;
  onEnterSkipMode: () => void;
  onCancelSkipMode: () => void;
  onToggleDraftSkipWeek: (senin: string) => void;
  onSaveSkip: () => void;
  onOpenSetor: (prefillNama?: string, prefillNominal?: number) => void;
  onQuickSetor: (nama: string, nominal: number, senin: string) => void;
  onSaveNoteInline: (row: UangKasSetoranRow, catatan: string) => Promise<void>;
  onRequestDeleteSetoran: (row: UangKasSetoranRow) => void;
}

export function UangKasDetailDialog({
  detailNama,
  detailMember,
  cfg,
  setoran,
  canManage,
  skipMode,
  draftSkipMulai,
  setDraftSkipMulai,
  draftSkipMinggu,
  setDraftSkipMinggu,
  isSavingSkip,
  quickSetorSenin,
  savingNoteId,
  onClose,
  onEnterSkipMode,
  onCancelSkipMode,
  onToggleDraftSkipWeek,
  onSaveSkip,
  onOpenSetor,
  onQuickSetor,
  onSaveNoteInline,
  onRequestDeleteSetoran,
}: UangKasDetailDialogProps) {
  const [showAllMonths, setShowAllMonths] = React.useState(false);
  const [editingNoteId, setEditingNoteId] = React.useState<number | null>(null);
  const [noteDraft, setNoteDraft] = React.useState("");
  const noteInputRef = React.useRef<HTMLInputElement>(null);

  // Simpan nama terakhir agar isi sheet tidak hilang selama animasi slide-down keluar
  const lastNamaRef = React.useRef<string | null>(null);
  if (detailNama) lastNamaRef.current = detailNama;
  const activeNama = detailNama || lastNamaRef.current;

  // Reset state lokal saat pindah anggota atau tutup sheet
  React.useEffect(() => {
    setShowAllMonths(false);
    setEditingNoteId(null);
    setNoteDraft("");
  }, [detailNama]);

  React.useEffect(() => {
    if (editingNoteId !== null) {
      window.requestAnimationFrame(() => {
        noteInputRef.current?.focus();
        noteInputRef.current?.select();
      });
    }
  }, [editingNoteId]);

  const detailCfgEffective = React.useMemo<UangKasConfig>(() => {
    if (!activeNama || !skipMode) return cfg;
    const k = normNama(activeNama);
    const nextSkip = { ...(cfg.skip_anggota || {}) };
    const m = draftSkipMulai ? seninDari(draftSkipMulai) : "";
    const arr = [
      ...new Set(draftSkipMinggu.map((x) => seninDari(x)).filter(Boolean)),
    ].sort();
    if (m || arr.length) nextSkip[k] = { mulai: m, minggu: arr };
    else delete nextSkip[k];
    return { ...cfg, skip_anggota: nextSkip };
  }, [cfg, activeNama, skipMode, draftSkipMulai, draftSkipMinggu]);

  const detailProg = React.useMemo(() => {
    if (!activeNama) return null;
    if (!skipMode && detailMember && normNama(detailMember.nama) === normNama(activeNama)) {
      return detailMember.prog;
    }
    return hitungProgres(activeNama, detailCfgEffective, setoran);
  }, [activeNama, skipMode, detailMember, detailCfgEffective, setoran]);

  const detailWeeksByMonth = React.useMemo(
    () => groupWeeksByMonth(detailProg),
    [detailProg],
  );

  const unpaidMonths = React.useMemo(
    () => detailWeeksByMonth.filter((m) => m.hasUnpaid),
    [detailWeeksByMonth],
  );

  const hiddenLunasCount = detailWeeksByMonth.length - unpaidMonths.length;
  const visibleMonths =
    skipMode || showAllMonths ? detailWeeksByMonth : unpaidMonths;

  const skipMulaiOptions = React.useMemo(
    () => buildSkipMulaiOptions(cfg, draftSkipMulai),
    [cfg, draftSkipMulai],
  );

  function startInlineNote(row: UangKasSetoranRow) {
    if (!canManage) return;
    setEditingNoteId(row.id);
    setNoteDraft(row.catatan || "");
  }

  function cancelInlineNote() {
    setEditingNoteId(null);
    setNoteDraft("");
  }

  async function commitInlineNote(row: UangKasSetoranRow) {
    const clean = noteDraft.trim();
    const prev = String(row.catatan || "").trim();
    if (clean === prev) {
      cancelInlineNote();
      return;
    }
    try {
      await onSaveNoteInline(row, clean);
      setEditingNoteId(null);
      setNoteDraft("");
    } catch {
      // Error toast ditangani oleh mutation di parent
    }
  }

  const displayName =
    (detailNama && detailMember?.nama) || activeNama || "Detail Uang Kas";

  const statusSummaryText = detailProg
    ? detailProg.statusRingkas === "dimuka"
      ? `+${detailProg.dimukaCount} mgg di muka`
      : detailProg.statusRingkas === "cicil"
        ? `Cicil · kurang ${formatRupiah(detailProg.tunggakanRp)}`
        : detailProg.statusRingkas === "nunggak"
          ? `Nunggak ${detailProg.tunggakanMinggu} mgg`
          : "Lunas ✓"
    : "";

  return (
    <OsisSheet
      open={Boolean(detailNama)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={displayName}
      subtitle={
        detailProg
          ? `${detailProg.lunasKini}/${detailProg.aktifKini} minggu terbayar · ${statusSummaryText}`
          : undefined
      }
      icon={Coins}
      iconTone="yellow"
      badge={null}
      size="wide"
      footer={
        <>
          {canManage && detailNama && (
            <>
              <Button
                type="button"
                variant={skipMode ? "dark" : "outline"}
                onClick={onEnterSkipMode}
              >
                {skipMode ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Tutup Skip</span>
                  </>
                ) : (
                  <>
                    <FastForward className="h-3.5 w-3.5" />
                    <span>
                      Skip Kas
                      {detailProg && detailProg.skipKini > 0
                        ? ` (${detailProg.skipKini})`
                        : ""}
                    </span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="yellow"
                onClick={() => onOpenSetor(detailNama)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Catat Manual</span>
              </Button>
            </>
          )}
          <Button type="button" onClick={onClose}>
            Selesai
          </Button>
        </>
      }
    >
      {activeNama && detailProg && (
        <div className="space-y-4">
          {/* Bar Progres 0–100% (Merah -> Orange -> Kuning -> Hijau -> Biru) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="text-[var(--gray)]">
                Progres Pembayaran
                {detailProg.skipKini > 0
                  ? ` · ${detailProg.skipKini} mgg di-skip`
                  : ""}
              </span>
              <span className="tabular font-black text-[var(--ink)]">
                {detailProg.persen}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  progressBarColorClass(detailProg.persen),
                )}
                style={{ width: `${detailProg.persen}%` }}
              />
            </div>
          </div>

          {/* Mode Skip Anggota Panel */}
          {canManage && skipMode && (
            <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)]/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider">
                  Mode Skip Kas Anggota
                </div>
                <span className="text-[10.5px] font-black uppercase tracking-wider text-[var(--red)]">
                  Live Preview
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                <div className="space-y-1 sm:col-span-7">
                  <Label className="text-xs">Mulai Wajib Kas</Label>
                  <Select
                    value={draftSkipMulai || "__awal__"}
                    onValueChange={(v) => {
                      const next = v === "__awal__" ? "" : v;
                      setDraftSkipMulai(next);
                      if (next) {
                        setDraftSkipMinggu((prev) =>
                          prev.filter((s) => s >= next),
                        );
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__awal__">
                        Sejak awal kas ({fmtPendek(cfg.tanggal_mulai)}) — Tanpa
                        skip awal
                      </SelectItem>
                      {skipMulaiOptions.opsi.map((op) => {
                        const tag =
                          op.senin === skipMulaiOptions.mIni
                            ? " · Minggu Ini"
                            : op.senin > skipMulaiOptions.mIni
                              ? " · Minggu Depan"
                              : "";
                        return (
                          <SelectItem key={op.senin} value={op.senin}>
                            Minggu {op.nomor} ({fmtRentang(op.senin)}){tag}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-wrap gap-1.5 sm:col-span-5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const mIni = seninDari(hariIniYmd());
                      setDraftSkipMulai(mIni);
                      setDraftSkipMinggu((prev) =>
                        prev.filter((s) => s >= mIni),
                      );
                    }}
                  >
                    Mulai Minggu Ini
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDraftSkipMulai("");
                      setDraftSkipMinggu([]);
                    }}
                  >
                    Reset
                  </Button>
                </div>
              </div>

              <p className="text-xs font-bold text-[var(--ink)]">
                {(() => {
                  const jmlSkip = detailProg.weeks.filter(
                    (w) => w.status === "skip",
                  ).length;
                  return jmlSkip > 0
                    ? `Preview: ${jmlSkip} minggu di-skip · Sisa wajib ${detailProg.aktifKini} minggu. Ketuk kartu minggu di bawah untuk toggle skip manual.`
                    : "Belum ada minggu di-skip — pilih minggu mulai atau ketuk kartu minggu di bawah.";
                })()}
              </p>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onCancelSkipMode}
                  disabled={isSavingSkip}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSavingSkip}
                  onClick={onSaveSkip}
                >
                  {isSavingSkip && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Simpan Skip
                </Button>
              </div>
            </div>
          )}

          {/* 4 Summary Tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <OsisKvTile
              icon={Coins}
              tone="green"
              label="Total Disetor"
              value={
                <span className="tabular text-sm font-black text-[var(--green)]">
                  {formatRupiah(detailProg.totalSetor)}
                </span>
              }
            />
            <OsisKvTile
              icon={CheckCheck}
              tone="blue"
              label="Minggu Lunas"
              value={
                <span className="tabular text-sm font-black">
                  {detailProg.lunasKini} / {detailProg.aktifKini} mgg
                </span>
              }
            />
            <OsisKvTile
              icon={AlertTriangle}
              tone={detailProg.tunggakanRp > 0 ? "red" : "green"}
              label="Tunggakan"
              value={
                <span
                  className={cn(
                    "tabular text-sm font-black",
                    detailProg.tunggakanRp > 0
                      ? "text-[var(--red)]"
                      : "text-[var(--green)]",
                  )}
                >
                  {detailProg.tunggakanRp > 0
                    ? formatRupiah(detailProg.tunggakanRp)
                    : "Lunas ✓"}
                </span>
              }
            />
            <OsisKvTile
              icon={Sparkles}
              tone="purple"
              label="Di Muka / Saldo"
              value={
                <span className="tabular text-sm font-black text-[var(--tone-blue-fg)]">
                  {detailProg.saldoLebih > 0
                    ? formatRupiah(detailProg.saldoLebih)
                    : "-"}
                </span>
              }
            />
          </div>

          {/* Kalender Ceklis Mingguan (terbaru di atas, default hanya bulan belum lunas) */}
          <div className="space-y-3">
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                Kalender Ceklis Mingguan
              </div>
              {canManage && !skipMode && (
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  Ketuk minggu belum lunas untuk setor otomatis langsung
                </div>
              )}
            </div>

            {detailWeeksByMonth.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)] py-6 text-center">
                Belum ada minggu aktif.
              </p>
            ) : visibleMonths.length === 0 ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--green)]/60 bg-[var(--tone-green-bg)]/40 p-5 text-center space-y-2.5">
                <div className="text-xs font-black text-[var(--tone-green-fg)]">
                  Semua bulan sudah lunas ✓
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllMonths(true)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>
                    Lihat semua bulan ({detailWeeksByMonth.length} bln)
                  </span>
                </Button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {visibleMonths.map((month) => (
                  <div key={month.bulan} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--line)] pb-1">
                      <span className="text-xs font-black text-[var(--ink)]">
                        {month.bulan}
                      </span>
                      <span
                        className={cn(
                          "tabular text-[11px] font-extrabold",
                          month.hasUnpaid
                            ? "text-[var(--red)]"
                            : "text-[var(--green)]",
                        )}
                      >
                        {month.aktifCount > 0
                          ? `${month.lunasCount}/${month.aktifCount} mgg lunas`
                          : "Libur / Skip"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {month.weeks.map((w) => {
                        const inSkipEdit =
                          canManage && skipMode && w.status !== "libur";
                        const canClickPay =
                          canManage &&
                          !skipMode &&
                          (w.status === "belum" || w.status === "cicil");
                        const isPayingThis = quickSetorSenin === w.senin;
                        const isBusyPaying = Boolean(quickSetorSenin);
                        const clickable =
                          inSkipEdit || (canClickPay && !isBusyPaying);
                        const payNominal =
                          w._kumKurang > 0 ? w._kumKurang : w.kurang || w.tarif;

                        let cardCls =
                          "border-[var(--line)] bg-[var(--paper-2)]/50 text-[var(--gray)]";
                        let statTxt = `Belum (${formatRupiah(w.tarif)})`;
                        let icon: React.ReactNode = <X className="h-3.5 w-3.5" />;

                        if (w.status === "lunas") {
                          cardCls =
                            "border-[var(--green)] bg-[var(--green-bg)] text-[var(--green)]";
                          statTxt = `Lunas · ${formatRupiah(w.tarif)}`;
                          icon = <Check className="h-3.5 w-3.5" />;
                        } else if (w.status === "dimuka") {
                          cardCls =
                            "border-sky-600 bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300";
                          statTxt = `Di muka · ${formatRupiah(w.tarif)}`;
                          icon = <CheckCheck className="h-3.5 w-3.5" />;
                        } else if (w.status === "cicil") {
                          cardCls =
                            "border-amber-600 bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300";
                          statTxt =
                            canClickPay && payNominal > w.kurang
                              ? `Setor ${formatRupiah(payNominal)}`
                              : `${formatRupiah(w.terbayar)} / ${formatRupiah(w.tarif)}`;
                          icon = <Clock className="h-3.5 w-3.5" />;
                        } else if (w.status === "belum") {
                          cardCls =
                            "border-[var(--red)] bg-[#ffe8ea] text-[var(--red)] dark:bg-[#34161e]";
                          statTxt =
                            canClickPay && payNominal > w.kurang
                              ? `Setor ${formatRupiah(payNominal)}`
                              : `Belum · ${formatRupiah(w.tarif)}`;
                          icon = <X className="h-3.5 w-3.5" />;
                        } else if (w.status === "skip") {
                          cardCls =
                            "border-indigo-500 bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300";
                          statTxt = "Di-skip (Rp0)";
                          icon = <FastForward className="h-3.5 w-3.5" />;
                        } else if (w.status === "libur") {
                          cardCls =
                            "border-dashed border-[var(--bd)]/50 bg-[var(--paper-2)]/60 text-[var(--gray)]";
                          statTxt = "Libur";
                          icon = <Palmtree className="h-3.5 w-3.5" />;
                        }

                        return (
                          <button
                            key={w.senin}
                            type="button"
                            disabled={!clickable}
                            onClick={() => {
                              if (inSkipEdit) {
                                onToggleDraftSkipWeek(w.senin);
                              } else if (canClickPay && detailNama) {
                                onQuickSetor(detailNama, payNominal, w.senin);
                              }
                            }}
                            title={
                              inSkipEdit
                                ? w.status === "skip"
                                  ? "Ketuk untuk batalkan skip minggu ini"
                                  : "Ketuk untuk skip minggu ini"
                                : canClickPay
                                  ? `Ketuk untuk langsung setor ${formatRupiah(payNominal)} (s.d. minggu ini)`
                                  : undefined
                            }
                            className={cn(
                              "rounded-[12px] border-2 p-2.5 text-left transition-all",
                              cardCls,
                              clickable &&
                                "cursor-pointer hover:-translate-y-0.5 hover:shadow-[2px_2px_0_var(--sh)] active:translate-y-0",
                              inSkipEdit && "ring-2 ring-[var(--yellow)]",
                              isBusyPaying && !isPayingThis && canClickPay && "opacity-60",
                              !clickable && "cursor-default",
                            )}
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                              <span>
                                {w.status === "libur"
                                  ? "Libur"
                                  : `Minggu ${w.nomor}`}
                              </span>
                              {isPayingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                icon
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] font-bold opacity-85">
                              {fmtRentang(w.senin)}
                            </div>
                            <div className="mt-1 tabular text-[10px] font-extrabold">
                              {isPayingThis ? "Menyetor..." : statTxt}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tombol tampilkan semua / sembunyikan lunas di bawah kalender, di atas Riwayat */}
            {visibleMonths.length > 0 && !skipMode && hiddenLunasCount > 0 && (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllMonths((v) => !v)}
                >
                  {showAllMonths ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Sembunyikan bulan lunas</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span className="tabular">
                        Tampilkan semua ({detailWeeksByMonth.length} bulan)
                      </span>
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* Riwayat Setoran (terbaru di atas + edit catatan inline langsung di baris) */}
          <div className="space-y-2 border-t-2 border-[var(--line)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                Riwayat Setoran
              </span>
              <span className="tabular text-xs font-extrabold text-[var(--gray)]">
                {detailProg.setoran.length} transaksi
              </span>
            </div>

            {detailProg.setoran.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
                Belum ada setoran tercatat untuk {displayName}.
              </p>
            ) : (
              <div className="divide-y divide-[var(--line)] rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                {detailProg.setoran.map((r) => {
                  const isEditingNote = editingNoteId === r.id;
                  const isSavingNote = savingNoteId === r.id;

                  return (
                    <div
                      key={r.id}
                      className="px-3.5 py-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="tabular text-sm font-black text-[var(--green)]">
                              + {formatRupiah(r.nominal)}
                            </span>
                            <span className="tabular text-xs font-semibold text-[var(--gray)]">
                              {fmtSlash(r.tanggal)}
                              {r.pengunggah ? ` · ${r.pengunggah}` : ""}
                            </span>
                          </div>

                          {!isEditingNote && r.catatan && (
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() => startInlineNote(r)}
                              title={
                                canManage
                                  ? "Klik untuk edit catatan"
                                  : undefined
                              }
                              className={cn(
                                "mt-0.5 block text-left text-xs font-semibold text-[var(--ink)]/85 break-words",
                                canManage &&
                                  "cursor-pointer hover:text-[var(--red)] hover:underline decoration-dashed underline-offset-2",
                              )}
                            >
                              {r.catatan}
                            </button>
                          )}
                        </div>

                        {canManage && !isEditingNote && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="h-7 w-7"
                              title="Isi / ubah catatan"
                              onClick={() => startInlineNote(r)}
                            >
                              <NotebookPen className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="h-7 w-7 text-[var(--red)] hover:text-[var(--red)]"
                              title="Hapus setoran"
                              onClick={() => onRequestDeleteSetoran(r)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Inline Edit Catatan (ala Site Edit, langsung di tempat) */}
                      {canManage && isEditingNote && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void commitInlineNote(r);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <Input
                            ref={noteInputRef}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                e.preventDefault();
                                cancelInlineNote();
                              }
                            }}
                            maxLength={300}
                            disabled={isSavingNote}
                            placeholder="Tulis catatan transaksi (Enter untuk simpan)..."
                            className="h-8 text-xs font-semibold"
                          />
                          <Button
                            type="submit"
                            size="icon-sm"
                            variant="yellow"
                            disabled={isSavingNote}
                            title="Simpan catatan"
                            className="h-8 w-8 shrink-0"
                          >
                            {isSavingNote ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="outline"
                            disabled={isSavingNote}
                            title="Batal"
                            onClick={cancelInlineNote}
                            className="h-8 w-8 shrink-0"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </OsisSheet>
  );
}
