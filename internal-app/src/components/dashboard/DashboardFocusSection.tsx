import { Link } from "react-router-dom";
import { CalendarCheck, Megaphone, Sun, Zap } from "lucide-react";
import type { InformasiRow } from "@/api/informasi";
import { preloadRoute } from "@/lib/route-preload";
import { OsisGoPill } from "@/components/osis/OsisKit";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { diffDays, fmtShortDate } from "./dashboard-helpers";
import type { KalenderBannerData } from "./dashboard-stats";

export interface DashboardFocusSectionProps {
  isLoading: boolean;
  today: string;
  kalenderBanner: KalenderBannerData;
  infoTerbaru: InformasiRow[];
}

export function DashboardFocusSection({
  isLoading,
  today,
  kalenderBanner,
  infoTerbaru,
}: DashboardFocusSectionProps) {
  return (
    <section id="fokus-hari-ini" className="min-w-0 scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
            Fokus Hari Ini
          </div>
          <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-[-0.025em] leading-none">
            Jadwal &amp; <span className="text-[var(--red)]">Informasi</span>
          </h2>
        </div>
        <OsisGoPill to="/kalender">Kalender Lengkap →</OsisGoPill>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
        {/* Kiri: Jadwal Hari Ini & 7 Hari ke Depan */}
        <div className="min-w-0 w-full rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                <CalendarCheck className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-black uppercase tracking-[0.03em]">
                  Agenda Terdekat
                </h3>
                <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                  Hari ini &amp; 7 hari ke depan
                </p>
              </div>
            </div>
            {kalenderBanner.hariIniTotal + kalenderBanner.mendatang7Total >
              0 && (
              <Badge variant="secondary" className="shrink-0">
                {kalenderBanner.hariIniTotal + kalenderBanner.mendatang7Total}{" "}
                jadwal
              </Badge>
            )}
          </div>

          {isLoading ? (
            <ListRowsSkeleton rows={2} compact />
          ) : kalenderBanner.hariIni.length === 0 &&
            kalenderBanner.mendatang.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-5">
              <div className="flex items-start gap-3 min-w-0">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                  <Sun className="h-5 w-5" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black">
                    Hari ini lengang &amp; santai
                  </div>
                  <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                    Belum ada rapat atau jadwal mendesak dalam 7 hari ke depan.
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <OsisGoPill to="/kalender">Atur Jadwal →</OsisGoPill>
              </div>
            </div>
          ) : (
            <div className="space-y-4 min-w-0">
              {kalenderBanner.hariIni.length > 0 && (
                <div className="min-w-0 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)]/55 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--red)]">
                      <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
                      Berlangsung Hari Ini
                    </span>
                    <Badge variant="default">
                      {kalenderBanner.hariIniTotal}
                    </Badge>
                  </div>
                  <div className="space-y-2 min-w-0">
                    {kalenderBanner.hariIni.map((it) => (
                      <Link
                        key={it.id}
                        to={it.to}
                        className="flex min-w-0 items-center justify-between gap-3 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-black">
                            {it.judul}
                          </div>
                          <div className="truncate text-[11.5px] font-semibold text-[var(--gray)]">
                            {it.sekbid}
                            {it.lokasi ? ` · ${it.lokasi}` : ""}
                          </div>
                        </div>
                        <Badge variant="yellow" className="shrink-0">
                          {it.jam || "Hari ini"}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {kalenderBanner.mendatang.length > 0 && (
                <div className="space-y-2 min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                    Berikutnya di Minggu Ini
                  </div>
                  <div className="space-y-2 min-w-0">
                    {kalenderBanner.mendatang.map((it) => {
                      const d = diffDays(it.mulai, today);
                      return (
                        <Link
                          key={it.id}
                          to={it.to}
                          className="flex min-w-0 items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3.5 py-2.5 shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs sm:text-sm font-black">
                              {it.judul}
                            </div>
                            <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                              {it.sekbid}
                              {it.lokasi ? ` · ${it.lokasi}` : ""}
                            </div>
                          </div>
                          <Badge
                            variant={d === 1 ? "default" : "outline"}
                            className="shrink-0"
                          >
                            {d === 1 ? "Besok" : `H-${d}`}
                          </Badge>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Kanan: Pengumuman Internal Terbaru (maks 3 item lega) */}
        <div className="osis-panel-amber min-w-0 w-full rounded-[22px] border-[3px] border-[var(--bd)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)]">
                <Megaphone className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-black uppercase tracking-[0.03em]">
                  Info Terbaru
                </h3>
                <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                  Pengumuman 7 hari terakhir
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <OsisGoPill to="/informasi">Semua →</OsisGoPill>
            </div>
          </div>

          {isLoading ? (
            <ListRowsSkeleton rows={2} compact />
          ) : infoTerbaru.length === 0 ? (
            <div className="rounded-[15px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)]/80 p-5 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada pengumuman baru dalam 7 hari terakhir.
            </div>
          ) : (
            <div className="space-y-2.5 min-w-0">
              {infoTerbaru.map((inf) => (
                <Link
                  key={inf.id}
                  to={`/informasi?id=${inf.id}`}
                  onMouseEnter={() => preloadRoute("/informasi")}
                  className="block min-w-0 max-w-full overflow-hidden rounded-[15px] border-2 border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] font-black">
                    <span className="truncate uppercase tracking-wider text-[var(--red)]">
                      {inf.tanggal ? "Berjadwal" : "Pengumuman"}
                    </span>
                    <span className="shrink-0 text-[var(--gray)]">
                      {fmtShortDate(inf.created_at)}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-sm font-black text-[var(--ink)]">
                    {inf.judul}
                  </div>
                  {(inf.tanggal || inf.tempat) && (
                    <div className="mt-1 truncate text-[11px] font-bold text-[var(--gray)]">
                      {[inf.tanggal, inf.tempat].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
