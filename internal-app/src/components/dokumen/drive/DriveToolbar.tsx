import * as React from "react";
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Download,
  Filter,
  FolderInput,
  Info,
  Keyboard,
  LayoutGrid,
  List,
  RotateCcw,
  Scissors,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { DokumenKind } from "@/api/dokumen";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { Button } from "@/components/ui/button";
import {
  DRIVE_DRAG_MIME,
  type DriveClipboard,
  type DriveDropTarget,
  type DriveFilterState,
  type DriveSortDir,
  type DriveSortField,
  type DriveViewMode,
} from "./drive-types";

export interface BreadcrumbSegment {
  key: string;
  label: string;
  dropTarget?: DriveDropTarget;
  onClick: () => void;
}

const SORT_LABELS: Record<DriveSortField, string> = {
  nama: "Nama",
  diubah: "Diubah",
  ukuran: "Ukuran",
  tipe: "Tipe",
};

const TIPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Semua tipe" },
  { value: "pdf", label: "PDF" },
  { value: "gambar", label: "Gambar" },
  { value: "word", label: "Word" },
  { value: "excel", label: "Excel / CSV" },
  { value: "presentasi", label: "Presentasi" },
  { value: "video", label: "Video" },
  { value: "audio", label: "Audio" },
  { value: "arsip", label: "Arsip (ZIP/RAR)" },
  { value: "teks", label: "Teks" },
];

/* =====================================================================
   1) DriveSearchBar — ditaruh di ATAS OsisHero (konsisten halaman OSIS)
   ===================================================================== */
export interface DriveSearchBarProps {
  searchQuery: string;
  onSearchChange: (v: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  filters: DriveFilterState;
  onFiltersChange: (next: DriveFilterState) => void;
  tahunList: number[];
  divisiList: string[];
  sortField: DriveSortField;
  sortDir: DriveSortDir;
  onSortChange: (field: DriveSortField) => void;
  viewMode: DriveViewMode;
  onViewModeChange: (m: DriveViewMode) => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onOpenShortcuts: () => void;
  isTrash: boolean;
}

export function DriveSearchBar({
  searchQuery,
  onSearchChange,
  searchInputRef,
  filters,
  onFiltersChange,
  tahunList,
  divisiList,
  sortField,
  sortDir,
  onSortChange,
  viewMode,
  onViewModeChange,
  inspectorOpen,
  onToggleInspector,
  onOpenShortcuts,
  isTrash,
}: DriveSearchBarProps) {
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sortOpen, setSortOpen] = React.useState(false);
  const filterRef = React.useRef<HTMLDivElement>(null);
  const sortRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!filterOpen && !sortOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-osis-dd-portal]")) return;
      if (
        filterOpen &&
        filterRef.current &&
        !filterRef.current.contains(target)
      ) {
        setFilterOpen(false);
      }
      if (
        sortOpen &&
        sortRef.current &&
        !sortRef.current.contains(target)
      ) {
        setSortOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFilterOpen(false);
        setSortOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [filterOpen, sortOpen]);

  const activeFilterCount =
    (filters.tahun ? 1 : 0) + (filters.divisi ? 1 : 0) + (filters.tipe ? 1 : 0);

  const filterForm = (
    <div className="space-y-3">
      <div className="space-y-1">
        <label className="text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
          Tipe File
        </label>
        <OsisDropdown
          size="sm"
          value={filters.tipe}
          onChange={(v) =>
            onFiltersChange({ ...filters, tipe: v as DokumenKind | "" })
          }
          options={TIPE_OPTIONS}
        />
      </div>
      <div className="space-y-1">
        <label className="text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
          Tahun
        </label>
        <OsisDropdown
          size="sm"
          value={filters.tahun}
          onChange={(v) => onFiltersChange({ ...filters, tahun: v })}
          options={[
            { value: "", label: "Semua tahun" },
            ...tahunList.map((y) => ({
              value: String(y),
              label: String(y),
            })),
          ]}
        />
      </div>
      <div className="space-y-1">
        <label className="text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
          Divisi / Sekbid
        </label>
        <OsisDropdown
          size="sm"
          value={filters.divisi}
          onChange={(v) => onFiltersChange({ ...filters, divisi: v })}
          options={[
            { value: "", label: "Semua divisi" },
            ...divisiList.map((d) => ({ value: d, label: d })),
          ]}
        />
      </div>
      {activeFilterCount > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => onFiltersChange({ tahun: "", divisi: "", tipe: "" })}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Semua Filter
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="relative flex flex-wrap items-center gap-2">
        <div className="relative flex min-w-0 flex-1 items-center rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3px_3px_0_var(--sh)] transition-shadow focus-within:ring-2 focus-within:ring-[var(--yellow)]">
          <Search
            className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-[var(--red)]"
            strokeWidth={2.6}
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari acara, folder, nama file, pengunggah..."
            aria-label="Cari di OSIS Drive"
            className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-xs font-bold text-[var(--ink)] placeholder:text-[var(--gray)] focus:outline-none sm:text-[13px]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Bersihkan pencarian"
              className="mr-2 grid h-6 w-6 shrink-0 place-items-center rounded-[7px] border border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--bd)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.6} />
            </button>
          ) : (
            <kbd className="mr-2.5 hidden rounded-[6px] border-[1.5px] border-[var(--line)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[var(--gray)] sm:inline">
              /
            </kbd>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isTrash && (
            <div ref={filterRef} className="sm:relative">
              <button
                type="button"
                onClick={() => {
                  setSortOpen(false);
                  setFilterOpen((o) => !o);
                }}
                title="Filter"
                aria-label="Filter Drive"
                className={cn(
                  "relative inline-flex h-10 items-center gap-1.5 rounded-[12px] border-[2.5px] border-[var(--bd)] px-3 text-xs font-black shadow-[3px_3px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 cursor-pointer",
                  activeFilterCount > 0 || filterOpen
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                    : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                <Filter className="h-3.5 w-3.5" strokeWidth={2.6} />
                <span className="hidden sm:inline">Filter</span>
                {activeFilterCount > 0 && (
                  <span className="tabular grid h-4 min-w-[16px] place-items-center rounded-full border border-[var(--bd)] bg-[var(--red)] px-1 text-[9.5px] font-black text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {filterOpen && (
                <div className="drive-popover absolute right-0 top-[calc(100%+8px)] z-50 w-[min(268px,calc(100vw-28px))] rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[4px_4px_0_var(--sh)]">
                  <div className="mb-2.5 flex items-center justify-between border-b-2 border-dashed border-[var(--line)] pb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[var(--ink)]">
                      Filter Drive
                    </span>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      aria-label="Tutup filter"
                      className="grid h-6 w-6 place-items-center rounded-md text-[var(--gray)] hover:bg-[var(--paper-2)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {filterForm}
                </div>
              )}
            </div>
          )}

          {!isTrash && (
            <div ref={sortRef} className="sm:relative">
              <button
                type="button"
                onClick={() => {
                  setFilterOpen(false);
                  setSortOpen((o) => !o);
                }}
                title={`Urutkan: ${SORT_LABELS[sortField]} (${sortDir === "asc" ? "↑" : "↓"})`}
                aria-label="Urutkan"
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-[12px] border-[2.5px] border-[var(--bd)] px-3 text-xs font-black shadow-[3px_3px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 cursor-pointer",
                  sortOpen
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                    : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={2.6} />
                <span className="hidden md:inline">{SORT_LABELS[sortField]}</span>
              </button>
              {sortOpen && (
                <div className="drive-popover absolute right-0 top-[calc(100%+8px)] z-50 w-[176px] overflow-hidden rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1.5 shadow-[4px_4px_0_var(--sh)]">
                  {(Object.keys(SORT_LABELS) as DriveSortField[]).map((f) => {
                    const active = sortField === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          onSortChange(f);
                          setSortOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-[9px] px-2.5 py-2 text-xs font-black cursor-pointer",
                          active
                            ? "border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                            : "text-[var(--ink)] hover:bg-[var(--paper-2)]",
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <ArrowDownAZ className="h-3.5 w-3.5" />
                          {SORT_LABELS[f]}
                        </span>
                        {active && (
                          <span className="text-[11px] font-black">
                            {sortDir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!isTrash && (
            <div
              className="inline-flex overflow-hidden rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3px_3px_0_var(--sh)]"
              role="group"
              aria-label="Mode tampilan"
            >
              <button
                type="button"
                onClick={() => onViewModeChange("list")}
                title="Tampilan Tabel"
                aria-label="Tampilan Tabel"
                className={cn(
                  "grid h-[35px] w-9 place-items-center transition-colors cursor-pointer",
                  viewMode === "list"
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                    : "text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                <List className="h-4 w-4" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("grid")}
                title="Tampilan Grid"
                aria-label="Tampilan Grid"
                className={cn(
                  "grid h-[35px] w-9 place-items-center border-l-[2.5px] border-[var(--bd)] transition-colors cursor-pointer",
                  viewMode === "grid"
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                    : "text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
          )}

          {!isTrash && (
            <button
              type="button"
              onClick={onToggleInspector}
              title="Info Detail (I)"
              aria-label="Buka panel detail"
              className={cn(
                "grid h-10 w-10 place-items-center rounded-[12px] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 cursor-pointer",
                inspectorOpen
                  ? "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]"
                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
              )}
            >
              <Info className="h-4 w-4" strokeWidth={2.6} />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Pintasan Keyboard (?)"
            aria-label="Pintasan Keyboard"
            className="hidden h-10 w-10 place-items-center rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[3px_3px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--paper-2)] sm:grid cursor-pointer"
          >
            <Keyboard className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {!isTrash && activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5 text-[11px] font-black">
          {filters.tipe && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, tipe: "" })}
              className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2.5 py-0.5 text-[var(--tone-blue-fg)] cursor-pointer"
            >
              <span>
                Tipe:{" "}
                {TIPE_OPTIONS.find((t) => t.value === filters.tipe)?.label ||
                  filters.tipe}
              </span>
              <X className="h-3 w-3" />
            </button>
          )}
          {filters.tahun && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, tahun: "" })}
              className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2.5 py-0.5 text-[var(--tone-amber-fg)] cursor-pointer"
            >
              <span>Tahun: {filters.tahun}</span>
              <X className="h-3 w-3" />
            </button>
          )}
          {filters.divisi && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, divisi: "" })}
              className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-2.5 py-0.5 text-[var(--tone-green-fg)] cursor-pointer"
            >
              <span>Divisi: {filters.divisi}</span>
              <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onFiltersChange({ tahun: "", divisi: "", tipe: "" })}
            className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
          >
            Reset semua
          </button>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   2) DriveActionBar — selalu tampil di BAWAH OsisHero (0px layout shift!)
      Tombol disabled saat 0 item dipilih, aktif saat ada item dipilih.
   ===================================================================== */
export interface DriveActionBarProps {
  embedded?: boolean;
  selectedCount: number;
  canManage: boolean;
  canBulkDownload: boolean;
  isTrash: boolean;
  clipboard: DriveClipboard | null;
  canPasteHere: boolean;
  onClearSelection: () => void;
  onBulkMove: () => void;
  onBulkCopy: () => void;
  onBulkCut: () => void;
  onBulkDuplicate: () => void;
  onBulkDownload: () => void;
  onBulkDelete: () => void;
  onPasteHere: () => void;
  onClearClipboard: () => void;
}

export function DriveActionBar({
  embedded = false,
  selectedCount,
  canManage,
  canBulkDownload,
  isTrash,
  clipboard,
  canPasteHere,
  onClearSelection,
  onBulkMove,
  onBulkCopy,
  onBulkCut,
  onBulkDuplicate,
  onBulkDownload,
  onBulkDelete,
  onPasteHere,
  onClearClipboard,
}: DriveActionBarProps) {
  if (isTrash) return null;

  const hasSelection = selectedCount > 0;
  const hasClipboard = Boolean(clipboard && clipboard.items.length > 0);
  const canAct = hasSelection && canManage;

  const btnBase =
    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[9px] border-2 px-2.5 text-[11px] font-black transition-colors";
  const btnIdle =
    "border-[var(--bd)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer";
  const btnDisabled =
    "border-[var(--line)] bg-[var(--paper)] text-[var(--gray)] opacity-45 cursor-not-allowed";

  return (
    <div
      data-drive-no-marquee="1"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2",
        !embedded &&
          "rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3 py-2 shadow-[3px_3px_0_var(--sh)]",
      )}
    >
      {/* Kiri: Tombol aksi selalu hadir */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={!hasSelection || !canBulkDownload}
          onClick={onBulkDownload}
          title="Unduh file terpilih"
          className={cn(
            btnBase,
            hasSelection && canBulkDownload ? btnIdle : btnDisabled,
          )}
        >
          <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">Unduh</span>
        </button>

        <button
          type="button"
          disabled={!canAct}
          onClick={onBulkMove}
          title="Pindahkan item terpilih"
          className={cn(btnBase, canAct ? btnIdle : btnDisabled)}
        >
          <FolderInput className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">Pindah</span>
        </button>

        <button
          type="button"
          disabled={!canAct}
          onClick={onBulkCopy}
          title="Salin (Ctrl+C)"
          className={cn(btnBase, canAct ? btnIdle : btnDisabled)}
        >
          <Copy className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">Salin</span>
        </button>

        <button
          type="button"
          disabled={!canAct}
          onClick={onBulkCut}
          title="Potong (Ctrl+X)"
          className={cn(btnBase, canAct ? btnIdle : btnDisabled)}
        >
          <Scissors className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">Potong</span>
        </button>

        <button
          type="button"
          disabled={!canAct}
          onClick={onBulkDuplicate}
          title="Duplikat (Ctrl+D)"
          className={cn(btnBase, canAct ? btnIdle : btnDisabled)}
        >
          <ClipboardCopy className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden md:inline">Duplikat</span>
        </button>

        <button
          type="button"
          disabled={!hasClipboard || !canPasteHere}
          onClick={onPasteHere}
          title="Tempel di lokasi ini (Ctrl+V)"
          className={cn(
            btnBase,
            hasClipboard && canPasteHere
              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)] cursor-pointer"
              : btnDisabled,
          )}
        >
          <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">
            Tempel{hasClipboard ? ` (${clipboard!.items.length})` : ""}
          </span>
        </button>

        <button
          type="button"
          disabled={!canAct}
          onClick={onBulkDelete}
          title="Pindahkan ke Sampah (Delete)"
          className={cn(
            btnBase,
            canAct
              ? "border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] hover:brightness-95 cursor-pointer"
              : btnDisabled,
          )}
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">Sampah</span>
        </button>
      </div>

      {/* Kanan: Status seleksi / clipboard */}
      <div className="flex items-center gap-1.5 text-[11px] font-black">
        {hasClipboard && !hasSelection && (
          <button
            type="button"
            onClick={onClearClipboard}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-dashed border-[var(--bd)] bg-[var(--paper-2)] px-2 text-[var(--ink)] hover:bg-[var(--tone-red-bg)] hover:text-[var(--tone-red-fg)] cursor-pointer"
          >
            <span>
              {clipboard!.items.length}{" "}
              {clipboard!.mode === "cut" ? "dipotong" : "disalin"}
            </span>
            <X className="h-3 w-3" />
          </button>
        )}

        <span
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-full border-2 px-2.5 tabular",
            hasSelection
              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
              : "border-[var(--line)] bg-[var(--paper)] text-[var(--gray)]",
          )}
        >
          <span>{selectedCount} dipilih</span>
          {hasSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Batal pilih semua"
              className="grid h-4 w-4 place-items-center rounded-full bg-black/15 hover:bg-black/25 cursor-pointer"
            >
              <X className="h-2.5 w-2.5" strokeWidth={3} />
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

/* =====================================================================
   3) DriveBreadcrumbBar — baris lokasi di atas list file
   ===================================================================== */
export interface DriveBreadcrumbBarProps {
  breadcrumbs: BreadcrumbSegment[];
  canGoBack: boolean;
  onGoBack: () => void;
  itemCount: number;
  onDropInternal: (target: DriveDropTarget, rawPayload: string) => void;
}

export function DriveBreadcrumbBar({
  breadcrumbs,
  canGoBack,
  onGoBack,
  itemCount,
  onDropInternal,
}: DriveBreadcrumbBarProps) {
  const [dropCrumbKey, setDropCrumbKey] = React.useState<string | null>(null);

  return (
    <div className="flex items-center justify-between gap-2 rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-2.5 py-2 shadow-[3px_3px_0_var(--sh)]">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        {canGoBack && (
          <button
            type="button"
            onClick={onGoBack}
            title="Kembali (Backspace / Esc)"
            aria-label="Kembali ke lokasi sebelumnya"
            className="mr-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.8} />
          </button>
        )}
        <nav
          aria-label="Lokasi saat ini"
          className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto text-xs font-black"
        >
          {breadcrumbs.map((seg, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            const canDrop = Boolean(seg.dropTarget) && !isLast;
            return (
              <React.Fragment key={seg.key}>
                {idx > 0 && (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--gray)]" />
                )}
                <button
                  type="button"
                  onClick={seg.onClick}
                  onDragOver={
                    canDrop
                      ? (e) => {
                          if (
                            !Array.from(e.dataTransfer.types || []).includes(
                              DRIVE_DRAG_MIME,
                            )
                          ) {
                            return;
                          }
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dropCrumbKey !== seg.key) setDropCrumbKey(seg.key);
                        }
                      : undefined
                  }
                  onDragLeave={
                    canDrop
                      ? () => {
                          if (dropCrumbKey === seg.key) setDropCrumbKey(null);
                        }
                      : undefined
                  }
                  onDrop={
                    canDrop
                      ? (e) => {
                          e.preventDefault();
                          setDropCrumbKey(null);
                          const raw = e.dataTransfer.getData(DRIVE_DRAG_MIME);
                          if (raw && seg.dropTarget) {
                            onDropInternal(seg.dropTarget, raw);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    "max-w-[160px] truncate rounded-[8px] px-2 py-1 transition-colors cursor-pointer sm:max-w-[230px]",
                    isLast
                      ? "border-[1.8px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                      : "text-[var(--ink)] hover:bg-[var(--paper-2)]",
                    dropCrumbKey === seg.key &&
                      "ring-2 ring-[var(--yellow)] bg-[var(--tone-amber-bg)]",
                  )}
                >
                  {seg.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <span className="shrink-0 rounded-full border-[1.8px] border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--ink)] tabular">
        {itemCount} item
      </span>
    </div>
  );
}
