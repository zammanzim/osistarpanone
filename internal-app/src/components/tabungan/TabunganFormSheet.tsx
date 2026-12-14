import type * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Loader2,
  PiggyBank,
  Search,
} from "lucide-react";
import { formatRupiahInput } from "@/api/keuangan";
import type { TabunganRow } from "@/api/tabungan";
import { normNama } from "@/api/uang-kas";
import { cn, formatRupiah } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  PickerRosterGroup,
  TabunganFormSaldoInfo,
  TabunganFormState,
} from "./tabungan-helpers";

export interface TabunganFormSheetProps {
  open: boolean;
  editingRow: TabunganRow | null;
  form: TabunganFormState;
  setForm: React.Dispatch<React.SetStateAction<TabunganFormState>>;
  namaLocked: boolean;
  onUnlockNama: () => void;
  namaSearch: string;
  onNamaSearchChange: (val: string) => void;
  anggotaLoading: boolean;
  pickerRosterByYear: PickerRosterGroup[];
  formSaldoInfo: TabunganFormSaldoInfo;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: () => void;
  draftRestored?: boolean;
  draftSavedAt?: number | null;
  onDiscardDraft?: () => void;
}

export function TabunganFormSheet({
  open,
  editingRow,
  form,
  setForm,
  namaLocked,
  onUnlockNama,
  namaSearch,
  onNamaSearchChange,
  anggotaLoading,
  pickerRosterByYear,
  formSaldoInfo,
  isSaving,
  onClose,
  onSubmit,
  draftRestored = false,
  draftSavedAt = null,
  onDiscardDraft,
}: TabunganFormSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={
        editingRow ? "Edit Transaksi Tabungan" : "Tambah Transaksi Tabungan"
      }
      subtitle="Pilih jenis setoran atau penarikan dan nama pengurus dari daftar anggota."
      icon={PiggyBank}
      iconTone={form.jenis === "keluar" ? "red" : "green"}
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
            form="tabungan-form"
            disabled={isSaving || formSaldoInfo.saldoKurang}
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {editingRow
                ? "Simpan Perubahan"
                : form.jenis === "keluar"
                  ? "Simpan Penarikan"
                  : "Simpan Setoran"}
            </span>
          </Button>
        </>
      }
    >
      <form
        id="tabungan-form"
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
        {/* Jenis Toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setForm((p) => ({ ...p, jenis: "masuk" }))}
            className={cn(
              "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
              form.jenis === "masuk"
                ? "border-[var(--bd)] bg-[var(--green)] text-white shadow-[3px_3px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
            )}
          >
            <ArrowDownLeft className="h-4 w-4" />
            Setoran (+)
          </button>
          <button
            type="button"
            onClick={() => setForm((p) => ({ ...p, jenis: "keluar" }))}
            className={cn(
              "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
              form.jenis === "keluar"
                ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[3px_3px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
            )}
          >
            <ArrowUpRight className="h-4 w-4" />
            Penarikan (−)
          </button>
        </div>

        {/* Searchable Member Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Nama Penabung *</Label>
            {namaLocked && !editingRow && (
              <button
                type="button"
                onClick={onUnlockNama}
                className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
              >
                Ganti penabung
              </button>
            )}
          </div>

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
            {form.nama && (
              <Badge variant="dark" className="text-[10px]">
                Terpilih
              </Badge>
            )}
          </div>

          {!namaLocked && (
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
                <Input
                  value={namaSearch}
                  onChange={(e) => onNamaSearchChange(e.target.value)}
                  placeholder="Cari nama dari daftar anggota..."
                  className="h-9 pl-8 text-xs"
                />
              </div>

              <div className="max-h-44 overflow-y-auto rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                {anggotaLoading ? (
                  <div className="p-4 text-center text-xs font-semibold text-[var(--gray)]">
                    Memuat daftar anggota...
                  </div>
                ) : pickerRosterByYear.length === 0 ? (
                  <div className="p-4 text-center text-xs font-semibold text-[var(--gray)]">
                    Tidak ada nama yang cocok.
                  </div>
                ) : (
                  pickerRosterByYear.map((group) => (
                    <div key={group.tahun}>
                      <div className="sticky top-0 flex items-center justify-between border-y border-[var(--line)] bg-[var(--paper-2)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--gray)] first:border-t-0">
                        <span>Periode {group.tahun}</span>
                        <span>{group.names.length}</span>
                      </div>
                      <div className="divide-y divide-[var(--line)]">
                        {group.names.map((n) => {
                          const selected = normNama(n) === normNama(form.nama);
                          return (
                            <button
                              key={`${group.tahun}-${n}`}
                              type="button"
                              onClick={() =>
                                setForm((p) => ({ ...p, nama: n }))
                              }
                              className={cn(
                                "flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer",
                                selected
                                  ? "bg-[var(--yellow)]/35 font-black"
                                  : "hover:bg-[var(--paper-2)]/70",
                              )}
                            >
                              <span
                                className={cn(
                                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--bd)]",
                                  selected
                                    ? "bg-[var(--ink)] text-[var(--paper)]"
                                    : "bg-transparent",
                                )}
                              >
                                {selected && <Check className="h-2.5 w-2.5" />}
                              </span>
                              <span className="truncate">{n}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tanggal & Nominal */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="tabTanggal">Tanggal *</Label>
            <OsisDatePicker
              id="tabTanggal"
              type="date"
              required
              value={form.tanggal}
              onChange={(v) => setForm((p) => ({ ...p, tanggal: v }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tabNominal">Nominal (Rp) *</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                Rp
              </span>
              <Input
                id="tabNominal"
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

        {form.nama.trim() && (
          <div
            className={cn(
              "rounded-[14px] border-2 px-3 py-2.5 text-xs font-bold space-y-1",
              formSaldoInfo.saldoKurang
                ? "border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                : "border-dashed border-[var(--bd)] bg-[var(--paper-2)]/70 text-[var(--ink)]",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Saldo tersedia {form.nama.trim()}:{" "}
                <b className="tabular">
                  {formatRupiah(formSaldoInfo.saldoTanpaEdit)}
                </b>
              </span>
              {formSaldoInfo.nominal > 0 && (
                <span className="tabular font-black">
                  Sesudah: {formatRupiah(formSaldoInfo.saldoSetelah)}
                </span>
              )}
            </div>
            {formSaldoInfo.saldoSetelah < 0 && (
              <p className="text-[11px] font-extrabold">
                Penarikan melebihi saldo tersedia — saldo tabungan tidak boleh
                minus.
              </p>
            )}
            {formSaldoInfo.saldoAsalSetelah < 0 && (
              <p className="text-[11px] font-extrabold">
                Memindahkan setoran ini membuat saldo {editingRow?.nama} menjadi
                minus ({formatRupiah(formSaldoInfo.saldoAsalSetelah)}).
              </p>
            )}
          </div>
        )}
      </form>
    </OsisSheet>
  );
}
