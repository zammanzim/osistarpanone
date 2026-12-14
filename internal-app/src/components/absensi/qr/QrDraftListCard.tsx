import * as React from "react";
import { Plus, Repeat, X } from "lucide-react";
import {
  cocokQuery,
  fmtJam,
  labelAbsensiStatus,
  normText,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
} from "@/api/absensi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  metodeLabel,
  statusBadgeVariant,
  type QrRosterCandidate,
} from "../AbsensiQrShared";

export interface QrDraftListCardProps {
  sesiAktif: QrSesiItem;
  roster: QrRosterCandidate[];
  manualOpen: boolean;
  manualStatus: AbsensiStatus;
  manualAlasan: string;
  manualQ: string;
  manualBusy: boolean;
  onManualStatusChange: (status: AbsensiStatus) => void;
  onManualAlasanChange: (alasan: string) => void;
  onManualQChange: (q: string) => void;
  onTambahManual: (item: QrRosterCandidate) => Promise<void>;
  onCycleDraftStatus: (row: QrDraftItem) => Promise<void>;
  onHapusDraft: (draftId: number) => Promise<void>;
}

/**
 * Daftar masuk draft QR (dirancang bersih langsung di dalam OsisPanel tanpa double-box).
 */
export function QrDraftListCard({
  sesiAktif,
  roster,
  manualOpen,
  manualStatus,
  manualAlasan,
  manualQ,
  manualBusy,
  onManualStatusChange,
  onManualAlasanChange,
  onManualQChange,
  onTambahManual,
  onCycleDraftStatus,
  onHapusDraft,
}: QrDraftListCardProps) {
  const manualCandidates = React.useMemo(() => {
    if (!manualOpen) return [];
    const sudah = new Set((sesiAktif.draft || []).map((d) => normText(d.nama)));
    return roster
      .filter((r) => {
        if (sudah.has(normText(r.nama))) return false;
        return cocokQuery(`${r.nama} ${r.info}`, manualQ);
      })
      .slice(0, 25);
  }, [sesiAktif, manualOpen, roster, manualQ]);

  return (
    <div className="space-y-3">
      {manualOpen && (
        <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Select
              value={manualStatus}
              onValueChange={(v) => onManualStatusChange(v as AbsensiStatus)}
            >
              <SelectTrigger className="h-9 bg-[var(--surface)]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hadir">Hadir</SelectItem>
                <SelectItem value="izin">Izin</SelectItem>
                <SelectItem value="sakit">Sakit</SelectItem>
                <SelectItem value="alpha">Alpha</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={manualAlasan}
              onChange={(e) => onManualAlasanChange(e.target.value)}
              placeholder="Alasan (opsional)"
              maxLength={200}
              className="h-9 bg-[var(--surface)]"
            />
          </div>
          <Input
            value={manualQ}
            onChange={(e) => onManualQChange(e.target.value)}
            placeholder="Cari nama di roster..."
            data-no-enter-submit="1"
            className="h-9 bg-[var(--surface)]"
          />
          <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
            {manualCandidates.length === 0 ? (
              <div className="py-3 text-center text-xs font-semibold text-[var(--gray)]">
                Tidak ada nama tersedia di roster.
              </div>
            ) : (
              manualCandidates.map((r) => (
                <button
                  key={`${r.nama}-${r.tahun ?? "x"}`}
                  type="button"
                  disabled={manualBusy}
                  onClick={() => void onTambahManual(r)}
                  className="flex w-full items-center justify-between rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                    <span className="truncate">{r.nama}</span>
                  </span>
                  {r.info && (
                    <span className="ml-2 shrink-0 text-[10.5px] font-semibold text-[var(--gray)]">
                      {r.info}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {sesiAktif.draft.length === 0 ? (
        <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/60 px-4 py-7 text-center text-xs font-semibold text-[var(--gray)]">
          Belum ada yang masuk draft. Tunjukkan QR atau scan kartu pengurus.
        </div>
      ) : (
        <div className="space-y-1.5">
          {sesiAktif.draft.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-2 rounded-[13px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 transition-colors hover:border-[var(--bd)]"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-xs font-extrabold text-[var(--ink)]">
                    {d.nama}
                  </span>
                  <Badge
                    variant={statusBadgeVariant(d.status)}
                    className="px-1.5 py-0 text-[10px]"
                  >
                    {labelAbsensiStatus(d.status)}
                  </Badge>
                </div>
                <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--gray)]">
                  {fmtJam(d.scanned_at)} · {metodeLabel(d.metode)}
                  {d.angkatan_label ? ` · ${d.angkatan_label}` : ""}
                  {d.kelas ? ` · ${d.kelas}` : ""}
                  {d.alasan ? ` · "${d.alasan}"` : ""}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => void onCycleDraftStatus(d)}
                  title="Ubah status (Hadir/Izin/Sakit/Alpha)"
                >
                  <Repeat className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void onHapusDraft(d.id)}
                  title="Hapus dari draft"
                  className="text-[var(--red)] hover:text-[var(--red)]"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
