import * as React from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { fmtJam, type QrSesiItem } from "@/api/absensi";
import {
  OsisPanel,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { initialsName } from "@/lib/utils";
import { fmtCountdown, sesiTitle, targetLabel } from "../AbsensiQrShared";
import { downloadStyledQrPng, type KartuQrState } from "./qr-runtime";

export interface QrKartuTabProps {
  kartuQrState: KartuQrState | null;
  loadingKartu?: boolean;
  resettingKartu?: boolean;
  isSimulasiUser?: boolean;
  fallbackNama: string | undefined;
  jabatan?: string | null;
  activeDrafts: QrSesiItem[];
  sudahDraftSaya: QrSesiItem[];
  nowMs: number;
  mobileTab: OsisMobileTab;
  onMobileTabChange: (t: OsisMobileTab) => void;
  onSwitchToScan?: () => void;
  onResetKartu: () => Promise<boolean>;
}

export function QrKartuTab({
  kartuQrState,
  loadingKartu = false,
  resettingKartu = false,
  isSimulasiUser = false,
  fallbackNama,
  jabatan,
  activeDrafts,
  sudahDraftSaya,
  nowMs,
  mobileTab,
  onMobileTabChange,
  onSwitchToScan,
  onResetKartu,
}: QrKartuTabProps) {
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  const sudahIds = new Set(sudahDraftSaya.map((s) => `${s.target}-${s.id}`));
  const belumDraftSaya = activeDrafts.filter(
    (s) => !sudahIds.has(`${s.target}-${s.id}`),
  );
  const namaTampil = kartuQrState?.nama || fallbackNama || "Pengurus OSIS";
  const jabatanTampil = kartuQrState?.jabatan || jabatan || "";
  const subIdentitas =
    [
      jabatanTampil,
      kartuQrState?.kelas || "",
      kartuQrState?.angkatanNama ||
        (kartuQrState?.tahun ? `Periode ${kartuQrState.tahun}` : ""),
    ]
      .filter(Boolean)
      .join(" · ") || "Pengurus OSIS Terverifikasi";

  async function handleDownloadKartu() {
    if (!kartuQrState?.token || downloading) return;
    setDownloading(true);
    try {
      const slug = namaTampil
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      await downloadStyledQrPng({
        qrText: kartuQrState.token,
        headerBadge: "Kartu Presensi Digital",
        title: namaTampil,
        subtitle: subIdentitas,
        footerText: `ID PERMANEN · V${kartuQrState.ver || 1}`,
        filename: `kartu-qr-${slug || "osis"}.png`,
      });
      toast.success("Kartu QR berhasil diunduh!");
    } catch (err) {
      toast.error(
        "Gagal mengunduh kartu: " +
          (err instanceof Error ? err.message : "coba lagi"),
      );
    } finally {
      setDownloading(false);
    }
  }

  async function handleConfirmReset() {
    const ok = await onResetKartu();
    if (ok) {
      toast.success(
        "Kartu ID berhasil direset! QR versi lama otomatis tidak berlaku.",
      );
      setConfirmReset(false);
    } else {
      toast.error("Gagal mereset Kartu ID. Cek koneksi internet.");
    }
  }

  return (
    <>
      <OsisWorkspace
        mainLabel="Kartu ID"
        sideLabel="Status Sesi"
        mainIcon={CreditCard}
        sideIcon={Zap}
        sideBadge={activeDrafts.length > 0 ? activeDrafts.length : undefined}
        tab={mobileTab}
        onTabChange={onMobileTabChange}
      >
        {/* RIGHT 30%: Status Sesi Berlangsung */}
        <aside className="osis-side">
          <OsisPanel
            title="Sesi Berlangsung"
            subtitle={
              activeDrafts.length > 0
                ? `${activeDrafts.length} sesi menunggu presensi`
                : "Belum ada sesi aktif"
            }
            icon={Zap}
            iconTone={sudahDraftSaya.length > 0 ? "green" : "yellow"}
            contentClassName="p-3.5 space-y-2.5"
          >
            {sudahDraftSaya.map((s) => (
              <div
                key={`${s.target}-${s.id}`}
                className="flex items-start gap-2.5 rounded-[14px] border-2 border-[var(--green)] bg-[var(--green-bg)] p-3 text-xs font-bold text-[var(--green)]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[10px] font-black text-[var(--ink)]">
                      {targetLabel(s.target)}
                    </span>
                    <span className="text-[11px] font-black uppercase">
                      {s.saya_status}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs font-black text-[var(--ink)]">
                    {sesiTitle(s)}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold opacity-85">
                    Tutup jam {fmtJam(s.publish_at)} · sisa{" "}
                    <span className="font-mono">
                      {fmtCountdown(s.publish_at, nowMs)}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {belumDraftSaya.map((s) => (
              <div
                key={`${s.target}-${s.id}`}
                className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px]">
                    {targetLabel(s.target)}
                  </Badge>
                  <Badge variant="yellow" className="text-[10px]">
                    Menunggu scan
                  </Badge>
                </div>
                <div className="truncate text-xs font-black text-[var(--ink)]">
                  {sesiTitle(s)}
                </div>
                <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--gray)]">
                  <Clock className="h-3 w-3" />
                  Tutup {fmtJam(s.publish_at)} ·{" "}
                  <b className="font-mono text-[var(--red)]">
                    {fmtCountdown(s.publish_at, nowMs)}
                  </b>
                </div>
              </div>
            ))}

            {activeDrafts.length === 0 && (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/70 px-3.5 py-5 text-center text-xs font-semibold text-[var(--gray)]">
                Belum ada sesi QR yang dibuka. Kartu ID tetap siap dipakai kapan
                saja.
              </div>
            )}

            {onSwitchToScan && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={onSwitchToScan}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Scan QR Sesi Sendiri</span>
              </Button>
            )}
          </OsisPanel>

          <OsisPanel
            title="Tentang Kartu ID Permanen"
            icon={ShieldCheck}
            iconTone="ink"
            variant="amber"
            contentClassName="p-3.5 text-xs font-semibold text-[var(--gray)] space-y-1.5"
          >
            <p>
              QR Kartu ID bersifat <b className="text-[var(--ink)]">permanen</b>{" "}
              (tidak ganti-ganti tiap 20 detik). Tunjukkan ke kamera operator
              atau simpan gambarnya di galeri HP.
            </p>
            <p>
              Kalau suatu saat kartu pernah terfoto orang lain, tekan{" "}
              <b className="text-[var(--ink)]">Reset QR</b> supaya versi lama
              otomatis hangus.
            </p>
          </OsisPanel>
        </aside>

        {/* LEFT 70%: Physical Neo-Brutalist OSIS Digital Member Pass */}
        <section className="osis-main">
          <div className="flex flex-col items-center justify-center py-1 sm:py-3">
            <div className="w-full max-w-[400px] overflow-hidden rounded-[24px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]">
              {/* Signature OSIS Diagonal Ribbon */}
              <div className="osis-stripe" aria-hidden="true" />

              {/* Dark Lanyard Header */}
              <div className="flex items-center justify-between gap-2 bg-[var(--inv-bg)] px-5 py-3 text-[var(--inv-fg)]">
                <div>
                  <div className="text-[9.5px] font-black uppercase tracking-[0.14em] text-[var(--yellow)]">
                    OSIS TARPAN ONE
                  </div>
                  <div className="text-xs font-black tracking-wide">
                    KARTU PRESENSI DIGITAL
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#38d97c]" />
                  PERMANEN{kartuQrState?.ver ? ` · V${kartuQrState.ver}` : ""}
                </span>
              </div>

              {/* Member Identity Row */}
              <div className="flex items-center gap-3.5 px-5 py-4">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-base font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]">
                  {initialsName(namaTampil)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-black leading-tight text-[var(--ink)]">
                    {namaTampil}
                  </div>
                  <div className="mt-0.5 truncate text-xs font-bold text-[var(--gray)]">
                    {subIdentitas}
                  </div>
                </div>
              </div>

              {/* Ticket-Stub Perforated Divider */}
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute -left-3 h-6 w-6 rounded-full border-[3px] border-[var(--bd)] bg-[var(--paper)]"
                />
                <div className="w-full border-t-2 border-dashed border-[var(--line)]" />
                <span
                  aria-hidden="true"
                  className="absolute -right-3 h-6 w-6 rounded-full border-[3px] border-[var(--bd)] bg-[var(--paper)]"
                />
              </div>

              {/* Static Permanent QR Stage */}
              <div className="flex flex-col items-center gap-4 bg-[var(--paper-2)]/50 px-5 py-5">
                <div className="flex h-60 w-60 sm:h-64 sm:w-64 items-center justify-center rounded-[18px] border-[3px] border-[var(--bd)] bg-white p-3.5 shadow-[4px_4px_0_var(--sh)]">
                  {kartuQrState?.dataUrl ? (
                    <img
                      src={kartuQrState.dataUrl}
                      alt="Kartu QR Pribadi"
                      className="block h-52 w-52 sm:h-56 sm:w-56 rounded-lg"
                    />
                  ) : kartuQrState?.error ? (
                    <div className="px-3 text-center text-xs font-bold text-[var(--red)]">
                      {kartuQrState.error}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-xs font-bold text-[var(--gray)]">
                      <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
                      <span>
                        {loadingKartu
                          ? "Memuat Kartu ID..."
                          : "Menyiapkan Kartu ID..."}
                      </span>
                    </div>
                  )}
                </div>

                {!isSimulasiUser && kartuQrState?.token && (
                  <div className="grid w-full max-w-[280px] grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="yellow"
                      size="sm"
                      disabled={downloading}
                      onClick={() => void handleDownloadKartu()}
                    >
                      {downloading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>Simpan PNG</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resettingKartu}
                      onClick={() => setConfirmReset(true)}
                    >
                      <RefreshCw
                        className={
                          resettingKartu
                            ? "h-3.5 w-3.5 animate-spin"
                            : "h-3.5 w-3.5"
                        }
                      />
                      <span>Reset QR</span>
                    </Button>
                  </div>
                )}
              </div>

              {/* Integrated Verified Attendance Stamp */}
              {sudahDraftSaya.length > 0 && (
                <div className="flex items-center gap-2.5 border-t-[2.5px] border-[var(--bd)] bg-[var(--green-bg)] px-5 py-3 text-xs font-extrabold text-[var(--green)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    Tercatat {sudahDraftSaya[0].saya_status}:{" "}
                    {sesiTitle(sudahDraftSaya[0])}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>
      </OsisWorkspace>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset Kartu QR Pribadi?"
        description="Kartu QR versi lama (termasuk yang pernah disimpan/dicetak) akan langsung hangus dan diganti dengan kode baru."
        confirmLabel="Ya, Reset QR"
        variant="default"
        loading={resettingKartu}
        onConfirm={handleConfirmReset}
      />
    </>
  );
}
