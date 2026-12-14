import * as React from "react";
import { Clock, Loader2, Save } from "lucide-react";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export interface QrEditJadwalSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editPublish: string;
  editAutoAlpha: boolean;
  savingJadwal: boolean;
  onEditPublishChange: (val: string) => void;
  onEditAutoAlphaChange: (checked: boolean) => void;
  onApplyPreset: (minutes: number) => void;
  onSimpanJadwal: () => Promise<void>;
  draftBanner?: React.ReactNode;
}

export function QrEditJadwalSheet({
  open,
  onOpenChange,
  editPublish,
  editAutoAlpha,
  savingJadwal,
  onEditPublishChange,
  onEditAutoAlphaChange,
  onApplyPreset,
  onSimpanJadwal,
  draftBanner,
}: QrEditJadwalSheetProps) {
  const [activePreset, setActivePreset] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (open) setActivePreset(null);
  }, [open]);

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Atur Jadwal Publish"
      subtitle="Ubah jam auto-publish atau aturan Auto-Alpha untuk sesi berjalan."
      icon={Clock}
      iconTone="amber"
      badge="Edit"
      badgeTone="edit"
      size="compact"
      hint="Ctrl+Enter simpan · Esc tutup"
      onSubmitShortcut={() => {
        if (!savingJadwal) void onSimpanJadwal();
      }}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={savingJadwal}
            onClick={() => void onSimpanJadwal()}
          >
            {savingJadwal ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>Simpan Jadwal</span>
          </Button>
        </>
      }
    >
      <div className="osis-fstack">
        {draftBanner}
        <div className="osis-fsec">
          <Label>Waktu Publish Baru</Label>
          <div className="flex flex-wrap gap-1.5">
            {[10, 30, 60].map((m) => (
              <Button
                key={m}
                type="button"
                variant={activePreset === m ? "yellow" : "outline"}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  setActivePreset(m);
                  onApplyPreset(m);
                }}
              >
                +{m} mnt
              </Button>
            ))}
          </div>
          <OsisDatePicker
            type="datetime-local"
            value={editPublish}
            onChange={(v) => {
              setActivePreset(null);
              onEditPublishChange(v);
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-3.5 py-3">
          <div className="text-xs">
            <div className="font-extrabold text-[var(--ink)]">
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
      </div>
    </OsisSheet>
  );
}
