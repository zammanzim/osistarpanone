import * as React from "react";
import {
  AlignLeft,
  CalendarDays,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  Save,
  Tag,
  Upload,
  User,
  Users,
  X,
} from "lucide-react";
import {
  DOKUMEN_ACCEPT,
  MAX_DOKUMEN_BYTES,
  kindOfFile,
  type DokumenFolderRow,
  type DokumenFormPayload,
  type DokumenRow,
} from "@/api/dokumen";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  buildFolderDropdownOptions,
  formatBytes,
  kindMeta,
  kategoriLabel,
  rowKind,
} from "./dokumen-helpers";

export interface DokumenFormSheetProps {
  open: boolean;
  editingItem: DokumenRow | null;
  form: DokumenFormPayload;
  setForm: React.Dispatch<React.SetStateAction<DokumenFormPayload>>;
  acaraOptions: Array<{ value: string; label: string }>;
  allFolders?: DokumenFolderRow[];
  kategoriOptions: string[];
  divisiOptions: string[];
  tahunOptions: number[];
  pendingFile: File | null;
  uploadPct: number | null;
  isSaving: boolean;
  draftRestored: boolean;
  draftSavedAt?: number | null;
  draftFileCount?: number;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent) => void;
  onPickFile: (file: File | null | undefined) => void;
  onClearPickedFile: () => void;
  onDiscardDraft: () => void;
}

export function DokumenFormSheet({
  open,
  editingItem,
  form,
  setForm,
  acaraOptions,
  allFolders = [],
  kategoriOptions,
  divisiOptions,
  tahunOptions,
  pendingFile,
  uploadPct,
  isSaving,
  draftRestored,
  draftSavedAt = null,
  draftFileCount = 0,
  onClose,
  onSubmit,
  onPickFile,
  onClearPickedFile,
  onDiscardDraft,
}: DokumenFormSheetProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = React.useState(false);

  const pendingKind = pendingFile ? kindOfFile(pendingFile) : null;
  const pendingMeta = pendingKind ? kindMeta(pendingKind) : null;
  const PendingIcon = pendingMeta?.icon || FileText;

  const previewUrl = React.useMemo(() => {
    if (!pendingFile || kindOfFile(pendingFile) !== "gambar") return "";
    return URL.createObjectURL(pendingFile);
  }, [pendingFile]);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const existingKind = editingItem ? rowKind(editingItem) : null;
  const existingMeta = existingKind ? kindMeta(existingKind) : null;
  const ExistingIcon = existingMeta?.icon || FileText;

  const folderOptions = React.useMemo(
    () => buildFolderDropdownOptions(allFolders, form.acaraId),
    [allFolders, form.acaraId],
  );

  function openPicker() {
    fileInputRef.current?.click();
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={editingItem ? "Edit Dokumen" : "Unggah Dokumen"}
      subtitle="File disimpan aman di Cloudflare R2, metadata tercatat di OSIS Drive."
      icon={FolderOpen}
      iconTone="blue"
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
                ? uploadPct !== null && uploadPct < 100
                  ? `Mengunggah ${uploadPct}%...`
                  : "Menyimpan..."
                : editingItem
                  ? "Simpan Perubahan"
                  : "Unggah Dokumen"}
            </span>
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <FormDraftBanner
          visible={draftRestored}
          savedAt={draftSavedAt}
          fileCount={draftFileCount}
          onDiscard={onDiscardDraft}
        />

        <div className="osis-fcols">
          {/* KOLOM KIRI: File Dokumen (R2) */}
          <div className="osis-fstack">
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>File Dokumen (R2)</span>
                </span>
                <span className="osis-fsec-tag">
                  {editingItem ? "Opsional ganti" : "Wajib"}
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept={DOKUMEN_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onPickFile(file);
                  e.target.value = "";
                }}
              />

              {/* File baru terpilih */}
              {pendingFile && pendingMeta ? (
                <div className="rounded-[14px] border-[2.5px] border-[var(--red)] bg-[var(--paper)] p-3 shadow-[2.5px_2.5px_0_var(--sh)] space-y-3">
                  <div className="flex items-start gap-3">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={pendingFile.name}
                        className="h-16 w-16 shrink-0 rounded-[10px] border-2 border-[var(--bd)] object-cover"
                      />
                    ) : (
                      <span
                        className={cn(
                          "flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)]",
                          pendingMeta.tileClass,
                        )}
                      >
                        <PendingIcon className="h-7 w-7" strokeWidth={2.3} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.5 text-[9px] font-black uppercase text-[var(--on-yellow)]">
                          File Baru
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wide text-[var(--gray)]">
                          {pendingMeta.shortLabel}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs font-black text-[var(--ink)]">
                        {pendingFile.name}
                      </div>
                      <div className="text-[11px] font-bold text-[var(--gray)]">
                        {formatBytes(pendingFile.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onClearPickedFile}
                      title="Batalkan file ini"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[1px_1px_0_var(--sh)] cursor-pointer"
                    >
                      <X className="h-3 w-3" strokeWidth={3} />
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openPicker}
                    disabled={isSaving}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Ganti File</span>
                  </Button>
                </div>
              ) : editingItem && existingMeta ? (
                <div className="rounded-[14px] border-[2.5px] border-[var(--line)] bg-[var(--paper-2)] p-3 space-y-3">
                  <div className="flex items-start gap-3">
                    {existingKind === "gambar" && editingItem.file_path ? (
                      <img
                        src={getFoto(editingItem.file_path)}
                        alt={editingItem.nama}
                        className="h-16 w-16 shrink-0 rounded-[10px] border-2 border-[var(--bd)] object-cover"
                      />
                    ) : (
                      <span
                        className={cn(
                          "flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)]",
                          existingMeta.tileClass,
                        )}
                      >
                        <ExistingIcon className="h-7 w-7" strokeWidth={2.3} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-black uppercase tracking-wide text-[var(--gray)]">
                        File Saat Ini · {existingMeta.shortLabel}
                      </div>
                      <div className="mt-1 truncate text-xs font-black text-[var(--ink)]">
                        {editingItem.nama || "Dokumen"}
                      </div>
                      <div className="text-[11px] font-bold text-[var(--gray)]">
                        {formatBytes(editingItem.ukuran_bytes)}
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openPicker}
                    disabled={isSaving}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Ganti File</span>
                  </Button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={openPicker}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openPicker();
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
                    const file = e.dataTransfer.files?.[0];
                    if (file) onPickFile(file);
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 rounded-[14px] border-[2.5px] border-dashed px-4 py-6 text-center transition-colors cursor-pointer",
                    dragOver
                      ? "border-[var(--red)] bg-[var(--red)]/10"
                      : "border-[var(--bd)] bg-[var(--paper-2)] hover:bg-[var(--paper)]",
                  )}
                >
                  <Upload className="h-7 w-7 text-[var(--red)]" />
                  <div className="text-xs font-extrabold text-[var(--ink)]">
                    Klik atau tarik file ke sini
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    Semua tipe dokumen (PDF, Word, Excel, CSV, gambar, dll) ·
                    maks {formatBytes(MAX_DOKUMEN_BYTES)}
                  </div>
                </div>
              )}

              {isSaving && uploadPct !== null && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-black text-[var(--ink)]">
                    <span>Mengunggah ke R2...</span>
                    <span className="tabular">{uploadPct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--red)] transition-all duration-150"
                      style={{ width: `${Math.max(4, uploadPct)}%` }}
                    />
                  </div>
                </div>
              )}

              <p className="text-[11px] font-semibold leading-relaxed text-[var(--gray)]">
                File diunggah langsung ke Cloudflare R2 lewat presigned URL.
                Menghapus dokumen juga membersihkan file di R2.
              </p>
            </div>
          </div>

          {/* KOLOM KANAN: Metadata Dokumen */}
          <div className="osis-fstack">
            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Informasi Dokumen</span>
                </span>
                <span className="osis-fsec-tag">Metadata</span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dokNama">Nama Dokumen *</Label>
                <Input
                  id="dokNama"
                  maxLength={160}
                  value={form.nama}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nama: e.target.value }))
                  }
                  placeholder="cth: Proposal Hari Guru 2026"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dokAcara">Acara</Label>
                <OsisDropdown
                  id="dokAcara"
                  value={form.acaraId ? String(form.acaraId) : ""}
                  onChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      acaraId: v ? Number(v) || null : null,
                      folderId: null,
                    }))
                  }
                  options={acaraOptions}
                />
                <p className="text-[11px] font-semibold text-[var(--gray)]">
                  Pilih acara agar dokumen masuk ke folder acara, atau kosongkan
                  untuk Drive.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dokFolder">Folder</Label>
                <OsisDropdown
                  id="dokFolder"
                  value={form.folderId ? String(form.folderId) : ""}
                  onChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      folderId: v ? Number(v) || null : null,
                    }))
                  }
                  options={folderOptions}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dokKategori">Kategori</Label>
                  <OsisDropdown
                    id="dokKategori"
                    value={form.kategori}
                    onChange={(v) =>
                      setForm((p) => ({ ...p, kategori: v || "Lainnya" }))
                    }
                    options={kategoriOptions.map((k) => ({
                      value: k,
                      label: kategoriLabel(k),
                    }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dokTahun">Tahun</Label>
                  <OsisDropdown
                    id="dokTahun"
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
                <Label htmlFor="dokDivisi">Divisi / Sekbid</Label>
                <OsisDropdown
                  id="dokDivisi"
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
                  <Label htmlFor="dokDeskripsi">Deskripsi</Label>
                  <span className="text-[10.5px] font-bold text-[var(--gray)]">
                    {form.deskripsi.length}/1000
                  </span>
                </div>
                <Textarea
                  id="dokDeskripsi"
                  rows={5}
                  maxLength={1000}
                  value={form.deskripsi}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deskripsi: e.target.value }))
                  }
                  placeholder="Keterangan singkat isi dokumen, nomor surat, atau catatan penting..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-[11px] font-bold text-[var(--gray)]">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-[var(--red)]" />
                  Pengunggah:{" "}
                  <strong className="text-[var(--ink)]">
                    {editingItem?.pengunggah || "Akun kamu"}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5 text-[var(--red)]" />
                  Tahun {form.tahun}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[var(--red)]" />
                  {form.divisi || "Umum"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <HardDrive className="h-3.5 w-3.5 text-[var(--red)]" />
                  {pendingFile
                    ? formatBytes(pendingFile.size)
                    : editingItem
                      ? formatBytes(editingItem.ukuran_bytes)
                      : "Belum ada file"}
                </span>
              </div>

              <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed text-[var(--gray)]">
                <AlignLeft className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Nama, acara, kategori, tahun, dan divisi membantu pencarian
                  lewat pencarian &amp; filter di halaman Drive.
                </span>
              </p>
            </div>
          </div>
        </div>
      </form>
    </OsisSheet>
  );
}
