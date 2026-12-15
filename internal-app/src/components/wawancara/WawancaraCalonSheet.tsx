import * as React from "react";
import { Loader2, Plus, Save, UserPlus, Users, X } from "lucide-react";
import type { OsisSeniorItem, WawancaraCalon } from "@/api/wawancara";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface CalonFormValues {
  id: number | null;
  nama: string;
  kelas: string;
  keterangan: string;
  tanggal: string;
  pewawancaraIds: number[];
}

interface WawancaraCalonSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCalon: WawancaraCalon | null;
  initialPewawancaraIds: number[];
  seniorList: OsisSeniorItem[];
  saving: boolean;
  onSubmit: (values: CalonFormValues) => Promise<void>;
}

export function WawancaraCalonSheet({
  open,
  onOpenChange,
  editingCalon,
  initialPewawancaraIds,
  seniorList,
  saving,
  onSubmit,
}: WawancaraCalonSheetProps) {
  const [nama, setNama] = React.useState("");
  const [kelas, setKelas] = React.useState("");
  const [keterangan, setKeterangan] = React.useState("");
  const [tanggal, setTanggal] = React.useState("");
  const [pewIds, setPewIds] = React.useState<number[]>([]);
  const [pickVal, setPickVal] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setNama(editingCalon?.nama || "");
    setKelas(editingCalon?.kelas || "");
    setKeterangan(editingCalon?.keterangan || "");
    setTanggal(editingCalon?.tanggal || "");
    setPewIds(initialPewawancaraIds);
    setPickVal("");
  }, [open, editingCalon, initialPewawancaraIds]);

  const availableOptions = React.useMemo(
    () =>
      seniorList
        .filter((s) => !pewIds.includes(s.id))
        .map((s) => ({
          value: String(s.id),
          label: s.nama + (s.jabatan ? ` · ${s.jabatan}` : ""),
        })),
    [seniorList, pewIds],
  );

  function addPewawancara(rawId: string) {
    const id = Number(rawId);
    if (!Number.isFinite(id) || id <= 0) return;
    setPewIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setPickVal("");
  }

  function removePewawancara(id: number) {
    setPewIds((prev) => prev.filter((x) => x !== id));
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!nama.trim() || saving) return;
    await onSubmit({
      id: editingCalon?.id ?? null,
      nama: nama.trim(),
      kelas: kelas.trim(),
      keterangan: keterangan.trim(),
      tanggal,
      pewawancaraIds: pewIds,
    });
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingCalon ? "Edit Calon OSIS" : "Tambah Calon OSIS"}
      subtitle="Isi identitas calon pengurus dan tugaskan pewawancara yang berhak mencatat sesi."
      icon={UserPlus}
      iconTone="red"
      badge={editingCalon ? "Edit" : "Baru"}
      badgeTone={editingCalon ? "edit" : "new"}
      size="wide"
      onSubmitShortcut={() => void handleSubmit()}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            type="button"
            disabled={saving || !nama.trim()}
            onClick={() => void handleSubmit()}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{editingCalon ? "Simpan Perubahan" : "Simpan Calon"}</span>
          </Button>
        </>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Identitas Calon */}
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] pb-2">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
              Data Calon
            </span>
            <Badge variant="yellow">Utama</Badge>
          </div>

          <div className="space-y-1">
            <Label htmlFor="ww-calon-nama">Nama Lengkap *</Label>
            <Input
              id="ww-calon-nama"
              maxLength={80}
              required
              autoFocus
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="cth: Maulidyna Almahira Renaldi"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="ww-calon-kelas">Kelas</Label>
              <Input
                id="ww-calon-kelas"
                maxLength={40}
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder="cth: X PPLG 1"
              />
            </div>

            <div className="space-y-1">
              <Label>Tanggal Wawancara</Label>
              <OsisDatePicker
                type="date"
                value={tanggal}
                onChange={setTanggal}
                placeholder="Pilih tanggal..."
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="ww-calon-ket">Keterangan / Jadwal (opsional)</Label>
            <Input
              id="ww-calon-ket"
              maxLength={120}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="cth: Gelombang 1 · No. Urut 04 · Sesi Pagi"
            />
          </div>
        </div>

        {/* Penugasan Pewawancara */}
        <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] pb-2">
            <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
              <Users className="h-3.5 w-3.5 text-[var(--red)]" />
              Pewawancara ({pewIds.length})
            </span>
            <Badge variant="secondary">Jumlah bebas</Badge>
          </div>

          <p className="text-xs font-semibold text-[var(--gray)]">
            Semua pewawancara yang ditugaskan punya hak sama untuk mencatat jawaban sesi ini secara kolaboratif.
          </p>

          <div className="space-y-1">
            <Label>Tambah Pewawancara</Label>
            <OsisDropdown
              value={pickVal}
              onChange={addPewawancara}
              placeholder="+ Pilih pengurus OSIS..."
              options={availableOptions}
            />
          </div>

          {pewIds.length === 0 ? (
            <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] p-4 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada pewawancara ditugaskan (bisa diatur nanti di dalam sesi).
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {pewIds.map((id) => {
                const s = seniorList.find((x) => x.id === id);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] pl-3 pr-1.5 py-1 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
                  >
                    <span>{s ? s.nama : `#${id}`}</span>
                    {s?.jabatan && (
                      <span className="text-[10px] font-bold text-[var(--gray)]">
                        · {s.jabatan}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePewawancara(id)}
                      className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--paper-2)] text-[var(--gray)] hover:bg-[var(--red)] hover:text-white transition-colors cursor-pointer"
                      title="Hapus pewawancara"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {availableOptions.length > 0 && pewIds.length === 0 && (
            <div className="pt-1 text-[11px] font-bold text-[var(--gray)] flex items-center gap-1">
              <Plus className="h-3 w-3" /> Pilih dari dropdown di atas untuk langsung menambahkan.
            </div>
          )}
        </div>
      </form>
    </OsisSheet>
  );
}
