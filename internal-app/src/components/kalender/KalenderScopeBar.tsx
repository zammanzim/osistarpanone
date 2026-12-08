import { Calendar as CalendarIcon, List } from "lucide-react";
import type { SekbidRow } from "@/api/kalender";
import { cn } from "@/lib/utils";

export interface KalenderScopeBarProps {
  modeLingkup: "global" | "sekbid";
  isBphAtauSuper: boolean;
  sekbidSaya: number | null;
  sekbidList: SekbidRow[];
  activeSekbidTarget: number | null;
  sekbidCountMap: Map<number, number>;
  viewMode: "month" | "list";
  namaSekbid: (sekbidId: number | null | undefined) => string;
  onChangeMode: (mode: "global" | "sekbid") => void;
  onChangeViewMode: (mode: "month" | "list") => void;
  onPickSekbid: (sekbidId: number) => void;
}

export function KalenderScopeBar({
  modeLingkup,
  isBphAtauSuper,
  sekbidSaya,
  sekbidList,
  activeSekbidTarget,
  sekbidCountMap,
  viewMode,
  namaSekbid,
  onChangeMode,
  onChangeViewMode,
  onPickSekbid,
}: KalenderScopeBarProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex min-w-0 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-0.5 shadow-[2.5px_2.5px_0_var(--sh)]">
          <button
            type="button"
            onClick={() => onChangeMode("global")}
            className={cn(
              "whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-black transition-all cursor-pointer",
              modeLingkup === "global"
                ? "bg-[var(--yellow)] text-[var(--on-yellow)] outline-2 outline-[var(--bd)]"
                : "text-[var(--gray)] hover:text-[var(--ink)]",
            )}
          >
            Global OSIS
          </button>
          {(isBphAtauSuper || sekbidSaya) && (
            <button
              type="button"
              onClick={() => onChangeMode("sekbid")}
              className={cn(
                "truncate max-w-[155px] sm:max-w-none rounded-full px-3.5 py-1 text-xs font-black transition-all cursor-pointer",
                modeLingkup === "sekbid"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] outline-2 outline-[var(--bd)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
            >
              {isBphAtauSuper ? "Per Sekbid" : namaSekbid(sekbidSaya)}
            </button>
          )}
        </div>

        <div
          className="agenda-view-toggle shrink-0"
          role="group"
          aria-label="Mode tampilan kalender"
        >
          <button
            type="button"
            className={cn(
              "agenda-view-btn",
              viewMode === "month" && "active",
            )}
            onClick={() => onChangeViewMode("month")}
            title="Tampilan Bulan"
          >
            <CalendarIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={cn(
              "agenda-view-btn",
              viewMode === "list" && "active",
            )}
            onClick={() => onChangeViewMode("list")}
            title="Tampilan Daftar"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isBphAtauSuper &&
        modeLingkup === "sekbid" &&
        sekbidList.length > 0 && (
          <div
            role="tablist"
            aria-label="Pilih Sekbid"
            className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pt-0.5 pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
          >
            {sekbidList.map((s) => {
              const active = Number(activeSekbidTarget) === Number(s.id);
              const count = sekbidCountMap.get(Number(s.id)) || 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={(e) => {
                    onPickSekbid(s.id);
                    e.currentTarget.scrollIntoView({
                      behavior: "smooth",
                      inline: "center",
                      block: "nearest",
                    });
                  }}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[var(--bd)] px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    active
                      ? "bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[3px_3px_0_var(--red)]"
                      : "bg-[var(--surface)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--paper-2)]",
                  )}
                >
                  <span>{s.nama}</span>
                  {count > 0 && (
                    <span
                      className={cn(
                        "inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-black leading-none",
                        active
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--bd)]/30",
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
    </div>
  );
}
