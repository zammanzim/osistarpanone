import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Receipt,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import type { KasJenis, KasRingkasBulan } from "@/api/keuangan";
import { cn, formatRupiah } from "@/lib/utils";
import { OsisSparkline } from "@/components/osis/OsisCharts";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import {
  fmtBulanSingkat,
  fmtNamaBulan,
  fmtNamaBulanPanjang,
  fmtRupiahSingkat,
  type KategoriSummaryItem,
  type KeuanganKpi,
} from "./keuangan-helpers";

const KAT_SWATCHES = [
  "#16a34a",
  "#dc2626",
  "#f59e0b",
  "#2563eb",
  "#9333ea",
  "#0d9488",
  "#ea580c",
  "#64748b",
] as const;

export interface KeuanganSaldoCardProps {
  kpi: KeuanganKpi;
  periodeFilter: string;
}

export function KeuanganSaldoCard({
  kpi,
  periodeFilter,
}: KeuanganSaldoCardProps) {
  const saldoStatus =
    kpi.saldo > 0 ? "Surplus" : kpi.saldo < 0 ? "Defisit" : "Seimbang";

  return (
    <div className="osis-saldo-dark p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white/80">
            <Wallet className="h-3.5 w-3.5 text-[var(--yellow)]" />
            Saldo Akhir{" "}
            {periodeFilter ? `· ${periodeFilter}` : "· Semua Periode"}
          </span>
          <span
            className={cn(
              "rounded-full border-2 border-white px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
              kpi.saldo > 0
                ? "bg-[#7ee2a0] text-[#0b3b18]"
                : kpi.saldo < 0
                  ? "bg-[#ff9d9d] text-[#5c0c13]"
                  : "bg-[var(--yellow)] text-[var(--on-yellow)]",
            )}
          >
            {saldoStatus}
          </span>
        </div>

        <div className="tabular text-[clamp(1.7rem,2.6vw,2.3rem)] font-black leading-[1.08] tracking-tight text-[var(--yellow)] break-words pt-1">
          {kpi.saldo < 0 ? "− " : ""}
          {formatRupiah(Math.abs(kpi.saldo))}
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white/35 bg-white/15">
            <div
              className="h-full bg-[#4cd97b] transition-all duration-300"
              style={{ width: `${kpi.pctIn}%` }}
            />
            <div
              className="h-full bg-[#ff6b78] transition-all duration-300"
              style={{ width: `${kpi.pctOut}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white/80 tabular">
            <span>
              {kpi.totalFlow > 0
                ? `Masuk ${kpi.pctIn}% · Keluar ${kpi.pctOut}%`
                : "Belum ada arus kas"}
            </span>
            <span>
              {kpi.masuk > 0
                ? `Serapan ${kpi.rasioKeluar}%`
                : `${kpi.nNota} nota`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 border-t-[1.5px] border-dashed border-white/25 pt-2.5 text-xs font-bold">
          <span className="tabular font-black text-[#7ee2a0]">
            + {formatRupiah(kpi.masuk)}
          </span>
          <span className="tabular font-black text-[#ff9d9d]">
            − {formatRupiah(kpi.keluar)}
          </span>
        </div>
      </div>
    </div>
  );
}

export interface KeuanganSidebarSummaryProps {
  kpi: KeuanganKpi;
  periodeFilter: string;
  jenisFilter: "" | KasJenis;
  kategoriFilter: string;
  groupedDisplayCount: number;
  totalRowsCount: number;
  kategoriBreakdown: KategoriSummaryItem[];
  maxKatTotal: number;
  perBulan: KasRingkasBulan[];
  maxBulanVal: number;
  onToggleJenis: (jenis: KasJenis) => void;
  onToggleKategori: (kategori: string) => void;
}

export function KeuanganSidebarSummary({
  kpi,
  periodeFilter,
  jenisFilter,
  kategoriFilter,
  groupedDisplayCount,
  totalRowsCount,
  kategoriBreakdown,
  maxKatTotal,
  perBulan,
  maxBulanVal,
  onToggleJenis,
  onToggleKategori,
}: KeuanganSidebarSummaryProps) {
  const [showAllKat, setShowAllKat] = React.useState(false);
  const [selectedYm, setSelectedYm] = React.useState("");

  const totalKatFlow = React.useMemo(
    () => kategoriBreakdown.reduce((acc, k) => acc + k.total, 0),
    [kategoriBreakdown],
  );

  const visibleKategori = showAllKat
    ? kategoriBreakdown
    : kategoriBreakdown.slice(0, 6);

  // Urutkan kronologis kiri -> kanan (maks 6 bulan terakhir) untuk grafik kolom
  const chartMonths = React.useMemo(
    () => [...perBulan].slice(0, 6).reverse(),
    [perBulan],
  );

  const saldoSparkPoints = React.useMemo(() => {
    let running = 0;
    return chartMonths.map((b) => {
      const delta = b.masuk - b.keluar;
      running += delta;
      return {
        key: b.ym,
        label: fmtBulanSingkat(b.ym),
        value: running,
        delta,
      };
    });
  }, [chartMonths]);

  const activeMonth = React.useMemo(() => {
    if (perBulan.length === 0) return null;
    return perBulan.find((b) => b.ym === selectedYm) || perBulan[0];
  }, [perBulan, selectedYm]);

  return (
    <aside className="osis-side">
      <KeuanganSaldoCard kpi={kpi} periodeFilter={periodeFilter} />

      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Total Masuk"
          icon={ArrowDownLeft}
          tone="green"
          surface="mint"
          active={jenisFilter === "masuk"}
          onClick={() => onToggleJenis("masuk")}
          value={formatRupiah(kpi.masuk)}
          valueClassName="text-[var(--green)] text-lg sm:text-xl"
          sub={
            kpi.totalFlow > 0
              ? `${kpi.pctIn}% dari perputaran`
              : "Arus kas masuk"
          }
        />

        <OsisStatCard
          label="Total Keluar"
          icon={ArrowUpRight}
          tone="red"
          active={jenisFilter === "keluar"}
          onClick={() => onToggleJenis("keluar")}
          value={formatRupiah(kpi.keluar)}
          valueClassName="text-[var(--red)] text-lg sm:text-xl"
          sub={
            kpi.masuk > 0
              ? `${kpi.rasioKeluar}% dari pemasukan`
              : "Arus kas keluar"
          }
        />

        <OsisStatCard
          label="Total Transaksi"
          icon={Receipt}
          tone="blue"
          value={kpi.totalTrans}
          sub={
            kpi.nBlokKas > 0
              ? `Termasuk ${kpi.nBlokKas} blok uang kas`
              : `${groupedDisplayCount} riwayat tercatat`
          }
        />

        <OsisStatCard
          label="Bukti Nota"
          icon={ImageIcon}
          tone="yellow"
          value={kpi.nNota}
          sub={
            totalRowsCount > 0
              ? `${Math.round((kpi.nNota / totalRowsCount) * 100)}% dilengkapi nota R2`
              : "Belum ada nota"
          }
        />
      </div>

      {/* Ringkasan Kategori */}
      <OsisPanel
        title="Ringkasan Kategori"
        subtitle="Ketuk kategori untuk filter buku kas"
        icon={Tag}
        iconTone="yellow"
        action={
          kategoriFilter ? (
            <button
              type="button"
              onClick={() => onToggleKategori(kategoriFilter)}
              className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)] cursor-pointer"
            >
              <span>Reset</span>
              <X className="h-3 w-3" />
            </button>
          ) : (
            <Badge variant="secondary" className="tabular">
              {kategoriBreakdown.length}
            </Badge>
          )
        }
        contentClassName="space-y-3"
      >
        {kategoriBreakdown.length === 0 ? (
          <p className="text-xs font-semibold text-[var(--gray)] py-4 text-center">
            Belum ada data kategori.
          </p>
        ) : (
          <>
            {/* Bar Distribusi Proporsional */}
            <div className="space-y-1.5">
              <div className="flex h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[2px_2px_0_var(--sh)]">
                {kategoriBreakdown.map((k, idx) => {
                  const share =
                    totalKatFlow > 0 ? (k.total / totalKatFlow) * 100 : 0;
                  if (share < 1) return null;
                  const swatch = KAT_SWATCHES[idx % KAT_SWATCHES.length];
                  const isDimmed =
                    Boolean(kategoriFilter) && kategoriFilter !== k.name;
                  return (
                    <button
                      key={k.name}
                      type="button"
                      title={`${k.name}: ${formatRupiah(k.total)} (${Math.round(share)}%)`}
                      onClick={() => onToggleKategori(k.name)}
                      style={{
                        width: `${share}%`,
                        backgroundColor: swatch,
                      }}
                      className={cn(
                        "h-full border-r border-[var(--bd)]/35 last:border-r-0 transition-opacity cursor-pointer",
                        isDimmed ? "opacity-30" : "opacity-100 hover:opacity-85",
                      )}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--gray)] tabular">
                <span>Total perputaran</span>
                <span className="font-black text-[var(--ink)]">
                  {formatRupiah(totalKatFlow)}
                </span>
              </div>
            </div>

            {/* Daftar Peringkat Kategori (tanpa kotak berat per item) */}
            <div className="space-y-1">
              {visibleKategori.map((k, idx) => {
                const active = kategoriFilter === k.name;
                const swatch = KAT_SWATCHES[idx % KAT_SWATCHES.length];
                const barWidth = Math.max(
                  6,
                  Math.round((k.total / maxKatTotal) * 100),
                );
                const sharePct =
                  totalKatFlow > 0
                    ? Math.max(1, Math.round((k.total / totalKatFlow) * 100))
                    : 0;
                const masukPart =
                  k.total > 0 ? Math.round((k.masuk / k.total) * 100) : 0;
                const keluarPart = 100 - masukPart;
                const isMixed = k.masuk > 0 && k.keluar > 0;

                return (
                  <button
                    key={k.name}
                    type="button"
                    onClick={() => onToggleKategori(k.name)}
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
                          {k.name}
                        </span>
                        <span className="tabular shrink-0 text-[10.5px] font-bold text-[var(--gray)]">
                          {sharePct}% · {k.n}x
                        </span>
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 tabular shrink-0 text-xs font-black",
                          k.dom === "masuk"
                            ? "text-[var(--green)]"
                            : "text-[var(--red)]",
                        )}
                      >
                        {k.dom === "masuk" ? (
                          <ArrowDownLeft className="h-3 w-3" />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" />
                        )}
                        {formatRupiah(k.total)}
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                      <div
                        className="flex h-full overflow-hidden rounded-full transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      >
                        {k.masuk > 0 && (
                          <div
                            className="h-full bg-[var(--green)]"
                            style={{ width: `${masukPart}%` }}
                          />
                        )}
                        {k.keluar > 0 && (
                          <div
                            className="h-full bg-[var(--red)]"
                            style={{ width: `${keluarPart}%` }}
                          />
                        )}
                      </div>
                    </div>

                    {isMixed && (
                      <div className="mt-1 flex items-center justify-between text-[10px] font-bold tabular">
                        <span className="text-[var(--green)]">
                          +{formatRupiah(k.masuk)}
                        </span>
                        <span className="text-[var(--red)]">
                          −{formatRupiah(k.keluar)}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {kategoriBreakdown.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllKat((v) => !v)}
                className="flex w-full items-center justify-center gap-1 rounded-[10px] border-2 border-dashed border-[var(--line)] py-1.5 text-[11px] font-extrabold text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:text-[var(--ink)] cursor-pointer"
              >
                {showAllKat ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Ringkas kategori</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Lihat semua ({kategoriBreakdown.length})</span>
                  </>
                )}
              </button>
            )}
          </>
        )}
      </OsisPanel>

      {/* Rekap Per Bulan */}
      <OsisPanel
        title={
          periodeFilter ? `Rekap Periode ${periodeFilter}` : "Rekap Per Bulan"
        }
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
            {/* Legenda & Skala */}
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-extrabold text-[var(--gray)]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--bd)] bg-[var(--green)]" />
                  Masuk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--bd)] bg-[var(--red)]" />
                  Keluar
                </span>
              </div>
              <span className="tabular">
                Maks {fmtRupiahSingkat(maxBulanVal)}
              </span>
            </div>

            {/* Grafik Kolom Berpasangan Interaktif */}
            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-2.5 pt-3 pb-2 shadow-[2.5px_2.5px_0_var(--sh)]">
              <div className="relative flex h-[112px] items-end gap-1">
                {/* Garis bantu horizontal */}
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
                      title={`${fmtNamaBulanPanjang(b.ym)} · Masuk ${formatRupiah(b.masuk)} · Keluar ${formatRupiah(b.keluar)}`}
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

              {/* Label sumbu X */}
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

            {/* Area Sparkline Tren Saldo Kumulatif */}
            {saldoSparkPoints.length >= 2 && (
              <OsisSparkline
                points={saldoSparkPoints}
                formatValue={fmtRupiahSingkat}
                activeKey={activeMonth?.ym || null}
                onSelect={(key) => setSelectedYm(key)}
              />
            )}

            {/* Sorotan Bulan Terpilih */}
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
                          Masuk
                        </div>
                        <div className="mt-0.5 tabular text-xs font-black text-[var(--green)] truncate">
                          +{formatRupiah(activeMonth.masuk)}
                        </div>
                      </div>
                      <div className="rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 min-w-0">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                          Keluar
                        </div>
                        <div className="mt-0.5 tabular text-xs font-black text-[var(--red)] truncate">
                          −{formatRupiah(activeMonth.keluar)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {/* Ringkasan Daftar Bulan Ringkas */}
            {perBulan.length > 1 && (
              <div className="space-y-1">
                {perBulan.map((b) => {
                  const isSel = activeMonth?.ym === b.ym;
                  const net = b.masuk - b.keluar;
                  const flow = b.masuk + b.keluar;
                  const pctM =
                    flow > 0 ? Math.round((b.masuk / flow) * 100) : 50;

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
    </aside>
  );
}
