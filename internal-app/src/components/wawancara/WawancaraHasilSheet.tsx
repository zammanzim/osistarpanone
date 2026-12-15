import * as React from "react";
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  Hourglass,
  Loader2,
  Plus,
  Save,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type {
  PengurusKakakAsuh,
  WawancaraCalon,
  WawancaraHasilStatus,
  WawancaraTemplates,
} from "@/api/wawancara";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import {
  parseKakasuhList,
  renderTemplateLines,
} from "@/components/wawancara/wawancara-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface WawancaraHasilSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  calon: WawancaraCalon | null;
  pengurusAktif: PengurusKakakAsuh[];
  templates: WawancaraTemplates;
  saving: boolean;
  onSave: (params: {
    calonId: number;
    hasil: WawancaraHasilStatus;
    diumumkan: boolean;
    kakasuhList: string[];
  }) => Promise<void>;
}

export function WawancaraHasilSheet({
  open,
  onOpenChange,
  calon,
  pengurusAktif,
  templates,
  saving,
  onSave,
}: WawancaraHasilSheetProps) {
  const [hasil, setHasil] = React.useState<WawancaraHasilStatus>("");
  const [diumumkan, setDiumumkan] = React.useState(false);
  const [kaList, setKaList] = React.useState<string[]>([]);
  const [pickKa, setPickKa] = React.useState("");
  const [manualKa, setManualKa] = React.useState("");

  React.useEffect(() => {
    if (!open || !calon) return;
    setHasil(calon.hasil || "");
    setDiumumkan(Boolean(calon.hasil_diumumkan));
    setKaList(parseKakasuhList(calon.hasil_kakasuh));
    setPickKa("");
    setManualKa("");
  }, [open, calon]);

  const pengurusOptions = React.useMemo(() => {
    const selectedLower = new Set(kaList.map((n) => n.toLowerCase()));
    const seen = new Set<string>();
    return pengurusAktif
      .filter((p) => {
        const nama = p.nama.trim();
        if (!nama) return false;
        const low = nama.toLowerCase();
        if (selectedLower.has(low) || seen.has(low)) return false;
        seen.add(low);
        return true;
      })
      .map((p) => ({
        value: p.nama.trim(),
        label: p.nama.trim() + (p.jabatan ? ` · ${p.jabatan}` : ""),
      }));
  }, [pengurusAktif, kaList]);

  function addKa(namaRaw: string) {
    const nama = namaRaw.trim();
    if (!nama) return;
    setKaList((prev) =>
      prev.some((x) => x.toLowerCase() === nama.toLowerCase())
        ? prev
        : [...prev, nama],
    );
  }

  const previewLines = React.useMemo(() => {
    if (!calon || !hasil) return [];
    const draftCalon: WawancaraCalon = {
      ...calon,
      hasil,
      hasil_kakasuh: hasil === "lolos" ? JSON.stringify(kaList) : "",
    };
    return renderTemplateLines(draftCalon, templates);
  }, [calon, hasil, kaList, templates]);

  async function handleSubmit() {
    if (!calon || saving) return;
    await onSave({
      calonId: calon.id,
      hasil,
      diumumkan: hasil !== "" && diumumkan,
      kakasuhList: hasil === "lolos" ? kaList : [],
    });
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title={calon ? `Hasil · ${calon.nama}` : "Atur Hasil Wawancara"}
      subtitle={
        calon
          ? `${calon.kelas || "Tanpa kelas"} — tentukan status keputusan, kakak asuh, dan publikasi ke halaman publik.`
          : ""
      }
      icon={FileCheck2}
      iconTone={hasil === "lolos" ? "green" : hasil === "tidak_lolos" ? "red" : "yellow"}
      badge={
        hasil === "lolos"
          ? "LANJUT"
          : hasil === "tidak_lolos"
            ? "GAGAL"
            : "Belum Diputuskan"
      }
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
            disabled={saving || !calon}
            onClick={() => void handleSubmit()}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>Simpan Hasil</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* 1. Pilihan Keputusan */}
        <div className="space-y-2">
          <Label>Keputusan Seleksi</Label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  val: "" as const,
                  label: "Belum Diputuskan",
                  desc: "Tunggu rapat penentuan",
                  icon: Hourglass,
                  activeCls:
                    "border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[3px_3px_0_var(--sh)]",
                },
                {
                  val: "lolos" as const,
                  label: "LANJUT",
                  desc: "Lolos & dapat kakak asuh",
                  icon: CheckCircle2,
                  activeCls:
                    "border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] shadow-[3px_3px_0_var(--sh)]",
                },
                {
                  val: "tidak_lolos" as const,
                  label: "GAGAL",
                  desc: "Belum bisa melanjutkan",
                  icon: XCircle,
                  activeCls:
                    "border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[3px_3px_0_var(--sh)]",
                },
              ]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = hasil === opt.val;
              return (
                <button
                  key={opt.val || "none"}
                  type="button"
                  onClick={() => {
                    setHasil(opt.val);
                    if (opt.val === "") setDiumumkan(false);
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-[16px] border-[2.5px] p-3.5 text-left transition-all cursor-pointer",
                    active
                      ? opt.activeCls
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black uppercase tracking-wide">
                      {opt.label}
                    </div>
                    <div className="text-[11px] font-semibold opacity-80 truncate">
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Kakak Asuh (khusus LANJUT) */}
        {hasil === "lolos" && (
          <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                <Users className="h-3.5 w-3.5 text-[#16a34a]" />
                <span>Kakak Asuh ({kaList.length})</span>
              </div>
              <Badge variant="green">Khusus LANJUT</Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {kaList.length === 0 ? (
                <span className="text-xs font-bold text-[var(--gray)]">
                  Belum ada kakak asuh dipilih.
                </span>
              ) : (
                kaList.map((nama) => (
                  <span
                    key={nama}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] pl-3 pr-1.5 py-1 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
                  >
                    <span>{nama}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setKaList((prev) => prev.filter((x) => x !== nama))
                      }
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--paper-2)] text-[var(--gray)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Pilih dari Roster Pengurus Aktif</Label>
                <OsisDropdown
                  value={pickKa}
                  onChange={(v) => {
                    addKa(v);
                    setPickKa("");
                  }}
                  placeholder="+ Pilih kakak asuh..."
                  options={pengurusOptions}
                />
              </div>
              <div className="space-y-1">
                <Label>Atau Ketik Nama Manual</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    maxLength={80}
                    value={manualKa}
                    onChange={(e) => setManualKa(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addKa(manualKa);
                        setManualKa("");
                      }
                    }}
                    placeholder="Nama kakak asuh..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={!manualKa.trim()}
                    onClick={() => {
                      addKa(manualKa);
                      setManualKa("");
                    }}
                    title="Tambahkan nama"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. Toggle Publikasi */}
        <div className="flex items-center justify-between gap-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] px-4 py-3">
          <div>
            <div className="text-sm font-black text-[var(--ink)]">
              Umumkan di Halaman Publik
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {hasil
                ? "Jika aktif, calon dapat mengecek pengumuman di osistarpanone.my.id/hasil-wawancara."
                : "Pilih status LANJUT atau GAGAL terlebih dahulu untuk mengumumkan."}
            </p>
          </div>
          <Switch
            checked={hasil !== "" && diumumkan}
            disabled={!hasil}
            onCheckedChange={setDiumumkan}
          />
        </div>

        {/* 4. Live Preview Surat */}
        {hasil && previewLines.length > 0 && (
          <div className="rounded-[18px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper)] p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
              <Eye className="h-3.5 w-3.5" />
              <span>Pratinjau Isi Surat Publik</span>
            </div>
            <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--surface)] p-3.5 space-y-2 text-xs font-semibold leading-relaxed text-[var(--ink)]">
              {previewLines.map((ln, idx) =>
                ln.kind === "stamp" ? (
                  <div
                    key={idx}
                    className={cn(
                      "inline-block rounded-[10px] border-2 border-[var(--bd)] px-3 py-1 text-sm font-black tracking-wider shadow-[2px_2px_0_var(--sh)]",
                      hasil === "lolos"
                        ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                        : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                    )}
                  >
                    {ln.text}
                  </div>
                ) : (
                  <p key={idx}>{ln.text}</p>
                ),
              )}
            </div>
          </div>
        )}
      </div>
    </OsisSheet>
  );
}
