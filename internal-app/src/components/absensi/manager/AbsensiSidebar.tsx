import {
  Award,
  BarChart3,
  Calendar,
  CalendarDays,
  GraduationCap,
  MailOpen,
  SlidersHorizontal,
  Stethoscope,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { fmtTanggalPanjang, fmtTanggalRail, normText } from "@/api/absensi";
import { cn } from "@/lib/utils";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  AbsensiViewTab,
  DateRailItem,
  StatsHadir,
  StatsTidakHadir,
  TopPersonItem,
} from "./absensi-manager-helpers";

export interface AbsensiSidebarProps {
  viewTab: AbsensiViewTab;
  statsHadir: StatsHadir;
  statsTidakHadir: StatsTidakHadir;
  filterStatus: string;
  filterTanggal: string;
  q: string;
  canManage: boolean;
  tahunAktifList: number[];
  tahunFokus: number | null;
  rosterCountPerTahun: Map<number, number>;
  dateRail: DateRailItem[];
  topList: TopPersonItem[];
  onToggleFilterStatus: (status: "izin" | "sakit" | "alpha") => void;
  onOpenSetting: () => void;
  onSelectTahunFokus: (tahun: number) => void;
  onSelectTanggal: (tanggal: string) => void;
  onToggleTopPerson: (nama: string) => void;
}

export function AbsensiSidebar({
  viewTab,
  statsHadir,
  statsTidakHadir,
  filterStatus,
  filterTanggal,
  q,
  canManage,
  tahunAktifList,
  tahunFokus,
  rosterCountPerTahun,
  dateRail,
  topList,
  onToggleFilterStatus,
  onOpenSetting,
  onSelectTahunFokus,
  onSelectTanggal,
  onToggleTopPerson,
}: AbsensiSidebarProps) {
  return (
    <aside className="osis-side">
      {viewTab === "tidak" ? (
        <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Tingkat Hadir"
            value={`${statsHadir.pct}%`}
            sub={`${statsHadir.nHadir} hadir · ${statsTidakHadir.totalSesi} tidak hadir (${statsHadir.tglSub})`}
            icon={UserCheck}
            tone="green"
            surface="mint"
            valueClassName="text-[var(--green)]"
          />

          <OsisStatCard
            label="Izin"
            value={statsTidakHadir.izin}
            sub={statsTidakHadir.tglSub}
            icon={MailOpen}
            tone="yellow"
            surface="amber"
            valueClassName="text-[var(--tone-amber-fg)]"
            active={filterStatus === "izin"}
            onClick={() => onToggleFilterStatus("izin")}
          />

          <OsisStatCard
            label="Sakit"
            value={statsTidakHadir.sakit}
            sub={statsTidakHadir.tglSub}
            icon={Stethoscope}
            tone="blue"
            valueClassName="text-[var(--tone-blue-fg)]"
            active={filterStatus === "sakit"}
            onClick={() => onToggleFilterStatus("sakit")}
          />

          <OsisStatCard
            label="Alpha"
            value={statsTidakHadir.alpha}
            sub={`${statsTidakHadir.totalCatatan} catatan · ${statsTidakHadir.hariUnik} hari`}
            icon={UserX}
            tone="red"
            valueClassName="text-[var(--red)]"
            active={filterStatus === "alpha"}
            onClick={() => onToggleFilterStatus("alpha")}
          />
        </div>
      ) : (
        <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Tingkat Hadir"
            value={`${statsHadir.pct}%`}
            sub={`${statsHadir.nTk} tidak hadir di sesi ini`}
            icon={Award}
            tone="green"
            surface="mint"
            valueClassName="text-[var(--green)]"
          />

          <OsisStatCard
            label="Hadir Sesi Ini"
            value={statsHadir.nHadir}
            sub={statsHadir.tglSub}
            icon={UserCheck}
            tone="green"
            valueClassName="text-[var(--green)]"
          />

          <OsisStatCard
            label="Sesi Tercatat"
            value={statsHadir.totalHari}
            sub={`${statsHadir.manualDays} sesi langsung`}
            icon={CalendarDays}
            tone="blue"
            valueClassName="text-[var(--tone-blue-fg)]"
          />

          <OsisStatCard
            label="Roster Aktif"
            value={statsHadir.rosterLen}
            sub={statsHadir.tahunLbl}
            icon={Users}
            tone="yellow"
            surface="amber"
            valueClassName="text-[var(--tone-amber-fg)]"
          />
        </div>
      )}

      {(tahunAktifList.length > 0 || canManage) && (
        <OsisPanel
          title="Periode Roster"
          icon={GraduationCap}
          iconTone="yellow"
          contentClassName="p-3.5 sm:p-4"
          action={
            canManage ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={onOpenSetting}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Atur</span>
              </Button>
            ) : undefined
          }
        >
          {tahunAktifList.length === 0 ? (
            <p className="text-xs font-semibold text-[var(--gray)]">
              Belum ada tahun aktif dipilih. Klik <b>Atur</b> untuk memilih.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {tahunAktifList.map((t) => {
                const active = tahunFokus === t;
                const cnt = rosterCountPerTahun.get(t) || 0;
                return (
                  <Button
                    key={t}
                    type="button"
                    variant={active ? "dark" : "outline"}
                    size="sm"
                    onClick={() => onSelectTahunFokus(t)}
                    className="h-8 text-xs tabular"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{t}</span>
                    {cnt > 0 && (
                      <span className="rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.2 text-[10px] font-black text-[var(--on-yellow)] tabular">
                        {cnt}
                      </span>
                    )}
                  </Button>
                );
              })}
            </div>
          )}
        </OsisPanel>
      )}

      <OsisPanel
        title="Riwayat Tanggal"
        icon={CalendarDays}
        iconTone="blue"
        contentClassName="p-3.5 sm:p-4"
        action={
          <Badge variant="dark" className="tabular">
            {dateRail.length}
          </Badge>
        }
      >
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onSelectTanggal("")}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
              !filterTanggal
                ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)]",
            )}
          >
            <div className="min-w-0">
              <div className="text-xs font-extrabold">Semua Tanggal</div>
              <div className="text-[11px] font-semibold opacity-75">
                Tampilkan seluruh riwayat
              </div>
            </div>
            <Badge
              variant={!filterTanggal ? "yellow" : "outline"}
              className="tabular shrink-0"
            >
              {dateRail.length} hari
            </Badge>
          </button>

          {dateRail.map((item) => {
            const active = filterTanggal === item.tanggal;
            return (
              <button
                key={item.tanggal}
                type="button"
                onClick={() => onSelectTanggal(active ? "" : item.tanggal)}
                title={fmtTanggalPanjang(item.tanggal)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                  active
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                )}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold">
                    {fmtTanggalRail(item.tanggal)}
                  </div>
                  <div className="truncate text-[11px] font-semibold opacity-75">
                    {item.keg || "Tanpa nama kegiatan"}
                  </div>
                </div>
                <Badge
                  variant={active ? "dark" : "secondary"}
                  className="shrink-0 tabular"
                >
                  {item.badge}
                </Badge>
              </button>
            );
          })}
        </div>
      </OsisPanel>

      <OsisPanel
        title={
          viewTab === "tidak" ? "Top Ketidakhadiran" : "Kehadiran Teraktif"
        }
        icon={viewTab === "tidak" ? BarChart3 : Award}
        iconTone={viewTab === "tidak" ? "red" : "green"}
        contentClassName="p-3.5 sm:p-4"
      >
        {topList.length === 0 ? (
          <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
            {viewTab === "tidak"
              ? "Belum ada catatan ketidakhadiran."
              : "Belum ada data hadir."}
          </div>
        ) : (
          <div className="space-y-1.5">
            {topList.map((o, i) => {
              const isFiltered = normText(q) === normText(o.nama);
              return (
                <button
                  key={o.nama}
                  type="button"
                  onClick={() => onToggleTopPerson(isFiltered ? "" : o.nama)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-[12px] border-2 px-2.5 py-2 text-left transition-all cursor-pointer",
                    isFiltered
                      ? "border-[var(--bd)] bg-[var(--yellow)]/35 shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] text-[11px] font-black tabular shadow-[1.5px_1.5px_0_var(--sh)]",
                      i === 0
                        ? "bg-[var(--red)] text-white"
                        : i === 1
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)]",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold">
                      {o.nama}
                    </div>
                    <div className="truncate text-[11px] font-semibold text-[var(--gray)] tabular">
                      {o.sub}
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0 tabular">
                    {o.badge}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </OsisPanel>
    </aside>
  );
}
