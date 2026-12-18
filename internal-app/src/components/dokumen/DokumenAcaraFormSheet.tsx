import * as React from "react";
import {
  AlignLeft,
  CalendarDays,
  FolderOpen,
  Loader2,
  MapPin,
  Save,
  Tag,
} from "lucide-react";
import type {
  DokumenAcaraFormPayload,
  DokumenAcaraRow,
} from "@/api/dokumen";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface DokumenAcaraFormSheetProps {
  open: boolean;
  editingItem: DokumenAcaraRow | null;
  form: DokumenAcaraFormPayload;
  setForm: React.Dispatch<React.SetStateAction<DokumenAcaraFormPayload>>;
  divisiOptions: string[];
  tahunOptions: number[];
  isSaving: boolean;
  draftRestored: boolean;
  draftSavedAt?: number | null;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent) => void;
  onDiscardDraft: () => void;
}

export function DokumenAcaraFormSheet({
  open,
  editingItem,
  form,
  setForm,
  divisiOptions,
  tahunOptions,
  isSaving,
  draftRestored,
  draftSavedAt = null,
  onClose,
  onSubmit,
  onDiscardDraft,
}: DokumenAcaraFormSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={editingItem ? "Edit Acara" : "Buat Acara Baru"}
      subtitle="Satu acara bisa menampung banyak dokumen (proposal, rundown, LPJ, dll)."
      icon={CalendarDays}
      iconTone="yellow"
      badge={editingItem ? "Edit" : "Baru"}
      badgeTone={editingItem ? "edit" : "new"}
      size="wide"
      hint="Ctrl+Enter simpan · draft baru tersimpan otomatis"
      onSubmitShortcut={() => onSubmit()}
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
          <Button type="button" onClick={() => onSubmit()} disabled={isSaving}>
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>
              {isSaving
                ? "Menyimpan..."
                : editingItem
                  ? "Simpan Perubahan"
                  : "Buat Acara"}
            </span>
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <FormDraftBanner
          visible={draftRestored}
          savedAt={draftSavedAt}
          fileCount={0}
          onDiscard={onDiscardDraft}
        />

        <div className="osis-fcols">
          <div className="osis-fstack">
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Informasi Acara</span>
                </span>
                <span className="osis-fsec-tag">Wajib</span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="acaraNama">Nama Acara *</Label>
                <Input
                  id="acaraNama"
                  maxLength={160}
                  value={form.nama}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nama: e.target.value }))
                  }
                  placeholder="cth: Acara 17 Agustus 2026"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="acaraTanggal">Tanggal Acara</Label>
                  <OsisDatePicker
                    id="acaraTanggal"
                    value={form.tanggal}
                    onChange={(v) => setForm((p) => ({ ...p, tanggal: v }))}
                    placeholder="Pilih tanggal"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="acaraTahun">Tahun</Label>
                  <OsisDropdown
                    id="acaraTahun"
                    value={String(form.tahun)}
                    onChange={(v) =>
                      setForm((p) => ({
                        ...p,
                        tahun: Number(v) || new Date().getFullYear(),
                      }))
                    }
                    options={tahunOptions.map((y) => ({
                      value: String(y),
                      label: String(y),
                    }))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="acaraLokasi">Lokasi</Label>
                <Input
                  id="acaraLokasi"
                  maxLength={160}
                  value={form.lokasi}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, lokasi: e.target.value }))
                  }
                  placeholder="cth: Lapangan Upacara / Aula"
                />
              </div>
            </div>
          </div>

          <div className="osis-fstack">
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Detail &amp; Catatan</span>
                </span>
                <span className="osis-fsec-tag">Metadata</span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="acaraDivisi">Divisi / Sekbid</Label>
                <OsisDropdown
                  id="acaraDivisi"
                  value={form.divisi}
                  onChange={(v) => setForm((p) => ({ ...p, divisi: v }))}
                  options={divisiOptions.map((d) => ({
                    value: d,
                    label: d,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="acaraDeskripsi">Deskripsi Acara</Label>
                  <span className="text-[10.5px] font-bold text-[var(--gray)]">
                    {form.deskripsi.length}/1000
                  </span>
                </div>
                <Textarea
                  id="acaraDeskripsi"
                  rows={7}
                  maxLength={1000}
                  value={form.deskripsi}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deskripsi: e.target.value }))
                  }
                  placeholder="Keterangan singkat acara, rangkaian kegiatan, atau catatan penting..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-[11px] font-bold text-[var(--gray)]">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5 text-[var(--red)]" />
                  Tahun {form.tahun}
                </span>
                {form.tanggal && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[var(--red)]" />
                    {form.tanggal}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5 text-[var(--red)]" />
                  {form.divisi || "Umum"}
                </span>
              </div>

              <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed text-[var(--gray)]">
                <AlignLeft className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Setelah acara dibuat, buka halaman acara untuk mengunggah
                  proposal, rundown, LPJ, dan dokumen lainnya.
                </span>
              </p>
            </div>
          </div>
        </div>
      </form>
    </OsisSheet>
  );
}
