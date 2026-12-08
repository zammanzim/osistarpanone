import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { OsisPanel } from "@/components/osis/OsisKit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MemberStatItem, RekapSortMode } from "./absensi-manager-helpers";

export interface AbsensiTabRekapProps {
  totalSesi: number;
  tahunFokus: number | null;
  rekapSort: RekapSortMode;
  onRekapSortChange: (sort: RekapSortMode) => void;
  list: MemberStatItem[];
}

export function AbsensiTabRekap({
  totalSesi,
  tahunFokus,
  rekapSort,
  onRekapSortChange,
  list,
}: AbsensiTabRekapProps) {
  return (
    <OsisPanel
      title="Rekap Kehadiran Per Pengurus"
      subtitle={`Total ${totalSesi} sesi tercatat${tahunFokus ? ` · Periode ${tahunFokus}` : ""}`}
      icon={BarChart3}
      iconTone="yellow"
      contentClassName="p-0"
      action={
        <div className="w-48">
          <Select
            value={rekapSort}
            onValueChange={(v) => onRekapSortChange(v as RekapSortMode)}
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tidak-desc">Terbanyak Tidak Hadir</SelectItem>
              <SelectItem value="hadir-desc">Kehadiran Tertinggi</SelectItem>
              <SelectItem value="nama">Nama A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>
      }
    >
      {list.length === 0 ? (
        <div className="p-10 text-center text-xs font-semibold text-[var(--gray)]">
          Belum ada data roster / kehadiran pada filter ini.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b-2 border-[var(--bd)] bg-[var(--paper-2)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
              <tr>
                <th className="w-10 px-4 py-2.5">No</th>
                <th className="px-4 py-2.5">Pengurus</th>
                <th className="px-3 py-2.5 text-center">Hadir</th>
                <th className="px-3 py-2.5 text-center">Izin</th>
                <th className="px-3 py-2.5 text-center">Sakit</th>
                <th className="px-3 py-2.5 text-center">Alpha</th>
                <th className="w-36 px-4 py-2.5">Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {list.map((m, i) => (
                <tr key={m.nama} className="hover:bg-[var(--paper-2)]/50">
                  <td className="px-4 py-2.5 font-bold text-[var(--gray)] tabular">
                    {i + 1}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-extrabold">{m.nama}</div>
                    {(m.jabatan || m.kelas) && (
                      <div className="text-[11px] font-semibold text-[var(--gray)]">
                        {[m.jabatan, m.kelas].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-center font-black text-[var(--green)] tabular">
                    {m.hadir}
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold text-[var(--tone-amber-fg)] tabular">
                    {m.izin}
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold text-[var(--tone-blue-fg)] tabular">
                    {m.sakit}
                  </td>
                  <td className="px-3 py-2.5 text-center font-black text-[var(--red)] tabular">
                    {m.alpha}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                        <div
                          className={cn(
                            "h-full",
                            m.pct >= 80
                              ? "bg-[var(--green)]"
                              : m.pct >= 50
                                ? "bg-[var(--yellow)]"
                                : "bg-[var(--red)]",
                          )}
                          style={{ width: `${m.pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-black tabular">
                        {m.pct}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </OsisPanel>
  );
}
