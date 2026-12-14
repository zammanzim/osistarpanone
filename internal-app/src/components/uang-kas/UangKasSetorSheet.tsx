import * as React from "react";
import { Check, Coins, Loader2, Search } from "lucide-react";
import { formatRupiahInput } from "@/api/keuangan";
import {
  fmtPendek,
  normNama,
  type UangKasConfig,
  type UangKasMemberSummary,
  type UangKasSetoranRow,
} from "@/api/uang-kas";
import { cn, formatRupiah } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  buildQuickNominalChips,
  computeFifoAutoPreview,
  type SetorFormState,
} from "./uang-kas-helpers";

export interface UangKasSetorSheetProps {
  open: boolean;
  editingSetoran: UangKasSetoranRow | null;
  namaLocked: boolean;
  onUnlockNama: () => void;
  namaSearch: string;
  onChangeNamaSearch: (v: string) => void;
  form: SetorFormState;
  setForm: React.Dispatch<React.SetStateAction<SetorFormState>>;
  membersAll: UangKasMemberSummary[];
  cfg: UangKasConfig;
  setoran: UangKasSetoranRow[];
  isSaving: boolean;
  onClose: () => void;
  onSubmit: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  onDiscardDraft?: () => void;
}

export function UangKasSetorSheet({
  open,
  editingSetoran,
  namaLocked,
  onUnlockNama,
  namaSearch,
  onChangeNamaSearch,
  form,
  setForm,
  membersAll,
  cfg,
  setoran,
  isSaving,
  onClose,
  onSubmit,
  draftRestored = false,
  draftSavedAt = null,
  onDiscardDraft,
}: UangKasSetorSheetProps) {
  const baseSetoranForPreview = React.useMemo(() => {
    if (!editingSetoran) return setoran;
    return setoran.filter((r) => r.id !== editingSetoran.id);
  }, [setoran, editingSetoran]);

  const quickNominalChips = React.useMemo(
    () => buildQuickNominalChips(cfg, form.nama, baseSetoranForPreview),
    [cfg, form.nama, baseSetoranForPreview],
  );

  const fifoAutoPreview = React.useMemo(
    () =>
      computeFifoAutoPreview(
        form.nama,
        form.nominalRaw,
        form.tanggal,
        cfg,
        baseSetoranForPreview,
      ),
    [form.nama, form.nominalRaw, form.tanggal, cfg, baseSetoranForPreview],
  );

  const filteredPickerMembers = React.useMemo(() => {
    const toks = normNama(namaSearch).split(/\s+/).filter(Boolean);
    if (!toks.length) return membersAll;
    return membersAll.filter((o) => {
      const t = normNama(o.nama);
      return toks.every((k) => t.includes(k));
    });
  }, [membersAll, namaSearch]);

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={editingSetoran ? "Edit Setoran Uang Kas" : "Catat Setoran Uang Kas"}
      subtitle="Setoran otomatis menceklis minggu terlama yang belum lunas (FIFO) dan sinkron ke Buku Keuangan."
      icon={Coins}
      iconTone="yellow"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="uangkas-setor-form"
            disabled={isSaving}
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {editingSetoran ? "Simpan Perubahan" : "Simpan Setoran"}
            </span>
          </Button>
        </>
      }
    >
      <form
        id="uangkas-setor-form"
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
        {/* Member Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Anggota *</Label>
            {namaLocked && !editingSetoran && (
              <button
                type="button"
                onClick={onUnlockNama}
                className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
              >
                Ganti anggota
              </button>
            )}
          </div>

          {/* Selected banner */}
          <div
            className={cn(
              "flex items-center justify-between gap-2 rounded-[14px] border-2 px-3 py-2 text-xs font-extrabold",
              form.nama
                ? "border-[var(--bd)] bg-[var(--yellow)]/25"
                : "border-dashed border-[var(--bd)] bg-[var(--paper-2)]/60 text-[var(--gray)]",
            )}
          >
            <span className="truncate">
              {form.nama || "Belum dipilih — ketuk nama di bawah"}
            </span>
            {form.nama &&
              (() => {
                const hit = membersAll.find(
                  (o) => normNama(o.nama) === normNama(form.nama),
                );
                if (!hit) return null;
                return (
                  <Badge
                    variant={hit.prog.tunggakanRp > 0 ? "default" : "green"}
                    className="text-[10px] shrink-0"
                  >
                    {hit.prog.tunggakanRp > 0
                      ? `Kurang ${formatRupiah(hit.prog.tunggakanRp)}`
                      : "Lunas"}
                  </Badge>
                );
              })()}
          </div>

          {!namaLocked && (
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
                <Input
                  value={namaSearch}
                  onChange={(e) => onChangeNamaSearch(e.target.value)}
                  placeholder="Cari nama pengurus..."
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <div className="max-h-40 overflow-y-auto divide-y divide-[var(--line)] rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                {filteredPickerMembers.length === 0 ? (
                  <div className="p-3 text-center text-xs font-semibold text-[var(--gray)]">
                    Tidak ada anggota yang cocok.
                  </div>
                ) : (
                  filteredPickerMembers.map((o) => {
                    const selected = normNama(o.nama) === normNama(form.nama);
                    return (
                      <button
                        key={o.nama}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, nama: o.nama }))
                        }
                        className={cn(
                          "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer",
                          selected
                            ? "bg-[var(--yellow)]/35 font-black"
                            : "hover:bg-[var(--paper-2)]/70",
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--bd)] text-[10px]",
                              selected
                                ? "bg-[var(--ink)] text-[var(--paper)]"
                                : "bg-transparent",
                            )}
                          >
                            {selected && <Check className="h-2.5 w-2.5" />}
                          </span>
                          <span className="truncate">{o.nama}</span>
                        </span>
                        <span
                          className={cn(
                            "tabular shrink-0 text-[11px] font-extrabold",
                            o.prog.tunggakanRp > 0
                              ? "text-[var(--red)]"
                              : "text-[var(--green)]",
                          )}
                        >
                          {o.prog.tunggakanRp > 0
                            ? `−${formatRupiah(o.prog.tunggakanRp)}`
                            : "Lunas"}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tanggal & Nominal */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ukSetorTanggal">Tanggal Setor *</Label>
            <OsisDatePicker
              id="ukSetorTanggal"
              type="date"
              required
              value={form.tanggal}
              onChange={(v) => setForm((p) => ({ ...p, tanggal: v }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ukSetorNominal">Nominal (Rp) *</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                Rp
              </span>
              <Input
                id="ukSetorNominal"
                inputMode="numeric"
                required
                placeholder="0"
                value={form.nominalRaw}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    nominalRaw: formatRupiahInput(e.target.value),
                  }))
                }
                className="pl-9 font-black tabular"
              />
            </div>
          </div>
        </div>

        {/* Quick Nominal Chips */}
        <div className="flex flex-wrap gap-1.5">
          {quickNominalChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  nominalRaw: formatRupiahInput(chip.val),
                }))
              }
              className="cursor-pointer"
            >
              <Badge variant={chip.highlight ? "yellow" : "outline"}>
                {chip.label}
              </Badge>
            </button>
          ))}
        </div>

        {/* Live FIFO Auto-Preview */}
        <div
          className={cn(
            "rounded-[14px] border-2 p-3 text-xs font-semibold space-y-1",
            fifoAutoPreview
              ? "border-[var(--green)] bg-[var(--green-bg)] text-[var(--ink)]"
              : "border-dashed border-[var(--bd)]/50 bg-[var(--paper-2)]/60 text-[var(--gray)]",
          )}
        >
          {!fifoAutoPreview ? (
            <span>
              Pilih anggota dan masukkan nominal untuk melihat minggu yang
              otomatis tercentang.
            </span>
          ) : (
            <>
              {fifoAutoPreview.baruLunas.length > 0 && (
                <div>
                  Otomatis menceklis{" "}
                  <b>{fifoAutoPreview.baruLunas.length} minggu</b>:{" "}
                  <span className="font-black text-[var(--green)]">
                    {fifoAutoPreview.baruLunas
                      .slice(0, 5)
                      .map((w) => `M${w.nomor} (${fmtPendek(w.senin)})`)
                      .join(", ")}
                    {fifoAutoPreview.baruLunas.length > 5
                      ? ` +${fifoAutoPreview.baruLunas.length - 5} minggu lainnya`
                      : ""}{" "}
                    ✓
                  </span>
                </div>
              )}
              {fifoAutoPreview.cicilBaru && (
                <div>
                  Masuk cicilan{" "}
                  <b>M{fifoAutoPreview.cicilBaru.nomor}</b> (
                  {formatRupiah(fifoAutoPreview.cicilBaru.terbayar)} /{" "}
                  {formatRupiah(fifoAutoPreview.cicilBaru.tarif)})
                </div>
              )}
              {fifoAutoPreview.baruLunas.length === 0 &&
                !fifoAutoPreview.cicilBaru && (
                  <div>
                    Menambah saldo kas <b>{fifoAutoPreview.nama}</b> sebesar{" "}
                    <b>{formatRupiah(fifoAutoPreview.nom)}</b>.
                  </div>
                )}
            </>
          )}
        </div>

        {/* Catatan */}
        <div className="space-y-1.5">
          <Label htmlFor="ukSetorCatatan">Catatan (opsional)</Label>
          <Input
            id="ukSetorCatatan"
            maxLength={300}
            placeholder="Contoh: Bayar tunai rapat / transfer"
            value={form.catatan}
            onChange={(e) =>
              setForm((p) => ({ ...p, catatan: e.target.value }))
            }
          />
        </div>
      </form>
    </OsisSheet>
  );
}
