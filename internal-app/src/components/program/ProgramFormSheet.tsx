import type * as React from "react";
import { Calendar, CalendarRange, Loader2 } from "lucide-react";
import { PROGRAM_STATUS_OPTIONS, type SekbidRow } from "@/api/program";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PROGRESS_PRESETS,
  clampProg,
  normalizeStatus,
  type ProgramFormState,
} from "./program-helpers";

export interface ProgramFormSheetProps {
  open: boolean;
  isEdit: boolean;
  isBulanan: boolean;
  judulHalaman: string;
  isPending: boolean;
  bisaGlobal: boolean;
  sekbidList: SekbidRow[];
  lockedSekbidLabel: string;
  form: ProgramFormState;
  setForm: React.Dispatch<React.SetStateAction<ProgramFormState>>;
  onClose: () => void;
  onSubmit: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  onDiscardDraft?: () => void;
}

export function ProgramFormSheet({
  open,
  isEdit,
  isBulanan,
  judulHalaman,
  isPending,
  bisaGlobal,
  sekbidList,
  lockedSekbidLabel,
  form,
  setForm,
  onClose,
  onSubmit,
  draftRestored = false,
  draftSavedAt = null,
  onDiscardDraft,
}: ProgramFormSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={isEdit ? `Edit ${judulHalaman}` : `Tambah ${judulHalaman}`}
      subtitle="Atur detail rencana program, penanggung jawab, jadwal pelaksanaan, dan capaian progres."
      icon={isBulanan ? CalendarRange : Calendar}
      iconTone="yellow"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button type="submit" form="program-form" disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isPending ? "Menyimpan..." : "Simpan Program"}</span>
          </Button>
        </>
      }
    >
      <form
        id="program-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        {onDiscardDraft && (
          <FormDraftBanner
            visible={draftRestored}
            savedAt={draftSavedAt}
            onDiscard={onDiscardDraft}
          />
        )}
        {/* Sekbid */}
        <div className="space-y-1.5">
          <Label>Sekbid *</Label>
          {bisaGlobal ? (
            <Select
              value={form.sekbid_id}
              onValueChange={(v) => setForm((s) => ({ ...s, sekbid_id: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih sekbid" />
              </SelectTrigger>
              <SelectContent>
                {sekbidList.map((sb) => (
                  <SelectItem key={sb.id} value={String(sb.id)}>
                    {sb.nama}
                    {sb.kategori ? ` (${sb.kategori})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div className="flex h-11 items-center justify-between rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] px-3.5 text-sm font-bold text-[var(--ink)]">
              <span>{lockedSekbidLabel}</span>
              <Badge variant="outline">Terkunci ke Sekbidmu</Badge>
            </div>
          )}
        </div>

        {/* Nama Program */}
        <div className="space-y-1.5">
          <Label htmlFor="prog-nama">Nama Program *</Label>
          <Input
            id="prog-nama"
            maxLength={120}
            value={form.nama}
            onChange={(e) => setForm((s) => ({ ...s, nama: e.target.value }))}
            placeholder="cth. Makrab OSIS 2026"
          />
        </div>

        {/* Status & Progress */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={form.status}
              onValueChange={(v) => {
                const nextSt = normalizeStatus(v);
                setForm((s) => ({
                  ...s,
                  status: nextSt,
                  progress:
                    nextSt === "selesai" && s.progress < 100
                      ? 100
                      : s.progress,
                }));
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROGRAM_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="prog-progress-num">
                Progress ({clampProg(form.progress)}%)
              </Label>
              <Input
                id="prog-progress-num"
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) =>
                  setForm((s) => ({
                    ...s,
                    progress: clampProg(Number(e.target.value)),
                  }))
                }
                className="h-7 w-20 px-2 py-0.5 text-right text-xs"
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={clampProg(form.progress)}
              onChange={(e) =>
                setForm((s) => ({
                  ...s,
                  progress: clampProg(Number(e.target.value)),
                }))
              }
              className="w-full cursor-pointer accent-[var(--red)]"
            />
            <div className="flex items-center gap-1">
              {PROGRESS_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setForm((s) => ({ ...s, progress: pct }))}
                  className={cn(
                    "flex-1 rounded-[8px] border-2 border-[var(--bd)] py-0.5 text-[11px] font-extrabold cursor-pointer transition-colors",
                    clampProg(form.progress) === pct
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                      : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                  )}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* PJ & Lokasi */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prog-pj">Penanggung Jawab (PIC) *</Label>
            <Input
              id="prog-pj"
              maxLength={80}
              value={form.pj}
              onChange={(e) => setForm((s) => ({ ...s, pj: e.target.value }))}
              placeholder="Nama penanggung jawab"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prog-lokasi">Lokasi</Label>
            <Input
              id="prog-lokasi"
              maxLength={80}
              value={form.lokasi}
              onChange={(e) =>
                setForm((s) => ({ ...s, lokasi: e.target.value }))
              }
              placeholder="cth. Aula / Lapangan Utama"
            />
          </div>
        </div>

        {/* Tanggal Mulai & Selesai */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prog-mulai">Tanggal Mulai *</Label>
            <OsisDatePicker
              id="prog-mulai"
              type="date"
              value={form.tgl_mulai}
              onChange={(v) => setForm((s) => ({ ...s, tgl_mulai: v }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prog-selesai">Tanggal Selesai</Label>
            <OsisDatePicker
              id="prog-selesai"
              type="date"
              value={form.tgl_selesai}
              onChange={(v) => setForm((s) => ({ ...s, tgl_selesai: v }))}
            />
          </div>
        </div>

        {/* Target Peserta */}
        <div className="space-y-1.5">
          <Label htmlFor="prog-target">Target Peserta</Label>
          <Input
            id="prog-target"
            maxLength={80}
            value={form.target_peserta}
            onChange={(e) =>
              setForm((s) => ({ ...s, target_peserta: e.target.value }))
            }
            placeholder="cth. Seluruh siswa kelas X–XII"
          />
        </div>

        {/* Deskripsi */}
        <div className="space-y-1.5">
          <Label htmlFor="prog-desk">Deskripsi</Label>
          <Textarea
            id="prog-desk"
            rows={3}
            maxLength={1000}
            value={form.deskripsi}
            onChange={(e) =>
              setForm((s) => ({ ...s, deskripsi: e.target.value }))
            }
            placeholder="Gambaran singkat pelaksanaan dan tujuan program..."
          />
        </div>

        {/* Catatan */}
        <div className="space-y-1.5">
          <Label htmlFor="prog-catatan">Catatan (opsional)</Label>
          <Textarea
            id="prog-catatan"
            rows={3}
            maxLength={2000}
            value={form.catatan}
            onChange={(e) =>
              setForm((s) => ({ ...s, catatan: e.target.value }))
            }
            placeholder="Kendala, evaluasi, atau tindak lanjut..."
          />
        </div>
      </form>
    </OsisSheet>
  );
}
