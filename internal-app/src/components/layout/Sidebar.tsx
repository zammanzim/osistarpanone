import * as React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  FolderPlus,
  Loader2,
  Palette,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Undo2,
  UserCircle,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useSidebarConfig } from "@/contexts/SidebarConfigContext";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { APP_CONFIG } from "@/lib/config";
import { DASHBOARD_ITEM, SIDEBAR_MODULES } from "@/lib/menu";
import { getFoto } from "@/lib/r2";
import { preloadRoute } from "@/lib/route-preload";
import {
  buildDefaultSidebarConfig,
  resolveSidebarConfig,
  sidebarConfigsEqual,
  slugifyId,
  type GlobalSidebarConfig,
  type ResolvedSidebarGroup,
  type ResolvedSidebarItem,
  type SidebarGroupConfig,
  type SidebarItemConfig,
} from "@/lib/sidebar-config";
import type { GroupToneId } from "@/lib/sidebar-icons";
import { cn, initialsName } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  SidebarEditList,
  type GroupDropTarget,
  type ItemDropTarget,
} from "./SidebarEditList";
import { SidebarFavoritesList } from "./SidebarFavoritesList";
import { SidebarGroupSheet } from "./SidebarGroupSheet";
import {
  SidebarItemSheet,
  type SidebarItemSheetValues,
} from "./SidebarItemSheet";

const SIDEBAR_SCROLL_KEY = "osis_internal_sidebar_scroll";
const MAX_UNDO_STEPS = 30;

function readSavedSidebarScroll(): number {
  try {
    const raw = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeSavedSidebarScroll(top: number) {
  try {
    sessionStorage.setItem(
      SIDEBAR_SCROLL_KEY,
      String(Math.max(0, Math.round(top))),
    );
  } catch {
    // Abaikan error storage
  }
}

function cloneConfig(cfg: GlobalSidebarConfig): GlobalSidebarConfig {
  return {
    v: 1,
    groups: cfg.groups.map((g) => ({ ...g })),
    items: cfg.items.map((i) => ({ ...i })),
    ...(cfg.defaultPins ? { defaultPins: [...cfg.defaultPins] } : {}),
  };
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type ConfirmActionState =
  | { type: "reset" }
  | { type: "discard"; closeMobileAfter?: boolean }
  | { type: "delete-item"; item: ResolvedSidebarItem }
  | { type: "delete-group"; group: ResolvedSidebarGroup; count: number }
  | null;

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, isSuper, isSimulasi, angkatanAktifObj } = useAuth();
  const {
    resolved,
    isSaving,
    migrationMissing,
    saveConfig,
    resetConfig,
  } = useSidebarConfig();
  const location = useLocation();

  const canEditSidebar = isSuper && !isSimulasi;

  const desktopSearchRef = React.useRef<HTMLInputElement>(null);
  const mobileSearchRef = React.useRef<HTMLInputElement>(null);
  const desktopNavRef = React.useRef<HTMLElement>(null);
  const mobileNavRef = React.useRef<HTMLElement>(null);
  const drawerPanelRef = React.useRef<HTMLDivElement>(null);
  const savedScrollTopRef = React.useRef<number>(readSavedSidebarScroll());

  const [query, setQuery] = React.useState("");
  const queryRef = React.useRef(query);
  queryRef.current = query;

  const [drawerRendered, setDrawerRendered] = React.useState(mobileOpen);
  const [drawerShown, setDrawerShown] = React.useState(false);

  // --- Inline Edit Mode State (khusus Super Admin) ---
  const [editMode, setEditMode] = React.useState(false);
  const [draft, setDraft] = React.useState<GlobalSidebarConfig | null>(null);
  const [undoStack, setUndoStack] = React.useState<GlobalSidebarConfig[]>([]);

  const [itemSheet, setItemSheet] = React.useState<{
    open: boolean;
    mode: "create" | "edit";
    item: ResolvedSidebarItem | null;
    defaultGroupId: string;
  }>({
    open: false,
    mode: "create",
    item: null,
    defaultGroupId: "utama",
  });

  const [groupSheet, setGroupSheet] = React.useState<{
    open: boolean;
    mode: "create" | "edit";
    group: SidebarGroupConfig | null;
    itemCount: number;
  }>({
    open: false,
    mode: "create",
    group: null,
    itemCount: 0,
  });

  const [confirmAction, setConfirmAction] =
    React.useState<ConfirmActionState>(null);

  // Keluar dari edit mode otomatis jika kehilangan hak Super Admin (mis. masuk Mode Uji)
  React.useEffect(() => {
    if (!canEditSidebar && editMode) {
      setEditMode(false);
      setDraft(null);
      setUndoStack([]);
    }
  }, [canEditSidebar, editMode]);

  const draftResolved = React.useMemo(
    () => (editMode && draft ? resolveSidebarConfig(draft) : resolved),
    [editMode, draft, resolved],
  );

  const isDirty = React.useMemo(() => {
    if (!editMode || !draft) return false;
    return !sidebarConfigsEqual(draftResolved.config, resolved.config);
  }, [editMode, draft, draftResolved.config, resolved.config]);

  const hiddenCount = React.useMemo(
    () => draftResolved.allItems.filter((i) => i.hidden).length,
    [draftResolved.allItems],
  );

  // Mount drawer saat dibuka, unmount setelah slide-out (240ms)
  React.useEffect(() => {
    if (mobileOpen) {
      setDrawerRendered(true);
      return;
    }
    const mobileNav = mobileNavRef.current;
    if (mobileNav && mobileNav.clientHeight > 0 && !queryRef.current.trim()) {
      savedScrollTopRef.current = mobileNav.scrollTop;
      writeSavedSidebarScroll(mobileNav.scrollTop);
    }
    setDrawerShown(false);
    const t = window.setTimeout(() => {
      setDrawerRendered(false);
    }, 240);
    return () => window.clearTimeout(t);
  }, [mobileOpen]);

  // Pulihkan posisi scroll sidebar desktop saat reload tab
  React.useLayoutEffect(() => {
    const nav = desktopNavRef.current;
    if (nav && savedScrollTopRef.current > 0) {
      nav.scrollTop = savedScrollTopRef.current;
    }
  }, []);

  // Pulihkan posisi scroll drawer mobile sebelum frame slide-in digambar
  React.useLayoutEffect(() => {
    if (!drawerRendered) return;
    const nav = mobileNavRef.current;
    if (nav && !query.trim() && savedScrollTopRef.current > 0) {
      nav.scrollTop = savedScrollTopRef.current;
    }
  }, [drawerRendered, query]);

  // Trigger slide-in setelah DOM drawer benar-benar ter-mount di offscreen (-100%)
  React.useEffect(() => {
    if (!drawerRendered || !mobileOpen) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      if (drawerPanelRef.current)
        void drawerPanelRef.current.getBoundingClientRect();
      raf2 = requestAnimationFrame(() => {
        setDrawerShown(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [drawerRendered, mobileOpen]);

  const handleRequestCancelEdit = React.useCallback(
    (closeMobileAfter = false) => {
      if (isDirty) {
        setConfirmAction({ type: "discard", closeMobileAfter });
        return;
      }
      setEditMode(false);
      setDraft(null);
      setUndoStack([]);
      if (closeMobileAfter) onCloseMobile();
    },
    [isDirty, onCloseMobile],
  );

  const handleCloseDrawerSafe = React.useCallback(() => {
    if (editMode) {
      handleRequestCancelEdit(true);
      return;
    }
    onCloseMobile();
  }, [editMode, handleRequestCancelEdit, onCloseMobile]);

  // Tutup drawer dengan tombol Back HP / browser
  useOverlayBackClose(mobileOpen, handleCloseDrawerSafe);

  // Escape tutup drawer mobile atau keluar edit mode (jika tidak ada sheet/dialog terbuka)
  React.useEffect(() => {
    if (!mobileOpen && !editMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (itemSheet.open || groupSheet.open || confirmAction !== null) return;
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"], .osis-sheet.open',
        )
      ) {
        return;
      }
      if (editMode) {
        e.preventDefault();
        handleRequestCancelEdit(false);
      } else if (mobileOpen) {
        onCloseMobile();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    mobileOpen,
    editMode,
    itemSheet.open,
    groupSheet.open,
    confirmAction,
    handleRequestCancelEdit,
    onCloseMobile,
  ]);

  const {
    menuFavorit: pins,
    sidebar: sidebarPrefs,
    setMenuFavorit,
    toggleMenuFavorit,
    setSidebarPrefs,
  } = usePreferences();

  const closedGroups = sidebarPrefs.closedGroups || [];

  // Shortcut "/" fokus search & "[" toggle rail desktop
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (editMode) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "/") {
        if (collapsed && !mobileOpen) return;
        e.preventDefault();
        if (mobileOpen) mobileSearchRef.current?.focus();
        else desktopSearchRef.current?.focus();
      } else if (e.key === "[" && window.innerWidth >= 1024) {
        e.preventDefault();
        onToggleCollapse();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [collapsed, mobileOpen, editMode, onToggleCollapse]);

  // Tutup drawer mobile saat pindah halaman (kecuali sedang Edit Mode)
  React.useEffect(() => {
    if (!editMode) onCloseMobile();
  }, [location.pathname, editMode, onCloseMobile]);

  function togglePin(id: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleMenuFavorit(id, { prepend: true });
  }

  function toggleGroup(groupKey: string) {
    const next = closedGroups.includes(groupKey)
      ? closedGroups.filter((x) => x !== groupKey)
      : [...closedGroups, groupKey];
    setSidebarPrefs({ closedGroups: next });
  }

  // --- Aksi Edit Mode ---
  function enterEditMode() {
    if (!canEditSidebar) return;
    setQuery("");
    setDraft(cloneConfig(resolved.config));
    setUndoStack([]);
    setEditMode(true);
  }

  const pushDraft = React.useCallback((next: GlobalSidebarConfig) => {
    setDraft((prev) => {
      if (prev) {
        setUndoStack((stack) => [...stack.slice(-(MAX_UNDO_STEPS - 1)), prev]);
      }
      return next;
    });
  }, []);

  function handleUndo() {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setDraft(previous);
      return stack.slice(0, -1);
    });
  }

  const handleMoveItem = React.useCallback(
    (itemId: string, target: ItemDropTarget) => {
      if (!draft) return;
      const base = cloneConfig(draft);
      const fromIdx = base.items.findIndex((x) => x.id === itemId);
      if (fromIdx < 0) return;

      const [moved] = base.items.splice(fromIdx, 1);
      const oldGroup = base.groups.find((g) => g.id === moved.groupId);
      const nextGroup = base.groups.find((g) => g.id === target.groupId);
      if (!nextGroup) return;

      const builtinBase =
        moved.kind === "builtin"
          ? SIDEBAR_MODULES.find((m) => m.id === moved.id)
          : undefined;
      const lockedSuper = Boolean(builtinBase?.superOnly);

      moved.groupId = nextGroup.id;
      if (nextGroup.superOnly) {
        moved.superOnly = true;
      } else if (oldGroup?.superOnly && !lockedSuper) {
        delete moved.superOnly;
      }

      if (target.targetItemId) {
        const targetIdx = base.items.findIndex(
          (x) => x.id === target.targetItemId,
        );
        if (targetIdx >= 0) {
          const insertAt =
            target.position === "before" ? targetIdx : targetIdx + 1;
          base.items.splice(insertAt, 0, moved);
        } else {
          base.items.push(moved);
        }
      } else if (target.position === "start") {
        const firstIdx = base.items.findIndex(
          (x) => x.groupId === nextGroup.id,
        );
        if (firstIdx >= 0) base.items.splice(firstIdx, 0, moved);
        else base.items.push(moved);
      } else {
        let lastIdx = -1;
        for (let i = 0; i < base.items.length; i++) {
          if (base.items[i].groupId === nextGroup.id) lastIdx = i;
        }
        if (lastIdx >= 0) base.items.splice(lastIdx + 1, 0, moved);
        else base.items.push(moved);
      }

      if (!sidebarConfigsEqual(base, draft)) {
        pushDraft(base);
      }
    },
    [draft, pushDraft],
  );

  const handleMoveGroup = React.useCallback(
    (groupId: string, target: GroupDropTarget) => {
      if (!draft) return;
      const base = cloneConfig(draft);
      const fromIdx = base.groups.findIndex((g) => g.id === groupId);
      if (fromIdx < 0) return;

      const [moved] = base.groups.splice(fromIdx, 1);
      const targetIdx = base.groups.findIndex(
        (g) => g.id === target.targetGroupId,
      );
      if (targetIdx < 0) return;

      const insertAt =
        target.position === "before" ? targetIdx : targetIdx + 1;
      base.groups.splice(insertAt, 0, moved);

      if (!sidebarConfigsEqual(base, draft)) {
        pushDraft(base);
      }
    },
    [draft, pushDraft],
  );

  const handleToggleHidden = React.useCallback(
    (itemId: string) => {
      if (!draft) return;
      const base = cloneConfig(draft);
      const hit = base.items.find((x) => x.id === itemId);
      if (!hit) return;
      if (hit.hidden) delete hit.hidden;
      else hit.hidden = true;
      pushDraft(base);
    },
    [draft, pushDraft],
  );

  function handleOpenCreateItem(groupId?: string) {
    const fallbackGrp =
      groupId || draftResolved.groups[0]?.id || "utama";
    setItemSheet({
      open: true,
      mode: "create",
      item: null,
      defaultGroupId: fallbackGrp,
    });
  }

  function handleOpenEditItem(item: ResolvedSidebarItem) {
    setItemSheet({
      open: true,
      mode: "edit",
      item,
      defaultGroupId: item.groupId,
    });
  }

  function handleSubmitItem(values: SidebarItemSheetValues) {
    if (!draft) return;
    const base = cloneConfig(draft);

    if (itemSheet.mode === "create") {
      if (base.items.length >= 60) {
        toast.error("Maksimal 60 menu di sidebar.");
        return;
      }
      const taken = new Set(base.items.map((x) => x.id));
      const newId = slugifyId("c", values.label, taken);
      const newItem: SidebarItemConfig = {
        id: newId,
        kind: "custom",
        groupId: values.groupId,
        label: values.label,
        description: values.description || undefined,
        icon: values.icon,
        path: values.path,
        external: Boolean(values.external),
        ...(values.hidden ? { hidden: true } : {}),
        ...(values.superOnly ? { superOnly: true } : {}),
      };

      let lastIdx = -1;
      for (let i = 0; i < base.items.length; i++) {
        if (base.items[i].groupId === values.groupId) lastIdx = i;
      }
      if (lastIdx >= 0) base.items.splice(lastIdx + 1, 0, newItem);
      else base.items.push(newItem);

      pushDraft(base);
      toast.success(`Menu "${values.label}" ditambahkan ke draf.`);
      return;
    }

    const editing = itemSheet.item;
    if (!editing) return;
    const idx = base.items.findIndex((x) => x.id === editing.id);
    if (idx < 0) return;

    const prevItem = base.items[idx];
    const groupChanged = prevItem.groupId !== values.groupId;

    const updated: SidebarItemConfig =
      prevItem.kind === "builtin"
        ? {
            id: prevItem.id,
            kind: "builtin",
            groupId: values.groupId,
            ...(values.label !== editing.defaultLabel
              ? { label: values.label }
              : {}),
            ...(values.description &&
            values.description !==
              (SIDEBAR_MODULES.find((m) => m.id === editing.id)?.description ||
                "")
              ? { description: values.description }
              : {}),
            ...(values.icon !== editing.defaultIconKey
              ? { icon: values.icon }
              : {}),
            ...(values.hidden ? { hidden: true } : {}),
            ...(values.superOnly || editing.lockedSuper
              ? { superOnly: true }
              : {}),
          }
        : {
            id: prevItem.id,
            kind: "custom",
            groupId: values.groupId,
            label: values.label,
            description: values.description || undefined,
            icon: values.icon,
            path: values.path || prevItem.path,
            external: Boolean(values.external),
            ...(values.hidden ? { hidden: true } : {}),
            ...(values.superOnly ? { superOnly: true } : {}),
          };

    if (groupChanged) {
      base.items.splice(idx, 1);
      let lastIdx = -1;
      for (let i = 0; i < base.items.length; i++) {
        if (base.items[i].groupId === values.groupId) lastIdx = i;
      }
      if (lastIdx >= 0) base.items.splice(lastIdx + 1, 0, updated);
      else base.items.push(updated);
    } else {
      base.items[idx] = updated;
    }

    pushDraft(base);
  }

  function handleOpenCreateGroup() {
    setGroupSheet({
      open: true,
      mode: "create",
      group: null,
      itemCount: 0,
    });
  }

  function handleOpenEditGroup(group: ResolvedSidebarGroup) {
    const rawGroup = draft?.groups.find((g) => g.id === group.id) || {
      id: group.id,
      name: group.name,
      icon: group.iconKey,
      tone: group.tone,
      superOnly: group.superOnly,
    };
    const count = draftResolved.allItems.filter(
      (i) => i.groupId === group.id,
    ).length;
    setGroupSheet({
      open: true,
      mode: "edit",
      group: rawGroup,
      itemCount: count,
    });
  }

  function handleSubmitGroup(values: {
    name: string;
    icon: string;
    tone: GroupToneId;
    superOnly: boolean;
  }) {
    if (!draft) return;
    const base = cloneConfig(draft);

    if (groupSheet.mode === "create") {
      if (base.groups.length >= 20) {
        toast.error("Maksimal 20 grup di sidebar.");
        return;
      }
      const taken = new Set(base.groups.map((g) => g.id));
      const newGroup: SidebarGroupConfig = {
        id: slugifyId("g", values.name, taken),
        name: values.name,
        icon: values.icon,
        tone: values.tone,
        superOnly: values.superOnly,
      };
      // Sisipkan sebelum grup Super Admin jika grup biasa
      const superIdx = !values.superOnly
        ? base.groups.findIndex((g) => g.superOnly)
        : -1;
      if (superIdx >= 0) base.groups.splice(superIdx, 0, newGroup);
      else base.groups.push(newGroup);

      pushDraft(base);
      toast.success(`Grup "${values.name}" ditambahkan ke draf.`);
      return;
    }

    const editing = groupSheet.group;
    if (!editing) return;
    const gIdx = base.groups.findIndex((g) => g.id === editing.id);
    if (gIdx < 0) return;

    const wasSuper = Boolean(base.groups[gIdx].superOnly);
    base.groups[gIdx] = {
      ...base.groups[gIdx],
      name: values.name,
      icon: values.icon,
      tone: values.tone,
      superOnly: values.superOnly,
    };

    if (wasSuper !== values.superOnly) {
      for (const it of base.items) {
        if (it.groupId !== editing.id) continue;
        const locked =
          it.kind === "builtin" &&
          Boolean(SIDEBAR_MODULES.find((m) => m.id === it.id)?.superOnly);
        if (values.superOnly) {
          it.superOnly = true;
        } else if (!locked) {
          delete it.superOnly;
        }
      }
    }

    pushDraft(base);
  }

  async function handleSaveEdit() {
    if (!draft || isSaving) return;
    if (!isDirty) {
      setEditMode(false);
      setDraft(null);
      setUndoStack([]);
      return;
    }

    const cleanDraft = resolveSidebarConfig(draft).config;
    const defaultCfg = buildDefaultSidebarConfig();

    try {
      if (sidebarConfigsEqual(cleanDraft, defaultCfg)) {
        await resetConfig();
        toast.success("Sidebar dikembalikan ke susunan bawaan untuk semua pengurus.");
      } else {
        await saveConfig(cleanDraft);
        toast.success("Susunan sidebar disimpan untuk semua pengurus!");
      }
      setEditMode(false);
      setDraft(null);
      setUndoStack([]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan konfigurasi sidebar.",
      );
    }
  }

  function handleConfirmDialogAction() {
    if (!confirmAction) return;

    if (confirmAction.type === "discard") {
      const shouldCloseMobile = Boolean(confirmAction.closeMobileAfter);
      setConfirmAction(null);
      setEditMode(false);
      setDraft(null);
      setUndoStack([]);
      if (shouldCloseMobile) onCloseMobile();
      toast.info("Perubahan sidebar dibatalkan.");
      return;
    }

    if (confirmAction.type === "reset") {
      setConfirmAction(null);
      pushDraft(buildDefaultSidebarConfig());
      toast.info('Susunan bawaan diterapkan ke draf — klik "Simpan" untuk menerbitkan.');
      return;
    }

    if (confirmAction.type === "delete-item" && draft) {
      const targetId = confirmAction.item.id;
      const targetLabel = confirmAction.item.label;
      const base = cloneConfig(draft);
      base.items = base.items.filter((x) => x.id !== targetId);
      if (base.defaultPins) {
        base.defaultPins = base.defaultPins.filter((id) => id !== targetId);
      }
      setConfirmAction(null);
      pushDraft(base);
      toast.info(`Menu "${targetLabel}" dihapus dari draf.`);
      return;
    }

    if (confirmAction.type === "delete-group" && draft) {
      const targetGroupId = confirmAction.group.id;
      const targetGroupName = confirmAction.group.name;
      const base = cloneConfig(draft);
      const remaining = base.groups.filter((g) => g.id !== targetGroupId);
      if (remaining.length === 0) {
        setConfirmAction(null);
        toast.error("Minimal harus ada 1 grup di sidebar.");
        return;
      }
      const fallbackId = remaining[0].id;
      base.groups = remaining;
      for (const item of base.items) {
        if (item.groupId === targetGroupId) {
          item.groupId = fallbackId;
        }
      }
      setConfirmAction(null);
      pushDraft(base);
      toast.info(
        confirmAction.count > 0
          ? `Grup "${targetGroupName}" dihapus — ${confirmAction.count} menu dipindahkan ke ${remaining[0].name}.`
          : `Grup "${targetGroupName}" dihapus dari draf.`,
      );
    }
  }

  // --- Normal Mode Computed Lists ---
  const visibleModules = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return resolved.visibleItems.filter((item) => {
      if (item.superOnly && !isSuper) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
      );
    });
  }, [resolved.visibleItems, query, isSuper]);

  const pinnedModules = React.useMemo(() => {
    if (query.trim()) return [];
    const byId = new Map(resolved.visibleItems.map((m) => [m.id, m]));
    return pins
      .map((id) => byId.get(id))
      .filter((m): m is ResolvedSidebarItem =>
        Boolean(m && (!m.superOnly || isSuper)),
      );
  }, [pins, query, isSuper, resolved.visibleItems]);

  const renderNormalNavLink = (
    item: ResolvedSidebarItem,
    isRailView: boolean,
    showPinAction = true,
  ) => {
    const Icon = item.icon;
    const isPinned = pins.includes(item.id);

    const buildInner = (isActive: boolean) => (
      <>
        <span
          className={cn(
            "grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border-[1.5px] transition-colors",
            isRailView && "border-transparent bg-transparent",
            !isRailView && isActive
              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
              : !isRailView
                ? "border-transparent text-[var(--gray)] group-hover:text-[var(--red)]"
                : isActive
                  ? "text-white"
                  : "text-[var(--gray)] group-hover:text-[var(--red)]",
          )}
        >
          <Icon className="h-[16px] w-[16px]" strokeWidth={2.4} />
        </span>
        {!isRailView && (
          <>
            <span className="truncate flex-1">{item.label}</span>
            {item.external && (
              <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
            )}
            {showPinAction && item.id !== "index" && (
              <button
                type="button"
                onClick={(e) => togglePin(item.id, e)}
                title={isPinned ? "Lepas pin favorit" : "Pin ke favorit"}
                aria-label={isPinned ? "Lepas pin favorit" : "Pin ke favorit"}
                className={cn(
                  "rounded-md p-1 opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer",
                  isPinned && "opacity-75",
                )}
              >
                {isPinned ? (
                  <PinOff className="h-3.5 w-3.5" />
                ) : (
                  <Pin className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </>
        )}
      </>
    );

    const linkEl = item.external ? (
      <a
        key={item.id}
        href={item.path}
        target="_blank"
        rel="noreferrer"
        className={cn(
          "group relative flex items-center gap-2.5 rounded-[12px] border-2 border-transparent px-2.5 py-2 text-[0.84rem] font-bold text-[var(--ink)] transition-all duration-150 hover:bg-[var(--paper-2)] active:translate-x-[1px] active:translate-y-[1px]",
          isRailView && "justify-center px-0 h-[42px] w-[42px] mx-auto",
        )}
      >
        {buildInner(false)}
      </a>
    ) : (
      <NavLink
        key={item.id}
        to={item.path}
        end={item.path === "/"}
        onMouseEnter={() => preloadRoute(item.path)}
        onFocus={() => preloadRoute(item.path)}
        onTouchStart={() => preloadRoute(item.path)}
        className={({ isActive }) =>
          cn(
            "group relative flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-[0.84rem] font-bold transition-all duration-150",
            isRailView && "justify-center px-0 h-[42px] w-[42px] mx-auto",
            isActive
              ? "bg-[var(--red)] text-white font-extrabold border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)]"
              : "text-[var(--ink)] border-2 border-transparent hover:bg-[var(--paper-2)] active:translate-x-[1px] active:translate-y-[1px]",
          )
        }
      >
        {({ isActive }) => buildInner(isActive)}
      </NavLink>
    );

    if (isRailView) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      );
    }

    return linkEl;
  };

  const dashboardItemResolved: ResolvedSidebarItem = React.useMemo(
    () => ({
      id: DASHBOARD_ITEM.id,
      kind: "builtin",
      path: DASHBOARD_ITEM.path,
      label: DASHBOARD_ITEM.label,
      defaultLabel: DASHBOARD_ITEM.label,
      description: DASHBOARD_ITEM.description,
      iconKey: "layout-grid",
      defaultIconKey: "layout-grid",
      icon: DASHBOARD_ITEM.icon,
      groupId: "",
      group: "",
      groupTone: "red",
      superOnly: false,
      lockedSuper: false,
      external: false,
      hidden: false,
    }),
    [],
  );

  const renderAside = (isMobileDrawer: boolean) => {
    const isRailView = !isMobileDrawer && collapsed && !editMode;
    const navRef = isMobileDrawer ? mobileNavRef : desktopNavRef;
    const searchRef = isMobileDrawer ? mobileSearchRef : desktopSearchRef;

    return (
      <aside
        data-osis-sidebar="1"
        className={cn(
          "flex h-full flex-col bg-[var(--surface)] border-r-[3px] border-[var(--bd)] transition-[width] duration-200 ease-out",
          editMode
            ? isMobileDrawer
              ? "w-[308px] max-w-[92vw]"
              : "w-[316px]"
            : isRailView
              ? "w-[72px]"
              : "w-[280px]",
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-16 lg:h-[76.4px] shrink-0 items-center gap-2.5 border-b-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5",
            isRailView && "justify-center px-2",
          )}
        >
          {!isRailView && (
            <Link
              to="/"
              onClick={(e) => {
                if (editMode) e.preventDefault();
              }}
              className="flex items-center gap-2.5 min-w-0 flex-1"
              title="OSIS TARPAN ONE Internal"
            >
              <img
                src="/logo.png"
                alt="Logo OSIS TARPAN ONE"
                className="h-10 w-10 shrink-0 object-contain"
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[0.92rem] font-black tracking-[-0.02em] text-[var(--ink)]">
                  OSIS TARPAN ONE
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                  <span className="text-[0.58rem] font-extrabold uppercase tracking-[0.09em] text-[var(--red)] whitespace-nowrap">
                    {editMode ? "Edit Sidebar" : "Internal"}
                  </span>
                  {angkatanAktifObj?.nama && !editMode && (
                    <span className="truncate max-w-[106px] rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.5 text-[0.55rem] font-black text-[var(--on-yellow)] leading-none">
                      {angkatanAktifObj.nama}
                    </span>
                  )}
                  {editMode && (
                    <span className="rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--red)] px-1.5 py-0.5 text-[0.55rem] font-black uppercase text-white leading-none">
                      Global
                    </span>
                  )}
                </div>
              </div>
            </Link>
          )}

          {/* Desktop Collapse Rail Button (sembunyi saat Edit Mode) */}
          {!isMobileDrawer && !editMode && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? "Lebarkan Sidebar [" : "Kecilkan Sidebar ["}
              aria-label={collapsed ? "Lebarkan Sidebar" : "Kecilkan Sidebar"}
              className={cn(
                "hidden lg:grid shrink-0 place-items-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] hover:shadow-[2.5px_2.5px_0_var(--sh)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer",
                isRailView ? "h-[38px] w-[38px]" : "h-8 w-8",
              )}
            >
              {collapsed ? (
                <ChevronsRight className="h-4 w-4" strokeWidth={2.5} />
              ) : (
                <ChevronsLeft className="h-4 w-4" strokeWidth={2.5} />
              )}
            </button>
          )}

          {isMobileDrawer && (
            <button
              type="button"
              onClick={handleCloseDrawerSafe}
              aria-label="Tutup menu"
              className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Mode Normal: Quick Search | Mode Edit: Toolbar Tambah Menu/Grup & Undo */}
        {editMode ? (
          <div className="shrink-0 space-y-2 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
                Seret grip · klik item untuk edit
              </span>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Batalkan aksi terakhir (Undo)"
                className="inline-flex items-center gap-1 rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] transition-all hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] disabled:opacity-40 disabled:shadow-none cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="h-3 w-3" strokeWidth={2.5} />
                <span>Undo</span>
                {undoStack.length > 0 && (
                  <span className="tabular opacity-75">
                    ({undoStack.length})
                  </span>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleOpenCreateItem()}
                className="osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-1.5 text-xs font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.8} />
                <span>Tambah Menu</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCreateGroup}
                className="osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--paper-2)] cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>Tambah Grup</span>
              </button>
            </div>

            {hiddenCount > 0 && (
              <div className="flex items-center justify-between text-[10.5px] font-bold text-[var(--gray)]">
                <span>
                  {hiddenCount} menu disembunyikan (klik ikon mata untuk
                  munculkan lagi)
                </span>
              </div>
            )}

            {migrationMissing && (
              <div className="flex items-start gap-1.5 rounded-[10px] border-[1.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2.5 py-1.5 text-[10.5px] font-bold text-[var(--tone-amber-fg)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Jalankan <code>migrasi-internal-sidebar.sql</code> di Supabase
                  sebelum menyimpan.
                </span>
              </div>
            )}
          </div>
        ) : (
          !isRailView && (
            <div className="px-3 pt-2.5 pb-1.5">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--gray)]" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari modul..."
                  className="h-9 w-full rounded-[11px] border-2 border-[var(--line)] bg-[var(--paper-2)] pl-8 pr-8 text-xs font-bold text-[var(--ink)] placeholder:text-[var(--gray)] transition-all focus:border-[var(--bd)] focus:bg-[var(--surface)] focus:shadow-[2px_2px_0_var(--sh)] focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 grid h-5 w-5 place-items-center rounded-md bg-[var(--ink)]/10 text-[var(--ink)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute right-2.5 rounded-md border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-black text-[var(--gray)]">
                    /
                  </kbd>
                )}
              </div>
            </div>
          )
        )}

        {/* Navigation List */}
        <nav
          ref={navRef}
          data-osis-side-nav="1"
          onScroll={(e) => {
            if (editMode || query.trim() || e.currentTarget.clientHeight <= 0)
              return;
            savedScrollTopRef.current = e.currentTarget.scrollTop;
            writeSavedSidebarScroll(e.currentTarget.scrollTop);
          }}
          className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5"
        >
          {editMode ? (
            <SidebarEditList
              navRef={navRef}
              groups={draftResolved.groups}
              items={draftResolved.allItems}
              onMoveItem={handleMoveItem}
              onMoveGroup={handleMoveGroup}
              onEditItem={handleOpenEditItem}
              onToggleHidden={handleToggleHidden}
              onAddItemToGroup={handleOpenCreateItem}
              onEditGroup={handleOpenEditGroup}
            />
          ) : (
            <>
              {/* Dashboard Utama (selalu di atas) */}
              <div>
                {renderNormalNavLink(dashboardItemResolved, isRailView, false)}
              </div>

              {/* Pin Favorit (bisa drag & drop urutan per user) */}
              {!isRailView && pinnedModules.length > 0 && (
                <SidebarFavoritesList
                  items={pinnedModules}
                  onUnpin={togglePin}
                  onReorder={setMenuFavorit}
                />
              )}

              {/* Grouped Modules dengan Smooth Accordion */}
              {resolved.groups.map((group) => {
                if (group.superOnly && !isSuper) return null;
                const items = visibleModules.filter(
                  (m) => m.groupId === group.id,
                );
                if (items.length === 0) return null;
                const isClosed =
                  !query.trim() &&
                  (closedGroups.includes(group.id) ||
                    closedGroups.includes(group.name));
                const GroupIcon = group.icon;

                return (
                  <div key={group.id} className="space-y-1">
                    {!isRailView ? (
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        aria-expanded={!isClosed}
                        className="flex w-full items-center justify-between rounded-[9px] px-2 py-1 text-left transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
                      >
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                            group.badgeClass,
                          )}
                        >
                          <GroupIcon className="h-3 w-3" />
                          {group.name}
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-3.5 w-3.5 text-[var(--gray)] transition-transform duration-200",
                            isClosed && "-rotate-90",
                          )}
                        />
                      </button>
                    ) : (
                      <div className="mx-auto my-1.5 h-[2px] w-6 rounded-full bg-[var(--line)]" />
                    )}

                    <div
                      className={cn(
                        "osis-side-group-body",
                        !isRailView && isClosed && "is-closed",
                      )}
                    >
                      <div className="osis-side-group-inner space-y-0.5 pb-1">
                        {items.map((item) =>
                          renderNormalNavLink(item, isRailView, true),
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {!isRailView && visibleModules.length === 0 && (
                <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] p-4 text-center text-xs font-bold text-[var(--gray)]">
                  Modul &ldquo;{query}&rdquo; tidak ditemukan.
                </div>
              )}
            </>
          )}
        </nav>

        {/* Bottom Dock: Mode Edit (Simpan/Batal/Reset) atau User Dock Normal */}
        <div className="shrink-0 border-t-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-2.5">
          {editMode ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: "reset" })}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--gray)] transition-colors hover:text-[var(--red)] cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
                  <span>Reset Bawaan</span>
                </button>
                {isDirty ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10px] font-black text-[var(--on-yellow)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
                    Belum disimpan
                  </span>
                ) : (
                  <span className="text-[10.5px] font-bold text-[var(--gray)]">
                    Belum ada perubahan
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleRequestCancelEdit(false)}
                  disabled={isSaving}
                  className="osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-2 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--paper-2)] cursor-pointer disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.6} />
                  <span>Batal</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveEdit()}
                  disabled={isSaving}
                  className="osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--red)] px-2.5 py-2 text-xs font-black text-white shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--red-dark)] cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" strokeWidth={2.5} />
                  )}
                  <span>{isSaving ? "Menyimpan..." : "Simpan"}</span>
                </button>
              </div>
            </div>
          ) : isRailView ? (
            <div className="flex flex-col items-center gap-2">
              {canEditSidebar && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={enterEditMode}
                      aria-label="Atur Menu Sidebar"
                      className="grid h-10 w-10 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                    >
                      <SlidersHorizontal
                        className="h-4 w-4"
                        strokeWidth={2.5}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    Atur Menu Sidebar (Global)
                  </TooltipContent>
                </Tooltip>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <NavLink
                    to="/tema"
                    onMouseEnter={() => preloadRoute("/tema")}
                    onFocus={() => preloadRoute("/tema")}
                    className={({ isActive }) =>
                      cn(
                        "grid h-10 w-10 place-items-center rounded-[12px] border-2 transition-all",
                        isActive
                          ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                          : "border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                      )
                    }
                  >
                    <Palette className="h-4 w-4" strokeWidth={2.5} />
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right">
                  Tema &amp; Tampilan
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Link to="/profil">
                    <Avatar className="h-10 w-10">
                      {user?.foto && (
                        <AvatarImage
                          src={getFoto(user.foto)}
                          alt={user.nama}
                        />
                      )}
                      <AvatarFallback>
                        {initialsName(user?.nama)}
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {user?.nama || "Profil Saya"}
                </TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                to="/profil"
                onMouseEnter={() => preloadRoute("/profil")}
                onFocus={() => preloadRoute("/profil")}
                className="osis-top-ctrl flex items-center gap-2.5 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] p-2 shadow-[2.5px_2.5px_0_var(--sh)] hover:bg-[var(--paper-2)]"
              >
                <Avatar className="h-9 w-9">
                  {user?.foto && (
                    <AvatarImage src={getFoto(user.foto)} alt={user.nama} />
                  )}
                  <AvatarFallback>{initialsName(user?.nama)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="truncate text-xs font-black text-[var(--ink)]">
                    {user?.nama || user?.username}
                  </div>
                  <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                    {user?.jabatan || "Pengurus OSIS"}
                  </div>
                </div>
                <UserCircle className="h-4 w-4 shrink-0 text-[var(--gray)]" />
              </Link>

              <div className="grid grid-cols-2 gap-1.5">
                <NavLink
                  to="/tema"
                  onMouseEnter={() => preloadRoute("/tema")}
                  onFocus={() => preloadRoute("/tema")}
                  className={({ isActive }) =>
                    cn(
                      "osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] px-2 py-1.5 text-[11px] font-extrabold shadow-[1.5px_1.5px_0_var(--sh)]",
                      isActive
                        ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                    )
                  }
                >
                  <Palette className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                  <span className="truncate">Tema</span>
                </NavLink>

                <a
                  href={APP_CONFIG.PUBLIC_SITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2 py-1.5 text-[11px] font-extrabold text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                >
                  <span className="truncate">Publik</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>

              {canEditSidebar && (
                <button
                  type="button"
                  onClick={enterEditMode}
                  className="osis-top-ctrl flex w-full items-center justify-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-black text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                >
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 shrink-0 text-[var(--red)]"
                    strokeWidth={2.5}
                  />
                  <span>Atur Menu Sidebar</span>
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <div className="hidden lg:block lg:sticky lg:top-0 lg:h-screen lg:shrink-0">
        {renderAside(false)}
      </div>

      {/* Mobile Drawer Overlay dengan animasi slide-in & slide-out */}
      {drawerRendered && (
        <div
          className={cn(
            "osis-drawer-wrap fixed inset-0 z-50 flex lg:hidden",
            drawerShown && "open",
          )}
        >
          <div
            className="osis-drawer-bg fixed inset-0 bg-[rgba(15,10,11,0.58)]"
            onClick={handleCloseDrawerSafe}
          />
          <div
            ref={drawerPanelRef}
            className="osis-drawer-panel relative z-10 h-full"
          >
            {renderAside(true)}
          </div>
        </div>
      )}

      {/* Sheet Tambah / Edit Menu */}
      {editMode && (
        <SidebarItemSheet
          open={itemSheet.open}
          onOpenChange={(open) => setItemSheet((s) => ({ ...s, open }))}
          mode={itemSheet.mode}
          item={itemSheet.item}
          defaultGroupId={itemSheet.defaultGroupId}
          groups={draftResolved.groups}
          onSubmit={handleSubmitItem}
          onDelete={
            itemSheet.item && itemSheet.item.kind === "custom"
              ? () =>
                  setConfirmAction({
                    type: "delete-item",
                    item: itemSheet.item!,
                  })
              : undefined
          }
        />
      )}

      {/* Sheet Tambah / Edit Grup */}
      {editMode && (
        <SidebarGroupSheet
          open={groupSheet.open}
          onOpenChange={(open) => setGroupSheet((s) => ({ ...s, open }))}
          mode={groupSheet.mode}
          group={groupSheet.group}
          canDelete={(draft?.groups.length || 0) > 1}
          itemCount={groupSheet.itemCount}
          existingNames={(draft?.groups || []).map((g) => g.name)}
          onSubmit={handleSubmitGroup}
          onDelete={
            groupSheet.group
              ? () => {
                  const resGroup = draftResolved.groups.find(
                    (g) => g.id === groupSheet.group?.id,
                  );
                  if (resGroup) {
                    setConfirmAction({
                      type: "delete-group",
                      group: resGroup,
                      count: groupSheet.itemCount,
                    });
                  }
                }
              : undefined
          }
        />
      )}

      {/* Dialog Konfirmasi */}
      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction?.type === "reset"
            ? "Reset Sidebar ke Bawaan?"
            : confirmAction?.type === "discard"
              ? "Buang Perubahan?"
              : confirmAction?.type === "delete-item"
                ? `Hapus Menu "${confirmAction.item.label}"?`
                : confirmAction?.type === "delete-group"
                  ? `Hapus Grup "${confirmAction.group.name}"?`
                  : ""
        }
        description={
          confirmAction?.type === "reset"
            ? "Seluruh susunan grup, rename, menu tersembunyi, dan menu custom di draf akan dikembalikan ke susunan bawaan."
            : confirmAction?.type === "discard"
              ? "Ada perubahan sidebar yang belum disimpan. Keluar sekarang akan membatalkan perubahan tersebut."
              : confirmAction?.type === "delete-item"
                ? "Menu custom ini akan dihapus dari draf sidebar."
                : confirmAction?.type === "delete-group"
                  ? confirmAction.count > 0
                    ? `Grup ini masih berisi ${confirmAction.count} menu. Semua menu di dalamnya akan dipindahkan ke grup pertama yang tersisa.`
                    : "Grup kosong ini akan dihapus dari draf sidebar."
                  : ""
        }
        confirmLabel={
          confirmAction?.type === "reset"
            ? "Ya, Reset Draf"
            : confirmAction?.type === "discard"
              ? "Ya, Buang"
              : "Ya, Hapus"
        }
        variant={confirmAction?.type === "reset" ? "yellow" : "destructive"}
        onConfirm={handleConfirmDialogAction}
      />
    </>
  );
}
