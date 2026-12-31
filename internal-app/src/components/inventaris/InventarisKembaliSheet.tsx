import * as React from "react";
import { CheckCircle2, ImagePlus, Trash2 } from "lucide-react";
import {
  INVENTARIS_KONDISI_OPTIONS,
  type InventarisKembaliPayload,
  type InventarisKondisi,
} from "@/api/inventaris";
import { hariIniYmd } from "@/api/uang-kas";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { InventarisPinjamView } from "./inventaris-helpers";

export interface InventarisKembaliSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pinjam: InventarisPinjamView | null;
  saving: boolean;
  onSubmit: (payload: InventarisKembaliPayload, file: File | null) => void;
}

export function InventarisKembaliSheet({
  open,
  onOpenChange,
  pinjam,
  saving,
  onSubmit,
}: InventarisKembaliSheetProps) {
  const [tanggalKembali, setTanggalKembali] = React.useState(hariIniYmd());
  const [kondisiKembali, setKondisiKembali] =
    React.useState<InventarisKondisi>("baik");
  const [updateBarang, setUpdateBarang] = React.useState(false);
  const [catatan, setCatatan] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setTanggalKembali(hariIniYmd());
    setKondisiKembali("baik");
    setUpdateBarang(false);
    setCatatan("");
    setFile(null);
  }, [open, pinjam]);

  React.useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pinjam || saving) return;
    onSubmit(
      {
        pinjam_id: pinjam.id,
        tanggal_kembali: tanggalKembali,
        kondisi_kembali: kondisiKembali,
        catatan_kembali: catatan.trim(),
        foto_kembali_path: "",
        update_kondisi_barang: updateBarang,
      },
      file,
    );
  };

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Konfirmasi Pengembalian"
      subtitle={
        pinjam
          ? `${pinjam.barangNama} (${pinjam.jumlah} unit) — ${pinjam.peminjam_nama}`
          : undefined
      }
      icon={CheckCircle2}
      iconTone="green"
      size="compact"
      onSubmitShortcut={() => handleSubmit()}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="yellow"
            size="sm"
            disabled={!pinjam || saving}
            onClick={() => handleSubmit()}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {saving ? "Memproses..." : "Tandai Dikembalikan"}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Tanggal Kembali</Label>
          <OsisDatePicker
            value={tanggalKembali}
            onChange={setTanggalKembali}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Kondisi Saat Kembali</Label>
          <OsisDropdown
            value={kondisiKembali}
            onChange={(v) => {
              const next = v as InventarisKondisi;
              setKondisiKembali(next);
              if (next !== "baik") setUpdateBarang(true);
            }}
            searchable={false}
            options={INVENTARIS_KONDISI_OPTIONS.map((k) => ({
              value: k.value,
              label: k.label,
            }))}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2.5">
          <div className="space-y-0.5">
            <div className="text-xs font-black text-[var(--ink)]">
              Perbarui kondisi di katalog
            </div>
            <p className="text-[11px] font-semibold text-[var(--gray)]">
              Cocok jika barang kembali dalam keadaan rusak atau hilang.
            </p>
          </div>
          <Switch checked={updateBarang} onCheckedChange={setUpdateBarang} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="kembali-catatan">Catatan Pengembalian (Opsional)</Label>
          <Textarea
            id="kembali-catatan"
            rows={2}
            placeholder="Contoh: Kabel mic aman, baterai habis..."
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Foto Bukti Kondisi (Opsional)</Label>
          {previewUrl ? (
            <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-2.5">
              <img
                src={previewUrl}
                alt="Preview bukti kembali"
                className="h-14 w-14 rounded-[10px] border-2 border-[var(--bd)] object-cover"
              />
              <p className="flex-1 truncate text-xs font-black text-[var(--ink)]">
                {file?.name}
              </p>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setFile(null)}
              >
                <Trash2 className="h-4 w-4 text-[var(--tone-red-fg)]" />
              </Button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper)] px-4 py-4 text-xs font-black text-[var(--gray)] transition-colors hover:bg-[var(--yellow)]/20 hover:text-[var(--ink)]">
              <ImagePlus className="h-4 w-4" />
              <span>Upload Foto Kondisi</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0] || null;
                  if (picked) setFile(picked);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </form>
    </OsisSheet>
  );
}
