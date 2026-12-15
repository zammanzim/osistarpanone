import {
  Copy,
  Globe,
  KeyRound,
  Settings2,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  QuizMode,
  QuizPengaturan,
  QuizStatus,
} from "@/api/quiz";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisPanel } from "@/components/osis/OsisKit";
import type { BuilderTesMeta } from "@/components/quiz/QuizBuilderView";
import {
  fromDatetimeLocalVal,
  QUIZ_MODE_META,
  toDatetimeLocalVal,
} from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

function generateRandomPin(): string {
  const chars = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

interface QuizBuilderSettingsTabProps {
  meta: BuilderTesMeta;
  onUpdateMeta: <K extends keyof BuilderTesMeta>(
    key: K,
    value: BuilderTesMeta[K],
  ) => void;
  onUpdateCfg: <K extends keyof QuizPengaturan>(
    key: K,
    value: QuizPengaturan[K],
  ) => void;
  onApplyPreset: (mode: QuizMode) => void;
  onOpenShare?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}

export function QuizBuilderSettingsTab({
  meta,
  onUpdateMeta,
  onUpdateCfg,
  onApplyPreset,
  onOpenShare,
  onDuplicate,
  onDelete,
}: QuizBuilderSettingsTabProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* 1. Mode & Preset */}
      <OsisPanel
        title="Mode & Preset Quiz"
        subtitle="Pilih gaya quiz — klik preset untuk langsung mengisi pengaturan rekomendasi"
        icon={Sparkles}
        iconTone="yellow"
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(["ujian", "kuis", "kuesioner"] as QuizMode[]).map((m) => {
            const active = meta.mode === m;
            const info = QUIZ_MODE_META[m];
            return (
              <button
                key={m}
                type="button"
                onClick={() => onApplyPreset(m)}
                className={cn(
                  "flex flex-col items-start gap-1.5 rounded-[16px] border-[2.5px] p-3.5 text-left transition-all cursor-pointer",
                  active
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3.5px_3.5px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wide">
                    {info.label}
                  </span>
                  {active && (
                    <span className="rounded-full bg-[var(--inv-bg)] px-2 py-0.5 text-[9.5px] font-black text-[var(--yellow)]">
                      Aktif
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    "text-[11px] font-semibold leading-snug",
                    active ? "opacity-85" : "text-[var(--gray)]",
                  )}
                >
                  {info.desc}
                </p>
              </button>
            );
          })}
        </div>
      </OsisPanel>

      {/* 2. Publikasi & Link Publik */}
      <OsisPanel
        title="Publikasi & Akses Peserta"
        subtitle="Atur status buka/tutup, sasaran internal, dan link publik tanpa login"
        icon={Globe}
        iconTone="green"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Status Quiz</Label>
              <OsisDropdown
                value={meta.status}
                onChange={(v) => onUpdateMeta("status", v as QuizStatus)}
                searchable={false}
                options={[
                  { value: "draft", label: "Draft (Tersembunyi)" },
                  { value: "aktif", label: "Aktif (Menerima Jawaban)" },
                  { value: "ditutup", label: "Ditutup" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label>Sasaran Internal OSIS</Label>
              <OsisDropdown
                value={meta.global ? "1" : "0"}
                onChange={(v) => onUpdateMeta("global", v === "1")}
                searchable={false}
                options={[
                  { value: "0", label: "Angkatan Ini Saja" },
                  { value: "1", label: "Global (Semua Angkatan)" },
                ]}
              />
            </div>
          </div>

          <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
                  <span>Aktifkan Link Publik (/quiz/:kode)</span>
                  {meta.allow_publik && meta.kode_publik && (
                    <Badge variant="dark" className="font-mono text-[10px]">
                      {meta.kode_publik}
                    </Badge>
                  )}
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Calon OSIS atau siswa umum bisa ikut tanpa akun pengurus via link / QR Code.
                </p>
              </div>
              <Switch
                checked={meta.allow_publik}
                onCheckedChange={(c) => onUpdateMeta("allow_publik", c)}
              />
            </div>

            {meta.allow_publik && (
              <div className="space-y-3.5 border-t-2 border-dashed border-[var(--line)] pt-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Kode Link Publik (kosong = otomatis QZ-XXXX)</Label>
                    <Input
                      maxLength={24}
                      value={meta.kode_publik}
                      onChange={(e) =>
                        onUpdateMeta(
                          "kode_publik",
                          e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""),
                        )
                      }
                      placeholder="cth: SELEKSI-2026"
                      className="font-mono uppercase"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>PIN Akses Publik (opsional)</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        maxLength={8}
                        value={meta.pin_publik}
                        onChange={(e) =>
                          onUpdateMeta(
                            "pin_publik",
                            e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                          )
                        }
                        placeholder="Kosong = tanpa PIN"
                        className="font-mono uppercase"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onUpdateMeta("pin_publik", generateRandomPin())}
                        title="Buat PIN acak 6 karakter"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Acak</span>
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs font-bold">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[var(--ink)]">Wajib isi Kelas / Asal</div>
                      <div className="text-[11px] font-semibold text-[var(--gray)]">
                        Peserta publik diminta mengisi kelas (mis. X PPLG 1)
                      </div>
                    </div>
                    <Switch
                      checked={meta.pengaturan.publik_wajib_kelas}
                      onCheckedChange={(c) => onUpdateCfg("publik_wajib_kelas", c)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[var(--ink)]">Kolom identitas tambahan</div>
                      <div className="text-[11px] font-semibold text-[var(--gray)]">
                        Opsional, misal minta NIS atau nomor WhatsApp
                      </div>
                    </div>
                    <Switch
                      checked={meta.pengaturan.publik_wajib_info}
                      onCheckedChange={(c) => onUpdateCfg("publik_wajib_info", c)}
                    />
                  </div>

                  {meta.pengaturan.publik_wajib_info && (
                    <Input
                      maxLength={40}
                      value={meta.pengaturan.publik_label_info}
                      onChange={(e) =>
                        onUpdateCfg("publik_label_info", e.target.value)
                      }
                      placeholder="Nama kolom (cth: Nomor WhatsApp / NIS)"
                    />
                  )}
                </div>

                {meta.id && meta.kode_publik && onOpenShare && (
                  <div className="flex justify-end pt-1">
                    <Button
                      type="button"
                      variant="yellow"
                      size="sm"
                      onClick={onOpenShare}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Lihat QR & Salin Link Publik</span>
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </OsisPanel>

      {/* 3. Waktu, Jadwal & Penilaian */}
      <OsisPanel
        title="Waktu, Jadwal & Penilaian"
        subtitle="Durasi hitung mundur, jadwal otomatis buka/tutup, KKM, dan percobaan ulang"
        icon={Settings2}
        iconTone="purple"
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Durasi Pengerjaan (menit, 0 = bebas)</Label>
              <Input
                type="number"
                min={0}
                max={1440}
                value={meta.pengaturan.durasi_menit}
                onChange={(e) =>
                  onUpdateCfg(
                    "durasi_menit",
                    Math.max(0, Math.min(1440, Number(e.target.value) || 0)),
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label>KKM / Passing Grade (%, 0 = nonaktif)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={meta.pengaturan.kkm}
                onChange={(e) =>
                  onUpdateCfg(
                    "kkm",
                    Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                  )
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Jadwal Buka Otomatis (opsional)</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="datetime-local"
                  value={toDatetimeLocalVal(meta.pengaturan.buka_at)}
                  onChange={(e) =>
                    onUpdateCfg("buka_at", fromDatetimeLocalVal(e.target.value))
                  }
                />
                {meta.pengaturan.buka_at && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => onUpdateCfg("buka_at", null)}
                    title="Kosongkan jadwal buka"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label>Batas Tutup Otomatis (opsional)</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="datetime-local"
                  value={toDatetimeLocalVal(meta.pengaturan.tutup_at)}
                  onChange={(e) =>
                    onUpdateCfg("tutup_at", fromDatetimeLocalVal(e.target.value))
                  }
                />
                {meta.pengaturan.tutup_at && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => onUpdateCfg("tutup_at", null)}
                    title="Kosongkan batas tutup"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Maks Percobaan (0 = bebas)</Label>
              <Input
                type="number"
                min={0}
                max={99}
                value={meta.pengaturan.maks_percobaan}
                onChange={(e) =>
                  onUpdateCfg(
                    "maks_percobaan",
                    Math.max(0, Math.min(99, Number(e.target.value) || 0)),
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Mode Skor Saat Ulang</Label>
              <OsisDropdown
                value={meta.pengaturan.mode_skor_ulang}
                onChange={(v) =>
                  onUpdateCfg(
                    "mode_skor_ulang",
                    v === "tertinggi" ? "tertinggi" : "terakhir",
                  )
                }
                searchable={false}
                disabled={meta.pengaturan.maks_percobaan === 1}
                options={[
                  { value: "terakhir", label: "Simpan Nilai Terakhir" },
                  { value: "tertinggi", label: "Pertahankan Tertinggi" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label>Tampilan Default</Label>
              <OsisDropdown
                value={meta.pengaturan.layout}
                onChange={(v) =>
                  onUpdateCfg("layout", v === "list" ? "list" : "focus")
                }
                searchable={false}
                options={[
                  { value: "focus", label: "Fokus (1 soal / layar)" },
                  { value: "list", label: "Daftar (Scroll semua)" },
                ]}
              />
            </div>
          </div>
        </div>
      </OsisPanel>

      {/* 4. Tampilan, Feedback & Anti-Cheat */}
      <OsisPanel
        title="Presentasi, Feedback & Anti-Cheat"
        subtitle="Kontrol pengacakan, tampilan nilai/kunci, leaderboard, dan pantauan tab"
        icon={ShieldAlert}
        iconTone="red"
      >
        <div className="divide-y-2 divide-dashed divide-[var(--line)]">
          {(
            [
              [
                "acak_soal",
                "Acak urutan pertanyaan",
                "Setiap peserta mendapat urutan soal berbeda.",
              ],
              [
                "acak_opsi",
                "Acak urutan pilihan jawaban",
                "Berlaku untuk Pilihan Ganda dan Pilih > 1.",
              ],
              [
                "tampil_nilai",
                "Tampilkan skor langsung setelah kumpul",
                "Jika mati, peserta hanya melihat status 'Terkumpul'.",
              ],
              [
                "tampil_kunci",
                "Tampilkan kunci & pembahasan setelah selesai",
                "Peserta bisa review jawaban benar/salah setelah submit.",
              ],
              [
                "instant_feedback",
                "Aktifkan tombol 'Cek Jawaban' per soal",
                "Cocok untuk kuis latihan/interaktif (otomatis mengaktifkan kunci).",
              ],
              [
                "tampil_leaderboard",
                "Tampilkan papan peringkat (Leaderboard)",
                "Peserta dapat melihat peringkat skor tertinggi & tercepat.",
              ],
              [
                "anti_cheat",
                "Mode Anti-Cheat (pantau pindah tab)",
                "Mencatat berapa kali peserta keluar dari layar quiz dan muncul di rekap.",
              ],
            ] as const
          ).map(([key, title, desc]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-black text-[var(--ink)]">
                  {title}
                </div>
                <div className="text-[11px] font-semibold text-[var(--gray)]">
                  {desc}
                </div>
              </div>
              <Switch
                checked={meta.pengaturan[key]}
                onCheckedChange={(c) => {
                  onUpdateCfg(key, c);
                  if (key === "instant_feedback" && c && !meta.pengaturan.tampil_kunci) {
                    onUpdateCfg("tampil_kunci", true);
                  }
                }}
              />
            </div>
          ))}
        </div>
      </OsisPanel>

      {/* 5. Aksi Quiz (Khusus quiz sudah tersimpan) */}
      {meta.id && (onDuplicate || onDelete) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-4">
          <div className="text-xs font-bold text-[var(--gray)]">
            Aksi lanjutan untuk quiz ini:
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onDuplicate && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onDuplicate}
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Duplikat Quiz</span>
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={onDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Quiz</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
