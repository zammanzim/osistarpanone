import * as React from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Eye,
  Loader2,
  Minus,
  Pencil,
  PiggyBank,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import {
  isTabunganKeluar,
  type TabunganPersonGroup,
  type TabunganRow,
  type TabunganRowWithTotal,
} from "@/api/tabungan";
import { cn, formatRupiah } from "@/lib/utils";
import {
  bindContextMenu,
  copyToClipboard,
} from "@/components/osis/OsisContextMenu";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_HARI_LIMIT,
  fmtTanggalHari,
  fmtTanggalPendek,
} from "./tabungan-helpers";

export interface TabunganPersonCardProps {
  group: TabunganPersonGroup;
  isOpen: boolean;
  isMine: boolean;
  canManage: boolean;
  pendingCekIds: Set<number>;
  milikSaya: (nama: string | null | undefined) => boolean;
  onToggleOpen: (kunci: string) => void;
  onPrint: (g: TabunganPersonGroup) => void;
  onSelectDetail: (row: TabunganRowWithTotal) => void;
  onToggleCek: (row: TabunganRow) => void;
  onOpenCreate: (prefillNama: string) => void;
  onOpenEdit: (row: TabunganRow) => void;
  onRequestDelete: (row: TabunganRow) => void;
}

export function TabunganPersonCard({
  group: g,
  isOpen,
  isMine,
  canManage,
  pendingCekIds,
  milikSaya,
  onToggleOpen,
  onPrint,
  onSelectDetail,
  onToggleCek,
  onOpenCreate,
  onOpenEdit,
  onRequestDelete,
}: TabunganPersonCardProps) {
  const [showAllHari, setShowAllHari] = React.useState(false);

  // State animasi buka/tutup halus (mount saat buka, unmount setelah animasi tutup selesai)
  const [mounted, setMounted] = React.useState(isOpen);
  const [expanded, setExpanded] = React.useState(isOpen);
  const closeTimerRef = React.useRef<number | null>(null);
  const raf1Ref = React.useRef<number | null>(null);
  const raf2Ref = React.useRef<number | null>(null);

  React.useEffect(() => {
    setShowAllHari(false);
  }, [g.kunci]);

  React.useEffect(() => {
    const clearTimers = () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (raf1Ref.current !== null) {
        window.cancelAnimationFrame(raf1Ref.current);
        raf1Ref.current = null;
      }
      if (raf2Ref.current !== null) {
        window.cancelAnimationFrame(raf2Ref.current);
        raf2Ref.current = null;
      }
    };

    clearTimers();

    if (isOpen) {
      setMounted(true);
      raf1Ref.current = window.requestAnimationFrame(() => {
        raf2Ref.current = window.requestAnimationFrame(() => {
          setExpanded(true);
        });
      });
    } else {
      setExpanded(false);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setMounted(false);
      }, 260);
    }

    return clearTimers;
  }, [isOpen]);

  const sudahSemua = g.rows.length > 0 && g.belum === 0;
  const canCollapseDays = g.hariGroups.length > DEFAULT_HARI_LIMIT;
  const visibleHari =
    !canCollapseDays || showAllHari
      ? g.hariGroups
      : g.hariGroups.slice(0, DEFAULT_HARI_LIMIT);

  return (
    <article
      className={cn(
        "overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3.5px_3.5px_0_var(--sh)]",
        isMine && "ring-2 ring-[var(--green)]/60",
      )}
    >
      {/* Header Orang */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => onToggleOpen(g.kunci)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggleOpen(g.kunci);
          }
        }}
        className="flex items-center justify-between gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5 cursor-pointer transition-colors hover:bg-[var(--paper-2)]/55"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]",
              sudahSemua
                ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                : "bg-[var(--yellow)] text-[var(--on-yellow)]",
            )}
          >
            <PiggyBank className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="truncate text-[14.5px] sm:text-[15px] font-black leading-snug text-[var(--ink)]">
                {g.nama}
              </h3>
              {isMine && (
                <span className="shrink-0 text-[11px] font-black text-[var(--green)]">
                  · Saya
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] font-semibold text-[var(--gray)]">
              <span className="tabular">{g.rows.length} transaksi</span>
              <span aria-hidden="true">·</span>
              <span
                className={cn(
                  "tabular font-extrabold",
                  sudahSemua ? "text-[var(--green)]" : "text-[var(--red)]",
                )}
              >
                {sudahSemua ? "Lunas ceklis ✓" : `${g.belum} blm ceklis`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span
            className={cn(
              "tabular text-[14.5px] sm:text-base font-black whitespace-nowrap",
              g.total >= 0 ? "text-[var(--ink)]" : "text-[var(--red)]",
            )}
          >
            {formatRupiah(g.total)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title={`Cetak / PDF tabungan ${g.nama}`}
            onClick={(e) => {
              e.stopPropagation();
              onPrint(g);
            }}
          >
            <Printer className="h-4 w-4" />
          </Button>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-[var(--gray)] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isOpen && "rotate-180 text-[var(--ink)]",
            )}
          />
        </div>
      </div>

      {/* Isi Accordion dengan Animasi Buka/Tutup Halus */}
      {mounted && (
        <div
          aria-hidden={!expanded}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
            expanded
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="overflow-hidden min-h-0">
            <div
              className={cn(
                "border-t-2 border-[var(--line)] bg-[var(--surface)] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
                expanded ? "translate-y-0" : "-translate-y-1.5",
              )}
            >
              {/* Daftar Per Hari Ramping (tanpa pil & tanpa nested box gemuk) */}
              <div className="divide-y divide-[var(--line)]">
                {visibleHari.map((h) => {
                  const netPos = h.net >= 0;
                  const multi = h.items.length > 1;
                  return (
                    <section key={h.tanggal}>
                      <header className="flex items-center justify-between gap-2 bg-[var(--paper-2)]/75 px-3.5 py-1.5 sm:px-4 text-[11px] font-extrabold text-[var(--gray)]">
                        <span className="truncate">
                          {fmtTanggalHari(h.tanggal)}
                        </span>
                        {multi && (
                          <span
                            className={cn(
                              "tabular shrink-0 font-black",
                              netPos
                                ? "text-[var(--green)]"
                                : "text-[var(--red)]",
                            )}
                          >
                            {h.items.length}× · {netPos ? "+" : "−"}
                            {formatRupiah(Math.abs(h.net))}
                          </span>
                        )}
                      </header>

                      <div className="divide-y divide-[var(--line)]/60">
                        {h.items.map((r) => {
                          const keluar = isTabunganKeluar(r);
                          const canToggle = canManage || milikSaya(r.nama);
                          const isToggling = pendingCekIds.has(r.id);

                          return (
                            <div
                              key={r.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => onSelectDetail(r)}
                              {...bindContextMenu(() => ({
                                title: r.nama,
                                subtitle: `${keluar ? "−" : "+"} ${formatRupiah(r.nominal)} · ${fmtTanggalPendek(r.tanggal)}`,
                                badge: keluar ? "Tarik" : "Setor",
                                items: [
                                  {
                                    label: "Lihat Detail",
                                    icon: Eye,
                                    tone: "blue",
                                    onSelect: () => onSelectDetail(r),
                                  },
                                  {
                                    label: r.cek
                                      ? "Batal Ceklis"
                                      : "Tandai Ceklis",
                                    icon: Check,
                                    tone: "green",
                                    hidden: !canToggle,
                                    disabled: isToggling,
                                    onSelect: () => onToggleCek(r),
                                  },
                                  {
                                    label: "Salin Ringkasan",
                                    icon: Copy,
                                    onSelect: () =>
                                      copyToClipboard(
                                        `${r.nama} — ${keluar ? "-" : "+"}${formatRupiah(r.nominal)} (${fmtTanggalPendek(r.tanggal)})`,
                                        "Ringkasan tabungan disalin!",
                                      ),
                                  },
                                  { type: "separator" },
                                  {
                                    label: "Edit Transaksi",
                                    icon: Pencil,
                                    tone: "yellow",
                                    hidden: !canManage,
                                    onSelect: () => onOpenEdit(r),
                                  },
                                  {
                                    label: "Hapus Transaksi",
                                    icon: Trash2,
                                    danger: true,
                                    hidden: !canManage,
                                    onSelect: () => onRequestDelete(r),
                                  },
                                ],
                              }))}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  onSelectDetail(r);
                                }
                              }}
                              className="flex items-center justify-between gap-2.5 px-3.5 py-2 sm:px-4 transition-colors hover:bg-[var(--paper-2)]/45 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <button
                                  type="button"
                                  disabled={!canToggle || isToggling}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleCek(r);
                                  }}
                                  title={
                                    canToggle
                                      ? r.cek
                                        ? "Sudah diceklis — klik untuk batalkan"
                                        : "Belum diceklis — klik untuk tandai"
                                      : r.cek
                                        ? "Sudah diceklis"
                                        : "Belum diceklis"
                                  }
                                  className={cn(
                                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border-2 transition-all",
                                    r.cek
                                      ? "border-[var(--green)] bg-[var(--green)] text-white"
                                      : "border-[var(--bd)] bg-[var(--surface)] text-[var(--gray)]",
                                    canToggle
                                      ? "cursor-pointer hover:scale-105"
                                      : "cursor-default opacity-75",
                                  )}
                                >
                                  {isToggling ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : r.cek ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    <Minus className="h-3 w-3" />
                                  )}
                                </button>

                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                                  <span
                                    className={cn(
                                      "tabular text-[13.5px] font-black whitespace-nowrap",
                                      keluar
                                        ? "text-[var(--red)]"
                                        : "text-[var(--green)]",
                                    )}
                                  >
                                    {keluar ? "−" : "+"}{" "}
                                    {formatRupiah(r.nominal)}
                                  </span>
                                  <span className="text-[11.5px] font-semibold text-[var(--gray)] whitespace-nowrap">
                                    Saldo{" "}
                                    <b className="tabular text-[var(--ink)]">
                                      {formatRupiah(r._total)}
                                    </b>
                                  </span>
                                  {r.pengunggah && (
                                    <span className="text-[11px] font-medium text-[var(--gray)] truncate max-w-[140px]">
                                      · {r.pengunggah}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {canManage && (
                                <div
                                  className="flex items-center gap-0.5 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="h-7 w-7"
                                    title="Edit"
                                    onClick={() => onOpenEdit(r)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="h-7 w-7 text-[var(--red)] hover:text-[var(--red)]"
                                    title="Hapus"
                                    onClick={() => onRequestDelete(r)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>

              {/* Footer: tombol setor (bendahara) & lihat semua / ringkas 5 hari */}
              {(canManage || canCollapseDays) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[var(--line)] bg-[var(--paper)]/70 px-3.5 py-2.5 sm:px-4">
                  {canManage ? (
                    <Button
                      type="button"
                      variant="yellow"
                      size="sm"
                      onClick={() => onOpenCreate(g.nama)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Setor
                    </Button>
                  ) : (
                    <span />
                  )}

                  {canCollapseDays && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAllHari((prev) => !prev)}
                    >
                      <span className="tabular">
                        {showAllHari
                          ? `Ringkas (${DEFAULT_HARI_LIMIT} hari)`
                          : `Lihat semua (${g.hariGroups.length} hari)`}
                      </span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
