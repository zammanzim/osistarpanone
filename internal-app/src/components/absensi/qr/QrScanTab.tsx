import { Camera } from "lucide-react";
import type { ScanFeedback } from "./qr-runtime";
import { QrCameraScanner } from "./QrCameraScanner";

export interface QrScanTabProps {
  draftCount: number;
  onScanSesiUser: (raw: string) => Promise<boolean>;
  feedback: ScanFeedback | null;
}

export function QrScanTab({
  draftCount,
  onScanSesiUser,
  feedback,
}: QrScanTabProps) {
  return (
    <div className="rounded-[18px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
      <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
        <Camera className="h-4 w-4 text-[var(--red)]" />
        Mode 1 · Scan QR Sesi Operator
      </div>
      <QrCameraScanner
        key="user-scan-sesi"
        idleHint={
          draftCount > 0
            ? `Ada ${draftCount} sesi draft aktif. Arahkan kamera ke QR dinamis di HP operator.`
            : "Arahkan kamera ke QR dinamis yang ditampilkan operator absensi."
        }
        onCodeDetected={onScanSesiUser}
        feedback={feedback}
      />
    </div>
  );
}
