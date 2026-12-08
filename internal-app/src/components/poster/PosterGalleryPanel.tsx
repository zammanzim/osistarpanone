import * as React from "react";
import {
  ChevronsDown,
  Loader2,
  Newspaper,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { PosterRow } from "@/api/poster";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PosterCard } from "./PosterCard";

export interface PosterGalleryPanelProps {
  visibleRows: PosterRow[];
  totalRowsCount: number;
  hasFilters: boolean;
  hasLocalPosterFilter: boolean;
  onResetFilters: () => void;
  canManage: boolean;
  canManageItem: (item: PosterRow | null | undefined) => boolean;
  isPending: boolean;
  isError: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  loadMoreSentinelRef: React.RefObject<HTMLDivElement | null>;
  onRetry: () => void;
  onFetchNextPage: () => void;
  onOpenCreate: () => void;
  onOpenLightbox: (id: number) => void;
  onDownload: (item: PosterRow) => void | Promise<void>;
  onEdit: (item: PosterRow) => void;
  onDelete: (item: PosterRow) => void;
}

export function PosterGalleryPanel({
  visibleRows,
  totalRowsCount,
  hasFilters,
  hasLocalPosterFilter,
  onResetFilters,
  canManage,
  canManageItem,
  isPending,
  isError,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  loadMoreSentinelRef,
  onRetry,
  onFetchNextPage,
  onOpenCreate,
  onOpenLightbox,
  onDownload,
  onEdit,
  onDelete,
}: PosterGalleryPanelProps) {
  const [openKebabId, setOpenKebabId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (openKebabId === null) return;
    const onDocClick = () => setOpenKebabId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenKebabId(null);
    };
    document.addEventListener("click", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [openKebabId]);

  return (
    <section className="osis-main">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="dark" className="tabular">
            {visibleRows.length} poster
          </Badge>
          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-[var(--red)]"
              onClick={onResetFilters}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Poster Feed (1 kolom unboxed ala IG; desktop foto kiri + deskripsi kanan) */}
      {isPending ? (
        <div
          className="divide-y-2 divide-dashed divide-[var(--line)]"
          role="status"
          aria-label="Memuat poster"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="py-5 first:pt-1 grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start"
            >
              <Skel className="aspect-[4/5] w-full rounded-[14px]" />
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <Skel className="h-9 w-9 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skel className="h-3.5 w-32" />
                    <Skel className="h-3 w-20" />
                  </div>
                </div>
                <Skel className="h-5 w-3/4" />
                <div className="space-y-2">
                  <Skel className="h-3.5 w-full" />
                  <Skel className="h-3.5 w-11/12" />
                  <Skel className="h-3.5 w-4/5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : isError && totalRowsCount === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <div className="text-base font-extrabold text-[var(--red)]">
              Gagal memuat poster
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Cek koneksi internetmu lalu coba lagi.
            </p>
            <Button size="sm" variant="outline" onClick={onRetry}>
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      ) : visibleRows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <Newspaper className="mx-auto h-10 w-10 text-[var(--gray)] opacity-60" />
            <div className="text-base font-extrabold">
              {hasFilters
                ? "Tidak ada poster yang cocok"
                : "Belum ada poster tersimpan"}
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {hasFilters
                ? "Coba ubah kata kunci pencarian atau filter tahun."
                : "Unggah poster peringatan atau publikasi acara OSIS pertama."}
            </p>
            {!hasFilters && canManage && (
              <Button size="sm" onClick={onOpenCreate}>
                <Plus className="h-4 w-4" />
                <span>Tambah Poster</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="divide-y-2 divide-dashed divide-[var(--line)]">
          {visibleRows.map((item) => (
            <PosterCard
              key={item.id}
              item={item}
              editable={canManageItem(item)}
              kebabOpen={openKebabId === item.id}
              onToggleKebab={(id) =>
                setOpenKebabId((cur) => (cur === id ? null : id))
              }
              onCloseKebab={() => setOpenKebabId(null)}
              onOpenLightbox={onOpenLightbox}
              onDownload={onDownload}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}

      {/* Footer Paging + Auto-Load Sentinel */}
      {!isPending &&
        (visibleRows.length > 0 ||
          (hasLocalPosterFilter && hasNextPage && totalRowsCount > 0)) && (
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
                <span>Memuat poster berikutnya...</span>
              </div>
            ) : isFetchNextPageError ? (
              <div className="flex flex-col items-center gap-1.5">
                <small className="text-xs font-bold text-[var(--red)]">
                  Gagal memuat batch poster berikutnya.
                </small>
                <Button variant="outline" size="sm" onClick={onFetchNextPage}>
                  <ChevronsDown className="h-3.5 w-3.5" />
                  <span>Coba muat lagi</span>
                </Button>
              </div>
            ) : !hasNextPage ? (
              <small className="text-xs font-bold text-[var(--gray)]">
                — Semua poster sudah dimuat —
              </small>
            ) : (
              <Button variant="outline" size="sm" onClick={onFetchNextPage}>
                <ChevronsDown className="h-3.5 w-3.5" />
                <span>Muat lagi</span>
              </Button>
            )}
          </div>
        )}
    </section>
  );
}
