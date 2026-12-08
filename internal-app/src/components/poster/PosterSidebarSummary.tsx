import {
  CalendarCheck,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import type { PosterStats } from "./poster-helpers";

export interface PosterSidebarSummaryProps {
  stats: PosterStats;
  tahunList: string[];
  filterTahun: string;
  hasFilters: boolean;
  onSelectTahun: (tahun: string) => void;
  onResetFilters: () => void;
}

export function PosterSidebarSummary({
  stats,
  tahunList,
  filterTahun,
  hasFilters,
  onSelectTahun,
  onResetFilters,
}: PosterSidebarSummaryProps) {
  return (
    <aside className="osis-side">
      <div className="osis-side-stats grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <OsisStatCard
          label="Total Poster"
          value={stats.total}
          sub="Tersimpan di arsip"
          icon={ImageIcon}
          tone="red"
        />

        <OsisStatCard
          label="Tahun Ini"
          value={stats.tahunIni}
          sub={`Tahun ${new Date().getFullYear()}`}
          icon={CalendarCheck}
          tone="yellow"
          surface="amber"
          valueClassName="text-[var(--tone-amber-fg)]"
        />

        <OsisStatCard
          label="Bulan Ini"
          value={stats.bulanIni}
          sub="Publikasi terbaru"
          icon={Sparkles}
          tone="green"
          surface="mint"
          valueClassName="text-[var(--green)]"
          className="col-span-2 sm:col-span-1 min-[960px]:col-span-2"
        />
      </div>

      {tahunList.length > 1 && (
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] pb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
              Arsip Tahun
            </span>
            {hasFilters && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] cursor-pointer hover:underline"
                onClick={onResetFilters}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectTahun("")}
              className="cursor-pointer"
            >
              <Badge variant={filterTahun === "" ? "default" : "outline"}>
                Semua Tahun
              </Badge>
            </button>
            {tahunList.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => onSelectTahun(filterTahun === yr ? "" : yr)}
                className="cursor-pointer"
              >
                <Badge
                  variant={filterTahun === yr ? "yellow" : "outline"}
                  className="tabular"
                >
                  {yr}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
