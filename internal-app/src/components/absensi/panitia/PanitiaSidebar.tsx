import {
  CalendarDays,
  CheckCircle2,
  Hourglass,
  Network,
  Users,
  UserX,
} from "lucide-react";
import {
  fmtTanggalPendek,
  type AbsensiAcaraRow,
  type AbsensiPanitiaRow,
} from "@/api/absensi";
import { cn } from "@/lib/utils";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { hitungRekapAcara, type RekapAcara } from "./panitia-helpers";

export interface PanitiaSidebarProps {
  activeAcara: AbsensiAcaraRow | null;
  activeRekap: RekapAcara;
  pctHadir: number;
  loadingAcara: boolean;
  acaraListCount: number;
  railList: AbsensiAcaraRow[];
  panitiaByAcara: (acaraId: number) => AbsensiPanitiaRow[];
  sieList: Array<[string, { hadir: number; total: number }]>;
  filterSie: string;
  onSelectAcara: (acaraId: number) => void;
  onToggleSie: (sie: string) => void;
}

export function PanitiaSidebar({
  activeAcara,
  activeRekap,
  pctHadir,
  loadingAcara,
  acaraListCount,
  railList,
  panitiaByAcara,
  sieList,
  filterSie,
  onSelectAcara,
  onToggleSie,
}: PanitiaSidebarProps) {
  return (
    <aside className="osis-side">
      <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Panitia Ditetapkan"
          value={activeRekap.total}
          sub={
            <span className="block truncate">
              {activeAcara?.nama_acara || "belum ada acara"}
            </span>
          }
          icon={Users}
          tone="blue"
          valueClassName="text-[var(--tone-blue-fg)]"
        />

        <OsisStatCard
          label="Ada / Hadir"
          value={activeRekap.hadir}
          sub={`${pctHadir}% dari panitia`}
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          valueClassName="text-[var(--green)]"
        />

        <OsisStatCard
          label="Izin / Sakit / Alpha"
          value={activeRekap.tidak}
          sub={`${activeRekap.izin} Izin · ${activeRekap.sakit} Sakit · ${activeRekap.alpha} Alpha`}
          icon={UserX}
          tone="red"
          valueClassName="text-[var(--red)]"
        />

        <OsisStatCard
          label="Belum Dicek"
          value={activeRekap.belum}
          sub={
            activeRekap.belum === 0 && activeRekap.total > 0
              ? "semua sudah dicek"
              : "menunggu absen"
          }
          icon={Hourglass}
          tone="yellow"
          surface="amber"
          valueClassName="text-[var(--tone-amber-fg)]"
        />
      </div>

      <OsisPanel
        title="Acara Kepanitiaan"
        icon={CalendarDays}
        iconTone="yellow"
        contentClassName="p-3.5 sm:p-4"
        action={
          <Badge variant="dark" className="tabular">
            {railList.length}
          </Badge>
        }
      >
        {loadingAcara ? (
          <ListRowsSkeleton rows={3} compact />
        ) : railList.length === 0 ? (
          <div className="py-6 text-center text-xs font-semibold text-[var(--gray)]">
            {acaraListCount > 0
              ? "Tidak ada acara sesuai filter."
              : "Belum ada acara kepanitiaan."}
          </div>
        ) : (
          <div className="space-y-1.5">
            {railList.map((a) => {
              const st = hitungRekapAcara(panitiaByAcara(a.id));
              const isAktif = activeAcara?.id === a.id;
              const done = st.total > 0 && st.belum === 0;
              const sub =
                fmtTanggalPendek(a.tanggal) + (a.lokasi ? ` · ${a.lokasi}` : "");
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onSelectAcara(a.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2.5 text-left transition-all cursor-pointer",
                    isAktif
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black">
                      {a.nama_acara}
                    </div>
                    <div className="truncate text-[11px] font-semibold opacity-75">
                      {sub}
                    </div>
                  </div>
                  <Badge
                    variant={done ? "green" : isAktif ? "dark" : "outline"}
                    className="shrink-0 tabular"
                  >
                    {st.hadir}/{st.total} Ada
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </OsisPanel>

      {sieList.length > 0 && (
        <OsisPanel
          title="Rekap per Sie / Tugas"
          icon={Network}
          iconTone="purple"
          contentClassName="p-3.5 sm:p-4"
          action={
            <Badge variant="outline" className="tabular">
              {sieList.length}
            </Badge>
          }
        >
          <div className="space-y-1.5">
            {sieList.map(([lbl, inf]) => {
              const on = filterSie === lbl;
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => onToggleSie(lbl)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-[10px] border-2 px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer",
                    on
                      ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)]",
                  )}
                >
                  <span className="truncate">{lbl}</span>
                  <Badge
                    variant={on ? "yellow" : "secondary"}
                    className="shrink-0 tabular"
                  >
                    {inf.hadir}/{inf.total} Ada
                  </Badge>
                </button>
              );
            })}
          </div>
        </OsisPanel>
      )}
    </aside>
  );
}
