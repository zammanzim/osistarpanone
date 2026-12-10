import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Info,
  Loader2,
  Square,
  SwitchCamera,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  loadJsQr,
  type BarcodeDetectorLike,
  type ScanFeedback,
  type WindowWithBarcodeDetector,
} from "./qr-runtime";

function FeedbackBox({ feedback }: { feedback: ScanFeedback | null }) {
  if (!feedback) return null;
  return (
    <div
      className={cn(
        "mt-3 flex items-start gap-2.5 rounded-[14px] border-2 border-[var(--bd)] p-3 text-xs font-bold shadow-[2px_2px_0_var(--sh)]",
        feedback.kind === "ok" &&
          "bg-[var(--green-bg)] text-[var(--green)] border-[var(--green)]",
        feedback.kind === "info" &&
          "bg-[var(--yellow)]/25 text-[var(--ink)]",
        feedback.kind === "err" &&
          "bg-[var(--red)]/12 text-[var(--red)] border-[var(--red)]",
      )}
    >
      {feedback.kind === "ok" ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : feedback.kind === "info" ? (
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <div className="min-w-0">
        <div className="font-extrabold">{feedback.title}</div>
        {feedback.desc && (
          <div className="mt-0.5 text-[11px] font-semibold opacity-90">
            {feedback.desc}
          </div>
        )}
      </div>
    </div>
  );
}

export interface QrCameraScannerProps {
  idleHint: string;
  onCodeDetected: (raw: string) => Promise<boolean | void>;
  feedback: ScanFeedback | null;
}

export function QrCameraScanner({
  idleHint,
  onCodeDetected,
  feedback,
}: QrCameraScannerProps) {
  const [camActive, setCamActive] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [facing, setFacing] = React.useState<"environment" | "user">(
    "environment",
  );

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const activeRef = React.useRef(false);
  const timerRef = React.useRef<number | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const ctxRef = React.useRef<CanvasRenderingContext2D | null>(null);
  const detectorRef = React.useRef<BarcodeDetectorLike | null>(null);
  const busyRef = React.useRef(false);
  const cooldownUntilRef = React.useRef(0);
  const lastCodeRef = React.useRef("");
  const lastCodeAtRef = React.useRef(0);
  const reqIdRef = React.useRef(0);
  const onCodeRef = React.useRef(onCodeDetected);

  React.useEffect(() => {
    onCodeRef.current = onCodeDetected;
  }, [onCodeDetected]);

  const stopCamera = React.useCallback(() => {
    reqIdRef.current += 1;
    activeRef.current = false;
    setCamActive(false);
    setStarting(false);

    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Abaikan error stop track
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {
        // Abaikan error detach
      }
    }
  }, []);

  const scheduleScanLoop = React.useCallback(() => {
    const tick = async () => {
      if (!activeRef.current) return;
      const video = videoRef.current;

      if (
        video &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        !busyRef.current
      ) {
        try {
          let raw = "";
          if (detectorRef.current) {
            const found = await detectorRef.current.detect(video);
            if (found && found.length > 0 && found[0].rawValue) {
              raw = String(found[0].rawValue).trim();
            }
          } else {
            if (!canvasRef.current) {
              canvasRef.current = document.createElement("canvas");
              ctxRef.current = canvasRef.current.getContext("2d", {
                willReadFrequently: true,
              });
            }
            const canvas = canvasRef.current;
            const ctx = ctxRef.current;
            if (canvas && ctx) {
              const maxW = 540;
              const scale = Math.min(1, maxW / video.videoWidth);
              const w = Math.max(1, Math.round(video.videoWidth * scale));
              const h = Math.max(1, Math.round(video.videoHeight * scale));
              canvas.width = w;
              canvas.height = h;
              ctx.drawImage(video, 0, 0, w, h);
              const img = ctx.getImageData(0, 0, w, h);
              const jsQrMod = await loadJsQr();
              const decoded = jsQrMod.default(img.data, w, h, {
                inversionAttempts: "attemptBoth",
              });
              if (decoded?.data) raw = String(decoded.data).trim();
            }
          }

          if (raw) {
            const now = Date.now();
            const isDuplicate =
              raw === lastCodeRef.current && now - lastCodeAtRef.current < 3000;
            if (
              !busyRef.current &&
              now >= cooldownUntilRef.current &&
              !isDuplicate
            ) {
              lastCodeRef.current = raw;
              lastCodeAtRef.current = now;
              cooldownUntilRef.current = now + 1800;
              busyRef.current = true;
              try {
                const shouldStop = await onCodeRef.current(raw);
                if (shouldStop === true) {
                  stopCamera();
                  return;
                }
              } finally {
                busyRef.current = false;
                cooldownUntilRef.current = Date.now() + 1400;
              }
            }
          }
        } catch {
          // Abaikan error per frame
        }
      }

      if (activeRef.current) {
        timerRef.current = window.setTimeout(() => {
          void tick();
        }, 120);
      }
    };

    timerRef.current = window.setTimeout(() => {
      void tick();
    }, 120);
  }, [stopCamera]);

  const startCamera = React.useCallback(
    async (facingMode: "environment" | "user") => {
      stopCamera();

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        toast.error(
          "Browser tidak mendukung akses kamera. Pastikan pakai HTTPS.",
        );
        return;
      }

      const myReqId = ++reqIdRef.current;
      setStarting(true);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        // Cegah leak jika komponen unmount / stopCamera dipanggil saat menunggu izin
        if (myReqId !== reqIdRef.current) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // ignore
            }
          });
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }

        const win = window as WindowWithBarcodeDetector;
        detectorRef.current = null;
        if (win.BarcodeDetector) {
          try {
            detectorRef.current = new win.BarcodeDetector({
              formats: ["qr_code"],
            });
          } catch {
            detectorRef.current = null;
          }
        }

        activeRef.current = true;
        busyRef.current = false;
        cooldownUntilRef.current = 0;
        setCamActive(true);
        setStarting(false);
        scheduleScanLoop();
      } catch (err) {
        setStarting(false);
        toast.error(
          "Kamera gagal dinyalakan: " +
            (err instanceof Error ? err.message : "izin kamera ditolak"),
        );
      }
    },
    [stopCamera, scheduleScanLoop],
  );

  const flipCamera = React.useCallback(() => {
    const next = facing === "environment" ? "user" : "environment";
    setFacing(next);
    void startCamera(next);
  }, [facing, startCamera]);

  React.useEffect(() => {
    const onVis = () => {
      if (document.hidden && activeRef.current) stopCamera();
    };
    const onHide = () => {
      if (activeRef.current) stopCamera();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden rounded-[18px] border-[3px] border-[var(--bd)] bg-[#141013] shadow-[3px_3px_0_var(--sh)]">
        <video
          ref={videoRef}
          playsInline
          muted
          className={cn(
            "h-full w-full object-cover",
            !camActive && "opacity-0",
          )}
        />
        {camActive && (
          <>
            <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[#141013]/85 px-2.5 py-1 text-[10.5px] font-black uppercase tracking-wider text-white backdrop-blur-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#38d97c]" />
              <span>
                {facing === "environment" ? "Kamera Belakang" : "Kamera Depan"}
              </span>
            </div>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-48 w-48 sm:h-52 sm:w-52 rounded-[20px] shadow-[0_0_0_9999px_rgba(12,9,10,0.42)]">
                <span className="absolute -top-0.5 -left-0.5 h-8 w-8 rounded-tl-[16px] border-t-[4px] border-l-[4px] border-[var(--yellow)]" />
                <span className="absolute -top-0.5 -right-0.5 h-8 w-8 rounded-tr-[16px] border-t-[4px] border-r-[4px] border-[var(--yellow)]" />
                <span className="absolute -bottom-0.5 -left-0.5 h-8 w-8 rounded-bl-[16px] border-b-[4px] border-l-[4px] border-[var(--yellow)]" />
                <span className="absolute -bottom-0.5 -right-0.5 h-8 w-8 rounded-br-[16px] border-b-[4px] border-r-[4px] border-[var(--yellow)]" />
                <span className="absolute inset-x-4 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[var(--yellow)]/80 shadow-[0_0_12px_var(--yellow)] animate-pulse" />
              </div>
            </div>
          </>
        )}
        {!camActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/90">
            <div className="flex h-14 w-14 items-center justify-center rounded-[16px] border-2 border-[var(--yellow)]/60 bg-[var(--yellow)]/15 text-[var(--yellow)]">
              {starting ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <Camera className="h-7 w-7" />
              )}
            </div>
            <p className="max-w-sm text-xs sm:text-[13px] font-semibold leading-relaxed text-white/80">
              {starting ? "Menyalakan kamera..." : idleHint}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {!camActive ? (
          <Button
            type="button"
            size="sm"
            disabled={starting}
            onClick={() => void startCamera(facing)}
          >
            {starting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            <span>Nyalakan Kamera</span>
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={flipCamera}
            >
              <SwitchCamera className="h-4 w-4" />
              <span>Balik Kamera</span>
            </Button>
            <Button
              type="button"
              variant="dark"
              size="sm"
              onClick={stopCamera}
            >
              <Square className="h-3.5 w-3.5" />
              <span>Stop Kamera</span>
            </Button>
          </>
        )}
      </div>

      <FeedbackBox feedback={feedback} />
    </div>
  );
}
