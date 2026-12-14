import * as React from "react";
import {
  Calendar,
  CheckCheck,
  ClipboardCheck,
  Copy,
  Loader2,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  normText,
  type AbsensiAcaraRow,
  type AbsensiPanitiaRow,
  type PanitiaInputItem,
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
import { parseNamaBebas, type RosterCandidate } from "./panitia-helpers";

export interface PanitiaAcaraSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formEditId: number | null;
  savingForm: boolean;
  formNama: string;
  setFormNama: React.Dispatch<React.SetStateAction<string>>;
  formTanggal: string;
  setFormTanggal: React.Dispatch<React.SetStateAction<string>>;
  formLokasi: string;
  setFormLokasi: React.Dispatch<React.SetStateAction<string>>;
  formCatatan: string;
  setFormCatatan: React.Dispatch<React.SetStateAction<string>>;
  formTahunFokus: number;
  setFormTahunFokus: React.Dispatch<React.SetStateAction<number>>;
  formSearch: string;
  setFormSearch: React.Dispatch<React.SetStateAction<string>>;
  formSalinId: string;
  setFormSalinId: React.Dispatch<React.SetStateAction<string>>;
  formDipilih: PanitiaInputItem[];
  setFormDipilih: React.Dispatch<React.SetStateAction<PanitiaInputItem[]>>;
  salinCandidates: AbsensiAcaraRow[];
  panitiaByAcara: (acaraId: number) => AbsensiPanitiaRow[];
  tahunAktifRoster: number[];
  formTersedia: RosterCandidate[];
  formTersediaGrouped: Array<[number | "?", RosterCandidate[]]>;
  formCustomCandidates: string[];
  rosterSiap: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onSalinDariAcaraLain: () => void;
  onPilihSemuaTersedia: () => void;
  onAddPanitia: (nama: string, tahun: number | null, sie?: string) => void;
  onAddCustomNames: () => void;
  draftBanner?: React.ReactNode;
}

export function PanitiaAcaraSheet({
  open,
  onOpenChange,
  formEditId,
  savingForm,
  formNama,
  setFormNama,
  formTanggal,
  setFormTanggal,
  formLokasi,
  setFormLokasi,
  formCatatan,
  setFormCatatan,
  formTahunFokus,
  setFormTahunFokus,
  formSearch,
  setFormSearch,
  formSalinId,
  setFormSalinId,
  formDipilih,
  setFormDipilih,
  salinCandidates,
  panitiaByAcara,
  tahunAktifRoster,
  formTersedia,
  formTersediaGrouped,
  formCustomCandidates,
  rosterSiap,
  onSubmit,
  onSalinDariAcaraLain,
  onPilihSemuaTersedia,
  onAddPanitia,
  onAddCustomNames,
  draftBanner,
}: PanitiaAcaraSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      title={formEditId ? "Edit Acara & Daftar Panitia" : "Buat Acara Panitia"}
      subtitle="Isi detail hari acara dan tetapkan panitia (dari data anggota OSIS atau nama bebas siapa saja)."
      icon={UserCheck}
      iconTone="yellow"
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
          <Button type="submit" form="ap-acara-form" disabled={savingForm}>
            {savingForm && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan Acara &amp; Panitia</span>
          </Button>
        </>
      }
    >
      {draftBanner && <div className="mb-3">{draftBanner}</div>}
      <form id="ap-acara-form" onSubmit={onSubmit} className="osis-fcols">
        {/* Left Column: Detail Acara + Roster Picker */}
        <div className="osis-fstack">
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <Calendar className="h-4 w-4 text-[var(--red)]" />
                <span>Detail Acara</span>
              </span>
              <span className="osis-fsec-tag">Utama</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ap-nama">Nama Acara</Label>
                <Input
                  id="ap-nama"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="cth: Classmeeting Hari 1 / MPLS"
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ap-tgl">Tanggal Acara</Label>
                <OsisDatePicker
                  id="ap-tgl"
                  type="date"
                  value={formTanggal}
                  onChange={setFormTanggal}
                  required
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ap-lokasi">
                  Lokasi / Titik Kumpul (opsional)
                </Label>
                <Input
                  id="ap-lokasi"
                  value={formLokasi}
                  onChange={(e) => setFormLokasi(e.target.value)}
                  placeholder="cth: Lapangan Utama / Aula"
                  maxLength={100}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ap-catatan">Catatan Singkat (opsional)</Label>
                <Input
                  id="ap-catatan"
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="cth: Kumpul jam 06.30 pakai PDH"
                  maxLength={240}
                />
              </div>
            </div>
          </div>

          {/* Picker Section */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <UserPlus className="h-4 w-4 text-[var(--red)]" />
                <span>Pilih / Tambah Panitia</span>
              </span>
              <span className="osis-fsec-tag">
                {formTersedia.length} anggota
              </span>
            </div>

              {salinCandidates.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex-1 min-w-[160px]">
                    <Select
                      value={formSalinId || "__none__"}
                      onValueChange={(v) =>
                        setFormSalinId(v === "__none__" ? "" : v)
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Salin dari acara lain..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">
                          — Pilih acara sebelumnya —
                        </SelectItem>
                        {salinCandidates.map((a) => (
                          <SelectItem key={a.id} value={String(a.id)}>
                            {a.nama_acara} ({panitiaByAcara(a.id).length} org)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={onSalinDariAcaraLain}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Panitia</span>
                  </Button>
                </div>
              )}

              {tahunAktifRoster.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={formTahunFokus === 0 ? "dark" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setFormTahunFokus(0)}
                  >
                    Semua ({tahunAktifRoster.join("/")})
                  </Button>
                  {tahunAktifRoster.map((y) => (
                    <Button
                      key={y}
                      type="button"
                      size="sm"
                      variant={formTahunFokus === y ? "dark" : "outline"}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setFormTahunFokus(y)}
                    >
                      Periode {y}
                    </Button>
                  ))}
                </div>
              )}

              <div className="flex gap-1.5">
                <Input
                  value={formSearch}
                  onChange={(e) => setFormSearch(e.target.value)}
                  onPaste={(e) => {
                    const txt = e.clipboardData.getData("text");
                    if (!txt || !/[\r\n]/.test(txt)) return;
                    e.preventDefault();
                    const clean = txt
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .join(", ");
                    setFormSearch((prev) =>
                      (prev ? `${prev}, ${clean}` : clean).slice(0, 2000),
                    );
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.ctrlKey &&
                      !e.metaKey &&
                      !e.shiftKey
                    ) {
                      e.preventDefault();
                      const parsed = parseNamaBebas(formSearch);
                      if (parsed.length > 1) {
                        onAddCustomNames();
                        return;
                      }
                      if (formTersedia.length > 0) {
                        onAddPanitia(
                          formTersedia[0].nama,
                          formTersedia[0].tahun,
                        );
                      } else {
                        onAddCustomNames();
                      }
                    }
                  }}
                  placeholder="Cari anggota atau ketik nama bebas (pisah koma/paste)..."
                  maxLength={2000}
                  className="h-9"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onPilihSemuaTersedia}
                  className="shrink-0 h-9"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Pilih Semua</span>
                </Button>
              </div>

              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {formCustomCandidates.length > 0 && (
                  <button
                    type="button"
                    onClick={onAddCustomNames}
                    className="flex w-full items-center justify-between gap-2 rounded-[10px] border-2 border-dashed border-[var(--red)] bg-[var(--red)]/10 px-3 py-2 text-left text-xs font-extrabold text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <UserPlus className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {formCustomCandidates.length > 1
                          ? `Tambah ${formCustomCandidates.length} nama bebas: ${formCustomCandidates.slice(0, 3).join(", ")}${formCustomCandidates.length > 3 ? ", ..." : ""}`
                          : `Tambah "${formCustomCandidates[0]}" sebagai nama bebas`}
                      </span>
                    </span>
                    <Badge variant="default" className="shrink-0">
                      {formCustomCandidates.length > 1 ? "Multi" : "Bebas"}
                    </Badge>
                  </button>
                )}

                {formTersedia.length === 0 ? (
                  <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                    {rosterSiap
                      ? formSearch.trim()
                        ? formCustomCandidates.length > 0
                          ? "Tidak ada di data anggota OSIS. Klik tombol di atas atau tekan Enter."
                          : "Nama tersebut sudah ada di daftar panitia."
                        : "Semua anggota pada filter ini sudah masuk daftar panitia. Ketik nama siapa saja di kolom atas untuk tambah bebas."
                      : "Memuat daftar pengurus..."}
                  </div>
                ) : (
                  formTersediaGrouped.map(([th, items]) => (
                    <div key={String(th)} className="space-y-1">
                      <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-black uppercase text-[var(--gray)]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {th === "?" ? "Tanpa Tahun" : `Periode ${th}`}
                        </span>
                        <span>{items.length}</span>
                      </div>
                      {items.map((a) => (
                        <button
                          key={`${a.nama}-${a.tahun ?? "x"}`}
                          type="button"
                          onClick={() => onAddPanitia(a.nama, a.tahun)}
                          className="flex w-full items-center justify-between gap-2 rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                            <span className="truncate">{a.nama}</span>
                          </span>
                          {(a.jabatan || a.kelas) && (
                            <span className="ml-2 shrink-0 text-[10px] font-semibold text-[var(--gray)]">
                              {[a.jabatan, a.kelas].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

        {/* Right Column: Selected Panitia List */}
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <ClipboardCheck className="h-4 w-4 text-[var(--red)]" />
              <span>Panitia Ditetapkan ({formDipilih.length} orang)</span>
            </span>
            {formDipilih.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-[var(--red)]"
                onClick={() => setFormDipilih([])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Kosongkan</span>
              </Button>
            )}
          </div>

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {formDipilih.length === 0 ? (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-8 text-center text-xs font-semibold text-[var(--gray)]">
                Belum ada panitia dipilih. Pilih dari data anggota atau ketik
                nama bebas di kolom kiri.
              </div>
            ) : (
              formDipilih.map((item, idx) => (
                <div
                  key={`${normText(item.nama)}-${idx}`}
                  className="flex flex-col gap-1.5 rounded-[12px] border-2 border-[var(--line)] bg-[var(--surface)] p-2.5 sm:flex-row sm:items-center"
                >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-5 text-center font-mono text-[11px] font-black text-[var(--gray)]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-xs font-extrabold">
                        {item.nama}
                      </span>
                      <Badge
                        variant={item.tahun ? "outline" : "yellow"}
                        className="shrink-0 px-1.5 py-0 text-[10px]"
                      >
                        {item.tahun ? String(item.tahun) : "Bebas"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={item.sie}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormDipilih((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, sie: val } : x,
                            ),
                          );
                        }}
                        placeholder="Sie / tugas (opsional)"
                        maxLength={60}
                        className="h-8 text-xs sm:w-44"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          setFormDipilih((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        title="Hapus dari panitia"
                        className="h-8 w-8 text-[var(--red)] hover:text-[var(--red)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
      </form>
    </OsisSheet>
  );
}
