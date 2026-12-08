import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  Hourglass,
  Info,
  List,
  MapPin,
  Trash2,
  UserPen,
  UserX,
  X,
} from "lucide-react";
import {
  fmtTanggalPanjang,
  type AbsensiAcaraRow,
  type AbsensiPanitiaRow,
  type PanitiaStatus,
} from "@/api/absensi";
import { cn } from "@/lib/utils";
import { OsisPanel } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PanitiaRowItem } from "./PanitiaRowItem";
import type { RekapAcara } from "./panitia-helpers";

export type PanitiaSubtab = "semua" | "belum" | "hadir" | "tidak";

export interface PanitiaEventPanelProps {
  activeAcara: AbsensiAcaraRow;
  activeRekap: RekapAcara;
  pctHadir: number;
  canManage: boolean;
  filterSie: string;
  onClearSie: () => void;
  showDetail: boolean;
  forceDetail: boolean;
  editMode: boolean;
  isEdit: boolean;
  subtab: PanitiaSubtab;
  onSubtabChange: (tab: PanitiaSubtab) => void;
  onOpenDetail: () => void;
  onCloseDetail: () => void;
  onToggleEditMode: (checked: boolean) => void;
  tidakHadirRows: AbsensiPanitiaRow[];
  tampilRows: AbsensiPanitiaRow[];
  busyIds: Set<number>;
  bulkBusy: boolean;
  onEditAcara: (acara: AbsensiAcaraRow) => void;
  onDeleteAcara: (acara: AbsensiAcaraRow) => void;
  onRequestSisaAlpha: () => void;
  onTapStatus: (row: AbsensiPanitiaRow, status: PanitiaStatus) => void;
  onOpenAlasan: (row: AbsensiPanitiaRow) => void;
}

export function PanitiaEventPanel({
  activeAcara,
  activeRekap,
  pctHadir,
  canManage,
  filterSie,
  onClearSie,
  showDetail,
  forceDetail,
  editMode,
  isEdit,
  subtab,
  onSubtabChange,
  onOpenDetail,
  onCloseDetail,
  onToggleEditMode,
  tidakHadirRows,
  tampilRows,
  busyIds,
  bulkBusy,
  onEditAcara,
  onDeleteAcara,
  onRequestSisaAlpha,
  onTapStatus,
  onOpenAlasan,
}: PanitiaEventPanelProps) {
  return (
    <OsisPanel
      title={activeAcara.nama_acara}
      subtitle={fmtTanggalPanjang(activeAcara.tanggal)}
      icon={ClipboardCheck}
      iconTone="yellow"
      contentClassName="p-4 sm:p-5 space-y-4"
      action={
        canManage ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEditAcara(activeAcara)}
            >
              <UserPen className="h-3.5 w-3.5" />
              <span>Edit Panitia</span>
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => onDeleteAcara(activeAcara)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus</span>
            </Button>
          </div>
        ) : undefined
      }
    >
      {(activeAcara.lokasi || activeAcara.pengunggah) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-[var(--gray)]">
          {activeAcara.lokasi && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[var(--red)]" />
              <span className="text-[var(--ink)] font-bold">
                {activeAcara.lokasi}
              </span>
            </span>
          )}
          {activeAcara.pengunggah && (
            <span className="inline-flex items-center gap-1.5">
              <UserPen className="h-3.5 w-3.5" />
              Dibuat oleh {activeAcara.pengunggah}
            </span>
          )}
        </div>
      )}

      {activeAcara.catatan && (
        <div className="flex items-start gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-2.5 text-xs font-semibold shadow-[2px_2px_0_var(--sh)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--red)]" />
          <span>{activeAcara.catatan}</span>
        </div>
      )}

      {/* Progress Bar */}
      <div className="space-y-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-3.5 shadow-[3px_3px_0_var(--sh)]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">
            Progres:{" "}
            <b className="font-black text-[var(--ink)] tabular">
              {activeRekap.hadir} / {activeRekap.total} Hadir ({pctHadir}%)
            </b>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {filterSie && (
              <button
                type="button"
                onClick={onClearSie}
                className="cursor-pointer"
              >
                <Badge variant="yellow">
                  {filterSie} <X className="h-3 w-3" />
                </Badge>
              </button>
            )}
            <Badge variant="outline" className="tabular">
              {activeRekap.belum} Belum
            </Badge>
            {activeRekap.izin > 0 && (
              <Badge variant="yellow" className="tabular">
                {activeRekap.izin} Izin
              </Badge>
            )}
            {activeRekap.sakit > 0 && (
              <Badge variant="secondary" className="tabular">
                {activeRekap.sakit} Sakit
              </Badge>
            )}
            {activeRekap.alpha > 0 && (
              <Badge variant="default" className="tabular">
                {activeRekap.alpha} Alpha
              </Badge>
            )}
          </div>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]">
          {activeRekap.total > 0 && (
            <>
              {activeRekap.hadir > 0 && (
                <div
                  className="bg-[var(--green)] transition-[width] duration-300"
                  style={{
                    width: `${(activeRekap.hadir / activeRekap.total) * 100}%`,
                  }}
                />
              )}
              {activeRekap.izin > 0 && (
                <div
                  className="bg-[var(--yellow)] transition-[width] duration-300"
                  style={{
                    width: `${(activeRekap.izin / activeRekap.total) * 100}%`,
                  }}
                />
              )}
              {activeRekap.sakit > 0 && (
                <div
                  className="bg-[var(--tone-blue-fg)] transition-[width] duration-300"
                  style={{
                    width: `${(activeRekap.sakit / activeRekap.total) * 100}%`,
                  }}
                />
              )}
              {activeRekap.alpha > 0 && (
                <div
                  className="bg-[var(--red)] transition-[width] duration-300"
                  style={{
                    width: `${(activeRekap.alpha / activeRekap.total) * 100}%`,
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>

      {!showDetail ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider">
              <UserX className="h-4 w-4 text-[var(--red)]" />
              <span>Ringkasan Tidak Hadir</span>
              <Badge variant="secondary" className="tabular">
                {tidakHadirRows.length}
              </Badge>
            </div>

            {canManage && (
              <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                <Switch
                  checked={editMode}
                  onCheckedChange={onToggleEditMode}
                />
                <span>Mode Edit</span>
              </label>
            )}
          </div>

          {tidakHadirRows.length > 0 ? (
            <div className="space-y-2">
              {tidakHadirRows.map((p, idx) => (
                <PanitiaRowItem
                  key={p.id}
                  row={p}
                  idx={idx}
                  editable={false}
                  busy={busyIds.has(p.id) || bulkBusy}
                  onTapStatus={onTapStatus}
                  onOpenAlasan={onOpenAlasan}
                />
              ))}
              {activeRekap.belum > 0 && (
                <div className="flex items-center gap-2 rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 text-xs font-semibold text-[var(--gray)]">
                  <Hourglass className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Masih ada <b>{activeRekap.belum} panitia</b> belum dicek
                    kehadirannya.
                  </span>
                </div>
              )}
            </div>
          ) : activeRekap.total === 0 ? (
            <div className="py-6 text-center text-xs font-semibold text-[var(--gray)]">
              Belum ada panitia yang ditetapkan di acara ini.
            </div>
          ) : activeRekap.belum === 0 ? (
            <div className="flex items-center justify-center gap-2 rounded-[14px] border-2 border-[var(--green)] bg-[var(--green-bg)] p-4 text-sm font-black text-[var(--green)]">
              <CheckCircle2 className="h-5 w-5" />
              <span>Semua panitia ({activeRekap.hadir} orang) hadir!</span>
            </div>
          ) : (
            <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-5 text-center text-xs font-semibold text-[var(--gray)]">
              Belum ada yang tidak hadir ({activeRekap.hadir} hadir ·{" "}
              {activeRekap.belum} belum dicek).
            </div>
          )}

          {activeRekap.total > 0 && (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={onOpenDetail}
            >
              <List className="h-4 w-4" />
              <span>Lihat Lebih Detail ({activeRekap.total} Panitia)</span>
              <ChevronDown className="h-4 w-4" />
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!forceDetail ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCloseDetail}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Ringkasan</span>
              </Button>
            ) : (
              <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)] tabular">
                Detail Panitia ({tampilRows.length}/{activeRekap.total})
              </div>
            )}

            {canManage && (
              <div className="flex flex-wrap items-center gap-3">
                {isEdit && activeRekap.belum > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={bulkBusy}
                    onClick={onRequestSisaAlpha}
                  >
                    <UserX className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>Sisa = Alpha ({activeRekap.belum})</span>
                  </Button>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                  <Switch
                    checked={editMode}
                    onCheckedChange={onToggleEditMode}
                  />
                  <span>Mode Edit</span>
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1.5 shadow-[2.5px_2.5px_0_var(--sh)] sm:grid-cols-4">
            {(
              [
                { id: "semua", lbl: "Semua", cnt: activeRekap.total },
                { id: "belum", lbl: "Belum", cnt: activeRekap.belum },
                { id: "hadir", lbl: "Hadir", cnt: activeRekap.hadir },
                { id: "tidak", lbl: "Tidak Hadir", cnt: activeRekap.tidak },
              ] as const
            ).map((t) => {
              const active = subtab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSubtabChange(t.id)}
                  className={cn(
                    "flex items-center justify-center gap-1 rounded-[10px] px-2.5 py-1.5 text-xs font-black transition-all cursor-pointer tabular",
                    active
                      ? "border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[2.5px] border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
                  )}
                >
                  <span>{t.lbl}</span>
                  <span className="opacity-75">({t.cnt})</span>
                </button>
              );
            })}
          </div>

          {tampilRows.length === 0 ? (
            <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-6 text-center text-xs font-semibold text-[var(--gray)]">
              Tidak ada panitia yang cocok dengan filter tab/pencarian ini.
            </div>
          ) : (
            <div className="space-y-2">
              {tampilRows.map((p, idx) => (
                <PanitiaRowItem
                  key={p.id}
                  row={p}
                  idx={idx}
                  editable={isEdit}
                  busy={busyIds.has(p.id) || bulkBusy}
                  onTapStatus={onTapStatus}
                  onOpenAlasan={onOpenAlasan}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </OsisPanel>
  );
}
