import { type LucideIcon } from "lucide-react";
import {
  ABOUT_ITEM,
  DASHBOARD_ITEM,
  DEFAULT_PINS,
  MAX_PINS,
  PROFIL_ITEM,
  SIDEBAR_MODULES,
  TEMA_ITEM,
  type MenuGroupName,
  type MenuItemDef,
} from "./menu";
import {
  BUILTIN_MODULE_ICON_KEYS,
  getGroupTone,
  getSidebarIcon,
  type GroupToneId,
} from "./sidebar-icons";

export interface SidebarGroupConfig {
  id: string;
  name: string;
  icon: string;
  tone: GroupToneId;
  superOnly?: boolean;
}

export interface SidebarItemConfig {
  id: string;
  kind: "builtin" | "custom";
  groupId: string;
  label?: string;
  description?: string;
  icon?: string;
  path?: string;
  external?: boolean;
  hidden?: boolean;
  superOnly?: boolean;
}

export interface GlobalSidebarConfig {
  v: 1;
  groups: SidebarGroupConfig[];
  items: SidebarItemConfig[];
  defaultPins?: string[];
}

export interface ResolvedSidebarGroup {
  id: string;
  name: string;
  iconKey: string;
  icon: LucideIcon;
  tone: GroupToneId;
  accentColor: string;
  badgeClass: string;
  iconToneClass: string;
  superOnly: boolean;
}

export interface ResolvedSidebarItem {
  id: string;
  kind: "builtin" | "custom";
  path: string;
  label: string;
  defaultLabel: string;
  description: string;
  iconKey: string;
  defaultIconKey: string;
  icon: LucideIcon;
  groupId: string;
  group: string;
  groupTone: GroupToneId;
  permission?: string;
  superOnly: boolean;
  lockedSuper: boolean;
  external: boolean;
  hidden: boolean;
}

export interface ResolvedSidebarData {
  config: GlobalSidebarConfig;
  groups: ResolvedSidebarGroup[];
  allItems: ResolvedSidebarItem[];
  visibleItems: ResolvedSidebarItem[];
  defaultPins: string[];
  isCustomized: boolean;
}

export const DEFAULT_GROUP_CONFIGS: SidebarGroupConfig[] = [
  { id: "utama", name: "Utama", icon: "compass", tone: "red", superOnly: false },
  {
    id: "proker-media",
    name: "Proker & Media",
    icon: "rocket",
    tone: "orange",
    superOnly: false,
  },
  {
    id: "rekrutmen-tes",
    name: "Rekrutmen & Tes",
    icon: "clipboard-check",
    tone: "purple",
    superOnly: false,
  },
  {
    id: "sekretaris",
    name: "Sekretaris",
    icon: "folder-open",
    tone: "blue",
    superOnly: false,
  },
  {
    id: "bendahara",
    name: "Bendahara",
    icon: "coins",
    tone: "green",
    superOnly: false,
  },
  {
    id: "super-admin",
    name: "Super Admin",
    icon: "crown",
    tone: "ink",
    superOnly: true,
  },
];

const GROUP_NAME_TO_DEFAULT_ID: Record<MenuGroupName, string> = {
  Utama: "utama",
  "Proker & Media": "proker-media",
  "Rekrutmen & Tes": "rekrutmen-tes",
  Sekretaris: "sekretaris",
  Bendahara: "bendahara",
  "Super Admin": "super-admin",
};

export const OPTIONAL_BUILTIN_MODULES: MenuItemDef[] = [
  PROFIL_ITEM,
  TEMA_ITEM,
  ABOUT_ITEM,
];

export const ALL_BUILTIN_MODULES: MenuItemDef[] = [
  ...SIDEBAR_MODULES,
  ...OPTIONAL_BUILTIN_MODULES,
];

const BUILTIN_BY_ID = new Map<string, MenuItemDef>(
  ALL_BUILTIN_MODULES.map((m) => [m.id, m]),
);

export function findBuiltinModuleById(
  id: string | null | undefined,
): MenuItemDef | undefined {
  if (!id) return undefined;
  return BUILTIN_BY_ID.get(id.trim().toLowerCase());
}

const STATIC_EXTRA_MODULES: ResolvedSidebarItem[] = [
  DASHBOARD_ITEM,
  ...OPTIONAL_BUILTIN_MODULES,
].map((m) => {
  const iconKey = BUILTIN_MODULE_ICON_KEYS[m.id] || "layout-grid";
  return {
    id: m.id,
    kind: "builtin",
    path: m.path,
    label: m.label,
    defaultLabel: m.label,
    description: m.description,
    iconKey,
    defaultIconKey: iconKey,
    icon: m.icon,
    groupId: "",
    group: "",
    groupTone: "red",
    superOnly: false,
    lockedSuper: false,
    external: false,
    hidden: false,
  };
});

export function buildDefaultSidebarConfig(): GlobalSidebarConfig {
  return {
    v: 1,
    groups: DEFAULT_GROUP_CONFIGS.map((g) => ({ ...g })),
    items: SIDEBAR_MODULES.map((m) => ({
      id: m.id,
      kind: "builtin",
      groupId: m.group ? GROUP_NAME_TO_DEFAULT_ID[m.group] || "utama" : "utama",
      superOnly: Boolean(m.superOnly) || undefined,
    })),
    defaultPins: [...DEFAULT_PINS],
  };
}

export function isValidSidebarId(id: string): boolean {
  return /^[a-z0-9-]{1,32}$/.test(id);
}

export function isSafeCustomPath(raw: string): boolean {
  const val = String(raw || "").trim();
  if (!val || val.length > 300) return false;
  if (/\s/.test(val)) return false;
  if (val.startsWith("//")) return false;
  return val.startsWith("/") || /^https?:\/\//i.test(val);
}

export function normalizeCustomPath(raw: string): {
  path: string;
  external: boolean;
} | null {
  const val = String(raw || "").trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) {
    return isSafeCustomPath(val) ? { path: val, external: true } : null;
  }
  const withSlash = val.startsWith("/") ? val : `/${val}`;
  return isSafeCustomPath(withSlash)
    ? { path: withSlash, external: false }
    : null;
}

export function slugifyId(prefix: string, label: string, taken: Set<string>): string {
  const baseSlug = String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 18);
  const suffix = Math.random().toString(36).slice(2, 6);
  let candidate = `${prefix}-${baseSlug || "item"}-${suffix}`
    .replace(/-+/g, "-")
    .slice(0, 32)
    .replace(/-+$/, "");
  while (!isValidSidebarId(candidate) || taken.has(candidate)) {
    candidate = `${prefix}-${Math.random().toString(36).slice(2, 10)}`.slice(
      0,
      32,
    );
  }
  return candidate;
}

export function isRawConfigNonEmpty(
  raw: unknown,
): raw is Partial<GlobalSidebarConfig> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return Array.isArray(obj.groups) && obj.groups.length > 0 && Array.isArray(obj.items) && obj.items.length > 0;
}

export function resolveSidebarConfig(
  raw: GlobalSidebarConfig | Record<string, unknown> | null | undefined,
): ResolvedSidebarData {
  const isCustomized = isRawConfigNonEmpty(raw);
  const source: GlobalSidebarConfig = isCustomized
    ? (raw as GlobalSidebarConfig)
    : buildDefaultSidebarConfig();

  // 1. Sanitasi & resolve grup
  const groupSeen = new Set<string>();
  const cleanGroups: SidebarGroupConfig[] = [];
  for (const g of source.groups || []) {
    if (!g || typeof g !== "object") continue;
    const id = String(g.id || "").trim().toLowerCase();
    const name = String(g.name || "").trim().slice(0, 40);
    if (!isValidSidebarId(id) || !name || groupSeen.has(id)) continue;
    groupSeen.add(id);
    const toneDef = getGroupTone(g.tone);
    cleanGroups.push({
      id,
      name,
      icon: String(g.icon || "layers").trim().toLowerCase() || "layers",
      tone: toneDef.id,
      superOnly: Boolean(g.superOnly),
    });
  }

  if (cleanGroups.length === 0) {
    for (const def of DEFAULT_GROUP_CONFIGS) {
      groupSeen.add(def.id);
      cleanGroups.push({ ...def });
    }
  }

  const resolvedGroups: ResolvedSidebarGroup[] = cleanGroups.map((g) => {
    const toneDef = getGroupTone(g.tone);
    return {
      id: g.id,
      name: g.name,
      iconKey: g.icon,
      icon: getSidebarIcon(g.icon),
      tone: toneDef.id,
      accentColor: toneDef.accentColor,
      badgeClass: toneDef.badgeClass,
      iconToneClass: toneDef.iconToneClass,
      superOnly: Boolean(g.superOnly),
    };
  });

  const groupMap = new Map<string, ResolvedSidebarGroup>(
    resolvedGroups.map((g) => [g.id, g]),
  );
  const fallbackGroupId = pickDefaultSidebarGroupId(resolvedGroups);

  // 2. Sanitasi & resolve item (builtin + custom)
  const itemSeen = new Set<string>();
  const cleanItems: SidebarItemConfig[] = [];
  const resolvedAllItems: ResolvedSidebarItem[] = [];

  for (const rawItem of source.items || []) {
    if (!rawItem || typeof rawItem !== "object") continue;
    const id = String(rawItem.id || "").trim().toLowerCase();
    if (!isValidSidebarId(id) || itemSeen.has(id)) continue;

    const kind = rawItem.kind === "custom" ? "custom" : "builtin";
    const groupId = groupMap.has(String(rawItem.groupId || "").trim().toLowerCase())
      ? String(rawItem.groupId || "").trim().toLowerCase()
      : fallbackGroupId;
    const grp = groupMap.get(groupId)!;

    if (kind === "builtin") {
      const base = BUILTIN_BY_ID.get(id);
      if (!base) continue;

      const defaultIconKey = BUILTIN_MODULE_ICON_KEYS[base.id] || "layout-grid";
      const overrideLabel = String(rawItem.label || "").trim().slice(0, 48);
      const overrideDesc = String(rawItem.description || "").trim().slice(0, 140);
      const overrideIcon = String(rawItem.icon || "").trim().toLowerCase();
      const label = overrideLabel || base.label;
      const description = overrideDesc || base.description;
      const iconKey = overrideIcon || defaultIconKey;
      const lockedSuper = Boolean(base.superOnly);
      const superOnly = lockedSuper || grp.superOnly || Boolean(rawItem.superOnly);
      const hidden = Boolean(rawItem.hidden);

      itemSeen.add(id);
      cleanItems.push({
        id,
        kind: "builtin",
        groupId,
        ...(overrideLabel && overrideLabel !== base.label
          ? { label: overrideLabel }
          : {}),
        ...(overrideDesc && overrideDesc !== base.description
          ? { description: overrideDesc }
          : {}),
        ...(overrideIcon && overrideIcon !== defaultIconKey
          ? { icon: overrideIcon }
          : {}),
        ...(hidden ? { hidden: true } : {}),
        ...(superOnly ? { superOnly: true } : {}),
      });

      resolvedAllItems.push({
        id,
        kind: "builtin",
        path: base.path,
        label,
        defaultLabel: base.label,
        description,
        iconKey,
        defaultIconKey,
        icon: getSidebarIcon(iconKey, base.icon),
        groupId,
        group: grp.name,
        groupTone: grp.tone,
        permission: base.permission,
        superOnly,
        lockedSuper,
        external: false,
        hidden,
      });
    } else {
      const label = String(rawItem.label || "").trim().slice(0, 48);
      const normPath = normalizeCustomPath(String(rawItem.path || ""));
      if (!label || !normPath) continue;

      const iconKey =
        String(rawItem.icon || "").trim().toLowerCase() ||
        (normPath.external ? "external-link" : "link-2");
      const description =
        String(rawItem.description || "").trim().slice(0, 140) ||
        (normPath.external ? normPath.path : `Pintasan ke ${normPath.path}`);
      const superOnly = grp.superOnly || Boolean(rawItem.superOnly);
      const hidden = Boolean(rawItem.hidden);
      const external = normPath.external || Boolean(rawItem.external);

      itemSeen.add(id);
      cleanItems.push({
        id,
        kind: "custom",
        groupId,
        label,
        description: String(rawItem.description || "").trim().slice(0, 140) || undefined,
        icon: iconKey,
        path: normPath.path,
        external,
        ...(hidden ? { hidden: true } : {}),
        ...(superOnly ? { superOnly: true } : {}),
      });

      resolvedAllItems.push({
        id,
        kind: "custom",
        path: normPath.path,
        label,
        defaultLabel: label,
        description,
        iconKey,
        defaultIconKey: iconKey,
        icon: getSidebarIcon(iconKey),
        groupId,
        group: grp.name,
        groupTone: grp.tone,
        superOnly,
        lockedSuper: false,
        external,
        hidden,
      });
    }
  }

  // 3. Jika belum dikustomisasi (masih bawaan), pastikan semua modul bawaan terisi
  if (!isCustomized) {
    for (const base of SIDEBAR_MODULES) {
      if (itemSeen.has(base.id)) continue;
      const preferredGroupId = base.group
        ? GROUP_NAME_TO_DEFAULT_ID[base.group] || fallbackGroupId
        : fallbackGroupId;
      const groupId = groupMap.has(preferredGroupId)
        ? preferredGroupId
        : fallbackGroupId;
      const grp = groupMap.get(groupId)!;
      const defaultIconKey = BUILTIN_MODULE_ICON_KEYS[base.id] || "layout-grid";
      const lockedSuper = Boolean(base.superOnly);
      const superOnly = lockedSuper || grp.superOnly;

      itemSeen.add(base.id);
      cleanItems.push({
        id: base.id,
        kind: "builtin",
        groupId,
        ...(superOnly ? { superOnly: true } : {}),
      });

      resolvedAllItems.push({
        id: base.id,
        kind: "builtin",
        path: base.path,
        label: base.label,
        defaultLabel: base.label,
        description: base.description,
        iconKey: defaultIconKey,
        defaultIconKey,
        icon: base.icon,
        groupId,
        group: grp.name,
        groupTone: grp.tone,
        permission: base.permission,
        superOnly,
        lockedSuper,
        external: false,
        hidden: false,
      });
    }
  }

  // 4. Default pins (seed bawaan)
  const validVisibleIds = new Set(
    resolvedAllItems.filter((i) => !i.hidden).map((i) => i.id),
  );
  const rawPins = Array.isArray(source.defaultPins)
    ? source.defaultPins
    : DEFAULT_PINS;
  const defaultPins: string[] = [];
  for (const p of rawPins) {
    const id = String(p || "").trim().toLowerCase();
    if (id && validVisibleIds.has(id) && !defaultPins.includes(id)) {
      defaultPins.push(id);
      if (defaultPins.length >= MAX_PINS) break;
    }
  }

  const normalizedConfig: GlobalSidebarConfig = {
    v: 1,
    groups: cleanGroups,
    items: cleanItems,
    ...(defaultPins.length > 0 ? { defaultPins } : {}),
  };

  return {
    config: normalizedConfig,
    groups: resolvedGroups,
    allItems: resolvedAllItems,
    visibleItems: resolvedAllItems.filter((i) => !i.hidden),
    defaultPins: defaultPins.length > 0 ? defaultPins : [...DEFAULT_PINS],
    isCustomized,
  };
}

export function getMissingBuiltinModules(
  items: SidebarItemConfig[],
): MenuItemDef[] {
  const existing = new Set(items.map((i) => i.id.trim().toLowerCase()));
  return ALL_BUILTIN_MODULES.filter((m) => !existing.has(m.id));
}

export function pickDefaultSidebarGroupId(
  groups: Array<{ id: string; name?: string; superOnly?: boolean }>,
  preferred?: string | null,
): string {
  if (preferred && groups.some((g) => g.id === preferred)) return preferred;
  const utama = groups.find(
    (g) => g.id === "utama" || (g.name || "").trim().toLowerCase() === "utama",
  );
  if (utama) return utama.id;
  const nonSuper = groups.find((g) => !g.superOnly);
  return nonSuper?.id || groups[0]?.id || "utama";
}

export function findResolvedModuleByPath(
  allItems: ResolvedSidebarItem[],
  pathname: string,
): ResolvedSidebarItem | undefined {
  const clean = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  const matchExact = (p: string) => p === clean;
  const matchPrefix = (p: string) => p !== "/" && clean.startsWith(`${p}/`);

  // Prioritaskan modul di sidebar agar rename/ikon/grup hasil kustomisasi ikut tampil di Header
  const inSidebarExact =
    allItems.find((m) => m.kind === "builtin" && matchExact(m.path)) ||
    allItems.find(
      (m) => !m.external && matchExact(m.path.split("?")[0].split("#")[0]),
    );
  if (inSidebarExact) return inSidebarExact;

  const staticExact = STATIC_EXTRA_MODULES.find((m) => matchExact(m.path));
  if (staticExact) return staticExact;

  const inSidebarPrefix =
    allItems
      .filter((m) => m.kind === "builtin" && matchPrefix(m.path))
      .sort((a, b) => b.path.length - a.path.length)[0] ||
    allItems
      .filter(
        (m) => !m.external && matchPrefix(m.path.split("?")[0].split("#")[0]),
      )
      .sort((a, b) => b.path.length - a.path.length)[0];
  if (inSidebarPrefix) return inSidebarPrefix;

  const staticPrefix = STATIC_EXTRA_MODULES.find((m) => matchPrefix(m.path));
  if (staticPrefix) return staticPrefix;

  const fallback =
    SIDEBAR_MODULES.find((m) => matchExact(m.path)) ||
    SIDEBAR_MODULES.filter((m) => matchPrefix(m.path)).sort(
      (a, b) => b.path.length - a.path.length,
    )[0];
  if (!fallback) return undefined;
  const iconKey = BUILTIN_MODULE_ICON_KEYS[fallback.id] || "layout-grid";
  return {
    id: fallback.id,
    kind: "builtin",
    path: fallback.path,
    label: fallback.label,
    defaultLabel: fallback.label,
    description: fallback.description,
    iconKey,
    defaultIconKey: iconKey,
    icon: fallback.icon,
    groupId: fallback.group ? GROUP_NAME_TO_DEFAULT_ID[fallback.group] || "" : "",
    group: fallback.group || "",
    groupTone: "slate",
    permission: fallback.permission,
    superOnly: Boolean(fallback.superOnly),
    lockedSuper: Boolean(fallback.superOnly),
    external: false,
    hidden: false,
  };
}

export function sidebarConfigsEqual(
  a: GlobalSidebarConfig,
  b: GlobalSidebarConfig,
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
