import * as React from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Copy,
  Eye,
  Plus,
  Sliders,
  Sparkles,
  Users,
} from "lucide-react";
import {
  fmtSlash,
  type UangKasConfig,
  type UangKasMemberSummary,
} from "@/api/uang-kas";
import { cn, formatRupiah } from "@/lib/utils";
import {
  fmtBulanSingkat,
  fmtNamaBulan,
  fmtNamaBulanPanjang,
  fmtRupiahSingkat,
} from "@/components/keuangan/keuangan-helpers";
import {
  bindContextMenu,
  copyToClipboard,
} from "@/components/osis/OsisContextMenu";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  progressBarColorClass,
  type StatusFilter,
  type UangKasRingkasBulan,
  type UangKasStats,
} from "./uang-kas-helpers";

export interface UangKasSaldoCardProps {
  stats: UangKasStats;
  membersCount: number;
  setoranCount: number;
  hanyaSaya?: boolean;
  selfMember?: UangKasMemberSummary | null;
}

export function UangKasSaldoCard({
  stats,
  membersCount,
  setoranCount,
  hanyaSaya = false,
  selfMember = null,
}: UangKasSaldoCardProps) {
  const selfProg = hanyaSaya ? selfMember?.prog ?? null : null;
  const displayPct = selfProg ? selfProg.persen : stats.pctLunas;

  return (
    <div className="osis-saldo-dark p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white/80">
            <Coins className="h-3.5 w-3.5 text-[var(--yellow)]" />
            {hanyaSaya ? "Total Kas Saya" : "Total Terkumpul"}
          </span>
          <span
            className={cn(
              "tabular rounded-full border-2 border-white px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
              displayPct >= 100
                ? "bg-sky-300 text-sky-950"
                : displayPct >= 75
                  ? "bg-[#7ee2a0] text-[#0b3b18]"
                  : displayPct >= 45
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                    : "bg-[#ff9d9d] text-[#5c0c13]",
            )}
          >
            {displayPct}% {hanyaSaya ? "Terbayar" : "Lunas"}
          </span>
        </div>

        <div className="tabular text-[clamp(1.7rem,2.6vw,2.3rem)] font-black leading-[1.08] tracking-tight text-[var(--yellow)] break-words pt-1">
          {formatRupiah(stats.totalRp)}
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white/35 bg-white/15">
            <div
              className={cn(
                "h-full transition-all duration-300",
                progressBarColorClass(displayPct),
              )}
              style={{ width: `${displayPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white/80 tabular">
            <span>
              {selfProg
                ? `${selfProg.lunasKini} / ${selfProg.aktifKini} minggu terbayar`
                : `${stats.lunasTotal} / ${membersCount} anggota lunas`}
            </span>
            <span>{stats.mingguAktifKini} mgg aktif</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 border-t-[1.5px] border-dashed border-white/25 pt-2.5 text-xs font-bold">
          <span className="tabular font-black text-[#7ee2a0]">
            + {setoranCount} setoran
          </span>
          <span className="tabular font-black text-[#ff9d9d]">
            {stats.totalTunggakRp > 0
              ? `Tunggakan ${formatRupiah(stats.totalTunggakRp)}`
              : "Nihil tunggakan"}
          </span>
        </div>
      </div>
    </div>
  );
}

export interface UangKasSidebarSummaryProps {
  stats: UangKasStats;
  cfg: UangKasConfig;
  membersCount: number;
  setoranCount: number;
  hanyaSaya: boolean;
  selfMember: UangKasMemberSummary | null;
  activeTahun: number | null;
  statusFilter: StatusFilter;
  priorityMembers: UangKasMemberSummary[];
  perBulan: UangKasRingkasBulan[];
  maxBulanVal: number;
  canManage: boolean;
  onToggleStatusFilter: (next: Exclude<StatusFilter, "semua">) => void;
  onOpenSetting: () => void;
  onOpenDetail: (nama: string) => void;
  onOpenSetor: (nama: string) => void;
}

export function UangKasSidebarSummary({
  stats,
  cfg,
  membersCount,
  setoranCount,
  hanyaSaya,
  selfMember,
  activeTahun,
  statusFilter,
  priorityMembers,
  perBulan,
  maxBulanVal,
  canManage,
  onToggleStatusFilter,
  onOpenSetting,
  onOpenDetail,
  onOpenSetor,
}: UangKasSidebarSummaryProps) {
  const [selectedYm, setSelectedYm] = React.useState("");
  const [showAllPriority, setShowAllPriority] = React.useState(false);
  const selfProg = hanyaSaya ? selfMember?.prog ?? null : null;

  const chartMonths = React.useMemo(
    () => [...perBulan].slice(0, 6).reverse(),
    [perBulan],
  );

  const activeMonth = React.useMemo(() => {
    if (perBulan.length === 0) return null;
    return perBulan.find((b) => b.ym === selectedYm) || perBulan[0];
  }, [perBulan, selectedYm]);

  const statusSegments = React.useMemo(() => {
    const total = Math.max(membersCount, 1);
    return (
      [
        {
          key: "dimuka" as const,
          label: "Di Muka",
          count: stats.counts.dimuka,
          pct: Math.round((stats.counts.dimuka / total) * 100),
          barCls: "bg-sky-500",
          dotCls: "bg-sky-500",
          textCls: "text-sky-600 dark:text-sky-400",
        },
        {
          key: "lunas" as const,
          label: "Lunas",
          count: stats.counts.lunas,
          pct: Math.round((stats.counts.lunas / total) * 100),
          barCls: "bg-emerald-500",
          dotCls: "bg-emerald-500",
          textCls: "text-[var(--green)]",
        },
        {
          key: "cicil" as const,
          label: "Cicil",
          count: stats.counts.cicil,
          pct: Math.round((stats.counts.cicil / total) * 100),
          barCls: "bg-amber-400",
          dotCls: "bg-amber-400",
          textCls: "text-amber-600 dark:text-amber-400",
        },
        {
          key: "nunggak" as const,
          label: "Nunggak",
          count: stats.counts.nunggak,
          pct: Math.round((stats.counts.nunggak / total) * 100),
          barCls: "bg-red-500",
          dotCls: "bg-red-500",
          textCls: "text-[var(--red)]",
        },
      ] as const
    );
  }, [stats.counts, membersCount]);

  const visiblePriority = showAllPriority
    ? priorityMembers
    : priorityMembers.slice(0, 6);

  return (
    <aside className="osis-side">
      <UangKasSaldoCard
        stats={stats}
        membersCount={membersCount}
        setoranCount={setoranCount}
        hanyaSaya={hanyaSaya}
        selfMember={selfMember}
      />

      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label={hanyaSaya ? "Tunggakan Saya" : "Total Tunggakan"}
          icon={AlertTriangle}
          tone="red"
          active={!hanyaSaya && statusFilter === "nunggak"}
          onClick={
            !hanyaSaya ? () => onToggleStatusFilter("nunggak") : undefined
          }
          value={formatRupiah(stats.totalTunggakRp)}
          valueClassName="text-[var(--red)] text-lg sm:text-xl"
          sub={
            selfProg
              ? selfProg.tunggakanMinggu > 0
                ? `${selfProg.tunggakanMinggu} minggu belum lunas`
                : "Kas kamu sudah lunas ✓"
              : stats.nunggakTotal > 0
                ? `${stats.nunggakTotal} anggota belum lunas`
                : "Semua anggota aman"
          }
        />

        {hanyaSaya ? (
          <OsisStatCard
            label="Minggu Lunas"
            icon={CheckCheck}
            tone="green"
            surface="mint"
            value={
              selfProg ? `${selfProg.lunasKini} / ${selfProg.aktifKini}` : "0 / 0"
            }
            valueClassName="text-[var(--green)]"
            sub={
              selfProg
                ? selfProg.dimukaCount > 0
                  ? `+${selfProg.dimukaCount} mgg di muka`
                  : `${selfProg.persen}% terbayar`
                : "Belum ada data"
            }
          />
        ) : (
          <OsisStatCard
            label="Anggota Lunas"
            icon={CheckCheck}
            tone="green"
            surface="mint"
            active={statusFilter === "lunas"}
            onClick={() => onToggleStatusFilter("lunas")}
            value={`${stats.lunasTotal} / ${membersCount}`}
            valueClassName="text-[var(--green)]"
            sub={
              stats.counts.dimuka > 0
                ? `Termasuk ${stats.counts.dimuka} bayar di muka`
                : `${stats.pctLunas}% anggota lunas`
            }
          />
        )}

        {hanyaSaya ? (
          <OsisStatCard
            label="Saldo Di Muka"
            icon={Sparkles}
            tone="blue"
            surface="amber"
            value={formatRupiah(selfProg?.saldoLebih ?? 0)}
            valueClassName="text-sky-600 dark:text-sky-400 text-lg sm:text-xl"
            sub={
              selfProg && selfProg.dimukaCount > 0
                ? `${selfProg.dimukaCount} minggu terbayar di muka`
                : `${setoranCount}× transaksi setor`
            }
          />
        ) : (
          <OsisStatCard
            label="Menunggak / Cicil"
            icon={Clock}
            tone="yellow"
            surface="amber"
            active={statusFilter === "cicil"}
            onClick={() => onToggleStatusFilter("cicil")}
            value={`${stats.counts.nunggak} / ${stats.counts.cicil}`}
            valueClassName="text-[var(--tone-amber-fg)]"
            sub={`${stats.counts.nunggak} nunggak · ${stats.counts.cicil} cicil`}
          />
        )}

        <OsisStatCard
          label="Tarif Aktif"
          icon={Coins}
          tone="yellow"
          value={formatRupiah(cfg.nominal_mingguan)}
          valueClassName="text-lg sm:text-xl"
          sub={`per minggu · ${stats.mingguAktifKini} mgg${
            stats.mingguLiburKini > 0
              ? ` (${stats.mingguLiburKini} libur)`
              : ""
          }`}
        />
      </div>

      {/* Distribusi Status Iuran Anggota (khusus mode semua pengurus) */}
      {!hanyaSaya && (
      <OsisPanel
        title="Distribusi Status"
        subtitle="Ketuk status untuk filter daftar anggota"
        icon={Users}
        iconTone="yellow"
        action={
          <Badge variant="secondary" className="tabular">
            {membersCount} org
          </Badge>
        }
        contentClassName="space-y-3"
      >
        {membersCount === 0 ? (
          <p className="text-xs font-semibold text-[var(--gray)] py-4 text-center">
            Belum ada data anggota.
          </p>
        ) : (
          <>
            <div className="flex h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[2px_2px_0_var(--sh)]">
              {statusSegments.map((seg) => {
                if (seg.count <= 0) return null;
                const width = (seg.count / membersCount) * 100;
                const isDimmed =
                  statusFilter !== "semua" && statusFilter !== seg.key;
                return (
                  <button
                    key={seg.key}
                    type="button"
                    title={`${seg.label}: ${seg.count} anggota (${seg.pct}%)`}
                    onClick={() => onToggleStatusFilter(seg.key)}
                    style={{ width: `${width}%` }}
                    className={cn(
                      "h-full border-r border-[var(--bd)]/35 last:border-r-0 transition-opacity cursor-pointer",
                      seg.barCls,
                      isDimmed ? "opacity-30" : "opacity-100 hover:opacity-85",
                    )}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {statusSegments.map((seg) => {
                const active = statusFilter === seg.key;
                return (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() => onToggleStatusFilter(seg.key)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-[11px] border-2 px-2.5 py-1.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-[var(--bd)] bg-[var(--yellow)]/30 shadow-[2px_2px_0_var(--sh)]"
                        : "border-transparent bg-[var(--paper)] hover:bg-[var(--paper-2)]/80",
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className={cn(
                          "h-2.5 w-2.5 shrink-0 rounded-[3px] border border-[var(--bd)]",
                          seg.dotCls,
                        )}
                      />
                      <span className="truncate text-[11.5px] font-black text-[var(--ink)]">
                        {seg.label}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "tabular shrink-0 text-[11px] font-black",
                        seg.textCls,
                      )}
                    >
                      {seg.count}{" "}
                      <span className="text-[10px] font-bold text-[var(--gray)]">
                        ({seg.pct}%)
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </OsisPanel>
      )}

      {/* Rekap Setoran Per Bulan (Grafik Kolom Interaktif) */}
      <OsisPanel
        title="Rekap Setoran Bulanan"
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
            Belum ada setoran tercatat.
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-extrabold text-[var(--gray)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--bd)] bg-emerald-500" />
                Setoran Kas
              </span>
              <span className="tabular">
                Maks {fmtRupiahSingkat(maxBulanVal)}
              </span>
            </div>

            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-2.5 pt-3 pb-2 shadow-[2.5px_2.5px_0_var(--sh)]">
              <div className="relative flex h-[108px] items-end gap-1.5">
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
                  const h =
                    b.total > 0
                      ? Math.max(10, Math.round((b.total / maxBulanVal) * 100))
                      : 0;
                  return (
                    <button
                      key={b.ym}
                      type="button"
                      onClick={() => setSelectedYm(b.ym)}
                      aria-pressed={isSel}
                      title={`${fmtNamaBulanPanjang(b.ym)} · ${formatRupiah(b.total)} (${b.n} setoran)`}
                      className={cn(
                        "relative z-10 flex h-full flex-1 items-end justify-center rounded-t-[8px] px-1 pt-1 transition-colors cursor-pointer",
                        isSel
                          ? "bg-[var(--yellow)]/30"
                          : "hover:bg-[var(--paper-2)]/80",
                      )}
                    >
                      <span
                        className={cn(
                          "w-4 sm:w-5 rounded-t-[5px] transition-all duration-300",
                          h > 0
                            ? isSel
                              ? "border-[1.5px] border-b-0 border-[var(--bd)] bg-sky-500"
                              : "border-[1.5px] border-b-0 border-[var(--bd)] bg-emerald-500"
                            : "h-[3px] bg-[var(--line)]/60",
                        )}
                        style={h > 0 ? { height: `${h}%` } : undefined}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="mt-1.5 flex items-center gap-1.5">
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

            {activeMonth && (
              <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)]/65 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[var(--ink)] truncate">
                      {fmtNamaBulanPanjang(activeMonth.ym)}
                    </div>
                    <div className="text-[10.5px] font-bold text-[var(--gray)] tabular">
                      {activeMonth.n} setoran
                      {!hanyaSaya ? ` · ${activeMonth.penyetor} anggota` : ""}
                    </div>
                  </div>
                  <span className="tabular rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[10.5px] font-black text-[var(--tone-green-fg)]">
                    +{formatRupiah(activeMonth.total)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                      {hanyaSaya ? "Rata-rata / Setor" : "Rata-rata / Org"}
                    </div>
                    <div className="mt-0.5 tabular text-xs font-black text-[var(--ink)] truncate">
                      {formatRupiah(
                        hanyaSaya
                          ? activeMonth.n > 0
                            ? Math.round(activeMonth.total / activeMonth.n)
                            : 0
                          : activeMonth.penyetor > 0
                            ? Math.round(activeMonth.total / activeMonth.penyetor)
                            : 0,
                      )}
                    </div>
                  </div>
                  <div className="rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                      {hanyaSaya ? "Frekuensi" : "Partisipasi"}
                    </div>
                    <div className="mt-0.5 tabular text-xs font-black text-sky-600 dark:text-sky-400 truncate">
                      {hanyaSaya
                        ? `${activeMonth.n}× setor`
                        : membersCount > 0
                          ? `${Math.min(100, Math.round((activeMonth.penyetor / membersCount) * 100))}%`
                          : "0%"}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {perBulan.length > 1 && (
              <div className="space-y-1">
                {perBulan.map((b) => {
                  const isSel = activeMonth?.ym === b.ym;
                  const pctBar = Math.max(
                    8,
                    Math.round((b.total / maxBulanVal) * 100),
                  );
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
                            · {hanyaSaya ? `${b.n}x` : `${b.penyetor} org`}
                          </span>
                        </span>
                        <span className="tabular shrink-0 font-black text-[var(--green)]">
                          +{formatRupiah(b.total)}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            isSel ? "bg-sky-500" : "bg-emerald-500",
                          )}
                          style={{ width: `${pctBar}%` }}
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

      {/* Aturan Kas Aktif */}
      <OsisPanel
        title="Aturan Kas Aktif"
        subtitle="Konfigurasi tarif & jadwal"
        icon={Sliders}
        iconTone="yellow"
        variant="amber"
        action={
          <Badge variant="outline">
            {activeTahun ? String(activeTahun) : "Aktif"}
          </Badge>
        }
        contentClassName="space-y-2 text-xs"
      >
        <div className="flex items-center justify-between py-1 border-b border-[var(--line)]">
          <span className="font-semibold text-[var(--gray)]">
            Tarif Mingguan
          </span>
          <span className="tabular font-black">
            {formatRupiah(cfg.nominal_mingguan)}
          </span>
        </div>
        <div className="flex items-center justify-between py-1 border-b border-[var(--line)]">
          <span className="font-semibold text-[var(--gray)]">Mulai Kas</span>
          <span className="tabular font-black">
            {fmtSlash(cfg.tanggal_mulai)}
          </span>
        </div>
        <div className="flex items-center justify-between py-1 border-b border-[var(--line)]">
          <span className="font-semibold text-[var(--gray)]">Minggu Libur</span>
          <span className="tabular font-black">
            {cfg.minggu_libur.length > 0
              ? `${cfg.minggu_libur.length} minggu`
              : "Tidak ada"}
          </span>
        </div>
        <div className="flex items-center justify-between py-1">
          <span className="font-semibold text-[var(--gray)]">Berjalan</span>
          <span className="tabular font-black">
            {stats.mingguAktifKini} mgg aktif
          </span>
        </div>
        {cfg.catatan && (
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper-2)]/60 p-2.5 text-[11px] font-semibold text-[var(--gray)]">
            {cfg.catatan}
          </div>
        )}
        {canManage && (
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-2"
            onClick={onOpenSetting}
          >
            <Sliders className="h-3.5 w-3.5" />
            Atur Tarif &amp; Libur
          </Button>
        )}
      </OsisPanel>

      {/* Prioritas Tunggakan / Pintas Anggota (khusus mode semua pengurus) */}
      {!hanyaSaya && (
      <OsisPanel
        title={stats.nunggakTotal > 0 ? "Prioritas Tunggakan" : "Pintas Anggota"}
        subtitle="Ketuk nama untuk buka kalender kas"
        icon={Sparkles}
        iconTone={stats.nunggakTotal > 0 ? "red" : "green"}
        action={
          <Badge
            variant={stats.nunggakTotal > 0 ? "default" : "green"}
            className="tabular"
          >
            {stats.nunggakTotal > 0 ? stats.nunggakTotal : membersCount}
          </Badge>
        }
        contentClassName="space-y-1.5"
      >
        {priorityMembers.length === 0 ? (
          <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
            Belum ada data anggota.
          </p>
        ) : (
          <>
            <div className="space-y-1">
              {visiblePriority.map((o) => {
                const p = o.prog;
                return (
                  <button
                    key={o.nama}
                    type="button"
                    onClick={() => onOpenDetail(o.nama)}
                    {...bindContextMenu(() => ({
                      title: o.nama,
                      subtitle: `${formatRupiah(p.totalSetor)} · ${p.persen}%`,
                      badge: "Uang Kas",
                      items: [
                        {
                          label: "Lihat Detail & Kalender",
                          icon: Eye,
                          tone: "blue",
                          onSelect: () => onOpenDetail(o.nama),
                        },
                        {
                          label: "Catat Setoran",
                          icon: Plus,
                          tone: "green",
                          hidden: !canManage,
                          onSelect: () => onOpenSetor(o.nama),
                        },
                        {
                          label: "Salin Status Kas",
                          icon: Copy,
                          onSelect: () =>
                            copyToClipboard(
                              `${o.nama} — Setor ${formatRupiah(p.totalSetor)} (${p.persen}%${p.tunggakanRp > 0 ? `, kurang ${formatRupiah(p.tunggakanRp)}` : ", Lunas"})`,
                              "Status kas disalin!",
                            ),
                        },
                      ],
                    }))}
                    className="w-full rounded-[11px] border-2 border-transparent px-2.5 py-2 text-left transition-colors hover:bg-[var(--paper-2)]/75 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-black text-[var(--ink)]">
                        {o.nama}
                        {o.saya ? " · Saya" : ""}
                      </span>
                      <span
                        className={cn(
                          "tabular shrink-0 text-[11px] font-black",
                          p.statusRingkas === "nunggak"
                            ? "text-[var(--red)]"
                            : p.statusRingkas === "cicil"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-sky-600 dark:text-sky-400",
                        )}
                      >
                        {p.statusRingkas === "dimuka"
                          ? `+${p.dimukaCount} dimuka`
                          : p.statusRingkas === "cicil"
                            ? `−${formatRupiah(p.tunggakanRp)}`
                            : p.statusRingkas === "nunggak"
                              ? `−${formatRupiah(p.tunggakanRp)}`
                              : "Lunas ✓"}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--paper-2)]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            progressBarColorClass(p.persen),
                          )}
                          style={{ width: `${p.persen}%` }}
                        />
                      </div>
                      <span className="tabular shrink-0 text-[10px] font-extrabold text-[var(--gray)]">
                        {p.persen}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {priorityMembers.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllPriority((v) => !v)}
                className="flex w-full items-center justify-center gap-1 rounded-[10px] border-2 border-dashed border-[var(--line)] py-1.5 text-[11px] font-extrabold text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:text-[var(--ink)] cursor-pointer"
              >
                {showAllPriority ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Ringkas daftar</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Lihat semua ({priorityMembers.length})</span>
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
