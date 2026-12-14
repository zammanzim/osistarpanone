import type { Dispatch, ReactNode, SetStateAction } from "react";
import { GraduationCap, Layers, Loader2, Save } from "lucide-react";
import type { MasterAngkatanRow, PeriodeOption } from "@/api/superadmin";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AngkatanFormState } from "./superadmin-users-helpers";

export interface MasterAngkatanSheetProps {
  open: boolean;
  editingAng: MasterAngkatanRow | null;
  form: AngkatanFormState;
  onFormChange: Dispatch<SetStateAction<AngkatanFormState>>;
  periodeList: PeriodeOption[];
  isPending: boolean;
  onClose: () => void;
  onSave: () => void;
  draftBanner?: ReactNode;
}

export function MasterAngkatanSheet({
  open,
  editingAng,
  form,
  onFormChange,
  periodeList,
  isPending,
  onClose,
  onSave,
  draftBanner,
}: MasterAngkatanSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && !isPending && onClose()}
      title={editingAng ? "Edit Master Angkatan" : "Tambah Master Angkatan"}
      subtitle="Kelola master angkatan untuk pengelompokan akun & arsip data OSIS."
      icon={Layers}
      iconTone="blue"
      size="wide"
      onSubmitShortcut={() => {
        if (!isPending) onSave();
      }}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button type="button" disabled={isPending} onClick={onSave}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{editingAng ? "Simpan Perubahan" : "Tambah Angkatan"}</span>
          </Button>
        </>
      }
    >
      {draftBanner && <div className="mb-3">{draftBanner}</div>}
      <div className="osis-fcols">
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <Layers className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Identitas Angkatan</span>
            </span>
            <span className="osis-fsec-tag">Wajib</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="angKode">
              Kode Unik (kapital, angka, _ atau -)
            </Label>
            <Input
              id="angKode"
              value={form.kode}
              onChange={(e) =>
                onFormChange((f) => ({
                  ...f,
                  kode: e.target.value.toUpperCase(),
                }))
              }
              placeholder="cth: ADIABI-5"
              maxLength={40}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="angNama">Nama Angkatan</Label>
            <Input
              id="angNama"
              value={form.nama}
              onChange={(e) =>
                onFormChange((f) => ({ ...f, nama: e.target.value }))
              }
              placeholder="cth: ADIABI JILID 5"
              maxLength={80}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="angUrutan">Urutan Jilid / Periode</Label>
            <Input
              id="angUrutan"
              type="number"
              value={form.urutan}
              onChange={(e) =>
                onFormChange((f) => ({ ...f, urutan: e.target.value }))
              }
              placeholder="cth: 5"
            />
          </div>
        </div>

        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <GraduationCap className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Periode &amp; Status</span>
            </span>
            <span className="osis-fsec-tag">Pengaturan</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="angTahun">Tautkan Tahun Periode (opsional)</Label>
            <OsisDropdown
              id="angTahun"
              value={form.tahun}
              onChange={(v) => onFormChange((f) => ({ ...f, tahun: v }))}
              options={[
                { value: "", label: "— Tanpa tautan tahun —" },
                ...periodeList.map((p) => ({
                  value: String(p.tahun),
                  label: p.aktif ? `${p.tahun} (Aktif)` : String(p.tahun),
                })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="angStatus">Status Angkatan</Label>
            <OsisDropdown
              id="angStatus"
              value={form.aktif}
              onChange={(v) => onFormChange((f) => ({ ...f, aktif: v }))}
              options={[
                { value: "1", label: "Aktif" },
                { value: "0", label: "Arsip (Nonaktif)" },
              ]}
            />
          </div>
        </div>
      </div>
    </OsisSheet>
  );
}
