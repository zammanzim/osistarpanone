import * as React from "react";
import { ArrowDownLeft, ArrowUpRight, Loader2, Upload, Wallet } from "lucide-react";
import { formatRupiahInput, type KasJenis } from "@/api/keuangan";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { KasFormState } from "./keuangan-helpers";

export interface KeuanganFormSheetProps {
  open: boolean;
  isEditing: boolean;
  form: KasFormState;
  setForm: React.Dispatch<React.SetStateAction<KasFormState>>;
  formKategoriList: string[];
  formDivisiList: string[];
  previewBuktiSrc: string;
  dragOver: boolean;
  setDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  isSaving: boolean;
  uploadPct: number | null;
  onClose: () => void;
  onSubmit: () => void;
  onJenisChange: (next: KasJenis) => void;
  onSelectFile: (file: File | null | undefined) => void;
  onRemoveBukti: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  draftFileCount?: number;
  onDiscardDraft?: () => void;
}

export function KeuanganFormSheet({
  open,
  isEditing,
  form,
  setForm,
  formKategoriList,
  formDivisiList,
  previewBuktiSrc,
  dragOver,
  setDragOver,
  isSaving,
  uploadPct,
  onClose,
  onSubmit,
  onJenisChange,
  onSelectFile,
  onRemoveBukti,
  draftRestored = false,
  draftSavedAt = null,
  draftFileCount = 0,
  onDiscardDraft,
}: KeuanganFormSheetProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={isEditing ? "Edit Transaksi" : "Tambah Transaksi"}
      subtitle="Catat arus kas OSIS. Saldo akhir otomatis diperbarui."
      icon={Wallet}
      iconTone={form.jenis === "keluar" ? "red" : "green"}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
          >
            Batal
          </Button>
          <Button type="submit" form="keuangan-form" disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isSaving
                ? uploadPct !== null
                  ? `Upload (${uploadPct}%)...`
                  : "Menyimpan..."
                : isEditing
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}
            </span>
          </Button>
        </>
      }
    >
      <form
        id="keuangan-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        {onDiscardDraft && (
          <FormDraftBanner
            visible={draftRestored}
            savedAt={draftSavedAt}
            fileCount={draftFileCount}
            onDiscard={onDiscardDraft}
          />
        )}

        {/* Jenis Toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onJenisChange("masuk")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
              form.jenis === "masuk"
                ? "border-[var(--bd)] bg-[var(--green)] text-white shadow-[3px_3px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
            )}
          >
            <ArrowDownLeft className="h-4 w-4" />
            Pemasukan
          </button>
          <button
            type="button"
            onClick={() => onJenisChange("keluar")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
              form.jenis === "keluar"
                ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[3px_3px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
            )}
          >
            <ArrowUpRight className="h-4 w-4" />
            Pengeluaran
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="kasTanggal">Tanggal *</Label>
            <OsisDatePicker
              id="kasTanggal"
              type="date"
              required
              value={form.tanggal}
              onChange={(v) => setForm((p) => ({ ...p, tanggal: v }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kasNominal">Nominal (Rp) *</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                Rp
              </span>
              <Input
                id="kasNominal"
                inputMode="numeric"
                required
                placeholder="0"
                value={form.nominalRaw}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    nominalRaw: formatRupiahInput(e.target.value),
                  }))
                }
                className="pl-9 font-black tabular"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="kasKeterangan">Keterangan *</Label>
          <Input
            id="kasKeterangan"
            required
            maxLength={200}
            placeholder="Contoh: Beli air mineral rapat bulanan"
            value={form.keterangan}
            onChange={(e) =>
              setForm((p) => ({ ...p, keterangan: e.target.value }))
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Kategori</Label>
            <Select
              value={form.kategori}
              onValueChange={(v) => setForm((p) => ({ ...p, kategori: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {formKategoriList.map((k) => (
                  <SelectItem key={k} value={k}>
                    {k}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Divisi</Label>
            <Select
              value={form.divisi || "__none__"}
              onValueChange={(v) =>
                setForm((p) => ({
                  ...p,
                  divisi: v === "__none__" ? "" : v,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="- Pilih -" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">- Tidak ada -</SelectItem>
                {formDivisiList.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="kasPic">PIC / Penanggung Jawab</Label>
          <Input
            id="kasPic"
            maxLength={120}
            placeholder="Nama pengurus yang bertanggung jawab"
            value={form.pic}
            onChange={(e) => setForm((p) => ({ ...p, pic: e.target.value }))}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="kasCatatan">Catatan (opsional)</Label>
          <Textarea
            id="kasCatatan"
            maxLength={1000}
            placeholder="Detail tambahan, nomor nota, dll."
            value={form.catatan}
            onChange={(e) =>
              setForm((p) => ({ ...p, catatan: e.target.value }))
            }
          />
        </div>

        {/* Drag-and-drop R2 Photo Upload */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Bukti Nota / Foto (R2)</Label>
            {previewBuktiSrc && (
              <button
                type="button"
                onClick={onRemoveBukti}
                className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
              >
                Hapus foto
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onSelectFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              onSelectFile(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex flex-col items-center justify-center rounded-[16px] border-[2.5px] border-dashed p-4 text-center transition-colors cursor-pointer",
              dragOver
                ? "border-[var(--red)] bg-[var(--red)]/10"
                : "border-[var(--bd)] bg-[var(--paper-2)]/50 hover:bg-[var(--paper-2)]",
            )}
          >
            {previewBuktiSrc ? (
              <div className="space-y-2 w-full">
                <img
                  src={previewBuktiSrc}
                  alt="Preview bukti"
                  className="mx-auto max-h-48 rounded-[12px] border-2 border-[var(--bd)] object-contain"
                />
                <p className="text-[11px] font-bold text-[var(--gray)]">
                  Ketuk atau jatuhkan gambar lain untuk mengganti bukti
                </p>
              </div>
            ) : (
              <div className="space-y-1 py-3">
                <Upload className="mx-auto h-7 w-7 text-[var(--gray)]" />
                <div className="text-xs font-extrabold">
                  Tarik foto nota ke sini atau ketuk untuk pilih
                </div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  Format JPG / PNG / WebP — otomatis dikompres &amp; upload ke
                  R2
                </div>
              </div>
            )}
          </div>
        </div>
      </form>
    </OsisSheet>
  );
}
