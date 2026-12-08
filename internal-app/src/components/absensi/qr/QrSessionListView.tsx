import type * as React from "react";
import {
  ArrowRight,
  History,
  Loader2,
  Play,
  Plus,
  Users,
  Zap,
} from "lucide-react";
import {
  fmtJam,
  fmtTanggalPendek,
  type QrSesiItem,
  type QrTarget,
} from "@/api/absensi";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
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
import { Switch } from "@/components/ui/switch";
import {
  fmtCountdown,
  sesiTitle,
  type QrAcaraInfo,
} from "../AbsensiQrShared";

export interface QrSessionListViewProps {
  target: QrTarget;
  acara: QrAcaraInfo | null;
  rosterCount: number;
  tahunOptions: number[];
  loadingSesi: boolean;
  sesiListLength: number;
  draftList: QrSesiItem[];
  publishedList: QrSesiItem[];
  nowMs: number;
  formTanggal: string;
  formKegiatan: string;
  formTahun: string;
  formPublish: string;
  formPreset: number | null;
  formAutoAlpha: boolean;
  creatingSesi: boolean;
  onSelectDraft: (sesiId: number) => void;
  onFormTanggalChange: (val: string) => void;
  onFormKegiatanChange: (val: string) => void;
  onFormTahunChange: (val: string) => void;
  onFormPublishChange: (val: string) => void;
  onApplyFormPreset: (minutes: number) => void;
  onFormAutoAlphaChange: (checked: boolean) => void;
  onBuatSesi: (e: React.FormEvent) => Promise<void>;
}

export function QrSessionListView({
  target,
  acara,
  rosterCount,
  tahunOptions,
  loadingSesi,
  sesiListLength,
  draftList,
  publishedList,
  nowMs,
  formTanggal,
  formKegiatan,
  formTahun,
  formPublish,
  formPreset,
  formAutoAlpha,
  creatingSesi,
  onSelectDraft,
  onFormTanggalChange,
  onFormKegiatanChange,
  onFormTahunChange,
  onFormPublishChange,
  onApplyFormPreset,
  onFormAutoAlphaChange,
  onBuatSesi,
}: QrSessionListViewProps) {
  const isRosterTarget = target === "rutin" || target === "kegiatan";

  return (
    <div className="osis-fstack">
      {loadingSesi && sesiListLength === 0 ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-[var(--gray)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--red)]" />
          <span>Memuat sesi QR...</span>
        </div>
      ) : null}

      {/* Active Draft Sessions */}
      {draftList.length > 0 && (
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <Zap className="h-4 w-4 text-[var(--red)]" />
              <span>Sesi Draft Berjalan</span>
            </span>
            <span className="osis-fsec-tag">{draftList.length} aktif</span>
          </div>
          <div className="space-y-2">
            {draftList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectDraft(s.id)}
                className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2.5 text-left transition-colors hover:bg-[var(--yellow)]/20 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold">
                    {sesiTitle(s)}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    {fmtTanggalPendek(s.tanggal)} · {s.jumlah} di draft ·
                    Publish {fmtJam(s.publish_at)} (
                    <span className="font-mono font-bold text-[var(--red)]">
                      {fmtCountdown(s.publish_at, nowMs)}
                    </span>
                    )
                  </div>
                </div>
                <Badge variant="yellow" className="shrink-0">
                  Buka <ArrowRight className="h-3 w-3" />
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create New Session Form */}
      {target === "panitia" && !acara ? (
        <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-5 text-center space-y-1.5">
          <div className="text-sm font-black">
            Belum ada acara panitia dipilih
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Buat atau pilih dulu acara kepanitiaan di halaman ini sebelum
            memulai sesi Absen QR.
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void onBuatSesi(e)} className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <Plus className="h-4 w-4 text-[var(--red)]" />
              <span>Buat Sesi Draft QR Baru</span>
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
                        : "cth: Kumpulan rutin"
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
                      Semua tahun aktif angkatan ini
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            acara && (
              <div className="flex items-center gap-3 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                <Users className="h-5 w-5 text-[var(--red)] shrink-0" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold">
                    {acara.nama_acara}
                  </div>
                  <div className="text-xs font-semibold text-[var(--gray)]">
                    {fmtTanggalPendek(acara.tanggal)} · {rosterCount} panitia
                    ditetapkan
                  </div>
                </div>
              </div>
            )
          )}

          <div className="space-y-1.5">
            <Label htmlFor="qr-pub">
              Waktu Masuk List Absen (Auto-Publish)
            </Label>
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
                  variant={formPreset === p.m ? "dark" : "outline"}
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

          <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-dashed border-[var(--line)] pt-3">
            <div className="text-xs">
              <div className="font-extrabold">
                Otomatis Alpha yang Belum Scan
              </div>
              <div className="font-medium text-[var(--gray)]">
                Semua{" "}
                {target === "panitia"
                  ? "panitia"
                  : "pengurus periode terpilih"}{" "}
                yang belum ada di draft otomatis dicatat <b>Alpha</b> saat
                publish.
              </div>
            </div>
            <Switch
              checked={formAutoAlpha}
              onCheckedChange={onFormAutoAlphaChange}
            />
          </div>

          <Button type="submit" className="w-full" disabled={creatingSesi}>
            {creatingSesi ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>Mulai Sesi Draft QR</span>
          </Button>
        </form>
      )}

      {/* Recently Published */}
      {publishedList.length > 0 && (
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl text-[var(--gray)]">
              <History className="h-4 w-4" />
              <span>Baru Dipublish</span>
            </span>
            <span className="osis-fsec-tag">{publishedList.length}</span>
          </div>
          <div className="space-y-1.5">
            {publishedList.map((s) => {
              const rk = s.ringkasan || {};
              const ring = `${rk.hadir || 0}H · ${rk.izin || 0}I · ${rk.sakit || 0}S · ${rk.alpha || 0}A`;
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold">
                      {sesiTitle(s)}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--gray)]">
                      {fmtTanggalPendek(s.tanggal)} · Masuk list jam{" "}
                      {fmtJam(s.published_at)}
                    </div>
                  </div>
                  <Badge variant="green" className="shrink-0">
                    {ring}
                  </Badge>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
