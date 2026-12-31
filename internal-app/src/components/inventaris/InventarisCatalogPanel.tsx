import {
  ArrowLeftRight,
  CheckCircle2,
  Package,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { fmtTanggalPendek } from "@/api/absensi";
import {
  INVENTARIS_KATEGORI,
  INVENTARIS_KONDISI_OPTIONS,
  type InventarisKondisi,
} from "@/api/inventaris";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  kondisiMeta,
  pinjamStatusMeta,
  type InventarisItemView,
  type InventarisPinjamView,
} from "./inventaris-helpers";

export type InventarisTab = "katalog" | "peminjaman";
export type PinjamFilterStatus =
  | "semua"
  | "dipinjam"
  | "terlambat"
  | "dikembalikan";
export type StokFilter = "semua" | "tersedia" | "habis";

export interface InventarisCatalogPanelProps {
  isLoading: boolean;
  canManage: boolean;
  tab: InventarisTab;
  onTabChange: (tab: InventarisTab) => void;
  barangCount: number;
  pinjamAktifCount: number;
  filteredBarang: InventarisItemView[];
  filteredPinjam: InventarisPinjamView[];
  q: string;
  onChangeQ: (v: string) => void;
  kategoriFilter: string;
  onChangeKategoriFilter: (v: string) => void;
  kondisiFilter: InventarisKondisi | "semua";
  onChangeKondisiFilter: (v: InventarisKondisi | "semua") => void;
  stokFilter: StokFilter;
  onChangeStokFilter: (v: StokFilter) => void;
  pinjamFilter: PinjamFilterStatus;
  onChangePinjamFilter: (v: PinjamFilterStatus) => void;
  hasFilters: boolean;
  onResetFilters: () => void;
  onOpenDetail: (item: InventarisItemView) => void;
  onOpenPinjam: (item?: InventarisItemView) => void;
  onOpenKembali: (pinjam: InventarisPinjamView) => void;
  onDeletePinjam: (pinjam: InventarisPinjamView) => void;
}

export function InventarisCatalogPanel({
  isLoading,
  canManage,
  tab,
  onTabChange,
  barangCount,
  pinjamAktifCount,
  filteredBarang,
  filteredPinjam,
  q,
  onChangeQ,
  kategoriFilter,
  onChangeKategoriFilter,
  kondisiFilter,
  onChangeKondisiFilter,
  stokFilter,
  onChangeStokFilter,
  pinjamFilter,
  onChangePinjamFilter,
  hasFilters,
  onResetFilters,
  onOpenDetail,
  onOpenPinjam,
  onOpenKembali,
  onDeletePinjam,
}: InventarisCatalogPanelProps) {
  const activeFilterCount =
    tab === "katalog"
      ? (kategoriFilter !== "semua" ? 1 : 0) +
        (kondisiFilter !== "semua" ? 1 : 0) +
        (stokFilter !== "semua" ? 1 : 0)
      : pinjamFilter !== "semua"
        ? 1
        : 0;

  return (
    <section className="osis-main space-y-3.5">
      {/* Tab Segmented */}
      <div className="grid grid-cols-2 gap-1 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1 shadow-[3.5px_3.5px_0_var(--sh)]">
        <button
          type="button"
          onClick={() => onTabChange("katalog")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-[11px] px-3 py-2 text-xs font-black transition-colors cursor-pointer",
            tab === "katalog"
              ? "bg-[var(--yellow)] text-[var(--on-yellow)] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]"
              : "text-[var(--gray)] hover:text-[var(--ink)]",
          )}
        >
          <Package className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
          <span className="truncate">Katalog Barang</span>
          <span className="tabular rounded-full bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-black text-[var(--ink)] border border-[var(--line)]">
            {barangCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange("peminjaman")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-[11px] px-3 py-2 text-xs font-black transition-colors cursor-pointer",
            tab === "peminjaman"
              ? "bg-[var(--yellow)] text-[var(--on-yellow)] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]"
              : "text-[var(--gray)] hover:text-[var(--ink)]",
          )}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
          <span className="truncate">Peminjaman</span>
          <span
            className={cn(
              "tabular rounded-full px-1.5 py-0.5 text-[10px] font-black border",
              pinjamAktifCount > 0
                ? "bg-[var(--red)] text-white border-[var(--bd)]"
                : "bg-[var(--paper-2)] text-[var(--ink)] border-[var(--line)]",
            )}
          >
            {pinjamAktifCount}
          </span>
        </button>
      </div>

      {/* Search & Filter */}
      <OsisSearchBar
        value={q}
        onChange={onChangeQ}
        placeholder={
          tab === "katalog"
            ? "Cari nama, kode, kategori, atau lokasi..."
            : "Cari peminjam, unit/ekskul, atau nama barang..."
        }
        filterTitle={
          tab === "katalog" ? "Filter Katalog Barang" : "Filter Peminjaman"
        }
        activeFilterCount={activeFilterCount}
        showReset={hasFilters}
        onReset={onResetFilters}
      >
        {tab === "katalog" ? (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                Kategori
              </label>
              <OsisDropdown
                value={kategoriFilter}
                onChange={onChangeKategoriFilter}
                searchable={false}
                options={[
                  { value: "semua", label: "Semua Kategori" },
                  ...INVENTARIS_KATEGORI.map((k) => ({ value: k, label: k })),
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                Kondisi
              </label>
              <OsisDropdown
                value={kondisiFilter}
                onChange={(v) =>
                  onChangeKondisiFilter(v as InventarisKondisi | "semua")
                }
                searchable={false}
                options={[
                  { value: "semua", label: "Semua Kondisi" },
                  ...INVENTARIS_KONDISI_OPTIONS.map((k) => ({
                    value: k.value,
                    label: k.label,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                Ketersediaan
              </label>
              <OsisDropdown
                value={stokFilter}
                onChange={(v) => onChangeStokFilter(v as StokFilter)}
                searchable={false}
                options={[
                  { value: "semua", label: "Semua Stok" },
                  { value: "tersedia", label: "Tersedia untuk Dipinjam" },
                  { value: "habis", label: "Dipinjam Habis / 0" },
                ]}
              />
            </div>
          </>
        ) : (
          <div className="space-y-1">
            <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
              Status Peminjaman
            </label>
            <OsisDropdown
              value={pinjamFilter}
              onChange={(v) => onChangePinjamFilter(v as PinjamFilterStatus)}
              searchable={false}
              options={[
                { value: "semua", label: "Semua Status" },
                { value: "dipinjam", label: "Sedang Dipinjam" },
                { value: "terlambat", label: "Terlambat" },
                { value: "dikembalikan", label: "Sudah Dikembalikan" },
              ]}
            />
          </div>
        )}
      </OsisSearchBar>

      {isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)]"
            >
              <Skel className="h-14 w-14 rounded-[12px] shrink-0" />
              <div className="flex-1 space-y-2 min-w-0">
                <Skel className="h-4 w-44 max-w-[70%]" />
                <Skel className="h-3 w-32" />
              </div>
              <Skel className="h-7 w-20 rounded-full shrink-0" />
            </div>
          ))}
        </div>
      ) : tab === "katalog" ? (
        filteredBarang.length === 0 ? (
          <div className="rounded-[20px] border-[3px] border-dashed border-[var(--bd)] bg-[var(--surface)] px-4 py-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
              <Package className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-black text-[var(--ink)]">
                {barangCount === 0
                  ? "Belum ada data barang inventaris"
                  : "Tidak ada barang yang cocok"}
              </p>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {barangCount === 0
                  ? "Tambahkan barang milik OSIS lewat tombol aksi di kanan bawah."
                  : "Coba ubah kata kunci pencarian atau reset filter."}
              </p>
            </div>
            {hasFilters && (
              <Button variant="yellow" size="sm" onClick={onResetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filter
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredBarang.map((item) => {
              const km = kondisiMeta(item.kondisi);
              const fotoUrl = item.foto_path ? getFoto(item.foto_path) : "";
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(item);
                    }
                  }}
                  className="nb-interactive-sm flex flex-col gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {fotoUrl ? (
                      <img
                        src={fotoUrl}
                        alt={item.nama}
                        loading="lazy"
                        className="h-14 w-14 shrink-0 rounded-[12px] border-2 border-[var(--bd)] object-cover bg-[var(--paper-2)]"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)]">
                        <Package className="h-6 w-6" strokeWidth={2.2} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-black text-[var(--ink)]">
                          {item.nama}
                        </span>
                        {item.kode && (
                          <Badge variant="outline" className="text-[9.5px]">
                            {item.kode}
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-[11.5px] font-bold text-[var(--gray)]">
                        {item.kategori} · {item.lokasi}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-black uppercase leading-none",
                            km.badgeClass,
                          )}
                        >
                          {km.label}
                        </span>
                        <span className="tabular rounded-md border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)]">
                          Tersedia: {item.tersedia} / {item.jumlah_total}
                        </span>
                        {item.sedangDipinjam > 0 && (
                          <span className="tabular rounded-md border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--tone-amber-fg)]">
                            Dipinjam {item.sedangDipinjam}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canManage && item.bisaDipinjam && (
                    <div className="shrink-0 sm:self-center">
                      <Button
                        type="button"
                        variant="yellow"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPinjam(item);
                        }}
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        Pinjam
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : filteredPinjam.length === 0 ? (
        <div className="rounded-[20px] border-[3px] border-dashed border-[var(--bd)] bg-[var(--surface)] px-4 py-10 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
            <ArrowLeftRight className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-black text-[var(--ink)]">
              Belum ada log peminjaman
            </p>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Catat peminjaman barang OSIS agar riwayat &amp; jatuh tempo selalu
              terpantau.
            </p>
          </div>
          {hasFilters && (
            <Button variant="yellow" size="sm" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredPinjam.map((pv) => {
            const sm = pinjamStatusMeta(pv);
            return (
              <div
                key={pv.id}
                className="flex flex-col gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-black text-[var(--ink)]">
                        {pv.barangNama}
                      </span>
                      <Badge variant="dark" className="tabular text-[10px]">
                        {pv.jumlah} unit
                      </Badge>
                    </div>
                    <p className="text-xs font-bold text-[var(--gray)]">
                      Peminjam:{" "}
                      <span className="font-black text-[var(--ink)]">
                        {pv.peminjam_nama}
                      </span>
                      {pv.peminjam_unit ? ` · ${pv.peminjam_unit}` : ""}
                      {pv.peminjam_kontak ? ` · ${pv.peminjam_kontak}` : ""}
                    </p>
                  </div>

                  <span
                    className={cn(
                      "shrink-0 rounded-full border-2 px-2.5 py-0.5 text-[10px] font-black uppercase shadow-[1.5px_1.5px_0_var(--sh)]",
                      sm.badgeClass,
                    )}
                  >
                    {sm.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2.5 text-[11px] font-bold text-[var(--gray)]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>Pinjam: {fmtTanggalPendek(pv.tanggal_pinjam)}</span>
                    <span
                      className={cn(
                        pv.isTerlambat &&
                          "font-black text-[var(--tone-red-fg)]",
                      )}
                    >
                      Tempo: {fmtTanggalPendek(pv.jatuh_tempo)}
                    </span>
                    {pv.tanggal_kembali && (
                      <span className="font-black text-[var(--tone-green-fg)]">
                        Kembali: {fmtTanggalPendek(pv.tanggal_kembali)}
                      </span>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1.5">
                      {pv.status === "dipinjam" && (
                        <Button
                          type="button"
                          variant="yellow"
                          size="sm"
                          onClick={() => onOpenKembali(pv)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Kembalikan
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Hapus riwayat peminjaman"
                        onClick={() => onDeletePinjam(pv)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--tone-red-fg)]" />
                      </Button>
                    </div>
                  )}
                </div>

                {(pv.keperluan || pv.catatan_kembali) && (
                  <div className="rounded-[10px] bg-[var(--paper)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--gray)] space-y-0.5">
                    {pv.keperluan && <div>Keperluan: {pv.keperluan}</div>}
                    {pv.catatan_kembali && (
                      <div>Catatan kembali: {pv.catatan_kembali}</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
