import * as React from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  FolderOpen,
  KeyRound,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  PERMISSION_DEFS,
  ROLE_PRESETS,
  type PermissionDef,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { PERM_GROUPS } from "./superadmin-users-helpers";

export interface UserAksesSheetProps {
  target: SuperAdminUserRow | null;
  currentUserId: number | undefined;
  visibleCount: number;
  navIdx: number;
  aksesSet: Set<string>;
  aksesSuper: boolean;
  dirty: boolean;
  isPending: boolean;
  onClose: () => void;
  onStepTarget: (delta: number) => void;
  onAksesSuperChange: (checked: boolean) => void;
  onSetAksesSet: (next: Set<string>) => void;
  onTogglePerm: (key: string) => void;
  onToggleGroupPerms: (groupId: PermissionDef["group"]) => void;
  onSave: () => void;
}

export function UserAksesSheet({
  target,
  currentUserId,
  visibleCount,
  navIdx,
  aksesSet,
  aksesSuper,
  dirty,
  isPending,
  onClose,
  onStepTarget,
  onAksesSuperChange,
  onSetAksesSet,
  onTogglePerm,
  onToggleGroupPerms,
  onSave,
}: UserAksesSheetProps) {
  // Navigasi keyboard kiri/kanan di Sheet Akses (paritas akses.js)
  React.useEffect(() => {
    if (!target) return;
    function onKey(e: KeyboardEvent) {
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        onStepTarget(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onStepTarget(-1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onStepTarget]);

  return (
    <OsisSheet
      open={Boolean(target)}
      onOpenChange={(o) => !o && !isPending && onClose()}
      title={target ? `Akses — ${target.nama}` : "Atur Akses"}
      subtitle={
        target
          ? `@${target.username} · ${target.jabatan || "Tanpa jabatan"}${target.angkatan ? ` · ${target.angkatan}` : ""}`
          : ""
      }
      icon={KeyRound}
      iconTone="yellow"
      size="wide"
      onSubmitShortcut={() => {
        if (!isPending && target) onSave();
      }}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {visibleCount > 1 && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onStepTarget(-1)}
                  title="Orang sebelumnya (←)"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onStepTarget(1)}
                  title="Orang berikutnya (→)"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <span className="px-1 text-xs font-extrabold text-[var(--gray)] tabular">
                  {navIdx >= 0 ? navIdx + 1 : "?"} / {visibleCount}
                </span>
              </>
            )}
            {dirty && (
              <span className="rounded-full border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-0.5 text-[10.5px] font-black text-[var(--tone-amber-fg)]">
                Belum disimpan
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={onClose}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={onSave}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Simpan Akses ({aksesSet.size})</span>
            </Button>
          </div>
        </div>
      }
    >
      {target && (
        <div className="osis-fstack">
          {/* Info Sekbid Otomatis + Super Admin Toggle */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div
              className={cn(
                "flex items-start gap-2.5 rounded-[14px] border-2 border-[var(--bd)] p-3 text-xs font-bold leading-relaxed",
                target.sekbid_nama
                  ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                  : "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
              )}
            >
              {target.sekbid_nama ? (
                <FolderOpen className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                {target.sekbid_nama ? (
                  <>
                    Sekbid otomatis dari jabatan:{" "}
                    <b className="underline">{target.sekbid_nama}</b>. Agenda
                    &amp; program otomatis terhubung ke sekbid ini.
                  </>
                ) : (
                  <>
                    Jabatan belum cocok dengan sekbid manapun — kendali agenda
                    &amp; program per-sekbid terkunci kecuali dicentang global.
                  </>
                )}
              </div>
            </div>

            <label
              className={cn(
                "flex items-center justify-between gap-3 rounded-[14px] border-[2.5px] p-3 transition-colors cursor-pointer",
                aksesSuper
                  ? "border-[var(--red)] bg-[var(--tone-red-bg)] shadow-[3px_3px_0_var(--sh)]"
                  : "border-[var(--bd)] bg-[var(--paper-2)]",
                target.id === currentUserId && "opacity-75 cursor-not-allowed",
              )}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)]">
                  <Crown className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[var(--ink)]">
                    Status Super Admin
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    {target.id === currentUserId
                      ? "Tidak bisa mencabut Super Admin diri sendiri."
                      : "Kendali penuh semua modul, akun, logs & notifikasi."}
                  </div>
                </div>
              </div>
              <Switch
                checked={aksesSuper}
                disabled={target.id === currentUserId}
                onCheckedChange={onAksesSuperChange}
              />
            </label>
          </div>

          {/* 1-Klik Role Presets */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <Sparkles className="h-4 w-4 text-[var(--red)]" />
                <span>Preset Role 1-Klik</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSetAksesSet(new Set(PERMISSION_DEFS.map((p) => p.key)))
                  }
                  className="rounded-full border border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10.5px] font-extrabold hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => onSetAksesSet(new Set())}
                  className="rounded-full border border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--red)] hover:bg-[var(--tone-red-bg)] cursor-pointer"
                >
                  Kosongkan
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.desc}
                  onClick={() => {
                    onSetAksesSet(new Set(preset.halaman));
                    toast.info(
                      `Preset "${preset.label}" diterapkan (${preset.halaman.length} modul).`,
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] active:translate-y-0 active:shadow-none cursor-pointer"
                >
                  <span>{preset.label}</span>
                  <span className="rounded bg-[var(--paper-2)] px-1 text-[10px] font-extrabold text-[var(--gray)]">
                    {preset.halaman.length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Grouped Toggle Cards */}
          <div className="osis-fstack">
            {PERM_GROUPS.map((grp) => {
              const items = PERMISSION_DEFS.filter((p) => p.group === grp.id);
              const selectedCount = items.filter((p) =>
                aksesSet.has(p.key),
              ).length;
              const allSelected = selectedCount === items.length;
              return (
                <div key={grp.id} className="osis-fsec">
                  <div className="osis-fsec-head">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full border border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
                          grp.tone,
                        )}
                      >
                        {grp.label}
                      </span>
                      <span className="text-[11px] font-extrabold text-[var(--gray)] tabular">
                        {selectedCount}/{items.length} aktif
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleGroupPerms(grp.id)}
                      className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                    >
                      {allSelected ? "Lepas semua" : "Pilih semua"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((perm) => {
                      const on = aksesSet.has(perm.key);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() => onTogglePerm(perm.key)}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                            on
                              ? "border-[var(--bd)] bg-[var(--tone-green-bg)] shadow-[2px_2px_0_var(--sh)]"
                              : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                          )}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-[var(--ink)]">
                              {perm.label}
                            </div>
                            <div className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                              {perm.desc}
                            </div>
                          </div>
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 transition-colors",
                              on
                                ? "border-[var(--bd)] bg-[#16a34a] text-white"
                                : "border-[var(--bd)] bg-[var(--surface)] text-transparent",
                            )}
                          >
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </OsisSheet>
  );
}
