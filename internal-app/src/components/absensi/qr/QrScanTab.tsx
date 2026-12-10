import {
  Camera,
  Check,
  Clock,
  CreditCard,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { fmtJam, type QrSesiItem } from "@/api/absensi";
import {
  OsisPanel,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmtCountdown, sesiTitle, targetLabel } from "../AbsensiQrShared";
import type { ScanFeedback } from "./qr-runtime";
import { QrCameraScanner } from "./QrCameraScanner";

export interface QrScanTabProps {
  activeDrafts: QrSesiItem[];
  nowMs: number;
  isSimulasiUser?: boolean;
  mobileTab: OsisMobileTab;
  onMobileTabChange: (t: OsisMobileTab) => void;
  onScanSesiUser: (raw: string) => Promise<boolean>;
  onSwitchToKartu?: () => void;
  feedback: ScanFeedback | null;
}

export function QrScanTab({
  activeDrafts,
  nowMs,
  isSimulasiUser = false,
  mobileTab,
  onMobileTabChange,
  onScanSesiUser,
  onSwitchToKartu,
  feedback,
}: QrScanTabProps) {
  return (
    <OsisWorkspace
      mainLabel="Kamera Scan"
      sideLabel="Sesi Aktif"
      mainIcon={Camera}
      sideIcon={Zap}
      sideBadge={activeDrafts.length > 0 ? activeDrafts.length : undefined}
      tab={mobileTab}
      onTabChange={onMobileTabChange}
    >
      {/* RIGHT 30%: Live Active Sessions + Guide */}
      <aside className="osis-side">
        <OsisPanel
          title="Sesi QR Aktif"
          subtitle={
            activeDrafts.length > 0
              ? `${activeDrafts.length} sesi sedang dibuka`
              : "Belum ada sesi aktif"
          }
          icon={Zap}
          iconTone="yellow"
          contentClassName="p-3.5 space-y-2"
        >
          {activeDrafts.length === 0 ? (
            <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/70 px-3.5 py-5 text-center text-xs font-semibold text-[var(--gray)]">
              Belum ada sesi QR yang dibuka operator saat ini.
            </div>
          ) : (
            activeDrafts.map((s) => {
              const sudah = !isSimulasiUser && Boolean(s.saya_status);
              return (
                <div
                  key={`${s.target}-${s.id}`}
                  className={cn(
                    "rounded-[13px] border-2 border-[var(--bd)] p-3 space-y-1",
                    sudah ? "bg-[var(--green-bg)]" : "bg-[var(--paper)]",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px]">
                      {targetLabel(s.target)}
                    </Badge>
                    {sudah ? (
                      <Badge variant="green" className="text-[10px] gap-1">
                        <Check className="h-3 w-3" />
                        {s.saya_status}
                      </Badge>
                    ) : (
                      <Badge variant="yellow" className="text-[10px]">
                        Belum absen
                      </Badge>
                    )}
                  </div>
                  <div className="truncate text-xs font-black text-[var(--ink)]">
                    {sesiTitle(s)}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--gray)]">
                    <Clock className="h-3 w-3" />
                    Masuk list {fmtJam(s.publish_at)} ·{" "}
                    <b className="font-mono text-[var(--red)]">
                      {fmtCountdown(s.publish_at, nowMs)}
                    </b>
                  </div>
                </div>
              );
            })
          )}
        </OsisPanel>

        <OsisPanel
          title="Alternatif Cepat"
          icon={ShieldCheck}
          iconTone="ink"
          variant="amber"
          contentClassName="p-3.5 space-y-2.5 text-xs"
        >
          <p className="font-semibold text-[var(--gray)] leading-relaxed">
            QR berganti tiap 20 detik. Begitu scan sukses, kamera otomatis mati.
            Kalau kamera bermasalah, tunjukkan <b>Kartu ID</b> ke operator.
          </p>
          {onSwitchToKartu && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={onSwitchToKartu}
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Buka Kartu ID Saya</span>
            </Button>
          )}
        </OsisPanel>
      </aside>

      {/* LEFT 70%: Main Camera Scanner */}
      <section className="osis-main">
        <OsisPanel
          title="Scan QR Sesi Operator"
          subtitle="Arahkan kamera ke kode QR dinamis di layar operator"
          icon={Camera}
          iconTone="red"
          action={
            activeDrafts.length > 0 ? (
              <Badge variant="default" className="gap-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                {activeDrafts.length} live
              </Badge>
            ) : undefined
          }
          contentClassName="p-4 sm:p-5 space-y-3"
        >
          {isSimulasiUser && (
            <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)]/25 px-3 py-2 text-xs font-bold text-[var(--ink)]">
              Mode Uji aktif: hasil scan tetap memakai akun login asli server
              (bukan akun yang sedang disimulasikan).
            </div>
          )}

          <QrCameraScanner
            key="user-scan-sesi"
            idleHint={
              activeDrafts.length > 0
                ? `Ada ${activeDrafts.length} sesi aktif. Tekan Nyalakan Kamera lalu arahkan ke QR operator.`
                : "Tekan Nyalakan Kamera lalu arahkan ke QR dinamis operator absensi."
            }
            onCodeDetected={onScanSesiUser}
            feedback={feedback}
          />
        </OsisPanel>
      </section>
    </OsisWorkspace>
  );
}
