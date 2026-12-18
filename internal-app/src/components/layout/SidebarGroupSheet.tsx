import * as React from "react";
import {
  Check,
  Crown,
  FolderPlus,
  Layers,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  GROUP_TONES,
  SIDEBAR_ICON_LIST,
  getGroupTone,
  getSidebarIcon,
  type GroupToneId,
} from "@/lib/sidebar-icons";
import type { SidebarGroupConfig } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export interface SidebarGroupSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  group: SidebarGroupConfig | null;
  canDelete: boolean;
  itemCount: number;
  existingNames: string[];
  onSubmit: (values: {
    name: string;
    icon: string;
    tone: GroupToneId;
    superOnly: boolean;
  }) => void;
  onDelete?: () => void;
}

export function SidebarGroupSheet({
  open,
  onOpenChange,
  mode,
  group,
  canDelete,
  itemCount,
  existingNames,
  onSubmit,
  onDelete,
}: SidebarGroupSheetProps) {
  const [name, setName] = React.useState("");
  const [iconKey, setIconKey] = React.useState("layers");
  const [tone, setTone] = React.useState<GroupToneId>("blue");
  const [superOnly, setSuperOnly] = React.useState(false);
  const [iconSearch, setIconSearch] = React.useState("");
  const prevOpenRef = React.useRef(open);

  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      if (mode === "edit" && group) {
        setName(group.name);
        setIconKey(group.icon || "layers");
        setTone(group.tone || "slate");
        setSuperOnly(Boolean(group.superOnly));
      } else {
        setName("");
        setIconKey("layers");
        setTone("teal");
        setSuperOnly(false);
      }
      setIconSearch("");
    }
    prevOpenRef.current = open;
  }, [open, mode, group]);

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

  const PreviewIcon = getSidebarIcon(iconKey);
  const toneDef = getGroupTone(tone);

  function handleSave(e?: React.FormEvent) {
    e?.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error("Nama grup wajib diisi.");
      return;
    }
    const lower = cleanName.toLowerCase();
    const currentLower =
      mode === "edit" && group ? group.name.trim().toLowerCase() : "";
    if (
      lower !== currentLower &&
      existingNames.some((n) => n.trim().toLowerCase() === lower)
    ) {
      toast.error(`Grup "${cleanName}" sudah ada.`);
      return;
    }

    onSubmit({
      name: cleanName.slice(0, 40),
      icon: iconKey,
      tone,
      superOnly,
    });
    onOpenChange(false);
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "edit" ? "Edit Grup Menu" : "Tambah Grup Baru"}
      subtitle={
        mode === "edit"
          ? "Ubah nama, ikon, warna badge, atau akses grup ini."
          : "Buat kategori pemisah baru untuk mengelompokkan menu di sidebar."
      }
      icon={mode === "edit" ? Layers : FolderPlus}
      iconTone="yellow"
      size="compact"
      onSubmitShortcut={() => handleSave()}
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
                  ? "Hapus grup ini"
                  : "Minimal harus ada 1 grup di sidebar"
              }
              onClick={() => {
                onOpenChange(false);
                onDelete();
              }}
              className="mr-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Grup</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant={mode === "create" ? "dark" : "default"}
            onClick={() => handleSave()}
          >
            <Save className="h-4 w-4" />
            <span>{mode === "edit" ? "Terapkan" : "Tambah Grup"}</span>
          </Button>
        </>
      }
    >
      <form onSubmit={handleSave} className="space-y-5">
        {/* Live Badge Preview */}
        <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
            Pratinjau Badge
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-black uppercase tracking-wider",
              toneDef.badgeClass,
            )}
          >
            <PreviewIcon className="h-3 w-3" strokeWidth={2.5} />
            <span>{name.trim() || "Nama Grup"}</span>
          </span>
        </div>

        {/* Nama Grup */}
        <div className="space-y-1.5">
          <label
            htmlFor="sidebarGroupName"
            className="text-xs font-black uppercase tracking-wider text-[var(--ink)]"
          >
            Nama Grup
          </label>
          <Input
            id="sidebarGroupName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="cth: Humas & Publikasi"
            maxLength={40}
          />
          {mode === "edit" && itemCount > 0 && (
            <p className="text-[11px] font-semibold text-[var(--gray)]">
              Grup ini berisi {itemCount} menu.
            </p>
          )}
        </div>

        {/* Warna Badge */}
        <div className="space-y-2">
          <div className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
            Warna Badge
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {GROUP_TONES.map((t) => {
              const active = tone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTone(t.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-[11px] border-2 px-2.5 py-2 text-xs font-extrabold transition-all cursor-pointer",
                    active
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                  )}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-[var(--bd)]"
                    style={{ backgroundColor: t.accentColor }}
                  />
                  <span className="truncate flex-1 text-left">{t.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Khusus Super Admin */}
        <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3 shadow-[2px_2px_0_var(--sh)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)]">
              <Crown className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black text-[var(--ink)]">
                Khusus Super Admin
              </div>
              <div className="text-[11px] font-semibold text-[var(--gray)]">
                Grup &amp; seluruh menu di dalamnya hanya tampil untuk Super
                Admin.
              </div>
            </div>
          </div>
          <Switch checked={superOnly} onCheckedChange={setSuperOnly} />
        </div>

        {/* Pilih Ikon */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
              Ikon Grup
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
              placeholder="Cari ikon (cth: roket, uang, folder...)"
              data-no-enter-submit="1"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <div className="grid max-h-[180px] grid-cols-6 gap-1.5 overflow-y-auto rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-2 sm:grid-cols-8">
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
      </form>
    </OsisSheet>
  );
}
