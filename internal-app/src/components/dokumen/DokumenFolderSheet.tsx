import * as React from "react";
import { Folder, FolderInput, Loader2, Save } from "lucide-react";
import type { DokumenAcaraRow, DokumenFolderRow } from "@/api/dokumen";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildFolderDropdownOptions } from "./dokumen-helpers";

export type DokumenFolderSheetMode = "create" | "rename" | "move";

export interface DokumenFolderSheetProps {
  open: boolean;
  mode: DokumenFolderSheetMode;
  editingFolder: DokumenFolderRow | null;
  acaraList: DokumenAcaraRow[];
  allFolders: DokumenFolderRow[];
  defaultAcaraId: number | null;
  defaultParentId: number | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    nama: string;
    acaraId: number | null;
    parentId: number | null;
  }) => void;
}

export function DokumenFolderSheet({
  open,
  mode,
  editingFolder,
  acaraList,
  allFolders,
  defaultAcaraId,
  defaultParentId,
  isSaving,
  onClose,
  onSubmit,
}: DokumenFolderSheetProps) {
  const [nama, setNama] = React.useState("");
  const [acaraId, setAcaraId] = React.useState<number | null>(defaultAcaraId);
  const [parentId, setParentId] = React.useState<number | null>(defaultParentId);

  React.useEffect(() => {
    if (!open) return;
    if (mode === "create") {
      setNama("");
      setAcaraId(defaultAcaraId);
      setParentId(defaultParentId);
    } else if (editingFolder) {
      setNama(editingFolder.nama || "");
      setAcaraId(editingFolder.acara_id ?? null);
      setParentId(editingFolder.parent_id ?? null);
    }
  }, [open, mode, editingFolder, defaultAcaraId, defaultParentId]);

  const acaraOptions = React.useMemo(
    () => [
      { value: "", label: "Drive (tanpa acara)" },
      ...acaraList.map((a) => ({
        value: String(a.id),
        label: a.nama || `Acara #${a.id}`,
      })),
    ],
    [acaraList],
  );

  const folderOptions = React.useMemo(
    () =>
      buildFolderDropdownOptions(
        allFolders,
        acaraId,
        mode === "move" && editingFolder ? editingFolder.id : null,
      ),
    [allFolders, acaraId, mode, editingFolder],
  );

  const title =
    mode === "create"
      ? "Buat Folder Baru"
      : mode === "rename"
        ? "Ganti Nama Folder"
        : "Pindahkan Folder";

  const subtitle =
    mode === "move"
      ? "Seluruh subfolder dan dokumen di dalamnya akan ikut berpindah."
      : mode === "rename"
        ? "Ubah nama folder tanpa memengaruhi file di R2."
        : "Buat folder atau subfolder bebas untuk merapikan dokumen.";

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (isSaving) return;
    if (mode !== "move" && !nama.trim()) return;
    onSubmit({
      nama: nama.trim(),
      acaraId,
      parentId,
    });
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o && !isSaving) onClose();
      }}
      title={title}
      subtitle={subtitle}
      icon={mode === "move" ? FolderInput : Folder}
      iconTone={mode === "move" ? "blue" : "yellow"}
      badge={mode === "create" ? "Baru" : "Edit"}
      badgeTone={mode === "create" ? "new" : "edit"}
      size="compact"
      hint="Ctrl+Enter simpan"
      onSubmitShortcut={() => handleSubmit()}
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
            onClick={() => handleSubmit()}
            disabled={isSaving || (mode !== "move" && !nama.trim())}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>
              {mode === "create"
                ? "Buat Folder"
                : mode === "rename"
                  ? "Simpan Nama"
                  : "Pindahkan"}
            </span>
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode !== "move" && (
          <div className="space-y-1.5">
            <Label htmlFor="dokFolderNama">Nama Folder *</Label>
            <Input
              id="dokFolderNama"
              autoFocus
              maxLength={120}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="cth: Proposal & RAB, Lomba Futsal, Hari 1"
              required
            />
          </div>
        )}

        {(mode === "create" || mode === "move") && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="dokFolderAcara">Lokasi Acara</Label>
              <OsisDropdown
                id="dokFolderAcara"
                value={acaraId ? String(acaraId) : ""}
                onChange={(v) => {
                  const nextAcara = v ? Number(v) || null : null;
                  setAcaraId(nextAcara);
                  setParentId(null);
                }}
                options={acaraOptions}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dokFolderParent">Folder Induk</Label>
              <OsisDropdown
                id="dokFolderParent"
                value={parentId ? String(parentId) : ""}
                onChange={(v) => setParentId(v ? Number(v) || null : null)}
                options={folderOptions}
              />
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                Pilih root untuk menaruh langsung di level atas, atau pilih
                folder lain untuk membuat subfolder.
              </p>
            </div>
          </>
        )}
      </form>
    </OsisSheet>
  );
}
