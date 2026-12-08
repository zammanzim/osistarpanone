import type * as React from "react";
import {
  CheckCircle2,
  Clock,
  Layers,
  Play,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import {
  PROGRAM_STATUS_OPTIONS,
  type ProgramStatus,
  type SekbidRow,
} from "@/api/program";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "./ProgramStatusUi";
import type { ProgramStats, ProgramStatusCounts } from "./program-helpers";

export interface ProgramSidebarSummaryProps {
  stats: ProgramStats;
  sekbidList: SekbidRow[];
  countBySekbid: Map<number, number>;
  countByStatus: ProgramStatusCounts;
  visibleCount: number;
  totalCount: number;
  filterSekbid: number | null;
  filterStatus: "" | ProgramStatus;
  hasFilters: boolean;
  onChangeSekbid: React.Dispatch<React.SetStateAction<number | null>>;
  onChangeStatus: React.Dispatch<React.SetStateAction<"" | ProgramStatus>>;
  onSwitchToMain: () => void;
  onResetFilters: () => void;
}

export function ProgramSidebarSummary({
  stats,
  sekbidList,
  countBySekbid,
  countByStatus,
  visibleCount,
  totalCount,
  filterSekbid,
  filterStatus,
  hasFilters,
  onChangeSekbid,
  onChangeStatus,
  onSwitchToMain,
  onResetFilters,
}: ProgramSidebarSummaryProps) {
  return (
    <aside className="osis-side">
      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Total Program"
          value={stats.total}
          sub={stats.batal > 0 ? `${stats.batal} dibatalkan` : "Semua aktif"}
          icon={Layers}
          tone="ink"
          active={filterStatus === ""}
          onClick={() => {
            onChangeStatus("");
            onSwitchToMain();
          }}
        />

        <OsisStatCard
          label="Berjalan"
          value={stats.berjalan}
          sub="Sedang dieksekusi"
          icon={Play}
          tone="blue"
          valueClassName="text-[var(--tone-blue-fg)]"
          active={filterStatus === "berjalan"}
          onClick={() => {
            onChangeStatus((cur) => (cur === "berjalan" ? "" : "berjalan"));
            onSwitchToMain();
          }}
        />

        <OsisStatCard
          label="Selesai"
          value={stats.selesai}
          sub="Terlaksana"
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          valueClassName="text-[var(--green)]"
          active={filterStatus === "selesai"}
          onClick={() => {
            onChangeStatus((cur) => (cur === "selesai" ? "" : "selesai"));
            onSwitchToMain();
          }}
        />

        <OsisStatCard
          label="Rencana"
          value={stats.rencana}
          sub="Terjadwal"
          icon={Clock}
          tone="yellow"
          active={filterStatus === "rencana"}
          onClick={() => {
            onChangeStatus((cur) => (cur === "rencana" ? "" : "rencana"));
            onSwitchToMain();
          }}
        />

        <OsisStatCard
          label="Rata-rata Progress"
          value={`${stats.avgProgress}%`}
          sub={
            <div className="mt-1">
              <ProgressBar value={stats.avgProgress} />
            </div>
          }
          icon={TrendingUp}
          tone="yellow"
          surface="amber"
          valueClassName="text-[var(--tone-amber-fg)]"
          className="col-span-2"
        />
      </div>

      {/* Sekbid & Status Filter Panel */}
      <OsisPanel
        title="Sekbid & Status Program"
        icon={Layers}
        iconTone="yellow"
        contentClassName="p-3.5 space-y-3"
        action={
          <div className="flex items-center gap-1.5">
            <Badge variant="dark" className="tabular">
              {visibleCount} / {totalCount}
            </Badge>
            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-[var(--red)]"
                onClick={onResetFilters}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        }
      >
        {/* Sekbid Pill Rail */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              onChangeSekbid(null);
              onSwitchToMain();
            }}
            className="shrink-0 cursor-pointer"
          >
            <Badge
              variant={filterSekbid === null ? "default" : "outline"}
              className="tabular"
            >
              Semua Sekbid ({totalCount})
            </Badge>
          </button>
          {sekbidList.map((sb) => {
            const count = countBySekbid.get(Number(sb.id)) || 0;
            return (
              <button
                key={sb.id}
                type="button"
                onClick={() => {
                  onChangeSekbid((prev) => (prev === sb.id ? null : sb.id));
                  onSwitchToMain();
                }}
                className="shrink-0 cursor-pointer"
              >
                <Badge
                  variant={filterSekbid === sb.id ? "yellow" : "outline"}
                  className="tabular"
                >
                  {sb.nama}
                  {count > 0 ? ` (${count})` : ""}
                </Badge>
              </button>
            );
          })}
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t-2 border-dashed border-[var(--line)] pt-2.5">
          <button
            type="button"
            onClick={() => {
              onChangeStatus("");
              onSwitchToMain();
            }}
            className="cursor-pointer"
          >
            <Badge
              variant={filterStatus === "" ? "dark" : "outline"}
              className="tabular"
            >
              Semua ({countByStatus.semua})
            </Badge>
          </button>
          {PROGRAM_STATUS_OPTIONS.map((opt) => {
            const active = filterStatus === opt.value;
            const cnt = countByStatus[opt.value];
            const activeVariant =
              opt.value === "selesai"
                ? "green"
                : opt.value === "batal"
                  ? "default"
                  : opt.value === "rencana"
                    ? "yellow"
                    : "dark";
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChangeStatus((cur) => (cur === opt.value ? "" : opt.value));
                  onSwitchToMain();
                }}
                className="cursor-pointer"
              >
                <Badge
                  variant={active ? activeVariant : "outline"}
                  className="tabular"
                >
                  {opt.label} ({cnt})
                </Badge>
              </button>
            );
          })}
        </div>
      </OsisPanel>
    </aside>
  );
}
