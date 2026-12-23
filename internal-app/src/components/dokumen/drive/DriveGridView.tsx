import * as React from "react";
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Eye,
  Folder,
  FolderInput,
  FolderOpen,
  Link2,
  MoreVertical,
  Pencil,
  Scissors,
  Trash2,
} from "lucide-react";
import type {
  DokumenAcaraRow,
  DokumenFolderRow,
  DokumenRow,
} from "@/api/dokumen";
import { getFoto } from "@/lib/r2";
import { cn } from "@/lib/utils";
import {
  bindContextMenu,
  openContextMenu,
} from "@/components/osis/OsisContextMenu";
import {
  formatBytes,
  kategoriLabel,
  kindMeta,
  rowKind,
  type FolderStats,
} from "../dokumen-helpers";
import {
  DRIVE_DRAG_MIME,
  type DriveDropTarget,
  type DriveEntry,
} from "./drive-types";

export interface DriveGridViewProps {
  entries: DriveEntry[];
  folderStatsMap: Map<number, FolderStats>;
  docsByAcara: Map<number, DokumenRow[]>;
  foldersByAcara: Map<number, DokumenFolderRow[]>;
  selectedKeys: Set<string>;
  cutKeys: Set<string>;
  editingKey: string | null;
  editingValue: string;
  onEditingValueChange: (v: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  creatingFolder: boolean;
  newFolderName: string;
  onNewFolderNameChange: (v: string) => void;
  onCommitNewFolder: () => void;
  onCancelNewFolder: () => void;
  staggerKey: string;
  canManage: boolean;
  canManageEntry: (entry: DriveEntry) => boolean;
  onItemClick: (
    key: string,
    opts: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  ) => void;
  onOpenEntry: (entry: DriveEntry) => void;
  onToggleSelect: (key: string) => void;
  onStartRename: (entry: DriveEntry) => void;
  onEditAcara: (acara: DokumenAcaraRow) => void;
  onEditDoc: (doc: DokumenRow) => void;
  onMoveEntries: (entries: DriveEntry[]) => void;
  onCopyEntries: (entries: DriveEntry[]) => void;
  onCutEntries: (entries: DriveEntry[]) => void;
  onDuplicateEntries: (entries: DriveEntry[]) => void;
  onDeleteEntries: (entries: DriveEntry[]) => void;
  onDownloadDoc: (doc: DokumenRow) => void | Promise<void>;
  onCopyLinkDoc: (doc: DokumenRow) => void;
  onDropInternal: (target: DriveDropTarget, rawPayload: string) => void;
  onDropExternalFiles: (target: DriveDropTarget, files: File[]) => void;
}

function isFileDrag(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types || []).includes("Files");
}

function isInternalDrag(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types || []).includes(DRIVE_DRAG_MIME);
}

export function DriveGridView(props: DriveGridViewProps) {
  const {
    entries,
    folderStatsMap,
    docsByAcara,
    foldersByAcara,
    selectedKeys,
    cutKeys,
    editingKey,
    editingValue,
    onEditingValueChange,
    onCommitRename,
    onCancelRename,
    creatingFolder,
    newFolderName,
    onNewFolderNameChange,
    onCommitNewFolder,
    onCancelNewFolder,
    staggerKey,
    canManage,
    canManageEntry,
    onItemClick,
    onOpenEntry,
    onToggleSelect,
    onStartRename,
    onEditAcara,
    onEditDoc,
    onMoveEntries,
    onCopyEntries,
    onCutEntries,
    onDuplicateEntries,
    onDeleteEntries,
    onDownloadDoc,
    onCopyLinkDoc,
    onDropInternal,
    onDropExternalFiles,
  } = props;

  const [dropHoverKey, setDropHoverKey] = React.useState<string | null>(null);
  const renameInputRef = React.useRef<HTMLInputElement>(null);
  const newFolderInputRef = React.useRef<HTMLInputElement>(null);
  const newFolderCancelledRef = React.useRef(false);

  React.useEffect(() => {
    if (editingKey) {
      const id = window.setTimeout(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [editingKey]);

  React.useEffect(() => {
    if (creatingFolder) {
      newFolderCancelledRef.current = false;
      const id = window.setTimeout(() => {
        newFolderInputRef.current?.focus();
        newFolderInputRef.current?.select();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [creatingFolder]);

  const containerEntries = entries.filter(
    (e) => e.kind === "acara" || e.kind === "folder",
  );
  const docEntries = entries.filter(
    (e): e is Extract<DriveEntry, { kind: "doc" }> => e.kind === "doc",
  );

  function resolveCtxTargets(entry: DriveEntry): DriveEntry[] {
    if (selectedKeys.has(entry.key) && selectedKeys.size > 1) {
      return entries.filter((e) => selectedKeys.has(e.key));
    }
    return [entry];
  }

  function buildCtxSpec(entry: DriveEntry) {
    const targets = resolveCtxTargets(entry);
    const multi = targets.length > 1;
    const manageable = targets.every((t) => canManageEntry(t));
    const hasAcara = targets.some((t) => t.kind === "acara");
    const isDoc = entry.kind === "doc";

    return {
      title: multi ? `${targets.length} item dipilih` : entry.nama,
      subtitle: multi
        ? undefined
        : entry.kind === "doc"
          ? `${kategoriLabel(entry.row.kategori)} · ${formatBytes(entry.row.ukuran_bytes)}`
          : entry.kind === "folder"
            ? "Folder"
            : `Acara · ${entry.row.tahun}`,
      badge: multi ? "Banyak" : isDoc ? kindMeta(rowKind(entry.row)).shortLabel : entry.kind === "folder" ? "Folder" : "Acara",
      items: [
        ...(!multi
          ? [
              {
                label: isDoc ? "Pratinjau" : "Buka",
                icon: isDoc ? Eye : FolderOpen,
                tone: "blue" as const,
                shortcut: "Enter",
                onSelect: () => onOpenEntry(entry),
              },
            ]
          : []),
        ...(!multi && isDoc
          ? [
              {
                label: "Unduh",
                icon: Download,
                tone: "green" as const,
                onSelect: () => void onDownloadDoc(entry.row),
              },
              {
                label: "Salin Link",
                icon: Link2,
                tone: "yellow" as const,
                onSelect: () => onCopyLinkDoc(entry.row),
              },
            ]
          : []),
        { type: "separator" as const },
        ...(!multi && manageable
          ? [
              {
                label: entry.kind === "acara" ? "Edit Info Acara" : "Ganti Nama",
                icon: Pencil,
                shortcut: entry.kind === "acara" ? undefined : "F2",
                onSelect: () =>
                  entry.kind === "acara"
                    ? onEditAcara(entry.row)
                    : onStartRename(entry),
              },
            ]
          : []),
        ...(!multi && isDoc && manageable
          ? [
              {
                label: "Edit Metadata / Ganti File",
                icon: Pencil,
                onSelect: () => onEditDoc(entry.row),
              },
            ]
          : []),
        ...(manageable && !hasAcara
          ? [
              {
                label: "Pindahkan",
                icon: FolderInput,
                tone: "blue" as const,
                onSelect: () => onMoveEntries(targets),
              },
              {
                label: "Salin",
                icon: Copy,
                shortcut: "Ctrl+C",
                onSelect: () => onCopyEntries(targets),
              },
              {
                label: "Potong",
                icon: Scissors,
                shortcut: "Ctrl+X",
                onSelect: () => onCutEntries(targets),
              },
              {
                label: "Buat Salinan",
                icon: Copy,
                shortcut: "Ctrl+D",
                onSelect: () => onDuplicateEntries(targets),
              },
            ]
          : []),
        ...(manageable
          ? [
              { type: "separator" as const },
              {
                label: hasAcara && targets.length === 1 ? "Hapus Acara" : "Pindahkan ke Sampah",
                icon: Trash2,
                danger: true,
                shortcut: "Del",
                onSelect: () => onDeleteEntries(targets),
              },
            ]
          : []),
      ],
    };
  }

  function handleClick(e: React.MouseEvent, entry: DriveEntry) {
    if (editingKey === entry.key) return;
    // Mobile touch: 1 tap buka (kecuali sedang multi-select)
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (isTouch && selectedKeys.size === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      onOpenEntry(entry);
      return;
    }
    // Desktop: 1 klik = select, 2 klik = buka!
    onItemClick(entry.key, {
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
  }

  function dragStartProps(entry: DriveEntry) {
    const canDrag = canManage && entry.kind !== "acara" && editingKey !== entry.key;
    if (!canDrag) return {};
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent) => {
        const dragKeys =
          selectedKeys.has(entry.key) && selectedKeys.size > 1
            ? Array.from(selectedKeys)
            : [entry.key];
        e.dataTransfer.setData(DRIVE_DRAG_MIME, JSON.stringify(dragKeys));
        e.dataTransfer.effectAllowed = "move";
      },
    };
  }

  return (
    <div key={staggerKey} className="space-y-4">
      {/* Pil Acara & Folder Compact ala Google Drive */}
      {(containerEntries.length > 0 || creatingFolder) && (
        <div className="space-y-2">
          <div className="text-[10.5px] font-black uppercase tracking-[0.08em] text-[var(--ink)]">
            Folder & Acara
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(195px,1fr))]">
            {creatingFolder && (
              <div className="flex h-[48px] items-center gap-2 rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2.5 shadow-[2.5px_2.5px_0_var(--sh)]">
                <Folder
                  className="h-4 w-4 shrink-0 text-[var(--tone-amber-fg)] fill-[var(--tone-amber-fg)]/20"
                  strokeWidth={2.4}
                />
                <input
                  ref={newFolderInputRef}
                  type="text"
                  value={newFolderName}
                  maxLength={120}
                  placeholder="Nama folder..."
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onNewFolderNameChange(e.target.value)}
                  onBlur={() => {
                    if (newFolderCancelledRef.current) return;
                    if (newFolderName.trim()) onCommitNewFolder();
                    else onCancelNewFolder();
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onCommitNewFolder();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      newFolderCancelledRef.current = true;
                      onCancelNewFolder();
                    }
                  }}
                  className="h-7 min-w-0 flex-1 rounded-[7px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2 text-xs font-extrabold text-[var(--ink)] focus:outline-none"
                />
              </div>
            )}
            {containerEntries.map((entry, idx) => {
              const isSelected = selectedKeys.has(entry.key);
              const isCut = cutKeys.has(entry.key);
              const isEditing = editingKey === entry.key;
              const dropTarget: DriveDropTarget =
                entry.kind === "acara"
                  ? { type: "acara", acaraId: entry.row.id, folderId: null }
                  : {
                      type: "folder",
                      acaraId: entry.row.acara_id ?? null,
                      folderId: entry.row.id,
                    };
              const countText =
                entry.kind === "acara"
                  ? `${(foldersByAcara.get(entry.row.id) || []).length}f · ${(docsByAcara.get(entry.row.id) || []).length}`
                  : `${folderStatsMap.get(entry.row.id)?.totalDocs || 0}`;

              return (
                <div
                  key={entry.key}
                  data-drive-key={entry.key}
                  {...dragStartProps(entry)}
                  onDragOver={
                    canManage
                      ? (e) => {
                          if (!isInternalDrag(e) && !isFileDrag(e)) return;
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = isFileDrag(e) ? "copy" : "move";
                          if (dropHoverKey !== entry.key) setDropHoverKey(entry.key);
                        }
                      : undefined
                  }
                  onDragLeave={
                    canManage
                      ? (e) => {
                          e.stopPropagation();
                          if (dropHoverKey === entry.key) setDropHoverKey(null);
                        }
                      : undefined
                  }
                  onDrop={
                    canManage
                      ? (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDropHoverKey(null);
                          if (isFileDrag(e)) {
                            const files = Array.from(e.dataTransfer.files || []);
                            if (files.length > 0) onDropExternalFiles(dropTarget, files);
                            return;
                          }
                          const raw = e.dataTransfer.getData(DRIVE_DRAG_MIME);
                          if (raw) onDropInternal(dropTarget, raw);
                        }
                      : undefined
                  }
                  onClick={(e) => handleClick(e, entry)}
                  onDoubleClick={() => {
                    if (!isEditing) onOpenEntry(entry);
                  }}
                  {...bindContextMenu(() => buildCtxSpec(entry))}
                  style={{ ["--drive-i" as string]: Math.min(idx, 12) }}
                  className={cn(
                    "drive-stagger-item group flex h-[48px] items-center gap-1 rounded-[12px] border-2 pl-1 pr-1.5 text-xs transition-colors select-none cursor-pointer",
                    isSelected
                      ? "border-[var(--bd)] bg-[var(--tone-amber-bg)] shadow-[2.5px_2.5px_0_var(--sh)]"
                      : "border-[var(--bd)]/70 bg-[var(--surface)] shadow-[2px_2px_0_var(--sh)]/30 hover:border-[var(--bd)] hover:bg-[var(--paper-2)]/70",
                    isCut && "opacity-50",
                    dropHoverKey === entry.key &&
                      "border-[var(--bd)] ring-2 ring-[var(--yellow)] bg-[var(--tone-amber-bg)]",
                  )}
                >
                  <button
                    type="button"
                    aria-label={isSelected ? "Batal pilih item" : "Pilih item"}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.shiftKey) {
                        onItemClick(entry.key, { ctrlKey: true, shiftKey: true });
                      } else {
                        onToggleSelect(entry.key);
                      }
                    }}
                    onDoubleClick={(e) => e.stopPropagation()}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] hover:bg-black/5 cursor-pointer"
                  >
                    <span
                      className={cn(
                        "grid h-[18px] w-[18px] place-items-center rounded-[5px] border-2 transition-colors",
                        isSelected
                          ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "border-[var(--bd)]/55 bg-[var(--surface)] group-hover:border-[var(--bd)]",
                      )}
                    >
                      {isSelected && <Check className="h-3 w-3" strokeWidth={3.2} />}
                    </span>
                  </button>
                  {entry.kind === "acara" ? (
                    <CalendarDays
                      className="h-4 w-4 shrink-0 text-[var(--tone-blue-fg)]"
                      strokeWidth={2.4}
                    />
                  ) : (
                    <Folder
                      className="h-4 w-4 shrink-0 text-[var(--tone-amber-fg)] fill-[var(--tone-amber-fg)]/20"
                      strokeWidth={2.4}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={editingValue}
                        maxLength={120}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onEditingValueChange(e.target.value)}
                        onBlur={onCommitRename}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            e.preventDefault();
                            onCommitRename();
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            onCancelRename();
                          }
                        }}
                        className="h-6 w-full rounded border border-[var(--bd)] bg-[var(--surface)] px-1.5 text-xs font-extrabold text-[var(--ink)] focus:outline-none"
                      />
                    ) : (
                      <span className="block truncate font-extrabold text-[var(--ink)]">
                        {entry.nama}
                      </span>
                    )}
                  </div>
                  <span className="hidden shrink-0 text-[10px] font-bold text-[var(--gray)] sm:inline tabular">
                    {countText}
                  </span>
                  <button
                    type="button"
                    aria-label="Aksi lainnya"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = (
                        e.currentTarget as HTMLButtonElement
                      ).getBoundingClientRect();
                      openContextMenu(buildCtxSpec(entry), rect.right, rect.bottom + 4);
                    }}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[var(--gray)] hover:bg-black/10 hover:text-[var(--ink)] cursor-pointer"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Kartu Thumbnail File Compact ala Google Drive */}
      {docEntries.length > 0 && (
        <div className="space-y-2">
          {containerEntries.length > 0 && (
            <div className="text-[10.5px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
              File
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(185px,1fr))]">
            {docEntries.map((entry, idx) => {
              const d = entry.row;
              const kind = rowKind(d);
              const meta = kindMeta(kind);
              const Icon = meta.icon;
              const url = getFoto(d.file_path);
              const isSelected = selectedKeys.has(entry.key);
              const isCut = cutKeys.has(entry.key);
              const isEditing = editingKey === entry.key;

              return (
                <div
                  key={entry.key}
                  data-drive-key={entry.key}
                  {...dragStartProps(entry)}
                  onClick={(e) => handleClick(e, entry)}
                  onDoubleClick={() => {
                    if (!isEditing) onOpenEntry(entry);
                  }}
                  {...bindContextMenu(() => buildCtxSpec(entry))}
                  style={{ ["--drive-i" as string]: Math.min(idx + containerEntries.length, 12) }}
                  className={cn(
                    "drive-stagger-item group relative overflow-hidden rounded-[13px] border-2 transition-colors select-none cursor-pointer",
                    isSelected
                      ? "border-[var(--bd)] bg-[var(--tone-amber-bg)] shadow-[3px_3px_0_var(--sh)]"
                      : "border-[var(--bd)]/75 bg-[var(--surface)] shadow-[2px_2px_0_var(--sh)]/30 hover:border-[var(--bd)]",
                    isCut && "opacity-50",
                  )}
                >
                  {/* Thumbnail Area */}
                  <div
                    className={cn(
                      "relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden border-b border-[var(--line)]",
                      meta.tileClass,
                    )}
                  >
                    {kind === "gambar" && url ? (
                      <img
                        src={url}
                        alt={d.nama}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <Icon className="h-9 w-9 opacity-90" strokeWidth={2.1} />
                        <span className="rounded border border-current/25 px-1.5 py-0.2 text-[9.5px] font-black uppercase">
                          {meta.shortLabel}
                        </span>
                      </div>
                    )}

                    {/* Checkbox pojok kiri atas dengan area klik besar */}
                    <button
                      type="button"
                      aria-label={isSelected ? "Batal pilih file" : "Pilih file"}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (e.shiftKey) {
                          onItemClick(entry.key, { ctrlKey: true, shiftKey: true });
                        } else {
                          onToggleSelect(entry.key);
                        }
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-0 grid h-10 w-10 place-items-start p-2 cursor-pointer"
                    >
                      <span
                        className={cn(
                          "grid h-5 w-5 place-items-center rounded-[6px] border-2 transition-colors",
                          isSelected
                            ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                            : "border-[var(--bd)]/80 bg-[var(--surface)]/95",
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3" strokeWidth={3.2} />}
                      </span>
                    </button>
                  </div>

                  {/* Footer 1 baris */}
                  <div className="flex items-center gap-1.5 px-2 py-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--gray)]" strokeWidth={2.4} />
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          ref={renameInputRef}
                          type="text"
                          value={editingValue}
                          maxLength={160}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => onEditingValueChange(e.target.value)}
                          onBlur={onCommitRename}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") {
                              e.preventDefault();
                              onCommitRename();
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              onCancelRename();
                            }
                          }}
                          className="h-6 w-full rounded border border-[var(--bd)] bg-[var(--surface)] px-1 text-[11.5px] font-extrabold text-[var(--ink)] focus:outline-none"
                        />
                      ) : (
                        <>
                          <div className="truncate text-[11.5px] font-extrabold text-[var(--ink)]">
                            {d.nama}
                          </div>
                          <div className="truncate text-[10px] font-semibold text-[var(--gray)] tabular">
                            {formatBytes(d.ukuran_bytes)}
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Aksi file"
                      onClick={(e) => {
                        e.stopPropagation();
                        const rect = (
                          e.currentTarget as HTMLButtonElement
                        ).getBoundingClientRect();
                        openContextMenu(buildCtxSpec(entry), rect.right, rect.bottom + 4);
                      }}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
