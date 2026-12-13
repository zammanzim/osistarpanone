import * as React from "react";
import {
  Crown,
  ExternalLink,
  EyeOff,
  Globe,
  LayoutGrid,
  Link2,
  PenSquare,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { SIDEBAR_MODULES, type MenuItemDef } from "@/lib/menu";
import {
  SIDEBAR_ICON_LIST,
  getSidebarIcon,
} from "@/lib/sidebar-icons";
import {
  normalizeCustomPath,
  type ResolvedSidebarGroup,
  type ResolvedSidebarItem,
} from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const QUICK_INTERNAL_PATHS = [
  { label: "Dashboard", path: "/" },
  { label: "Kalender", path: "/kalender" },
  { label: "Agenda", path: "/agenda" },
  { label: "Keuangan", path: "/keuangan" },
  { label: "Uang Kas", path: "/uang-kas" },
  { label: "Absen QR", path: "/absensi-qr" },
  { label: "Profil", path: "/profil" },
  { label: "Tema", path: "/tema" },
];

export interface SidebarItemSheetValues {
  label: string;
  description: string;
  groupId: string;
  icon: string;
  path?: string;
  external?: boolean;
  hidden: boolean;
  superOnly: boolean;
}

export interface SidebarItemSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  item: ResolvedSidebarItem | null;
  defaultGroupId: string;
  groups: ResolvedSidebarGroup[];
  canDelete?: boolean;
  missingBuiltins?: MenuItemDef[];
  onSubmit: (values: SidebarItemSheetValues) => void;
  onRestoreBuiltin?: (mod: MenuItemDef, groupId: string) => void;
  onDelete?: () => void;
}

export function SidebarItemSheet({
  open,
  onOpenChange,
  mode,
  item,
  defaultGroupId,
  groups,
  canDelete = true,
  missingBuiltins = [],
  onSubmit,
  onRestoreBuiltin,
  onDelete,
}: SidebarItemSheetProps) {
  const isBuiltin = mode === "edit" && item?.kind === "builtin";
  const lockedSuper = Boolean(isBuiltin && item?.lockedSuper);

  const [linkMode, setLinkMode] = React.useState<
    "external" | "internal" | "restore"
  >("external");
  const [label, setLabel] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [pathVal, setPathVal] = React.useState("");
  const [groupId, setGroupId] = React.useState(defaultGroupId);
  const [iconKey, setIconKey] = React.useState("external-link");
  const [openNewTab, setOpenNewTab] = React.useState(true);
  const [hidden, setHidden] = React.useState(false);
  const [superOnly, setSuperOnly] = React.useState(false);
  const [iconSearch, setIconSearch] = React.useState("");

  const prevOpenRef = React.useRef(open);

  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      if (mode === "edit" && item) {
        const isExtUrl = /^https?:\/\//i.test(item.path);
        setLinkMode(isExtUrl ? "external" : "internal");
        setLabel(item.label);
        setDescription(item.description);
        setPathVal(item.path);
        setGroupId(item.groupId || groups[0]?.id || "utama");
        setIconKey(item.iconKey || "link-2");
        setOpenNewTab(item.external || isExtUrl);
        setHidden(item.hidden);
        setSuperOnly(item.superOnly);
      } else {
        const fallbackGrp = defaultGroupId || groups[0]?.id || "utama";
        const grpObj = groups.find((g) => g.id === fallbackGrp);
        setLinkMode("external");
        setLabel("");
        setDescription("");
        setPathVal("https://");
        setGroupId(fallbackGrp);
        setIconKey("globe");
        setOpenNewTab(true);
        setHidden(false);
        setSuperOnly(Boolean(grpObj?.superOnly));
      }
      setIconSearch("");
    }
    prevOpenRef.current = open;
  }, [open, mode, item, defaultGroupId, groups]);

  const filteredIcons = React.useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return SIDEBAR_ICON_LIST;
    return SIDEBAR_ICON_LIST.filter(
      (ic) =>
        ic.label.toLowerCase().includes(q) ||
        ic.key.toLowerCase().includes(q) ||
        ic.keywords.toLowerCase().includes(q),
    );
  }, [iconSearch]);

  const selectedGroup = groups.find((g) => g.id === groupId) || groups[0];
  const PreviewIcon = getSidebarIcon(iconKey);
  const builtinBase = isBuiltin
    ? SIDEBAR_MODULES.find((m) => m.id === item?.id)
    : null;

  const hasMissingBuiltins = mode === "create" && missingBuiltins.length > 0;

  function handleSwitchLinkMode(next: "external" | "internal" | "restore") {
    setLinkMode(next);
    if (next === "external") {
      if (!/^https?:\/\//i.test(pathVal)) setPathVal("https://");
      setOpenNewTab(true);
      if (iconKey === "link-2") setIconKey("globe");
    } else if (next === "internal") {
      if (/^https?:\/\//i.test(pathVal) || !pathVal.trim()) setPathVal("/");
      setOpenNewTab(false);
      if (iconKey === "globe" || iconKey === "external-link") {
        setIconKey("link-2");
      }
    }
  }

  function handleResetBuiltinFields() {
    if (!item || !builtinBase) return;
    setLabel(item.defaultLabel);
    setDescription(builtinBase.description);
    setIconKey(item.defaultIconKey);
    setHidden(false);
    setSuperOnly(item.lockedSuper);
    toast.info("Field item dikembalikan ke bawaan (klik Terapkan untuk menyimpan).");
  }

  function handleSave(e?: React.FormEvent) {
    e?.preventDefault();
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      toast.error("Nama menu wajib diisi.");
      return;
    }

    if (!isBuiltin) {
      const norm = normalizeCustomPath(pathVal);
      if (!norm) {
        toast.error(
          linkMode === "external"
            ? "URL eksternal harus diawali https:// atau http:// tanpa spasi."
            : "Path internal harus diawali / tanpa spasi (cth: /agenda).",
        );
        return;
      }
      if (linkMode === "external" && /^https?:\/\/$/i.test(norm.path)) {
        toast.error("Lengkapi alamat URL tujuan dulu.");
        return;
      }
      onSubmit({
        label: cleanLabel.slice(0, 48),
        description: description.trim().slice(0, 140),
        groupId: groupId || groups[0]?.id || "utama",
        icon: iconKey,
        path: norm.path,
        external: norm.external || openNewTab,
        hidden,
        superOnly: Boolean(selectedGroup?.superOnly) || superOnly,
      });
      onOpenChange(false);
      return;
    }

    onSubmit({
      label: cleanLabel.slice(0, 48),
      description: description.trim().slice(0, 140),
      groupId: groupId || groups[0]?.id || "utama",
      icon: iconKey,
      hidden,
      superOnly: lockedSuper || Boolean(selectedGroup?.superOnly) || superOnly,
    });
    onOpenChange(false);
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        mode === "create"
          ? "Tambah Menu Sidebar"
          : isBuiltin
            ? `Edit Modul · ${item?.defaultLabel}`
            : "Edit Menu Custom"
      }
      subtitle={
        mode === "create"
          ? "Tambah link eksternal, pintasan internal, atau kembalikan modul bawaan yang terhapus."
          : isBuiltin
            ? "Rename nama tampilan, ganti ikon, pindahkan grup, sembunyikan, atau hapus dari sidebar."
            : "Ubah nama, tautan, ikon, atau grup menu custom ini."
      }
      icon={mode === "create" ? Plus : PenSquare}
      iconTone={mode === "create" ? "red" : "yellow"}
      badge={isBuiltin ? "Bawaan" : mode === "create" ? "Baru" : "Custom"}
      badgeTone={isBuiltin ? "info" : mode === "create" ? "new" : "edit"}
      onSubmitShortcut={linkMode === "restore" ? undefined : () => handleSave()}
      footer={
        <>
          {mode === "edit" && onDelete && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!canDelete}
              title={
                canDelete
                  ? "Hapus menu ini dari sidebar"
                  : "Minimal harus ada 1 menu di sidebar"
              }
              onClick={() => {
                onOpenChange(false);
                onDelete();
              }}
              className="mr-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Menu</span>
            </Button>
          )}
          {isBuiltin && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetBuiltinFields}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Item</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {linkMode === "restore" ? "Tutup" : "Batal"}
          </Button>
          {linkMode !== "restore" && (
            <Button type="button" onClick={() => handleSave()}>
              <Save className="h-4 w-4" />
              <span>{mode === "create" ? "Tambah Menu" : "Terapkan"}</span>
            </Button>
          )}
        </>
      }
    >
      <form onSubmit={handleSave} className="space-y-5">
        {/* Live Preview Row (sembunyikan di tab kembalikan modul bawaan) */}
        {linkMode !== "restore" && (
          <div className="flex items-center gap-2.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2.5 shadow-[2px_2px_0_var(--sh)]">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
              <PreviewIcon className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-black text-[var(--ink)]">
                  {label.trim() || "Nama Menu"}
                </span>
                {!isBuiltin && (linkMode === "external" || openNewTab) && (
                  <ExternalLink className="h-3 w-3 shrink-0 text-[var(--gray)]" />
                )}
              </div>
              <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                {selectedGroup?.name || "Grup"} ·{" "}
                {isBuiltin ? item?.path : pathVal.trim() || "/tujuan"}
              </div>
            </div>
            {hidden && (
              <span className="rounded-full border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-black uppercase text-[var(--gray)]">
                Tersembunyi
              </span>
            )}
          </div>
        )}

        {/* Tipe Menu (khusus create / custom) */}
        {!isBuiltin && (
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
              Jenis Menu
            </div>
            <div
              className={cn(
                "grid gap-2",
                hasMissingBuiltins ? "grid-cols-3" : "grid-cols-2",
              )}
            >
              <button
                type="button"
                onClick={() => handleSwitchLinkMode("external")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[12px] border-2 px-2.5 py-2.5 text-xs font-black transition-all cursor-pointer",
                  linkMode === "external"
                    ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2.5px_2.5px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                )}
              >
                <Globe className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Link Luar</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchLinkMode("internal")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[12px] border-2 px-2.5 py-2.5 text-xs font-black transition-all cursor-pointer",
                  linkMode === "internal"
                    ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2.5px_2.5px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                )}
              >
                <Link2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Pintasan</span>
              </button>
              {hasMissingBuiltins && (
                <button
                  type="button"
                  onClick={() => handleSwitchLinkMode("restore")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-[12px] border-2 px-2.5 py-2.5 text-xs font-black transition-all cursor-pointer",
                    linkMode === "restore"
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Bawaan ({missingBuiltins.length})
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab Kembalikan Modul Bawaan yang Terhapus */}
        {linkMode === "restore" && hasMissingBuiltins ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sidebarRestoreGroup"
                className="text-xs font-black uppercase tracking-wider text-[var(--ink)]"
              >
                Masukkan ke Grup
              </label>
              <OsisDropdown
                id="sidebarRestoreGroup"
                value={groupId}
                onChange={setGroupId}
                options={groups.map((g) => ({
                  value: g.id,
                  label: g.superOnly ? `${g.name} (Super Admin)` : g.name,
                }))}
                searchable={false}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                Modul Bawaan yang Tersedia ({missingBuiltins.length})
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {missingBuiltins.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        onRestoreBuiltin?.(
                          mod,
                          groupId || groups[0]?.id || "utama",
                        );
                        onOpenChange(false);
                      }}
                      className="flex items-center gap-2.5 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-2.5 text-left shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)]">
                        <Icon className="h-4 w-4" strokeWidth={2.4} />
                      </span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate text-xs font-black">
                          {mod.label}
                        </div>
                        <div className="truncate text-[10.5px] font-semibold opacity-70">
                          {mod.path}
                        </div>
                      </div>
                      <Plus className="h-4 w-4 shrink-0" strokeWidth={2.6} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
        {/* Nama Menu + Grup */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sidebarItemLabel"
              className="text-xs font-black uppercase tracking-wider text-[var(--ink)]"
            >
              Nama Menu
            </label>
            <Input
              id="sidebarItemLabel"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                isBuiltin ? item?.defaultLabel : "cth: Google Drive OSIS"
              }
              maxLength={48}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sidebarItemGroup"
              className="text-xs font-black uppercase tracking-wider text-[var(--ink)]"
            >
              Grup Sidebar
            </label>
            <OsisDropdown
              id="sidebarItemGroup"
              value={groupId}
              onChange={(val) => {
                setGroupId(val);
                const g = groups.find((x) => x.id === val);
                if (g?.superOnly) setSuperOnly(true);
              }}
              options={groups.map((g) => ({
                value: g.id,
                label: g.superOnly ? `${g.name} (Super Admin)` : g.name,
              }))}
              searchable={false}
            />
          </div>
        </div>

        {/* URL / Path (khusus custom) */}
        {!isBuiltin && (
          <div className="space-y-2">
            <label
              htmlFor="sidebarItemPath"
              className="text-xs font-black uppercase tracking-wider text-[var(--ink)]"
            >
              {linkMode === "external" ? "URL Tujuan" : "Path Internal"}
            </label>
            <Input
              id="sidebarItemPath"
              value={pathVal}
              onChange={(e) => setPathVal(e.target.value)}
              placeholder={
                linkMode === "external"
                  ? "https://drive.google.com/..."
                  : "/agenda atau /keuangan"
              }
              maxLength={300}
            />
            {linkMode === "internal" && (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_INTERNAL_PATHS.map((preset) => (
                  <button
                    key={preset.path}
                    type="button"
                    onClick={() => {
                      setPathVal(preset.path);
                      if (!label.trim()) setLabel(preset.label);
                    }}
                    className="rounded-full border-[1.5px] border-[var(--line)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink)] transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                  >
                    {preset.path}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Deskripsi */}
        <div className="space-y-1.5">
          <label
            htmlFor="sidebarItemDesc"
            className="text-xs font-black uppercase tracking-wider text-[var(--ink)]"
          >
            Deskripsi Singkat{" "}
            <span className="font-semibold normal-case text-[var(--gray)]">
              (opsional, tampil di kartu Dashboard)
            </span>
          </label>
          <Input
            id="sidebarItemDesc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Keterangan singkat fungsi menu ini..."
            maxLength={140}
          />
        </div>

        {/* Opsi Visibilitas */}
        <div className="space-y-2.5">
          {!isBuiltin && linkMode === "internal" && (
            <div className="flex items-center justify-between gap-3 rounded-[13px] border-2 border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <ExternalLink className="h-4 w-4 shrink-0 text-[var(--gray)]" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-[var(--ink)]">
                    Buka di Tab Baru
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    Cocok jika pintasan membuka halaman terpisah.
                  </div>
                </div>
              </div>
              <Switch checked={openNewTab} onCheckedChange={setOpenNewTab} />
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-[13px] border-2 border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <EyeOff className="h-4 w-4 shrink-0 text-[var(--gray)]" />
              <div className="min-w-0">
                <div className="text-xs font-black text-[var(--ink)]">
                  Sembunyikan dari Sidebar
                </div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  Tetap bisa dimunculkan lagi kapan saja lewat Mode Edit.
                </div>
              </div>
            </div>
            <Switch checked={hidden} onCheckedChange={setHidden} />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[13px] border-2 border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Crown className="h-4 w-4 shrink-0 text-[var(--red)]" />
              <div className="min-w-0">
                <div className="text-xs font-black text-[var(--ink)]">
                  Khusus Super Admin
                </div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  {lockedSuper
                    ? "Modul ini terkunci hanya untuk Super Admin."
                    : selectedGroup?.superOnly
                      ? "Otomatis aktif karena berada di grup Super Admin."
                      : "Hanya tampil di sidebar akun Super Admin."}
                </div>
              </div>
            </div>
            <Switch
              checked={lockedSuper || Boolean(selectedGroup?.superOnly) || superOnly}
              disabled={lockedSuper || Boolean(selectedGroup?.superOnly)}
              onCheckedChange={setSuperOnly}
            />
          </div>
        </div>

        {/* Icon Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
              Pilih Ikon
            </span>
            <span className="text-[11px] font-bold text-[var(--gray)]">
              {filteredIcons.length} ikon
            </span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--gray)]" />
            <Input
              value={iconSearch}
              onChange={(e) => setIconSearch(e.target.value)}
              placeholder="Cari ikon (cth: drive, kalender, bintang, link...)"
              data-no-enter-submit="1"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <div className="grid max-h-[190px] grid-cols-6 gap-1.5 overflow-y-auto rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-2 sm:grid-cols-8">
            {filteredIcons.map((entry) => {
              const Icon = entry.icon;
              const selected = iconKey === entry.key;
              return (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => setIconKey(entry.key)}
                  title={entry.label}
                  aria-label={entry.label}
                  className={cn(
                    "grid h-9 w-full place-items-center rounded-[10px] border-2 transition-all cursor-pointer",
                    selected
                      ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]"
                      : "border-transparent bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.3} />
                </button>
              );
            })}
            {filteredIcons.length === 0 && (
              <div className="col-span-full py-4 text-center text-xs font-bold text-[var(--gray)]">
                Ikon tidak ditemukan.
              </div>
            )}
          </div>
        </div>
          </>
        )}
      </form>
    </OsisSheet>
  );
}
