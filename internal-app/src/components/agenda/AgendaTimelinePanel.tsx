import type * as React from "react";
import {
  Calendar,
  CalendarDays,
  CalendarX,
  ChevronsDown,
  Eraser,
  FilterX,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  X,
} from "lucide-react";
import type { AgendaRingkas, AgendaRow } from "@/api/agenda";
import type { SekbidRow } from "@/api/kalender";
import { cn } from "@/lib/utils";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import type { AgendaDayGroup, AgendaViewMode } from "./agenda-helpers";
import { AgendaCard } from "./AgendaCard";
import { AgendaSekbidRail } from "./AgendaSidebarSummary";

export interface AgendaTimelinePanelProps {
  sekbidList: SekbidRow[];
  onSelectSekbid: (sid: number | null) => void;
  viewMode: AgendaViewMode;
  onChangeView: (mode: AgendaViewMode) => void;
  rowsCount: number;
  visibleCount: number;
  ringkas: AgendaRingkas | null;
  dayGroups: AgendaDayGroup[];
  filterSekbid: number | null;
  filterNama: string;
  filterFoto: boolean;
  filterQ: string;
  qNorm: string;
  adaFilterAktif: boolean;
  hasLocalFilter: boolean;
  isEditingOpen: boolean;
  isPending: boolean;
  isError: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  habis: boolean;
  openKebabId: number | null;
  loadMoreSentinelRef: React.RefObject<HTMLDivElement | null>;
  namaSekbid: (id: number | null | undefined) => string;
  bisaKendali: (sekbidId: number | null | undefined) => boolean;
  onClearSekbid: () => void;
  onClearNama: () => void;
  onClearFoto: () => void;
  onClearQ: () => void;
  onResetLocalFilters: () => void;
  onResetAllFilters: () => void;
  onRefetch: () => void;
  onFetchNextPage: () => void;
  onToggleKebab: (id: number) => void;
  onCloseKebab: () => void;
  onOpenDetail: (item: AgendaRow, fotoIdx: number) => void;
  onEdit: (item: AgendaRow) => void;
  onRequestDelete: (item: AgendaRow) => void;
}

export function AgendaTimelinePanel({
  sekbidList,
  onSelectSekbid,
  viewMode,
  onChangeView,
  rowsCount,
  visibleCount,
  ringkas,
  dayGroups,
  filterSekbid,
  filterNama,
  filterFoto,
  filterQ,
  qNorm,
  adaFilterAktif,
  hasLocalFilter,
  isEditingOpen,
  isPending,
  isError,
  isFetchingNextPage,
  isFetchNextPageError,
  habis,
  openKebabId,
  loadMoreSentinelRef,
  namaSekbid,
  bisaKendali,
  onClearSekbid,
  onClearNama,
  onClearFoto,
  onClearQ,
  onResetLocalFilters,
  onResetAllFilters,
  onRefetch,
  onFetchNextPage,
  onToggleKebab,
  onCloseKebab,
  onOpenDetail,
  onEdit,
  onRequestDelete,
}: AgendaTimelinePanelProps) {
  return (
    <section className="osis-main">
      {/* Carousel Filter Sekbid khusus mobile di tab pertama (Timeline) */}
      <div className="min-[960px]:hidden">
        <AgendaSekbidRail
          sekbidList={sekbidList}
          filterSekbid={filterSekbid}
          onSelectSekbid={onSelectSekbid}
        />
      </div>

      {/* Toolbar: info hasil + chip filter aktif + toggle Grid/List */}
      <div className="agenda-toolbar-row">
        {(adaFilterAktif || rowsCount > 0) && (
          <div className="agenda-bar">
            <span className="agenda-bar-count">
              Menampilkan <b>{visibleCount}</b> agenda
              {ringkas && !qNorm && !filterFoto && !habis ? (
                <>
                  {" "}
                  dari <b>{(Number(ringkas.total) || 0).toLocaleString("id-ID")}</b> total
                </>
              ) : (qNorm || filterFoto) && rowsCount !== visibleCount ? (
                <> (disaring dari {rowsCount} dimuat)</>
              ) : null}
            </span>

            {adaFilterAktif && (
              <div className="agenda-chips">
                {filterSekbid && (
                  <button
                    type="button"
                    className="agenda-chip"
                    onClick={onClearSekbid}
                  >
                    <span>Sekbid: {namaSekbid(filterSekbid)}</span>
                    <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                  </button>
                )}
                {filterNama && (
                  <button
                    type="button"
                    className="agenda-chip"
                    onClick={onClearNama}
                  >
                    <span>Oleh: {filterNama}</span>
                    <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                  </button>
                )}
                {filterFoto && (
                  <button
                    type="button"
                    className="agenda-chip"
                    onClick={onClearFoto}
                  >
                    <span>Ada Foto</span>
                    <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                  </button>
                )}
                {qNorm && (
                  <button
                    type="button"
                    className="agenda-chip"
                    onClick={onClearQ}
                  >
                    <span>Cari: &ldquo;{filterQ.trim()}&rdquo;</span>
                    <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div
          className="agenda-view-toggle"
          role="group"
          aria-label="Mode tampilan agenda"
        >
          <button
            type="button"
            className={cn("agenda-view-btn", viewMode === "grid" && "active")}
            onClick={() => onChangeView("grid")}
            title="Tampilan Grid Bento"
            aria-label="Tampilan Grid Bento"
          >
            <LayoutGrid className="h-4 w-4" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            className={cn("agenda-view-btn", viewMode === "list" && "active")}
            onClick={() => onChangeView("list")}
            title="Tampilan List Padat"
            aria-label="Tampilan List Padat"
          >
            <List className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {/* Daftar Agenda Dikelompokkan Per Hari */}
      <div
        className={cn(
          "agenda-list-wrap",
          viewMode === "list" ? "agenda-list-compact" : "agenda-list-grid",
        )}
      >
        {isPending ? (
          <div className="space-y-4">
            {[0, 1].map((g) => (
              <div key={g} className="agenda-hari">
                <div className="agenda-hari-head">
                  <Skel className="h-4 w-48 opacity-40" />
                  <Skel className="ml-auto h-5 w-20 rounded-full opacity-40" />
                </div>
                <div className="agenda-grid">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="agenda-card pointer-events-none">
                      <Skel className="h-5 w-28 rounded-full" />
                      <Skel className="h-4 w-3/4" />
                      <Skel className="h-10 w-full" />
                      <div className="grid grid-cols-2 gap-1.5">
                        <Skel className="h-[88px] w-full rounded-[10px]" />
                        <Skel className="h-[88px] w-full rounded-[10px]" />
                      </div>
                      <div className="agenda-card-foot">
                        <Skel className="h-3.5 w-24" />
                        <Skel className="h-5 w-20 rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : isError && rowsCount === 0 ? (
          <div className="agenda-empty-card">
            <CalendarX className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
            <b className="text-[0.95rem] font-black">Gagal memuat agenda</b>
            <p className="max-w-[420px] text-[0.8rem] font-semibold text-[var(--gray)]">
              Cek koneksi internetmu lalu coba muat ulang.
            </p>
            <div className="mt-1.5">
              <Button variant="outline" size="sm" onClick={onRefetch}>
                Coba Lagi
              </Button>
            </div>
          </div>
        ) : dayGroups.length === 0 ? (
          isEditingOpen ? (
            <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] px-4 py-6 text-center text-xs font-bold text-[var(--gray)]">
              <Pencil className="mr-1.5 inline h-3.5 w-3.5" />
              Sedang mengedit — lihat form yang terbuka.
            </div>
          ) : (qNorm || filterFoto) && rowsCount > 0 ? (
            <div className="agenda-empty-card">
              <FilterX className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
              <b className="text-[0.95rem] font-black">
                Belum ada yang cocok di {rowsCount} agenda termuat
              </b>
              <p className="max-w-[420px] text-[0.8rem] font-semibold text-[var(--gray)]">
                Pencarian &amp; filter foto menyaring data yang sudah dimuat. Coba
                muat batch berikutnya atau bersihkan filter.
              </p>
              <div className="mt-1.5 flex flex-wrap justify-center gap-2">
                <Button variant="outline" size="sm" onClick={onResetLocalFilters}>
                  <Eraser className="h-3.5 w-3.5" />
                  Bersihkan Filter Lokal
                </Button>
              </div>
            </div>
          ) : filterSekbid || filterNama ? (
            <div className="agenda-empty-card">
              <CalendarX className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
              <b className="text-[0.95rem] font-black">
                Belum ada agenda untuk filter ini
              </b>
              <p className="max-w-[420px] text-[0.8rem] font-semibold text-[var(--gray)]">
                Coba tampilkan semua sekbid atau semua pengunggah untuk melihat
                agenda lainnya.
              </p>
              <div className="mt-1.5 flex flex-wrap justify-center gap-2">
                <Button variant="yellow" size="sm" onClick={onResetAllFilters}>
                  <Layers className="h-3.5 w-3.5" />
                  Lihat Semua Agenda
                </Button>
              </div>
            </div>
          ) : (
            <div className="agenda-empty-card">
              <Calendar className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
              <b className="text-[0.95rem] font-black">Belum ada agenda.</b>
            </div>
          )
        ) : (
          dayGroups.map((group) => {
            const gridMod =
              group.items.length === 1
                ? "satu-item"
                : group.items.length === 2
                  ? "dua-item"
                  : "";

            return (
              <div key={group.key || "__nodate__"} className="agenda-hari">
                {/* Dark Header Per Hari */}
                <div className="agenda-hari-head">
                  <span className="agenda-hari-date">
                    <CalendarDays
                      className="h-4 w-4 text-[var(--yellow)]"
                      strokeWidth={2.5}
                    />
                    <span>{group.label}</span>
                  </span>
                  <div className="agenda-hari-badges">
                    {group.nSekbidHari > 1 && (
                      <span className="agenda-grup-subpill">
                        {group.nSekbidHari} sekbid
                      </span>
                    )}
                    <span className="agenda-grup-count">
                      {group.items.length} agenda
                    </span>
                  </div>
                </div>

                {/* Grid / List Kartu Agenda */}
                <div className={cn("agenda-grid", gridMod)}>
                  {group.items.map((a) => (
                    <AgendaCard
                      key={a.id}
                      item={a}
                      sekbidNama={namaSekbid(a.sekbid_id)}
                      kendali={bisaKendali(a.sekbid_id)}
                      kebabOpen={openKebabId === a.id}
                      onToggleKebab={onToggleKebab}
                      onCloseKebab={onCloseKebab}
                      onOpenDetail={onOpenDetail}
                      onEdit={onEdit}
                      onRequestDelete={onRequestDelete}
                    />
                  ))}
                </div>
              </div>
            );
          })
        )}

        {/* Footer Paging + Auto-Load Sentinel */}
        {!isPending &&
          (visibleCount > 0 || (hasLocalFilter && !habis && rowsCount > 0)) && (
            <div
              ref={loadMoreSentinelRef}
              className="flex flex-col items-center gap-2 pt-3 pb-2"
            >
              {isFetchingNextPage ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
                  <span>Memuat agenda berikutnya...</span>
                </div>
              ) : isFetchNextPageError ? (
                <div className="flex flex-col items-center gap-1.5">
                  <small className="text-xs font-bold text-[var(--red)]">
                    Gagal memuat batch berikutnya.
                  </small>
                  <Button variant="outline" size="sm" onClick={onFetchNextPage}>
                    <ChevronsDown className="h-3.5 w-3.5" />
                    Coba muat lagi
                  </Button>
                </div>
              ) : habis ? (
                <small className="text-xs font-bold text-[var(--gray)]">
                  — Semua agenda sudah dimuat —
                </small>
              ) : (
                <Button variant="outline" size="sm" onClick={onFetchNextPage}>
                  <ChevronsDown className="h-3.5 w-3.5" />
                  Muat lagi
                </Button>
              )}
            </div>
          )}
      </div>
    </section>
  );
}
