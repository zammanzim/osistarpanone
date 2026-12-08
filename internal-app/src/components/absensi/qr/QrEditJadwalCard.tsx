import { Clock, Loader2 } from "lucide-react";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export interface QrEditJadwalCardProps {
  editPublish: string;
  editAutoAlpha: boolean;
  savingJadwal: boolean;
  onEditPublishChange: (val: string) => void;
  onEditAutoAlphaChange: (checked: boolean) => void;
  onApplyPreset: (minutes: number) => void;
  onSimpanJadwal: () => Promise<void>;
}

export function QrEditJadwalCard({
  editPublish,
  editAutoAlpha,
  savingJadwal,
  onEditPublishChange,
  onEditAutoAlphaChange,
  onApplyPreset,
  onSimpanJadwal,
}: QrEditJadwalCardProps) {
  return (
    <div className="osis-fsec pt-2">
      <div className="osis-fsec-head">
        <span className="osis-fsec-lbl">
          <Clock className="h-4 w-4 text-[var(--red)]" />
          <span>Ubah Jadwal &amp; Aturan Publish</span>
        </span>
      </div>
      <div className="space-y-1.5">
        <Label>Waktu Publish Baru</Label>
        <div className="flex flex-wrap gap-1.5">
          {[10, 30, 60].map((m) => (
            <Button
              key={m}
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => onApplyPreset(m)}
            >
              +{m} mnt
            </Button>
          ))}
        </div>
        <OsisDatePicker
          type="datetime-local"
          value={editPublish}
          onChange={onEditPublishChange}
        />
      </div>
      <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-dashed border-[var(--line)] pt-3">
        <div className="text-xs">
          <div className="font-extrabold">
            Otomatis Alpha yang Belum Scan
          </div>
          <div className="font-medium text-[var(--gray)]">
            Berlaku saat sesi dipublish otomatis maupun manual.
          </div>
        </div>
        <Switch
          checked={editAutoAlpha}
          onCheckedChange={onEditAutoAlphaChange}
        />
      </div>
      <Button
        type="button"
        size="sm"
        className="w-full"
        disabled={savingJadwal}
        onClick={() => void onSimpanJadwal()}
      >
        {savingJadwal && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>Simpan Perubahan Jadwal</span>
      </Button>
    </div>
  );
}
