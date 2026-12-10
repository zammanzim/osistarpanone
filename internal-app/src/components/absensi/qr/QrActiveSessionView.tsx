import * as React from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Clock,
  Layers,
  Loader2,
  Maximize2,
  Monitor,
  QrCode,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  fmtJam,
  fmtTanggalPendek,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
} from "@/api/absensi";
import {
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";
import {
  fmtCountdown,
  sesiTitle,
  targetLabel,
  type QrRosterCandidate,
} from "../AbsensiQrShared";
import type { ScanFeedback, SesiQrState } from "./qr-runtime";
import { QrCameraScanner } from "./QrCameraScanner";
import { QrDraftListCard } from "./QrDraftListCard";

export interface QrActiveSessionViewProps {
  sesiAktif: QrSesiItem;
  allActiveDrafts: QrSesiItem[];
  nowMs: number;
  sisaDetik: number;
  rotPct: number;
  opMode: "tampil" | "scan";
  bigQr: boolean;
  sesiQrState: SesiQrState | null;
  opFeedback: ScanFeedback | null;
  roster: QrRosterCandidate[];
  manualOpen: boolean;
  manualStatus: AbsensiStatus;
  manualAlasan: string;
  manualQ: string;
  manualBusy: boolean;
  mobileTab: OsisMobileTab;
  onMobileTabChange: (t: OsisMobileTab) => void;
  onSelectSession: (sesi: QrSesiItem) => void;
  onRefresh: () => void;
  onSelectOpMode: (mode: "tampil" | "scan") => void;
  onToggleBigQr: () => void;
  onCloseBigQr: () => void;
  onScanKartuOp: (raw: string) => Promise<boolean>;
  onToggleManual: () => void;
  onManualStatusChange: (status: AbsensiStatus) => void;
  onManualAlasanChange: (alasan: string) => void;
  onManualQChange: (q: string) => void;
  onTambahManual: (item: QrRosterCandidate) => Promise<void>;
  onCycleDraftStatus: (row: QrDraftItem) => Promise<void>;
  onHapusDraft: (draftId: number) => Promise<void>;
  onOpenEditJadwal: () => void;
  onOpenConfirmBatal: () => void;
  onOpenConfirmPublish: () => void;
}

export function QrActiveSessionView({
  sesiAktif,
  allActiveDrafts,
  nowMs,
  sisaDetik,
  rotPct,
  opMode,
  bigQr,
  sesiQrState,
  opFeedback,
  roster,
  manualOpen,
  manualStatus,
  manualAlasan,
  manualQ,
  manualBusy,
  mobileTab,
  onMobileTabChange,
  onSelectSession,
  onRefresh,
  onSelectOpMode,
  onToggleBigQr,
  onCloseBigQr,
  onScanKartuOp,
  onToggleManual,
  onManualStatusChange,
  onManualAlasanChange,
  onManualQChange,
  onTambahManual,
  onCycleDraftStatus,
  onHapusDraft,
  onOpenEditJadwal,
  onOpenConfirmBatal,
  onOpenConfirmPublish,
}: QrActiveSessionViewProps) {
  const projectorOpen = Boolean(bigQr && opMode === "tampil");

  useOverlayBackClose(projectorOpen, onCloseBigQr);

  React.useEffect(() => {
    if (!projectorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseBigQr();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [projectorOpen, onCloseBigQr]);

  const progressText =
    sesiAktif.target === "panitia" && sesiAktif.panitia_total
      ? `${sesiAktif.jumlah} / ${sesiAktif.panitia_total}`
      : `${sesiAktif.jumlah}`;

  const subtitleText = [
    targetLabel(sesiAktif.target),
    fmtTanggalPendek(sesiAktif.tanggal),
    sesiAktif.tahun_roster ? `Periode ${sesiAktif.tahun_roster}` : "",
    sesiAktif.auto_alpha ? "Auto-Alpha ON" : "Hadir saja",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <OsisWorkspace
        mainLabel={opMode === "tampil" ? "Layar QR" : "Scan Kartu"}
        sideLabel="Draft & Kontrol"
        mainIcon={opMode === "tampil" ? QrCode : Camera}
        sideIcon={Users}
        sideBadge={sesiAktif.jumlah}
        tab={mobileTab}
        onTabChange={onMobileTabChange}
      >
        {/* RIGHT 30%: KPI Stats + Session Switcher + Live Draft Feed + Controls */}
        <aside className="osis-side">
          <div className="osis-side-stats">
            <OsisStatCard
              label="Masuk Draft"
              value={progressText}
              sub={
                sesiAktif.target === "panitia"
                  ? "Panitia tercatat"
                  : `${sesiAktif.jumlah_hadir} hadir`
              }
              icon={Users}
              tone="green"
              surface="mint"
            />
            <OsisStatCard
              label="Auto-Publish"
              value={fmtCountdown(sesiAktif.publish_at, nowMs)}
              sub={`Jam ${fmtJam(sesiAktif.publish_at)}`}
              icon={Clock}
              tone="yellow"
              surface="amber"
              valueClassName="font-mono text-lg sm:text-xl"
            />
          </div>

          {allActiveDrafts.length > 1 && (
            <OsisPanel
              title="Sesi Aktif Lainnya"
              icon={Layers}
              iconTone="blue"
              contentClassName="p-3 space-y-1.5"
            >
              {allActiveDrafts.map((s) => {
                const isCurrent = Number(s.id) === Number(sesiAktif.id);
                return (
                  <button
                    key={`${s.target}-${s.id}`}
                    type="button"
                    onClick={() => onSelectSession(s)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[11px] border-2 px-2.5 py-2 text-left text-xs transition-all cursor-pointer",
                      isCurrent
                        ? "border-[var(--bd)] bg-[var(--yellow)] font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper)] font-bold text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    <span className="truncate">{sesiTitle(s)}</span>
                    <Badge
                      variant={isCurrent ? "default" : "outline"}
                      className="shrink-0 px-1.5 py-0 text-[10px]"
                    >
                      {s.jumlah}
                    </Badge>
                  </button>
                );
              })}
            </OsisPanel>
          )}

          <OsisPanel
            title="Draft Masuk"
            subtitle={`Update otomatis · ${sesiAktif.draft.length} orang`}
            icon={Users}
            iconTone="green"
            action={
              <Button
                type="button"
                variant={manualOpen ? "dark" : "outline"}
                size="sm"
                className="h-7 px-2.5 text-[11px]"
                onClick={onToggleManual}
              >
                {manualOpen ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Tutup</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Manual</span>
                  </>
                )}
              </Button>
            }
            contentClassName="p-3.5"
          >
            <QrDraftListCard
              sesiAktif={sesiAktif}
              roster={roster}
              manualOpen={manualOpen}
              manualStatus={manualStatus}
              manualAlasan={manualAlasan}
              manualQ={manualQ}
              manualBusy={manualBusy}
              onManualStatusChange={onManualStatusChange}
              onManualAlasanChange={onManualAlasanChange}
              onManualQChange={onManualQChange}
              onTambahManual={onTambahManual}
              onCycleDraftStatus={onCycleDraftStatus}
              onHapusDraft={onHapusDraft}
            />
          </OsisPanel>

          <OsisPanel
            title="Kontrol Sesi"
            icon={SlidersHorizontal}
            iconTone="ink"
            contentClassName="p-3.5 space-y-2"
          >
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={onOpenConfirmPublish}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Publish Sekarang</span>
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenEditJadwal}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Jadwal</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-[var(--red)]"
                onClick={onOpenConfirmBatal}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Batalkan</span>
              </Button>
            </div>
          </OsisPanel>
        </aside>

        {/* LEFT 70%: Main QR Stage or Operator Scanner */}
        <section className="osis-main">
          <OsisPanel
            title={sesiTitle(sesiAktif)}
            subtitle={subtitleText}
            icon={QrCode}
            iconTone="red"
            action={
              <div className="inline-flex items-center gap-1 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-0.5">
                <button
                  type="button"
                  onClick={() => onSelectOpMode("tampil")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[11px] font-black transition-all cursor-pointer",
                    opMode === "tampil"
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Tampilkan QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectOpMode("scan")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[11px] font-black transition-all cursor-pointer",
                    opMode === "scan"
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Scan Kartu</span>
                </button>
              </div>
            }
            contentClassName="p-4 sm:p-5"
          >
            {opMode === "tampil" ? (
              <div className="flex flex-col items-center gap-5 rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/60 px-4 py-6 sm:py-8">
                <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--inv-bg)] px-3.5 py-1 text-[11px] font-black tracking-wider text-[var(--inv-fg)]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#38d97c]" />
                  <span>LIVE · BERGANTI DALAM {sisaDetik} DTK</span>
                </div>

                <div className="flex h-[272px] w-[272px] sm:h-[304px] sm:w-[304px] items-center justify-center rounded-[22px] border-[3px] border-[var(--bd)] bg-white p-4 shadow-[6px_6px_0_var(--sh)]">
                  {sesiQrState &&
                  sesiQrState.sesiId === sesiAktif.id &&
                  sesiQrState.dataUrl ? (
                    <img
                      src={sesiQrState.dataUrl}
                      alt="QR Sesi Dinamis"
                      className="block h-60 w-60 sm:h-[268px] sm:w-[268px] rounded-lg"
                    />
                  ) : sesiQrState?.error ? (
                    <div className="max-w-[230px] text-center text-xs font-bold text-[var(--red)]">
                      {sesiQrState.error}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-xs font-bold text-[var(--gray)]">
                      <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
                      <span>Menyiapkan QR dinamis...</span>
                    </div>
                  )}
                </div>

                <div className="w-full max-w-sm space-y-2">
                  <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]">
                    <div
                      className="h-full bg-[var(--red)] transition-[width] duration-700"
                      style={{ width: `${rotPct}%` }}
                    />
                  </div>
                  <p className="text-center text-xs font-semibold text-[var(--gray)]">
                    Minta pengurus buka{" "}
                    <b className="text-[var(--ink)]">Absen QR → Scan QR</b> di
                    HP mereka
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="yellow"
                    size="sm"
                    onClick={onToggleBigQr}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Mode Proyektor</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRefresh}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Segarkan Draft</span>
                  </Button>
                </div>
              </div>
            ) : (
              <QrCameraScanner
                key={`op-scan-${sesiAktif.id}`}
                idleHint="Nyalakan kamera lalu arahkan ke Kartu ID di HP pengurus. Kamera tetap menyala untuk antrian berikutnya."
                onCodeDetected={onScanKartuOp}
                feedback={opFeedback}
              />
            )}
          </OsisPanel>
        </section>
      </OsisWorkspace>

      {/* Fullscreen Projector Mode Overlay */}
      {projectorOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mode Proyektor QR Absensi"
            data-state="open"
            className="fixed inset-0 z-[130] flex flex-col items-center justify-between gap-4 overflow-y-auto bg-[#120e10] p-4 sm:p-8 text-[#fffdfa]"
          >
            <div className="flex w-full max-w-4xl items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/25 bg-[var(--red)] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    Absen QR Live
                  </span>
                  <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold">
                    {targetLabel(sesiAktif.target)}
                  </span>
                </div>
                <h2 className="mt-1 truncate text-lg sm:text-2xl font-black tracking-tight">
                  {sesiTitle(sesiAktif)}
                </h2>
              </div>
              <Button
                type="button"
                variant="yellow"
                size="sm"
                onClick={onCloseBigQr}
                className="shrink-0"
              >
                <X className="h-4 w-4" />
                <span>Tutup</span>
              </Button>
            </div>

            <div className="flex flex-col items-center gap-4">
              <div className="flex items-center justify-center rounded-[26px] border-[4px] border-[var(--yellow)] bg-white p-4 sm:p-6 shadow-[8px_8px_0_rgba(255,209,26,0.35)]">
                {sesiQrState &&
                sesiQrState.sesiId === sesiAktif.id &&
                sesiQrState.dataUrl ? (
                  <img
                    src={sesiQrState.dataUrl}
                    alt="QR Sesi Proyektor"
                    className="block h-[min(62vmin,380px)] w-[min(62vmin,380px)] rounded-xl"
                  />
                ) : sesiQrState?.error ? (
                  <div className="max-w-xs p-6 text-center text-sm font-bold text-[var(--red)]">
                    {sesiQrState.error}
                  </div>
                ) : (
                  <div className="flex h-64 w-64 flex-col items-center justify-center gap-2 text-xs font-bold text-[#6f6668]">
                    <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
                    <span>Menyiapkan QR...</span>
                  </div>
                )}
              </div>

              <div className="w-full max-w-md space-y-1.5">
                <div className="h-3 w-full overflow-hidden rounded-full border border-white/25 bg-white/15">
                  <div
                    className="h-full bg-[var(--yellow)] transition-[width] duration-700"
                    style={{ width: `${rotPct}%` }}
                  />
                </div>
                <p className="text-center text-xs sm:text-sm font-bold text-white/80">
                  QR berganti otomatis dalam{" "}
                  <b className="text-[var(--yellow)]">{sisaDetik} dtk</b> ·
                  Buka <span className="text-white">Absen QR → Scan QR</span> di
                  HP kamu
                </p>
              </div>
            </div>

            <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-extrabold">
              <div className="inline-flex items-center gap-2 rounded-[14px] border-2 border-white/20 bg-white/10 px-4 py-2">
                <Users className="h-4 w-4 text-[#38d97c]" />
                <span>{progressText} masuk draft</span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-[14px] border-2 border-white/20 bg-white/10 px-4 py-2">
                <Clock className="h-4 w-4 text-[var(--yellow)]" />
                <span>
                  Auto-publish {fmtJam(sesiAktif.publish_at)} (
                  <span className="font-mono text-[var(--yellow)]">
                    {fmtCountdown(sesiAktif.publish_at, nowMs)}
                  </span>
                  )
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
