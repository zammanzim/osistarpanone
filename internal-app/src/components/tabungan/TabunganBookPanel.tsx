import { PiggyBank, Plus, RotateCcw, UserCheck, Users } from "lucide-react";
import type {
  TabunganPersonGroup,
  TabunganRow,
  TabunganRowWithTotal,
} from "@/api/tabungan";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { TabunganPersonCard } from "./TabunganPersonCard";

export interface TabunganBookPanelProps {
  isLoading: boolean;
  hasError: boolean;
  rowsAllCount: number;
  filteredGrups: TabunganPersonGroup[];
  hanyaSaya: boolean;
  hasFilters: boolean;
  showLingkupToggle: boolean;
  canManage: boolean;
  openGrups: Set<string>;
  pendingCekIds: Set<number>;
  milikSaya: (nama: string | null | undefined) => boolean;
  onResetFilters: () => void;
  onToggleLingkup: () => void;
  onToggleCardOpen: (kunci: string) => void;
  onPrintGroup: (g: TabunganPersonGroup) => void;
  onSelectDetail: (row: TabunganRowWithTotal) => void;
  onToggleCek: (row: TabunganRow) => void;
  onOpenCreate: (prefillNama?: string) => void;
  onOpenEdit: (row: TabunganRow) => void;
  onRequestDelete: (row: TabunganRow) => void;
}

export function TabunganBookPanel({
  isLoading,
  hasError,
  rowsAllCount,
  filteredGrups,
  hanyaSaya,
  hasFilters,
  showLingkupToggle,
  canManage,
  openGrups,
  pendingCekIds,
  milikSaya,
  onResetFilters,
  onToggleLingkup,
  onToggleCardOpen,
  onPrintGroup,
  onSelectDetail,
  onToggleCek,
  onOpenCreate,
  onOpenEdit,
  onRequestDelete,
}: TabunganBookPanelProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3.5 shadow-[3.5px_3.5px_0_var(--sh)]"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Skel className="h-10 w-10 shrink-0 rounded-[12px]" />
              <div className="space-y-2 flex-1 min-w-0">
                <Skel className="h-4 w-44 max-w-[70%]" />
                <Skel className="h-3 w-32 max-w-[50%]" />
              </div>
            </div>
            <Skel className="h-5 w-24 shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="rounded-[18px] border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] p-8 text-center text-sm font-bold text-[var(--tone-red-fg)]">
        Gagal memuat tabungan. Cek koneksi internet.
      </div>
    );
  }

  if (rowsAllCount === 0) {
    return (
      <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-2.5">
        <PiggyBank className="mx-auto h-10 w-10 text-[var(--red)] opacity-80" />
        <div className="text-base font-extrabold">Belum ada data tabungan</div>
        <p className="text-xs font-semibold text-[var(--gray)]">
          Catat setoran tabungan per pengurus OSIS.
        </p>
        {canManage && (
          <Button size="sm" onClick={() => onOpenCreate()}>
            <Plus className="h-3.5 w-3.5" />
            Catat Tabungan
          </Button>
        )}
      </div>
    );
  }

  if (filteredGrups.length === 0) {
    return (
      <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-2.5">
        <PiggyBank className="mx-auto h-9 w-9 text-[var(--gray)] opacity-60" />
        <div className="text-base font-extrabold">
          {hanyaSaya && !hasFilters
            ? "Belum ada tabungan atas namamu"
            : "Tidak ada data yang cocok dengan filter"}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasFilters && (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </Button>
          )}
          {showLingkupToggle && hanyaSaya && (
            <Button variant="yellow" size="sm" onClick={onToggleLingkup}>
              <Users className="h-3.5 w-3.5" />
              Lihat Tabungan Semua Pengurus
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {filteredGrups.map((g) => (
        <TabunganPersonCard
          key={g.kunci}
          group={g}
          isOpen={openGrups.has(g.kunci)}
          isMine={milikSaya(g.nama)}
          canManage={canManage}
          pendingCekIds={pendingCekIds}
          milikSaya={milikSaya}
          onToggleOpen={onToggleCardOpen}
          onPrint={onPrintGroup}
          onSelectDetail={onSelectDetail}
          onToggleCek={onToggleCek}
          onOpenCreate={onOpenCreate}
          onOpenEdit={onOpenEdit}
          onRequestDelete={onRequestDelete}
        />
      ))}

      {showLingkupToggle && (
        <div className="flex justify-center pt-1">
          <Button variant="outline" size="sm" onClick={onToggleLingkup}>
            {hanyaSaya ? (
              <>
                <Users className="h-4 w-4" />
                <span>Lihat tabungan semua pengurus</span>
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" />
                <span>Kembali ke tabunganku</span>
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
