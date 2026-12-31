import * as React from "react";
import {
  Calendar,
  CloudUpload,
  Images,
  Loader2,
  PenLine,
  Save,
  X,
} from "lucide-react";
import type { AgendaFoto, AgendaQuickData } from "@/api/agenda";
import type { SekbidRow } from "@/api/kalender";
import { getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AgendaFormState, PendingFotoFile } from "./agenda-helpers";
import type { AgendaQuickPreset } from "./agenda-presets";
import { AgendaQuickPick } from "./AgendaQuickPick";

export interface AgendaFormSheetProps {
  open: boolean;
  isEditing: boolean;
  bisaGlobal: boolean;
  sekbidList: SekbidRow[];
  form: AgendaFormState;
  onChangeForm: React.Dispatch<React.SetStateAction<AgendaFormState>>;
  existingFotos: AgendaFoto[];
  pendingFiles: PendingFotoFile[];
  isSaving: boolean;
  uploadStatus: string;
  onClose: () => void;
  onSave: () => void;
  onAddFiles: (files: FileList | null) => void;
  onRemoveExistingFoto: (idx: number, path: string) => void;
  onRemovePendingFile: (idx: number, previewUrl: string) => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  draftFileCount?: number;
  onDiscardDraft?: () => void;
  quickData?: AgendaQuickData;
  quickLoading?: boolean;
  activePresetId?: string | null;
  onApplyPreset?: (preset: AgendaQuickPreset) => void;
}

export function AgendaFormSheet({
  open,
  isEditing,
  bisaGlobal,
  sekbidList,
  form,
  onChangeForm,
  existingFotos,
  pendingFiles,
  isSaving,
  uploadStatus,
  onClose,
  onSave,
  onAddFiles,
  onRemoveExistingFoto,
  onRemovePendingFile,
  draftRestored = false,
  draftSavedAt = null,
  draftFileCount = 0,
  onDiscardDraft,
  quickData,
  quickLoading = false,
  activePresetId = null,
  onApplyPreset,
}: AgendaFormSheetProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = React.useState(false);

  const activeSekbidId = form.sekbid_id ? Number(form.sekbid_id) : null;
  const activeSekbidNama = React.useMemo(() => {
    if (!activeSekbidId) return "";
    return (
      sekbidList.find((s) => Number(s.id) === activeSekbidId)?.nama || ""
    );
  }, [activeSekbidId, sekbidList]);

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && !isSaving && onClose()}
      title={isEditing ? "Edit Agenda" : "Tambah Agenda"}
      subtitle="Isi detail kegiatan sekbid beserta dokumentasi fotonya."
      icon={Calendar}
      iconTone="red"
      size="wide"
      onSubmitShortcut={() => {
        if (!isSaving && form.judul.trim()) {
          onSave();
        }
      }}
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
          <Button
            type="button"
            onClick={onSave}
            disabled={isSaving || !form.judul.trim()}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {uploadStatus || "Simpan"}
          </Button>
        </>
      }
    >
      {onDiscardDraft && (
        <FormDraftBanner
          visible={draftRestored}
          savedAt={draftSavedAt}
          fileCount={draftFileCount}
          onDiscard={onDiscardDraft}
          className="mb-4"
        />
      )}
      {!isEditing && onApplyPreset && (
        <AgendaQuickPick
          open={open}
          sekbidId={activeSekbidId}
          sekbidNama={activeSekbidNama}
          quickData={quickData}
          quickLoading={quickLoading}
          activePresetId={activePresetId}
          isSaving={isSaving}
          canQuickSave={Boolean(form.judul.trim())}
          onApplyPreset={onApplyPreset}
          onQuickSave={onSave}
        />
      )}
      <div className="osis-fcols">
        {/* Kolom Kiri: Detail Agenda (Utama) */}
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <PenLine className="h-4 w-4 text-[var(--red)]" strokeWidth={2.5} />
              <span>Detail Agenda</span>
            </span>
            <span className="osis-fsec-tag">Utama</span>
          </div>

          {bisaGlobal && (
            <div className="space-y-1.5">
              <Label htmlFor="agendaSekbid">Sekbid</Label>
              <OsisDropdown
                id="agendaSekbid"
                value={form.sekbid_id}
                placeholder="-- Pilih sekbid --"
                onChange={(val) =>
                  onChangeForm((f) => ({ ...f, sekbid_id: val }))
                }
                options={[
                  { value: "", label: "-- Pilih sekbid --" },
                  ...sekbidList.map((s) => ({
                    value: String(s.id),
                    label: `${s.nama} (${s.kategori || "Sekbid"})`,
                  })),
                ]}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="agendaJudul">Judul</Label>
            <Input
              id="agendaJudul"
              value={form.judul}
              onChange={(e) =>
                onChangeForm((f) => ({ ...f, judul: e.target.value }))
              }
              placeholder="Judul agenda"
              maxLength={80}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agendaDeskripsi">Deskripsi</Label>
            <Textarea
              id="agendaDeskripsi"
              value={form.deskripsi}
              onChange={(e) =>
                onChangeForm((f) => ({ ...f, deskripsi: e.target.value }))
              }
              placeholder="Deskripsi singkat"
              maxLength={500}
              rows={3}
            />
          </div>

          <div className="osis-fgrid-2">
            <div className="space-y-1.5">
              <Label htmlFor="agendaTanggal">Tanggal</Label>
              <OsisDatePicker
                id="agendaTanggal"
                type="date"
                value={form.tanggal}
                onChange={(v) =>
                  onChangeForm((f) => ({ ...f, tanggal: v }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agendaLokasi">Lokasi</Label>
              <Input
                id="agendaLokasi"
                value={form.lokasi}
                onChange={(e) =>
                  onChangeForm((f) => ({ ...f, lokasi: e.target.value }))
                }
                placeholder="Aula / Lapangan"
                maxLength={80}
              />
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Dokumentasi Foto (Opsional) */}
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <Images className="h-4 w-4 text-[var(--red)]" strokeWidth={2.5} />
              <span>Dokumentasi Foto</span>
            </span>
            <span className="osis-fsec-tag">Opsional</span>
            <p className="osis-fsec-desc">
              Bisa unggah beberapa foto kegiatan sekaligus.
            </p>
          </div>

          <div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                onAddFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={cn("agenda-drop", dragOver && "dragover")}
            >
              <div className="flex flex-col items-center gap-1.5 px-4 text-center text-[var(--gray)]">
                <CloudUpload
                  className="h-7 w-7 text-[var(--red)]"
                  strokeWidth={2.3}
                />
                <span className="text-[0.82rem] font-bold text-[var(--ink)]">
                  Klik atau drag &amp; drop foto ke sini
                </span>
                <small className="text-[0.68rem] font-semibold opacity-80">
                  JPG/PNG/WEBP, bisa banyak sekaligus — otomatis kompres &lt;1MB
                </small>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                onAddFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {(existingFotos.length > 0 || pendingFiles.length > 0) && (
            <div className="agenda-fotos">
              {existingFotos.map((ef, idx) => (
                <div key={`${ef.path}-${idx}`} className="agenda-preview-item">
                  <img src={getThumb(ef.path)} alt="Foto tersimpan" />
                  <button
                    type="button"
                    title="Hapus foto"
                    aria-label="Hapus foto"
                    className="agenda-preview-del"
                    onClick={() => onRemoveExistingFoto(idx, ef.path)}
                  >
                    <X className="h-3 w-3" strokeWidth={2.8} />
                  </button>
                </div>
              ))}
              {pendingFiles.map((pf, idx) => (
                <div key={`${pf.previewUrl}-${idx}`} className="agenda-preview-item">
                  <img src={pf.previewUrl} alt="Foto baru" />
                  <button
                    type="button"
                    title="Batalkan foto"
                    aria-label="Batalkan foto"
                    className="agenda-preview-del"
                    onClick={() => onRemovePendingFile(idx, pf.previewUrl)}
                  >
                    <X className="h-3 w-3" strokeWidth={2.8} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </OsisSheet>
  );
}
