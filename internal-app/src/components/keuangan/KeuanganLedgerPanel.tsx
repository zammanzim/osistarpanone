import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Coins,
  Copy,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  isKasUkGroup,
  type KasDisplayItem,
  type KasRow,
} from "@/api/keuangan";
import { cn, formatRupiah } from "@/lib/utils";
import {
  bindContextMenu,
  copyToClipboard,
} from "@/components/osis/OsisContextMenu";
import { useAutoLoadMore } from "@/hooks/useAutoLoadMore";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { fmtTanggal, fmtTanggalHari } from "./keuangan-helpers";

const BATCH_SIZE = 12;

export interface KeuanganLedgerPanelProps {
  isLoading: boolean;
  hasError: boolean;
  items: KasDisplayItem[];
  useDayGrouping: boolean;
  hasFilters: boolean;
  canManage: boolean;
  onResetFilters: () => void;
  onCreate: () => void;
  onSelectDetail: (item: KasDisplayItem) => void;
  onEdit: (item: KasRow) => void;
  onDelete: (item: KasRow) => void;
  onNavigateUangKas: () => void;
}

export function KeuanganLedgerPanel({
  isLoading,
  hasError,
  items,
  useDayGrouping,
  hasFilters,
  canManage,
  onResetFilters,
  onCreate,
  onSelectDetail,
  onEdit,
  onDelete,
  onNavigateUangKas,
}: KeuanganLedgerPanelProps) {
  const [visibleCount, setVisibleCount] = React.useState(BATCH_SIZE);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);

  // Reset paginasi lazy load saat daftar/filter/urutan berubah
  React.useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setVisibleCount(BATCH_SIZE);
    setLoadingMore(false);
  }, [items]);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const hasMore = visibleCount < items.length;

  const triggerLoadMore = React.useCallback(() => {
    if (timerRef.current !== null) return;
    setLoadingMore(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, items.length));
      setLoadingMore(false);
    }, 180);
  }, [items.length]);

  // Lazy load otomatis saat user scroll ke bawah (support split-scroll desktop & window mobile)
  const sentinelRef = useAutoLoadMore({
    enabled: hasMore && !loadingMore,
    onLoadMore: triggerLoadMore,
    rootMargin: "0px 0px 120px 0px",
    requireScrolled: true,
  });

  const visibleItems = React.useMemo(
    () => items.slice(0, visibleCount),
    [items, visibleCount],
  );

  const groupedByDate = React.useMemo(() => {
    if (!useDayGrouping) return [];
    const groups: Array<{ key: string; label: string; items: KasDisplayItem[] }> =
      [];
    const idxMap = new Map<string, number>();

    for (const item of visibleItems) {
      const key = item.tanggal ? String(item.tanggal).slice(0, 10) : "";
      const hit = idxMap.get(key);
      if (hit !== undefined) {
        groups[hit].items.push(item);
      } else {
        idxMap.set(key, groups.length);
        groups.push({
          key,
          label: fmtTanggalHari(key),
          items: [item],
        });
      }
    }
    return groups;
  }, [visibleItems, useDayGrouping]);

  function renderTransactionCard(item: KasDisplayItem) {
    if (isKasUkGroup(item)) {
      const infoSetor =
        item.nSetor !== item.nOrang
          ? `${item.nOrang} anggota (${item.nSetor} setoran)`
          : `${item.nOrang} anggota menyetor`;
      const metaParts = [
        !useDayGrouping ? fmtTanggal(item.tanggal) : "",
        item.kategori || "Uang Kas",
        infoSetor,
        item.bulanBreakdown.length > 1 ? "Lintas bulan" : "",
      ].filter(Boolean);

      return (
        <article
          key={item.id}
          role="button"
          tabIndex={0}
          onClick={() => onSelectDetail(item)}
          {...bindContextMenu(() => ({
            title: item.keterangan,
            subtitle: `+ ${formatRupiah(item.nominal)} · ${infoSetor}`,
            badge: "Uang Kas",
            items: [
              {
                label: "Lihat Rincian Blok",
                icon: Eye,
                tone: "blue",
                onSelect: () => onSelectDetail(item),
              },
              {
                label: "Buka Halaman Uang Kas",
                icon: ExternalLink,
                tone: "yellow",
                onSelect: onNavigateUangKas,
              },
              {
                label: "Salin Nominal",
                icon: Copy,
                onSelect: () =>
                  copyToClipboard(
                    `${item.keterangan} (${formatRupiah(item.nominal)})`,
                    "Ringkasan disalin!",
                  ),
              },
            ],
          }))}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectDetail(item);
            }
          }}
          className="group flex items-center justify-between gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-[3px_3px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)]/10 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
              <Coins className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <h3 className="text-[14px] sm:text-[15px] font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors line-clamp-2 break-words">
                {item.keterangan}
              </h3>
              <p className="text-[11.5px] font-semibold text-[var(--gray)] truncate">
                {metaParts.join(" · ")}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <span className="tabular text-[14.5px] sm:text-base font-black text-[var(--green)] whitespace-nowrap">
              + {formatRupiah(item.nominal)}
            </span>
          </div>
        </article>
      );
    }

    const masuk = item.jenis === "masuk";
    const metaParts = [
      !useDayGrouping ? fmtTanggal(item.tanggal) : "",
      item.kategori || "",
      item.divisi || "",
      item.pic || "",
    ].filter(Boolean);

    return (
      <article
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelectDetail(item)}
        {...bindContextMenu(() => ({
          title: item.keterangan || "Transaksi Kas",
          subtitle: `${masuk ? "+" : "−"} ${formatRupiah(item.nominal)} · ${fmtTanggal(item.tanggal)}`,
          badge: masuk ? "Masuk" : "Keluar",
          items: [
            {
              label: "Lihat Detail",
              icon: Eye,
              tone: "blue",
              onSelect: () => onSelectDetail(item),
            },
            {
              label: "Salin Ringkasan",
              icon: Copy,
              onSelect: () =>
                copyToClipboard(
                  `${item.keterangan || "Transaksi"} — ${masuk ? "+" : "-"}${formatRupiah(item.nominal)} (${fmtTanggal(item.tanggal)})`,
                  "Ringkasan transaksi disalin!",
                ),
            },
            { type: "separator" },
            {
              label: "Buka di Uang Kas",
              icon: ExternalLink,
              tone: "yellow",
              hidden: !item.uang_kas_setoran_id,
              onSelect: onNavigateUangKas,
            },
            {
              label: "Edit Transaksi",
              icon: Pencil,
              tone: "yellow",
              hidden: !canManage || Boolean(item.uang_kas_setoran_id),
              onSelect: () => onEdit(item),
            },
            {
              label: "Hapus Transaksi",
              icon: Trash2,
              danger: true,
              hidden: !canManage || Boolean(item.uang_kas_setoran_id),
              onSelect: () => onDelete(item),
            },
          ],
        }))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectDetail(item);
          }
        }}
        className="group flex items-center justify-between gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-[3px_3px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--paper-2)]/40 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]",
              masuk
                ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
            )}
          >
            {masuk ? (
              <ArrowDownLeft className="h-5 w-5" />
            ) : (
              <ArrowUpRight className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="text-[14px] sm:text-[15px] font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors line-clamp-2 break-words">
              {item.keterangan || "Tanpa keterangan"}
            </h3>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] font-semibold text-[var(--gray)]">
              {metaParts.length > 0 && (
                <span className="truncate max-w-full">
                  {metaParts.join(" · ")}
                </span>
              )}
              {item.bukti_path && (
                <>
                  {metaParts.length > 0 && <span aria-hidden="true">·</span>}
                  <span className="inline-flex items-center gap-0.5 font-extrabold text-[var(--ink)]/75 shrink-0">
                    <ImageIcon className="h-3 w-3" />
                    Nota
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span
            className={cn(
              "tabular text-[14.5px] sm:text-base font-black whitespace-nowrap",
              masuk ? "text-[var(--green)]" : "text-[var(--red)]",
            )}
          >
            {masuk ? "+" : "−"} {formatRupiah(item.nominal)}
          </span>
        </div>
      </article>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-2.5">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3.5 shadow-[3px_3px_0_var(--sh)]"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Skel className="h-10 w-10 shrink-0 rounded-[12px]" />
              <div className="space-y-2 flex-1 min-w-0">
                <Skel className="h-4 w-3/4 max-w-[260px]" />
                <Skel className="h-3 w-1/2 max-w-[180px]" />
              </div>
            </div>
            <Skel className="h-5 w-24 shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="rounded-[18px] border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] p-8 text-center text-sm font-bold text-[var(--tone-red-fg)]">
        Gagal memuat transaksi keuangan. Cek koneksi internet.
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-2.5">
        <Wallet className="mx-auto h-10 w-10 text-[var(--red)] opacity-75" />
        <div className="text-base font-extrabold">Belum ada transaksi</div>
        <p className="text-xs font-semibold text-[var(--gray)]">
          {hasFilters
            ? "Tidak ada transaksi yang cocok dengan filter saat ini."
            : "Tambahkan transaksi pertama untuk mulai mencatat keuangan OSIS."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {hasFilters && (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </Button>
          )}
          {canManage && (
            <Button size="sm" onClick={onCreate}>
              <Plus className="h-3.5 w-3.5" />
              Tambah Transaksi
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {useDayGrouping ? (
        <div className="agenda-list-wrap">
          {groupedByDate.map((group) => (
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
                    {group.items.length} transaksi
                  </span>
                </div>
              </div>
              <div className="space-y-2.5">
                {group.items.map(renderTransactionCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map(renderTransactionCard)}
        </div>
      )}

      {/* Sentinel Lazy Load */}
      {hasMore ? (
        <div ref={sentinelRef} className="pt-1 pb-2 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={triggerLoadMore}
            className="inline-flex items-center gap-2 rounded-full border-2 border-dashed border-[var(--bd)] bg-[var(--surface)] px-4 py-2 text-xs font-extrabold text-[var(--gray)] transition-colors hover:border-solid hover:bg-[var(--paper-2)] hover:text-[var(--ink)] disabled:opacity-75 cursor-pointer"
          >
            {loadingMore ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
                <span>Memuat transaksi lainnya...</span>
              </>
            ) : (
              <span className="tabular">
                Menampilkan {visibleItems.length} dari {items.length} · Scroll
                untuk muat lainnya
              </span>
            )}
          </button>
        </div>
      ) : (
        items.length > BATCH_SIZE && (
          <div className="pt-1 pb-2 text-center text-[11px] font-bold text-[var(--gray)] tabular">
            Semua {items.length} transaksi sudah ditampilkan
          </div>
        )
      )}
    </div>
  );
}
