import { Globe, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOsisTabGlider } from "@/components/osis/OsisKit";
import type { DashboardStats } from "./dashboard-stats";
import { AbsensiCard, AgendaCard } from "./DashboardPreferensiAktivitasCards";
import { TabunganCard, UangKasCard } from "./DashboardPreferensiKeuanganCards";

export interface DashboardPreferensiSectionProps {
  prefScope: "pribadi" | "global";
  onChangePrefScope: (scope: "pribadi" | "global") => void;
  angkatanNama?: string | null;
  dashboardStats: DashboardStats;
}

export function DashboardPreferensiSection({
  prefScope,
  onChangePrefScope,
  angkatanNama,
  dashboardStats,
}: DashboardPreferensiSectionProps) {
  const isGlobal = prefScope === "global";
  const { containerRef: tabsRef, gliderRef } = useOsisTabGlider(prefScope);
  const tabView = isGlobal
    ? dashboardStats.tabungan.global
    : dashboardStats.tabungan.pribadi;

  return (
    <section className="min-w-0 border-t-2 border-dashed border-[var(--line)] pt-8 space-y-5">
      {/* Header + Pill Tab Pribadi / Global */}
      <div className="flex flex-wrap items-end justify-between gap-3.5">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
            {isGlobal ? (
              <Globe className="h-3.5 w-3.5" strokeWidth={2.6} />
            ) : (
              <User className="h-3.5 w-3.5" strokeWidth={2.6} />
            )}
            <span>{isGlobal ? "Preferensi Global" : "Preferensi Pribadi"}</span>
          </div>
          <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-[-0.025em] leading-none">
            Preferensi{" "}
            <span className="text-[var(--red)]">
              {isGlobal ? "Global" : "Saya"}
            </span>
          </h2>
          <p className="mt-1.5 text-xs font-semibold text-[var(--gray)]">
            {isGlobal
              ? `Ringkasan tabungan, uang kas, agenda, dan absensi rutin seluruh pengurus${angkatanNama ? ` · ${angkatanNama}` : ""}.`
              : `Tabungan, uang kas, agenda, dan absensi rutin khusus akunmu${angkatanNama ? ` · ${angkatanNama}` : ""}.`}
          </p>
        </div>

        <div
          ref={tabsRef}
          role="tablist"
          aria-label="Mode Preferensi"
          className="relative inline-flex shrink-0 items-center gap-1 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1 shadow-[3px_3px_0_var(--sh)]"
        >
          <span
            ref={gliderRef}
            className={cn(
              "osis-tab-glider is-flex is-pill",
              isGlobal && "is-dark",
            )}
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
          <button
            type="button"
            role="tab"
            aria-selected={!isGlobal}
            onClick={() => onChangePrefScope("pribadi")}
            className={cn(
              "relative z-10 inline-flex items-center gap-1.5 rounded-full border-2 border-transparent px-3.5 py-1.5 text-xs font-black transition-colors cursor-pointer",
              !isGlobal
                ? "text-[var(--on-yellow)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <User className="h-3.5 w-3.5" strokeWidth={2.6} />
            <span>Pribadi</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isGlobal}
            onClick={() => onChangePrefScope("global")}
            className={cn(
              "relative z-10 inline-flex items-center gap-1.5 rounded-full border-2 border-transparent px-3.5 py-1.5 text-xs font-black transition-colors cursor-pointer",
              isGlobal
                ? "text-[var(--yellow)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <Globe className="h-3.5 w-3.5" strokeWidth={2.6} />
            <span>Global</span>
          </button>
        </div>
      </div>

      {/* 4 Bento Feature Cards: Tabungan, Uang Kas, Agenda, Absensi Rutin */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 min-w-0">
        <TabunganCard isGlobal={isGlobal} tabView={tabView} />
        <UangKasCard isGlobal={isGlobal} kasCfg={dashboardStats.uangKas} />
        <AgendaCard isGlobal={isGlobal} agenda={dashboardStats.agenda} />
        <AbsensiCard isGlobal={isGlobal} absAll={dashboardStats.absensi} />
      </div>
    </section>
  );
}
