import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarPlus,
  FolderInput,
  FolderOpen,
  FolderPlus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  DOKUMEN_ACCEPT,
  createDokumenAcara,
  createDokumenFolder,
  createDokumenWithFile,
  deleteDokumenAcara,
  deleteDokumenFolder,
  deleteDokumenWithFile,
  duplicateDokumen,
  duplicateDokumenFolderRecursive,
  emptyDokumenTrash,
  fetchDokumenAcaraList,
  fetchDokumenFolderList,
  fetchDokumenList,
  fetchDokumenTrash,
  moveDokumen,
  renameDokumenQuick,
  restoreDokumen,
  restoreDokumenFolder,
  trashDokumen,
  trashDokumenFolder,
  updateDokumenAcara,
  updateDokumenFolder,
  updateDokumenWithFile,
  validasiFileDokumen,
  type DokumenAcaraFormPayload,
  type DokumenAcaraRow,
  type DokumenFolderRow,
  type DokumenFormPayload,
  type DokumenRow,
} from "@/api/dokumen";
import { fetchSekbidList } from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { useDokumenFileActions } from "@/hooks/useDokumenFileActions";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisHero } from "@/components/osis/OsisKit";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { DokumenAcaraFormSheet } from "../DokumenAcaraFormSheet";
import {
  DokumenFolderSheet,
  type DokumenFolderSheetMode,
} from "../DokumenFolderSheet";
import { DokumenFormSheet } from "../DokumenFormSheet";
import {
  buildFolderBreadcrumbs,
  buildFolderDropdownOptions,
  computeFolderStatsMap,
  createEmptyAcaraForm,
  createEmptyDokumenForm,
  divisiOptionsFrom,
  isFolderInSubtree,
  kategoriLabel,
  kategoriOptionsFrom,
  rowKind,
  tahunOptionsFrom,
} from "../dokumen-helpers";
import {
  makeItemKey,
  parseItemKey,
  type DriveClipboard,
  type DriveDropTarget,
  type DriveEntry,
  type DriveFilterState,
  type DriveScope,
  type DriveSortDir,
  type DriveSortField,
  type DriveUploadItem,
  type DriveViewMode,
} from "./drive-types";
import {
  buildAcaraSlugMaps,
  buildDriveUrl,
  buildFolderSlugMap,
  resolveDriveRoute,
} from "./drive-slugs";
import { DriveGridView } from "./DriveGridView";
import { DriveInspectorPanel } from "./DriveInspectorPanel";
import { DriveListView } from "./DriveListView";
import { DrivePreviewDialog } from "./DrivePreviewDialog";
import { DriveShortcutsDialog } from "./DriveShortcutsDialog";
import {
  DriveMobileTabs,
  DriveSidebarTree,
} from "./DriveSidebarTree";
import {
  DriveActionBar,
  DriveBreadcrumbBar,
  DriveSearchBar,
  type BreadcrumbSegment,
} from "./DriveToolbar";
import { DriveTrashView } from "./DriveTrashView";
import { DriveUploadQueue } from "./DriveUploadQueue";
import { useDriveSelection } from "./useDriveSelection";
import { useDriveShortcuts } from "./useDriveShortcuts";

export interface DokumenDriveExplorerProps {
  /** Opsional override acaraId (jika dipasang dari rute lama). */
  routeAcaraId?: number | null;
}

const VIEW_MODE_KEY = "osis_drive_view_mode";

export function DokumenDriveExplorer({
  routeAcaraId = null,
}: DokumenDriveExplorerProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, angkatanAktif, isLintasAngkatan, bisa, butuh } = useAuth();
  const { downloadingId, handleDownload, handleCopyLink } =
    useDokumenFileActions();

  const canManage = bisa("dokumen");
  const actorNama = user?.nama || user?.username || "";

  // Deteksi mobile agar OsisFab tidak bocor ke desktop via Portal
  const [isMobileViewport, setIsMobileViewport] = React.useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false,
  );
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // UI state
  const [viewMode, setViewModeState] = React.useState<DriveViewMode>(() => {
    try {
      return localStorage.getItem(VIEW_MODE_KEY) === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });
  const setViewMode = React.useCallback((next: DriveViewMode) => {
    setViewModeState(next);
    try {
      localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [filters, setFilters] = React.useState<DriveFilterState>({
    tahun: "",
    divisi: "",
    tipe: "",
  });
  const [sortField, setSortField] = React.useState<DriveSortField>("nama");
  const [sortDir, setSortDir] = React.useState<DriveSortDir>("asc");
  const [inspectorOpen, setInspectorOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<DokumenRow | null>(null);
  const [clipboard, setClipboard] = React.useState<DriveClipboard | null>(null);
  const [editingKey, setEditingKey] = React.useState<string | null>(null);
  const [editingValue, setEditingValue] = React.useState("");
  const [creatingFolder, setCreatingFolder] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("Folder Baru");
  const [uploadQueue, setUploadQueue] = React.useState<DriveUploadItem[]>([]);
  const [dragOverCanvas, setDragOverCanvas] = React.useState(false);
  const dragCanvasCounterRef = React.useRef(0);

  // Refs
  const canvasRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Sheets & dialogs
  const [acaraSheetOpen, setAcaraSheetOpen] = React.useState(false);
  const [editingAcara, setEditingAcara] =
    React.useState<DokumenAcaraRow | null>(null);
  const [acaraForm, setAcaraForm] = React.useState<DokumenAcaraFormPayload>(
    () => createEmptyAcaraForm(),
  );
  const [docSheetOpen, setDocSheetOpen] = React.useState(false);
  const [editingDoc, setEditingDoc] = React.useState<DokumenRow | null>(null);
  const [docForm, setDocForm] = React.useState<DokumenFormPayload>(() =>
    createEmptyDokumenForm(),
  );
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);

  const [folderSheetState, setFolderSheetState] = React.useState<{
    open: boolean;
    mode: DokumenFolderSheetMode;
    folder: DokumenFolderRow | null;
    defaultAcaraId: number | null;
    defaultParentId: number | null;
  }>({
    open: false,
    mode: "create",
    folder: null,
    defaultAcaraId: null,
    defaultParentId: null,
  });

  // Bulk Move dialog
  const [bulkMoveTargets, setBulkMoveTargets] = React.useState<
    DriveEntry[] | null
  >(null);
  const [bulkMoveAcaraId, setBulkMoveAcaraId] = React.useState<number | null>(
    null,
  );
  const [bulkMoveFolderId, setBulkMoveFolderId] = React.useState<number | null>(
    null,
  );

  // Confirm dialogs
  const [deleteAcaraTarget, setDeleteAcaraTarget] =
    React.useState<DokumenAcaraRow | null>(null);
  const [permDeleteTarget, setPermDeleteTarget] = React.useState<
    | { kind: "doc"; doc: DokumenRow }
    | { kind: "folder"; folder: DokumenFolderRow; statsText: string }
    | { kind: "empty-trash" }
    | null
  >(null);

  // Queries
  const acaraQuery = useQuery({
    queryKey: ["dokumen-acara", angkatanAktif],
    queryFn: () => fetchDokumenAcaraList(angkatanAktif),
  });
  const docQuery = useQuery({
    queryKey: ["dokumen", angkatanAktif],
    queryFn: () => fetchDokumenList(angkatanAktif),
  });
  const folderQuery = useQuery({
    queryKey: ["dokumen-folder", angkatanAktif],
    queryFn: () => fetchDokumenFolderList(angkatanAktif),
  });
  const trashQuery = useQuery({
    queryKey: ["dokumen-trash", angkatanAktif],
    queryFn: () => fetchDokumenTrash(angkatanAktif),
  });
  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
    staleTime: 10 * 60_000,
  });

  const acaraList = React.useMemo(
    () => acaraQuery.data || [],
    [acaraQuery.data],
  );
  const allDocs = React.useMemo(() => docQuery.data || [], [docQuery.data]);
  const allFolders = React.useMemo(
    () => folderQuery.data || [],
    [folderQuery.data],
  );

  const acaraMap = React.useMemo(() => {
    const m = new Map<number, DokumenAcaraRow>();
    for (const a of acaraList) m.set(a.id, a);
    return m;
  }, [acaraList]);

  // Slug maps & resolusi URL bersih /drive/<acara>/<folder>/<subfolder>
  const acaraSlugMaps = React.useMemo(
    () => buildAcaraSlugMaps(acaraList),
    [acaraList],
  );
  const folderSlugMap = React.useMemo(
    () => buildFolderSlugMap(allFolders),
    [allFolders],
  );
  const dataReady = !acaraQuery.isPending && !folderQuery.isPending;

  const resolvedRoute = React.useMemo(() => {
    if (routeAcaraId) {
      return {
        scope: "acara" as DriveScope,
        acaraId: routeAcaraId,
        folderId: null,
        notFound: false,
      };
    }
    return resolveDriveRoute({
      pathname: location.pathname,
      acaraList,
      allFolders,
      acaraSlugMaps,
      folderSlugMap,
      dataReady,
    });
  }, [
    routeAcaraId,
    location.pathname,
    acaraList,
    allFolders,
    acaraSlugMaps,
    folderSlugMap,
    dataReady,
  ]);

  const scope = resolvedRoute.scope;
  const activeAcaraId = resolvedRoute.acaraId;
  const activeFolderId = resolvedRoute.folderId;
  const routeNotFound = resolvedRoute.notFound;

  const activeAcara = activeAcaraId ? acaraMap.get(activeAcaraId) ?? null : null;
  const activeFolder = activeFolderId
    ? allFolders.find((f) => f.id === activeFolderId) ?? null
    : null;

  // Map helper
  const docsByAcara = React.useMemo(() => {
    const m = new Map<number, DokumenRow[]>();
    for (const d of allDocs) {
      if (d.acara_id && acaraMap.has(d.acara_id)) {
        const arr = m.get(d.acara_id);
        if (arr) arr.push(d);
        else m.set(d.acara_id, [d]);
      }
    }
    return m;
  }, [allDocs, acaraMap]);

  const foldersByAcara = React.useMemo(() => {
    const m = new Map<number, DokumenFolderRow[]>();
    for (const f of allFolders) {
      if (f.acara_id && acaraMap.has(f.acara_id)) {
        const arr = m.get(f.acara_id);
        if (arr) arr.push(f);
        else m.set(f.acara_id, [f]);
      }
    }
    return m;
  }, [allFolders, acaraMap]);

  const folderStatsMap = React.useMemo(
    () => computeFolderStatsMap(allFolders, allDocs),
    [allFolders, allDocs],
  );

  const totalBytes = React.useMemo(
    () => allDocs.reduce((sum, d) => sum + Number(d.ukuran_bytes || 0), 0),
    [allDocs],
  );

  // Navigasi URL bersih (tanpa ID, tanpa /view/, tanpa ?)
  const navTo = React.useCallback(
    (nextScope: DriveScope, acaraId?: number | null, folderId?: number | null) => {
      setSearchQuery("");
      setCreatingFolder(false);
      setEditingKey(null);
      const url = buildDriveUrl({
        scope: nextScope,
        acaraId: acaraId ?? null,
        folderId: folderId ?? null,
        acaraSlugMap: acaraSlugMaps.idToSlug,
        folderSlugMap,
        allFolders,
      });
      if (location.pathname !== url) navigate(url);
    },
    [acaraSlugMaps.idToSlug, folderSlugMap, allFolders, location.pathname, navigate],
  );

  const goHome = React.useCallback(() => navTo("semua"), [navTo]);
  const goUmum = React.useCallback(
    (folderId: number | null = null) => navTo("umum", null, folderId),
    [navTo],
  );
  const goAcara = React.useCallback(
    (acaraId: number, folderId: number | null = null) =>
      navTo("acara", acaraId, folderId),
    [navTo],
  );
  const goFolder = React.useCallback(
    (acaraId: number | null, folderId: number) =>
      acaraId ? navTo("acara", acaraId, folderId) : navTo("umum", null, folderId),
    [navTo],
  );
  const goTrash = React.useCallback(() => navTo("sampah"), [navTo]);

  const canGoBack = scope !== "semua" || Boolean(activeFolderId) || Boolean(activeAcaraId);
  const goBack = React.useCallback(() => {
    if (scope === "sampah") {
      goHome();
      return;
    }
    if (activeFolderId) {
      const parentId = activeFolder?.parent_id ?? null;
      if (scope === "acara" && activeAcaraId) goAcara(activeAcaraId, parentId);
      else goUmum(parentId);
      return;
    }
    if (scope === "acara" || scope === "umum") {
      goHome();
    }
  }, [scope, activeFolderId, activeFolder, activeAcaraId, goHome, goAcara, goUmum]);

  // Permission helpers
  const canManageAngkatan = React.useCallback(
    (angId: number | null | undefined) => {
      if (!canManage) return false;
      if (isLintasAngkatan) return true;
      if (!angId || !angkatanAktif) return true;
      return Number(angId) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  const canManageEntry = React.useCallback(
    (entry: DriveEntry) => canManageAngkatan(entry.row.angkatan_id),
    [canManageAngkatan],
  );

  // Filter options
  const sekbidNames = React.useMemo(
    () => (sekbidQuery.data || []).map((s) => s.nama || "").filter(Boolean),
    [sekbidQuery.data],
  );
  const tahunList = React.useMemo(
    () => tahunOptionsFrom([...acaraList, ...allDocs]),
    [acaraList, allDocs],
  );
  const divisiList = React.useMemo(
    () => divisiOptionsFrom(sekbidNames, [...acaraList, ...allDocs]),
    [sekbidNames, acaraList, allDocs],
  );
  const kategoriOptions = React.useMemo(
    () => kategoriOptionsFrom(allDocs, docForm.kategori),
    [allDocs, docForm.kategori],
  );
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

  // Hitung daftar entries yang tampil
  const isSearching = Boolean(
    searchQuery.trim() || filters.tahun || filters.divisi || filters.tipe,
  );

  const visibleEntries = React.useMemo<DriveEntry[]>(() => {
    if (scope === "sampah") return [];
    const q = searchQuery.trim().toLowerCase();

    const docMatches = (d: DokumenRow) => {
      if (filters.tahun && String(d.tahun) !== filters.tahun) return false;
      if (filters.divisi && (d.divisi || "Umum") !== filters.divisi) return false;
      if (filters.tipe && rowKind(d) !== filters.tipe) return false;
      if (q) {
        const hay = [
          d.nama,
          kategoriLabel(d.kategori),
          d.divisi,
          d.deskripsi,
          d.pengunggah,
          d.file_path,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    const folderMatches = (f: DokumenFolderRow) => {
      if (filters.tipe || filters.tahun || filters.divisi) return false;
      if (q && !f.nama.toLowerCase().includes(q)) return false;
      return true;
    };

    const acaraMatches = (a: DokumenAcaraRow) => {
      if (filters.tipe) return false;
      if (filters.tahun && String(a.tahun) !== filters.tahun) return false;
      if (filters.divisi && (a.divisi || "Umum") !== filters.divisi) return false;
      if (q) {
        const hay = [a.nama, a.deskripsi, a.lokasi, a.divisi, a.pengunggah]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    const list: DriveEntry[] = [];

    if (isSearching) {
      // Search lintas seluruh arsip (atau dalam acara aktif)
      const scopeAcaraId = scope === "acara" ? activeAcaraId : null;
      if (scope === "semua") {
        for (const a of acaraList) {
          if (acaraMatches(a)) {
            list.push({
              key: makeItemKey("acara", a.id),
              kind: "acara",
              id: a.id,
              nama: a.nama,
              row: a,
            });
          }
        }
      }
      for (const f of allFolders) {
        if (scope === "umum" && f.acara_id) continue;
        if (scopeAcaraId && Number(f.acara_id) !== Number(scopeAcaraId)) continue;
        if (folderMatches(f)) {
          list.push({
            key: makeItemKey("folder", f.id),
            kind: "folder",
            id: f.id,
            nama: f.nama,
            row: f,
          });
        }
      }
      for (const d of allDocs) {
        if (scope === "umum" && d.acara_id && acaraMap.has(d.acara_id)) continue;
        if (scopeAcaraId && Number(d.acara_id) !== Number(scopeAcaraId)) continue;
        if (docMatches(d)) {
          list.push({
            key: makeItemKey("doc", d.id),
            kind: "doc",
            id: d.id,
            nama: d.nama,
            row: d,
          });
        }
      }
    } else if (scope === "semua") {
      for (const a of acaraList) {
        list.push({
          key: makeItemKey("acara", a.id),
          kind: "acara",
          id: a.id,
          nama: a.nama,
          row: a,
        });
      }
      // Root folder & file Drive langsung kelihatan juga di Semua!
      for (const f of allFolders) {
        if ((!f.acara_id || !acaraMap.has(f.acara_id)) && !f.parent_id) {
          list.push({
            key: makeItemKey("folder", f.id),
            kind: "folder",
            id: f.id,
            nama: f.nama,
            row: f,
          });
        }
      }
      for (const d of allDocs) {
        if ((!d.acara_id || !acaraMap.has(d.acara_id)) && !d.folder_id) {
          list.push({
            key: makeItemKey("doc", d.id),
            kind: "doc",
            id: d.id,
            nama: d.nama,
            row: d,
          });
        }
      }
    } else if (scope === "umum") {
      for (const f of allFolders) {
        if (
          (!f.acara_id || !acaraMap.has(f.acara_id)) &&
          (f.parent_id ?? null) === (activeFolderId ?? null)
        ) {
          list.push({
            key: makeItemKey("folder", f.id),
            kind: "folder",
            id: f.id,
            nama: f.nama,
            row: f,
          });
        }
      }
      for (const d of allDocs) {
        if (
          (!d.acara_id || !acaraMap.has(d.acara_id)) &&
          (d.folder_id ?? null) === (activeFolderId ?? null)
        ) {
          list.push({
            key: makeItemKey("doc", d.id),
            kind: "doc",
            id: d.id,
            nama: d.nama,
            row: d,
          });
        }
      }
    } else if (scope === "acara" && activeAcaraId) {
      for (const f of allFolders) {
        if (
          Number(f.acara_id) === Number(activeAcaraId) &&
          (f.parent_id ?? null) === (activeFolderId ?? null)
        ) {
          list.push({
            key: makeItemKey("folder", f.id),
            kind: "folder",
            id: f.id,
            nama: f.nama,
            row: f,
          });
        }
      }
      for (const d of allDocs) {
        if (
          Number(d.acara_id) === Number(activeAcaraId) &&
          (d.folder_id ?? null) === (activeFolderId ?? null)
        ) {
          list.push({
            key: makeItemKey("doc", d.id),
            kind: "doc",
            id: d.id,
            nama: d.nama,
            row: d,
          });
        }
      }
    }

    // Urutkan: acara -> folder -> file dulu, baru sortField
    const kindRank = (k: DriveEntry["kind"]) =>
      k === "acara" ? 0 : k === "folder" ? 1 : 2;
    const mul = sortDir === "asc" ? 1 : -1;

    list.sort((a, b) => {
      const kr = kindRank(a.kind) - kindRank(b.kind);
      if (kr !== 0) return kr;
      if (sortField === "nama") {
        return a.nama.localeCompare(b.nama, "id") * mul;
      }
      if (sortField === "diubah") {
        const ta =
          Date.parse(
            (a.kind === "doc" ? a.row.created_at : a.row.updated_at || a.row.created_at) ||
              "",
          ) || 0;
        const tb =
          Date.parse(
            (b.kind === "doc" ? b.row.created_at : b.row.updated_at || b.row.created_at) ||
              "",
          ) || 0;
        return (ta - tb) * mul;
      }
      if (sortField === "ukuran") {
        const sa =
          a.kind === "doc"
            ? Number(a.row.ukuran_bytes || 0)
            : a.kind === "folder"
              ? folderStatsMap.get(a.id)?.totalBytes || 0
              : 0;
        const sb =
          b.kind === "doc"
            ? Number(b.row.ukuran_bytes || 0)
            : b.kind === "folder"
              ? folderStatsMap.get(b.id)?.totalBytes || 0
              : 0;
        return (sa - sb) * mul;
      }
      const ta = a.kind === "doc" ? rowKind(a.row) : a.kind;
      const tb = b.kind === "doc" ? rowKind(b.row) : b.kind;
      return ta.localeCompare(tb, "id") * mul;
    });

    return list;
  }, [
    scope,
    activeAcaraId,
    activeFolderId,
    isSearching,
    searchQuery,
    filters,
    acaraList,
    allFolders,
    allDocs,
    acaraMap,
    sortField,
    sortDir,
    folderStatsMap,
  ]);

  const orderedKeys = React.useMemo(
    () => visibleEntries.map((e) => e.key),
    [visibleEntries],
  );
  const visibleDocsForPreview = React.useMemo(
    () =>
      visibleEntries
        .filter((e): e is Extract<DriveEntry, { kind: "doc" }> => e.kind === "doc")
        .map((e) => e.row),
    [visibleEntries],
  );

  // Selection hook
  const selection = useDriveSelection({
    orderedKeys,
    containerRef: canvasRef,
  });

  const selectedEntries = React.useMemo(
    () => visibleEntries.filter((e) => selection.selectedKeys.has(e.key)),
    [visibleEntries, selection.selectedKeys],
  );

  const cutKeys = React.useMemo(() => {
    if (!clipboard || clipboard.mode !== "cut") return new Set<string>();
    return new Set(clipboard.items.map((i) => i.key));
  }, [clipboard]);

  // Breadcrumb segments
  const breadcrumbs = React.useMemo<BreadcrumbSegment[]>(() => {
    if (scope === "sampah") {
      return [
        { key: "root", label: "Drive", onClick: goHome },
        { key: "sampah", label: "Sampah", onClick: goTrash },
      ];
    }
    const segs: BreadcrumbSegment[] = [
      { key: "root", label: scope === "umum" ? "Semua" : "Drive", onClick: goHome },
    ];
    if (scope === "umum") {
      segs.push({
        key: "umum",
        label: "Drive",
        dropTarget: { type: "umum-root", acaraId: null, folderId: null },
        onClick: () => goUmum(null),
      });
      const trail = buildFolderBreadcrumbs(allFolders, activeFolderId);
      for (const f of trail) {
        segs.push({
          key: `f:${f.id}`,
          label: f.nama,
          dropTarget: { type: "folder", acaraId: null, folderId: f.id },
          onClick: () => goUmum(f.id),
        });
      }
    } else if (scope === "acara" && activeAcaraId) {
      segs.push({
        key: `a:${activeAcaraId}`,
        label: activeAcara?.nama || "Acara",
        dropTarget: { type: "acara", acaraId: activeAcaraId, folderId: null },
        onClick: () => goAcara(activeAcaraId, null),
      });
      const trail = buildFolderBreadcrumbs(allFolders, activeFolderId);
      for (const f of trail) {
        segs.push({
          key: `f:${f.id}`,
          label: f.nama,
          dropTarget: { type: "folder", acaraId: activeAcaraId, folderId: f.id },
          onClick: () => goAcara(activeAcaraId, f.id),
        });
      }
    }
    return segs;
  }, [
    scope,
    activeAcaraId,
    activeAcara,
    activeFolderId,
    allFolders,
    goHome,
    goUmum,
    goTrash,
    goAcara,
  ]);

  const currentDest = React.useMemo(
    () => ({
      acaraId: scope === "acara" ? activeAcaraId : null,
      folderId: scope === "acara" || scope === "umum" ? activeFolderId : null,
      label:
        activeFolder?.nama ||
        (scope === "acara" ? activeAcara?.nama || "Acara" : "Drive"),
    }),
    [scope, activeAcaraId, activeFolderId, activeFolder, activeAcara],
  );

  // Invalidate helper
  const refreshAll = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["dokumen-acara"] });
    void queryClient.invalidateQueries({ queryKey: ["dokumen-folder"] });
    void queryClient.invalidateQueries({ queryKey: ["dokumen"] });
    void queryClient.invalidateQueries({ queryKey: ["dokumen-trash"] });
  }, [queryClient]);

  // Multi-file upload queue runner
  const enqueueUploads = React.useCallback(
    async (files: File[], target: DriveDropTarget) => {
      if (!user) return;
      if (!butuh("dokumen")) return;
      const validFiles: File[] = [];
      for (const f of files) {
        const err = validasiFileDokumen(f);
        if (err) toast.error(`${f.name}: ${err}`);
        else validFiles.push(f);
      }
      if (validFiles.length === 0) return;

      const destAcaraId = target.acaraId ?? null;
      const destFolderId = target.folderId ?? null;
      const targetFolderObj = destFolderId
        ? allFolders.find((f) => f.id === destFolderId)
        : null;
      const targetAcaraObj = destAcaraId ? acaraMap.get(destAcaraId) : null;
      const targetLabel =
        targetFolderObj?.nama || targetAcaraObj?.nama || "Drive";

      const jobs: Array<{ job: DriveUploadItem; file: File }> = validFiles.map(
        (file, idx) => ({
          file,
          job: {
            id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
            fileName: file.name,
            size: file.size,
            targetLabel,
            progress: 0,
            status: "queued",
          },
        }),
      );

      setUploadQueue((prev) => [...prev, ...jobs.map((j) => j.job)]);

      for (const { job, file } of jobs) {
        setUploadQueue((prev) =>
          prev.map((x) =>
            x.id === job.id ? { ...x, status: "uploading", progress: 2 } : x,
          ),
        );
        const baseName =
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[_]+/g, " ")
            .trim()
            .slice(0, 160) || file.name;
        try {
          await createDokumenWithFile({
            userId: user.id,
            angkatanId:
              targetAcaraObj?.angkatan_id ??
              targetFolderObj?.angkatan_id ??
              angkatanAktif,
            pengunggah: actorNama,
            form: {
              ...createEmptyDokumenForm(
                targetAcaraObj?.divisi || "Umum",
                destAcaraId,
                {
                  tahun: Number(targetAcaraObj?.tahun) || new Date().getFullYear(),
                  folderId: destFolderId,
                },
              ),
              nama: baseName,
            },
            file,
            onUploadProgress: (pct) => {
              setUploadQueue((prev) =>
                prev.map((x) => (x.id === job.id ? { ...x, progress: pct } : x)),
              );
            },
          });
          setUploadQueue((prev) =>
            prev.map((x) =>
              x.id === job.id ? { ...x, status: "done", progress: 100 } : x,
            ),
          );
          void aktivitasCatat("buat_dokumen", "Dokumen", baseName, user);
        } catch (err) {
          setUploadQueue((prev) =>
            prev.map((x) =>
              x.id === job.id
                ? {
                    ...x,
                    status: "error",
                    error:
                      err instanceof Error ? err.message : "Gagal mengunggah",
                  }
                : x,
            ),
          );
        }
      }
      refreshAll();
    },
    [user, butuh, allFolders, acaraMap, angkatanAktif, actorNama, refreshAll],
  );

  // Move entries to target
  const moveEntriesTo = React.useCallback(
    async (targets: DriveEntry[], dest: DriveDropTarget) => {
      if (!user || !butuh("dokumen")) return;
      const movable = targets.filter((t) => t.kind !== "acara");
      if (movable.length === 0) {
        toast.info("Acara tidak bisa dipindahkan ke dalam folder.");
        return;
      }
      const nextAcaraId = dest.acaraId ?? null;
      const nextFolderId = dest.folderId ?? null;

      let moved = 0;
      for (const entry of movable) {
        try {
          if (entry.kind === "folder") {
            if (
              nextFolderId &&
              isFolderInSubtree(allFolders, nextFolderId, entry.id)
            ) {
              toast.error(`"${entry.nama}" tidak bisa dipindah ke dalam dirinya sendiri.`);
              continue;
            }
            if (
              (entry.row.parent_id ?? null) === nextFolderId &&
              (entry.row.acara_id ?? null) === nextAcaraId
            ) {
              continue;
            }
            await updateDokumenFolder({
              userId: user.id,
              id: entry.id,
              nama: entry.row.nama,
              pindah: true,
              acaraId: nextAcaraId,
              parentId: nextFolderId,
            });
            moved += 1;
          } else if (entry.kind === "doc") {
            if (
              (entry.row.folder_id ?? null) === nextFolderId &&
              (entry.row.acara_id ?? null) === nextAcaraId
            ) {
              continue;
            }
            await moveDokumen({
              userId: user.id,
              id: entry.id,
              acaraId: nextAcaraId,
              folderId: nextFolderId,
            });
            moved += 1;
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : `Gagal memindahkan "${entry.nama}".`,
          );
        }
      }
      if (moved > 0) {
        toast.success(`${moved} item berhasil dipindahkan!`);
        selection.clearSelection();
        refreshAll();
      }
    },
    [user, butuh, allFolders, selection, refreshAll],
  );

  // Copy/Duplicate entries via server-side R2 CopyObject (0 bandwidth!)
  const copyEntriesTo = React.useCallback(
    async (
      targets: DriveEntry[],
      destAcaraId: number | null,
      destFolderId: number | null,
      sameLocation = false,
    ) => {
      if (!user || !butuh("dokumen")) return;
      const copyable = targets.filter((t) => t.kind !== "acara");
      if (copyable.length === 0) return;

      const tId = toast.loading(
        `Menyalin ${copyable.length} item di server R2...`,
      );
      let ok = 0;
      let errMsg = "";
      for (const entry of copyable) {
        try {
          if (entry.kind === "doc") {
            await duplicateDokumen({
              userId: user.id,
              angkatanId: angkatanAktif,
              pengunggah: actorNama,
              item: entry.row,
              targetAcaraId: destAcaraId,
              targetFolderId: destFolderId,
              customName: sameLocation
                ? `${entry.row.nama} (Salinan)`
                : entry.row.nama,
            });
            ok += 1;
          } else if (entry.kind === "folder") {
            if (
              destFolderId &&
              isFolderInSubtree(allFolders, destFolderId, entry.id)
            ) {
              throw new Error(
                `Folder "${entry.nama}" tidak bisa disalin ke dalam dirinya sendiri.`,
              );
            }
            await duplicateDokumenFolderRecursive({
              userId: user.id,
              angkatanId: angkatanAktif,
              pengunggah: actorNama,
              sourceFolder: entry.row,
              allFolders,
              allDocs,
              targetAcaraId: destAcaraId,
              targetParentId: destFolderId,
              sameLocation,
            });
            ok += 1;
          }
        } catch (err) {
          errMsg =
            err instanceof Error
              ? err.message
              : `Gagal menyalin "${entry.nama}".`;
        }
      }
      toast.dismiss(tId);
      if (ok > 0) {
        toast.success(`${ok} item berhasil disalin (server-side R2)!`);
        refreshAll();
      }
      if (errMsg) toast.error(errMsg);
    },
    [user, butuh, angkatanAktif, actorNama, allFolders, allDocs, refreshAll],
  );

  // Soft-delete entries to Sampah + Undo toast!
  const trashEntries = React.useCallback(
    async (targets: DriveEntry[]) => {
      if (!user || !butuh("dokumen")) return;
      if (targets.length === 1 && targets[0].kind === "acara") {
        setDeleteAcaraTarget(targets[0].row);
        return;
      }
      const deletable = targets.filter((t) => t.kind !== "acara");
      if (deletable.length === 0) return;

      const restoredQueue: Array<{ kind: "doc" | "folder"; id: number }> = [];
      let count = 0;
      for (const entry of deletable) {
        try {
          if (entry.kind === "folder") {
            await trashDokumenFolder({
              userId: user.id,
              id: entry.id,
              deletedByNama: actorNama,
            });
            restoredQueue.push({ kind: "folder", id: entry.id });
            count += 1;
          } else if (entry.kind === "doc") {
            await trashDokumen({
              userId: user.id,
              id: entry.id,
              deletedByNama: actorNama,
            });
            restoredQueue.push({ kind: "doc", id: entry.id });
            count += 1;
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : `Gagal memindahkan "${entry.nama}" ke Sampah.`,
          );
        }
      }
      if (count > 0) {
        selection.clearSelection();
        refreshAll();
        toast.success(
          count === 1
            ? `"${deletable[0].nama}" dipindahkan ke Sampah.`
            : `${count} item dipindahkan ke Sampah.`,
          {
            action: {
              label: "Urungkan",
              onClick: () => {
                void (async () => {
                  for (const r of restoredQueue) {
                    if (r.kind === "folder") {
                      await restoreDokumenFolder({ userId: user.id, id: r.id }).catch(() => {});
                    } else {
                      await restoreDokumen({ userId: user.id, id: r.id }).catch(() => {});
                    }
                  }
                  toast.success("Item berhasil dikembalikan.");
                  refreshAll();
                })();
              },
            },
          },
        );
      }
    },
    [user, butuh, actorNama, selection, refreshAll],
  );

  // Drop internal handler
  const handleDropInternal = React.useCallback(
    (target: DriveDropTarget, rawPayload: string) => {
      try {
        const keys = JSON.parse(rawPayload) as string[];
        if (!Array.isArray(keys) || keys.length === 0) return;
        const resolved: DriveEntry[] = [];
        for (const k of keys) {
          const ref = parseItemKey(k);
          if (!ref) continue;
          if (ref.kind === "folder") {
            const f = allFolders.find((x) => x.id === ref.id);
            if (f) resolved.push({ key: k, kind: "folder", id: f.id, nama: f.nama, row: f });
          } else if (ref.kind === "doc") {
            const d = allDocs.find((x) => x.id === ref.id);
            if (d) resolved.push({ key: k, kind: "doc", id: d.id, nama: d.nama, row: d });
          }
        }
        if (resolved.length > 0) void moveEntriesTo(resolved, target);
      } catch {
        // ignore invalid drag payload
      }
    },
    [allFolders, allDocs, moveEntriesTo],
  );

  // Clipboard helpers
  const copyToClipboardState = React.useCallback((entries: DriveEntry[]) => {
    const items = entries
      .filter((e) => e.kind !== "acara")
      .map((e) => ({ key: e.key, kind: e.kind, id: e.id }));
    if (items.length === 0) {
      toast.info("Pilih file atau folder untuk disalin.");
      return;
    }
    setClipboard({ mode: "copy", items });
    toast.info(`${items.length} item disalin — buka tujuan lalu tekan Ctrl+V.`);
  }, []);

  const cutToClipboardState = React.useCallback((entries: DriveEntry[]) => {
    const items = entries
      .filter((e) => e.kind !== "acara")
      .map((e) => ({ key: e.key, kind: e.kind, id: e.id }));
    if (items.length === 0) {
      toast.info("Pilih file atau folder untuk dipotong.");
      return;
    }
    setClipboard({ mode: "cut", items });
    toast.info(`${items.length} item dipotong — buka tujuan lalu tekan Ctrl+V.`);
  }, []);

  const pasteClipboardHere = React.useCallback(() => {
    if (!clipboard || scope === "sampah") return;
    const resolved: DriveEntry[] = [];
    for (const ref of clipboard.items) {
      if (ref.kind === "folder") {
        const f = allFolders.find((x) => x.id === ref.id);
        if (f) resolved.push({ key: ref.key, kind: "folder", id: f.id, nama: f.nama, row: f });
      } else if (ref.kind === "doc") {
        const d = allDocs.find((x) => x.id === ref.id);
        if (d) resolved.push({ key: ref.key, kind: "doc", id: d.id, nama: d.nama, row: d });
      }
    }
    if (resolved.length === 0) {
      setClipboard(null);
      return;
    }
    if (clipboard.mode === "cut") {
      void moveEntriesTo(resolved, {
        type: currentDest.folderId
          ? "folder"
          : currentDest.acaraId
            ? "acara"
            : "umum-root",
        acaraId: currentDest.acaraId,
        folderId: currentDest.folderId,
      });
      setClipboard(null);
    } else {
      void copyEntriesTo(
        resolved,
        currentDest.acaraId,
        currentDest.folderId,
        resolved.some(
          (r) =>
            (r.kind === "doc" &&
              (r.row.acara_id ?? null) === currentDest.acaraId &&
              (r.row.folder_id ?? null) === currentDest.folderId) ||
            (r.kind === "folder" &&
              (r.row.acara_id ?? null) === currentDest.acaraId &&
              (r.row.parent_id ?? null) === currentDest.folderId),
        ),
      );
    }
  }, [clipboard, scope, allFolders, allDocs, currentDest, moveEntriesTo, copyEntriesTo]);

  // Inline rename
  const startRename = React.useCallback((entry: DriveEntry) => {
    if (entry.kind === "acara") return;
    setEditingKey(entry.key);
    setEditingValue(entry.nama || "");
  }, []);

  const commitRename = React.useCallback(async () => {
    if (!editingKey || !user) {
      setEditingKey(null);
      return;
    }
    const clean = editingValue.trim();
    const ref = parseItemKey(editingKey);
    setEditingKey(null);
    if (!ref || !clean) return;

    try {
      if (ref.kind === "folder") {
        const f = allFolders.find((x) => x.id === ref.id);
        if (!f || f.nama === clean) return;
        await updateDokumenFolder({ userId: user.id, id: f.id, nama: clean });
        toast.success("Nama folder diperbarui!");
      } else if (ref.kind === "doc") {
        const d = allDocs.find((x) => x.id === ref.id);
        if (!d || d.nama === clean) return;
        await renameDokumenQuick({ userId: user.id, item: d, nama: clean });
        toast.success("Nama file diperbarui!");
      }
      refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengganti nama.");
    }
  }, [editingKey, editingValue, user, allFolders, allDocs, refreshAll]);

  // Open entry
  const handleOpenEntry = React.useCallback(
    (entry: DriveEntry) => {
      selection.clearSelection();
      if (entry.kind === "acara") goAcara(entry.id);
      else if (entry.kind === "folder") goFolder(entry.row.acara_id ?? null, entry.id);
      else setPreviewDoc(entry.row);
    },
    [selection, goAcara, goFolder],
  );

  // Open sheets
  function openCreateAcara() {
    if (!butuh("dokumen")) return;
    setEditingAcara(null);
    setAcaraForm(createEmptyAcaraForm());
    setAcaraSheetOpen(true);
  }
  function openEditAcara(a: DokumenAcaraRow) {
    if (!butuh("dokumen")) return;
    setEditingAcara(a);
    setAcaraForm({
      nama: a.nama || "",
      deskripsi: a.deskripsi || "",
      tanggal: a.tanggal || "",
      lokasi: a.lokasi || "",
      tahun: Number(a.tahun) || new Date().getFullYear(),
      divisi: a.divisi || "Umum",
    });
    setAcaraSheetOpen(true);
  }
  function openCreateFolder() {
    if (!butuh("dokumen")) return;
    if (scope === "sampah") return;
    setEditingKey(null);
    setNewFolderName("Folder Baru");
    setCreatingFolder(true);
  }

  const commitNewFolder = React.useCallback(async () => {
    const clean = newFolderName.trim();
    setCreatingFolder(false);
    if (!user || !clean) return;
    try {
      await createDokumenFolder({
        userId: user.id,
        nama: clean,
        acaraId: currentDest.acaraId,
        parentId: currentDest.folderId,
        pengunggah: actorNama,
        angkatanId: activeAcara?.angkatan_id ?? angkatanAktif,
      });
      refreshAll();
      toast.success(`Folder "${clean}" dibuat!`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal membuat folder.");
    }
  }, [newFolderName, user, currentDest, actorNama, activeAcara, angkatanAktif, refreshAll]);
  function openEditDoc(d: DokumenRow) {
    if (!butuh("dokumen")) return;
    setEditingDoc(d);
    setDocForm({
      nama: d.nama || "",
      kategori: kategoriLabel(d.kategori),
      tahun: Number(d.tahun) || new Date().getFullYear(),
      divisi: d.divisi || "Umum",
      deskripsi: d.deskripsi || "",
      acaraId: d.acara_id ?? null,
      folderId: d.folder_id ?? null,
    });
    setPendingFile(null);
    setUploadPct(null);
    setDocSheetOpen(true);
  }
  function openBulkMove(targets: DriveEntry[]) {
    const first = targets[0];
    setBulkMoveAcaraId(
      first?.kind === "doc"
        ? first.row.acara_id ?? null
        : first?.kind === "folder"
          ? first.row.acara_id ?? null
          : currentDest.acaraId,
    );
    setBulkMoveFolderId(
      first?.kind === "doc"
        ? first.row.folder_id ?? null
        : first?.kind === "folder"
          ? first.row.parent_id ?? null
          : currentDest.folderId,
    );
    setBulkMoveTargets(targets);
  }

  // Form drafts
  const dokumenFiles = React.useMemo(
    () => (pendingFile ? [pendingFile] : []),
    [pendingFile],
  );
  const acaraDraft = useFormDraft<DokumenAcaraFormPayload>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "dokumen-acara",
          editingAcara ? `edit:${editingAcara.id}` : "create",
        )
      : null,
    active: acaraSheetOpen,
    data: acaraForm,
    isDirty: (d) => Boolean(d.nama.trim() || d.deskripsi.trim()),
    onRestoreData: (s) => {
      if (s && typeof s === "object") {
        setAcaraForm({ ...createEmptyAcaraForm(), ...s });
      }
    },
  });
  const docDraft = useFormDraft<DokumenFormPayload>({
    draftKey: user && editingDoc
      ? makeDraftKey(user.id, "dokumen", `edit:${editingDoc.id}`)
      : null,
    active: docSheetOpen,
    data: docForm,
    files: dokumenFiles,
    isDirty: (d, fs) => fs.length > 0 || Boolean(d.nama.trim()),
    onRestoreData: (s) => {
      if (s && typeof s === "object") setDocForm({ ...createEmptyDokumenForm(), ...s });
    },
    onRestoreFiles: (fs) => setPendingFile(fs[0] || null),
  });

  // Mutations
  const saveAcaraMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!acaraForm.nama.trim()) throw new Error("Nama acara wajib diisi.");
      if (editingAcara) {
        await updateDokumenAcara({ userId: user.id, id: editingAcara.id, form: acaraForm });
        return { mode: "edit" as const, id: editingAcara.id, nama: acaraForm.nama.trim() };
      }
      const id = await createDokumenAcara({
        userId: user.id,
        angkatanId: angkatanAktif,
        pengunggah: actorNama,
        form: acaraForm,
      });
      return { mode: "create" as const, id, nama: acaraForm.nama.trim() };
    },
    onSuccess: (res) => {
      acaraDraft.clearDraft();
      setAcaraSheetOpen(false);
      refreshAll();
      toast.success(res.mode === "create" ? "Acara dibuat!" : "Acara diperbarui!");
      if (res.mode === "create") goAcara(res.id);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menyimpan acara."),
  });

  const deleteAcaraMutation = useMutation({
    mutationFn: async (a: DokumenAcaraRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteDokumenAcara({ userId: user.id, id: a.id });
      return a;
    },
    onSuccess: () => {
      setDeleteAcaraTarget(null);
      refreshAll();
      toast.success("Acara dihapus. Folder & file dipindahkan ke Drive.");
      if (routeAcaraId) navigate("/drive", { replace: true });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menghapus acara."),
  });

  const saveFolderMutation = useMutation({
    mutationFn: async (p: { nama: string; acaraId: number | null; parentId: number | null }) => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (folderSheetState.mode === "create") {
        await createDokumenFolder({
          userId: user.id,
          nama: p.nama,
          acaraId: p.acaraId,
          parentId: p.parentId,
          pengunggah: actorNama,
          angkatanId: angkatanAktif,
        });
        return "create";
      }
      if (!folderSheetState.folder) throw new Error("Folder tidak ditemukan.");
      await updateDokumenFolder({
        userId: user.id,
        id: folderSheetState.folder.id,
        nama: p.nama || folderSheetState.folder.nama,
        pindah: folderSheetState.mode === "move",
        acaraId: p.acaraId,
        parentId: p.parentId,
      });
      return folderSheetState.mode;
    },
    onSuccess: (mode) => {
      setFolderSheetState((prev) => ({ ...prev, open: false, folder: null }));
      refreshAll();
      toast.success(
        mode === "create"
          ? "Folder dibuat!"
          : mode === "rename"
            ? "Nama folder diperbarui!"
            : "Folder dipindahkan!",
      );
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menyimpan folder."),
  });

  const saveDocMutation = useMutation({
    mutationFn: async () => {
      if (!user || !editingDoc) throw new Error("Sesi tidak valid.");
      setUploadPct(0);
      await updateDokumenWithFile({
        userId: user.id,
        pengunggah: actorNama,
        existing: editingDoc,
        form: docForm,
        newFile: pendingFile,
        onUploadProgress: setUploadPct,
      });
    },
    onSuccess: () => {
      docDraft.clearDraft();
      setDocSheetOpen(false);
      setEditingDoc(null);
      setPendingFile(null);
      setUploadPct(null);
      refreshAll();
      toast.success("Dokumen diperbarui!");
    },
    onError: (e) => {
      setUploadPct(null);
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui dokumen.");
    },
  });

  const permDeleteMutation = useMutation({
    mutationFn: async () => {
      if (!user || !permDeleteTarget) return;
      if (permDeleteTarget.kind === "doc") {
        await deleteDokumenWithFile({ userId: user.id, item: permDeleteTarget.doc });
      } else if (permDeleteTarget.kind === "folder") {
        await deleteDokumenFolder({ userId: user.id, id: permDeleteTarget.folder.id });
      } else {
        await emptyDokumenTrash({
          userId: user.id,
          angkatanId: isLintasAngkatan ? null : angkatanAktif,
        });
      }
    },
    onSuccess: () => {
      const kind = permDeleteTarget?.kind;
      setPermDeleteTarget(null);
      refreshAll();
      toast.success(
        kind === "empty-trash"
          ? "Sampah dikosongkan permanen beserta file R2."
          : "Item dihapus permanen dari DB & R2.",
      );
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menghapus permanen."),
  });

  // Sort toggle
  const handleSortChange = React.useCallback(
    (field: DriveSortField) => {
      if (sortField === field) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortDir(field === "diubah" || field === "ukuran" ? "desc" : "asc");
      }
    },
    [sortField],
  );

  // Keyboard shortcuts
  useDriveShortcuts({
    enabled: !previewDoc && !shortcutsOpen,
    onNewFolder: canManage && scope !== "sampah" ? openCreateFolder : undefined,
    onUpload:
      canManage && scope !== "sampah"
        ? () => fileInputRef.current?.click()
        : undefined,
    onRename:
      canManage && selectedEntries.length === 1 && selectedEntries[0].kind !== "acara"
        ? () => startRename(selectedEntries[0])
        : undefined,
    onDelete:
      canManage && scope !== "sampah" && selectedEntries.length > 0
        ? () => void trashEntries(selectedEntries)
        : undefined,
    onCopy:
      canManage && selectedEntries.length > 0
        ? () => copyToClipboardState(selectedEntries)
        : undefined,
    onCut:
      canManage && selectedEntries.length > 0
        ? () => cutToClipboardState(selectedEntries)
        : undefined,
    onPaste: canManage && clipboard && scope !== "sampah" ? pasteClipboardHere : undefined,
    onDuplicate:
      canManage && selectedEntries.length > 0 && scope !== "sampah"
        ? () =>
            void copyEntriesTo(
              selectedEntries,
              currentDest.acaraId,
              currentDest.folderId,
              true,
            )
        : undefined,
    onSelectAll: scope !== "sampah" ? selection.selectAll : undefined,
    onOpen:
      selectedEntries.length === 1
        ? () => handleOpenEntry(selectedEntries[0])
        : undefined,
    onGoBack: canGoBack ? goBack : undefined,
    onEscape: () => {
      if (creatingFolder) setCreatingFolder(false);
      else if (editingKey) setEditingKey(null);
      else if (selection.selectedKeys.size > 0) selection.clearSelection();
      else if (clipboard) setClipboard(null);
      else if (inspectorOpen) setInspectorOpen(false);
      else if (canGoBack) goBack();
    },
    onFocusSearch: () => searchInputRef.current?.focus(),
    onToggleInspector: () => setInspectorOpen((o) => !o),
    onToggleHelp: () => setShortcutsOpen((o) => !o),
    onArrow: (delta, extend) => selection.moveFocus(delta, extend),
  });

  // Bulk move dropdown options
  const bulkMoveFolderOptions = React.useMemo(() => {
    const excludeId =
      bulkMoveTargets &&
      bulkMoveTargets.length === 1 &&
      bulkMoveTargets[0].kind === "folder"
        ? bulkMoveTargets[0].id
        : null;
    return buildFolderDropdownOptions(allFolders, bulkMoveAcaraId, excludeId);
  }, [allFolders, bulkMoveAcaraId, bulkMoveTargets]);

  const isLoading =
    acaraQuery.isPending || docQuery.isPending || folderQuery.isPending;

  const canvasCtxProps =
    scope !== "sampah"
      ? bindContextMenu(() => ({
          title: currentDest.label,
          items: [
            {
              label: "Folder Baru",
              icon: FolderPlus,
              tone: "yellow",
              shortcut: "Shift+F",
              hidden: !canManage,
              onSelect: openCreateFolder,
            },
            {
              label: "Unggah File",
              icon: Upload,
              tone: "red",
              shortcut: "Shift+U",
              hidden: !canManage,
              onSelect: () => fileInputRef.current?.click(),
            },
            {
              label: "Acara Baru",
              icon: CalendarPlus,
              tone: "blue",
              hidden: !canManage || scope !== "semua",
              onSelect: openCreateAcara,
            },
            { type: "separator" },
            {
              label: `Tempel (${clipboard?.items.length || 0})`,
              icon: FolderInput,
              shortcut: "Ctrl+V",
              hidden: !canManage || !clipboard,
              onSelect: pasteClipboardHere,
            },
            {
              label: "Pilih Semua",
              shortcut: "Ctrl+A",
              hidden: visibleEntries.length === 0,
              onSelect: selection.selectAll,
            },
          ],
        }))
      : null;

  const heroMeta = React.useMemo(() => {
    if (scope === "sampah") {
      return {
        icon: Trash2,
        tone: "red" as const,
        kicker: "SEKRETARIS OSIS",
        title: "Sampah Drive",
        subtitle:
          "Pulihkan folder atau file yang sempat terhapus, atau kosongkan permanen beserta objeknya di Cloudflare R2.",
      };
    }
    if (scope === "umum") {
      return {
        icon: FolderOpen,
        tone: "yellow" as const,
        kicker: "SEKRETARIS OSIS",
        title: activeFolder?.nama || "Drive",
        subtitle:
          "Dokumen non-acara seperti AD/ART, SK, kop surat, template, dan folder umum OSIS.",
      };
    }
    if (scope === "acara") {
      const parts: string[] = [];
      if (activeAcara?.tahun) parts.push(`Tahun ${activeAcara.tahun}`);
      if (activeAcara?.divisi) parts.push(activeAcara.divisi);
      if (activeAcara?.lokasi) parts.push(activeAcara.lokasi);
      return {
        icon: CalendarDays,
        tone: "blue" as const,
        kicker: "DRIVE ACARA",
        title: activeFolder?.nama || activeAcara?.nama || "Acara",
        subtitle:
          activeAcara?.deskripsi ||
          (parts.length > 0
            ? parts.join(" · ")
            : "Kelola folder, subfolder, dan dokumen acara ini."),
      };
    }
    return {
      icon: FolderOpen,
      tone: "yellow" as const,
      kicker: "SEKRETARIS OSIS",
      title: "OSIS Drive",
      subtitle:
        "Simpan, susun folder bebas, tarik & lepas file, pintasan keyboard, dan kelola dokumen OSIS dalam satu tempat.",
    };
  }, [scope, activeAcara, activeFolder]);

  return (
    <div className="space-y-3">
      {/* 1) Banner Hero PALING ATAS + Action Bar menyatu di footer hero (0px layout shift!) */}
      <OsisHero
        icon={heroMeta.icon}
        iconTone={heroMeta.tone}
        kicker={heroMeta.kicker}
        title={heroMeta.title}
        subtitle={heroMeta.subtitle}
        footer={
          scope !== "sampah" ? (
            <DriveActionBar
              embedded
              selectedCount={selection.selectedKeys.size}
              canManage={canManage}
              canBulkDownload={selectedEntries.some((e) => e.kind === "doc")}
              isTrash={false}
              clipboard={clipboard}
              canPasteHere={canManage}
              onClearSelection={selection.clearSelection}
              onBulkMove={() => openBulkMove(selectedEntries)}
              onBulkCopy={() => copyToClipboardState(selectedEntries)}
              onBulkCut={() => cutToClipboardState(selectedEntries)}
              onBulkDuplicate={() =>
                void copyEntriesTo(
                  selectedEntries,
                  currentDest.acaraId,
                  currentDest.folderId,
                  true,
                )
              }
              onBulkDownload={() => {
                selectedEntries.forEach((e) => {
                  if (e.kind === "doc") void handleDownload(e.row);
                });
              }}
              onBulkDelete={() => void trashEntries(selectedEntries)}
              onPasteHere={pasteClipboardHere}
              onClearClipboard={() => setClipboard(null)}
            />
          ) : undefined
        }
      />

      {/* 2) Search, Filter, Sort, View & Util di bawah OsisHero */}
      <DriveSearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchInputRef={searchInputRef}
        filters={filters}
        onFiltersChange={setFilters}
        tahunList={tahunList}
        divisiList={divisiList}
        sortField={sortField}
        sortDir={sortDir}
        onSortChange={handleSortChange}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((o) => !o)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        isTrash={scope === "sampah"}
      />

      {/* Hidden multi-file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={DOKUMEN_ACCEPT}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length > 0) {
            void enqueueUploads(files, {
              type: currentDest.folderId
                ? "folder"
                : currentDest.acaraId
                  ? "acara"
                  : "umum-root",
              acaraId: currentDest.acaraId,
              folderId: currentDest.folderId,
            });
          }
        }}
      />

      <div className="flex items-start gap-3">
        {/* Sidebar Tree Kiri */}
        <DriveSidebarTree
          scope={scope}
          activeAcaraId={activeAcaraId}
          activeFolderId={activeFolderId}
          acaraList={acaraList}
          allFolders={allFolders}
          totalDocs={allDocs.length}
          totalBytes={totalBytes}
          trashCount={trashQuery.data?.totalCount || 0}
          canManage={canManage}
          onSelectHome={goHome}
          onSelectAcara={(id) => goAcara(id)}
          onSelectUmum={goUmum}
          onSelectFolder={goFolder}
          onSelectTrash={goTrash}
          onNewFolder={openCreateFolder}
          onNewAcara={openCreateAcara}
          onUploadFiles={() => fileInputRef.current?.click()}
          onDropInternal={handleDropInternal}
          onDropExternalFiles={(target, files) => void enqueueUploads(files, target)}
        />

        {/* Workspace Utama */}
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Tab Mobile Glider (tanpa card pembungkus & tanpa strip acara) */}
          <DriveMobileTabs
            scope={scope}
            trashCount={trashQuery.data?.totalCount || 0}
            onSelectHome={goHome}
            onSelectUmum={() => goUmum(null)}
            onSelectTrash={goTrash}
          />

          {/* Breadcrumb selalu ditampilkan */}
          <DriveBreadcrumbBar
            breadcrumbs={breadcrumbs}
            canGoBack={canGoBack}
            onGoBack={goBack}
            itemCount={
              scope === "sampah"
                ? trashQuery.data?.totalCount || 0
                : visibleEntries.length
            }
            onDropInternal={handleDropInternal}
          />

          {/* Canvas Explorer (drag-drop file OS + marquee select + context menu kosong) */}
          <div
            ref={canvasRef}
            {...(canvasCtxProps || {})}
            onPointerDown={
              scope !== "sampah"
                ? (e) => {
                    canvasCtxProps?.onPointerDown(e);
                    selection.handleContainerPointerDown(e);
                  }
                : undefined
            }
            onDragEnter={
              canManage && scope !== "sampah"
                ? (e) => {
                    if (!Array.from(e.dataTransfer.types || []).includes("Files")) return;
                    e.preventDefault();
                    dragCanvasCounterRef.current += 1;
                    setDragOverCanvas(true);
                  }
                : undefined
            }
            onDragOver={
              canManage && scope !== "sampah"
                ? (e) => {
                    if (!Array.from(e.dataTransfer.types || []).includes("Files")) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "copy";
                  }
                : undefined
            }
            onDragLeave={
              canManage && scope !== "sampah"
                ? () => {
                    dragCanvasCounterRef.current = Math.max(
                      0,
                      dragCanvasCounterRef.current - 1,
                    );
                    if (dragCanvasCounterRef.current === 0) setDragOverCanvas(false);
                  }
                : undefined
            }
            onDrop={
              canManage && scope !== "sampah"
                ? (e) => {
                    if (!Array.from(e.dataTransfer.types || []).includes("Files")) return;
                    e.preventDefault();
                    dragCanvasCounterRef.current = 0;
                    setDragOverCanvas(false);
                    const files = Array.from(e.dataTransfer.files || []);
                    if (files.length > 0) {
                      void enqueueUploads(files, {
                        type: currentDest.folderId
                          ? "folder"
                          : currentDest.acaraId
                            ? "acara"
                            : "umum-root",
                        acaraId: currentDest.acaraId,
                        folderId: currentDest.folderId,
                      });
                    }
                  }
                : undefined
            }
            className={cn(
              "relative min-h-[380px] rounded-[16px] pb-28 transition-shadow lg:pb-12",
              dragOverCanvas &&
                "ring-4 ring-[var(--yellow)] ring-offset-2 ring-offset-[var(--paper)]",
            )}
          >
            {/* Overlay Drag OS File */}
            {dragOverCanvas && (
              <div className="pointer-events-none fixed inset-4 z-40 flex items-center justify-center rounded-[20px] border-[3px] border-dashed border-[var(--bd)] bg-[var(--yellow)]/90 shadow-[6px_6px_0_var(--sh)] lg:absolute lg:inset-0">
                <div className="text-center">
                  <Upload className="mx-auto h-10 w-10 text-[var(--on-yellow)]" />
                  <div className="mt-1 text-sm font-black text-[var(--on-yellow)]">
                    Lepas file untuk unggah ke "{currentDest.label}"
                  </div>
                </div>
              </div>
            )}

            {/* Marquee selection rectangle */}
            {selection.marquee && (
              <div
                className="pointer-events-none absolute z-30 rounded-[4px] border-[1.5px] border-[var(--bd)] bg-[var(--yellow)]/25"
                style={{
                  left: selection.marquee.left,
                  top: selection.marquee.top,
                  width: selection.marquee.width,
                  height: selection.marquee.height,
                }}
              />
            )}

            {scope === "sampah" ? (
              <DriveTrashView
                data={trashQuery.data}
                isPending={trashQuery.isPending}
                isError={trashQuery.isError}
                searchQuery={searchQuery}
                canManage={canManage}
                onRefetch={() => void trashQuery.refetch()}
                onRestoreFolder={(folder) => {
                  if (!user) return;
                  void restoreDokumenFolder({ userId: user.id, id: folder.id })
                    .then((res) => {
                      toast.success(
                        res.restoredToRoot
                          ? `Folder "${folder.nama}" dipulihkan ke root lokasi.`
                          : `Folder "${folder.nama}" dan ${res.restoredDocs} file dipulihkan!`,
                      );
                      refreshAll();
                    })
                    .catch((e) =>
                      toast.error(
                        e instanceof Error ? e.message : "Gagal memulihkan folder.",
                      ),
                    );
                }}
                onRestoreDoc={(doc) => {
                  if (!user) return;
                  void restoreDokumen({ userId: user.id, id: doc.id })
                    .then((res) => {
                      toast.success(
                        res.restoredToRoot
                          ? `"${doc.nama}" dipulihkan ke root lokasi.`
                          : `"${doc.nama}" dipulihkan!`,
                      );
                      refreshAll();
                    })
                    .catch((e) =>
                      toast.error(
                        e instanceof Error ? e.message : "Gagal memulihkan file.",
                      ),
                    );
                }}
                onDeleteFolderForever={(folder, statsText) =>
                  setPermDeleteTarget({ kind: "folder", folder, statsText })
                }
                onDeleteDocForever={(doc) =>
                  setPermDeleteTarget({ kind: "doc", doc })
                }
                onEmptyTrash={() => setPermDeleteTarget({ kind: "empty-trash" })}
              />
            ) : isLoading ? (
              <CardGridSkeleton count={5} cols={1} mediaAspect="none" />
            ) : acaraQuery.isError || docQuery.isError || folderQuery.isError ? (
              <div className="rounded-[14px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] p-6 text-center space-y-2.5">
                <p className="text-xs font-black text-[var(--tone-red-fg)]">
                  Gagal memuat OSIS Drive. Pastikan migrasi SQL Sampah sudah diterapkan & cek koneksi internet.
                </p>
                <Button size="sm" onClick={refreshAll}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Coba Lagi
                </Button>
              </div>
            ) : routeNotFound ? (
              <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-6 py-12 text-center shadow-[4px_4px_0_var(--sh)] space-y-3">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
                  <FolderOpen className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-black text-[var(--ink)]">
                    Lokasi drive tidak ditemukan
                  </div>
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    Folder atau acara pada URL ini mungkin sudah diganti nama, dipindahkan, atau masuk ke Sampah.
                  </p>
                </div>
                <Button type="button" size="sm" onClick={goHome}>
                  Kembali ke Drive
                </Button>
              </div>
            ) : visibleEntries.length === 0 && !creatingFolder ? (
              <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] px-6 py-14 text-center space-y-3">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]">
                  <FolderOpen className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-black text-[var(--ink)]">
                    {isSearching
                      ? "Tidak ada hasil yang cocok"
                      : "Lokasi ini masih kosong"}
                  </div>
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    {isSearching
                      ? "Coba ubah kata kunci pencarian atau reset filter."
                      : canManage
                        ? "Tarik & lepas file langsung ke sini, atau klik + Baru untuk membuat folder / mengunggah file."
                        : "Belum ada file atau folder di lokasi ini."}
                  </p>
                </div>
                {canManage && !isSearching && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={openCreateFolder}
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      Folder Baru
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Unggah File
                    </Button>
                  </div>
                )}
              </div>
            ) : viewMode === "list" ? (
              <DriveListView
                entries={visibleEntries}
                allFolders={allFolders}
                acaraMap={acaraMap}
                folderStatsMap={folderStatsMap}
                docsByAcara={docsByAcara}
                foldersByAcara={foldersByAcara}
                showLocationCol={isSearching}
                selectedKeys={selection.selectedKeys}
                cutKeys={cutKeys}
                editingKey={editingKey}
                editingValue={editingValue}
                onEditingValueChange={setEditingValue}
                onCommitRename={() => void commitRename()}
                onCancelRename={() => setEditingKey(null)}
                creatingFolder={creatingFolder}
                newFolderName={newFolderName}
                onNewFolderNameChange={setNewFolderName}
                onCommitNewFolder={() => void commitNewFolder()}
                onCancelNewFolder={() => setCreatingFolder(false)}
                staggerKey={`${scope}:${activeAcaraId ?? 0}:${activeFolderId ?? 0}`}
                sortField={sortField}
                sortDir={sortDir}
                onSortChange={handleSortChange}
                downloadingId={downloadingId}
                canManage={canManage}
                canManageEntry={canManageEntry}
                onItemClick={selection.handleItemClick}
                onOpenEntry={handleOpenEntry}
                onToggleSelect={selection.toggleSelect}
                onToggleSelectAll={() =>
                  selection.selectedKeys.size === visibleEntries.length
                    ? selection.clearSelection()
                    : selection.selectAll()
                }
                onStartRename={startRename}
                onEditAcara={openEditAcara}
                onEditDoc={openEditDoc}
                onMoveEntries={openBulkMove}
                onCopyEntries={copyToClipboardState}
                onCutEntries={cutToClipboardState}
                onDuplicateEntries={(t) =>
                  void copyEntriesTo(
                    t,
                    currentDest.acaraId,
                    currentDest.folderId,
                    true,
                  )
                }
                onDeleteEntries={(t) => void trashEntries(t)}
                onDownloadDoc={handleDownload}
                onCopyLinkDoc={handleCopyLink}
                onDropInternal={handleDropInternal}
                onDropExternalFiles={(target, files) =>
                  void enqueueUploads(files, target)
                }
              />
            ) : (
              <DriveGridView
                entries={visibleEntries}
                folderStatsMap={folderStatsMap}
                docsByAcara={docsByAcara}
                foldersByAcara={foldersByAcara}
                selectedKeys={selection.selectedKeys}
                cutKeys={cutKeys}
                editingKey={editingKey}
                editingValue={editingValue}
                onEditingValueChange={setEditingValue}
                onCommitRename={() => void commitRename()}
                onCancelRename={() => setEditingKey(null)}
                creatingFolder={creatingFolder}
                newFolderName={newFolderName}
                onNewFolderNameChange={setNewFolderName}
                onCommitNewFolder={() => void commitNewFolder()}
                onCancelNewFolder={() => setCreatingFolder(false)}
                staggerKey={`${scope}:${activeAcaraId ?? 0}:${activeFolderId ?? 0}`}
                canManage={canManage}
                canManageEntry={canManageEntry}
                onItemClick={selection.handleItemClick}
                onOpenEntry={handleOpenEntry}
                onToggleSelect={selection.toggleSelect}
                onStartRename={startRename}
                onEditAcara={openEditAcara}
                onEditDoc={openEditDoc}
                onMoveEntries={openBulkMove}
                onCopyEntries={copyToClipboardState}
                onCutEntries={cutToClipboardState}
                onDuplicateEntries={(t) =>
                  void copyEntriesTo(
                    t,
                    currentDest.acaraId,
                    currentDest.folderId,
                    true,
                  )
                }
                onDeleteEntries={(t) => void trashEntries(t)}
                onDownloadDoc={handleDownload}
                onCopyLinkDoc={handleCopyLink}
                onDropInternal={handleDropInternal}
                onDropExternalFiles={(target, files) =>
                  void enqueueUploads(files, target)
                }
              />
            )}
          </div>
        </div>

        {/* Panel Kanan Inspector */}
        {scope !== "sampah" && (
          <DriveInspectorPanel
            open={inspectorOpen}
            onClose={() => setInspectorOpen(false)}
            selectedEntries={selectedEntries}
            activeAcara={activeAcara}
            activeFolder={activeFolder}
            allFolders={allFolders}
            folderStatsMap={folderStatsMap}
            docsByAcara={docsByAcara}
            foldersByAcara={foldersByAcara}
            canManage={canManage}
            onPreviewDoc={setPreviewDoc}
            onDownloadDoc={handleDownload}
            onCopyLinkDoc={handleCopyLink}
            onEditDoc={openEditDoc}
            onEditAcara={openEditAcara}
            onRenameEntry={startRename}
            onMoveEntries={openBulkMove}
            onDuplicateEntries={(t) =>
              void copyEntriesTo(
                t,
                currentDest.acaraId,
                currentDest.folderId,
                true,
              )
            }
            onDeleteEntries={(t) => void trashEntries(t)}
          />
        )}
      </div>

      {/* FAB Khusus Mobile (jangan pakai CSS wrapper lg:hidden karena OsisFab memakai Portal!) */}
      {isMobileViewport && canManage && scope !== "sampah" && (
        <OsisFab
          actions={
            scope === "semua"
              ? [
                  {
                    id: "acara-baru",
                    label: "Acara Baru",
                    icon: CalendarPlus,
                    primary: true,
                    onClick: openCreateAcara,
                  },
                  {
                    id: "folder-baru",
                    label: "Folder Baru",
                    icon: FolderPlus,
                    onClick: openCreateFolder,
                  },
                  {
                    id: "unggah-file",
                    label: "Unggah File",
                    icon: Upload,
                    onClick: () => fileInputRef.current?.click(),
                  },
                ]
              : scope === "acara" && activeAcara
                ? [
                    {
                      id: "unggah-file",
                      label: "Unggah File",
                      icon: Upload,
                      primary: true,
                      onClick: () => fileInputRef.current?.click(),
                    },
                    {
                      id: "folder-baru",
                      label: "Folder Baru",
                      icon: FolderPlus,
                      onClick: openCreateFolder,
                    },
                    {
                      id: "edit-acara",
                      label: "Edit Acara",
                      icon: Save,
                      onClick: () => openEditAcara(activeAcara),
                    },
                  ]
                : [
                    {
                      id: "unggah-file",
                      label: "Unggah File",
                      icon: Upload,
                      primary: true,
                      onClick: () => fileInputRef.current?.click(),
                    },
                    {
                      id: "folder-baru",
                      label: "Folder Baru",
                      icon: FolderPlus,
                      onClick: openCreateFolder,
                    },
                  ]
          }
        />
      )}

      {/* Floating Upload Queue */}
      <DriveUploadQueue
        items={uploadQueue}
        onDismiss={() => setUploadQueue([])}
      />

      {/* Quick Preview Lightbox (nav panah kiri/kanan!) */}
      <DrivePreviewDialog
        doc={previewDoc}
        docList={visibleDocsForPreview}
        downloadingId={downloadingId}
        onClose={() => setPreviewDoc(null)}
        onSelectDoc={setPreviewDoc}
        onDownload={handleDownload}
        onCopyLink={handleCopyLink}
      />

      {/* Shortcuts Cheat Sheet */}
      <DriveShortcutsDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
      />

      {/* Sheet Acara */}
      <DokumenAcaraFormSheet
        open={acaraSheetOpen}
        editingItem={editingAcara}
        form={acaraForm}
        setForm={setAcaraForm}
        divisiOptions={divisiOptionsFrom(sekbidNames, acaraList, acaraForm.divisi)}
        tahunOptions={tahunOptionsFrom(acaraList, acaraForm.tahun)}
        isSaving={saveAcaraMutation.isPending}
        draftRestored={acaraDraft.restored}
        draftSavedAt={acaraDraft.savedAt}
        onClose={() => setAcaraSheetOpen(false)}
        onSubmit={(e) => {
          e?.preventDefault();
          saveAcaraMutation.mutate();
        }}
        onDiscardDraft={() => {
          acaraDraft.clearDraft();
          setAcaraForm(createEmptyAcaraForm());
        }}
      />

      {/* Sheet Edit Dokumen */}
      <DokumenFormSheet
        open={docSheetOpen}
        editingItem={editingDoc}
        form={docForm}
        setForm={setDocForm}
        acaraOptions={acaraOptions}
        allFolders={allFolders}
        kategoriOptions={kategoriOptions}
        divisiOptions={divisiOptionsFrom(sekbidNames, allDocs, docForm.divisi)}
        tahunOptions={tahunOptionsFrom(allDocs, docForm.tahun)}
        pendingFile={pendingFile}
        uploadPct={uploadPct}
        isSaving={saveDocMutation.isPending}
        draftRestored={docDraft.restored}
        draftSavedAt={docDraft.savedAt}
        draftFileCount={docDraft.restoredFileCount}
        onClose={() => {
          setDocSheetOpen(false);
          setPendingFile(null);
          setUploadPct(null);
        }}
        onSubmit={(e) => {
          e?.preventDefault();
          saveDocMutation.mutate();
        }}
        onPickFile={(f) => {
          if (!f) return;
          const err = validasiFileDokumen(f);
          if (err) toast.error(err);
          else setPendingFile(f);
        }}
        onClearPickedFile={() => setPendingFile(null)}
        onDiscardDraft={() => {
          docDraft.clearDraft();
          setPendingFile(null);
        }}
      />

      {/* Sheet Buat / Rename / Move Folder */}
      <DokumenFolderSheet
        open={folderSheetState.open}
        mode={folderSheetState.mode}
        editingFolder={folderSheetState.folder}
        acaraList={acaraList}
        allFolders={allFolders}
        defaultAcaraId={folderSheetState.defaultAcaraId}
        defaultParentId={folderSheetState.defaultParentId}
        isSaving={saveFolderMutation.isPending}
        onClose={() =>
          setFolderSheetState((prev) => ({ ...prev, open: false, folder: null }))
        }
        onSubmit={(p) => saveFolderMutation.mutate(p)}
      />

      {/* Sheet Bulk / Single Pindah */}
      <OsisSheet
        open={Boolean(bulkMoveTargets)}
        onOpenChange={(o) => {
          if (!o) setBulkMoveTargets(null);
        }}
        title={
          bulkMoveTargets && bulkMoveTargets.length > 1
            ? `Pindahkan ${bulkMoveTargets.length} item`
            : `Pindahkan "${bulkMoveTargets?.[0]?.nama || ""}"`
        }
        subtitle="Pilih acara dan folder tujuan. File di R2 tetap utuh."
        icon={FolderInput}
        iconTone="blue"
        size="compact"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBulkMoveTargets(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!bulkMoveTargets) return;
                const t = bulkMoveTargets;
                setBulkMoveTargets(null);
                void moveEntriesTo(t, {
                  type: bulkMoveFolderId
                    ? "folder"
                    : bulkMoveAcaraId
                      ? "acara"
                      : "umum-root",
                  acaraId: bulkMoveAcaraId,
                  folderId: bulkMoveFolderId,
                });
              }}
            >
              <Save className="h-4 w-4" />
              Pindahkan
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="driveMoveAcara">Acara / Ruang Tujuan</Label>
            <OsisDropdown
              id="driveMoveAcara"
              value={bulkMoveAcaraId ? String(bulkMoveAcaraId) : ""}
              onChange={(v) => {
                setBulkMoveAcaraId(v ? Number(v) || null : null);
                setBulkMoveFolderId(null);
              }}
              options={acaraOptions}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="driveMoveFolder">Folder Tujuan</Label>
            <OsisDropdown
              id="driveMoveFolder"
              value={bulkMoveFolderId ? String(bulkMoveFolderId) : ""}
              onChange={(v) => setBulkMoveFolderId(v ? Number(v) || null : null)}
              options={bulkMoveFolderOptions}
            />
          </div>
        </div>
      </OsisSheet>

      {/* Dialog Hapus Acara */}
      <ConfirmDialog
        open={Boolean(deleteAcaraTarget)}
        onOpenChange={(o) =>
          !o && !deleteAcaraMutation.isPending && setDeleteAcaraTarget(null)
        }
        title="Hapus Acara?"
        description={`Acara "${deleteAcaraTarget?.nama || ""}" akan dihapus permanen. Folder dan file di dalamnya tetap aman dan berpindah ke Drive.`}
        confirmLabel={
          deleteAcaraMutation.isPending ? "Menghapus..." : "Ya, Hapus"
        }
        variant="destructive"
        loading={deleteAcaraMutation.isPending}
        onConfirm={() => {
          if (deleteAcaraTarget) deleteAcaraMutation.mutate(deleteAcaraTarget);
        }}
      />

      {/* Dialog Hapus Permanen / Kosongkan Sampah */}
      <ConfirmDialog
        open={Boolean(permDeleteTarget)}
        onOpenChange={(o) =>
          !o && !permDeleteMutation.isPending && setPermDeleteTarget(null)
        }
        title={
          permDeleteTarget?.kind === "empty-trash"
            ? "Kosongkan Sampah?"
            : "Hapus Permanen?"
        }
        description={
          permDeleteTarget?.kind === "empty-trash"
            ? "Semua folder dan file di dalam Sampah beserta objeknya di Cloudflare R2 akan dihapus permanen dan tidak bisa dikembalikan."
            : permDeleteTarget?.kind === "folder"
              ? `Folder "${permDeleteTarget.folder.nama}"${permDeleteTarget.statsText ? ` beserta ${permDeleteTarget.statsText}` : ""} dan file di R2 akan dihapus permanen.`
              : `File "${permDeleteTarget?.doc.nama || ""}" dan objeknya di Cloudflare R2 akan dihapus permanen.`
        }
        confirmLabel={
          permDeleteMutation.isPending ? "Menghapus..." : "Hapus Permanen"
        }
        variant="destructive"
        loading={permDeleteMutation.isPending}
        onConfirm={() => permDeleteMutation.mutate()}
      />
    </div>
  );
}
