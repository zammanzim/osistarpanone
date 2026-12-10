import { Check, Pin, RotateCcw } from "lucide-react";
import { MAX_PINS } from "@/lib/menu";
import type {
  ResolvedSidebarGroup,
  ResolvedSidebarItem,
} from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { iconToneForModule } from "./dashboard-helpers";

export interface DashboardFavoritesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSuper: boolean;
  pins: string[];
  groups: ResolvedSidebarGroup[];
  availableModules: ResolvedSidebarItem[];
  favoriteCount: number;
  onToggleFav: (id: string) => void;
  onResetFav: () => void;
}

export function DashboardFavoritesSheet({
  open,
  onOpenChange,
  isSuper,
  pins,
  groups,
  availableModules,
  favoriteCount,
  onToggleFav,
  onResetFav,
}: DashboardFavoritesSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Atur Menu Favorit"
      subtitle={`Pilih hingga ${MAX_PINS} menu favoritmu. Tersimpan otomatis ke akun & sinkron lintas perangkat.`}
      icon={Pin}
      iconTone="yellow"
      badge={`${favoriteCount}/${MAX_PINS}`}
      badgeTone="info"
      hint="Tap menu untuk pin atau lepas dari favorit"
      footer={
        <>
          <Button variant="outline" onClick={onResetFav}>
            <RotateCcw className="h-4 w-4" />
            <span>Reset Default</span>
          </Button>
          <Button onClick={() => onOpenChange(false)}>
            <Check className="h-4 w-4" />
            <span>Selesai</span>
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {groups.map((group) => {
          if (group.superOnly && !isSuper) return null;
          const items = availableModules.filter((m) => m.groupId === group.id);
          if (items.length === 0) return null;
          const GroupIcon = group.icon;

          return (
            <div key={group.id} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider",
                    group.badgeClass,
                  )}
                >
                  <GroupIcon className="h-3 w-3" />
                  {group.name}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {items.map((mod) => {
                  const Icon = mod.icon;
                  const selected = pins.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onToggleFav(mod.id)}
                      className={cn(
                        "flex min-w-0 items-center justify-between gap-3 rounded-[14px] border-2 px-3 py-2.5 text-left transition-all cursor-pointer",
                        selected
                          ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)]",
                            selected
                              ? "bg-[var(--surface)] text-[var(--red)]"
                              : iconToneForModule(mod),
                          )}
                        >
                          <Icon className="h-4 w-4" strokeWidth={2.5} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs sm:text-sm font-black">
                            {mod.label}
                          </div>
                          <div
                            className={cn(
                              "truncate text-[11px] font-semibold",
                              selected
                                ? "text-[var(--on-yellow)]/75"
                                : "text-[var(--gray)]",
                            )}
                          >
                            {mod.description}
                          </div>
                        </div>
                      </div>

                      <span
                        className={cn(
                          "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[var(--bd)]",
                          selected
                            ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                            : "bg-[var(--paper-2)] text-transparent",
                        )}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </OsisSheet>
  );
}
