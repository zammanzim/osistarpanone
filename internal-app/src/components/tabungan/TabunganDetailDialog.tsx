import {
  CalendarDays,
  Check,
  Clock,
  Pencil,
  PiggyBank,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  isTabunganKeluar,
  type TabunganRow,
  type TabunganRowWithTotal,
} from "@/api/tabungan";
import { cn, formatRupiah } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fmtTanggalPendek, fmtTanggalWaktu } from "./tabungan-helpers";

export interface TabunganDetailDialogProps {
  detailRow: TabunganRowWithTotal | null;
  canManage: boolean;
  pendingCekIds: Set<number>;
  milikSaya: (nama: string | null | undefined) => boolean;
  onClose: () => void;
  onToggleCek: (row: TabunganRow) => void;
  onEdit: (row: TabunganRow) => void;
  onRequestDelete: (row: TabunganRow) => void;
}

export function TabunganDetailDialog({
  detailRow,
  canManage,
  pendingCekIds,
  milikSaya,
  onClose,
  onToggleCek,
  onEdit,
  onRequestDelete,
}: TabunganDetailDialogProps) {
  return (
    <OsisDetailDialog
      open={Boolean(detailRow)}
      onOpenChange={(o) => !o && onClose()}
      title="Detail Tabungan"
      subtitle={
        detailRow
          ? `${detailRow.nama} · ${fmtTanggalPendek(detailRow.tanggal)}`
          : undefined
      }
      icon={PiggyBank}
      iconTone={detailRow && isTabunganKeluar(detailRow) ? "red" : "green"}
      size="sm"
      footer={
        detailRow
          ? (() => {
              const canToggle = canManage || milikSaya(detailRow.nama);
              return (
                <>
                  {canToggle && (
                    <Button
                      size="sm"
                      variant={detailRow.cek ? "outline" : "yellow"}
                      disabled={pendingCekIds.has(detailRow.id)}
                      onClick={() => onToggleCek(detailRow)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {detailRow.cek ? "Batal Ceklis" : "Ceklis"}
                    </Button>
                  )}
                  {canManage && (
                    <>
                      <Button
                        size="sm"
                        variant="yellow"
                        onClick={() => onEdit(detailRow)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => onRequestDelete(detailRow)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </Button>
                    </>
                  )}
                </>
              );
            })()
          : undefined
      }
    >
      {detailRow &&
        (() => {
          const keluar = isTabunganKeluar(detailRow);
          return (
            <>
              <OsisDetailHero
                tone={keluar ? "keluar" : "masuk"}
                chips={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={keluar ? "default" : "green"}>
                      {keluar ? "Penarikan" : "Setoran"}
                    </Badge>
                    <Badge variant={detailRow.cek ? "green" : "yellow"}>
                      {detailRow.cek ? "Sudah diceklis ✓" : "Belum diceklis"}
                    </Badge>
                  </div>
                }
                title={detailRow.nama}
                subtitle={fmtTanggalPendek(detailRow.tanggal)}
              >
                <div
                  className={cn(
                    "tabular text-2xl font-black tracking-tight pt-0.5",
                    keluar
                      ? "text-[var(--tone-red-fg)]"
                      : "text-[var(--tone-green-fg)]",
                  )}
                >
                  {keluar ? "−" : "+"} {formatRupiah(detailRow.nominal)}
                </div>
              </OsisDetailHero>

              <div className="grid grid-cols-2 gap-2.5">
                <OsisKvTile
                  icon={CalendarDays}
                  tone="blue"
                  label="Tanggal"
                  value={fmtTanggalPendek(detailRow.tanggal)}
                />
                <OsisKvTile
                  icon={PiggyBank}
                  tone="yellow"
                  label="Saldo Jalan"
                  value={
                    <span className="tabular">
                      {formatRupiah(detailRow._total)}
                    </span>
                  }
                />
                <OsisKvTile
                  icon={Clock}
                  tone="green"
                  label="Dibuat"
                  value={fmtTanggalWaktu(detailRow.created_at)}
                />
                <OsisKvTile
                  icon={UserCheck}
                  tone="purple"
                  label="Diupload Oleh"
                  value={detailRow.pengunggah || "-"}
                />
              </div>
            </>
          );
        })()}
    </OsisDetailDialog>
  );
}
