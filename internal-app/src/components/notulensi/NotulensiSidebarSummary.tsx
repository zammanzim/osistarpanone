import {
  Ban,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Layers,
  ListChecks,
} from "lucide-react";
import type { NotulensiRow } from "@/api/notulensi";
import { cn } from "@/lib/utils";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fmtTanggalPendek,
  fmtWaktu,
  statusInfo,
  type NotulensiStats,
} from "./notulensi-helpers";

export interface NotulensiTerbaruCardProps {
  latestItem: NotulensiRow | null;
  onOpenNotulensi: (id: number) => void;
}

export function NotulensiTerbaruCard({
  latestItem,
  onOpenNotulensi,
}: NotulensiTerbaruCardProps) {
  const st = latestItem ? statusInfo(latestItem.status) : null;
  const waktu = latestItem
    ? fmtWaktu(latestItem.waktu_mulai, latestItem.waktu_selesai)
    : "-";
  const metaRingkas = latestItem
    ? [waktu !== "-" ? waktu : "", latestItem.lokasi]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <OsisPanel
      title="Notulensi Terbaru"
      icon={ClipboardList}
      iconTone="red"
      variant="amber"
      action={
        latestItem ? (
          <Badge variant="yellow">
            {fmtTanggalPendek(latestItem.tanggal)}
          </Badge>
        ) : undefined
      }
    >
      {latestItem ? (
        <div className="space-y-3.5">
          <div className="space-y-1">
            {(latestItem.divisi || st) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[var(--red)]">
                {latestItem.divisi && <span>{latestItem.divisi}</span>}
                {latestItem.divisi && st && (
                  <span className="text-[var(--gray)]">·</span>
                )}
                {st && <span className="text-[var(--ink)]">{st.shortLabel}</span>}
              </div>
            )}
            <div className="text-base font-black leading-snug">
              {latestItem.judul || "Tanpa Judul"}
            </div>
            <p className="line-clamp-2 text-xs font-medium text-[var(--gray)]">
              {metaRingkas ||
                latestItem.agenda_topik ||
                latestItem.keputusan ||
                "Klik buka untuk membaca notulensi lengkap."}
            </p>
          </div>
          <Button
            size="lg"
            className="w-full text-sm font-black"
            onClick={() => onOpenNotulensi(latestItem.id)}
          >
            <BookOpen className="h-4 w-4" />
            <span>Baca Notulensi Lengkap</span>
          </Button>
        </div>
      ) : (
        <p className="text-xs font-semibold text-[var(--gray)]">
          Belum ada notulensi terbaru.
        </p>
      )}
    </OsisPanel>
  );
}

export interface NotulensiSidebarSummaryProps {
  latestItem: NotulensiRow | null;
  stats: NotulensiStats;
  statusFilter: string;
  onSelectStatus: (status: string) => void;
  onOpenNotulensi: (id: number) => void;
}

export function NotulensiSidebarSummary({
  latestItem,
  stats,
  statusFilter,
  onSelectStatus,
  onOpenNotulensi,
}: NotulensiSidebarSummaryProps) {
  return (
    <aside className="osis-side">
      <div className="hidden min-[960px]:block">
        <NotulensiTerbaruCard
          latestItem={latestItem}
          onOpenNotulensi={onOpenNotulensi}
        />
      </div>

      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Total Rapat"
          value={stats.total}
          icon={ClipboardList}
          tone="yellow"
          active={statusFilter === ""}
          onClick={() => onSelectStatus("")}
        />
        <OsisStatCard
          label="Selesai"
          value={stats.selesai}
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          active={statusFilter === "selesai"}
          onClick={() =>
            onSelectStatus(statusFilter === "selesai" ? "" : "selesai")
          }
        />
        <OsisStatCard
          label="Belum TL"
          value={stats.belumTl}
          icon={ListChecks}
          tone="red"
          active={statusFilter === "belum_tindaklanjut"}
          onClick={() =>
            onSelectStatus(
              statusFilter === "belum_tindaklanjut" ? "" : "belum_tindaklanjut",
            )
          }
        />
        <OsisStatCard
          label="Rencana"
          value={stats.rencana}
          icon={Clock}
          tone="blue"
          surface="amber"
          active={statusFilter === "rencana"}
          onClick={() =>
            onSelectStatus(statusFilter === "rencana" ? "" : "rencana")
          }
        />
      </div>

      {/* Quick Filter Status */}
      <OsisPanel
        title="Status Rapat"
        icon={Layers}
        iconTone="yellow"
        contentClassName="space-y-1.5"
      >
        {(
          [
            {
              key: "",
              label: "Semua Notulensi",
              count: stats.total,
              icon: Layers,
            },
            {
              key: "selesai",
              label: "Selesai",
              count: stats.selesai,
              icon: CheckCircle2,
            },
            {
              key: "belum_tindaklanjut",
              label: "Belum Tindak Lanjut",
              count: stats.belumTl,
              icon: ListChecks,
            },
            {
              key: "rencana",
              label: "Rencana",
              count: stats.rencana,
              icon: Clock,
            },
            {
              key: "batal",
              label: "Batal",
              count: stats.batal,
              icon: Ban,
            },
          ] as const
        ).map((row) => {
          const Icon = row.icon;
          const active = statusFilter === row.key;
          return (
            <button
              key={row.key || "all"}
              type="button"
              onClick={() => onSelectStatus(row.key)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-extrabold transition-all cursor-pointer",
                active
                  ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                  : "border-transparent bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
              )}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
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

      {/* Tracker Tindak Lanjut Pending */}
      <OsisPanel
        title="Tugas Belum Selesai"
        subtitle="Tindak lanjut rapat yang masih berjalan"
        icon={ListChecks}
        iconTone="red"
        action={
          <Badge variant={stats.pendingTasks.length > 0 ? "default" : "green"}>
            {stats.pendingTasks.length}
          </Badge>
        }
        contentClassName="space-y-2"
      >
        {stats.pendingTasks.length === 0 ? (
          <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-3 text-center text-xs font-bold text-[var(--gray)]">
            Semua tindak lanjut sudah beres!
          </div>
        ) : (
          <>
            {stats.pendingTasks.slice(0, 5).map((entry, idx) => (
              <button
                key={`${entry.notulensiId}-${idx}`}
                type="button"
                onClick={() => onOpenNotulensi(entry.notulensiId)}
                className="flex w-full flex-col gap-1 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] p-2.5 text-left transition-all hover:border-[var(--bd)] hover:bg-[var(--paper-2)] cursor-pointer"
              >
                <div className="line-clamp-2 text-xs font-black text-[var(--ink)] leading-snug">
                  {entry.task.tugas || "-"}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold text-[var(--gray)]">
                  {entry.task.pic && (
                    <span className="truncate max-w-full">
                      PIC: {entry.task.pic}
                    </span>
                  )}
                  {entry.task.deadline && (
                    <span className="text-[var(--red)]">
                      · {fmtTanggalPendek(entry.task.deadline)}
                    </span>
                  )}
                </div>
                <div className="truncate text-[10px] font-extrabold text-[var(--red-dark)]">
                  ↳ {entry.notulensiJudul}
                </div>
              </button>
            ))}
            {stats.pendingTasks.length > 5 && (
              <div className="text-center text-[11px] font-bold text-[var(--gray)]">
                +{stats.pendingTasks.length - 5} tugas lainnya di arsip
              </div>
            )}
          </>
        )}
      </OsisPanel>
    </aside>
  );
}
