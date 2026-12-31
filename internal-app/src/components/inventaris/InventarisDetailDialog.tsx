import {
  ArrowLeftRight,
  CheckCircle2,
  MapPin,
  Package,
  Pencil,
  Tag,
  Trash2,
} from "lucide-react";
import { fmtTanggalPendek } from "@/api/absensi";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  kondisiMeta,
  pinjamStatusMeta,
  type InventarisItemView,
  type InventarisPinjamView,
} from "./inventaris-helpers";

export interface InventarisDetailDialogProps {
  item: InventarisItemView | null;
  canManage: boolean;
  onClose: () => void;
  onEdit: (item: InventarisItemView) => void;
  onDelete: (item: InventarisItemView) => void;
  onPinjam: (item: InventarisItemView) => void;
  onKembali: (pv: InventarisPinjamView) => void;
}

export function InventarisDetailDialog({
  item,
  canManage,
  onClose,
  onEdit,
  onDelete,
  onPinjam,
  onKembali,
}: InventarisDetailDialogProps) {
  const km = item ? kondisiMeta(item.kondisi) : null;
  const fotoUrl = item?.foto_path ? getFoto(item.foto_path) : "";

  return (
    <OsisDetailDialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={item?.nama || "Detail Barang"}
      subtitle={item ? `${item.kategori} · ${item.lokasi}` : undefined}
      icon={Package}
      iconTone={
        km?.tone === "green"
          ? "green"
          : km?.tone === "amber"
            ? "amber"
            : km?.tone === "red"
              ? "red"
              : "yellow"
      }
      size="lg"
      footer={
        item && canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            {item.bisaDipinjam && (
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  onClose();
                  onPinjam(item);
                }}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Pinjam
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onEdit(item);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onDelete(item);
              }}
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--tone-red-fg)]" />
              Hapus
            </Button>
          </div>
        ) : undefined
      }
    >
      {item && km && (
        <div className="space-y-4">
          {fotoUrl && (
            <div className="overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]">
              <img
                src={fotoUrl}
                alt={item.nama}
                className="max-h-[260px] w-full object-contain"
              />
            </div>
          )}

          <OsisDetailHero
            tone={
              km.tone === "green"
                ? "masuk"
                : km.tone === "red"
                  ? "keluar"
                  : "yellow"
            }
            chips={
              <>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-[10.5px] font-black uppercase shadow-[1.5px_1.5px_0_var(--sh)]",
                    km.badgeClass,
                  )}
                >
                  {km.label}
                </span>
                {item.kode && <Badge variant="outline">{item.kode}</Badge>}
              </>
            }
            title={item.nama}
            subtitle={
              item.sedangDipinjam > 0
                ? `${item.sedangDipinjam} unit sedang dipinjam saat ini.`
                : "Seluruh unit tersedia di ruang penyimpanan."
            }
          />

          <div className="grid grid-cols-2 gap-2.5">
            <OsisKvTile
              label="Kategori"
              icon={Tag}
              tone="blue"
              value={item.kategori}
            />
            <OsisKvTile
              label="Lokasi Simpan"
              icon={MapPin}
              tone="purple"
              value={item.lokasi}
            />
            <OsisKvTile
              label="Total Unit"
              icon={Package}
              tone="ink"
              value={`${item.jumlah_total} unit`}
            />
            <OsisKvTile
              label="Tersedia"
              icon={CheckCircle2}
              tone={item.tersedia > 0 ? "green" : "red"}
              value={`${item.tersedia} unit`}
            />
          </div>

          {item.catatan && (
            <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3 text-xs font-semibold text-[var(--ink)]">
              <div className="mb-1 text-[10px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
                Catatan
              </div>
              {item.catatan}
            </div>
          )}

          {/* Riwayat Peminjaman Barang Ini */}
          <div className="space-y-2">
            <div className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
              Riwayat Peminjaman ({item.allLoans.length})
            </div>
            {item.allLoans.length === 0 ? (
              <p className="rounded-[12px] border-2 border-dashed border-[var(--line)] py-4 text-center text-xs font-semibold text-[var(--gray)]">
                Barang ini belum pernah dipinjam.
              </p>
            ) : (
              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {item.allLoans.slice(0, 10).map((pv) => {
                  const sm = pinjamStatusMeta(pv);
                  return (
                    <div
                      key={pv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[var(--ink)]">
                          {pv.peminjam_nama} ({pv.jumlah} unit)
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--gray)]">
                          {fmtTanggalPendek(pv.tanggal_pinjam)} →{" "}
                          {fmtTanggalPendek(pv.jatuh_tempo)}
                          {pv.peminjam_unit ? ` · ${pv.peminjam_unit}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase",
                            sm.badgeClass,
                          )}
                        >
                          {sm.label}
                        </span>
                        {canManage && pv.status === "dipinjam" && (
                          <Button
                            size="sm"
                            variant="yellow"
                            onClick={() => {
                              onClose();
                              onKembali(pv);
                            }}
                          >
                            Kembalikan
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </OsisDetailDialog>
  );
}
