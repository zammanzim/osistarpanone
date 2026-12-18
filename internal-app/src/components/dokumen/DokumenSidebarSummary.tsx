import {
  CalendarDays,
  FileText,
  FolderOpen,
  HardDrive,
  Layers,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import {
  formatBytes,
  type DokumenArsipStats,
} from "./dokumen-helpers";

export interface DokumenSidebarSummaryProps {
  stats: DokumenArsipStats;
  divisiCounts: Array<{ label: string; count: number }>;
  tahunList: number[];
  divisiFilter: string;
  tahunFilter: string;
  hasFilters: boolean;
  onSelectDivisi: (divisi: string) => void;
  onSelectTahun: (tahun: string) => void;
  onResetFilters: () => void;
}

export function DokumenSidebarSummary({
  stats,
  divisiCounts,
  tahunList,
  divisiFilter,
  tahunFilter,
  hasFilters,
  onSelectDivisi,
  onSelectTahun,
  onResetFilters,
}: DokumenSidebarSummaryProps) {
  return (
    <aside className="osis-side">
      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Total Acara"
          value={stats.totalAcara}
          sub="Grup arsip acara"
          icon={CalendarDays}
          tone="red"
        />

        <OsisStatCard
          label="Total Dokumen"
          value={stats.totalDokumen}
          sub="Tersimpan di arsip"
          icon={FolderOpen}
          tone="yellow"
          surface="amber"
          valueClassName="text-[var(--tone-amber-fg)]"
        />

        <OsisStatCard
          label="Acara Tahun Ini"
          value={stats.tahunIni}
          sub={`Tahun ${new Date().getFullYear()}`}
          icon={Sparkles}
          tone="green"
          surface="mint"
          valueClassName="text-[var(--green)]"
        />

        <OsisStatCard
          label="Tanpa Acara"
          value={stats.dokumenLepas}
          sub="Belum dikaitkan"
          icon={FileText}
          tone="blue"
        />

        <OsisStatCard
          label="Ukuran Arsip"
          value={formatBytes(stats.totalBytes)}
          sub={`${stats.totalDokumen} file dokumen tersimpan`}
          icon={HardDrive}
          tone="ink"
          className="col-span-2"
          valueClassName="text-base sm:text-lg"
        />
      </div>

      <OsisPanel
        title="Divisi Acara"
        icon={Layers}
        iconTone="yellow"
        action={
          hasFilters ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
              onClick={onResetFilters}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          ) : undefined
        }
        contentClassName="space-y-1.5"
      >
        <button
          type="button"
          onClick={() => onSelectDivisi("")}
          className={cn(
            "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-extrabold transition-all cursor-pointer",
            divisiFilter === ""
              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
              : "border-transparent bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
          )}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
            <span className="truncate">Semua Divisi</span>
          </span>
          <span
            className={cn(
              "tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-black",
              divisiFilter === ""
                ? "bg-[var(--inv-bg)] text-[var(--inv-fg)]"
                : "bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)]",
            )}
          >
            {stats.totalAcara}
          </span>
        </button>

        {divisiCounts.map((row) => {
          const active = divisiFilter === row.label;
          return (
            <button
              key={row.label}
              type="button"
              onClick={() => onSelectDivisi(active ? "" : row.label)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-extrabold transition-all cursor-pointer",
                active
                  ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                  : "border-transparent bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
              )}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                <span className="truncate">{row.label}</span>
              </span>
              <span
                className={cn(
                  "tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-black",
                  active
                    ? "bg-[var(--inv-bg)] text-[var(--inv-fg)]"
                    : "bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)]",
                )}
              >
                {row.count}
              </span>
            </button>
          );
        })}
      </OsisPanel>

      {tahunList.length > 1 && (
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] pb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
              Arsip Tahun
            </span>
            {tahunFilter && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] cursor-pointer hover:underline"
                onClick={() => onSelectTahun("")}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Semua</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectTahun("")}
              className="cursor-pointer"
            >
              <Badge variant={tahunFilter === "" ? "default" : "outline"}>
                Semua
              </Badge>
            </button>
            {tahunList.map((yr) => {
              const val = String(yr);
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => onSelectTahun(tahunFilter === val ? "" : val)}
                  className="cursor-pointer"
                >
                  <Badge
                    variant={tahunFilter === val ? "yellow" : "outline"}
                    className="tabular"
                  >
                    {val}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
