import * as React from "react";
import { FileText, Loader2 } from "lucide-react";
import type { AbsensiRow, AbsensiTidakHadirStatus } from "@/api/absensi";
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
import type { SingleEditState } from "./absensi-manager-helpers";

export interface AbsensiSingleEditSheetProps {
  row: AbsensiRow | null;
  state: SingleEditState;
  setState: React.Dispatch<React.SetStateAction<SingleEditState>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AbsensiSingleEditSheet({
  row,
  state,
  setState,
  saving,
  onClose,
  onSubmit,
}: AbsensiSingleEditSheetProps) {
  return (
    <OsisSheet
      open={Boolean(row)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      size="compact"
      title={`Edit Catatan — ${row?.nama || ""}`}
      subtitle="Perbarui status, alasan, tanggal, atau nama kegiatan untuk baris ini."
      icon={FileText}
      iconTone="yellow"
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
          <Button type="submit" form="abs-single-edit-form" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan</span>
          </Button>
        </>
      }
    >
      <form id="abs-single-edit-form" onSubmit={onSubmit} className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Tanggal</Label>
            <OsisDatePicker
              type="date"
              value={state.tanggal}
              onChange={(v) => setState((s) => ({ ...s, tanggal: v }))}
              required
            />
          </div>
          <div className="space-y-1">
            <Label>Status</Label>
            <Select
              value={state.status}
              onValueChange={(v) =>
                setState((s) => ({
                  ...s,
                  status: v as AbsensiTidakHadirStatus,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="izin">Izin</SelectItem>
                <SelectItem value="sakit">Sakit</SelectItem>
                <SelectItem value="alpha">Alpha</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label>Nama Kegiatan</Label>
          <Input
            value={state.kegiatan}
            onChange={(e) => setState((s) => ({ ...s, kegiatan: e.target.value }))}
            maxLength={120}
          />
        </div>
        <div className="space-y-1">
          <Label>Alasan</Label>
          <Input
            value={state.alasan}
            onChange={(e) => setState((s) => ({ ...s, alasan: e.target.value }))}
            placeholder={
              state.status === "alpha"
                ? "Opsional"
                : "Wajib diisi untuk izin/sakit"
            }
            maxLength={500}
          />
        </div>
      </form>
    </OsisSheet>
  );
}
