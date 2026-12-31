import * as React from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Edit3,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  Save,
  Settings2,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  getPemilihanFotoUrl,
  type PemilihanDetailResponse,
  type PemilihanHasilVisibilitas,
  type PemilihanMode,
  type PemilihanSavePayload,
} from "@/api/pemilihan";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisPanel } from "@/components/osis/OsisKit";
import { PemilihanDptTab } from "@/components/pemilihan/PemilihanDptTab";
import {
  PemilihanKandidatSheet,
  type DraftKandidat,
} from "@/components/pemilihan/PemilihanKandidatSheet";
import {
  aturanPilihLabel,
  isoToLocalInput,
  localInputToIso,
  PEMILIHAN_MODE_META,
  PEMILIHAN_STATUS_META,
  PEMILIHAN_VISIBILITAS_META,
} from "@/components/pemilihan/pemilihan-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type PemilihanEditorTab = "info" | "posisi" | "dpt";

interface DraftPosisi {
  _key: string;
  id: number | null;
  nama: string;
  deskripsi: string;
  min_pilih: number;
  max_pilih: number;
  wajib: boolean;
  suara_count?: number;
  kandidat: DraftKandidat[];
}

interface PemilihanEditorViewProps {
  userId: number;
  detail: PemilihanDetailResponse;
  activeTab: PemilihanEditorTab;
  saving: boolean;
  onTabChange: (tab: PemilihanEditorTab) => void;
  onBack: () => void;
  onOpenMonitor: () => void;
  onOpenShare: () => void;
  onSave: (payload: PemilihanSavePayload) => Promise<void>;
}

function makeKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PemilihanEditorView({
  userId,
  detail,
  activeTab,
  saving,
  onTabChange,
  onBack,
  onOpenMonitor,
  onOpenShare,
  onSave,
}: PemilihanEditorViewProps) {
  const ev = detail.event;

  const [judul, setJudul] = React.useState(ev.judul);
  const [kode, setKode] = React.useState(ev.kode);
  const [deskripsi, setDeskripsi] = React.useState(ev.deskripsi || "");
  const [mode, setMode] = React.useState<PemilihanMode>(ev.mode_verifikasi);
  const [visibilitas, setVisibilitas] =
    React.useState<PemilihanHasilVisibilitas>(ev.hasil_visibilitas);
  const [izinkanPreview, setIzinkanPreview] = React.useState(ev.izinkan_preview);
  const [wajibKelas, setWajibKelas] = React.useState(ev.wajib_kelas);
  const [bukaAt, setBukaAt] = React.useState(isoToLocalInput(ev.buka_at));
  const [tutupAt, setTutupAt] = React.useState(isoToLocalInput(ev.tutup_at));
  const [pesanSukses, setPesanSukses] = React.useState(
    ev.pengaturan?.pesan_sukses || "",
  );
  const [posisi, setPosisi] = React.useState<DraftPosisi[]>(() =>
    (detail.posisi || []).map((p) => ({
      _key: `p-${p.id ?? makeKey("pos")}`,
      id: p.id,
      nama: p.nama,
      deskripsi: p.deskripsi || "",
      min_pilih: p.min_pilih,
      max_pilih: p.max_pilih,
      wajib: p.wajib,
      suara_count: p.suara_count,
      kandidat: (p.kandidat || []).map((k) => ({
        ...k,
        _key: `k-${k.id ?? makeKey("kand")}`,
        anggota: Array.isArray(k.anggota) ? k.anggota : [],
      })),
    })),
  );

  const [kandSheet, setKandSheet] = React.useState<{
    posKey: string;
    initial: DraftKandidat | null;
  } | null>(null);

  React.useEffect(() => {
    setJudul(ev.judul);
    setKode(ev.kode);
    setDeskripsi(ev.deskripsi || "");
    setMode(ev.mode_verifikasi);
    setVisibilitas(ev.hasil_visibilitas);
    setIzinkanPreview(ev.izinkan_preview);
    setWajibKelas(ev.wajib_kelas);
    setBukaAt(isoToLocalInput(ev.buka_at));
    setTutupAt(isoToLocalInput(ev.tutup_at));
    setPesanSukses(ev.pengaturan?.pesan_sukses || "");
    setPosisi(
      (detail.posisi || []).map((p) => ({
        _key: `p-${p.id ?? makeKey("pos")}`,
        id: p.id,
        nama: p.nama,
        deskripsi: p.deskripsi || "",
        min_pilih: p.min_pilih,
        max_pilih: p.max_pilih,
        wajib: p.wajib,
        suara_count: p.suara_count,
        kandidat: (p.kandidat || []).map((k) => ({
          ...k,
          _key: `k-${k.id ?? makeKey("kand")}`,
          anggota: Array.isArray(k.anggota) ? k.anggota : [],
        })),
      })),
    );
  }, [detail]);

  function addPosisi() {
    setPosisi((prev) => [
      ...prev,
      {
        _key: makeKey("pos"),
        id: null,
        nama: `Surat Suara ${prev.length + 1}`,
        deskripsi: "",
        min_pilih: 1,
        max_pilih: 1,
        wajib: true,
        kandidat: [],
      },
    ]);
  }

  function updatePosisi(posKey: string, patch: Partial<DraftPosisi>) {
    setPosisi((prev) =>
      prev.map((p) => {
        if (p._key !== posKey) return p;
        const next = { ...p, ...patch };
        if (next.max_pilih < 1) next.max_pilih = 1;
        if (next.min_pilih < 0) next.min_pilih = 0;
        if (next.min_pilih > next.max_pilih) next.min_pilih = next.max_pilih;
        if (next.wajib && next.min_pilih < 1) next.min_pilih = 1;
        return next;
      }),
    );
  }

  function movePosisi(idx: number, dir: -1 | 1) {
    setPosisi((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function removePosisi(pos: DraftPosisi) {
    if ((pos.suara_count || 0) > 0) {
      toast.error("Posisi ini sudah menerima suara, tidak bisa dihapus.");
      return;
    }
    setPosisi((prev) => prev.filter((p) => p._key !== pos._key));
  }

  function saveKandidatToPos(posKey: string, k: DraftKandidat) {
    setPosisi((prev) =>
      prev.map((p) => {
        if (p._key !== posKey) return p;
        const exists = p.kandidat.some((item) => item._key === k._key);
        const list = exists
          ? p.kandidat.map((item) => (item._key === k._key ? k : item))
          : [...p.kandidat, k];
        return {
          ...p,
          kandidat: list.sort((a, b) => a.no_urut - b.no_urut),
        };
      }),
    );
  }

  function removeKandidat(posKey: string, k: DraftKandidat) {
    if ((k.suara_count || 0) > 0) {
      toast.error("Kandidat ini sudah menerima suara, tidak bisa dihapus.");
      return;
    }
    setPosisi((prev) =>
      prev.map((p) =>
        p._key === posKey
          ? { ...p, kandidat: p.kandidat.filter((item) => item._key !== k._key) }
          : p,
      ),
    );
  }

  async function handleSaveAll() {
    if (!judul.trim()) {
      toast.error("Judul pemilihan wajib diisi.");
      onTabChange("info");
      return;
    }
    const payload: PemilihanSavePayload = {
      judul: judul.trim(),
      kode: kode.trim().toUpperCase(),
      deskripsi: deskripsi.trim(),
      mode_verifikasi: mode,
      hasil_visibilitas: visibilitas,
      izinkan_preview: izinkanPreview,
      wajib_kelas: wajibKelas,
      buka_at: localInputToIso(bukaAt),
      tutup_at: localInputToIso(tutupAt),
      pengaturan: {
        ...ev.pengaturan,
        pesan_sukses: pesanSukses.trim(),
      },
      posisi: posisi.map((p) => ({
        id: p.id,
        nama: p.nama.trim() || "Surat Suara",
        deskripsi: p.deskripsi.trim(),
        min_pilih: p.min_pilih,
        max_pilih: p.max_pilih,
        wajib: p.wajib,
        kandidat: p.kandidat.map((k) => ({
          id: k.id,
          no_urut: k.no_urut,
          nama: k.nama.trim(),
          subjudul: k.subjudul.trim(),
          anggota: k.anggota,
          foto_path: k.foto_path,
          visi: k.visi.trim(),
          misi: k.misi.trim(),
          program: k.program.trim(),
        })),
      })),
    };
    await onSave(payload);
  }

  const activeSheetPos = kandSheet
    ? posisi.find((p) => p._key === kandSheet.posKey) || null
    : null;

  const statusMeta = PEMILIHAN_STATUS_META[ev.status];

  const tabs: Array<{ id: PemilihanEditorTab; label: string; icon: React.ReactNode }> = [
    { id: "info", label: "Info & Aturan", icon: <Settings2 className="h-3.5 w-3.5" /> },
    {
      id: "posisi",
      label: `Posisi & Kandidat (${posisi.length})`,
      icon: <Layers className="h-3.5 w-3.5" />,
    },
    { id: "dpt", label: "DPT & Token", icon: <KeyRound className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Header editor */}
      <div className="flex flex-col gap-3 rounded-[20px] border-[3px] border-[var(--bd)] osis-glass-card p-4 shadow-[4px_4px_0_var(--sh)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Button type="button" variant="outline" size="icon" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-black tracking-tight text-[var(--ink)]">
                {ev.judul}
              </h2>
              <Badge className={cn("border", statusMeta.className)}>
                {statusMeta.label}
              </Badge>
            </div>
            <div className="text-xs font-bold text-[var(--gray)]">
              Kode: <span className="font-mono text-[var(--ink)]">{ev.kode}</span> ·{" "}
              {PEMILIHAN_MODE_META[ev.mode_verifikasi].short}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onOpenShare}>
            <Share2 className="h-3.5 w-3.5" />
            <span>Bagikan</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onOpenMonitor}>
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Control Room</span>
          </Button>
          {activeTab !== "dpt" && (
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void handleSaveAll()}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Simpan Perubahan</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-[12px] border-[2.5px] border-[var(--bd)] px-3.5 py-2 text-xs font-black transition-all",
              activeTab === t.id
                ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                : "bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--paper-soft)]",
            )}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Info & Aturan */}
      {activeTab === "info" && (
        <OsisPanel title="Pengaturan Umum & Jadwal" icon={Settings2} iconTone="yellow">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="ev-judul">Judul Pemilihan *</Label>
              <Input
                id="ev-judul"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="cth: Pemilu Ketua & Wakil Ketua OSIS 2026"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ev-kode">Kode / Slug Link Publik</Label>
              <Input
                id="ev-kode"
                className="font-mono uppercase"
                value={kode}
                onChange={(e) =>
                  setKode(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                  )
                }
                placeholder="PEMILU-2026"
              />
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                Link publik: /pilih/{kode || "KODE"}
              </p>
            </div>

            <div className="space-y-1">
              <Label>Mode Verifikasi Pemilih</Label>
              <OsisDropdown
                value={mode}
                onChange={(v) => setMode(v as PemilihanMode)}
                options={[
                  { value: "token", label: PEMILIHAN_MODE_META.token.label },
                  { value: "bilik", label: PEMILIHAN_MODE_META.bilik.label },
                  { value: "terbuka", label: PEMILIHAN_MODE_META.terbuka.label },
                ]}
              />
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                {PEMILIHAN_MODE_META[mode].desc}
              </p>
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="ev-desk">Deskripsi / Petunjuk Pemilih</Label>
              <Textarea
                id="ev-desk"
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan singkat tata cara pemilihan atau pesan pembuka."
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ev-buka">Jadwal Buka (Opsional)</Label>
              <OsisDatePicker
                id="ev-buka"
                type="datetime-local"
                value={bukaAt}
                onChange={setBukaAt}
                placeholder="Pilih waktu buka"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ev-tutup">Jadwal Tutup (Opsional)</Label>
              <OsisDatePicker
                id="ev-tutup"
                type="datetime-local"
                value={tutupAt}
                onChange={setTutupAt}
                placeholder="Pilih waktu tutup"
              />
            </div>

            <div className="space-y-1">
              <Label>Visibilitas Hasil Publik</Label>
              <OsisDropdown
                value={visibilitas}
                onChange={(v) => setVisibilitas(v as PemilihanHasilVisibilitas)}
                options={[
                  {
                    value: "terkunci",
                    label: PEMILIHAN_VISIBILITAS_META.terkunci.label,
                  },
                  {
                    value: "setelah_tutup",
                    label: PEMILIHAN_VISIBILITAS_META.setelah_tutup.label,
                  },
                  { value: "live", label: PEMILIHAN_VISIBILITAS_META.live.label },
                ]}
              />
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                {PEMILIHAN_VISIBILITAS_META[visibilitas].desc}
              </p>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ev-sukses">Pesan Setelah Memilih (Opsional)</Label>
              <Input
                id="ev-sukses"
                value={pesanSukses}
                onChange={(e) => setPesanSukses(e.target.value)}
                placeholder="Terima kasih telah menggunakan hak suaramu!"
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-soft)] p-3">
              <div>
                <div className="text-xs font-black">Izinkan Preview Kandidat</div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  Siswa bisa lihat visi-misi sebelum jam nyoblos dibuka.
                </div>
              </div>
              <Switch
                checked={izinkanPreview}
                onCheckedChange={setIzinkanPreview}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-soft)] p-3">
              <div>
                <div className="text-xs font-black">Wajib Isi Kelas (Mode Terbuka)</div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  Pemilih wajib mengisi kelas saat memilih tanpa token.
                </div>
              </div>
              <Switch checked={wajibKelas} onCheckedChange={setWajibKelas} />
            </div>
          </div>
        </OsisPanel>
      )}

      {/* Tab 2: Posisi & Kandidat */}
      {activeTab === "posisi" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[var(--gray)]">
              Tambah 1 posisi untuk pemilihan tunggal, atau beberapa posisi agar pemilih mencoblos berurutan dalam 1 sesi.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={addPosisi}>
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Posisi / Surat Suara</span>
            </Button>
          </div>

          {posisi.length === 0 ? (
            <div className="rounded-[18px] border-[2.5px] border-dashed border-[var(--line)] p-8 text-center">
              <Layers className="mx-auto mb-2 h-8 w-8 text-[var(--gray)]" />
              <div className="text-sm font-black">Belum ada posisi surat suara</div>
              <Button
                type="button"
                size="sm"
                className="mt-3"
                onClick={addPosisi}
              >
                <Plus className="h-4 w-4" />
                <span>Buat Posisi Pertama</span>
              </Button>
            </div>
          ) : (
            posisi.map((pos, idx) => (
              <OsisPanel
                key={pos._key}
                title={`Surat Suara ${idx + 1}: ${pos.nama}`}
                subtitle={`${aturanPilihLabel(pos)} · ${pos.kandidat.length} kandidat`}
                icon={Layers}
                iconTone="purple"
                action={
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => movePosisi(idx, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === posisi.length - 1}
                      onClick={() => movePosisi(idx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => removePosisi(pos)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                    </Button>
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-[1.4fr_100px_100px_auto]">
                    <div className="space-y-1">
                      <Label>Nama Posisi</Label>
                      <Input
                        value={pos.nama}
                        onChange={(e) =>
                          updatePosisi(pos._key, { nama: e.target.value })
                        }
                        placeholder="cth: Ketua OSIS"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Min Pilih</Label>
                      <Input
                        type="number"
                        min={pos.wajib ? 1 : 0}
                        max={pos.max_pilih}
                        value={pos.min_pilih}
                        onChange={(e) =>
                          updatePosisi(pos._key, {
                            min_pilih: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Max Pilih</Label>
                      <Input
                        type="number"
                        min={1}
                        max={50}
                        value={pos.max_pilih}
                        onChange={(e) =>
                          updatePosisi(pos._key, {
                            max_pilih: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper-soft)] px-3 py-2 text-xs font-extrabold">
                        <Switch
                          checked={pos.wajib}
                          onCheckedChange={(checked) =>
                            updatePosisi(pos._key, { wajib: checked })
                          }
                        />
                        <span>Wajib</span>
                      </label>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Petunjuk Surat Suara (Opsional)</Label>
                    <Input
                      value={pos.deskripsi}
                      onChange={(e) =>
                        updatePosisi(pos._key, { deskripsi: e.target.value })
                      }
                      placeholder="cth: Pilih 1 kandidat terbaik sesuai visi & misinya."
                    />
                  </div>

                  {/* Daftar kandidat */}
                  <div className="space-y-2.5 border-t-2 border-dashed border-[var(--line)] pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                        Kandidat / Paslon ({pos.kandidat.length})
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          setKandSheet({ posKey: pos._key, initial: null })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah Kandidat</span>
                      </Button>
                    </div>

                    {pos.kandidat.length === 0 ? (
                      <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-4 text-center text-xs font-bold text-[var(--gray)]">
                        Belum ada kandidat di posisi ini.
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {pos.kandidat.map((k) => {
                          const fotoUrl = getPemilihanFotoUrl(k.foto_path);
                          return (
                            <div
                              key={k._key}
                              className="flex flex-col justify-between gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--card)] p-3 shadow-[3px_3px_0_var(--sh)]"
                            >
                              <div className="flex items-start gap-3">
                                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-soft)]">
                                  {fotoUrl ? (
                                    <img
                                      src={fotoUrl}
                                      alt={k.nama}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[var(--gray)]">
                                      <Users className="h-6 w-6" />
                                    </div>
                                  )}
                                  <span className="absolute left-1 top-1 rounded-[6px] border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.5 text-[10px] font-black text-[var(--on-yellow)]">
                                    {String(k.no_urut).padStart(2, "0")}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-black text-[var(--ink)]">
                                    {k.nama}
                                  </div>
                                  {k.subjudul && (
                                    <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                                      {k.subjudul}
                                    </div>
                                  )}
                                  {k.anggota.length > 0 && (
                                    <div className="mt-1 text-[10.5px] font-bold text-[var(--gray)]">
                                      {k.anggota.length} anggota paket
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center justify-end gap-1 border-t border-[var(--line)] pt-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setKandSheet({
                                      posKey: pos._key,
                                      initial: k,
                                    })
                                  }
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>Edit</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => removeKandidat(pos._key, k)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </OsisPanel>
            ))
          )}
        </div>
      )}

      {/* Tab 3: DPT & Token */}
      {activeTab === "dpt" && (
        <PemilihanDptTab
          userId={userId}
          pemilihanId={ev.id}
          eventKode={ev.kode}
          mode={mode}
        />
      )}

      <PemilihanKandidatSheet
        open={Boolean(kandSheet && activeSheetPos)}
        onOpenChange={(o) => {
          if (!o) setKandSheet(null);
        }}
        posisiNama={activeSheetPos?.nama || ""}
        eventKode={kode || ev.kode}
        initial={kandSheet?.initial || null}
        defaultNoUrut={
          activeSheetPos
            ? Math.max(0, ...activeSheetPos.kandidat.map((k) => k.no_urut)) + 1
            : 1
        }
        onSave={(k) => {
          if (kandSheet) saveKandidatToPos(kandSheet.posKey, k);
        }}
      />
    </div>
  );
}
