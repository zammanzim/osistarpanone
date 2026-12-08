import * as React from "react";
import {
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  Images,
  Link2,
  ListChecks,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { NotulensiRow } from "@/api/notulensi";
import { cn } from "@/lib/utils";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { NotulensiTerbaruCard } from "./NotulensiSidebarSummary";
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

export interface NotulensiListPanelProps {
  list: NotulensiRow[];
  filtered: NotulensiRow[];
  latestItem: NotulensiRow | null;
  isPending: boolean;
  isError: boolean;
  q: string;
  divisiFilter: string;
  statusFilter: string;
  tanggalFilter: string;
  activeFilterCount: number;
  canManage: boolean;
  canManageItem: (item: NotulensiRow | null | undefined) => boolean;
  onClearStatusFilter: () => void;
  onClearDivisiFilter: () => void;
  onClearTanggalFilter: () => void;
  onResetFilters: () => void;
  onRefetch: () => void;
  onOpenItem: (id: number) => void;
  onCreate: () => void;
  onEdit: (item: NotulensiRow) => void;
  onDelete: (item: NotulensiRow) => void;
}

export function NotulensiListPanel({
  list,
  filtered,
  latestItem,
  isPending,
  isError,
  q,
  divisiFilter,
  statusFilter,
  tanggalFilter,
  activeFilterCount,
  canManage,
  canManageItem,
  onClearStatusFilter,
  onClearDivisiFilter,
  onClearTanggalFilter,
  onResetFilters,
  onRefetch,
  onOpenItem,
  onCreate,
  onEdit,
  onDelete,
}: NotulensiListPanelProps) {
  const groupedByDay = React.useMemo(() => {
    const groups: Array<{ key: string; label: string; items: NotulensiRow[] }> =
      [];
    const idxMap = new Map<string, number>();
    for (const item of filtered) {
      const key = item.tanggal ? String(item.tanggal).slice(0, 10) : "";
      const hit = idxMap.get(key);
      if (hit !== undefined) {
        groups[hit].items.push(item);
      } else {
        idxMap.set(key, groups.length);
        groups.push({
          key,
          label: key ? fmtTanggalPanjang(key) : "Tanpa tanggal",
          items: [item],
        });
      }
    }
    return groups;
  }, [filtered]);

  return (
    <section className="osis-main">
      {/* Spotlight Notulensi Terbaru di mobile tab 1 */}
      {!isPending && !isError && latestItem && (
        <div className="min-[960px]:hidden">
          <NotulensiTerbaruCard
            latestItem={latestItem}
            onOpenNotulensi={onOpenItem}
          />
        </div>
      )}

      {/* Bar info hasil + chip filter aktif */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[3px_3px_0_var(--sh)]">
        <div className="text-xs font-extrabold text-[var(--ink)]">
          Menampilkan <span className="text-[var(--red)]">{filtered.length}</span>{" "}
          dari {list.length} notulensi
        </div>

        {(q || activeFilterCount > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {statusFilter && (
              <button
                type="button"
                onClick={onClearStatusFilter}
                className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)] cursor-pointer"
              >
                <span>{statusInfo(statusFilter).shortLabel}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            {divisiFilter && (
              <button
                type="button"
                onClick={onClearDivisiFilter}
                className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-black text-[var(--ink)] cursor-pointer"
              >
                <span>{divisiFilter}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            {tanggalFilter && (
              <button
                type="button"
                onClick={onClearTanggalFilter}
                className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-black text-[var(--ink)] cursor-pointer"
              >
                <span>{fmtTanggalPendek(tanggalFilter)}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onResetFilters}
              className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {isPending ? (
        <CardGridSkeleton count={4} cols={1} mediaAspect="none" />
      ) : isError ? (
        <div className="rounded-[18px] border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] p-5 text-center space-y-3">
          <p className="text-sm font-black text-[var(--tone-red-fg)]">
            Gagal memuat notulensi. Cek koneksi internetmu.
          </p>
          <Button size="sm" onClick={onRefetch}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
            <ClipboardList className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <div className="text-base font-black text-[var(--ink)]">
              Belum ada notulensi rapat
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {canManage
                ? "Klik tombol + Buat Notulensi untuk mencatat hasil rapat pertama."
                : "Belum ada catatan rapat yang diterbitkan di angkatan ini."}
            </p>
          </div>
          {canManage && (
            <Button size="sm" onClick={onCreate}>
              <Plus className="h-4 w-4" />
              <span>Buat Notulensi Pertama</span>
            </Button>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[18px] border-[2.5px] border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[var(--gray)]">
            Tidak ada notulensi yang cocok dengan filter aktif.
          </p>
          <Button variant="outline" size="sm" onClick={onResetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filter</span>
          </Button>
        </div>
      ) : (
        <div className="agenda-list-wrap">
          {groupedByDay.map((group) => (
            <div key={group.key || "__nodate__"} className="agenda-hari">
              <div className="agenda-hari-head">
                <span className="agenda-hari-date">
                  <CalendarDays
                    className="h-4 w-4 text-[var(--yellow)]"
                    strokeWidth={2.5}
                  />
                  <span>{group.label}</span>
                </span>
                <div className="agenda-hari-badges">
                  <span className="agenda-grup-count">
                    {group.items.length} notulensi
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {group.items.map((item) => {
                  const st = statusInfo(item.status);
                  const nPeserta = parsePesertaList(item.peserta).length;
                  const tlTotal = item.tindak_lanjut.length;
                  const tlDone = item.tindak_lanjut.filter(
                    (t) => t.status === "selesai",
                  ).length;
                  const itemManageable = canManageItem(item);

                  return (
                    <article
                      key={item.id}
                      {...bindContextMenu(() => ({
                        title: item.judul || "Notulensi Rapat",
                        subtitle: `${fmtTanggalPendek(item.tanggal)} · ${item.divisi || "Umum"}`,
                        badge: st.shortLabel,
                        items: [
                          {
                            label: "Buka Notulensi",
                            icon: ClipboardList,
                            tone: "blue",
                            onSelect: () => onOpenItem(item.id),
                          },
                          {
                            label: "Salin Link Share",
                            icon: Link2,
                            tone: "yellow",
                            onSelect: () =>
                              void copyText(
                                linkUntuk(item.id),
                                "Link notulensi tersalin!",
                              ),
                          },
                          {
                            label: "Salin Ringkasan WA",
                            icon: MessageCircle,
                            tone: "green",
                            onSelect: () =>
                              void copyText(
                                formatTeksWA(item),
                                "Ringkasan WA tersalin!",
                              ),
                          },
                          { type: "separator" },
                          {
                            label: "Ubah Notulensi",
                            icon: Pencil,
                            hidden: !itemManageable,
                            onSelect: () => onEdit(item),
                          },
                          {
                            label: "Hapus Notulensi",
                            icon: Trash2,
                            danger: true,
                            hidden: !itemManageable,
                            onSelect: () => onDelete(item),
                          },
                        ],
                      }))}
                      className="group overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3.5px_3.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenItem(item.id)}
                        className="flex w-full items-start gap-3 p-4 text-left cursor-pointer"
                      >
                        {/* Konten Utama Baris */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <h3 className="text-[15px] sm:text-base font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors break-words">
                              {item.judul || "Tanpa Judul"}
                            </h3>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[10px] font-black uppercase",
                                st.badgeCls,
                              )}
                            >
                              {st.shortLabel}
                            </span>
                          </div>

                          {item.agenda_topik && (
                            <p className="line-clamp-2 text-xs font-medium text-[var(--gray)]">
                              {item.agenda_topik}
                            </p>
                          )}

                          {/* Chips Metadata */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] font-bold text-[var(--gray)]">
                            {item.divisi && (
                              <span className="rounded-md border border-[var(--bd)]/60 bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                                {item.divisi}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-[var(--red)]" />
                              {fmtWaktu(item.waktu_mulai, item.waktu_selesai)}
                            </span>
                            {item.lokasi && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[170px]">
                                <MapPin className="h-3 w-3 text-[var(--red)] shrink-0" />
                                <span className="truncate">{item.lokasi}</span>
                              </span>
                            )}
                            {nPeserta > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {nPeserta}
                              </span>
                            )}
                            {tlTotal > 0 && (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black",
                                  tlDone === tlTotal
                                    ? "border-[var(--green)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                    : "border-[var(--red)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                                )}
                              >
                                <ListChecks className="h-3 w-3" />
                                {tlDone}/{tlTotal} TL
                              </span>
                            )}
                            {item.lampiran.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Images className="h-3 w-3" />
                                {item.lampiran.length}
                              </span>
                            )}
                          </div>
                        </div>

                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--gray)] group-hover:translate-x-0.5 transition-transform" />
                      </button>

                      {/* Action Bar Baris */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[var(--line)] bg-[var(--paper)]/70 px-4 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void copyText(
                                linkUntuk(item.id),
                                "Link notulensi tersalin!",
                              )
                            }
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            <span>Link</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void copyText(
                                formatTeksWA(item),
                                "Ringkasan WA tersalin!",
                              )
                            }
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Salin WA</span>
                          </Button>
                        </div>

                        {itemManageable && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              title="Edit notulensi"
                              onClick={() => onEdit(item)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              title="Hapus notulensi"
                              onClick={() => onDelete(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
