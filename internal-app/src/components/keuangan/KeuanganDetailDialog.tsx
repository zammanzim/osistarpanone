import {
  CalendarDays,
  Clock,
  Coins,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  Upload,
  User,
  Users,
  Wallet,
} from "lucide-react";
import {
  isKasUkGroup,
  type KasDisplayItem,
  type KasRow,
} from "@/api/keuangan";
import { getFoto, getThumb } from "@/lib/r2";
import { cn, formatRupiah } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fmtNamaBulan,
  fmtTanggal,
  fmtTanggalWaktu,
} from "./keuangan-helpers";

export interface KeuanganDetailDialogProps {
  detailItem: KasDisplayItem | null;
  lightboxUrl: string | null;
  canManage: boolean;
  onCloseDetail: () => void;
  onOpenLightbox: (url: string) => void;
  onCloseLightbox: () => void;
  onNavigateUangKas: () => void;
  onEdit: (item: KasRow) => void;
  onDelete: (item: KasRow) => void;
  onDownloadBukti: (item: KasRow) => void;
}

export function KeuanganDetailDialog({
  detailItem,
  lightboxUrl,
  canManage,
  onCloseDetail,
  onOpenLightbox,
  onCloseLightbox,
  onNavigateUangKas,
  onEdit,
  onDelete,
  onDownloadBukti,
}: KeuanganDetailDialogProps) {
  return (
    <>
      <OsisDetailDialog
        open={Boolean(detailItem)}
        onOpenChange={(o) => !o && onCloseDetail()}
        title={
          detailItem && isKasUkGroup(detailItem)
            ? "Blok Mingguan Uang Kas"
            : "Detail Transaksi Kas"
        }
        subtitle={
          detailItem
            ? isKasUkGroup(detailItem)
              ? detailItem.rentangLabel
              : detailItem.keterangan || "Tanpa keterangan"
            : undefined
        }
        icon={detailItem && isKasUkGroup(detailItem) ? Coins : Wallet}
        iconTone={
          detailItem && isKasUkGroup(detailItem)
            ? "green"
            : detailItem && detailItem.jenis === "masuk"
              ? "green"
              : "red"
        }
        size="md"
        footer={
          detailItem ? (
            isKasUkGroup(detailItem) ? (
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  onCloseDetail();
                  onNavigateUangKas();
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Uang Kas
              </Button>
            ) : detailItem.uang_kas_setoran_id ? (
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  onCloseDetail();
                  onNavigateUangKas();
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Uang Kas
              </Button>
            ) : (
              canManage && (
                <>
                  <Button
                    variant="yellow"
                    size="sm"
                    onClick={() => onEdit(detailItem)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => onDelete(detailItem)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </Button>
                </>
              )
            )
          ) : undefined
        }
      >
        {detailItem && isKasUkGroup(detailItem) ? (
          <>
            <OsisDetailHero
              tone="masuk"
              chips={
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="green">Pemasukan</Badge>
                  <Badge variant="yellow">{detailItem.kategori}</Badge>
                  <Badge variant="outline">Blok Mingguan</Badge>
                </div>
              }
              title={detailItem.keterangan}
              subtitle={detailItem.rentangLabel}
            >
              <div className="tabular text-2xl font-black tracking-tight text-[var(--tone-green-fg)] pt-0.5">
                + {formatRupiah(detailItem.nominal)}
              </div>
            </OsisDetailHero>

            <div className="grid grid-cols-2 gap-2.5">
              <OsisKvTile
                icon={CalendarDays}
                tone="yellow"
                label="Rentang Minggu"
                value={detailItem.rentangLabel}
              />
              <OsisKvTile
                icon={Users}
                tone="green"
                label="Jumlah Penyetor"
                value={
                  <span className="tabular">
                    {detailItem.nOrang} orang ({detailItem.nSetor} setoran)
                  </span>
                }
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                Daftar Anggota Menyetor
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-[var(--line)] rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                {(() => {
                  const mapOrang = new Map<
                    string,
                    {
                      nama: string;
                      nominal: number;
                      n: number;
                      tanggalList: string[];
                    }
                  >();
                  for (const it of detailItem.items) {
                    const key = it.nama.toLowerCase();
                    let row = mapOrang.get(key);
                    if (!row) {
                      row = {
                        nama: it.nama,
                        nominal: 0,
                        n: 0,
                        tanggalList: [],
                      };
                      mapOrang.set(key, row);
                    }
                    row.nominal += it.nominal;
                    row.n += 1;
                    if (it.tanggal && !row.tanggalList.includes(it.tanggal)) {
                      row.tanggalList.push(it.tanggal);
                    }
                  }
                  return [...mapOrang.values()]
                    .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
                    .map((m, idx) => (
                      <div
                        key={m.nama}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--paper-2)] text-[10px] font-black">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-extrabold">
                              {m.nama}
                            </div>
                            <div className="text-[11px] font-medium text-[var(--gray)]">
                              {m.tanggalList.map(fmtTanggal).join(", ")}
                              {m.n > 1 ? ` (${m.n}x setor)` : ""}
                            </div>
                          </div>
                        </div>
                        <span className="tabular font-black text-[var(--green)] shrink-0">
                          + {formatRupiah(m.nominal)}
                        </span>
                      </div>
                    ));
                })()}
              </div>
            </div>

            {detailItem.bulanBreakdown.length > 1 && (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)]/70 p-3 text-xs space-y-1.5">
                <div className="font-black uppercase tracking-wider text-[10.5px] text-[var(--gray)]">
                  Rincian Lintas Bulan (masuk Rekap Bulanan sesuai tgl setor)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detailItem.bulanBreakdown.map((b) => (
                    <Badge
                      key={b.ym}
                      variant="outline"
                      className="tabular text-[11px]"
                    >
                      {fmtNamaBulan(b.ym)}: +{formatRupiah(b.nominal)} (
                      {b.nSetor})
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 text-xs font-semibold">
              Blok ini adalah gabungan mingguan dari setoran <b>Uang Kas</b>.
              Tambah, edit, atau hapus setoran per orang lewat halaman Uang Kas.
            </div>
          </>
        ) : detailItem ? (
          (() => {
            const isMasuk = detailItem.jenis === "masuk";
            return (
              <>
                <OsisDetailHero
                  tone={isMasuk ? "masuk" : "keluar"}
                  chips={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={isMasuk ? "green" : "default"}>
                        {isMasuk ? "Pemasukan" : "Pengeluaran"}
                      </Badge>
                      {detailItem.kategori && (
                        <Badge variant="yellow">{detailItem.kategori}</Badge>
                      )}
                      {detailItem.divisi && (
                        <Badge variant="outline">{detailItem.divisi}</Badge>
                      )}
                      {detailItem.uang_kas_setoran_id && (
                        <Badge variant="secondary">Dari Uang Kas</Badge>
                      )}
                    </div>
                  }
                  title={detailItem.keterangan || "Tanpa keterangan"}
                  subtitle={fmtTanggal(detailItem.tanggal)}
                >
                  <div
                    className={cn(
                      "tabular text-2xl font-black tracking-tight pt-0.5",
                      isMasuk
                        ? "text-[var(--tone-green-fg)]"
                        : "text-[var(--tone-red-fg)]",
                    )}
                  >
                    {isMasuk ? "+" : "−"} {formatRupiah(detailItem.nominal)}
                  </div>
                </OsisDetailHero>

                <div className="grid grid-cols-2 gap-2.5">
                  <OsisKvTile
                    icon={CalendarDays}
                    tone="blue"
                    label="Tanggal"
                    value={fmtTanggal(detailItem.tanggal)}
                  />
                  <OsisKvTile
                    icon={User}
                    tone="yellow"
                    label="PIC"
                    value={detailItem.pic || "-"}
                  />
                  <OsisKvTile
                    icon={Upload}
                    tone="purple"
                    label="Diupload Oleh"
                    value={detailItem.pengunggah || "-"}
                  />
                  <OsisKvTile
                    icon={Clock}
                    tone="green"
                    label="Dibuat"
                    value={fmtTanggalWaktu(detailItem.created_at)}
                  />
                </div>

                {detailItem.catatan && (
                  <div className="space-y-1">
                    <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                      Catatan
                    </div>
                    <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)]/50 p-3 text-sm font-medium whitespace-pre-line">
                      {detailItem.catatan}
                    </div>
                  </div>
                )}

                {detailItem.uang_kas_setoran_id && (
                  <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 text-xs font-semibold">
                    Transaksi ini otomatis tercatat dari setoran <b>Uang Kas</b>
                    . Edit atau hapus lewat halaman Uang Kas.
                  </div>
                )}

                {detailItem.bukti_path && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                        Bukti Nota
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onDownloadBukti(detailItem)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Unduh
                      </Button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(getFoto(detailItem.bukti_path))}
                      className="block w-full overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] cursor-zoom-in"
                    >
                      <img
                        src={getThumb(detailItem.bukti_path)}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fb) {
                            img.dataset.fb = "1";
                            img.src = getFoto(detailItem.bukti_path);
                          }
                        }}
                        alt="Bukti transaksi"
                        className="max-h-72 w-full object-contain"
                      />
                    </button>
                  </div>
                )}
              </>
            );
          })()
        ) : null}
      </OsisDetailDialog>

      {/* Lightbox Full-Size Photo Viewer */}
      <Dialog
        open={Boolean(lightboxUrl)}
        onOpenChange={(o) => !o && onCloseLightbox()}
      >
        <DialogContent className="max-w-3xl p-3">
          <DialogHeader className="sr-only">
            <DialogTitle>Preview Bukti Nota</DialogTitle>
            <DialogDescription>
              Tampilan penuh foto bukti nota
            </DialogDescription>
          </DialogHeader>
          {lightboxUrl && (
            <img
              src={lightboxUrl}
              alt="Bukti transaksi ukuran penuh"
              className="max-h-[82vh] w-full rounded-[14px] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
