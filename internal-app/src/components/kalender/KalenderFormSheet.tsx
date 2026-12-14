import type * as React from "react";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  KalenderFormPayload,
  ProgramRow,
  SekbidRow,
} from "@/api/kalender";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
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
import { KATEGORI_LIST, PENGINGAT_OPTIONS } from "./kalender-helpers";

export interface KalenderFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEditing: boolean;
  form: KalenderFormPayload;
  onChangeForm: React.Dispatch<React.SetStateAction<KalenderFormPayload>>;
  bisaGlobal: boolean;
  sekbidList: SekbidRow[];
  programList: ProgramRow[];
  isPending: boolean;
  onSubmit: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  onDiscardDraft?: () => void;
}

export function KalenderFormSheet({
  open,
  onOpenChange,
  isEditing,
  form,
  onChangeForm,
  bisaGlobal,
  sekbidList,
  programList,
  isPending,
  onSubmit,
  draftRestored = false,
  draftSavedAt = null,
  onDiscardDraft,
}: KalenderFormSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? "Edit Jadwal Kalender" : "Tambah Jadwal & Pengingat"}
      subtitle="Jadwal otomatis tampil di banner Dashboard & bisa memicu alarm Web Push ke HP pengurus."
      icon={CalendarIcon}
      iconTone="yellow"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button type="submit" form="kalender-form" disabled={isPending}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>Simpan Jadwal</span>
          </Button>
        </>
      }
    >
      <form
        id="kalender-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.judul.trim()) {
            toast.error("Judul jadwal wajib diisi.");
            return;
          }
          if (!form.tanggal) {
            toast.error("Tanggal mulai wajib diisi.");
            return;
          }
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
        <div className="space-y-1.5">
          <Label htmlFor="kal-judul">Judul Jadwal *</Label>
          <Input
            id="kal-judul"
            maxLength={120}
            value={form.judul}
            onChange={(e) =>
              onChangeForm((s) => ({ ...s, judul: e.target.value }))
            }
            placeholder="cth. Rapat Persiapan Classmeeting"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Kategori</Label>
            <Select
              value={form.kategori}
              onValueChange={(v) =>
                onChangeForm((s) => ({ ...s, kategori: v }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KATEGORI_LIST.map((k) => (
                  <SelectItem key={k.key} value={k.key}>
                    {k.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Lingkup Sekbid</Label>
            <Select
              value={form.sekbid_id ? String(form.sekbid_id) : "__umum__"}
              onValueChange={(v) =>
                onChangeForm((s) => ({
                  ...s,
                  sekbid_id: v === "__umum__" ? null : Number(v),
                }))
              }
              disabled={!bisaGlobal}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {bisaGlobal && (
                  <SelectItem value="__umum__">
                    Umum (Seluruh OSIS)
                  </SelectItem>
                )}
                {sekbidList.map((sb) => (
                  <SelectItem key={sb.id} value={String(sb.id)}>
                    {sb.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="kal-tgl">Tanggal Mulai *</Label>
            <OsisDatePicker
              id="kal-tgl"
              type="date"
              value={form.tanggal}
              onChange={(v) => onChangeForm((s) => ({ ...s, tanggal: v }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kal-tgl-end">Tanggal Selesai (opsional)</Label>
            <OsisDatePicker
              id="kal-tgl-end"
              type="date"
              value={form.tgl_selesai || ""}
              onChange={(v) =>
                onChangeForm((s) => ({
                  ...s,
                  tgl_selesai: v || null,
                }))
              }
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="kal-jam1">Jam Mulai</Label>
            <OsisDatePicker
              id="kal-jam1"
              type="time"
              value={form.jam_mulai}
              onChange={(v) => onChangeForm((s) => ({ ...s, jam_mulai: v }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kal-jam2">Jam Selesai</Label>
            <OsisDatePicker
              id="kal-jam2"
              type="time"
              value={form.jam_selesai}
              onChange={(v) => onChangeForm((s) => ({ ...s, jam_selesai: v }))}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="kal-lok">Lokasi</Label>
            <Input
              id="kal-lok"
              maxLength={120}
              value={form.lokasi}
              onChange={(e) =>
                onChangeForm((s) => ({ ...s, lokasi: e.target.value }))
              }
              placeholder="cth. Ruang OSIS / Aula"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Alarm Push Otomatis</Label>
            <Select
              value={form.pengingat}
              onValueChange={(v) =>
                onChangeForm((s) => ({ ...s, pengingat: v }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PENGINGAT_OPTIONS).map(([k, lbl]) => (
                  <SelectItem key={k} value={k}>
                    {lbl}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {programList.length > 0 && (
          <div className="space-y-1.5">
            <Label>Kaitkan Program Kerja (opsional)</Label>
            <Select
              value={form.program_id ? String(form.program_id) : "__none__"}
              onValueChange={(v) =>
                onChangeForm((s) => ({
                  ...s,
                  program_id: v === "__none__" ? null : Number(v),
                }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Tidak dikaitkan</SelectItem>
                {programList.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.nama} ({p.tipe})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="kal-desk">Catatan / Deskripsi</Label>
          <Textarea
            id="kal-desk"
            rows={3}
            maxLength={1000}
            value={form.deskripsi}
            onChange={(e) =>
              onChangeForm((s) => ({ ...s, deskripsi: e.target.value }))
            }
            placeholder="Catatan singkat agenda, perlengkapan, atau pengingat..."
          />
        </div>
      </form>
    </OsisSheet>
  );
}
