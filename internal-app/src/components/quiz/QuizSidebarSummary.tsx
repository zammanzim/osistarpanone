import {
  CheckCircle2,
  ClipboardPen,
  Clock,
  Globe,
  Hourglass,
  Layers,
  Play,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { cn } from "@/lib/utils";

export type QuizSayaFilter = "" | "belum" | "sudah" | "koreksi" | "publik";

export interface QuizSidebarStats {
  total: number;
  aktif: number;
  selesai: number;
  belum: number;
  koreksi: number;
  publik: number;
  pendingGradeTotal: number;
}

interface QuizSidebarSummaryProps {
  stats: QuizSidebarStats;
  sayaFilter: QuizSayaFilter;
  canManage: boolean;
  onSelectFilter: (next: QuizSayaFilter) => void;
}

export function QuizSidebarSummary({
  stats,
  sayaFilter,
  canManage,
  onSelectFilter,
}: QuizSidebarSummaryProps) {
  const pills: Array<{
    key: QuizSayaFilter;
    label: string;
    count: number;
    icon: typeof Layers;
  }> = [
    { key: "", label: "Semua Quiz", count: stats.total, icon: Layers },
    { key: "belum", label: "Belum Dikerjakan", count: stats.belum, icon: Play },
    {
      key: "sudah",
      label: "Sudah Selesai",
      count: stats.selesai,
      icon: CheckCircle2,
    },
    {
      key: "koreksi",
      label: "Menunggu Koreksi",
      count: stats.koreksi,
      icon: Clock,
    },
    ...(canManage
      ? [
          {
            key: "publik" as const,
            label: "Link Publik Aktif",
            count: stats.publik,
            icon: Globe,
          },
        ]
      : []),
  ];

  return (
    <aside className="osis-side space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <OsisStatCard
          label="Total Quiz"
          value={stats.total}
          icon={ClipboardPen}
          tone="purple"
          active={sayaFilter === ""}
          onClick={() => onSelectFilter("")}
        />
        <OsisStatCard
          label="Quiz Aktif"
          value={stats.aktif}
          icon={Zap}
          tone="yellow"
          surface="amber"
        />
        <OsisStatCard
          label="Sudah Selesai"
          value={stats.selesai}
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          active={sayaFilter === "sudah"}
          onClick={() => onSelectFilter("sudah")}
        />
        <OsisStatCard
          label={canManage && stats.pendingGradeTotal > 0 ? "Perlu Koreksi" : "Belum Dikerjakan"}
          value={canManage && stats.pendingGradeTotal > 0 ? stats.pendingGradeTotal : stats.belum}
          sub={
            canManage && stats.pendingGradeTotal > 0
              ? "Jawaban essay masuk"
              : undefined
          }
          icon={Hourglass}
          tone={canManage && stats.pendingGradeTotal > 0 ? "red" : "blue"}
          active={sayaFilter === "belum"}
          onClick={() => onSelectFilter("belum")}
        />
      </div>

      <OsisPanel
        title="Filter Cepat"
        icon={SlidersHorizontal}
        iconTone="yellow"
        contentClassName="p-2.5 sm:p-3"
      >
        <div className="space-y-1.5">
          {pills.map((p) => {
            const Icon = p.icon;
            const active = sayaFilter === p.key;
            return (
              <button
                key={p.key || "all"}
                type="button"
                onClick={() => onSelectFilter(p.key)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left text-xs font-extrabold transition-all cursor-pointer",
                  active
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-transparent bg-transparent text-[var(--ink)] hover:border-[var(--line)] hover:bg-[var(--paper-2)]",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                  <span className="truncate">{p.label}</span>
                </span>
                <span
                  className={cn(
                    "tabular inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-black",
                    active
                      ? "bg-[var(--inv-bg)] text-[var(--inv-fg)]"
                      : "bg-[var(--paper-2)] text-[var(--gray)] border border-[var(--line)]",
                  )}
                >
                  {p.count}
                </span>
              </button>
            );
          })}
        </div>
      </OsisPanel>
    </aside>
  );
}
