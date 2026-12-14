import * as React from "react";
import { Loader2, Newspaper, Upload } from "lucide-react";
import type { PosterRow } from "@/api/poster";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PosterFormState } from "./poster-helpers";

export interface PosterFormSheetProps {
  open: boolean;
  editingItem: PosterRow | null;
  form: PosterFormState;
  setForm: React.Dispatch<React.SetStateAction<PosterFormState>>;
  pendingFile: File | null;
  previewUrl: string;
  uploadPct: number | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: () => void;
  onPickFile: (file: File | null | undefined) => void;
  onClearPickedFile: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  draftFileCount?: number;
  onDiscardDraft?: () => void;
}

export function PosterFormSheet({
  open,
  editingItem,
  form,
  setForm,
  pendingFile,
  previewUrl,
  uploadPct,
  isSaving,
  onClose,
  onSubmit,
  onPickFile,
  onClearPickedFile,
  draftRestored = false,
  draftSavedAt = null,
  draftFileCount = 0,
  onDiscardDraft,
}: PosterFormSheetProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = React.useState(false);

  const activePreviewSrc =
    previewUrl || (editingItem?.foto ? getFoto(editingItem.foto) : "");

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={editingItem ? "Edit Poster" : "Tambah Poster Baru"}
      subtitle="Gambar dikompres otomatis di browser dan diunggah langsung ke Cloudflare R2."
      icon={Newspaper}
      iconTone="yellow"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button type="submit" form="poster-form" disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSaving ? "Menyimpan..." : "Simpan Poster"}</span>
          </Button>
        </>
      }
    >
      <form
        id="poster-form"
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

        {/* Single Image Dropzone */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>
              Gambar Poster {editingItem ? "(opsional ganti)" : "*"}
            </Label>
            {pendingFile && (
              <button
                type="button"
                onClick={onClearPickedFile}
                className="text-xs font-extrabold text-[var(--red)] hover:underline cursor-pointer"
              >
                {editingItem ? "Batalkan ganti foto" : "Hapus pilihan"}
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onPickFile(e.target.files?.[0]);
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
              onPickFile(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              "relative overflow-hidden rounded-[16px] border-[2.5px] border-dashed transition-colors cursor-pointer",
              dragOver
                ? "border-[var(--red)] bg-[var(--red)]/10"
                : "border-[var(--bd)] bg-[var(--paper)] hover:bg-[var(--paper-2)]",
            )}
          >
            {activePreviewSrc ? (
              <div className="relative flex flex-col items-center bg-black/85">
                <img
                  src={activePreviewSrc}
                  alt="Pratinjau poster"
                  className="max-h-72 w-full object-contain"
                />
                <div className="absolute bottom-2.5 right-2.5">
                  <Badge variant="dark">
                    <Upload className="h-3 w-3" />
                    <span>Klik atau seret untuk ganti</span>
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 p-7 text-center">
                <Upload className="h-6 w-6 text-[var(--red)]" />
                <div className="text-sm font-extrabold">
                  Klik atau seret desain poster ke sini
                </div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  JPG, PNG, WebP — maks. 10 MB (otomatis kompres &lt;1 MB +
                  thumbnail)
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Judul */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="poster-judul">Judul Poster</Label>
            <span className="text-[11px] font-bold text-[var(--gray)]">
              {form.judul.length}/80
            </span>
          </div>
          <Input
            id="poster-judul"
            maxLength={80}
            value={form.judul}
            onChange={(e) =>
              setForm((s) => ({ ...s, judul: e.target.value }))
            }
            placeholder="cth. Maulid Nabi 1447 H"
          />
        </div>

        {/* Caption */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="poster-caption">Caption</Label>
            <span className="text-[11px] font-bold text-[var(--gray)]">
              {form.caption.length}/500
            </span>
          </div>
          <Textarea
            id="poster-caption"
            rows={4}
            maxLength={500}
            value={form.caption}
            onChange={(e) =>
              setForm((s) => ({ ...s, caption: e.target.value }))
            }
            placeholder="Tulis keterangan atau ucapan untuk poster ini..."
          />
        </div>

        {uploadPct !== null && (
          <div className="space-y-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)]/25 p-3">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
                <span>Mengunggah gambar ke Cloudflare R2...</span>
              </span>
              <span>{uploadPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--surface)]">
              <div
                className="h-full bg-[var(--red)] transition-all"
                style={{ width: `${uploadPct}%` }}
              />
            </div>
          </div>
        )}
      </form>
    </OsisSheet>
  );
}
