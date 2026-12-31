import * as React from "react";
import { ImagePlus, Loader2, Plus, Save, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import {
  getPemilihanFotoUrl,
  uploadPemilihanFoto,
  type PemilihanAnggotaItem,
  type PemilihanKandidat,
} from "@/api/pemilihan";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface DraftKandidat extends PemilihanKandidat {
  _key: string;
}

interface PemilihanKandidatSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  posisiNama: string;
  eventKode: string;
  initial: DraftKandidat | null;
  defaultNoUrut: number;
  onSave: (kandidat: DraftKandidat) => void;
}

export function PemilihanKandidatSheet({
  open,
  onOpenChange,
  posisiNama,
  eventKode,
  initial,
  defaultNoUrut,
  onSave,
}: PemilihanKandidatSheetProps) {
  const [noUrut, setNoUrut] = React.useState(defaultNoUrut);
  const [nama, setNama] = React.useState("");
  const [subjudul, setSubjudul] = React.useState("");
  const [fotoPath, setFotoPath] = React.useState("");
  const [anggota, setAnggota] = React.useState<PemilihanAnggotaItem[]>([]);
  const [visi, setVisi] = React.useState("");
  const [misi, setMisi] = React.useState("");
  const [program, setProgram] = React.useState("");
  const [uploading, setUploading] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    if (initial) {
      setNoUrut(initial.no_urut || 1);
      setNama(initial.nama || "");
      setSubjudul(initial.subjudul || "");
      setFotoPath(initial.foto_path || "");
      setAnggota(
        Array.isArray(initial.anggota)
          ? initial.anggota.map((a) => ({
              nama: a.nama || "",
              kelas: a.kelas || "",
              peran: a.peran || "",
            }))
          : [],
      );
      setVisi(initial.visi || "");
      setMisi(initial.misi || "");
      setProgram(initial.program || "");
    } else {
      setNoUrut(defaultNoUrut);
      setNama("");
      setSubjudul("");
      setFotoPath("");
      setAnggota([]);
      setVisi("");
      setMisi("");
      setProgram("");
    }
  }, [open, initial, defaultNoUrut]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (JPG, PNG, WebP).");
      return;
    }
    setUploading(true);
    try {
      const path = await uploadPemilihanFoto(file, eventKode || "event");
      setFotoPath(path);
      toast.success("Foto kandidat berhasil diunggah.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah foto kandidat.",
      );
    } finally {
      setUploading(false);
    }
  }

  function addAnggota() {
    setAnggota((prev) => [
      ...prev,
      { nama: "", kelas: "", peran: prev.length === 0 ? "Ketua" : prev.length === 1 ? "Wakil" : "" },
    ]);
  }

  function updateAnggota(
    idx: number,
    patch: Partial<PemilihanAnggotaItem>,
  ) {
    setAnggota((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  }

  function removeAnggota(idx: number) {
    setAnggota((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSubmit() {
    const cleanNama = nama.trim();
    if (!cleanNama) {
      toast.error("Nama kandidat atau paslon wajib diisi.");
      return;
    }
    const cleanAnggota = anggota
      .map((a) => ({
        nama: (a.nama || "").trim(),
        kelas: (a.kelas || "").trim(),
        peran: (a.peran || "").trim(),
      }))
      .filter((a) => a.nama);

    onSave({
      _key: initial?._key || `k-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      id: initial?.id ?? null,
      no_urut: Math.max(1, Number(noUrut) || 1),
      nama: cleanNama,
      subjudul: subjudul.trim(),
      foto_path: fotoPath.trim(),
      anggota: cleanAnggota,
      visi: visi.trim(),
      misi: misi.trim(),
      program: program.trim(),
      suara_count: initial?.suara_count,
    });
    onOpenChange(false);
  }

  const previewUrl = getPemilihanFotoUrl(fotoPath);

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={initial ? "Edit Kandidat" : "Tambah Kandidat"}
      subtitle={`Posisi: ${posisiNama}`}
      icon={UserPlus}
      iconTone="yellow"
      badge={initial ? "Edit" : "Baru"}
      size="default"
      onSubmitShortcut={handleSubmit}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={uploading}>
            <Save className="h-4 w-4" />
            <span>Simpan Kandidat</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-soft)] shadow-[3px_3px_0_var(--sh)]">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={nama || "Foto kandidat"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Users className="h-8 w-8 text-[var(--gray)]" />
              )}
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{fotoPath ? "Ganti" : "Foto"}</span>
              </Button>
              {fotoPath && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setFotoPath("")}
                >
                  <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                </Button>
              )}
            </div>
          </div>

          <div className="grid flex-1 gap-3">
            <div className="grid grid-cols-[96px_1fr] gap-2.5">
              <div className="space-y-1">
                <Label htmlFor="kand-no">No. Urut</Label>
                <Input
                  id="kand-no"
                  type="number"
                  min={1}
                  max={999}
                  value={noUrut}
                  onChange={(e) => setNoUrut(Number(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="kand-nama">Nama Kandidat / Paslon *</Label>
                <Input
                  id="kand-nama"
                  placeholder="cth: Budi Santoso / Budi & Sinta"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="kand-sub">Tagline / Kelas Singkat</Label>
              <Input
                id="kand-sub"
                placeholder="cth: XI TKJ 1 · Berani Berinovasi"
                value={subjudul}
                onChange={(e) => setSubjudul(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Anggota paslon / tim (opsional) */}
        <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-soft)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                Anggota / Paslon (Opsional)
              </div>
              <div className="text-[11px] font-semibold text-[var(--gray)]">
                Isi jika 1 kartu mewakili 2 orang (paslon) atau tim.
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addAnggota}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </Button>
          </div>
          {anggota.length > 0 && (
            <div className="space-y-2">
              {anggota.map((a, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--card)] p-2 sm:grid-cols-[1fr_110px_110px_auto]"
                >
                  <Input
                    placeholder="Nama lengkap"
                    value={a.nama}
                    onChange={(e) => updateAnggota(idx, { nama: e.target.value })}
                  />
                  <Input
                    placeholder="Kelas"
                    value={a.kelas || ""}
                    onChange={(e) => updateAnggota(idx, { kelas: e.target.value })}
                  />
                  <Input
                    placeholder="Peran"
                    value={a.peran || ""}
                    onChange={(e) => updateAnggota(idx, { peran: e.target.value })}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => removeAnggota(idx)}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--red)]" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="kand-visi">Visi</Label>
          <Textarea
            id="kand-visi"
            rows={2}
            placeholder="Tuliskan visi kandidat..."
            value={visi}
            onChange={(e) => setVisi(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="kand-misi">Misi</Label>
          <Textarea
            id="kand-misi"
            rows={3}
            placeholder="1. ...\n2. ...\n3. ..."
            value={misi}
            onChange={(e) => setMisi(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="kand-program">Program Unggulan (Opsional)</Label>
          <Textarea
            id="kand-program"
            rows={2}
            placeholder="Program kerja andalan bila terpilih..."
            value={program}
            onChange={(e) => setProgram(e.target.value)}
          />
        </div>
      </div>
    </OsisSheet>
  );
}
