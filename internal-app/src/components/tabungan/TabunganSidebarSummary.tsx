import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  PiggyBank,
  Users,
  X,
} from "lucide-react";
import type { TabunganPersonGroup } from "@/api/tabungan";
import { cn, formatRupiah } from "@/lib/utils";
import {
  fmtBulanSingkat,
  fmtNamaBulan,
  fmtNamaBulanPanjang,
  fmtRupiahSingkat,
} from "@/components/keuangan/keuangan-helpers";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import type {
  StatusFilter,
  TabunganRingkasBulan,
  TabunganStats,
} from "./tabungan-helpers";

const PENABUNG_SWATCHES = [
  "#16a34a",
  "#f59e0b",
  "#2563eb",
  "#dc2626",
  "#9333ea",
  "#0d9488",
  "#ea580c",
  "#64748b",
] as const;

export interface TabunganSaldoCardProps {
  stats: TabunganStats;
  hanyaSaya: boolean;
  rowsLingkupCount: number;
}

export function TabunganSaldoCard({
  stats,
  hanyaSaya,
  rowsLingkupCount,
}: TabunganSaldoCardProps) {
  return (
    <div className="osis-saldo-dark p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white/80">
            <PiggyBank className="h-3.5 w-3.5 text-[var(--yellow)]" />
            Total Saldo {hanyaSaya ? "Tabunganku" : "Tabungan"}
          </span>
          <span
            className={cn(
              "tabular rounded-full border-2 border-white px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
              stats.belum === 0 && rowsLingkupCount > 0
                ? "bg-[#7ee2a0] text-[#0b3b18]"
                : "bg-[var(--yellow)] text-[var(--on-yellow)]",
            )}
          >
            {stats.pctCek}% Ceklis
          </span>
        </div>

        <div className="tabular text-[clamp(1.7rem,2.6vw,2.3rem)] font-black leading-[1.08] tracking-tight text-[var(--yellow)] break-words pt-1">
          {formatRupiah(stats.totalSaldo)}
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white/35 bg-white/15">
            <div
              className="h-full bg-[#4cd97b] transition-all duration-300"
              style={{ width: `${stats.pctCek}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white/80 tabular">
            <span>
              {stats.sudah} / {rowsLingkupCount} terverifikasi
            </span>
            <span>{stats.belum} belum ceklis</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 border-t-[1.5px] border-dashed border-white/25 pt-2.5 text-xs font-bold">
          <span className="tabular font-black text-[#7ee2a0]">
            + {formatRupiah(stats.totalMasuk)}
          </span>
          <span className="tabular font-black text-[#ff9d9d]">
            − {formatRupiah(stats.totalKeluar)}
          </span>
        </div>
      </div>
    </div>
  );
}

export interface TabunganSidebarSummaryProps {
  stats: TabunganStats;
  hanyaSaya: boolean;
  rowsLingkupCount: number;
  statusFilter: StatusFilter;
  orangFilter: string;
  rosterGrups: TabunganPersonGroup[];
  perBulan: TabunganRingkasBulan[];
  maxBulanVal: number;
  milikSaya: (nama: string | null | undefined) => boolean;
  onToggleStatusFilter: (next: Exclude<StatusFilter, "">) => void;
  onSelectOrang: (kunci: string) => void;
}

export function TabunganSidebarSummary({
  stats,
  hanyaSaya,
  rowsLingkupCount,
  statusFilter,
  orangFilter,
  rosterGrups,
  perBulan,
  maxBulanVal,
  milikSaya,
  onToggleStatusFilter,
  onSelectOrang,
}: TabunganSidebarSummaryProps) {
  const [showAllPenabung, setShowAllPenabung] = React.useState(false);
  const [selectedYm, setSelectedYm] = React.useState("");

  // Urutkan penabung berdasarkan saldo tertinggi untuk distribusi & peringkat
  const rankedGrups = React.useMemo(
    () =>
      [...rosterGrups].sort(
        (a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"),
      ),
    [rosterGrups],
  );

  const totalSaldoPos = React.useMemo(
    () => rankedGrups.reduce((acc, g) => acc + Math.max(0, g.total), 0),
    [rankedGrups],
  );

  const maxPenabungSaldo = React.useMemo(
    () => Math.max(...rankedGrups.map((g) => Math.max(0, g.total)), 1),
    [rankedGrups],
  );

  const visiblePenabung = showAllPenabung
    ? rankedGrups
    : rankedGrups.slice(0, 6);

  // Urutkan kronologis kiri -> kanan (maks 6 bulan) untuk grafik kolom
  const chartMonths = React.useMemo(
    () => [...perBulan].slice(0, 6).reverse(),
    [perBulan],
  );

  const activeMonth = React.useMemo(() => {
    if (perBulan.length === 0) return null;
    return perBulan.find((b) => b.ym === selectedYm) || perBulan[0];
  }, [perBulan, selectedYm]);

  const totalFlow = stats.totalMasuk + stats.totalKeluar;
  const pctMasuk =
    totalFlow > 0 ? Math.round((stats.totalMasuk / totalFlow) * 100) : 100;
  const pctKeluar = totalFlow > 0 ? 100 - pctMasuk : 0;

  return (
    <aside className="osis-side">
      <TabunganSaldoCard
        stats={stats}
        hanyaSaya={hanyaSaya}
        rowsLingkupCount={rowsLingkupCount}
      />

      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        {hanyaSaya ? (
          <OsisStatCard
            label="Total Setoran"
            icon={ArrowDownLeft}
            tone="green"
            surface="mint"
            value={formatRupiah(stats.totalMasuk)}
            valueClassName="text-[var(--green)] text-lg sm:text-xl"
            sub={
              stats.totalKeluar > 0 ? (
                <span className="tabular">
                  Tarik {formatRupiah(stats.totalKeluar)}
                </span>
              ) : (
                "Belum ada penarikan"
              )
            }
          />
        ) : (
          <OsisStatCard
            label="Jumlah Penabung"
            icon={Users}
            tone="blue"
            value={
              <>
                {stats.penabung}{" "}
                <span className="text-xs font-bold text-[var(--gray)]">
                  orang
                </span>
              </>
            }
            sub={
              stats.penabung > 0 ? (
                <span className="tabular">
                  Rata-rata {formatRupiah(stats.rataRata)}
                </span>
              ) : (
                "Pengurus aktif"
              )
            }
          />
        )}

        <OsisStatCard
          label="Belum Verifikasi"
          icon={Clock}
          tone="red"
          active={statusFilter === "belum"}
          onClick={() => onToggleStatusFilter("belum")}
          value={
            <>
              {stats.belum}{" "}
              <span className="text-xs font-bold text-[var(--gray)]">
                baris
              </span>
            </>
          }
          valueClassName="text-[var(--red)]"
          sub={
            stats.belum > 0
              ? `${100 - stats.pctCek}% menunggu ceklis`
              : "Semua sudah terverifikasi"
          }
        />

        <OsisStatCard
          label="Total Transaksi"
          icon={Layers}
          tone="yellow"
          value={rowsLingkupCount}
          sub={
            <span className="tabular">
              {stats.sudah} sudah ceklis · {stats.pctCek}%
            </span>
          }
        />

        <OsisStatCard
          label="Bulan Ini"
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          active={statusFilter === "lunas"}
          onClick={() => onToggleStatusFilter("lunas")}
          value={formatRupiah(stats.totalBulan)}
          valueClassName="text-[var(--green)] text-lg sm:text-xl"
          sub={
            <span className="tabular">
              Mgg: {formatRupiah(stats.totalMinggu)} · Hari:{" "}
              {formatRupiah(stats.totalHarian)}
            </span>
          }
        />
      </div>

      {/* Rekap Tabungan Per Bulan (Grafik Kolom Interaktif seperti Keuangan) */}
      <OsisPanel
        title="Rekap Per Bulan"
        subtitle="Ketuk bulan pada grafik untuk lihat rincian"
        icon={BarChart3}
        iconTone="yellow"
        action={
          <Badge variant="outline" className="tabular">
            {perBulan.length} bln
          </Badge>
        }
        contentClassName="space-y-3"
      >
        {perBulan.length === 0 ? (
          <p className="text-xs font-semibold text-[var(--gray)] py-4 text-center">
            Belum ada data bulanan.
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-extrabold text-[var(--gray)]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--bd)] bg-[var(--green)]" />
                  Setor
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--bd)] bg-[var(--red)]" />
                  Tarik
                </span>
              </div>
              <span className="tabular">
                Maks {fmtRupiahSingkat(maxBulanVal)}
              </span>
            </div>

            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-2.5 pt-3 pb-2 shadow-[2.5px_2.5px_0_var(--sh)]">
              <div className="relative flex h-[112px] items-end gap-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-[var(--line)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--line)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 border-t-2 border-[var(--line)]"
                />

                {chartMonths.map((b) => {
                  const isSel = activeMonth?.ym === b.ym;
                  const hMasuk =
                    b.masuk > 0
                      ? Math.max(8, Math.round((b.masuk / maxBulanVal) * 100))
                      : 0;
                  const hKeluar =
                    b.keluar > 0
                      ? Math.max(8, Math.round((b.keluar / maxBulanVal) * 100))
                      : 0;

                  return (
                    <button
                      key={b.ym}
                      type="button"
                      onClick={() => setSelectedYm(b.ym)}
                      aria-pressed={isSel}
                      title={`${fmtNamaBulanPanjang(b.ym)} · Setor ${formatRupiah(b.masuk)} · Tarik ${formatRupiah(b.keluar)}`}
                      className={cn(
                        "relative z-10 flex h-full flex-1 items-end justify-center gap-[3px] rounded-t-[8px] px-1 pt-1 transition-colors cursor-pointer",
                        isSel
                          ? "bg-[var(--yellow)]/30"
                          : "hover:bg-[var(--paper-2)]/80",
                      )}
                    >
                      <span
                        className={cn(
                          "w-2.5 sm:w-3 rounded-t-[4px] transition-all duration-300",
                          hMasuk > 0
                            ? "border-[1.5px] border-b-0 border-[var(--bd)] bg-[var(--green)]"
                            : "h-[3px] bg-[var(--line)]/60",
                        )}
                        style={hMasuk > 0 ? { height: `${hMasuk}%` } : undefined}
                      />
                      <span
                        className={cn(
                          "w-2.5 sm:w-3 rounded-t-[4px] transition-all duration-300",
                          hKeluar > 0
                            ? "border-[1.5px] border-b-0 border-[var(--bd)] bg-[var(--red)]"
                            : "h-[3px] bg-[var(--line)]/60",
                        )}
                        style={
                          hKeluar > 0 ? { height: `${hKeluar}%` } : undefined
                        }
                      />
                    </button>
                  );
                })}
              </div>

              <div className="mt-1.5 flex items-center gap-1">
                {chartMonths.map((b) => {
                  const isSel = activeMonth?.ym === b.ym;
                  return (
                    <button
                      key={b.ym}
                      type="button"
                      onClick={() => setSelectedYm(b.ym)}
                      className={cn(
                        "flex-1 truncate rounded-md py-0.5 text-center text-[10.5px] transition-colors cursor-pointer",
                        isSel
                          ? "bg-[var(--yellow)] font-black text-[var(--on-yellow)] border border-[var(--bd)]"
                          : "font-bold text-[var(--gray)] hover:text-[var(--ink)]",
                      )}
                    >
                      {fmtBulanSingkat(b.ym)}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeMonth &&
              (() => {
                const net = activeMonth.masuk - activeMonth.keluar;
                return (
                  <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)]/65 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[var(--ink)] truncate">
                          {fmtNamaBulanPanjang(activeMonth.ym)}
                        </div>
                        <div className="text-[10.5px] font-bold text-[var(--gray)] tabular">
                          {activeMonth.n} transaksi
                          {!hanyaSaya && activeMonth.penabung > 0
                            ? ` · ${activeMonth.penabung} penabung`
                            : ""}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "tabular rounded-full border-[1.5px] border-[var(--bd)] px-2 py-0.5 text-[10.5px] font-black",
                          net >= 0
                            ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                            : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                        )}
                      >
                        {net >= 0 ? "+" : "−"}
                        {formatRupiah(Math.abs(net))}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 min-w-0">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                          Setoran
                        </div>
                        <div className="mt-0.5 tabular text-xs font-black text-[var(--green)] truncate">
                          +{formatRupiah(activeMonth.masuk)}
                        </div>
                      </div>
                      <div className="rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 min-w-0">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                          Penarikan
                        </div>
                        <div className="mt-0.5 tabular text-xs font-black text-[var(--red)] truncate">
                          −{formatRupiah(activeMonth.keluar)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {perBulan.length > 1 && (
              <div className="space-y-1">
                {perBulan.map((b) => {
                  const isSel = activeMonth?.ym === b.ym;
                  const net = b.masuk - b.keluar;
                  const flow = b.masuk + b.keluar;
                  const pctM =
                    flow > 0 ? Math.round((b.masuk / flow) * 100) : 100;

                  return (
                    <button
                      key={b.ym}
                      type="button"
                      onClick={() => setSelectedYm(b.ym)}
                      className={cn(
                        "w-full rounded-[10px] border-2 px-2.5 py-1.5 text-left transition-all cursor-pointer",
                        isSel
                          ? "border-[var(--bd)] bg-[var(--yellow)]/25 shadow-[2px_2px_0_var(--sh)]"
                          : "border-transparent hover:bg-[var(--paper-2)]/75",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-black text-[var(--ink)] truncate">
                          {fmtNamaBulan(b.ym)}{" "}
                          <span className="font-bold text-[10.5px] text-[var(--gray)] tabular">
                            · {b.n}x
                          </span>
                        </span>
                        <span
                          className={cn(
                            "tabular shrink-0 font-black",
                            net >= 0
                              ? "text-[var(--green)]"
                              : "text-[var(--red)]",
                          )}
                        >
                          {net >= 0 ? "+" : "−"}
                          {formatRupiah(Math.abs(net))}
                        </span>
                      </div>
                      <div className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                        <div
                          className="h-full bg-[var(--green)]"
                          style={{ width: `${pctM}%` }}
                        />
                        <div
                          className="h-full bg-[var(--red)]"
                          style={{ width: `${100 - pctM}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </OsisPanel>

      {/* Distribusi Penabung (mode semua) / Arus Tabunganku (mode 1 orang) */}
      {hanyaSaya && rankedGrups.length <= 1 ? (
        <OsisPanel
          title="Arus Tabunganku"
          subtitle="Perbandingan setoran & penarikan"
          icon={PiggyBank}
          iconTone="yellow"
          contentClassName="space-y-3"
        >
          {rowsLingkupCount === 0 ? (
            <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
              Belum ada aktivitas tabungan.
            </p>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[2px_2px_0_var(--sh)]">
                  {pctMasuk > 0 && (
                    <div
                      className="h-full bg-[var(--green)] transition-all duration-300"
                      style={{ width: `${pctMasuk}%` }}
                    />
                  )}
                  {pctKeluar > 0 && (
                    <div
                      className="h-full bg-[var(--red)] transition-all duration-300"
                      style={{ width: `${pctKeluar}%` }}
                    />
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--gray)] tabular">
                  <span>Setor {pctMasuk}%</span>
                  <span>Tarik {pctKeluar}%</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between rounded-[11px] bg-[var(--paper)] px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink)]">
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--green)]" />
                    Total Setoran
                  </span>
                  <span className="tabular font-black text-[var(--green)]">
                    +{formatRupiah(stats.totalMasuk)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[11px] bg-[var(--paper)] px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink)]">
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--red)]" />
                    Total Penarikan
                  </span>
                  <span className="tabular font-black text-[var(--red)]">
                    −{formatRupiah(stats.totalKeluar)}
                  </span>
                </div>
              </div>
            </>
          )}
        </OsisPanel>
      ) : (
        <OsisPanel
          title="Distribusi Penabung"
          subtitle="Ketuk nama untuk fokus buku tabungan"
          icon={PiggyBank}
          iconTone="yellow"
          action={
            orangFilter ? (
              <button
                type="button"
                onClick={() => onSelectOrang(orangFilter)}
                className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)] cursor-pointer"
              >
                <span>Reset</span>
                <X className="h-3 w-3" />
              </button>
            ) : (
              <Badge variant="secondary" className="tabular">
                {rankedGrups.length}
              </Badge>
            )
          }
          contentClassName="space-y-3"
        >
          {rankedGrups.length === 0 ? (
            <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
              Belum ada penabung.
            </p>
          ) : (
            <>
              {/* Bar Distribusi Saldo Penabung */}
              {totalSaldoPos > 0 && (
                <div className="space-y-1.5">
                  <div className="flex h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[2px_2px_0_var(--sh)]">
                    {rankedGrups.map((g, idx) => {
                      const val = Math.max(0, g.total);
                      const share = (val / totalSaldoPos) * 100;
                      if (share < 1) return null;
                      const swatch =
                        PENABUNG_SWATCHES[idx % PENABUNG_SWATCHES.length];
                      const isDimmed =
                        Boolean(orangFilter) && orangFilter !== g.kunci;
                      return (
                        <button
                          key={g.kunci}
                          type="button"
                          title={`${g.nama}: ${formatRupiah(g.total)} (${Math.round(share)}%)`}
                          onClick={() => onSelectOrang(g.kunci)}
                          style={{
                            width: `${share}%`,
                            backgroundColor: swatch,
                          }}
                          className={cn(
                            "h-full border-r border-[var(--bd)]/35 last:border-r-0 transition-opacity cursor-pointer",
                            isDimmed
                              ? "opacity-30"
                              : "opacity-100 hover:opacity-85",
                          )}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-[var(--gray)] tabular">
                    <span>Total terkumpul</span>
                    <span className="font-black text-[var(--ink)]">
                      {formatRupiah(totalSaldoPos)}
                    </span>
                  </div>
                </div>
              )}

              {/* Daftar Peringkat Penabung */}
              <div className="space-y-1">
                {visiblePenabung.map((g, idx) => {
                  const active = orangFilter === g.kunci;
                  const lunas = g.belum === 0;
                  const swatch =
                    PENABUNG_SWATCHES[idx % PENABUNG_SWATCHES.length];
                  const barWidth = Math.max(
                    6,
                    Math.round((Math.max(0, g.total) / maxPenabungSaldo) * 100),
                  );
                  const sharePct =
                    totalSaldoPos > 0
                      ? Math.max(
                          1,
                          Math.round(
                            (Math.max(0, g.total) / totalSaldoPos) * 100,
                          ),
                        )
                      : 0;

                  return (
                    <button
                      key={g.kunci}
                      type="button"
                      onClick={() => onSelectOrang(g.kunci)}
                      className={cn(
                        "w-full rounded-[12px] border-2 px-2.5 py-2 text-left transition-all cursor-pointer",
                        active
                          ? "border-[var(--bd)] bg-[var(--yellow)]/30 shadow-[2px_2px_0_var(--sh)]"
                          : "border-transparent hover:bg-[var(--paper-2)]/75",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-[var(--bd)]"
                            style={{ backgroundColor: swatch }}
                          />
                          <span className="truncate text-xs font-black text-[var(--ink)]">
                            {g.nama}
                            {milikSaya(g.nama) ? " · Saya" : ""}
                          </span>
                          <span className="tabular shrink-0 text-[10.5px] font-bold text-[var(--gray)]">
                            {sharePct}% · {g.rows.length}x
                          </span>
                        </div>
                        <span className="tabular shrink-0 text-xs font-black text-[var(--ink)]">
                          {formatRupiah(g.total)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--paper-2)]">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-300",
                              lunas ? "bg-[var(--green)]" : "bg-[var(--yellow)]",
                            )}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <span
                          className={cn(
                            "tabular shrink-0 text-[10px] font-extrabold",
                            lunas ? "text-[var(--green)]" : "text-[var(--red)]",
                          )}
                        >
                          {lunas ? "Lunas ✓" : `${g.belum} blm`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {rankedGrups.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllPenabung((v) => !v)}
                  className="flex w-full items-center justify-center gap-1 rounded-[10px] border-2 border-dashed border-[var(--line)] py-1.5 text-[11px] font-extrabold text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {showAllPenabung ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>Ringkas daftar</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>Lihat semua ({rankedGrups.length})</span>
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </OsisPanel>
      )}
    </aside>
  );
}
