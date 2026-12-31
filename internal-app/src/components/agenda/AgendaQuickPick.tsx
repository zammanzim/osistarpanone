import * as React from "react";
import { CalendarClock, Check, Loader2, Repeat, Zap } from "lucide-react";
import type { AgendaQuickData } from "@/api/agenda";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  buildRecentEventPresets,
  buildRoutinePresets,
  type AgendaQuickPreset,
} from "./agenda-presets";

export interface AgendaQuickPickProps {
  open: boolean;
  sekbidId: number | null;
  sekbidNama: string;
  quickData?: AgendaQuickData;
  quickLoading?: boolean;
  activePresetId: string | null;
  isSaving: boolean;
  canQuickSave: boolean;
  onApplyPreset: (preset: AgendaQuickPreset) => void;
  onQuickSave: () => void;
}

const INITIAL_CHIP_LIMIT = 8;

export function AgendaQuickPick({
  open,
  sekbidId,
  sekbidNama,
  quickData,
  quickLoading = false,
  activePresetId,
  isSaving,
  canQuickSave,
  onApplyPreset,
  onQuickSave,
}: AgendaQuickPickProps) {
  const [tab, setTab] = React.useState<"rutin" | "acara">("rutin");
  const [expanded, setExpanded] = React.useState(false);
  const pickedInitialTabRef = React.useRef(false);

  const routinePresets = React.useMemo(
    () =>
      buildRoutinePresets({
        sekbidId,
        sekbidNama,
        recentAgendas: quickData?.recentAgendas || [],
      }),
    [sekbidId, sekbidNama, quickData?.recentAgendas],
  );

  const eventPresets = React.useMemo(
    () =>
      buildRecentEventPresets({
        data: quickData,
      }),
    [quickData],
  );

  // Reset saat sheet ditutup/dibuka
  React.useEffect(() => {
    if (!open) {
      pickedInitialTabRef.current = false;
      setExpanded(false);
      return;
    }
  }, [open]);

  // Pilih tab default sekali saat data tiba: jika ada acara dalam ±1 hari -> "acara"
  React.useEffect(() => {
    if (!open || pickedInitialTabRef.current || !quickData) return;
    pickedInitialTabRef.current = true;
    setTab(eventPresets.length > 0 ? "acara" : "rutin");
  }, [open, quickData, eventPresets]);

  const activeList = tab === "acara" ? eventPresets : routinePresets;
  const visibleList = expanded
    ? activeList
    : activeList.slice(0, INITIAL_CHIP_LIMIT);
  const hiddenCount = Math.max(0, activeList.length - visibleList.length);

  return (
    <div className="mb-4 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-3.5 shadow-[3px_3px_0_var(--sh)] space-y-3">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
            <Zap className="h-3.5 w-3.5" strokeWidth={2.6} />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-black uppercase tracking-[0.04em] text-[var(--ink)]">
              Isi Cepat (1 Klik)
            </div>
            <div className="text-[10.5px] font-semibold text-[var(--gray)]">
              Pilih kegiatan rutin atau acara terbaru tanpa mengetik.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--surface)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTab("rutin");
              setExpanded(false);
            }}
            className={cn(
              "inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer",
              tab === "rutin"
                ? "bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <Repeat className="h-3 w-3" />
            <span>Rutin &amp; Sekbid</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("acara");
              setExpanded(false);
            }}
            className={cn(
              "inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer",
              tab === "acara"
                ? "bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            <CalendarClock className="h-3 w-3" />
            <span>Acara Terbaru</span>
            {eventPresets.length > 0 && (
              <span className="tabular ml-0.5 inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[var(--red)] px-1 text-[9.5px] font-black leading-none text-white">
                {eventPresets.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Chips */}
      {quickLoading && tab === "acara" && eventPresets.length === 0 ? (
        <div className="flex items-center gap-2 py-2 text-xs font-semibold text-[var(--gray)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
          <span>Memuat acara terbaru...</span>
        </div>
      ) : activeList.length === 0 ? (
        <p className="py-1.5 text-xs font-semibold text-[var(--gray)]">
          {tab === "acara"
            ? "Belum ada acara untuk kemarin, hari ini, atau besok."
            : "Belum ada preset tersedia."}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {visibleList.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={cn(
                  "inline-flex min-h-[36px] max-w-full items-center gap-1.5 rounded-full border-2 border-[var(--bd)] px-3.5 py-1.5 text-left text-[11.5px] font-black transition-all cursor-pointer",
                  isActive
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                {isActive && (
                  <Check className="h-3 w-3 shrink-0" strokeWidth={3} />
                )}
                <span className="truncate max-w-[180px] sm:max-w-[240px]">
                  {preset.judul}
                </span>
                {preset.badge && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none",
                      isActive
                        ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                        : preset.tag === "sekbid"
                          ? "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]"
                          : preset.tag === "acara"
                            ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                            : "bg-[var(--paper-2)] text-[var(--gray)]",
                    )}
                  >
                    {preset.badge}
                  </span>
                )}
              </button>
            );
          })}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="rounded-full border-2 border-dashed border-[var(--bd)] bg-transparent px-3 py-1.5 text-[11px] font-black text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
            >
              Lainnya (+{hiddenCount})
            </button>
          )}
          {expanded && activeList.length > INITIAL_CHIP_LIMIT && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="rounded-full border-2 border-dashed border-[var(--bd)] bg-transparent px-3 py-1.5 text-[11px] font-black text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
            >
              Ringkas
            </button>
          )}
        </div>
      )}

      {/* Action bar saat preset terpilih */}
      {activePresetId && (
        <div className="flex flex-col gap-2 border-t-2 border-dashed border-[var(--line)] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[11px] font-bold text-[var(--gray)]">
            Form terisi otomatis — tinggal tambah foto atau langsung simpan.
          </span>
          <Button
            type="button"
            variant="yellow"
            size="sm"
            disabled={isSaving || !canQuickSave}
            onClick={onQuickSave}
            className="shrink-0"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            <span>Langsung Simpan</span>
          </Button>
        </div>
      )}
    </div>
  );
}
