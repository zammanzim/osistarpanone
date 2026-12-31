import {
  AlertTriangle,
  Award,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Coins,
  FileText,
  Info,
  Lightbulb,
  Printer,
} from "lucide-react";
import type { RaporThresholds } from "@/api/rapor";
import { cn } from "@/lib/utils";
import { OsisDonutChart } from "@/components/osis/OsisCharts";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Button } from "@/components/ui/button";
import {
  RAPOR_WEIGHTS,
  type RaporGlobalStats,
  type RaporMemberSummary,
  type RaporStatus,
} from "./rapor-helpers";

export interface RaporSidebarSummaryProps {
  canViewAll: boolean;
  hanyaSaya: boolean;
  stats: RaporGlobalStats;
  thresholds: RaporThresholds;
  selfMember: RaporMemberSummary | null;
  statusFilter: RaporStatus | "semua";
  onClickStatusFilter: (s: RaporStatus | "semua") => void;
  onOpenDetail: (member: RaporMemberSummary) => void;
  onPrintRekap: () => void;
  onPrintSingle: (member: RaporMemberSummary) => void;
}

export function RaporSidebarSummary({
  canViewAll,
  hanyaSaya,
  stats,
  thresholds,
  selfMember,
  statusFilter,
  onClickStatusFilter,
  onOpenDetail,
  onPrintRekap,
  onPrintSingle,
}: RaporSidebarSummaryProps) {
  const showGlobal = canViewAll && !hanyaSaya;

  if (!showGlobal) {
    const tips: string[] = [];
    if (selfMember) {
      if (selfMember.rutin.total > 0 && (selfMember.rutin.hadirPct ?? 0) < 80) {
        tips.push(
          "Tingkatkan kehadiran rapat rutin agar skor pilar terbesar (35%) naik signifikan.",
        );
      }
      if (selfMember.kasProg && selfMember.kasProg.tunggakanMinggu > 0) {
        tips.push(
          `Ada ${selfMember.kasProg.tunggakanMinggu} minggu uang kas belum lunas — cicil lewat bendahara.`,
        );
      }
      if (selfMember.kontribusiTotal === 0) {
        tips.push(
          "Unggah dokumentasi kegiatan di menu Agenda atau bantu catat Notulensi rapat.",
        );
      }
      if (tips.length === 0) {
        tips.push(
          "Performa kamu sudah konsisten! Pertahankan kehadiran dan bantu rekan sekbid lain.",
        );
      }
    }

    return (
      <aside className="osis-side space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <OsisStatCard
            label="Skor Pribadi"
            value={selfMember?.skor !== null && selfMember?.skor !== undefined ? selfMember.skor : "—"}
            sub="Skala 0–100"
            icon={Award}
            tone="yellow"
          />
          <OsisStatCard
            label="Hadir Rutin"
            value={
              selfMember?.rutin.hadirPct !== null &&
              selfMember?.rutin.hadirPct !== undefined
                ? `${selfMember.rutin.hadirPct}%`
                : "—"
            }
            sub={selfMember ? `${selfMember.rutin.total} sesi` : "Belum ada"}
            icon={CalendarCheck}
            tone="blue"
          />
          <OsisStatCard
            label="Uang Kas"
            value={
              selfMember?.kasSkor !== null && selfMember?.kasSkor !== undefined
                ? `${selfMember.kasSkor}%`
                : "—"
            }
            sub={
              selfMember?.kasProg
                ? `${selfMember.kasProg.lunasKini}/${selfMember.kasProg.aktifKini} mgg`
                : "Belum aktif"
            }
            icon={Coins}
            tone="green"
          />
          <OsisStatCard
            label="Kontribusi"
            value={selfMember ? selfMember.kontribusiTotal : 0}
            sub="Agenda & notulensi"
            icon={FileText}
            tone="purple"
          />
        </div>

        {tips.length > 0 && (
          <OsisPanel
            title="Tips Menjaga Keaktifan"
            icon={Lightbulb}
            iconTone="yellow"
          >
            <ul className="space-y-2 text-xs font-semibold leading-relaxed text-[var(--ink)]">
              {tips.map((t, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--red)]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </OsisPanel>
        )}

        <CaraHitungPanel thresholds={thresholds} />

        {selfMember && (
          <Button
            variant="yellow"
            className="w-full print:hidden"
            onClick={() => onPrintSingle(selfMember)}
          >
            <Printer className="h-4 w-4" />
            Cetak Rapor Saya
          </Button>
        )}
      </aside>
    );
  }

  return (
    <aside className="osis-side space-y-4">
      {/* Grid KPI Ringkasan BPH */}
      <div className="grid grid-cols-2 gap-3">
        <OsisStatCard
          label="Rata-rata Skor"
          value={stats.avgSkor !== null ? stats.avgSkor : "—"}
          sub={`${stats.dinilai}/${stats.total} dinilai`}
          icon={Award}
          tone="yellow"
        />
        <OsisStatCard
          label="Status Aktif"
          value={stats.aktif}
          sub={`Skor ≥ ${thresholds.minAktif}`}
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          active={statusFilter === "aktif"}
          onClick={() =>
            onClickStatusFilter(statusFilter === "aktif" ? "semua" : "aktif")
          }
        />
        <OsisStatCard
          label="Perlu Perhatian"
          value={stats.perhatian}
          sub={`Skor < ${thresholds.minCukup}`}
          icon={AlertTriangle}
          tone="red"
          active={statusFilter === "perhatian"}
          onClick={() =>
            onClickStatusFilter(
              statusFilter === "perhatian" ? "semua" : "perhatian",
            )
          }
        />
        <OsisStatCard
          label="Rata-rata Kas"
          value={stats.avgKasPersen !== null ? `${stats.avgKasPersen}%` : "—"}
          sub="Kepatuhan iuran"
          icon={Coins}
          tone="blue"
        />
      </div>

      {/* Distribusi Status */}
      <OsisPanel
        title="Distribusi Status"
        icon={BarChart3}
        iconTone="blue"
      >
        <div className="space-y-3">
          <OsisDonutChart
            unitLabel="pengurus"
            activeId={
              statusFilter === "aktif" ||
              statusFilter === "cukup" ||
              statusFilter === "perhatian"
                ? statusFilter
                : null
            }
            onSelect={(id) =>
              onClickStatusFilter((id as RaporStatus | null) || "semua")
            }
            items={[
              {
                id: "aktif",
                label: `Aktif (${thresholds.minAktif}+)`,
                value: stats.aktif,
                color: "var(--green)",
              },
              {
                id: "cukup",
                label: `Cukup (${thresholds.minCukup}–${thresholds.minAktif - 1})`,
                value: stats.cukup,
                color: "#f59e0b",
              },
              {
                id: "perhatian",
                label: `Perhatian (<${thresholds.minCukup})`,
                value: stats.perhatian,
                color: "var(--red)",
              },
            ]}
          />
          {stats.kosong > 0 && (
            <p className="text-[11px] font-semibold text-[var(--gray)] text-center">
              {stats.kosong} pengurus belum punya data pada periode ini.
            </p>
          )}
        </div>
      </OsisPanel>

      {/* Daftar Follow-Up BPH */}
      <OsisPanel
        title="Perlu Follow-Up"
        icon={AlertTriangle}
        iconTone="red"
      >
        {stats.perluPerhatianList.length === 0 ? (
          <p className="py-2 text-xs font-semibold text-[var(--gray)] text-center">
            Semua pengurus berada dalam kondisi baik pada periode ini.
          </p>
        ) : (
          <div className="space-y-2">
            {stats.perluPerhatianList.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => onOpenDetail(m)}
                className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-left transition-colors hover:border-[var(--bd)] hover:bg-[var(--tone-red-bg)]/40 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-black text-[var(--ink)]">
                    {m.nama}
                  </div>
                  <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                    {m.catatan.find((c) => c.tone === "red" || c.tone === "amber")
                      ?.teks || `Skor ${m.skor ?? "—"}`}
                  </div>
                </div>
                <span
                  className={cn(
                    "tabular shrink-0 rounded-full border border-[var(--bd)] px-2 py-0.5 text-[10.5px] font-black",
                    m.status === "perhatian"
                      ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                      : "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
                  )}
                >
                  {m.skor ?? "—"}
                </span>
              </button>
            ))}
          </div>
        )}
      </OsisPanel>

      <CaraHitungPanel thresholds={thresholds} />

      <Button
        variant="yellow"
        className="w-full print:hidden"
        onClick={onPrintRekap}
      >
        <Printer className="h-4 w-4" />
        Cetak Rekap Rapor
      </Button>
    </aside>
  );
}

function CaraHitungPanel({ thresholds }: { thresholds: RaporThresholds }) {
  return (
    <OsisPanel title="Cara Hitung Skor" icon={Info} iconTone="ink">
      <div className="space-y-2 text-[11.5px] font-semibold leading-relaxed text-[var(--gray)]">
        <div className="grid grid-cols-2 gap-1.5 font-extrabold text-[var(--ink)]">
          <span className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2 py-1">
            Rutin: {RAPOR_WEIGHTS.rutin}%
          </span>
          <span className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2 py-1">
            Kegiatan: {RAPOR_WEIGHTS.kegiatan}%
          </span>
          <span className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2 py-1">
            Uang Kas: {RAPOR_WEIGHTS.kas}%
          </span>
          <span className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2 py-1">
            Kontribusi: {RAPOR_WEIGHTS.kontribusi}%
          </span>
        </div>
        <p>
          Ambang saat ini:{" "}
          <span className="font-black text-[var(--tone-green-fg)]">
            Aktif ≥ {thresholds.minAktif}
          </span>
          ,{" "}
          <span className="font-black text-[var(--tone-amber-fg)]">
            Cukup {thresholds.minCukup}–{Math.max(thresholds.minCukup, thresholds.minAktif - 1)}
          </span>
          ,{" "}
          <span className="font-black text-[var(--tone-red-fg)]">
            Perhatian &lt; {thresholds.minCukup}
          </span>
          . Absensi dihitung{" "}
          <span className="font-black text-[var(--ink)]">Hadir = 1</span>,{" "}
          <span className="font-black text-[var(--ink)]">Izin/Sakit = 0,5</span>,{" "}
          <span className="font-black text-[var(--ink)]">Alpha = 0</span>. Pilar yang
          belum ada datanya otomatis tidak mengurangi nilai. Tidak ada ranking
          publik agar fokus tetap pada pembinaan.
        </p>
      </div>
    </OsisPanel>
  );
}
