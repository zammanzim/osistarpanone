import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, ClipboardCheck } from "lucide-react";
import { preloadRoute } from "@/lib/route-preload";
import { cn } from "@/lib/utils";
import type { DashboardStats } from "./dashboard-stats";

function fmtDec(n: number): string {
  return n.toLocaleString("id-ID", {
    minimumFractionDigits: n % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

export interface AgendaCardProps {
  isGlobal: boolean;
  agenda: DashboardStats["agenda"];
}

export function AgendaCard({ isGlobal, agenda }: AgendaCardProps) {
  const agP = agenda.pribadi;
  const agG = agenda.global;

  const agendaRajinLabel = isGlobal
    ? agG.rajinPct >= 75
      ? "Sangat Aktif"
      : agG.rajinPct >= 50
        ? "Aktif"
        : agG.hariAktif30 > 0
          ? "Berjalan"
          : "Kosong"
    : agP.rajinPct >= 75
      ? "Sangat Rajin"
      : agP.rajinPct >= 50
        ? "Rajin"
        : agP.rajinPct >= 25
          ? "Cukup Rutin"
          : agP.hariAktif30 > 0
            ? "Mulai Aktif"
            : "Belum Isi";

  return (
    <Link
      to="/agenda"
      onMouseEnter={() => preloadRoute("/agenda")}
      className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] nb-interactive"
    >
      <div className="h-2 w-full border-b-2 border-[var(--bd)] bg-[var(--tone-purple-fg)]" />
      <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3">
              <CalendarDays className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                {isGlobal ? "Keaktifan Harian OSIS" : "Kerajinan Harianmu"}
              </div>
              <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--tone-purple-fg)] transition-colors">
                {isGlobal ? "Agenda OSIS" : "Agenda Saya"}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--tone-purple-fg)]">
              {agendaRajinLabel}
            </span>
            <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--tone-purple-fg)]" />
          </div>
        </div>

        <div className="min-w-0">
          <div className="tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em] text-[var(--ink)]">
            {(isGlobal ? agG.total : agP.total).toLocaleString("id-ID")}{" "}
            <span className="text-base sm:text-lg font-extrabold text-[var(--gray)]">
              Agenda
            </span>
          </div>
          <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
            {isGlobal
              ? `${agG.hariAktif30} dari 30 hari terakhir aktif · ${agG.nOrang} pengurus rutin unggah`
              : agP.hariAktif30 > 0
                ? `Aktif isi agenda di ${agP.hariAktif30} hari (30 hari terakhir) · total ${agP.hariAktifTotal} hari`
                : agP.total > 0
                  ? `Total ${agP.hariAktifTotal} hari aktif · belum ada unggahan 30 hari terakhir`
                  : "Belum ada dokumentasi agenda yang kamu unggah"}
          </p>
        </div>

        <div className="space-y-2.5 min-w-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[var(--gray)]">
                {isGlobal
                  ? `Kerajinan 30 Hari (${agG.hariAktif30}/30 hari)`
                  : `Kerajinan 30 Hari (${agP.hariAktif30}/${agP.targetHari30} hari aktif)`}
              </span>
              <span className="tabular font-black text-[var(--tone-purple-fg)]">
                {isGlobal ? agG.rajinPct : agP.rajinPct}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className="h-full bg-[var(--tone-purple-fg)] transition-all"
                style={{
                  width: `${isGlobal ? agG.rajinPct : agP.rajinPct}%`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 min-w-0">
            <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-purple-bg)]/60 px-2.5 py-2">
              <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-purple-fg)] truncate">
                Rata/Hari
              </div>
              <div className="tabular mt-0.5 text-sm font-black text-[var(--tone-purple-fg)] truncate">
                {fmtDec(isGlobal ? agG.rataPerHari : agP.rataPerHari)}/hr
              </div>
            </div>
            <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
              <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                Hari (30h)
              </div>
              <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                {isGlobal ? `${agG.hariAktif30}/30 hr` : `${agP.hariAktif30} hr`}
              </div>
            </div>
            <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
              <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                Bulan Ini
              </div>
              <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                {isGlobal ? agG.bulanIni : agP.bulanIni}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

export interface AbsensiCardProps {
  isGlobal: boolean;
  absAll: DashboardStats["absensi"];
}

function getAbsensiColor(
  totalHari: number,
  pct: number,
  isGlobal: boolean,
  nonHadirCount: number,
) {
  if (totalHari === 0) {
    return {
      topBar: "bg-[var(--tone-blue-fg)]",
      icon: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
      badge: "bg-[var(--paper-2)] text-[var(--gray)]",
      value: "text-[var(--ink)]",
      bar: "bg-[var(--tone-blue-fg)]",
      label: "Belum Sesi",
    };
  }
  if (pct >= 90) {
    return {
      topBar: "bg-[var(--tone-blue-fg)]",
      icon: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
      badge: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
      value: "text-[var(--tone-blue-fg)]",
      bar: "bg-[var(--tone-blue-fg)]",
      label:
        !isGlobal && nonHadirCount === 0 ? "Nihil Absen ✓" : "Sangat Baik ✓",
    };
  }
  if (pct >= 70) {
    return {
      topBar: "bg-[var(--green)]",
      icon: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      badge: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      value: "text-[var(--green)]",
      bar: "bg-[var(--green)]",
      label: "Baik",
    };
  }
  if (pct >= 50) {
    return {
      topBar: "bg-[var(--yellow)]",
      icon: "bg-[var(--yellow)] text-[var(--on-yellow)]",
      badge: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
      value: "text-[var(--tone-amber-fg)]",
      bar: "bg-[var(--yellow)]",
      label: "Cukup",
    };
  }
  return {
    topBar: "bg-[var(--red)]",
    icon: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
    badge: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
    value: "text-[var(--red)]",
    bar: "bg-[var(--red)]",
    label: "Perlu Naik",
  };
}

export function AbsensiCard({ isGlobal, absAll }: AbsensiCardProps) {
  const absView = isGlobal ? absAll.global : absAll.pribadi;
  const absColor = getAbsensiColor(
    absAll.totalHari,
    absView.pct,
    isGlobal,
    absView.nIzin + absView.nSakit + absView.nAlpha,
  );

  return (
    <Link
      to="/absensi"
      onMouseEnter={() => preloadRoute("/absensi")}
      className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] nb-interactive"
    >
      <div
        className={cn(
          "h-2 w-full border-b-2 border-[var(--bd)]",
          absColor.topBar,
        )}
      />
      <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                absColor.icon,
              )}
            >
              <ClipboardCheck className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                {isGlobal ? "Presensi Rapat OSIS" : "Kehadiran Rapatmu"}
              </div>
              <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                {isGlobal ? "Absensi Rutin OSIS" : "Absensi Rutin"}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={cn(
                "rounded-full border-2 border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black",
                absColor.badge,
              )}
            >
              {isGlobal && absAll.totalHari > 0
                ? `${absColor.label} · ${absAll.totalHari} Sesi`
                : absColor.label}
            </span>
            <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
          </div>
        </div>

        <div className="min-w-0">
          <div
            className={cn(
              "tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em]",
              absColor.value,
            )}
          >
            {absView.pct}%{" "}
            <span className="text-base sm:text-lg font-extrabold text-[var(--gray)]">
              Hadir
            </span>
          </div>
          <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
            {absAll.totalHari === 0
              ? "Belum ada sesi rapat rutin yang dicatat"
              : isGlobal
                ? `Rata-rata dari ${absAll.global.rosterCount} pengurus dalam ${absAll.totalHari} sesi rapat`
                : `Hadir ${absAll.pribadi.nHadir} dari ${absAll.totalHari} sesi rapat rutin`}
          </p>
        </div>

        <div className="space-y-2.5 min-w-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[var(--gray)]">Tingkat Kehadiran</span>
              <span className={cn("tabular font-black", absColor.value)}>
                {absView.pct}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className={cn("h-full transition-all", absColor.bar)}
                style={{ width: `${absView.pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 min-w-0">
            <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-green-bg)]/60 px-1.5 py-1.5 text-center">
              <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-green-fg)] leading-tight">
                {absView.nHadir}
              </div>
              <div className="text-[9px] font-black uppercase text-[var(--tone-green-fg)] truncate">
                Hadir
              </div>
            </div>
            <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-amber-bg)]/65 px-1.5 py-1.5 text-center">
              <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-amber-fg)] leading-tight">
                {absView.nIzin}
              </div>
              <div className="text-[9px] font-black uppercase text-[var(--tone-amber-fg)] truncate">
                Izin
              </div>
            </div>
            <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-blue-bg)]/65 px-1.5 py-1.5 text-center">
              <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-blue-fg)] leading-tight">
                {absView.nSakit}
              </div>
              <div className="text-[9px] font-black uppercase text-[var(--tone-blue-fg)] truncate">
                Sakit
              </div>
            </div>
            <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-red-bg)]/65 px-1.5 py-1.5 text-center">
              <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-red-fg)] leading-tight">
                {absView.nAlpha}
              </div>
              <div className="text-[9px] font-black uppercase text-[var(--tone-red-fg)] truncate">
                Alpha
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
