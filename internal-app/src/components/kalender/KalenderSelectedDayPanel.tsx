import type * as React from "react";
import { Bell, Plus } from "lucide-react";
import type { KalenderRow } from "@/api/kalender";
import { cn } from "@/lib/utils";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { OsisPanel } from "@/components/osis/OsisKit";
import { Button } from "@/components/ui/button";
import {
  buildEntryContextMenu,
  entryPillColor,
  fmtJam,
  fmtTanggalPanjang,
  type UnifiedEntry,
} from "./kalender-helpers";

export interface KalenderSelectedDayPanelProps {
  panelRef: React.RefObject<HTMLElement | null>;
  tglPilih: string;
  dayHighlight: boolean;
  bolehTambah: boolean;
  entries: UnifiedEntry[];
  jadwalList: KalenderRow[];
  bisaKendali: (sekbidId: number | null | undefined) => boolean;
  namaSekbid: (sekbidId: number | null | undefined) => string;
  togglePending: boolean;
  onAddForDate: (ymd: string) => void;
  onSelectEntry: (uid: string) => void;
  onToggleSelesai: (entry: UnifiedEntry) => void;
  onEditKalender: (row: KalenderRow) => void;
  onDeleteKalender: (row: KalenderRow) => void;
}

export function KalenderSelectedDayPanel({
  panelRef,
  tglPilih,
  dayHighlight,
  bolehTambah,
  entries,
  jadwalList,
  bisaKendali,
  namaSekbid,
  togglePending,
  onAddForDate,
  onSelectEntry,
  onToggleSelesai,
  onEditKalender,
  onDeleteKalender,
}: KalenderSelectedDayPanelProps) {
  return (
    <aside ref={panelRef} className="osis-side scroll-mt-24">
      <OsisPanel
        title={fmtTanggalPanjang(tglPilih)}
        subtitle="Jadwal tanggal terpilih"
        icon={Bell}
        iconTone="yellow"
        className={cn(
          "transition-all duration-300",
          dayHighlight &&
            "ring-4 ring-[var(--yellow)] ring-offset-2 ring-offset-[var(--paper)]",
        )}
        contentClassName="space-y-2.5"
        action={
          bolehTambah ? (
            <Button
              size="icon-sm"
              onClick={() => onAddForDate(tglPilih)}
              title="Tambah jadwal di tanggal ini"
            >
              <Plus className="h-4 w-4" />
            </Button>
          ) : undefined
        }
      >
        {entries.length === 0 ? (
          <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] p-6 text-center space-y-2">
            <p className="text-xs font-bold text-[var(--gray)]">
              Tidak ada jadwal pada tanggal ini.
            </p>
            {bolehTambah && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAddForDate(tglPilih)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Isi Jadwal</span>
              </Button>
            )}
          </div>
        ) : (
          entries.map((it) => (
            <button
              key={it.uid}
              type="button"
              onClick={() => onSelectEntry(it.uid)}
              {...bindContextMenu(() =>
                buildEntryContextMenu(it, {
                  jadwalList,
                  bisaKendali,
                  togglePending,
                  onOpenDetail: onSelectEntry,
                  onToggleSelesai,
                  onEdit: onEditKalender,
                  onDelete: onDeleteKalender,
                }),
              )}
              className="w-full rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 text-left shadow-[2px_2px_0_var(--sh)] transition-colors hover:bg-[var(--paper-2)] cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase",
                    entryPillColor(it.sumber, it.selesai),
                  )}
                >
                  {it.kategoriLabel}
                </span>
                <span className="text-[11px] font-bold text-[var(--gray)]">
                  {fmtJam(it.jamMulai, it.jamSelesai)}
                </span>
              </div>
              <div className="text-sm font-black leading-snug">{it.judul}</div>
              <div className="text-[11px] font-semibold text-[var(--gray)]">
                {namaSekbid(it.sekbidId)}
                {it.lokasi ? ` · 📍 ${it.lokasi}` : ""}
              </div>
            </button>
          ))
        )}
      </OsisPanel>
    </aside>
  );
}
