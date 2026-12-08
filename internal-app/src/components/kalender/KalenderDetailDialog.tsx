import { Link } from "react-router-dom";
import {
  Bell,
  Calendar as CalendarIcon,
  Camera,
  Check,
  Clock,
  ExternalLink,
  Images,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";
import type { KalenderRow } from "@/api/kalender";
import { cn } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDetailHero, OsisKvTile } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  entryPillColor,
  fmtJam,
  fmtTanggalPanjang,
  fmtTanggalPendek,
  PENGINGAT_OPTIONS,
  type UnifiedEntry,
} from "./kalender-helpers";

export interface KalenderDetailDialogProps {
  detailEntry: UnifiedEntry | null;
  jadwalList: KalenderRow[];
  bisaKendali: (sekbidId: number | null | undefined) => boolean;
  namaSekbid: (sekbidId: number | null | undefined) => string;
  togglePending: boolean;
  onClose: () => void;
  onToggleSelesai: (entry: UnifiedEntry) => void;
  onEditKalender: (row: KalenderRow) => void;
  onDeleteKalender: (row: KalenderRow) => void;
  onCreateReminderFromProgram: (entry: UnifiedEntry) => void;
  onRequestPush: (row: KalenderRow) => void;
  onToAgenda: (entry: UnifiedEntry) => void;
}

export function KalenderDetailDialog({
  detailEntry,
  jadwalList,
  bisaKendali,
  namaSekbid,
  togglePending,
  onClose,
  onToggleSelesai,
  onEditKalender,
  onDeleteKalender,
  onCreateReminderFromProgram,
  onRequestPush,
  onToAgenda,
}: KalenderDetailDialogProps) {
  return (
    <OsisDetailDialog
      open={Boolean(detailEntry)}
      onOpenChange={(o) => !o && onClose()}
      title="Detail Jadwal Kalender"
      subtitle={detailEntry?.judul || undefined}
      icon={CalendarIcon}
      iconTone={
        detailEntry?.sumber === "kalender"
          ? detailEntry.selesai
            ? "green"
            : "yellow"
          : detailEntry?.sumber === "agenda"
            ? "green"
            : "blue"
      }
      size="md"
      footer={
        detailEntry ? (
          detailEntry.sumber === "kalender" &&
          bisaKendali(detailEntry.sekbidId) ? (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={togglePending}
                onClick={() => onToggleSelesai(detailEntry)}
              >
                {detailEntry.selesai ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Batal Selesai</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Tandai Selesai</span>
                  </>
                )}
              </Button>
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  const raw = jadwalList.find(
                    (j) => j.id === detailEntry.rawId,
                  );
                  if (raw) onEditKalender(raw);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  const raw = jadwalList.find(
                    (j) => j.id === detailEntry.rawId,
                  );
                  if (raw) onDeleteKalender(raw);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </Button>
            </>
          ) : detailEntry.sumber === "bulanan" ||
            detailEntry.sumber === "tahunan" ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link
                  to={
                    detailEntry.sumber === "bulanan"
                      ? "/program-bulanan"
                      : "/program-tahunan"
                  }
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Halaman Program</span>
                </Link>
              </Button>
              {bisaKendali(detailEntry.sekbidId) && (
                <Button
                  size="sm"
                  onClick={() => onCreateReminderFromProgram(detailEntry)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Buat Pengingat</span>
                </Button>
              )}
            </>
          ) : (
            <Button size="sm" asChild>
              <Link to="/agenda">
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka di Halaman Agenda</span>
              </Link>
            </Button>
          )
        ) : undefined
      }
    >
      {detailEntry && (
        <>
          <OsisDetailHero
            tone={
              detailEntry.sumber === "kalender"
                ? detailEntry.selesai
                  ? "masuk"
                  : "yellow"
                : detailEntry.sumber === "agenda"
                  ? "masuk"
                  : "blue"
            }
            chips={
              <>
                <span
                  className={cn(
                    "inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase",
                    entryPillColor(detailEntry.sumber, detailEntry.selesai),
                  )}
                >
                  {detailEntry.kategoriLabel}
                </span>
                <Badge variant="outline">
                  {namaSekbid(detailEntry.sekbidId)}
                </Badge>
                {detailEntry.sumber === "kalender" && (
                  <Badge variant={detailEntry.selesai ? "green" : "dark"}>
                    {detailEntry.selesai ? "Selesai" : "Terjadwal"}
                  </Badge>
                )}
              </>
            }
            title={detailEntry.judul}
            subtitle={
              detailEntry.mulai === detailEntry.selesaiTgl
                ? fmtTanggalPanjang(detailEntry.mulai)
                : `${fmtTanggalPendek(detailEntry.mulai)} – ${fmtTanggalPendek(detailEntry.selesaiTgl)}`
            }
          />

          <div className="grid grid-cols-2 gap-2.5">
            <OsisKvTile
              label="Waktu"
              value={fmtJam(detailEntry.jamMulai, detailEntry.jamSelesai)}
              icon={Clock}
              tone="yellow"
            />
            <OsisKvTile
              label="Lokasi"
              value={detailEntry.lokasi || "-"}
              icon={MapPin}
              tone="green"
            />
            {detailEntry.sumber === "kalender" && (
              <OsisKvTile
                label="Alarm Push Otomatis"
                value={PENGINGAT_OPTIONS[detailEntry.pengingat] || "-"}
                icon={Bell}
                tone="red"
                wide
              />
            )}
          </div>

          {detailEntry.deskripsi && (
            <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3.5 text-sm font-medium whitespace-pre-line">
              {detailEntry.deskripsi}
            </div>
          )}

          {/* Cross-module Shortcuts */}
          {detailEntry.sumber === "kalender" &&
            bisaKendali(detailEntry.sekbidId) && (
              <div className="rounded-[16px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                  Pintasan Pengingat &amp; Dokumentasi
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="yellow"
                    size="sm"
                    onClick={() => {
                      const raw = jadwalList.find(
                        (j) => j.id === detailEntry.rawId,
                      );
                      if (raw) onRequestPush(raw);
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Ingatkan Pengurus Sekarang</span>
                  </Button>

                  {detailEntry.agendaId ? (
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/agenda">
                        <Images className="h-3.5 w-3.5" />
                        <span>Lihat Dokumentasi Agenda</span>
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToAgenda(detailEntry)}
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Jadikan Dokumentasi Agenda</span>
                    </Button>
                  )}
                </div>
              </div>
            )}
        </>
      )}
    </OsisDetailDialog>
  );
}
