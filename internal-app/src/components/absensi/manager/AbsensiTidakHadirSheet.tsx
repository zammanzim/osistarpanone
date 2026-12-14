import * as React from "react";
import {
  CalendarDays,
  ClipboardCheck,
  Loader2,
  Plus,
  Trash2,
  Users,
  UserX,
} from "lucide-react";
import {
  fmtTanggalPanjang,
  labelAbsensiStatus,
  type AbsensiTidakHadirStatus,
} from "@/api/absensi";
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
import {
  grupByTahun,
  labelTahun,
  type DraftTidakHadirRow,
  type FormPickerData,
} from "./absensi-manager-helpers";

export type AbsensiFormMode = "create" | "kegiatan" | "pengurus";

export interface AbsensiTidakHadirSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formMode: AbsensiFormMode;
  isKegiatan: boolean;
  editTanggal: string | null;
  savingForm: boolean;
  formTanggal: string;
  onFormTanggalChange: (next: string) => void;
  formKegiatan: string;
  setFormKegiatan: React.Dispatch<React.SetStateAction<string>>;
  formSearch: string;
  setFormSearch: React.Dispatch<React.SetStateAction<string>>;
  formPickerData: FormPickerData;
  rosterFokusCount: number;
  formRows: DraftTidakHadirRow[];
  setFormRows: React.Dispatch<React.SetStateAction<DraftTidakHadirRow[]>>;
  onAddPerson: (nama: string) => void;
  onSave: () => void;
  draftBanner?: React.ReactNode;
}

export function AbsensiTidakHadirSheet({
  open,
  onOpenChange,
  formMode,
  isKegiatan,
  editTanggal,
  savingForm,
  formTanggal,
  onFormTanggalChange,
  formKegiatan,
  setFormKegiatan,
  formSearch,
  setFormSearch,
  formPickerData,
  rosterFokusCount,
  formRows,
  setFormRows,
  onAddPerson,
  onSave,
  draftBanner,
}: AbsensiTidakHadirSheetProps) {
  const isEditKegiatan = formMode === "kegiatan";
  const isEditPengurus = formMode === "pengurus";

  const sheetTitle = isEditKegiatan
    ? "Edit Detail Kegiatan"
    : isEditPengurus
      ? "Edit Pengurus Tidak Hadir"
      : "Tambah Ketidakhadiran";

  const sheetSubtitle = isEditKegiatan
    ? editTanggal
      ? `Ubah tanggal atau nama kegiatan untuk sesi ${fmtTanggalPanjang(editTanggal)}.`
      : "Ubah tanggal atau nama kegiatan."
    : isEditPengurus
      ? `${fmtTanggalPanjang(editTanggal || formTanggal)}${formKegiatan.trim() ? ` · ${formKegiatan.trim()}` : ""}`
      : "Pilih pengurus di kiri lalu lengkapi status izin, sakit, atau alpha di kanan.";

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      size={isEditKegiatan ? "compact" : "wide"}
      title={sheetTitle}
      subtitle={sheetSubtitle}
      icon={isEditKegiatan ? CalendarDays : isEditPengurus ? Users : ClipboardCheck}
      iconTone="yellow"
      onSubmitShortcut={onSave}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={savingForm}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button type="button" disabled={savingForm} onClick={onSave}>
            {savingForm && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan</span>
          </Button>
        </>
      }
    >
      {draftBanner && <div className="mb-3">{draftBanner}</div>}
      {isEditKegiatan ? (
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="abs-form-tgl">Tanggal</Label>
            <OsisDatePicker
              id="abs-form-tgl"
              type="date"
              value={formTanggal}
              onChange={onFormTanggalChange}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="abs-form-keg">Nama Kegiatan</Label>
            <Input
              id="abs-form-keg"
              value={formKegiatan}
              onChange={(e) => setFormKegiatan(e.target.value)}
              placeholder={
                isKegiatan ? "cth: LDKS / Classmeeting" : "cth: Kumpulan rutin"
              }
              maxLength={120}
            />
          </div>
        </div>
      ) : (
        <div className="osis-fcols">
          {/* Left: Detail Kegiatan (hanya mode create) + Roster Picker */}
          <div className="osis-fstack">
            {!isEditPengurus && (
              <div className="osis-fsec">
                <div className="osis-fsec-head">
                  <span className="osis-fsec-lbl">
                    <CalendarDays className="h-4 w-4 text-[var(--red)]" />
                    <span>Detail Kegiatan</span>
                  </span>
                  <span className="osis-fsec-tag">Utama</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="abs-form-tgl">Tanggal</Label>
                    <OsisDatePicker
                      id="abs-form-tgl"
                      type="date"
                      value={formTanggal}
                      onChange={onFormTanggalChange}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="abs-form-keg">Nama Kegiatan</Label>
                    <Input
                      id="abs-form-keg"
                      value={formKegiatan}
                      onChange={(e) => setFormKegiatan(e.target.value)}
                      placeholder={
                        isKegiatan
                          ? "cth: LDKS / Classmeeting"
                          : "cth: Kumpulan rutin"
                      }
                      maxLength={120}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="osis-fsec">
              <div className="osis-fsec-head">
                <span className="osis-fsec-lbl">
                  <Users className="h-4 w-4 text-[var(--red)]" />
                  <span>Pilih Pengurus</span>
                </span>
                <Badge variant="outline">
                  {formPickerData.tersedia.length} tersedia
                </Badge>
              </div>
              <Input
                value={formSearch}
                onChange={(e) => setFormSearch(e.target.value)}
                data-no-enter-submit="1"
                placeholder="Ketik nama... (ketuk buat pilih)"
                className="h-9"
              />
              <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                {formPickerData.tersedia.length === 0 ? (
                  <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                    {rosterFokusCount > 0
                      ? "Semua anggota tersaring / sudah dipilih."
                      : "Memuat anggota..."}
                  </div>
                ) : (
                  grupByTahun(formPickerData.tersedia).map(([th, items]) => (
                    <div key={String(th)} className="space-y-1">
                      <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-black uppercase text-[var(--gray)]">
                        <span>{labelTahun(th)}</span>
                        <span>{items.length}</span>
                      </div>
                      {items.map((p) => (
                        <button
                          key={`${p.nama}-${p.tahun ?? "x"}`}
                          type="button"
                          onClick={() => onAddPerson(p.nama)}
                          className="flex w-full items-center justify-between rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                            <span className="truncate">{p.nama}</span>
                          </span>
                          {p.kelas && (
                            <span className="ml-2 text-[10px] font-semibold text-[var(--gray)]">
                              {p.kelas}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ))
                )}

                {formPickerData.diblokir.length > 0 && (
                  <div className="space-y-1 pt-2">
                    <div className="px-1 text-[11px] font-black uppercase text-[var(--gray)]">
                      Sudah Tercatat Pada Tanggal Ini (
                      {formPickerData.diblokir.length})
                    </div>
                    {formPickerData.diblokir.map((p) => (
                      <div
                        key={`blk-${p.nama}-${p.tahun ?? "x"}`}
                        className="flex items-center justify-between rounded-[10px] border border-dashed border-[var(--line)] bg-[var(--paper-2)] px-3 py-1.5 text-xs font-semibold text-[var(--gray)] opacity-80"
                      >
                        <span className="truncate">{p.nama}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {labelAbsensiStatus(p.status)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Selected Tidak Hadir Rows */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <UserX className="h-4 w-4 text-[var(--red)]" />
                <span>Tidak Hadir</span>
              </span>
              <Badge variant="default">{formRows.length} dipilih</Badge>
              <p className="osis-fsec-desc">
                Isi status dan alasan singkat untuk tiap pengurus yang dipilih
                (wajib diisi untuk Izin &amp; Sakit).
              </p>
            </div>

            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {formRows.length === 0 ? (
                <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-8 text-center text-xs font-semibold text-[var(--gray)]">
                  Belum ada pengurus dipilih. Ketuk nama di kolom sebelah kiri.
                </div>
              ) : (
                formRows.map((row) => (
                  <div
                    key={row.key}
                    className="space-y-2 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-black">
                        {row.nama}
                      </span>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-sm"
                        className="h-7 w-7"
                        onClick={() =>
                          setFormRows((prev) =>
                            prev.filter((x) => x.key !== row.key),
                          )
                        }
                        title="Hapus baris"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Select
                        value={row.status}
                        onValueChange={(v) =>
                          setFormRows((prev) =>
                            prev.map((x) =>
                              x.key === row.key
                                ? {
                                    ...x,
                                    status: v as AbsensiTidakHadirStatus,
                                  }
                                : x,
                            ),
                          )
                        }
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="izin">Izin</SelectItem>
                          <SelectItem value="sakit">Sakit</SelectItem>
                          <SelectItem value="alpha">Alpha</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        value={row.alasan}
                        onChange={(e) =>
                          setFormRows((prev) =>
                            prev.map((x) =>
                              x.key === row.key
                                ? { ...x, alasan: e.target.value }
                                : x,
                            ),
                          )
                        }
                        placeholder={
                          row.status === "alpha"
                            ? "Alasan (opsional)"
                            : "Alasan wajib diisi..."
                        }
                        maxLength={500}
                        className="h-9"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </OsisSheet>
  );
}
