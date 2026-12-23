import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Copy,
  Download,
  Eye,
  Folder,
  FolderInput,
  FolderOpen,
  Link2,
  Loader2,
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
import { cn } from "@/lib/utils";
import {
  bindContextMenu,
  openContextMenu,
} from "@/components/osis/OsisContextMenu";
import {
  formatBytes,
  getFolderPathLabel,
  kategoriLabel,
  kindMeta,
  rowKind,
  type FolderStats,
} from "../dokumen-helpers";
import {
  DRIVE_DRAG_MIME,
  formatRelativeDate,
  type DriveDropTarget,
  type DriveEntry,
  type DriveSortDir,
  type DriveSortField,
} from "./drive-types";

export interface DriveListViewProps {
  entries: DriveEntry[];
  allFolders: DokumenFolderRow[];
  acaraMap: Map<number, DokumenAcaraRow>;
  folderStatsMap: Map<number, FolderStats>;
  docsByAcara: Map<number, DokumenRow[]>;
  foldersByAcara: Map<number, DokumenFolderRow[]>;
  showLocationCol: boolean;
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
  sortField: DriveSortField;
  sortDir: DriveSortDir;
  onSortChange: (field: DriveSortField) => void;
  downloadingId: number | null;
  canManage: boolean;
  canManageEntry: (entry: DriveEntry) => boolean;
  onItemClick: (
    key: string,
    opts: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  ) => void;
  onOpenEntry: (entry: DriveEntry) => void;
  onToggleSelect: (key: string) => void;
  onToggleSelectAll: () => void;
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

export function DriveListView(props: DriveListViewProps) {
  const {
    entries,
    allFolders,
    acaraMap,
    folderStatsMap,
    docsByAcara,
    foldersByAcara,
    showLocationCol,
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
    sortField,
    sortDir,
    onSortChange,
    downloadingId,
    canManage,
    canManageEntry,
    onItemClick,
    onOpenEntry,
    onToggleSelect,
    onToggleSelectAll,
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

  const allSelected =
    entries.length > 0 && entries.every((e) => selectedKeys.has(e.key));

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

  function SortHeader({
    field,
    label,
    className,
  }: {
    field: DriveSortField;
    label: string;
    className?: string;
  }) {
    const active = sortField === field;
    return (
      <button
        type="button"
        onClick={() => onSortChange(field)}
        className={cn(
          "inline-flex items-center gap-1 text-[10.5px] font-black uppercase tracking-[0.06em] transition-colors cursor-pointer",
          active
            ? "text-[var(--ink)]"
            : "text-[var(--gray)] hover:text-[var(--ink)]",
          className,
        )}
      >
        <span>{label}</span>
        {active &&
          (sortDir === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          ))}
      </button>
    );
  }

  return (
    <div className="overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)]">
      {/* Header Kolom */}
      <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-1.5 border-b-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] px-1.5 py-2 sm:px-2 md:grid-cols-[40px_minmax(0,2.4fr)_minmax(0,1.2fr)_110px_80px_72px]">
        <button
          type="button"
          onClick={onToggleSelectAll}
          aria-label="Pilih semua"
          className="grid h-8 w-8 place-items-center justify-self-center rounded-[8px] hover:bg-black/5 cursor-pointer"
        >
          <span
            className={cn(
              "grid h-[18px] w-[18px] place-items-center rounded-[5px] border-2 transition-colors",
              allSelected
                ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                : "border-[var(--bd)]/65 bg-[var(--surface)]",
            )}
          >
            {allSelected && <Check className="h-3 w-3" strokeWidth={3.2} />}
          </span>
        </button>

        <SortHeader field="nama" label="Nama" />
        <div className="hidden md:block">
          <SortHeader
            field="tipe"
            label={showLocationCol ? "Lokasi" : "Jenis / Info"}
          />
        </div>
        <div className="hidden md:block">
          <SortHeader field="diubah" label="Diubah" />
        </div>
        <div className="hidden md:flex md:justify-end">
          <SortHeader field="ukuran" label="Ukuran" />
        </div>
        <div className="w-[64px] pr-1.5 text-right text-[10px] font-black uppercase tracking-[0.06em] text-[var(--ink)]">
          Aksi
        </div>
      </div>

      {/* Baris Item (Hairline Divider ala Google Drive + fade stagger per item) */}
      <div key={staggerKey} className="divide-y divide-[var(--line)]">
        {/* Baris Inline Buat Folder Baru */}
        {creatingFolder && (
          <div className="grid min-h-[48px] grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-1.5 bg-[var(--tone-amber-bg)]/70 px-1.5 py-1.5 sm:px-2 md:grid-cols-[40px_minmax(0,2.4fr)_minmax(0,1.2fr)_110px_80px_72px]">
            <span className="h-8 w-8" />
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
                <Folder
                  className="h-4 w-4 fill-[var(--on-yellow)]/20"
                  strokeWidth={2.4}
                />
              </span>
              <input
                ref={newFolderInputRef}
                type="text"
                value={newFolderName}
                maxLength={120}
                placeholder="Nama folder baru..."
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
                className="h-8 w-full max-w-[340px] rounded-[8px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] focus:outline-none"
              />
            </div>
            <div className="hidden text-[11px] font-bold text-[var(--gray)] md:col-span-3 md:block">
              Enter simpan · Esc batal
            </div>
            <div className="flex w-[64px] items-center justify-end pr-1">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  newFolderCancelledRef.current = true;
                  onCancelNewFolder();
                }}
                className="rounded-[6px] border border-[var(--bd)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-black text-[var(--ink)] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {entries.map((entry, idx) => {
          const isSelected = selectedKeys.has(entry.key);
          const isCut = cutKeys.has(entry.key);
          const isEditing = editingKey === entry.key;
          const isDropContainer = entry.kind === "acara" || entry.kind === "folder";
          const canDrag = canManage && entry.kind !== "acara" && !isEditing;

          let iconEl: React.ReactNode;
          let secondaryText = "";
          let dateText = "-";
          let sizeText = "—";
          let mobileMeta = "";
          let dropTarget: DriveDropTarget | null = null;

          if (entry.kind === "acara") {
            const a = entry.row;
            const aDocs = docsByAcara.get(a.id) || [];
            const aFolders = foldersByAcara.get(a.id) || [];
            const bytes = aDocs.reduce(
              (s, d) => s + Number(d.ukuran_bytes || 0),
              0,
            );
            iconEl = (
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[var(--bd)]/50 bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]">
                <CalendarDays className="h-4 w-4" strokeWidth={2.3} />
              </span>
            );
            secondaryText = `${a.tahun}${a.divisi ? ` · ${a.divisi}` : ""} · ${aFolders.length} folder, ${aDocs.length} file`;
            dateText = formatRelativeDate(a.updated_at || a.created_at);
            sizeText = bytes > 0 ? formatBytes(bytes) : "—";
            mobileMeta = `${aFolders.length}f · ${aDocs.length} file${bytes > 0 ? ` · ${formatBytes(bytes)}` : ""}`;
            dropTarget = { type: "acara", acaraId: a.id, folderId: null };
          } else if (entry.kind === "folder") {
            const f = entry.row;
            const st = folderStatsMap.get(f.id) || {
              childFolders: 0,
              totalFolders: 0,
              totalDocs: 0,
              totalBytes: 0,
            };
            iconEl = (
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[var(--bd)]/50 bg-[var(--yellow)] text-[var(--on-yellow)]">
                <Folder
                  className="h-4 w-4 fill-[var(--on-yellow)]/15"
                  strokeWidth={2.3}
                />
              </span>
            );
            const pathLabel = showLocationCol
              ? getFolderPathLabel(allFolders, f.parent_id)
              : "";
            const acaraName =
              showLocationCol && f.acara_id
                ? acaraMap.get(f.acara_id)?.nama || ""
                : "";
            secondaryText = showLocationCol
              ? [acaraName || (f.acara_id ? "" : "Drive"), pathLabel]
                  .filter(Boolean)
                  .join(" / ")
              : `${st.totalFolders > 0 ? `${st.totalFolders} folder · ` : ""}${st.totalDocs} file`;
            dateText = formatRelativeDate(f.updated_at || f.created_at);
            sizeText = st.totalBytes > 0 ? formatBytes(st.totalBytes) : "—";
            mobileMeta = `${st.totalDocs} file${st.totalBytes > 0 ? ` · ${formatBytes(st.totalBytes)}` : ""}`;
            dropTarget = {
              type: "folder",
              acaraId: f.acara_id ?? null,
              folderId: f.id,
            };
          } else {
            const d = entry.row;
            const meta = kindMeta(rowKind(d));
            const Icon = meta.icon;
            iconEl = (
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[var(--bd)]/40",
                  meta.tileClass,
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={2.3} />
              </span>
            );
            if (showLocationCol) {
              const pathLabel = getFolderPathLabel(allFolders, d.folder_id);
              const acaraName = d.acara_id
                ? acaraMap.get(d.acara_id)?.nama || ""
                : "Drive";
              secondaryText = [acaraName, pathLabel].filter(Boolean).join(" / ");
            } else {
              secondaryText = `${meta.shortLabel} · ${kategoriLabel(d.kategori)}`;
            }
            dateText = formatRelativeDate(d.created_at);
            sizeText = formatBytes(d.ukuran_bytes);
            mobileMeta = `${meta.shortLabel} · ${sizeText}${d.created_at ? ` · ${dateText}` : ""}`;
          }

          return (
            <div
              key={entry.key}
              data-drive-key={entry.key}
              draggable={canDrag}
              onDragStart={
                canDrag
                  ? (e) => {
                      const dragKeys =
                        selectedKeys.has(entry.key) && selectedKeys.size > 1
                          ? Array.from(selectedKeys)
                          : [entry.key];
                      e.dataTransfer.setData(
                        DRIVE_DRAG_MIME,
                        JSON.stringify(dragKeys),
                      );
                      e.dataTransfer.effectAllowed = "move";
                      // Ghost pill ringkas
                      const badge = document.createElement("div");
                      badge.textContent =
                        dragKeys.length > 1
                          ? `Memindahkan ${dragKeys.length} item`
                          : entry.nama;
                      badge.style.cssText =
                        "position:fixed;top:-9999px;padding:6px 12px;border:2px solid #18181b;border-radius:9px;background:#ffd400;color:#18181b;font:800 12px sans-serif;box-shadow:3px 3px 0 #18181b;";
                      document.body.appendChild(badge);
                      e.dataTransfer.setDragImage(badge, 12, 16);
                      window.setTimeout(() => badge.remove(), 0);
                    }
                  : undefined
              }
              onDragOver={
                canManage && isDropContainer && dropTarget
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
                canManage && isDropContainer
                  ? (e) => {
                      e.stopPropagation();
                      if (dropHoverKey === entry.key) setDropHoverKey(null);
                    }
                  : undefined
              }
              onDrop={
                canManage && isDropContainer && dropTarget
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
              onClick={(e) => {
                if (isEditing) return;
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
              }}
              onDoubleClick={() => {
                if (!isEditing) onOpenEntry(entry);
              }}
              {...bindContextMenu(() => buildCtxSpec(entry))}
              style={{ ["--drive-i" as string]: Math.min(idx, 12) }}
              className={cn(
                "drive-stagger-item group grid min-h-[52px] grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-1.5 px-1.5 py-1.5 text-xs transition-colors select-none cursor-pointer sm:px-2 md:min-h-[46px] md:grid-cols-[40px_minmax(0,2.4fr)_minmax(0,1.2fr)_110px_80px_72px]",
                isSelected
                  ? "bg-[var(--tone-amber-bg)]"
                  : "hover:bg-[var(--paper-2)]/80",
                isCut && "opacity-50",
                dropHoverKey === entry.key &&
                  "ring-2 ring-inset ring-[var(--yellow)] bg-[var(--tone-amber-bg)]",
              )}
            >
              {/* Checkbox dengan area klik lebar (32x32+ cell) */}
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
                className="grid h-9 w-9 place-items-center justify-self-center rounded-[9px] hover:bg-black/5 cursor-pointer"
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

              {/* Nama + Ikon */}
              <div className="flex min-w-0 items-center gap-2.5">
                {iconEl}
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <input
                      ref={renameInputRef}
                      type="text"
                      value={editingValue}
                      maxLength={entry.kind === "folder" ? 120 : 160}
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
                      className="h-7 w-full rounded-[6px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2 text-xs font-extrabold text-[var(--ink)] focus:outline-none"
                    />
                  ) : (
                    <>
                      <div className="truncate font-extrabold text-[13px] text-[var(--ink)]">
                        {entry.nama || "Tanpa Nama"}
                      </div>
                      <div className="truncate text-[10.5px] font-semibold text-[var(--gray)] md:hidden">
                        {showLocationCol && secondaryText
                          ? secondaryText
                          : mobileMeta}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Lokasi / Tipe (Desktop) */}
              <div className="hidden min-w-0 truncate text-[11.5px] font-semibold text-[var(--gray)] md:block">
                {secondaryText}
              </div>

              {/* Diubah (Desktop) */}
              <div className="hidden truncate text-[11.5px] font-semibold text-[var(--gray)] md:block">
                {dateText}
              </div>

              {/* Ukuran (Desktop) */}
              <div className="hidden text-right text-[11.5px] font-bold text-[var(--gray)] tabular md:block">
                {sizeText}
              </div>

              {/* Quick Actions */}
              <div
                className="flex w-[64px] items-center justify-end gap-0.5"
                onClick={(e) => e.stopPropagation()}
              >
                {entry.kind === "doc" && (
                  <button
                    type="button"
                    disabled={downloadingId === entry.row.id}
                    onClick={() => void onDownloadDoc(entry.row)}
                    title="Unduh file"
                    aria-label="Unduh file"
                    className="grid h-7 w-7 place-items-center rounded-[7px] text-[var(--gray)] opacity-80 transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)] md:opacity-0 md:group-hover:opacity-100 cursor-pointer disabled:opacity-40"
                  >
                    {downloadingId === entry.row.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" strokeWidth={2.4} />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  title="Aksi lainnya"
                  aria-label="Aksi lainnya"
                  onClick={(e) => {
                    const rect = (
                      e.currentTarget as HTMLButtonElement
                    ).getBoundingClientRect();
                    openContextMenu(buildCtxSpec(entry), rect.right, rect.bottom + 4);
                  }}
                  className="grid h-7 w-7 place-items-center rounded-[7px] text-[var(--gray)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
