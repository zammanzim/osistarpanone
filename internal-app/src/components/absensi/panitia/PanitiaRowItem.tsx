import { Check, MessageSquareText } from "lucide-react";
import {
  labelAbsensiStatus,
  type AbsensiPanitiaRow,
  type PanitiaStatus,
} from "@/api/absensi";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  panitiaStatusBadgeVariant,
  VALID_PANITIA_STATUS,
} from "./panitia-helpers";

export interface PanitiaRowItemProps {
  row: AbsensiPanitiaRow;
  idx: number;
  editable: boolean;
  busy: boolean;
  onTapStatus: (row: AbsensiPanitiaRow, status: PanitiaStatus) => void;
  onOpenAlasan: (row: AbsensiPanitiaRow) => void;
}

export function PanitiaRowItem({
  row: p,
  idx,
  editable,
  busy,
  onTapStatus,
  onOpenAlasan,
}: PanitiaRowItemProps) {
  const st: PanitiaStatus = VALID_PANITIA_STATUS.has(p.status)
    ? p.status
    : "belum";

  if (!editable) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--line)] bg-[var(--paper-2)] text-[11px] font-black text-[var(--gray)]">
            {idx + 1}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-extrabold">{p.nama}</span>
              {p.sie && <Badge variant="secondary">{p.sie}</Badge>}
            </div>
            {p.alasan && (
              <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--gray)]">
                <MessageSquareText className="h-3 w-3 shrink-0" />
                <span>{p.alasan}</span>
              </div>
            )}
          </div>
        </div>
        <Badge variant={panitiaStatusBadgeVariant(st)} className="shrink-0">
          {labelAbsensiStatus(st)}
        </Badge>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-[14px] border-2 p-3 sm:flex-row sm:items-center sm:justify-between",
        st === "hadir"
          ? "border-[var(--green)]/60 bg-[var(--green-bg)]/50"
          : st === "alpha"
            ? "border-[var(--red)]/50 bg-[var(--red)]/5"
            : st === "izin"
              ? "border-[var(--yellow)] bg-[var(--yellow)]/10"
              : "border-[var(--line)] bg-[var(--surface)]",
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[11px] font-black">
          {idx + 1}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-extrabold">{p.nama}</span>
            {p.sie && <Badge variant="secondary">{p.sie}</Badge>}
            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
              {p.tahun ? String(p.tahun) : "Bebas"}
            </Badge>
          </div>
          {p.alasan && (
            <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--gray)]">
              <MessageSquareText className="h-3 w-3 shrink-0" />
              <span>{p.alasan}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <Button
          type="button"
          size="sm"
          variant={st === "hadir" ? "dark" : "outline"}
          disabled={busy}
          onClick={() => onTapStatus(p, "hadir")}
          className={cn(
            "h-8 px-2.5 text-xs",
            st === "hadir" && "bg-[var(--green)] text-white border-[var(--bd)]",
          )}
        >
          <Check className="h-3.5 w-3.5" />
          <span>Hadir</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant={st === "izin" ? "yellow" : "outline"}
          disabled={busy}
          onClick={() => onTapStatus(p, "izin")}
          className="h-8 px-2.5 text-xs"
        >
          Izin
        </Button>
        <Button
          type="button"
          size="sm"
          variant={st === "sakit" ? "dark" : "outline"}
          disabled={busy}
          onClick={() => onTapStatus(p, "sakit")}
          className="h-8 px-2.5 text-xs"
        >
          Sakit
        </Button>
        <Button
          type="button"
          size="sm"
          variant={st === "alpha" ? "default" : "outline"}
          disabled={busy}
          onClick={() => onTapStatus(p, "alpha")}
          className="h-8 px-2.5 text-xs"
        >
          Alpha
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant={p.alasan ? "yellow" : "outline"}
          disabled={busy}
          onClick={() => onOpenAlasan(p)}
          title={p.alasan ? "Ubah keterangan" : "Tambah keterangan / alasan"}
        >
          <MessageSquareText className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
