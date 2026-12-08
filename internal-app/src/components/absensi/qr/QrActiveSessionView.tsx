import {
  ArrowLeft,
  Camera,
  Clock,
  Expand,
  Loader2,
  Minimize2,
  Monitor,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import {
  fmtJam,
  fmtTanggalPendek,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
} from "@/api/absensi";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fmtCountdown,
  sesiTitle,
  type QrRosterCandidate,
} from "../AbsensiQrShared";
import type { ScanFeedback, SesiQrState } from "./qr-runtime";
import { QrCameraScanner } from "./QrCameraScanner";
import { QrDraftListCard } from "./QrDraftListCard";
import { QrEditJadwalCard } from "./QrEditJadwalCard";

export interface QrActiveSessionViewProps {
  sesiAktif: QrSesiItem;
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
  editJadwalOpen: boolean;
  editPublish: string;
  editAutoAlpha: boolean;
  savingJadwal: boolean;
  onBackToList: () => void;
  onRefresh: () => void;
  onSelectOpMode: (mode: "tampil" | "scan") => void;
  onToggleBigQr: () => void;
  onScanKartuOp: (raw: string) => Promise<boolean>;
  onToggleManual: () => void;
  onManualStatusChange: (status: AbsensiStatus) => void;
  onManualAlasanChange: (alasan: string) => void;
  onManualQChange: (q: string) => void;
  onTambahManual: (item: QrRosterCandidate) => Promise<void>;
  onCycleDraftStatus: (row: QrDraftItem) => Promise<void>;
  onHapusDraft: (draftId: number) => Promise<void>;
  onToggleEditJadwal: () => void;
  onEditPublishChange: (val: string) => void;
  onEditAutoAlphaChange: (checked: boolean) => void;
  onApplyEditPreset: (minutes: number) => void;
  onSimpanJadwal: () => Promise<void>;
  onOpenConfirmBatal: () => void;
  onOpenConfirmPublish: () => void;
}

export function QrActiveSessionView({
  sesiAktif,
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
  editJadwalOpen,
  editPublish,
  editAutoAlpha,
  savingJadwal,
  onBackToList,
  onRefresh,
  onSelectOpMode,
  onToggleBigQr,
  onScanKartuOp,
  onToggleManual,
  onManualStatusChange,
  onManualAlasanChange,
  onManualQChange,
  onTambahManual,
  onCycleDraftStatus,
  onHapusDraft,
  onToggleEditJadwal,
  onEditPublishChange,
  onEditAutoAlphaChange,
  onApplyEditPreset,
  onSimpanJadwal,
  onOpenConfirmBatal,
  onOpenConfirmPublish,
}: QrActiveSessionViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBackToList}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Daftar / Buat Sesi</span>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onRefresh}
            title="Segarkan draft"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Badge variant="default" className="gap-1.5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            Draft Berjalan
          </Badge>
        </div>
      </div>

      {/* Sesi Meta Card */}
      <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="truncate text-sm font-black">
              {sesiTitle(sesiAktif)}
            </h4>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {fmtTanggalPendek(sesiAktif.tanggal)}
              {sesiAktif.tahun_roster
                ? ` · Periode ${sesiAktif.tahun_roster}`
                : ""}
              {" · "}
              {sesiAktif.auto_alpha ? "Auto-Alpha ON" : "Hadir saja"}
            </p>
          </div>
          <Badge variant="green" className="shrink-0">
            {sesiAktif.target === "panitia" && sesiAktif.panitia_total
              ? `${sesiAktif.jumlah} / ${sesiAktif.panitia_total} panitia`
              : `${sesiAktif.jumlah} di draft`}
          </Badge>
        </div>

        <div className="flex items-center justify-between rounded-[12px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] px-3 py-2 text-xs font-bold text-[var(--inv-fg)]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[var(--yellow)]" />
            Masuk list otomatis jam <b>{fmtJam(sesiAktif.publish_at)}</b>
          </span>
          <span className="font-mono text-sm font-black text-[var(--yellow)]">
            {fmtCountdown(sesiAktif.publish_at, nowMs)}
          </span>
        </div>
      </div>

      {/* Mode Switch: Tampilkan QR vs Scan Kartu User */}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={opMode === "tampil" ? "dark" : "outline"}
          size="sm"
          onClick={() => onSelectOpMode("tampil")}
        >
          <Monitor className="h-4 w-4" />
          <span>Tampilkan QR (User Scan)</span>
        </Button>
        <Button
          type="button"
          variant={opMode === "scan" ? "dark" : "outline"}
          size="sm"
          onClick={() => onSelectOpMode("scan")}
        >
          <Camera className="h-4 w-4" />
          <span>Scan Kartu User</span>
        </Button>
      </div>

      {/* Mode 1: Display Dynamic Rotating QR */}
      {opMode === "tampil" ? (
        <div className="flex flex-col items-center gap-3 rounded-[18px] border-2 border-[var(--bd)] bg-[var(--surface)] p-4">
          <div className="flex min-h-[240px] min-w-[240px] items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-white p-3 shadow-[3px_3px_0_var(--sh)]">
            {sesiQrState &&
            sesiQrState.sesiId === sesiAktif.id &&
            sesiQrState.dataUrl ? (
              <img
                src={sesiQrState.dataUrl}
                alt="QR Sesi Dinamis"
                className={cn(
                  "block rounded-lg",
                  bigQr ? "h-72 w-72 sm:h-80 sm:w-80" : "h-56 w-56",
                )}
              />
            ) : sesiQrState?.error ? (
              <div className="max-w-[220px] text-center text-xs font-bold text-[var(--red)]">
                {sesiQrState.error}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-xs font-bold text-[var(--gray)]">
                <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
                <span>Menyiapkan QR dinamis...</span>
              </div>
            )}
          </div>

          <div className="w-full max-w-xs space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className="h-full bg-[var(--red)] transition-[width] duration-700"
                style={{ width: `${rotPct}%` }}
              />
            </div>
            <p className="text-center text-xs font-semibold text-[var(--gray)]">
              QR berganti otomatis dalam{" "}
              <b className="text-[var(--ink)]">{sisaDetik} dtk</b> · Anti
              screenshot
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleBigQr}
          >
            {bigQr ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Ukuran Normal</span>
              </>
            ) : (
              <>
                <Expand className="h-3.5 w-3.5" />
                <span>Perbesar QR</span>
              </>
            )}
          </Button>
        </div>
      ) : (
        /* Mode 2: Operator Camera Scanner for Member Cards */
        <div className="rounded-[18px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5">
          <QrCameraScanner
            key={`op-scan-${sesiAktif.id}`}
            idleHint="Nyalakan kamera lalu arahkan ke Kartu QR Saya di HP pengurus."
            onCodeDetected={onScanKartuOp}
            feedback={opFeedback}
          />
        </div>
      )}

      {/* Live Draft Attendees List */}
      <QrDraftListCard
        sesiAktif={sesiAktif}
        roster={roster}
        manualOpen={manualOpen}
        manualStatus={manualStatus}
        manualAlasan={manualAlasan}
        manualQ={manualQ}
        manualBusy={manualBusy}
        onToggleManual={onToggleManual}
        onManualStatusChange={onManualStatusChange}
        onManualAlasanChange={onManualAlasanChange}
        onManualQChange={onManualQChange}
        onTambahManual={onTambahManual}
        onCycleDraftStatus={onCycleDraftStatus}
        onHapusDraft={onHapusDraft}
      />

      {/* Collapsible Edit Jadwal */}
      {editJadwalOpen && (
        <QrEditJadwalCard
          editPublish={editPublish}
          editAutoAlpha={editAutoAlpha}
          savingJadwal={savingJadwal}
          onEditPublishChange={onEditPublishChange}
          onEditAutoAlphaChange={onEditAutoAlphaChange}
          onApplyPreset={onApplyEditPreset}
          onSimpanJadwal={onSimpanJadwal}
        />
      )}

      {/* Control Room Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--line)] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleEditJadwal}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Atur Jadwal</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-[var(--red)]"
            onClick={onOpenConfirmBatal}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Batalkan Draft</span>
          </Button>
        </div>
        <Button type="button" size="sm" onClick={onOpenConfirmPublish}>
          <Send className="h-3.5 w-3.5" />
          <span>Publish Sekarang</span>
        </Button>
      </div>
    </div>
  );
}
