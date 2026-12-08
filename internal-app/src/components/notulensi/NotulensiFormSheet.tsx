import * as React from "react";
import {
  AlignLeft,
  CalendarDays,
  Check,
  Circle,
  ClipboardList,
  Images,
  ListChecks,
  Loader2,
  Plus,
  Save,
  Upload,
  Users,
  X,
} from "lucide-react";
import type {
  LampiranItem,
  NotulensiFormPayload,
  NotulensiRow,
  NotulensiStatus,
  TindakLanjutItem,
} from "@/api/notulensi";
import { getFoto, getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  blankTl,
  parsePesertaList,
  STATUS_OPTIONS,
  type PendingFileItem,
} from "./notulensi-helpers";

export interface NotulensiFormSheetProps {
  open: boolean;
  editingItem: NotulensiRow | null;
  form: NotulensiFormPayload;
  setForm: React.Dispatch<React.SetStateAction<NotulensiFormPayload>>;
  divisiOptions: string[];
  existingLampiran: LampiranItem[];
  pendingFiles: PendingFileItem[];
  dragOver: boolean;
  setDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  draftRestored: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent) => void;
  onClearDraft: () => void;
  onAddFiles: (fileList: FileList | null) => void;
  onRemoveExistingLampiran: (idx: number) => void;
  onRemovePendingFile: (idx: number) => void;
}

export function NotulensiFormSheet({
  open,
  editingItem,
  form,
  setForm,
  divisiOptions,
  existingLampiran,
  pendingFiles,
  dragOver,
  setDragOver,
  draftRestored,
  isSaving,
  onClose,
  onSubmit,
  onClearDraft,
  onAddFiles,
  onRemoveExistingLampiran,
  onRemovePendingFile,
}: NotulensiFormSheetProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Update field tindak lanjut di form
  function updateTlField<K extends keyof TindakLanjutItem>(
    idx: number,
    field: K,
    value: TindakLanjutItem[K],
  ) {
    setForm((prev) => ({
      ...prev,
      tindak_lanjut: prev.tindak_lanjut.map((row, i) =>
        i === idx ? { ...row, [field]: value } : row,
      ),
    }));
  }

  function addTlRow() {
    setForm((prev) => ({
      ...prev,
      tindak_lanjut: [...prev.tindak_lanjut, blankTl()],
    }));
  }

  function removeTlRow(idx: number) {
    setForm((prev) => {
      const next = prev.tindak_lanjut.filter((_, i) => i !== idx);
      return {
        ...prev,
        tindak_lanjut: next.length > 0 ? next : [blankTl()],
      };
    });
  }

  const pesertaFormCount = parsePesertaList(form.peserta).length;

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={editingItem ? "Edit Notulensi" : "Buat Notulensi"}
      subtitle="Info rapat & peserta di kiri · pembahasan, keputusan, & tindak lanjut di kanan."
      icon={ClipboardList}
      iconTone="red"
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
            <span>{isSaving ? "Menyimpan..." : "Simpan Notulensi"}</span>
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {draftRestored && !editingItem && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3.5 py-2 text-xs font-bold text-[var(--tone-amber-fg)]">
            <span>Draft notulensi sebelumnya dipulihkan otomatis.</span>
            <button
              type="button"
              onClick={onClearDraft}
              className="font-black underline cursor-pointer"
            >
              Mulai Kosong
            </button>
          </div>
        )}

        <div className="osis-fcols">
          {/* KOLOM KIRI: Info Rapat + Pimpinan & Peserta + Lampiran Foto */}
          <div className="osis-fstack">
            {/* 1. Informasi Rapat */}
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Informasi Rapat</span>
                </span>
                <span className="osis-fsec-tag">Utama</span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notJudul">Judul Rapat *</Label>
                <Input
                  id="notJudul"
                  maxLength={160}
                  value={form.judul}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, judul: e.target.value }))
                  }
                  placeholder="cth: Pembagian Kepanitiaan Hari Guru"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="notTanggal">Tanggal *</Label>
                  <OsisDatePicker
                    id="notTanggal"
                    value={form.tanggal}
                    onChange={(v) => setForm((p) => ({ ...p, tanggal: v }))}
                    placeholder="Pilih tanggal"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notDivisi">Divisi</Label>
                  <OsisDropdown
                    id="notDivisi"
                    value={form.divisi}
                    onChange={(v) => setForm((p) => ({ ...p, divisi: v }))}
                    options={[
                      { value: "", label: "— Pilih Divisi —" },
                      ...divisiOptions.map((d) => ({ value: d, label: d })),
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="notMulai">Waktu Mulai</Label>
                  <OsisDatePicker
                    id="notMulai"
                    type="time"
                    value={form.waktu_mulai}
                    onChange={(v) => setForm((p) => ({ ...p, waktu_mulai: v }))}
                    placeholder="Pilih jam mulai"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notSelesai">Waktu Selesai</Label>
                  <OsisDatePicker
                    id="notSelesai"
                    type="time"
                    value={form.waktu_selesai}
                    onChange={(v) =>
                      setForm((p) => ({ ...p, waktu_selesai: v }))
                    }
                    placeholder="Pilih jam selesai"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="notLokasi">Tempat</Label>
                  <Input
                    id="notLokasi"
                    maxLength={120}
                    value={form.lokasi}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, lokasi: e.target.value }))
                    }
                    placeholder="Aula / Ruang OSIS / Meet"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notStatus">Status</Label>
                  <OsisDropdown
                    id="notStatus"
                    value={form.status}
                    onChange={(v) =>
                      setForm((p) => ({
                        ...p,
                        status: (v as NotulensiStatus) || "selesai",
                      }))
                    }
                    options={STATUS_OPTIONS}
                  />
                </div>
              </div>
            </div>

            {/* 2. Pimpinan & Peserta */}
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Pimpinan &amp; Peserta</span>
                </span>
                {pesertaFormCount > 0 && (
                  <span className="osis-fsec-tag">
                    {pesertaFormCount} peserta
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="notPimpinan">Pimpinan Rapat</Label>
                  <Input
                    id="notPimpinan"
                    maxLength={120}
                    value={form.pimpinan}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, pimpinan: e.target.value }))
                    }
                    placeholder="Ketua OSIS / PJ"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notNotulis">Notulis</Label>
                  <Input
                    id="notNotulis"
                    maxLength={120}
                    value={form.notulis}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notulis: e.target.value }))
                    }
                    placeholder="Nama pencatat"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notPeserta">
                  Peserta (satu nama per baris)
                </Label>
                <Textarea
                  id="notPeserta"
                  rows={4}
                  maxLength={4000}
                  value={form.peserta}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, peserta: e.target.value }))
                  }
                  placeholder={"Sella Erika\nBintang Sandi\n..."}
                />
              </div>
            </div>

            {/* 3. Lampiran Foto (R2) */}
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <Images className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Lampiran Foto (R2)</span>
                </span>
                <span className="osis-fsec-tag">Opsional</span>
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
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  onAddFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-[14px] border-[2.5px] border-dashed px-4 py-5 text-center transition-colors cursor-pointer",
                  dragOver
                    ? "border-[var(--red)] bg-[var(--red)]/10"
                    : "border-[var(--bd)] bg-[var(--paper-2)] hover:bg-[var(--paper)]",
                )}
              >
                <Upload className="h-6 w-6 text-[var(--red)]" />
                <div className="text-xs font-extrabold text-[var(--ink)]">
                  Klik atau tarik foto ke sini
                </div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  JPG/PNG/WEBP — otomatis kompres &lt;1MB ke R2
                </div>
              </div>

              {(existingLampiran.length > 0 || pendingFiles.length > 0) && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {existingLampiran.map((lamp, idx) => (
                    <div
                      key={`ex-${lamp.path}-${idx}`}
                      className="relative h-20 w-20 shrink-0"
                    >
                      <img
                        src={getThumb(lamp.path)}
                        onError={(e) => {
                          const full = getFoto(lamp.path);
                          if (e.currentTarget.src !== full) {
                            e.currentTarget.src = full;
                          }
                        }}
                        alt=""
                        className="h-full w-full rounded-[10px] border-2 border-[var(--bd)] object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => onRemoveExistingLampiran(idx)}
                        title="Hapus foto"
                        className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[1px_1px_0_var(--sh)] cursor-pointer"
                      >
                        <X className="h-3 w-3" strokeWidth={3} />
                      </button>
                    </div>
                  ))}
                  {pendingFiles.map((p, idx) => (
                    <div
                      key={`new-${idx}-${p.file.name}`}
                      className="relative h-20 w-20 shrink-0"
                    >
                      <img
                        src={p.previewUrl}
                        alt={p.file.name}
                        className="h-full w-full rounded-[10px] border-2 border-[var(--red)] object-cover"
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-[var(--yellow)] px-1 text-[8px] font-black text-[var(--on-yellow)] border border-[var(--bd)]">
                        BARU
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemovePendingFile(idx)}
                        title="Batal upload foto ini"
                        className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[1px_1px_0_var(--sh)] cursor-pointer"
                      >
                        <X className="h-3 w-3" strokeWidth={3} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* KOLOM KANAN: Pembahasan & Keputusan + Tindak Lanjut Dinamis */}
          <div className="osis-fstack">
            {/* 4. Pembahasan & Keputusan */}
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <AlignLeft className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Pembahasan &amp; Keputusan</span>
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="notAgenda">Agenda Pembahasan</Label>
                  <span className="text-[10.5px] font-bold text-[var(--gray)]">
                    {form.agenda_topik.length}/4000
                  </span>
                </div>
                <Textarea
                  id="notAgenda"
                  rows={3}
                  maxLength={4000}
                  value={form.agenda_topik}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, agenda_topik: e.target.value }))
                  }
                  placeholder={"1. Pembukaan\n2. Pembagian tugas panitia\n..."}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="notIsi">Hasil Pembahasan</Label>
                  <span className="text-[10.5px] font-bold text-[var(--gray)]">
                    {form.isi_pembahasan.length}/8000
                  </span>
                </div>
                <Textarea
                  id="notIsi"
                  rows={5}
                  maxLength={8000}
                  value={form.isi_pembahasan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isi_pembahasan: e.target.value }))
                  }
                  placeholder="Rangkuman detail pembahasan rapat..."
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="notKeputusan">Keputusan Rapat</Label>
                  <span className="text-[10.5px] font-bold text-[var(--gray)]">
                    {form.keputusan.length}/8000
                  </span>
                </div>
                <Textarea
                  id="notKeputusan"
                  rows={3}
                  maxLength={8000}
                  value={form.keputusan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, keputusan: e.target.value }))
                  }
                  placeholder="Kesepakatan final dari rapat..."
                />
              </div>
            </div>

            {/* 5. Tindak Lanjut Dinamis */}
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <ListChecks className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Tindak Lanjut</span>
                </span>
                <span className="osis-fsec-tag">
                  {form.tindak_lanjut.filter((t) => t.tugas || t.pic).length}{" "}
                  tugas
                </span>
              </div>

              <div className="space-y-2.5">
                {form.tindak_lanjut.map((tl, idx) => (
                  <div
                    key={idx}
                    className="rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wide text-[var(--ink)]">
                        Tugas {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeTlRow(idx)}
                        title="Hapus tugas"
                        className="flex h-6 w-6 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </button>
                    </div>

                    <Input
                      maxLength={200}
                      value={tl.tugas}
                      onChange={(e) =>
                        updateTlField(idx, "tugas", e.target.value)
                      }
                      placeholder="Tugas / tindak lanjut"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        maxLength={80}
                        value={tl.pic}
                        onChange={(e) =>
                          updateTlField(idx, "pic", e.target.value)
                        }
                        placeholder="PIC / Penanggung jawab"
                      />
                      <OsisDatePicker
                        size="sm"
                        value={tl.deadline}
                        onChange={(v) => updateTlField(idx, "deadline", v)}
                        placeholder="Deadline"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateTlField(idx, "status", "belum")}
                        className={cn(
                          "flex-1 inline-flex items-center justify-center gap-1 rounded-[10px] border-2 py-1.5 text-xs font-black transition-all cursor-pointer",
                          tl.status !== "selesai"
                            ? "border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--gray)]",
                        )}
                      >
                        <Circle className="h-3 w-3" />
                        <span>Belum</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTlField(idx, "status", "selesai")}
                        className={cn(
                          "flex-1 inline-flex items-center justify-center gap-1 rounded-[10px] border-2 py-1.5 text-xs font-black transition-all cursor-pointer",
                          tl.status === "selesai"
                            ? "border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] shadow-[2px_2px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--gray)]",
                        )}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        <span>Selesai</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addTlRow}
                className="w-full"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Tugas Tindak Lanjut</span>
              </Button>
            </div>
          </div>
        </div>
      </form>
    </OsisSheet>
  );
}
