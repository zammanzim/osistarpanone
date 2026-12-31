import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Package,
  ShieldAlert,
} from "lucide-react";
import { fmtTanggalPendek } from "@/api/absensi";
import type { InventarisKondisi } from "@/api/inventaris";
import { cn } from "@/lib/utils";
import { OsisDonutChart } from "@/components/osis/OsisCharts";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import type {
  InventarisPinjamView,
  InventarisStats,
} from "./inventaris-helpers";

export interface InventarisSidebarSummaryProps {
  stats: InventarisStats;
  canManage: boolean;
  onJumpToPeminjaman: (filter: "dipinjam" | "terlambat") => void;
  onFilterKondisi: (k: InventarisKondisi) => void;
  onQuickReturn: (pv: InventarisPinjamView) => void;
}

export function InventarisSidebarSummary({
  stats,
  canManage,
  onJumpToPeminjaman,
  onFilterKondisi,
  onQuickReturn,
}: InventarisSidebarSummaryProps) {
  return (
    <aside className="osis-side space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <OsisStatCard
          label="Total Jenis"
          value={stats.totalJenis}
          sub={`${stats.totalUnit} total unit`}
          icon={Package}
          tone="blue"
        />
        <OsisStatCard
          label="Unit Tersedia"
          value={stats.unitTersedia}
          sub="Siap dipinjam"
          icon={CheckCircle2}
          tone="green"
          surface="mint"
        />
        <OsisStatCard
          label="Sedang Dipinjam"
          value={stats.pinjamAktifCount}
          sub={`${stats.unitDipinjam} unit keluar`}
          icon={ArrowLeftRight}
          tone="yellow"
          onClick={() => onJumpToPeminjaman("dipinjam")}
        />
        <OsisStatCard
          label="Terlambat"
          value={stats.terlambatCount}
          sub="Lewat jatuh tempo"
          icon={AlertTriangle}
          tone="red"
          onClick={() => onJumpToPeminjaman("terlambat")}
        />
      </div>

      {/* Peminjaman Aktif */}
      <OsisPanel
        title="Peminjaman Aktif"
        icon={ArrowLeftRight}
        iconTone="yellow"
      >
        {stats.activeLoansSorted.length === 0 ? (
          <p className="py-2 text-center text-xs font-semibold text-[var(--gray)]">
            Semua barang sedang berada di ruang OSIS.
          </p>
        ) : (
          <div className="space-y-2">
            {stats.activeLoansSorted.slice(0, 6).map((pv) => (
              <button
                key={pv.id}
                type="button"
                onClick={() => {
                  if (canManage) onQuickReturn(pv);
                  else onJumpToPeminjaman("dipinjam");
                }}
                className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-left transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-black text-[var(--ink)]">
                    {pv.barangNama} ({pv.jumlah})
                  </div>
                  <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                    {pv.peminjam_nama} · Tempo {fmtTanggalPendek(pv.jatuh_tempo)}
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border border-[var(--bd)] px-2 py-0.5 text-[9.5px] font-black uppercase",
                    pv.isTerlambat
                      ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                      : "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
                  )}
                >
                  {pv.isTerlambat ? `Telat ${pv.hariTelat}h` : "Aktif"}
                </span>
              </button>
            ))}
          </div>
        )}
      </OsisPanel>

      {/* Ringkasan Kondisi Aset */}
      <OsisPanel
        title="Kondisi Aset"
        icon={ShieldAlert}
        iconTone="ink"
      >
        <OsisDonutChart
          unitLabel="jenis"
          onSelect={(id) => {
            if (id) onFilterKondisi(id as InventarisKondisi);
          }}
          items={[
            {
              id: "baik",
              label: "Baik",
              value: stats.perKondisi.baik,
              color: "var(--green)",
            },
            {
              id: "rusak_ringan",
              label: "Rusak Ringan",
              value: stats.perKondisi.rusak_ringan,
              color: "#f59e0b",
            },
            {
              id: "rusak_berat",
              label: "Rusak Berat",
              value: stats.perKondisi.rusak_berat,
              color: "var(--red)",
            },
            {
              id: "hilang",
              label: "Hilang",
              value: stats.perKondisi.hilang,
              color: "var(--gray)",
            },
          ]}
        />
      </OsisPanel>
    </aside>
  );
}
