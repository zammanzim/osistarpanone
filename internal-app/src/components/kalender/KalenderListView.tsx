import { ChevronRight } from "lucide-react";
import type { KalenderRow } from "@/api/kalender";
import { cn } from "@/lib/utils";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  buildEntryContextMenu,
  entryPillColor,
  fmtJam,
  fmtTanggalPendek,
  type UnifiedEntry,
} from "./kalender-helpers";

export interface KalenderListViewProps {
  entries: UnifiedEntry[];
  jadwalList: KalenderRow[];
  bisaKendali: (sekbidId: number | null | undefined) => boolean;
  namaSekbid: (sekbidId: number | null | undefined) => string;
  togglePending: boolean;
  onSelectEntry: (uid: string) => void;
  onToggleSelesai: (entry: UnifiedEntry) => void;
  onEditKalender: (row: KalenderRow) => void;
  onDeleteKalender: (row: KalenderRow) => void;
}

export function KalenderListView({
  entries,
  jadwalList,
  bisaKendali,
  namaSekbid,
  togglePending,
  onSelectEntry,
  onToggleSelesai,
  onEditKalender,
  onDeleteKalender,
}: KalenderListViewProps) {
  return (
    <div className="space-y-2.5">
      {entries.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm font-bold text-[var(--gray)]">
            Belum ada entri kalender sesuai filter.
          </CardContent>
        </Card>
      ) : (
        [...entries]
          .sort((a, b) => b.mulai.localeCompare(a.mulai))
          .map((it) => (
            <Card
              key={it.uid}
              interactive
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
            >
              <CardContent className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase",
                        entryPillColor(it.sumber, it.selesai),
                      )}
                    >
                      {it.kategoriLabel}
                    </span>
                    <Badge variant="outline">{namaSekbid(it.sekbidId)}</Badge>
                    {it.selesai && it.sumber === "kalender" && (
                      <Badge variant="green">Selesai</Badge>
                    )}
                  </div>
                  <div className="text-base font-black">{it.judul}</div>
                  <div className="text-xs font-semibold text-[var(--gray)]">
                    {fmtTanggalPendek(it.mulai)} ·{" "}
                    {fmtJam(it.jamMulai, it.jamSelesai)}
                    {it.lokasi ? ` · 📍 ${it.lokasi}` : ""}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--gray)] hidden sm:block" />
              </CardContent>
            </Card>
          ))
      )}
    </div>
  );
}
