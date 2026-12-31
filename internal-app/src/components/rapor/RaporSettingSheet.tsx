import * as React from "react";
import { AlertTriangle, RotateCcw, Save, Sliders } from "lucide-react";
import {
  DEFAULT_RAPOR_THRESHOLDS,
  type RaporThresholds,
} from "@/api/rapor";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface RaporSettingSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thresholds: RaporThresholds;
  tableReady: boolean;
  saving: boolean;
  onSave: (next: RaporThresholds) => void;
}

export function RaporSettingSheet({
  open,
  onOpenChange,
  thresholds,
  tableReady,
  saving,
  onSave,
}: RaporSettingSheetProps) {
  const [minAktifRaw, setMinAktifRaw] = React.useState(
    String(thresholds.minAktif),
  );
  const [minCukupRaw, setMinCukupRaw] = React.useState(
    String(thresholds.minCukup),
  );

  React.useEffect(() => {
    if (open) {
      setMinAktifRaw(String(thresholds.minAktif));
      setMinCukupRaw(String(thresholds.minCukup));
    }
  }, [open, thresholds.minAktif, thresholds.minCukup]);

  const minAktif = Number.parseInt(minAktifRaw, 10);
  const minCukup = Number.parseInt(minCukupRaw, 10);

  const errorMsg = React.useMemo(() => {
    if (!Number.isInteger(minAktif) || minAktif < 1 || minAktif > 100) {
      return "Batas Aktif (Hijau) harus berupa angka 1–100.";
    }
    if (!Number.isInteger(minCukup) || minCukup < 0 || minCukup > 99) {
      return "Batas Cukup (Kuning) harus berupa angka 0–99.";
    }
    if (minAktif <= minCukup) {
      return "Batas Aktif harus lebih besar dari batas Cukup.";
    }
    return null;
  }, [minAktif, minCukup]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (errorMsg || saving) return;
    onSave({ minAktif, minCukup });
  };

  const handleReset = () => {
    setMinAktifRaw(String(DEFAULT_RAPOR_THRESHOLDS.minAktif));
    setMinCukupRaw(String(DEFAULT_RAPOR_THRESHOLDS.minCukup));
  };

  const previewAktif = !errorMsg ? minAktif : thresholds.minAktif;
  const previewCukup = !errorMsg ? minCukup : thresholds.minCukup;

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Atur Ambang Batas Skor"
      subtitle="Berlaku global untuk seluruh pengurus (Super Admin & Pembina)."
      icon={Sliders}
      iconTone="yellow"
      size="compact"
      onSubmitShortcut={() => handleSubmit()}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={saving}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Default (70/50)
          </Button>
          <Button
            type="button"
            variant="yellow"
            size="sm"
            disabled={Boolean(errorMsg) || saving || !tableReady}
            onClick={() => handleSubmit()}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!tableReady && (
          <div className="flex items-start gap-2.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3 text-xs font-bold text-[var(--tone-amber-fg)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              Tabel <code>osis_rapor_config</code> belum terpasang di Supabase.
              Jalankan migrasi{" "}
              <code>database/migrations/migrasi-rapor-config.sql</code> dulu
              agar perubahan bisa disimpan.
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="rapor-min-aktif">
              Aktif / Hijau (≥)
            </Label>
            <Input
              id="rapor-min-aktif"
              type="number"
              min={1}
              max={100}
              value={minAktifRaw}
              onChange={(e) => setMinAktifRaw(e.target.value)}
              className="tabular font-black"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rapor-min-cukup">
              Cukup / Kuning (≥)
            </Label>
            <Input
              id="rapor-min-cukup"
              type="number"
              min={0}
              max={99}
              value={minCukupRaw}
              onChange={(e) => setMinCukupRaw(e.target.value)}
              className="tabular font-black"
            />
          </div>
        </div>

        {errorMsg && (
          <p className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3 py-2 text-xs font-extrabold text-[var(--tone-red-fg)]">
            {errorMsg}
          </p>
        )}

        {/* Pratinjau pita 3 warna */}
        <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3">
          <div className="text-[10.5px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
            Pratinjau Rentang Status
          </div>
          <div className="flex h-4 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
            <div
              className="h-full bg-[var(--red)]"
              style={{ width: `${Math.max(4, previewCukup)}%` }}
            />
            <div
              className="h-full bg-[#f59e0b]"
              style={{
                width: `${Math.max(4, previewAktif - previewCukup)}%`,
              }}
            />
            <div
              className="h-full bg-[var(--green)]"
              style={{ width: `${Math.max(4, 100 - previewAktif)}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[10.5px] font-black">
            <div className="rounded-[9px] border border-[var(--bd)] bg-[var(--tone-red-bg)] py-1.5 text-[var(--tone-red-fg)]">
              Merah &lt; {previewCukup}
            </div>
            <div className="rounded-[9px] border border-[var(--bd)] bg-[var(--tone-amber-bg)] py-1.5 text-[var(--tone-amber-fg)]">
              Kuning {previewCukup}–{Math.max(previewCukup, previewAktif - 1)}
            </div>
            <div className="rounded-[9px] border border-[var(--bd)] bg-[var(--tone-green-bg)] py-1.5 text-[var(--tone-green-fg)]">
              Hijau ≥ {previewAktif}
            </div>
          </div>
        </div>
      </form>
    </OsisSheet>
  );
}
