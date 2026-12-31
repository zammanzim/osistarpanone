import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Globe,
  MapPin,
  Rocket,
  User,
  Users,
} from "lucide-react";
import { preloadRoute } from "@/lib/route-preload";
import { cn } from "@/lib/utils";
import { useOsisTabGlider } from "@/components/osis/OsisKit";
import { Button } from "@/components/ui/button";
import { fmtShortDate } from "./dashboard-helpers";
import type { DashboardStats } from "./dashboard-stats";

export interface DashboardProkerSectionProps {
  prokerScope: "sekbid" | "global";
  onSelectProkerScope: (scope: "sekbid" | "global") => void;
  proker: DashboardStats["proker"];
}

function statusMeta(st: string) {
  if (st === "selesai") {
    return {
      label: "Selesai",
      badge: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      bar: "bg-[var(--green)]",
    };
  }
  if (st === "berjalan") {
    return {
      label: "Berjalan",
      badge: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
      bar: "bg-[var(--yellow)]",
    };
  }
  if (st === "batal") {
    return {
      label: "Batal",
      badge: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
      bar: "bg-[var(--red)]",
    };
  }
  return {
    label: "Rencana",
    badge: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
    bar: "bg-[var(--tone-blue-fg)]",
  };
}

export function DashboardProkerSection({
  prokerScope,
  onSelectProkerScope,
  proker,
}: DashboardProkerSectionProps) {
  const isGlobalProker = prokerScope === "global";
  const { containerRef: tabsRef, gliderRef } = useOsisTabGlider(prokerScope);
  const pkView = isGlobalProker ? proker.global : proker.sekbid;

  return (
    <section className="min-w-0 border-t-2 border-dashed border-[var(--line)] pt-8 space-y-5">
      {/* Header Proker + Pill Tab Sekbid / Global */}
      <div className="flex flex-wrap items-end justify-between gap-3.5">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
            <Rocket className="h-3.5 w-3.5" strokeWidth={2.6} />
            <span>{isGlobalProker ? "Proker Global" : "Proker Sekbid"}</span>
          </div>
          <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-[-0.025em] leading-none">
            Proker{" "}
            <span className="text-[var(--red)]">
              {isGlobalProker ? "Global" : proker.namaSekbidSaya || "Saya"}
            </span>
          </h2>
          <p className="mt-1.5 text-xs font-semibold text-[var(--gray)]">
            {isGlobalProker
              ? "Pantauan progres seluruh program kerja lintas sekbid angkatan aktif."
              : proker.hasSekbid
                ? `Program kerja ${proker.namaSekbidSaya || "sekbidmu"} dan proker yang kamu pegang sebagai PJ.`
                : "Program kerja dengan kamu sebagai penanggung jawab (PJ)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            ref={tabsRef}
            role="tablist"
            aria-label="Mode Proker"
            className="relative inline-flex items-center gap-1 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1 shadow-[3px_3px_0_var(--sh)]"
          >
            <span
              ref={gliderRef}
              className={cn(
                "osis-tab-glider is-flex is-pill",
                isGlobalProker && "is-dark",
              )}
              style={{ opacity: 0 }}
              aria-hidden="true"
            />
            <button
              type="button"
              role="tab"
              aria-selected={!isGlobalProker}
              onClick={() => onSelectProkerScope("sekbid")}
              className={cn(
                "relative z-10 inline-flex items-center gap-1.5 rounded-full border-2 border-transparent px-3.5 py-1.5 text-xs font-black transition-colors cursor-pointer",
                !isGlobalProker
                  ? "text-[var(--on-yellow)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
            >
              <Users className="h-3.5 w-3.5" strokeWidth={2.6} />
              <span>Sekbid Saya</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isGlobalProker}
              onClick={() => onSelectProkerScope("global")}
              className={cn(
                "relative z-10 inline-flex items-center gap-1.5 rounded-full border-2 border-transparent px-3.5 py-1.5 text-xs font-black transition-colors cursor-pointer",
                isGlobalProker
                  ? "text-[var(--yellow)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
            >
              <Globe className="h-3.5 w-3.5" strokeWidth={2.6} />
              <span>Global</span>
            </button>
          </div>

          <Link
            to="/program-bulanan"
            onMouseEnter={() => preloadRoute("/program-bulanan")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] nb-interactive-sm cursor-pointer"
          >
            <span>Semua</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Panel Proker Utama */}
      <div className="min-w-0 overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
        <div className="osis-stripe" aria-hidden="true" />

        {/* Ringkasan Rata-rata Progres + 4 Kotak Status Warna */}
        <div className="grid grid-cols-1 gap-4 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-4 sm:p-5 lg:grid-cols-12 lg:items-center min-w-0">
          <div className="space-y-2 lg:col-span-5 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                Rata-rata Progres
              </span>
              <span className="tabular text-2xl sm:text-[1.75rem] font-black leading-none text-[var(--ink)]">
                {pkView.avgProgress}%
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[inset_0_1px_0_rgba(0,0,0,0.06)]">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  pkView.avgProgress >= 80
                    ? "bg-[var(--green)]"
                    : pkView.avgProgress >= 40
                      ? "bg-[var(--yellow)]"
                      : "bg-[var(--red)]",
                )}
                style={{ width: `${pkView.avgProgress}%` }}
              />
            </div>
            <div className="text-[11px] font-bold text-[var(--gray)]">
              {pkView.total > 0
                ? `${pkView.selesai} selesai · ${pkView.berjalan} sedang jalan · ${pkView.rencana} rencana`
                : "Belum ada proker di cakupan ini"}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-2.5 lg:col-span-7 min-w-0">
            <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
              <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--ink)]">
                {pkView.total}
              </b>
              <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--gray)]">
                Total
              </span>
            </div>
            <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
              <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--tone-amber-fg)]">
                {pkView.berjalan}
              </b>
              <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--tone-amber-fg)]">
                Jalan
              </span>
            </div>
            <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
              <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--tone-green-fg)]">
                {pkView.selesai}
              </b>
              <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--tone-green-fg)]">
                Selesai
              </span>
            </div>
            <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
              <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--tone-blue-fg)]">
                {pkView.rencana}
              </b>
              <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--tone-blue-fg)]">
                Rencana
              </span>
            </div>
          </div>
        </div>

        {/* Mission Cards Proker */}
        <div className="p-4 sm:p-5 min-w-0">
          {pkView.items.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 min-w-0">
              {pkView.items.map((p) => {
                const st = statusMeta(p.status);
                const pctVal = Math.min(
                  100,
                  Math.max(0, Number(p.progress || 0)),
                );
                const targetPath =
                  p.tipe === "tahunan" ? "/program-tahunan" : "/program-bulanan";

                return (
                  <Link
                    key={p.id}
                    to={targetPath}
                    onMouseEnter={() => preloadRoute(targetPath)}
                    className="group flex min-w-0 flex-col justify-between gap-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 sm:p-4 shadow-[3px_3px_0_var(--sh)] nb-interactive-sm"
                  >
                    <div className="space-y-2 min-w-0">
                      {/* Badges baris atas */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span
                            className={cn(
                              "rounded-full border-[1.5px] border-[var(--bd)] px-2 py-0.5 text-[10px] font-black uppercase leading-none",
                              st.badge,
                            )}
                          >
                            {st.label}
                          </span>
                          <span className="rounded-full border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-extrabold uppercase leading-none text-[var(--gray)]">
                            {p.tipe === "tahunan" ? "Tahunan" : "Bulanan"}
                          </span>
                          {isGlobalProker && (
                            <span className="max-w-[140px] truncate rounded-full border-[1.5px] border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-extrabold leading-none text-[var(--ink)]">
                              {p.sekbidNama}
                            </span>
                          )}
                          {p.isPj && (
                            <span className="rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10px] font-black uppercase leading-none text-[var(--on-yellow)]">
                              PJ Kamu
                            </span>
                          )}
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                      </div>

                      {/* Nama Proker */}
                      <div className="truncate text-sm sm:text-[15px] font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                        {p.nama}
                      </div>

                      {/* Metadata PJ, Tanggal, Lokasi */}
                      {(p.pj || p.tgl_mulai || p.lokasi) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-[var(--gray)] min-w-0">
                          {p.pj && (
                            <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                              <User className="h-3 w-3 shrink-0 text-[var(--red)]" />
                              <span className="truncate">{p.pj}</span>
                            </span>
                          )}
                          {p.tgl_mulai && (
                            <span className="inline-flex shrink-0 items-center gap-1">
                              <CalendarDays className="h-3 w-3 shrink-0 text-[var(--red)]" />
                              <span>{fmtShortDate(p.tgl_mulai)}</span>
                            </span>
                          )}
                          {p.lokasi && (
                            <span className="inline-flex min-w-0 max-w-[160px] items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0 text-[var(--red)]" />
                              <span className="truncate">{p.lokasi}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-[var(--gray)]">Progres</span>
                        <span className="tabular font-black text-[var(--ink)]">
                          {pctVal}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                        <div
                          className={cn("h-full transition-all", st.bar)}
                          style={{ width: `${pctVal}%` }}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-5 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row items-center gap-3 min-w-0">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--tone-orange-bg)] text-[var(--tone-orange-fg)] shadow-[2px_2px_0_var(--sh)]">
                  <Rocket className="h-5 w-5" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black">
                    {isGlobalProker
                      ? "Belum ada program kerja di angkatan ini"
                      : "Belum ada proker di sekbid / PJ kamu"}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--gray)]">
                    {isGlobalProker
                      ? "Tambahkan program bulanan atau tahunan untuk mulai memantau progres."
                      : "Kamu bisa pindah ke tab Global untuk melihat semua proker lintas sekbid OSIS."}
                  </p>
                </div>
              </div>
              {!isGlobalProker && proker.global.total > 0 && (
                <Button
                  type="button"
                  variant="yellow"
                  onClick={() => onSelectProkerScope("global")}
                  className="shrink-0"
                >
                  <Globe className="h-4 w-4" />
                  <span>Lihat Proker Global ({proker.global.total})</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
