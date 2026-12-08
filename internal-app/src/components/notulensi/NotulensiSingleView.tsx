import * as React from "react";
import {
  AlignLeft,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  FileDown,
  Gavel,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  MapPin,
  MessageCircle,
  Paperclip,
  Pencil,
  Pin,
  Printer,
  Trash2,
  UserPen,
  Users,
} from "lucide-react";
import type { NotulensiRow } from "@/api/notulensi";
import { getFoto, getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { BroadcastDetailSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  copyText,
  fmtTanggalPanjang,
  fmtTanggalPendek,
  fmtWaktu,
  formatTeksWA,
  linkUntuk,
  parsePesertaList,
  statusInfo,
} from "./notulensi-helpers";
import { NotulensiLightboxDialog } from "./NotulensiLightboxDialog";
import {
  NOTULENSI_PRINT_CSS,
  NotulensiPrintReport,
} from "./NotulensiPrintReport";

export interface NotulensiSingleViewProps {
  item: NotulensiRow | null;
  isPending: boolean;
  canManageItem: boolean;
  togglingTlKey: string | null;
  onBack: () => void;
  onEdit: (item: NotulensiRow) => void;
  onDelete: (item: NotulensiRow) => void;
  onPrint: (item: NotulensiRow, asPdf?: boolean) => void;
  onQuickToggleTl: (item: NotulensiRow, idx: number) => void;
}

export function NotulensiSingleView({
  item,
  isPending,
  canManageItem,
  togglingTlKey,
  onBack,
  onEdit,
  onDelete,
  onPrint,
  onQuickToggleTl,
}: NotulensiSingleViewProps) {
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    setLightboxIdx(null);
  }, [item?.id]);

  // Update judul tab browser saat baca artikel tunggal
  React.useEffect(() => {
    if (!item) return;
    const prev = document.title;
    document.title = `${item.judul || "Notulensi"} — OSIS TARPAN ONE`;
    return () => {
      document.title = prev;
    };
  }, [item]);

  if (isPending && !item) {
    return <BroadcastDetailSkeleton />;
  }

  if (!item) {
    return (
      <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-8 text-center shadow-[5px_5px_0_var(--sh)] space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
          <ClipboardList className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-black text-[var(--ink)]">
            Notulensi tidak ditemukan
          </h3>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Data mungkin sudah dihapus atau berasal dari tautan yang tidak
            valid.
          </p>
        </div>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Daftar Notulensi</span>
        </Button>
      </div>
    );
  }

  const st = statusInfo(item.status);
  const pesertaList = parsePesertaList(item.peserta);
  const tlTotal = item.tindak_lanjut.length;
  const tlDone = item.tindak_lanjut.filter((t) => t.status === "selesai").length;
  const tlPct = tlTotal > 0 ? Math.round((tlDone / tlTotal) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Scoped Print CSS — cetak hanya kop resmi #notulensi-print-area */}
      <style>{NOTULENSI_PRINT_CSS}</style>

      {/* Top Bar Navigasi & Aksi */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          <span>Daftar Notulensi</span>
        </Button>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="default"
            size="sm"
            onClick={() =>
              void copyText(
                linkUntuk(item.id),
                "Link notulensi tersalin, siap tempel di grup!",
              )
            }
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Salin Link</span>
          </Button>
          <Button
            variant="yellow"
            size="sm"
            onClick={() =>
              void copyText(
                formatTeksWA(item),
                "Ringkasan WhatsApp berhasil disalin!",
              )
            }
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Salin WA</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPrint(item, false)}
            title="Cetak dokumen"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cetak</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPrint(item, true)}
            title="Simpan sebagai PDF"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">PDF</span>
          </Button>
          {canManageItem && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(item)}
                title="Edit notulensi"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Ubah</span>
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onDelete(item)}
                title="Hapus notulensi"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Kartu Artikel Resmi Notulensi */}
      <article className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)] print:hidden">
        <div className="osis-stripe" aria-hidden="true" />
        <div className="p-5 sm:p-7 space-y-5">
          {/* Header Kicker + Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.12em] text-[var(--gray)]">
              <Pin className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.6} />
              <span>Notulensi Rapat</span>
              {item.divisi && (
                <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[10px] tracking-normal text-[var(--ink)]">
                  {item.divisi}
                </span>
              )}
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-[11px] font-black uppercase tracking-wide",
                st.badgeCls,
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", st.dotCls)} />
              {st.label}
            </span>
          </div>

          {/* Judul & Topik Bahasan */}
          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-black leading-[1.12] tracking-[-0.025em] text-[var(--ink)] break-words">
              {item.judul || "Tanpa Judul"}
            </h1>

            {item.agenda_topik && (
              <div className="space-y-2 pt-1">
                <div className="inline-flex flex-col gap-1.5">
                  <span className="text-[11px] font-black uppercase tracking-[0.08em] text-[var(--red-dark)]">
                    Topik &amp; Agenda Bahasan
                  </span>
                  <span className="block h-[5px] w-14 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)]" />
                </div>
                <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-[var(--ink)]/90 break-words">
                  {item.agenda_topik}
                </p>
              </div>
            )}
          </div>

          {/* Grid Info 4 Sel (Tanggal / Waktu / Tempat / Divisi) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] shadow-[3px_3px_0_var(--sh)]">
            <div className="p-3.5 flex flex-col gap-1 border-b-2 border-r-2 border-dashed border-[var(--line)] lg:border-b-0">
              <span className="mb-1 inline-flex h-9 w-9 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]">
                <CalendarDays className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-[11px] font-bold text-[var(--gray)]">
                Tanggal
              </span>
              <b className="text-xs sm:text-[13px] font-black text-[var(--ink)] leading-snug break-words">
                {fmtTanggalPanjang(item.tanggal)}
              </b>
            </div>

            <div className="p-3.5 flex flex-col gap-1 border-b-2 border-dashed border-[var(--line)] lg:border-b-0 lg:border-r-2">
              <span className="mb-1 inline-flex h-9 w-9 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]">
                <Clock className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-[11px] font-bold text-[var(--gray)]">
                Waktu
              </span>
              <b className="text-xs sm:text-[13px] font-black text-[var(--ink)] leading-snug break-words">
                {fmtWaktu(item.waktu_mulai, item.waktu_selesai)}
              </b>
            </div>

            <div className="p-3.5 flex flex-col gap-1 border-r-2 border-dashed border-[var(--line)]">
              <span className="mb-1 inline-flex h-9 w-9 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]">
                <MapPin className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-[11px] font-bold text-[var(--gray)]">
                Tempat
              </span>
              <b className="text-xs sm:text-[13px] font-black text-[var(--ink)] leading-snug break-words">
                {item.lokasi || "-"}
              </b>
            </div>

            <div className="p-3.5 flex flex-col gap-1">
              <span className="mb-1 inline-flex h-9 w-9 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--tone-orange-bg)] text-[var(--tone-orange-fg)]">
                <Layers className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-[11px] font-bold text-[var(--gray)]">
                Divisi
              </span>
              <b className="text-xs sm:text-[13px] font-black text-[var(--ink)] leading-snug break-words">
                {item.divisi || "Umum"}
              </b>
            </div>
          </div>

          {/* Strip Pimpinan / Notulis / Peserta */}
          {(item.pimpinan || item.notulis || pesertaList.length > 0) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] px-4 py-3 text-xs sm:text-[13px] font-bold text-[var(--ink)] shadow-[3px_3px_0_var(--sh)]">
              {item.pimpinan && (
                <span className="inline-flex items-center gap-1.5">
                  <Gavel className="h-4 w-4 text-[var(--red)] shrink-0" />
                  <span className="text-[var(--gray)]">Pimpinan:</span>
                  <b className="font-black">{item.pimpinan}</b>
                </span>
              )}
              {item.notulis && (
                <span className="inline-flex items-center gap-1.5">
                  <UserPen className="h-4 w-4 text-[var(--red)] shrink-0" />
                  <span className="text-[var(--gray)]">Notulis:</span>
                  <b className="font-black">{item.notulis}</b>
                </span>
              )}
              {pesertaList.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-[var(--red)] shrink-0" />
                  <b className="font-black">{pesertaList.length} peserta</b>
                </span>
              )}
            </div>
          )}

          {/* Hasil Pembahasan */}
          {item.isi_pembahasan && (
            <section className="space-y-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.07em] text-[var(--red-dark)]">
                <AlignLeft className="h-3.5 w-3.5" strokeWidth={2.6} />
                <span>Hasil Pembahasan</span>
              </h3>
              <div className="whitespace-pre-line rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-4 text-sm font-medium leading-relaxed text-[var(--ink)] break-words">
                {item.isi_pembahasan}
              </div>
            </section>
          )}

          {/* Box Keputusan Rapat */}
          {item.keputusan && (
            <section className="flex items-start gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] p-4 shadow-[3.5px_3.5px_0_var(--sh)]">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[var(--tone-green-fg)]">
                <Gavel className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-black uppercase tracking-[0.06em] text-[var(--tone-green-fg)]">
                  Keputusan Rapat
                </div>
                <p className="whitespace-pre-line text-sm font-bold leading-relaxed text-[var(--ink)] break-words">
                  {item.keputusan}
                </p>
              </div>
            </section>
          )}

          {/* Tindak Lanjut Interaktif */}
          {tlTotal > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.07em] text-[var(--red-dark)]">
                  <ListChecks className="h-4 w-4" strokeWidth={2.6} />
                  <span>Tindak Lanjut ({tlTotal})</span>
                </h3>
                <div className="flex items-center gap-2">
                  {canManageItem && (
                    <span className="text-[11px] font-bold text-[var(--gray)] hidden sm:inline">
                      Klik status untuk centang selesai
                    </span>
                  )}
                  <Badge variant={tlDone === tlTotal ? "green" : "yellow"}>
                    {tlDone}/{tlTotal} selesai ({tlPct}%)
                  </Badge>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                <div
                  className="h-full bg-[var(--green)] transition-all duration-300"
                  style={{ width: `${tlPct}%` }}
                />
              </div>

              {/* Desktop Table */}
              <div className="hidden sm:block overflow-hidden rounded-[14px] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)]">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--yellow)] text-[var(--on-yellow)] border-b-2 border-[var(--bd)]">
                      <th className="px-3 py-2.5 text-left font-black uppercase tracking-wider">
                        Tugas / Tindak Lanjut
                      </th>
                      <th className="px-3 py-2.5 text-left font-black uppercase tracking-wider w-[28%]">
                        PIC
                      </th>
                      <th className="px-3 py-2.5 text-left font-black uppercase tracking-wider w-[16%]">
                        Deadline
                      </th>
                      <th className="px-3 py-2.5 text-center font-black uppercase tracking-wider w-[15%]">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.tindak_lanjut.map((t, idx) => {
                      const isDone = t.status === "selesai";
                      const busy = togglingTlKey === `${item.id}-${idx}`;
                      return (
                        <tr
                          key={idx}
                          className={cn(
                            "border-b border-[var(--line)] last:border-b-0",
                            isDone
                              ? "bg-[var(--green-bg)]/35"
                              : "bg-[var(--surface)]",
                          )}
                        >
                          <td
                            className={cn(
                              "px-3 py-2.5 font-bold text-[var(--ink)] align-top",
                              isDone && "line-through opacity-75",
                            )}
                          >
                            {t.tugas || "-"}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[var(--ink)]/90 align-top">
                            {t.pic || "-"}
                          </td>
                          <td className="px-3 py-2.5 font-bold text-[var(--gray)] whitespace-nowrap align-top">
                            {t.deadline ? fmtTanggalPendek(t.deadline) : "-"}
                          </td>
                          <td className="px-3 py-2.5 text-center align-top">
                            <button
                              type="button"
                              disabled={!canManageItem || Boolean(togglingTlKey)}
                              onClick={() => onQuickToggleTl(item, idx)}
                              title={
                                canManageItem
                                  ? isDone
                                    ? "Klik untuk kembalikan ke belum selesai"
                                    : "Klik untuk tandai selesai"
                                  : undefined
                              }
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] px-2.5 py-0.5 text-[11px] font-black transition-all",
                                isDone
                                  ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                  : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                                canManageItem
                                  ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-[2px_2px_0_var(--sh)]"
                                  : "cursor-default",
                              )}
                            >
                              {busy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : isDone ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <Circle className="h-3 w-3" />
                              )}
                              <span>{isDone ? "Selesai" : "Belum"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-2 sm:hidden">
                {item.tindak_lanjut.map((t, idx) => {
                  const isDone = t.status === "selesai";
                  const busy = togglingTlKey === `${item.id}-${idx}`;
                  return (
                    <div
                      key={idx}
                      className={cn(
                        "rounded-[14px] border-2 border-[var(--bd)] p-3 shadow-[2.5px_2.5px_0_var(--sh)] space-y-2",
                        isDone
                          ? "bg-[var(--green-bg)]/50"
                          : "bg-[var(--paper)]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-xs font-black text-[var(--ink)] leading-snug",
                            isDone && "line-through opacity-75",
                          )}
                        >
                          {t.tugas || "-"}
                        </p>
                        <button
                          type="button"
                          disabled={!canManageItem || Boolean(togglingTlKey)}
                          onClick={() => onQuickToggleTl(item, idx)}
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[var(--bd)] px-2 py-0.5 text-[10px] font-black",
                            isDone
                              ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                              : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                            canManageItem && "cursor-pointer",
                          )}
                        >
                          {busy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : isDone ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Circle className="h-3 w-3" />
                          )}
                          <span>{isDone ? "Selesai" : "Belum"}</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-[var(--gray)]">
                        {t.pic && <span>PIC: {t.pic}</span>}
                        {t.deadline && (
                          <span>Deadline: {fmtTanggalPendek(t.deadline)}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Daftar Peserta */}
          {pesertaList.length > 0 && (
            <section className="space-y-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.07em] text-[var(--red-dark)]">
                <Users className="h-3.5 w-3.5" strokeWidth={2.6} />
                <span>Daftar Peserta ({pesertaList.length})</span>
              </h3>
              <div className="flex flex-wrap gap-1.5 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3">
                {pesertaList.map((nama, i) => (
                  <span
                    key={`${nama}-${i}`}
                    className="rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]"
                  >
                    {nama}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Lampiran Foto */}
          {item.lampiran.length > 0 && (
            <section className="space-y-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.07em] text-[var(--red-dark)]">
                <Paperclip className="h-3.5 w-3.5" strokeWidth={2.6} />
                <span>Lampiran Foto ({item.lampiran.length})</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {item.lampiran.map((lamp, idx) => (
                  <button
                    key={`${lamp.path}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group relative aspect-square overflow-hidden rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] shadow-[3px_3px_0_var(--sh)] transition-transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    <img
                      src={getThumb(lamp.path)}
                      onError={(e) => {
                        const full = getFoto(lamp.path);
                        if (e.currentTarget.src !== full) {
                          e.currentTarget.src = full;
                        }
                      }}
                      alt={lamp.caption || `Lampiran ${idx + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Footer Artikel */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-[var(--line)] pt-4 text-xs font-semibold text-[var(--gray)]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)]">
                <ClipboardList className="h-4 w-4" />
              </span>
              <div>
                <div className="font-extrabold text-[var(--ink)]">
                  Dicatat{" "}
                  {item.created_at
                    ? fmtTanggalPendek(item.created_at)
                    : fmtTanggalPendek(item.tanggal)}
                </div>
                <div>OSIS TARPAN ONE · SMK Taruna Harapan 1 Cipatat</div>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Semua Notulensi</span>
            </Button>
          </div>
        </div>
      </article>

      {/* Dokumen Cetak / PDF Resmi (hidden di layar, tampil rapi saat print) */}
      <NotulensiPrintReport
        item={item}
        pesertaList={pesertaList}
        statusLabel={st.label}
      />

      {/* Lightbox Preview Lampiran */}
      <NotulensiLightboxDialog
        lampiran={item.lampiran}
        lightboxIdx={lightboxIdx}
        onChangeIdx={setLightboxIdx}
      />
    </div>
  );
}
