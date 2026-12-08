import { Link } from "react-router-dom";
import { ArrowUpRight, PiggyBank, Wallet } from "lucide-react";
import { preloadRoute } from "@/lib/route-preload";
import { cn, formatRupiah } from "@/lib/utils";
import type { DashboardStats, TabunganStats } from "./dashboard-stats";

export interface TabunganCardProps {
  isGlobal: boolean;
  tabView: TabunganStats;
}

export function TabunganCard({ isGlobal, tabView }: TabunganCardProps) {
  return (
    <Link
      to="/tabungan"
      onMouseEnter={() => preloadRoute("/tabungan")}
      className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] nb-interactive"
    >
      <div className="h-2 w-full border-b-2 border-[var(--bd)] bg-[var(--yellow)]" />
      <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3">
              <PiggyBank className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                {isGlobal ? "Kas Tabungan OSIS" : "Simpanan Pribadi"}
              </div>
              <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                {isGlobal ? "Tabungan OSIS" : "Tabungan Saya"}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--tone-amber-fg)]">
              {isGlobal
                ? `${tabView.penabungCount} Penabung`
                : tabView.bulanMasuk > 0
                  ? `+${formatRupiah(tabView.bulanMasuk)}`
                  : tabView.saldo > 0
                    ? "Aktif"
                    : "Kosong"}
            </span>
            <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
          </div>
        </div>

        <div className="min-w-0">
          <div className="tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em] text-[var(--ink)] break-words">
            {formatRupiah(tabView.saldo)}
          </div>
          <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
            {tabView.bulanMasuk > 0
              ? `Masuk ${formatRupiah(tabView.bulanMasuk)} di bulan ini`
              : tabView.totalRows > 0
                ? isGlobal
                  ? `Akumulasi dari ${tabView.totalRows} transaksi`
                  : `${tabView.nSetor}x setoran tercatat di angkatan ini`
                : "Belum ada transaksi tabungan tercatat"}
          </p>
        </div>

        <div className="space-y-2.5 min-w-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[var(--gray)]">Verifikasi Bendahara</span>
              <span className="tabular font-black text-[var(--ink)]">
                {tabView.totalRows > 0 ? `${tabView.tercekPct}%` : "—"}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className="h-full bg-[var(--yellow)] transition-all"
                style={{
                  width: `${tabView.totalRows > 0 ? tabView.tercekPct : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 min-w-0">
            <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
              <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                Setoran
              </div>
              <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                {tabView.nSetor}x
              </div>
            </div>
            <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
              <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                {isGlobal ? "Penarikan" : "Tarik"}
              </div>
              <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                {tabView.nTarik}x
              </div>
            </div>
            <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-amber-bg)]/55 px-2.5 py-2">
              <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-amber-fg)] truncate">
                Blm Cek
              </div>
              <div className="tabular mt-0.5 text-sm font-black text-[var(--tone-amber-fg)] truncate">
                {tabView.belumCek}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

export interface UangKasCardProps {
  isGlobal: boolean;
  kasCfg: DashboardStats["uangKas"];
}

export function UangKasCard({ isGlobal, kasCfg }: UangKasCardProps) {
  const kasP = kasCfg.pribadi;
  const kasG = kasCfg.global;
  const kasNunggak = isGlobal
    ? kasG.saldoOsis < 0
    : Boolean(kasP.prog && kasP.prog.tunggakanRp > 0);
  const kasAman = isGlobal
    ? kasG.saldoOsis > 0
    : Boolean(
        kasP.prog && kasP.prog.tunggakanRp === 0 && kasP.prog.aktifKini > 0,
      );
  const kasProgressPct = isGlobal
    ? kasG.rasioSisaPct
    : kasP.prog
      ? kasP.prog.persen
      : kasP.totalSetor > 0
        ? 100
        : 0;

  return (
    <Link
      to={isGlobal ? "/keuangan" : "/uang-kas"}
      onMouseEnter={() => preloadRoute(isGlobal ? "/keuangan" : "/uang-kas")}
      className={cn(
        "group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] shadow-[5px_5px_0_var(--sh)] nb-interactive",
        kasAman ? "osis-stat-mint" : "bg-[var(--surface)]",
      )}
    >
      <div
        className={cn(
          "h-2 w-full border-b-2 border-[var(--bd)]",
          kasNunggak
            ? "bg-[var(--red)]"
            : kasAman
              ? "bg-[var(--green)]"
              : "bg-[var(--tone-blue-fg)]",
        )}
      />
      <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                kasNunggak
                  ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                  : kasAman
                    ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                    : "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
              )}
            >
              <Wallet className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                {isGlobal ? "Saldo Keuangan OSIS" : "Saldo Uang Kasmu"}
              </div>
              <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                {isGlobal ? "Saldo Kas OSIS" : "Uang Kas Saya"}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={cn(
                "rounded-full border-2 border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black",
                kasNunggak
                  ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                  : kasAman
                    ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                    : "bg-[var(--paper-2)] text-[var(--gray)]",
              )}
            >
              {isGlobal
                ? `${kasG.nTransaksi} Transaksi`
                : !kasCfg.hasConfig
                  ? "Belum Diatur"
                  : !kasP.prog
                    ? kasP.nSetor > 0
                      ? `${kasP.nSetor}x Setor`
                      : "Non-Roster"
                    : kasP.prog.tunggakanRp > 0
                      ? `Kurang ${formatRupiah(kasP.prog.tunggakanRp)}`
                      : kasP.prog.statusRingkas === "dimuka"
                        ? "Lebih Bayar ✓"
                        : "Lunas ✓"}
            </span>
            <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
          </div>
        </div>

        <div className="min-w-0">
          <div
            className={cn(
              "tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em] break-words",
              kasNunggak
                ? "text-[var(--red)]"
                : kasAman
                  ? "text-[var(--green)]"
                  : "text-[var(--ink)]",
            )}
          >
            {formatRupiah(isGlobal ? kasG.saldoOsis : kasP.totalSetor)}
          </div>
          <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
            {isGlobal
              ? kasG.hasKasRingkas
                ? `Saldo akhir kas OSIS dari seluruh pemasukan & pengeluaran`
                : `Total akumulasi seluruh setoran uang kas OSIS`
              : kasP.nSetor > 0
                ? `Total seluruh saldo uang kasmu dari ${kasP.nSetor}x setoran`
                : "Belum ada setoran uang kas tercatat"}
          </p>
        </div>

        <div className="space-y-2.5 min-w-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[var(--gray)]">
                {isGlobal
                  ? "Rasio Sisa Saldo vs Pemasukan"
                  : "Progres Kelunasan Kas"}
              </span>
              <span className="tabular font-black text-[var(--ink)]">
                {isGlobal || kasCfg.hasConfig ? `${kasProgressPct}%` : "—"}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className={cn(
                  "h-full transition-all",
                  kasNunggak ? "bg-[var(--red)]" : "bg-[var(--green)]",
                )}
                style={{ width: `${kasProgressPct}%` }}
              />
            </div>
          </div>

          {isGlobal ? (
            <div className="grid grid-cols-3 gap-2 min-w-0">
              <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-green-bg)]/55 px-2.5 py-2">
                <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-green-fg)] truncate">
                  Masuk
                </div>
                <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--tone-green-fg)] truncate">
                  {formatRupiah(kasG.masukOsis)}
                </div>
              </div>
              <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-red-bg)]/55 px-2.5 py-2">
                <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-red-fg)] truncate">
                  Keluar
                </div>
                <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--tone-red-fg)] truncate">
                  {formatRupiah(kasG.keluarOsis)}
                </div>
              </div>
              <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                  Iuran Kas
                </div>
                <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--ink)] truncate">
                  {formatRupiah(kasG.totalIuran)}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 min-w-0">
              <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                  Setoran
                </div>
                <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                  {kasP.nSetor}x
                </div>
              </div>
              <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                  Bulan Ini
                </div>
                <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--ink)] truncate">
                  {formatRupiah(kasP.bulanIni)}
                </div>
              </div>
              <div
                className={cn(
                  "min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] px-2.5 py-2",
                  kasNunggak
                    ? "bg-[var(--tone-red-bg)]/60"
                    : "bg-[var(--tone-green-bg)]/55",
                )}
              >
                <div
                  className={cn(
                    "text-[9.5px] font-black uppercase tracking-wider truncate",
                    kasNunggak
                      ? "text-[var(--tone-red-fg)]"
                      : "text-[var(--tone-green-fg)]",
                  )}
                >
                  {kasNunggak
                    ? "Kurang"
                    : kasP.prog && kasP.prog.saldoLebih > 0
                      ? "Lebih"
                      : "Tunggakan"}
                </div>
                <div
                  className={cn(
                    "tabular mt-0.5 text-xs sm:text-sm font-black truncate",
                    kasNunggak
                      ? "text-[var(--tone-red-fg)]"
                      : "text-[var(--tone-green-fg)]",
                  )}
                >
                  {kasNunggak
                    ? formatRupiah(kasP.prog?.tunggakanRp || 0)
                    : kasP.prog && kasP.prog.saldoLebih > 0
                      ? `+${formatRupiah(kasP.prog.saldoLebih)}`
                      : "Rp 0"}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
