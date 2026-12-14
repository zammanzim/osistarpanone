import * as React from "react";
import { CalendarDays, Loader2, Lock, Plus, Sliders } from "lucide-react";
import { toast } from "sonner";
import { formatRupiahInput, parseRupiahInput } from "@/api/keuangan";
import {
  fmtPendek,
  fmtSlash,
  seninDari,
  type UangKasConfig,
} from "@/api/uang-kas";
import { cn, formatRupiah } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { buildLiburGridWeeks, type TarifScope } from "./uang-kas-helpers";

export interface UangKasSettingSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cfg: UangKasConfig;
  setoranCount: number;
  initialTarif: number;
  nominalRaw: string;
  onChangeNominalRaw: (v: string) => void;
  tarifScope: TarifScope;
  onChangeTarifScope: (v: TarifScope) => void;
  mulai: string;
  onChangeMulai: (v: string) => void;
  catatan: string;
  onChangeCatatan: (v: string) => void;
  draftLibur: string[];
  setDraftLibur: React.Dispatch<React.SetStateAction<string[]>>;
  customLiburDate: string;
  onChangeCustomLiburDate: (v: string) => void;
  isSaving: boolean;
  onSubmit: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  onDiscardDraft?: () => void;
}

export function UangKasSettingSheet({
  open,
  onOpenChange,
  cfg,
  setoranCount,
  initialTarif,
  nominalRaw,
  onChangeNominalRaw,
  tarifScope,
  onChangeTarifScope,
  mulai,
  onChangeMulai,
  catatan,
  onChangeCatatan,
  draftLibur,
  setDraftLibur,
  customLiburDate,
  onChangeCustomLiburDate,
  isSaving,
  onSubmit,
  draftRestored = false,
  draftSavedAt = null,
  onDiscardDraft,
}: UangKasSettingSheetProps) {
  const mulaiTerkunci = setoranCount > 0;

  const tarifBerubah = React.useMemo(() => {
    const baru = parseRupiahInput(nominalRaw);
    return baru > 0 && baru !== initialTarif && setoranCount > 0;
  }, [nominalRaw, initialTarif, setoranCount]);

  const liburGridWeeks = React.useMemo(
    () => buildLiburGridWeeks(mulai, cfg.tanggal_mulai, draftLibur),
    [mulai, cfg.tanggal_mulai, draftLibur],
  );

  function handleAddCustomLibur() {
    if (!customLiburDate) {
      toast.error("Pilih tanggal di minggu yang ingin diliburkan.");
      return;
    }
    const s = seninDari(customLiburDate);
    if (!s) return;
    setDraftLibur((prev) => (prev.includes(s) ? prev : [...prev, s].sort()));
    onChangeCustomLiburDate("");
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Pengaturan Uang Kas"
      subtitle="Atur tarif mingguan, tanggal mulai kas, dan minggu libur untuk angkatan aktif."
      icon={Sliders}
      iconTone="amber"
      badge="Atur"
      badgeTone="edit"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="uangkas-setting-form"
            disabled={isSaving}
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan Pengaturan</span>
          </Button>
        </>
      }
    >
      <form
        id="uangkas-setting-form"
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ukCfgNominal">Tarif Mingguan (Rp) *</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                Rp
              </span>
              <Input
                id="ukCfgNominal"
                inputMode="numeric"
                required
                value={nominalRaw}
                onChange={(e) =>
                  onChangeNominalRaw(formatRupiahInput(e.target.value))
                }
                className="pl-9 font-black tabular"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ukCfgMulai" className="flex items-center gap-1.5">
              <span>Tanggal Mulai Kas *</span>
              {mulaiTerkunci && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--gray)]">
                  <Lock className="h-3 w-3" />
                  Terkunci
                </span>
              )}
            </Label>
            <OsisDatePicker
              id="ukCfgMulai"
              type="date"
              required
              disabled={mulaiTerkunci}
              value={mulai}
              onChange={onChangeMulai}
            />
            {mulaiTerkunci ? (
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                Terkunci (read-only) karena sudah ada {setoranCount} setoran
                tercatat · Minggu ke-1 mulai Senin,{" "}
                {fmtSlash(seninDari(mulai))}
              </p>
            ) : (
              seninDari(mulai) && (
                <p className="text-[11px] font-semibold text-[var(--gray)]">
                  Minggu ke-1 dihitung mulai Senin, {fmtSlash(seninDari(mulai))}
                </p>
              )
            )}
          </div>
        </div>

        {tarifBerubah && (
          <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 space-y-2">
            <div className="text-xs font-black">
              Tarif berubah dari {formatRupiah(initialTarif)} ke{" "}
              {formatRupiah(parseRupiahInput(nominalRaw))} — mulai berlaku
              kapan?
            </div>
            <div className="space-y-1.5 text-xs font-bold">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="ukTarifScope"
                  value="minggu_ini"
                  checked={tarifScope === "minggu_ini"}
                  onChange={() => onChangeTarifScope("minggu_ini")}
                />
                <span>
                  Mulai minggu ini saja (minggu lalu tetap{" "}
                  {formatRupiah(initialTarif)})
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="ukTarifScope"
                  value="semua"
                  checked={tarifScope === "semua"}
                  onChange={() => onChangeTarifScope("semua")}
                />
                <span>Terapkan ke semua minggu sejak awal</span>
              </label>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Minggu Libur ({draftLibur.length} dipilih)</span>
            </Label>
          </div>

          <div className="flex gap-2">
            <OsisDatePicker
              type="date"
              size="sm"
              value={customLiburDate}
              onChange={onChangeCustomLiburDate}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCustomLibur}
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Libur
            </Button>
          </div>

          <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)]/40 p-2 sm:grid-cols-3">
            {liburGridWeeks.map((s) => {
              const on = draftLibur.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() =>
                    setDraftLibur((prev) =>
                      prev.includes(s)
                        ? prev.filter((x) => x !== s)
                        : [...prev, s].sort(),
                    )
                  }
                  className={cn(
                    "flex items-center justify-between rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                    on
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                  )}
                >
                  <span>{fmtPendek(s)}</span>
                  <span className="text-[10px] font-black uppercase">
                    {on ? "Libur" : "Aktif"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ukCfgCatatan">Catatan (opsional)</Label>
          <Textarea
            id="ukCfgCatatan"
            maxLength={300}
            placeholder="Catatan kebijakan uang kas..."
            value={catatan}
            onChange={(e) => onChangeCatatan(e.target.value)}
          />
        </div>
      </form>
    </OsisSheet>
  );
}
