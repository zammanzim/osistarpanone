import * as React from "react";
import { Loader2, UserPen } from "lucide-react";
import type { AbsensiPanitiaRow, PanitiaStatus } from "@/api/absensi";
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

export interface PanitiaAlasanSheetProps {
  target: AbsensiPanitiaRow | null;
  status: PanitiaStatus;
  setStatus: (status: PanitiaStatus) => void;
  alasanInput: string;
  setAlasanInput: (val: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  draftBanner?: React.ReactNode;
}

export function PanitiaAlasanSheet({
  target,
  status,
  setStatus,
  alasanInput,
  setAlasanInput,
  saving,
  onClose,
  onSubmit,
  draftBanner,
}: PanitiaAlasanSheetProps) {
  return (
    <OsisSheet
      open={Boolean(target)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      size="compact"
      title={target?.nama || "Keterangan Panitia"}
      subtitle="Pilih status & tambahkan catatan opsional untuk panitia ini."
      icon={UserPen}
      iconTone="yellow"
      badge="Edit"
      badgeTone="edit"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button type="submit" form="ap-alasan-form" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan</span>
          </Button>
        </>
      }
    >
      <form id="ap-alasan-form" onSubmit={onSubmit} className="space-y-3">
        {draftBanner}
        <div className="space-y-1">
          <Label>Status Kehadiran</Label>
          <Select
            value={status}
            onValueChange={(v) => setStatus(v as PanitiaStatus)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hadir">Ada (Hadir)</SelectItem>
              <SelectItem value="izin">Izin</SelectItem>
              <SelectItem value="sakit">Sakit</SelectItem>
              <SelectItem value="alpha">Alpha (Tidak Ada)</SelectItem>
              <SelectItem value="belum">Belum Dicek</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="ap-alasan-inp">Keterangan / Alasan (opsional)</Label>
          <Input
            id="ap-alasan-inp"
            value={alasanInput}
            onChange={(e) => setAlasanInput(e.target.value)}
            placeholder="cth: Izin ikut lomba / Jaga pos depan / Telat 15 menit"
            maxLength={200}
          />
        </div>
      </form>
    </OsisSheet>
  );
}
