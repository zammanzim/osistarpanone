import * as React from "react";
import { ArrowLeftRight, ImagePlus, Save, Trash2 } from "lucide-react";
import type { InventarisPinjamPayload } from "@/api/inventaris";
import { hariIniYmd } from "@/api/uang-kas";
import { useFormDraft } from "@/hooks/useFormDraft";
import { makeDraftKey } from "@/lib/form-draft";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { InventarisItemView } from "./inventaris-helpers";

interface PinjamFormState {
  barangId: string;
  jumlahRaw: string;
  peminjamNama: string;
  peminjamUnit: string;
  peminjamKontak: string;
  tanggalPinjam: string;
  jatuhTempo: string;
  keperluan: string;
}

export interface InventarisPinjamSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: number | null;
  availableBarang: InventarisItemView[];
  initialBarangId: number | null;
  saving: boolean;
  onSubmit: (payload: InventarisPinjamPayload, file: File | null) => void;
}

export function InventarisPinjamSheet({
  open,
  onOpenChange,
  userId,
  availableBarang,
  initialBarangId,
  saving,
  onSubmit,
}: InventarisPinjamSheetProps) {
  const defaultForm = React.useMemo<PinjamFormState>(() => {
    const today = hariIniYmd();
    return {
      barangId: initialBarangId ? String(initialBarangId) : "",
      jumlahRaw: "1",
      peminjamNama: "",
      peminjamUnit: "",
      peminjamKontak: "",
      tanggalPinjam: today,
      jatuhTempo: today,
      keperluan: "",
    };
  }, [initialBarangId]);

  const [form, setForm] = React.useState<PinjamFormState>(defaultForm);
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setForm(defaultForm);
    setFile(null);
  }, [open, defaultForm]);

  React.useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const draft = useFormDraft<PinjamFormState>({
    draftKey: makeDraftKey(userId, "inventaris-pinjam", "create"),
    active: open,
    data: form,
    files: file ? [file] : [],
    isDirty: (d, fs) =>
      fs.length > 0 ||
      Boolean(d.peminjamNama.trim() || d.keperluan.trim() || d.peminjamUnit.trim()),
    onRestoreData: (saved) => setForm((prev) => ({ ...prev, ...saved })),
    onRestoreFiles: (savedFiles) => {
      if (savedFiles[0]) setFile(savedFiles[0]);
    },
  });

  const selectedBarang = React.useMemo(
    () =>
      availableBarang.find((b) => String(b.id) === form.barangId) || null,
    [availableBarang, form.barangId],
  );

  const jumlah = Math.max(1, Number.parseInt(form.jumlahRaw, 10) || 1);
  const overStock = Boolean(
    selectedBarang && jumlah > selectedBarang.tersedia,
  );
  const canSubmit =
    Boolean(selectedBarang) &&
    Boolean(form.peminjamNama.trim()) &&
    !overStock &&
    !saving;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSubmit || !selectedBarang) return;
    draft.clearDraft();
    onSubmit(
      {
        barang_id: selectedBarang.id,
        peminjam_nama: form.peminjamNama.trim(),
        peminjam_unit: form.peminjamUnit.trim(),
        peminjam_kontak: form.peminjamKontak.trim(),
        jumlah,
        tanggal_pinjam: form.tanggalPinjam,
        jatuh_tempo:
          form.jatuhTempo >= form.tanggalPinjam
            ? form.jatuhTempo
            : form.tanggalPinjam,
        keperluan: form.keperluan.trim(),
        foto_pinjam_path: "",
      },
      file,
    );
  };

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Catat Peminjaman Barang"
      subtitle="Stok tersedia otomatis berkurang sampai barang dikembalikan."
      icon={ArrowLeftRight}
      iconTone="yellow"
      badge="Baru"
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
            disabled={!canSubmit}
            onClick={() => handleSubmit()}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : "Simpan Peminjaman"}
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
            setForm(defaultForm);
            setFile(null);
          }}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Pilih Barang *</Label>
            <OsisDropdown
              value={form.barangId}
              onChange={(v) => setForm((p) => ({ ...p, barangId: v }))}
              placeholder="— Pilih barang tersedia —"
              searchable={true}
              options={availableBarang.map((b) => ({
                value: String(b.id),
                label: `${b.nama}${b.kode ? ` (${b.kode})` : ""} — sisa ${b.tersedia}`,
                group: b.kategori,
              }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pinjam-qty">Jumlah *</Label>
            <Input
              id="pinjam-qty"
              type="number"
              min={1}
              max={selectedBarang?.tersedia ?? 999}
              value={form.jumlahRaw}
              onChange={(e) =>
                setForm((p) => ({ ...p, jumlahRaw: e.target.value }))
              }
              className="tabular font-black"
            />
          </div>
        </div>

        {overStock && selectedBarang && (
          <p className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3 py-2 text-xs font-extrabold text-[var(--tone-red-fg)]">
            Stok tersedia untuk {selectedBarang.nama} hanya{" "}
            {selectedBarang.tersedia} unit.
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pinjam-nama">Nama Peminjam *</Label>
            <Input
              id="pinjam-nama"
              required
              placeholder="Contoh: Raka Pratama"
              value={form.peminjamNama}
              onChange={(e) =>
                setForm((p) => ({ ...p, peminjamNama: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pinjam-unit">Kelas / Ekskul / Sekbid</Label>
            <Input
              id="pinjam-unit"
              placeholder="Contoh: XI RPL 1 / Pramuka"
              value={form.peminjamUnit}
              onChange={(e) =>
                setForm((p) => ({ ...p, peminjamUnit: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pinjam-kontak">Kontak / No. WA (Opsional)</Label>
          <Input
            id="pinjam-kontak"
            placeholder="08xx-xxxx-xxxx"
            value={form.peminjamKontak}
            onChange={(e) =>
              setForm((p) => ({ ...p, peminjamKontak: e.target.value }))
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Tanggal Pinjam</Label>
            <OsisDatePicker
              value={form.tanggalPinjam}
              onChange={(v) => setForm((p) => ({ ...p, tanggalPinjam: v }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Jatuh Tempo</Label>
            <OsisDatePicker
              value={form.jatuhTempo}
              min={form.tanggalPinjam}
              onChange={(v) => setForm((p) => ({ ...p, jatuhTempo: v }))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pinjam-keperluan">Keperluan (Opsional)</Label>
          <Textarea
            id="pinjam-keperluan"
            rows={2}
            placeholder="Contoh: Upacara Senin / Lomba Classmeeting"
            value={form.keperluan}
            onChange={(e) =>
              setForm((p) => ({ ...p, keperluan: e.target.value }))
            }
          />
        </div>

        <div className="space-y-2">
          <Label>Foto Bukti Serah Terima (Opsional)</Label>
          {previewUrl ? (
            <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-2.5">
              <img
                src={previewUrl}
                alt="Preview bukti serah terima"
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
              <span>Upload Foto Bukti</span>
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
