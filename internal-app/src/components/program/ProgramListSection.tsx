import {
  CalendarDays,
  Copy,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import type { ProgramRow } from "@/api/program";
import { cn } from "@/lib/utils";
import {
  bindContextMenu,
  copyToClipboard,
} from "@/components/osis/OsisContextMenu";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ProgressBar, StatusBadge } from "./ProgramStatusUi";
import {
  clampProg,
  fmtRentang,
  labelBulan,
  labelTahun,
  type ProgramDateGroup,
} from "./program-helpers";

interface ProgramCardProps {
  item: ProgramRow;
  isBulanan: boolean;
  sekbidNama: string;
  editable: boolean;
  onSelect: (item: ProgramRow) => void;
  onEdit: (item: ProgramRow) => void;
  onDelete: (item: ProgramRow) => void;
}

function ProgramCard({
  item: p,
  isBulanan,
  sekbidNama,
  editable,
  onSelect,
  onEdit,
  onDelete,
}: ProgramCardProps) {
  const prog = clampProg(p.progress);

  return (
    <Card
      interactive
      onClick={() => onSelect(p)}
      {...bindContextMenu(() => ({
        title: p.nama || "Program Kerja",
        subtitle: `${sekbidNama} · ${prog}% selesai`,
        badge: isBulanan ? "Bulanan" : "Tahunan",
        items: [
          {
            label: "Lihat Detail",
            icon: Eye,
            tone: "blue",
            onSelect: () => onSelect(p),
          },
          {
            label: "Salin Nama Program",
            icon: Copy,
            onSelect: () =>
              copyToClipboard(p.nama || "", "Nama program disalin!"),
          },
          { type: "separator" },
          {
            label: "Edit Program",
            icon: Pencil,
            tone: "yellow",
            hidden: !editable,
            onSelect: () => onEdit(p),
          },
          {
            label: "Hapus Program",
            icon: Trash2,
            danger: true,
            hidden: !editable,
            onSelect: () => onDelete(p),
          },
        ],
      }))}
      className="flex flex-col overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] shadow-[4px_4px_0_var(--sh)]"
    >
      <CardContent className="flex flex-1 flex-col justify-between gap-3.5 p-4">
        <div className="space-y-2.5">
          {/* Top badges */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <Badge variant="outline" className="max-w-[65%] truncate">
              {sekbidNama}
            </Badge>
            <StatusBadge status={p.status} />
          </div>

          {/* Title & short description */}
          <div>
            <h3 className="line-clamp-2 text-base font-black leading-snug">
              {p.nama || "Tanpa Nama"}
            </h3>
            {p.deskripsi && (
              <p className="mt-1 line-clamp-2 text-xs font-medium text-[var(--gray)]">
                {p.deskripsi}
              </p>
            )}
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="uppercase tracking-[0.04em] text-[var(--gray)]">
                Progress
              </span>
              <span
                className={cn(
                  "tabular font-black",
                  prog >= 100 || p.status === "selesai"
                    ? "text-[var(--green)]"
                    : "text-[var(--ink)]",
                )}
              >
                {prog}%
              </span>
            </div>
            <ProgressBar value={prog} status={p.status} />
          </div>

          {/* Metadata rows */}
          <div className="space-y-1 pt-0.5 text-xs font-semibold text-[var(--gray)]">
            <div className="flex items-center gap-1.5 truncate">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
              <span className="truncate">{fmtRentang(p)}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <User className="h-3.5 w-3.5 shrink-0 text-[var(--tone-blue-fg)]" />
              <span className="truncate">
                {p.pj ? `PJ: ${p.pj}` : "Belum ada PJ"}
              </span>
            </div>
            {p.lokasi && (
              <div className="flex items-center gap-1.5 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--green)]" />
                <span className="truncate">{p.lokasi}</span>
              </div>
            )}
          </div>
        </div>

        {/* Card Footer */}
        <div className="flex items-center justify-between gap-2 border-t-2 border-[var(--line)] pt-2.5 text-[11px] font-bold text-[var(--gray)]">
          <span className="truncate">
            {p.pengunggah ? `Oleh ${p.pengunggah}` : "Pengurus OSIS"}
          </span>
          {editable && (
            <div
              className="flex items-center gap-0.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onEdit(p)}
                title="Edit program"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-[var(--red)]"
                onClick={() => onDelete(p)}
                title="Hapus program"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export interface ProgramListSectionProps {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  isBulanan: boolean;
  judulHalaman: string;
  hasFilters: boolean;
  bolehTambah: boolean;
  useDateGrouping: boolean;
  visibleRows: ProgramRow[];
  groupedByDate: ProgramDateGroup[];
  namaSekbid: (id: number | null | undefined) => string;
  bisaKendali: (
    sekbidId: number | null | undefined,
    itemAngkatanId?: number | null,
  ) => boolean;
  onCreate: () => void;
  onSelect: (item: ProgramRow) => void;
  onEdit: (item: ProgramRow) => void;
  onDelete: (item: ProgramRow) => void;
}

export function ProgramListSection({
  isLoading,
  isError,
  onRetry,
  isBulanan,
  judulHalaman,
  hasFilters,
  bolehTambah,
  useDateGrouping,
  visibleRows,
  groupedByDate,
  namaSekbid,
  bisaKendali,
  onCreate,
  onSelect,
  onEdit,
  onDelete,
}: ProgramListSectionProps) {
  const renderCard = (p: ProgramRow) => (
    <ProgramCard
      key={p.id}
      item={p}
      isBulanan={isBulanan}
      sekbidNama={namaSekbid(p.sekbid_id)}
      editable={bisaKendali(p.sekbid_id, p.angkatan_id)}
      onSelect={onSelect}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );

  return (
    <section className="osis-main">
      {/* Main Content */}
      {isLoading ? (
        <CardGridSkeleton count={6} cols={2} mediaAspect="none" />
      ) : isError ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <div className="text-base font-extrabold text-[var(--red)]">
              Gagal memuat data program
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Periksa koneksi internetmu lalu coba muat ulang.
            </p>
            <Button size="sm" variant="outline" onClick={onRetry}>
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      ) : visibleRows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <CalendarDays className="mx-auto h-10 w-10 text-[var(--red)] opacity-70" />
            <div className="text-base font-extrabold">
              {hasFilters
                ? "Tidak ada program yang cocok"
                : `Belum ada ${judulHalaman.toLowerCase()}`}
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {hasFilters
                ? "Coba ubah filter sekbid, status, atau kata kunci pencarian."
                : isBulanan
                  ? "Tambahkan kegiatan operasional bulanan pertama untuk sekbidmu."
                  : "Tambahkan rencana program kerja tahunan pertama untuk periode ini."}
            </p>
            {!hasFilters && bolehTambah && (
              <Button size="sm" onClick={onCreate}>
                <Plus className="h-4 w-4" />
                <span>Tambah Program</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : useDateGrouping ? (
        <div className="agenda-list-wrap">
          {groupedByDate.map((group) => (
            <div key={group.key || "__none__"} className="agenda-hari">
              <div className="agenda-hari-head">
                <span className="agenda-hari-date">
                  <CalendarDays
                    className="h-4 w-4 text-[var(--yellow)]"
                    strokeWidth={2.5}
                  />
                  <span>
                    {isBulanan
                      ? labelBulan(group.key)
                      : labelTahun(group.key)}
                  </span>
                </span>
                <div className="agenda-hari-badges">
                  <span className="agenda-grup-count">
                    {group.items.length} program
                  </span>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {group.items.map(renderCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visibleRows.map(renderCard)}
        </div>
      )}
    </section>
  );
}
