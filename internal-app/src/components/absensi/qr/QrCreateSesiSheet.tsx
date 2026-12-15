import type * as React from "react";
import { Link } from "react-router-dom";
import {
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Dices,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Play,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import {
  fmtTanggalPendek,
  type AbsensiAcaraRow,
  type QrTarget,
} from "@/api/absensi";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisSheet } from "@/components/osis/OsisSheet";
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
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { QrAcaraInfo } from "../AbsensiQrShared";

export interface QrCreateSesiSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: QrTarget;
  onTargetChange: (t: QrTarget) => void;
  acaraList: AbsensiAcaraRow[];
  activeAcara: QrAcaraInfo | null;
  onSelectAcaraId: (id: number) => void;
  panitiaCount: number;
  tahunOptions: number[];
  formTanggal: string;
  formKegiatan: string;
  formTahun: string;
  formPublish: string;
  formPreset: number | null;
  formAutoAlpha: boolean;
  formAllowPublik: boolean;
  formUsePin: boolean;
  formPinPublik: string;
  creatingSesi: boolean;
  onFormTanggalChange: (val: string) => void;
  onFormKegiatanChange: (val: string) => void;
  onFormTahunChange: (val: string) => void;
  onFormPublishChange: (val: string) => void;
  onApplyFormPreset: (minutes: number) => void;
  onFormAutoAlphaChange: (checked: boolean) => void;
  onFormAllowPublikChange: (checked: boolean) => void;
  onFormUsePinChange: (checked: boolean) => void;
  onFormPinPublikChange: (val: string) => void;
  onRandomPin: () => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  draftBanner?: React.ReactNode;
}

export function QrCreateSesiSheet({
  open,
  onOpenChange,
  target,
  onTargetChange,
  acaraList,
  activeAcara,
  onSelectAcaraId,
  panitiaCount,
  tahunOptions,
  formTanggal,
  formKegiatan,
  formTahun,
  formPublish,
  formPreset,
  formAutoAlpha,
  formAllowPublik,
  formUsePin,
  formPinPublik,
  creatingSesi,
  onFormTanggalChange,
  onFormKegiatanChange,
  onFormTahunChange,
  onFormPublishChange,
  onApplyFormPreset,
  onFormAutoAlphaChange,
  onFormAllowPublikChange,
  onFormUsePinChange,
  onFormPinPublikChange,
  onRandomPin,
  onSubmit,
  draftBanner,
}: QrCreateSesiSheetProps) {
  const isRosterTarget = target === "rutin" || target === "kegiatan";
  const formId = "qr-create-sesi-form";

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Mulai Sesi Absen QR"
      subtitle="1 QR & 1 link tetap selama sesi berjalan — cocok untuk rapat tatap muka maupun Google Meet."
      icon={QrCode}
      iconTone="yellow"
      badge="Baru"
      badgeTone="new"
      hint="Ctrl+Enter mulai sesi · Esc tutup"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form={formId}
            size="sm"
            disabled={creatingSesi || (target === "panitia" && !activeAcara)}
          >
            {creatingSesi ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>Mulai Sesi QR</span>
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => void onSubmit(e)}
        className="osis-fstack"
      >
        {draftBanner}

        {/* Target Picker */}
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Jenis Absensi</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
            {(
              [
                { id: "rutin" as QrTarget, label: "Rutin", icon: ClipboardCheck },
                {
                  id: "kegiatan" as QrTarget,
                  label: "Kegiatan",
                  icon: CalendarCheck,
                },
                { id: "panitia" as QrTarget, label: "Panitia", icon: Users },
              ] as const
            ).map((it) => {
              const Icon = it.icon;
              const active = target === it.id;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onTargetChange(it.id)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-[10px] border-2 px-2 py-2 text-xs font-black transition-all cursor-pointer",
                    active
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-transparent text-[var(--gray)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{it.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Detail Sesi */}
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <QrCode className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Detail Sesi</span>
            </span>
          </div>

          {isRosterTarget ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="qr-tgl">Tanggal Absen</Label>
                  <OsisDatePicker
                    id="qr-tgl"
                    type="date"
                    value={formTanggal}
                    onChange={onFormTanggalChange}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="qr-keg">Nama Kegiatan</Label>
                  <Input
                    id="qr-keg"
                    value={formKegiatan}
                    onChange={(e) => onFormKegiatanChange(e.target.value)}
                    placeholder={
                      target === "kegiatan"
                        ? "cth: LDKS / Classmeeting"
                        : "cth: Rapat rutin mingguan"
                    }
                    maxLength={120}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Target Roster Periode</Label>
                <Select value={formTahun} onValueChange={onFormTahunChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {tahunOptions.map((y) => (
                      <SelectItem key={y} value={String(y)}>
                        Periode {y}
                      </SelectItem>
                    ))}
                    <SelectItem value="__all__">
                      Semua angkatan aktif
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : acaraList.length === 0 ? (
            <div className="rounded-[14px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] p-4 text-center space-y-2">
              <div className="text-xs font-black">
                Belum ada acara kepanitiaan
              </div>
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                Buat dulu acara di halaman Absen Panitia agar daftar panitianya
                siap di-scan.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link to="/absensi-panitia" onClick={() => onOpenChange(false)}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Absen Panitia</span>
                </Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label>Pilih Acara Panitia</Label>
                <Select
                  value={activeAcara ? String(activeAcara.id) : ""}
                  onValueChange={(v) => {
                    const id = Number(v);
                    if (Number.isFinite(id) && id > 0) onSelectAcaraId(id);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih acara..." />
                  </SelectTrigger>
                  <SelectContent>
                    {acaraList.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.nama_acara} ({fmtTanggalPendek(a.tanggal)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {activeAcara && (
                <div className="flex items-center gap-2.5 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 text-xs font-semibold text-[var(--gray)]">
                  <Users className="h-4 w-4 shrink-0 text-[var(--red)]" />
                  <span>
                    <b className="text-[var(--ink)]">{panitiaCount} panitia</b>{" "}
                    terdaftar · {fmtTanggalPendek(activeAcara.tanggal)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Akses & Keamanan Sesi (Unified — berlaku untuk Offline & Online/Meet) */}
        <div className="osis-fsec space-y-3">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Akses &amp; Keamanan</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
              <button
                type="button"
                onClick={() => onFormAllowPublikChange(false)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[10px] border-2 px-2.5 py-2 text-xs font-black transition-all cursor-pointer",
                  !formAllowPublik
                    ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-transparent text-[var(--gray)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
                )}
              >
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Wajib Login OSIS</span>
              </button>
              <button
                type="button"
                onClick={() => onFormAllowPublikChange(true)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[10px] border-2 px-2.5 py-2 text-xs font-black transition-all cursor-pointer",
                  formAllowPublik
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-transparent text-[var(--gray)] hover:bg-[var(--surface)] hover:text-[var(--ink)]",
                )}
              >
                <Globe className="h-3.5 w-3.5 shrink-0" />
                <span>Terbuka (Tanpa Login)</span>
              </button>
            </div>
            <p className="text-[11px] font-semibold text-[var(--gray)]">
              {formAllowPublik
                ? "Siapa saja bisa absen lewat QR/link (pilih nama dari daftar atau ketik manual; yang login OSIS tetap 1-klik)."
                : "Hanya pengurus yang login akun OSIS yang bisa absen. Identitas otomatis terverifikasi server."}
            </p>
          </div>

          <div className="space-y-2.5 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <KeyRound className="h-4 w-4 shrink-0 text-[var(--red)]" />
                <div>
                  <div className="font-extrabold text-[var(--ink)]">
                    Wajib PIN Sesi (Opsional)
                  </div>
                  <div className="text-[11px] font-medium text-[var(--gray)]">
                    Anti titip absen — peserta harus masukkan PIN yang tampil di
                    layar.
                  </div>
                </div>
              </div>
              <Switch
                checked={formUsePin}
                onCheckedChange={onFormUsePinChange}
              />
            </div>

            {formUsePin && (
              <div className="flex items-center gap-2 pt-0.5">
                <Input
                  value={formPinPublik}
                  onChange={(e) =>
                    onFormPinPublikChange(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 8),
                    )
                  }
                  placeholder="cth: 4821"
                  maxLength={8}
                  className="h-9 bg-[var(--surface)] font-mono text-sm font-black tracking-[0.2em]"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRandomPin}
                  className="shrink-0 bg-[var(--surface)]"
                >
                  <Dices className="h-3.5 w-3.5" />
                  <span>Acak</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Jadwal & Auto-Alpha */}
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <Clock className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Jadwal Auto-Publish</span>
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { m: 15, lbl: "+15 mnt" },
                { m: 30, lbl: "+30 mnt" },
                { m: 60, lbl: "+60 mnt" },
                { m: 120, lbl: "+2 jam" },
              ].map((p) => (
                <Button
                  key={p.m}
                  type="button"
                  variant={formPreset === p.m ? "yellow" : "outline"}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => onApplyFormPreset(p.m)}
                >
                  {p.lbl}
                </Button>
              ))}
            </div>
            <OsisDatePicker
              id="qr-pub"
              type="datetime-local"
              value={formPublish}
              onChange={onFormPublishChange}
              required
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-3.5 py-3">
            <div className="text-xs">
              <div className="font-extrabold text-[var(--ink)]">
                Otomatis Alpha yang Belum Absen
              </div>
              <div className="font-medium text-[var(--gray)]">
                Yang belum masuk draft otomatis dicatat <b>Alpha</b> saat
                publish.
              </div>
            </div>
            <Switch
              checked={formAutoAlpha}
              onCheckedChange={onFormAutoAlphaChange}
            />
          </div>
        </div>
      </form>
    </OsisSheet>
  );
}
