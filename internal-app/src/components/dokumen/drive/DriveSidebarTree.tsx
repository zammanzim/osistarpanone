import * as React from "react";
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Home,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { DokumenAcaraRow, DokumenFolderRow } from "@/api/dokumen";
import { cn } from "@/lib/utils";
import { useOsisTabGlider } from "@/components/osis/OsisKit";
import { formatBytes } from "../dokumen-helpers";
import {
  DRIVE_DRAG_MIME,
  type DriveDropTarget,
  type DriveScope,
} from "./drive-types";

export interface DriveSidebarTreeProps {
  scope: DriveScope;
  activeAcaraId: number | null;
  activeFolderId: number | null;
  acaraList: DokumenAcaraRow[];
  allFolders: DokumenFolderRow[];
  totalDocs: number;
  totalBytes: number;
  trashCount: number;
  canManage: boolean;
  onSelectHome: () => void;
  onSelectAcara: (acaraId: number) => void;
  onSelectUmum: (folderId?: number | null) => void;
  onSelectFolder: (acaraId: number | null, folderId: number) => void;
  onSelectTrash: () => void;
  onNewFolder: () => void;
  onNewAcara: () => void;
  onUploadFiles: () => void;
  onDropInternal: (target: DriveDropTarget, rawPayload: string) => void;
  onDropExternalFiles: (target: DriveDropTarget, files: File[]) => void;
}

function isFileDragEvent(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types || []).includes("Files");
}

function isInternalDragEvent(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types || []).includes(DRIVE_DRAG_MIME);
}

export function DriveSidebarTree(props: DriveSidebarTreeProps) {
  const {
    scope,
    activeAcaraId,
    activeFolderId,
    acaraList,
    allFolders,
    totalDocs,
    totalBytes,
    trashCount,
    canManage,
    onSelectHome,
    onSelectAcara,
    onSelectUmum,
    onSelectFolder,
    onSelectTrash,
    onNewFolder,
    onNewAcara,
    onUploadFiles,
    onDropInternal,
    onDropExternalFiles,
  } = props;

  const [newMenuOpen, setNewMenuOpen] = React.useState(false);
  const [expandedAcara, setExpandedAcara] = React.useState<Set<number>>(
    () => new Set(),
  );
  const [expandedFolders, setExpandedFolders] = React.useState<Set<number>>(
    () => new Set(),
  );
  const [dropHoverKey, setDropHoverKey] = React.useState<string | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Otomatis expand acara aktif di pohon folder
  React.useEffect(() => {
    if (activeAcaraId) {
      setExpandedAcara((prev) => {
        if (prev.has(activeAcaraId)) return prev;
        const next = new Set(prev);
        next.add(activeAcaraId);
        return next;
      });
    }
  }, [activeAcaraId]);

  React.useEffect(() => {
    if (!activeFolderId) return;
    const byId = new Map<number, DokumenFolderRow>();
    for (const f of allFolders) byId.set(f.id, f);
    const toExpand: number[] = [];
    let cur = byId.get(activeFolderId)?.parent_id ?? null;
    const seen = new Set<number>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      toExpand.push(cur);
      cur = byId.get(cur)?.parent_id ?? null;
    }
    if (toExpand.length > 0) {
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const id of toExpand) {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [activeFolderId, allFolders]);

  React.useEffect(() => {
    if (!newMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNewMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [newMenuOpen]);

  const childrenByKey = React.useMemo(() => {
    const map = new Map<string, DokumenFolderRow[]>();
    for (const f of allFolders) {
      const k = f.parent_id
        ? `p:${f.parent_id}`
        : f.acara_id
          ? `a:${f.acara_id}`
          : "u:root";
      const arr = map.get(k);
      if (arr) arr.push(f);
      else map.set(k, [f]);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
    }
    return map;
  }, [allFolders]);

  function bindDrop(hoverKey: string, target: DriveDropTarget) {
    if (!canManage) return {};
    return {
      onDragOver: (e: React.DragEvent) => {
        if (!isInternalDragEvent(e) && !isFileDragEvent(e)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = isFileDragEvent(e) ? "copy" : "move";
        if (dropHoverKey !== hoverKey) setDropHoverKey(hoverKey);
      },
      onDragLeave: (e: React.DragEvent) => {
        e.stopPropagation();
        if (dropHoverKey === hoverKey) setDropHoverKey(null);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDropHoverKey(null);
        if (isFileDragEvent(e)) {
          const files = Array.from(e.dataTransfer.files || []);
          if (files.length > 0) onDropExternalFiles(target, files);
          return;
        }
        const raw = e.dataTransfer.getData(DRIVE_DRAG_MIME);
        if (raw) onDropInternal(target, raw);
      },
    };
  }

  function renderFolderNodes(
    parentKey: string,
    acaraId: number | null,
    depth: number,
    closeMobile?: () => void,
  ) {
    const kids = childrenByKey.get(parentKey) || [];
    if (kids.length === 0) return null;
    return (
      <div className="space-y-0.5">
        {kids.map((folder) => {
          const hasKids = (childrenByKey.get(`p:${folder.id}`) || []).length > 0;
          const isExp = expandedFolders.has(folder.id);
          const active =
            scope !== "sampah" &&
            activeFolderId === folder.id &&
            (acaraId ? activeAcaraId === acaraId : activeAcaraId === null);
          const hKey = `folder:${folder.id}`;
          return (
            <div key={folder.id}>
              <div
                {...bindDrop(hKey, {
                  type: "folder",
                  acaraId: folder.acara_id ?? acaraId,
                  folderId: folder.id,
                })}
                className={cn(
                  "flex items-center gap-0.5 rounded-[9px] pr-1.5 text-xs transition-colors",
                  active
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)] font-black"
                    : "text-[var(--ink)] font-bold hover:bg-[var(--paper-2)]",
                  dropHoverKey === hKey &&
                    "ring-2 ring-[var(--yellow)] bg-[var(--tone-amber-bg)]",
                )}
                style={{ paddingLeft: `${Math.min(depth * 12, 48) + 6}px` }}
              >
                {hasKids ? (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFolders((prev) => {
                        const next = new Set(prev);
                        if (next.has(folder.id)) next.delete(folder.id);
                        else next.add(folder.id);
                        return next;
                      })
                    }
                    aria-label={isExp ? "Tutup subfolder" : "Buka subfolder"}
                    className="grid h-6 w-5 shrink-0 place-items-center rounded hover:bg-black/10 cursor-pointer"
                  >
                    {isExp ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                  </button>
                ) : (
                  <span className="w-5 shrink-0" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectFolder(folder.acara_id ?? acaraId, folder.id);
                    closeMobile?.();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left cursor-pointer"
                >
                  {active ? (
                    <FolderOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                  ) : (
                    <Folder
                      className="h-3.5 w-3.5 shrink-0 text-[var(--tone-amber-fg)]"
                      strokeWidth={2.3}
                    />
                  )}
                  <span className="truncate">{folder.nama}</span>
                </button>
              </div>
              {hasKids && isExp &&
                renderFolderNodes(`p:${folder.id}`, acaraId, depth + 1, closeMobile)}
            </div>
          );
        })}
      </div>
    );
  }

  function renderBody(closeMobile?: () => void) {
    const umumRootFolders = childrenByKey.get("u:root") || [];

    return (
      <div className="flex h-full flex-col gap-3">
        {/* Tombol + Baru ala Google Drive */}
        {canManage && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setNewMenuOpen((o) => !o)}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-4 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.8} />
              <span>Baru</span>
            </button>
            {newMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] p-1 shadow-[4px_4px_0_var(--sh)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setNewMenuOpen(false);
                    closeMobile?.();
                    onNewFolder();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <FolderPlus className="h-4 w-4 text-[var(--tone-amber-fg)]" />
                    Folder Baru
                  </span>
                  <span className="text-[10px] font-bold text-[var(--gray)]">
                    Shift+F
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setNewMenuOpen(false);
                    closeMobile?.();
                    onUploadFiles();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Upload className="h-4 w-4 text-[var(--red)]" />
                    Unggah File
                  </span>
                  <span className="text-[10px] font-bold text-[var(--gray)]">
                    Shift+U
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--line)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setNewMenuOpen(false);
                    closeMobile?.();
                    onNewAcara();
                  }}
                  className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <CalendarPlus className="h-4 w-4 text-[var(--tone-blue-fg)]" />
                  <span>Acara Baru</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Navigasi Root */}
        <nav className="flex-1 space-y-3 overflow-y-auto pr-0.5" aria-label="Pohon folder OSIS Drive">
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectHome();
                closeMobile?.();
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-xs transition-colors cursor-pointer",
                scope === "semua" && activeAcaraId === null && activeFolderId === null
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] font-black"
                  : "text-[var(--ink)] font-bold hover:bg-[var(--paper-2)]",
              )}
            >
              <Home className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
              <span className="truncate">Semua</span>
            </button>

            <div
              {...bindDrop("umum:root", {
                type: "umum-root",
                acaraId: null,
                folderId: null,
              })}
              className={cn(
                "flex items-center rounded-[9px] pr-1.5 text-xs transition-colors",
                scope === "umum" && activeFolderId === null
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] font-black"
                  : "text-[var(--ink)] font-bold hover:bg-[var(--paper-2)]",
                dropHoverKey === "umum:root" &&
                  "ring-2 ring-[var(--yellow)] bg-[var(--tone-amber-bg)]",
              )}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectUmum(null);
                  closeMobile?.();
                }}
                className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                <span className="truncate">Drive</span>
              </button>
            </div>
            {umumRootFolders.length > 0 &&
              renderFolderNodes("u:root", null, 1, closeMobile)}

            <button
              type="button"
              onClick={() => {
                onSelectTrash();
                closeMobile?.();
              }}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5 text-xs transition-colors cursor-pointer",
                scope === "sampah"
                  ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] font-black"
                  : "text-[var(--ink)] font-bold hover:bg-[var(--paper-2)]",
              )}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Trash2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                <span className="truncate">Sampah</span>
              </span>
              {trashCount > 0 && (
                <span className="tabular rounded-full border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.2 text-[10px] font-black text-[var(--ink)]">
                  {trashCount}
                </span>
              )}
            </button>
          </div>

          {/* Pohon Acara */}
          <div className="space-y-1 border-t border-dashed border-[var(--line)] pt-2.5">
            <div className="px-2.5 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
              Acara ({acaraList.length})
            </div>
            {acaraList.length === 0 ? (
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--gray)]">
                Belum ada acara.
              </div>
            ) : (
              <div className="space-y-0.5">
                {acaraList.map((acara) => {
                  const hasKids = (childrenByKey.get(`a:${acara.id}`) || []).length > 0;
                  const isExp = expandedAcara.has(acara.id);
                  const active =
                    scope !== "sampah" &&
                    activeAcaraId === acara.id &&
                    activeFolderId === null;
                  const hKey = `acara:${acara.id}`;
                  return (
                    <div key={acara.id}>
                      <div
                        {...bindDrop(hKey, {
                          type: "acara",
                          acaraId: acara.id,
                          folderId: null,
                        })}
                        className={cn(
                          "flex items-center gap-0.5 rounded-[9px] pl-1 pr-1.5 text-xs transition-colors",
                          active
                            ? "bg-[var(--yellow)] text-[var(--on-yellow)] font-black"
                            : "text-[var(--ink)] font-bold hover:bg-[var(--paper-2)]",
                          dropHoverKey === hKey &&
                            "ring-2 ring-[var(--yellow)] bg-[var(--tone-amber-bg)]",
                        )}
                      >
                        {hasKids ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAcara((prev) => {
                                const next = new Set(prev);
                                if (next.has(acara.id)) next.delete(acara.id);
                                else next.add(acara.id);
                                return next;
                              })
                            }
                            aria-label={isExp ? "Tutup folder acara" : "Buka folder acara"}
                            className="grid h-6 w-5 shrink-0 place-items-center rounded hover:bg-black/10 cursor-pointer"
                          >
                            {isExp ? (
                              <ChevronDown className="h-3 w-3" />
                            ) : (
                              <ChevronRight className="h-3 w-3" />
                            )}
                          </button>
                        ) : (
                          <span className="w-5 shrink-0" />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAcara(acara.id);
                            closeMobile?.();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left cursor-pointer"
                        >
                          <CalendarDays
                            className={cn(
                              "h-3.5 w-3.5 shrink-0",
                              active ? "" : "text-[var(--tone-blue-fg)]",
                            )}
                            strokeWidth={2.3}
                          />
                          <span className="truncate">{acara.nama}</span>
                        </button>
                      </div>
                      {hasKids && isExp &&
                        renderFolderNodes(`a:${acara.id}`, acara.id, 1, closeMobile)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Ringkasan Penyimpanan Compact */}
        <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 text-[11px]">
          <div className="flex items-center gap-1.5 font-black text-[var(--ink)]">
            <HardDrive className="h-3.5 w-3.5 text-[var(--red)]" />
            <span>{formatBytes(totalBytes)}</span>
          </div>
          <div className="mt-0.5 font-semibold text-[var(--gray)]">
            {totalDocs} file aktif di Cloudflare R2
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside className="hidden w-[238px] shrink-0 lg:block">
      <div className="sticky top-[74px] flex max-h-[calc(100vh-92px)] flex-col rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[4px_4px_0_var(--sh)]">
        {renderBody()}
      </div>
    </aside>
  );
}

export interface DriveMobileTabsProps {
  scope: DriveScope;
  trashCount: number;
  onSelectHome: () => void;
  onSelectUmum: () => void;
  onSelectTrash: () => void;
}

/**
 * Tab navigasi mobile (< lg) dengan glider kuning geser (tanpa card pembungkus).
 */
export function DriveMobileTabs({
  scope,
  trashCount,
  onSelectHome,
  onSelectUmum,
  onSelectTrash,
}: DriveMobileTabsProps) {
  const activeTab = scope === "sampah" ? "sampah" : scope === "umum" ? "umum" : "semua";
  const { containerRef, gliderRef } = useOsisTabGlider(activeTab);

  const tabs: Array<{
    key: "semua" | "umum" | "sampah";
    label: string;
    icon: typeof Home;
    badge?: number;
    onClick: () => void;
  }> = [
    { key: "semua", label: "Semua", icon: Home, onClick: onSelectHome },
    { key: "umum", label: "Drive", icon: FolderOpen, onClick: onSelectUmum },
    {
      key: "sampah",
      label: "Sampah",
      icon: Trash2,
      badge: trashCount > 0 ? trashCount : undefined,
      onClick: onSelectTrash,
    },
  ];

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label="Navigasi OSIS Drive"
      className="relative grid grid-cols-3 gap-1 rounded-[15px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1 shadow-[3px_3px_0_var(--sh)] lg:hidden"
    >
      <span
        ref={gliderRef}
        className="osis-tab-glider is-flex"
        style={{ opacity: 0 }}
        aria-hidden="true"
      />
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = activeTab === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={t.onClick}
            className={cn(
              "relative z-10 flex min-h-[38px] items-center justify-center gap-1 rounded-[10px] px-1.5 text-[11px] font-black leading-tight transition-colors cursor-pointer",
              active
                ? "text-[var(--on-yellow)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
            <span className="truncate">{t.label}</span>
            {t.badge !== undefined && (
              <span
                className={cn(
                  "tabular inline-flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[var(--bd)] px-1 text-[9.5px] font-black",
                  active
                    ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                    : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                )}
              >
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
