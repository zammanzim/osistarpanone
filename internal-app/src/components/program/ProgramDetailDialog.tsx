import { Link } from "react-router-dom";
import {
  CalendarCheck,
  CalendarDays,
  ExternalLink,
  FileText,
  MapPin,
  Pencil,
  StickyNote,
  Target,
  Trash2,
  User,
} from "lucide-react";
import type { ProgramRow } from "@/api/program";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBadge } from "./ProgramStatusUi";
import { clampProg, fmtRentang, fmtTanggal } from "./program-helpers";

export interface ProgramDetailDialogProps {
  item: ProgramRow | null;
  isBulanan: boolean;
  judulHalaman: string;
  namaSekbid: (id: number | null | undefined) => string;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (item: ProgramRow) => void;
  onDelete: (item: ProgramRow) => void;
}

export function ProgramDetailDialog({
  item,
  isBulanan,
  judulHalaman,
  namaSekbid,
  canEdit,
  onClose,
  onEdit,
  onDelete,
}: ProgramDetailDialogProps) {
  const detailKalenderUrl = item?.tgl_mulai
    ? `/kalender/tanggal/${String(item.tgl_mulai).slice(0, 10)}`
    : "/kalender";

  return (
    <OsisDetailDialog
      open={Boolean(item)}
      onOpenChange={(o) => !o && onClose()}
      title={`Detail ${judulHalaman}`}
      subtitle="Jadwal, penanggung jawab, dan capaian pelaksanaan program."
      icon={CalendarDays}
      iconTone="blue"
      size="md"
      footer={
        item ? (
          <>
            <Button variant="outline" size="sm" asChild>
              <Link to={detailKalenderUrl}>
                <CalendarCheck className="h-3.5 w-3.5" />
                <span>Kalender</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </Link>
            </Button>
            {canEdit && (
              <>
                <Button
                  variant="yellow"
                  size="sm"
                  onClick={() => onEdit(item)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onDelete(item)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </Button>
              </>
            )}
          </>
        ) : undefined
      }
    >
      {item && (
        <>
          {/* Signature Neo-Brutalist Detail Hero */}
          <OsisDetailHero
            tone="blue"
            chips={
              <>
                <Badge variant="dark">{isBulanan ? "Bulanan" : "Tahunan"}</Badge>
                <Badge variant="outline">{namaSekbid(item.sekbid_id)}</Badge>
                <StatusBadge status={item.status} />
              </>
            }
            title={item.nama || "Tanpa Nama"}
            subtitle={
              <span>
                Diunggah oleh{" "}
                <strong className="font-black text-[var(--ink)]">
                  {item.pengunggah || "Pengurus OSIS"}
                </strong>
                {item.created_at ? ` · ${fmtTanggal(item.created_at)}` : ""}
              </span>
            }
          >
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="uppercase tracking-[0.06em] text-[var(--tone-blue-fg)]">
                  Progress Pelaksanaan
                </span>
                <span className="tabular text-sm font-black text-[var(--ink)]">
                  {clampProg(item.progress)}% selesai
                </span>
              </div>
              <ProgressBar
                value={clampProg(item.progress)}
                status={item.status}
                size="md"
              />
            </div>
          </OsisDetailHero>

          {/* Signature KV Tile Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <OsisKvTile
              icon={User}
              tone="blue"
              label="PIC / Penanggung Jawab"
              value={item.pj || "-"}
            />
            <OsisKvTile
              icon={Target}
              tone="purple"
              label="Target Peserta"
              value={item.target_peserta || "-"}
            />
            <OsisKvTile
              icon={CalendarDays}
              tone="red"
              label="Tanggal"
              value={fmtRentang(item)}
            />
            <OsisKvTile
              icon={MapPin}
              tone="green"
              label="Lokasi"
              value={item.lokasi || "-"}
            />
            {item.deskripsi && (
              <OsisKvTile
                wide
                icon={FileText}
                tone="ink"
                label="Deskripsi Program"
                value={
                  <span className="font-semibold whitespace-pre-line">
                    {item.deskripsi}
                  </span>
                }
              />
            )}
            {item.catatan && (
              <OsisKvTile
                wide
                icon={StickyNote}
                tone="yellow"
                label="Catatan"
                value={
                  <span className="font-semibold whitespace-pre-line">
                    {item.catatan}
                  </span>
                }
              />
            )}
          </div>
        </>
      )}
    </OsisDetailDialog>
  );
}
