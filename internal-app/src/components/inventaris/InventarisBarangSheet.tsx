import * as React from "react";
import { ImagePlus, Package, Save, Trash2 } from "lucide-react";
import {
  INVENTARIS_KATEGORI,
  INVENTARIS_KONDISI_OPTIONS,
  type InventarisBarangPayload,
  type InventarisKondisi,
  type InventarisRow,
} from "@/api/inventaris";
import { useFormDraft } from "@/hooks/useFormDraft";
import { makeDraftKey } from "@/lib/form-draft";
import { getFoto } from "@/lib/r2";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface BarangFormState {
  kode: string;
  nama: string;
  kategori: string;
  lokasi: string;
  jumlahTotalRaw: string;
  kondisi: InventarisKondisi;
  catatan: string;
  fotoPath: string;
}

const DEFAULT_FORM: BarangFormState = {
  kode: "",
  nama: "",
  kategori: INVENTARIS_KATEGORI[1],
  lokasi: "Ruang OSIS",
  jumlahTotalRaw: "1",
  kondisi: "baik",
  catatan: "",
  fotoPath: "",
};

export interface InventarisBarangSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: number | null;
  editing: InventarisRow | null;
  saving: boolean;
  onSubmit: (payload: InventarisBarangPayload, newFile: File | null) => void;
}

export function InventarisBarangSheet({
  open,
  onOpenChange,
  userId,
  editing,
  saving,
  onSubmit,
}: InventarisBarangSheetProps) {
  const [form, setForm] = React.useState<BarangFormState>(DEFAULT_FORM);
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string>("");

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        kode: editing.kode || "",
        nama: editing.nama || "",
        kategori: editing.kategori || INVENTARIS_KATEGORI[1],
        lokasi: editing.lokasi || "Ruang OSIS",
        jumlahTotalRaw: String(editing.jumlah_total ?? 1),
        kondisi: editing.kondisi || "baik",
        catatan: editing.catatan || "",
        fotoPath: editing.foto_path || "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setFile(null);
  }, [open, editing]);

  React.useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const draftKey = makeDraftKey(
    userId,
    "inventaris-barang",
    editing ? `edit:${editing.id}` : "create",
  );

  const draft = useFormDraft<BarangFormState>({
    draftKey,
    active: open,
    data: form,
    files: file ? [file] : [],
    isDirty: (d, fs) =>
      fs.length > 0 ||
      Boolean(d.nama.trim() || d.kode.trim() || d.catatan.trim()),
    onRestoreData: (saved) => setForm((prev) => ({ ...prev, ...saved })),
    onRestoreFiles: (savedFiles) => {
      if (savedFiles[0]) setFile(savedFiles[0]);
    },
  });

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    const jumlah = Math.max(0, Number.parseInt(form.jumlahTotalRaw, 10) || 0);
    if (!form.nama.trim()) return;
    draft.clearDraft();
    onSubmit(
      {
        kode: form.kode.trim(),
        nama: form.nama.trim(),
        kategori: form.kategori,
        lokasi: form.lokasi.trim() || "Ruang OSIS",
        jumlah_total: jumlah,
        kondisi: form.kondisi,
        catatan: form.catatan.trim(),
        foto_path: form.fotoPath.trim(),
      },
      file,
    );
  };

  const activeImg = previewUrl || (form.fotoPath ? getFoto(form.fotoPath) : "");

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit Barang Inventaris" : "Tambah Barang Inventaris"}
      subtitle="Data barang OSIS berlaku global lintas angkatan."
      icon={Package}
      iconTone="yellow"
      badge={editing ? "Edit" : "Baru"}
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
            disabled={saving || !form.nama.trim()}
            onClick={() => handleSubmit()}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan"}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormDraftBanner
          visible={draft.restored}
          savedAt={draft.savedAt}
          fileCount={draft.restoredFileCount}
          onDiscard={() => {
            draft.clearDraft();
            setForm(
              editing
                ? {
                    kode: editing.kode || "",
                    nama: editing.nama || "",
                    kategori: editing.kategori || INVENTARIS_KATEGORI[1],
                    lokasi: editing.lokasi || "Ruang OSIS",
                    jumlahTotalRaw: String(editing.jumlah_total ?? 1),
                    kondisi: editing.kondisi || "baik",
                    catatan: editing.catatan || "",
                    fotoPath: editing.foto_path || "",
                  }
                : DEFAULT_FORM,
            );
            setFile(null);
          }}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="inv-kode">Kode (Opsional)</Label>
            <Input
              id="inv-kode"
              placeholder="INV-001"
              value={form.kode}
              onChange={(e) => setForm((p) => ({ ...p, kode: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="inv-nama">Nama Barang *</Label>
            <Input
              id="inv-nama"
              placeholder="Contoh: Mic Wireless Shure"
              required
              value={form.nama}
              onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Kategori</Label>
            <OsisDropdown
              value={form.kategori}
              onChange={(v) => setForm((p) => ({ ...p, kategori: v }))}
              searchable={false}
              options={INVENTARIS_KATEGORI.map((k) => ({ value: k, label: k }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-lokasi">Lokasi Simpan</Label>
            <Input
              id="inv-lokasi"
              placeholder="Lemari A / Ruang OSIS"
              value={form.lokasi}
              onChange={(e) =>
                setForm((p) => ({ ...p, lokasi: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="inv-jumlah">Jumlah Total (Unit)</Label>
            <Input
              id="inv-jumlah"
              type="number"
              min={0}
              value={form.jumlahTotalRaw}
              onChange={(e) =>
                setForm((p) => ({ ...p, jumlahTotalRaw: e.target.value }))
              }
              className="tabular font-black"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Kondisi</Label>
            <OsisDropdown
              value={form.kondisi}
              onChange={(v) =>
                setForm((p) => ({ ...p, kondisi: v as InventarisKondisi }))
              }
              searchable={false}
              options={INVENTARIS_KONDISI_OPTIONS.map((k) => ({
                value: k.value,
                label: k.label,
              }))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inv-catatan">Catatan (Opsional)</Label>
          <Textarea
            id="inv-catatan"
            rows={2}
            placeholder="Kelengkapan kabel, baterai, atau kondisi khusus..."
            value={form.catatan}
            onChange={(e) =>
              setForm((p) => ({ ...p, catatan: e.target.value }))
            }
          />
        </div>

        {/* Upload Foto R2 */}
        <div className="space-y-2">
          <Label>Foto Barang (Opsional)</Label>
          {activeImg ? (
            <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-2.5">
              <img
                src={activeImg}
                alt="Preview barang"
                className="h-16 w-16 rounded-[10px] border-2 border-[var(--bd)] object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="truncate text-xs font-black text-[var(--ink)]">
                  {file ? file.name : "Foto tersimpan di R2"}
                </p>
                <p className="text-[11px] font-semibold text-[var(--gray)]">
                  Otomatis dikompres saat disimpan.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  setFile(null);
                  setForm((p) => ({ ...p, fotoPath: "" }));
                }}
              >
                <Trash2 className="h-4 w-4 text-[var(--tone-red-fg)]" />
              </Button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper)] px-4 py-5 text-xs font-black text-[var(--gray)] transition-colors hover:bg-[var(--yellow)]/20 hover:text-[var(--ink)]">
              <ImagePlus className="h-4 w-4" />
              <span>Pilih Foto Barang</span>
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
