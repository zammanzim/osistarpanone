import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import jsQR from "jsqr";
import QRCode from "qrcode";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Expand,
  History,
  Info,
  Layers,
  Loader2,
  Minimize2,
  Monitor,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Repeat,
  Send,
  SlidersHorizontal,
  Square,
  SwitchCamera,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  cocokQuery,
  fmtJam,
  fmtTanggalPendek,
  hariIniIso,
  labelAbsensiStatus,
  normText,
  pesanQr,
  qrAbsenDraftHapus,
  qrAbsenDraftSet,
  qrAbsenKartuToken,
  qrAbsenScanKartu,
  qrAbsenScanSesi,
  qrAbsenSesiBatal,
  qrAbsenSesiBuat,
  qrAbsenSesiList,
  qrAbsenSesiPublish,
  qrAbsenSesiToken,
  qrAbsenSesiUbah,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
  type QrTarget,
} from "@/api/absensi";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn, initialsName } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export type QrTabId = "kelola" | "scan" | "kartu";

export interface QrRosterCandidate {
  nama: string;
  tahun: number | null;
  panitiaId: number | null;
  info: string;
}

export interface QrAcaraInfo {
  id: number;
  nama_acara: string;
  tanggal: string;
}

interface ScanFeedback {
  kind: "ok" | "info" | "err";
  title: string;
  desc: string;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

interface WindowWithBarcodeDetector extends Window {
  BarcodeDetector?: new (options?: {
    formats?: string[];
  }) => BarcodeDetectorLike;
  webkitAudioContext?: typeof AudioContext;
}

function toLocalDateTimeVal(dateObj: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
}

function fmtCountdown(targetIso: string | null | undefined, nowMs: number): string {
  if (!targetIso) return "-";
  const target = new Date(targetIso).getTime();
  if (!Number.isFinite(target)) return "-";
  const diff = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diff <= 0) return "00:00";
  const j = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const d = diff % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return j > 0 ? `${j}:${pad(m)}:${pad(d)}` : `${pad(m)}:${pad(d)}`;
}

function playBeep(ok: boolean): void {
  try {
    const win = window as WindowWithBarcodeDetector;
    const Ctx = window.AudioContext || win.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? "sine" : "sawtooth";
    osc.frequency.setValueAtTime(ok ? 880 : 240, ctx.currentTime);
    if (ok) {
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.09);
    }
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 260);
  } catch {
    // Abaikan jika WebAudio diblokir
  }
}

function sesiTitle(s: QrSesiItem): string {
  return (
    s.kegiatan ||
    s.nama_acara ||
    (s.target === "panitia"
      ? "Absen Panitia"
      : s.target === "kegiatan"
        ? "Absensi Kegiatan"
        : "Absensi Rutin")
  );
}

function metodeLabel(m: QrDraftItem["metode"]): string {
  if (m === "scan_sesi") return "Scan QR";
  if (m === "scan_kartu") return "Scan Kartu";
  return "Manual";
}

function statusBadgeVariant(
  status: AbsensiStatus,
): "green" | "yellow" | "secondary" | "default" {
  if (status === "hadir") return "green";
  if (status === "izin") return "yellow";
  if (status === "sakit") return "secondary";
  return "default";
}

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

// ================= SUB-KOMPONEN KAMERA SCANNER =================

interface QrCameraScannerProps {
  idleHint: string;
  onCodeDetected: (raw: string) => Promise<boolean | void>;
  feedback: ScanFeedback | null;
}

function QrCameraScanner({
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
              const decoded = jsQR(img.data, w, h, {
                inversionAttempts: "attemptBoth",
              });
              if (decoded?.data) raw = String(decoded.data).trim();
            }
          }

          if (raw) {
            const now = Date.now();
            const isDuplicate =
              raw === lastCodeRef.current && now - lastCodeAtRef.current < 3000;
            if (!busyRef.current && now >= cooldownUntilRef.current && !isDuplicate) {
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
    <div>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[#141013]">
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
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-44 w-44 rounded-[20px] border-[3px] border-[var(--yellow)] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        {!camActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white/85">
            {starting ? (
              <Loader2 className="h-8 w-8 animate-spin text-[var(--yellow)]" />
            ) : (
              <Camera className="h-9 w-9 text-[var(--yellow)]" />
            )}
            <p className="max-w-xs text-xs font-semibold leading-relaxed">
              {starting ? "Menyalakan kamera..." : idleHint}
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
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

// ================= BANNER LIVE DRAFT QR INLINE =================

export interface AbsensiQrBannerProps {
  target: QrTarget;
  angkatanId: number | null;
  acaraId?: number | null;
  onOpenQr: (tab: QrTabId, sesiId?: number | null) => void;
  onPublished: () => void;
}

export function AbsensiQrBanner({
  target,
  angkatanId,
  acaraId = null,
  onOpenQr,
  onPublished,
}: AbsensiQrBannerProps) {
  const { user, bisa } = useAuth();
  const queryClient = useQueryClient();
  const canManage = bisa("absensi");

  const [nowTick, setNowTick] = React.useState(() => Date.now());
  const clockOffsetRef = React.useRef(0);
  const autoPubLockRef = React.useRef(false);
  const [publishConfirm, setPublishConfirm] = React.useState<QrSesiItem | null>(
    null,
  );
  const [publishing, setPublishing] = React.useState(false);

  const queryKey = React.useMemo(
    () => ["qr-sesi-list", target, angkatanId ?? 0, acaraId ?? 0],
    [target, angkatanId, acaraId],
  );

  const { data, refetch } = useQuery({
    queryKey,
    enabled: Boolean(user?.id && (target !== "panitia" || acaraId)),
    queryFn: async () => {
      if (!user) return { status: "ERR_NO_AUTH", sesi: [] };
      return qrAbsenSesiList({
        userId: user.id,
        target,
        angkatanId,
        acaraId: target === "panitia" ? acaraId : null,
      });
    },
    refetchInterval: 15_000,
  });

  React.useEffect(() => {
    if (data?.server_now) {
      const ms = new Date(data.server_now).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
    if (data && Number(data.auto_published || 0) > 0) {
      toast.success("Waktu sesi tiba! Draft QR otomatis masuk ke list absen.");
      onPublished();
    }
  }, [data, onPublished]);

  const drafts = React.useMemo(
    () => (data?.sesi || []).filter((s) => s.status === "draft"),
    [data?.sesi],
  );

  React.useEffect(() => {
    if (drafts.length === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now() + clockOffsetRef.current;
      setNowTick(now);
      const due = drafts.some(
        (s) => new Date(s.publish_at).getTime() <= now,
      );
      if (due && !autoPubLockRef.current) {
        autoPubLockRef.current = true;
        void refetch().finally(() => {
          window.setTimeout(() => {
            autoPubLockRef.current = false;
          }, 4000);
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [drafts, refetch]);

  async function handlePublishNow() {
    if (!user || !publishConfirm) return;
    setPublishing(true);
    try {
      const r = await qrAbsenSesiPublish({
        userId: user.id,
        sesiId: publishConfirm.id,
      });
      if (r.status !== "OK" && r.status !== "OK_SUDAH") {
        toast.error(pesanQr(r.status));
        return;
      }
      const rk = r.ringkasan || {};
      toast.success(
        `Berhasil dipublish! ${rk.hadir || 0} hadir` +
          (rk.alpha ? `, ${rk.alpha} alpha` : "") +
          (rk.izin ? `, ${rk.izin} izin` : "") +
          (rk.sakit ? `, ${rk.sakit} sakit` : "") +
          ".",
      );
      void aktivitasCatat(
        "publish_sesi_qr",
        "Absensi QR",
        sesiTitle(publishConfirm),
        user,
      );
      setPublishConfirm(null);
      onPublished();
      void queryClient.invalidateQueries({ queryKey: ["qr-sesi-list"] });
    } catch (err) {
      toast.error(
        "Gagal publish draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setPublishing(false);
    }
  }

  if (drafts.length === 0) return null;

  const syncedNow = nowTick || Date.now() + clockOffsetRef.current;

  return (
    <div className="space-y-2.5">
      {drafts.map((s) => {
        const sudahSaya = Boolean(s.saya_status);
        const progressTxt =
          s.target === "panitia" && s.panitia_total
            ? `${s.jumlah} / ${s.panitia_total} panitia di draft`
            : `${s.jumlah} masuk draft`;

        return (
          <div
            key={s.id}
            className={cn(
              "rounded-[18px] border-[2.5px] border-[var(--bd)] p-3.5 shadow-[4px_4px_0_var(--sh)]",
              sudahSaya
                ? "bg-[var(--green-bg)]"
                : "bg-[var(--yellow)]/20",
            )}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]">
                  <QrCode className="h-5 w-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="default" className="gap-1.5">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      Draft QR Aktif
                    </Badge>
                    {s.tahun_roster && (
                      <Badge variant="outline">Periode {s.tahun_roster}</Badge>
                    )}
                    <Badge variant={s.auto_alpha ? "default" : "secondary"}>
                      {s.auto_alpha ? "Auto-Alpha ON" : "Hadir saja"}
                    </Badge>
                    {sudahSaya ? (
                      <Badge variant="green">
                        <Check className="h-3 w-3" /> Kamu di draft (
                        {s.saya_status})
                      </Badge>
                    ) : (
                      <Badge variant="yellow">Kamu belum absen</Badge>
                    )}
                  </div>
                  <div className="truncate text-sm font-black">
                    {sesiTitle(s)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-semibold text-[var(--gray)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      <b className="text-[var(--ink)]">{progressTxt}</b>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Masuk list jam{" "}
                      <b className="text-[var(--ink)]">{fmtJam(s.publish_at)}</b>{" "}
                      (sisa{" "}
                      <b className="font-mono text-[var(--red)]">
                        {fmtCountdown(s.publish_at, syncedNow)}
                      </b>
                      )
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!sudahSaya && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onOpenQr("scan")}
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Scan QR</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenQr("kartu")}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Kartu Saya</span>
                    </Button>
                  </>
                )}
                {canManage && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenQr("kelola", s.id)}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Kelola Draft</span>
                    </Button>
                    <Button
                      type="button"
                      variant="yellow"
                      size="sm"
                      onClick={() => setPublishConfirm(s)}
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <ConfirmDialog
        open={Boolean(publishConfirm)}
        onOpenChange={(open) => {
          if (!open) setPublishConfirm(null);
        }}
        title="Publish Draft QR Sekarang?"
        description={
          publishConfirm
            ? `Publish draft "${sesiTitle(publishConfirm)}" sekarang (${publishConfirm.jumlah} orang di draft)?\n\n${
                publishConfirm.auto_alpha
                  ? "Auto-Alpha AKTIF: yang belum ada di draft akan langsung dicatat Alpha."
                  : "Hanya daftar di draft yang akan dimasukkan ke list absen."
              }`
            : ""
        }
        confirmLabel="Publish Sekarang"
        variant="default"
        loading={publishing}
        onConfirm={handlePublishNow}
      />
    </div>
  );
}

// ================= MODAL ABSEN QR UTAMA =================

export interface AbsensiQrPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: QrTabId;
  initialSesiId?: number | null;
  target: QrTarget;
  contextLabel: string;
  angkatanId: number | null;
  tahunRoster?: number | null;
  tahunOptions?: number[];
  tanggalDefault: string;
  kegiatanDefault?: string;
  acara?: QrAcaraInfo | null;
  roster: QrRosterCandidate[];
  onPublished: () => void;
}

export function AbsensiQrPanel({
  open,
  onOpenChange,
  initialTab,
  initialSesiId = null,
  target,
  contextLabel,
  angkatanId,
  tahunRoster = null,
  tahunOptions = [],
  tanggalDefault,
  kegiatanDefault = "",
  acara = null,
  roster,
  onPublished,
}: AbsensiQrPanelProps) {
  const { user, bisa, butuh } = useAuth();
  const queryClient = useQueryClient();
  const canManage = bisa("absensi");

  const [tab, setTab] = React.useState<QrTabId>(canManage ? "kelola" : "scan");
  const [sesiAktifId, setSesiAktifId] = React.useState<number | null>(null);
  const [opMode, setOpMode] = React.useState<"tampil" | "scan">("tampil");
  const [bigQr, setBigQr] = React.useState(false);

  // Sync clock & 1s ticker
  const clockOffsetRef = React.useRef(0);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  // Form buat sesi
  const [formTanggal, setFormTanggal] = React.useState(tanggalDefault);
  const [formKegiatan, setFormKegiatan] = React.useState(kegiatanDefault);
  const [formTahun, setFormTahun] = React.useState<string>(
    tahunRoster != null ? String(tahunRoster) : "__all__",
  );
  const [formPublish, setFormPublish] = React.useState(() =>
    toLocalDateTimeVal(new Date(Date.now() + 30 * 60_000)),
  );
  const [formPreset, setFormPreset] = React.useState<number | null>(30);
  const [formAutoAlpha, setFormAutoAlpha] = React.useState(false);
  const [creatingSesi, setCreatingSesi] = React.useState(false);

  // Manual draft picker
  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualStatus, setManualStatus] =
    React.useState<AbsensiStatus>("hadir");
  const [manualAlasan, setManualAlasan] = React.useState("");
  const [manualQ, setManualQ] = React.useState("");
  const [manualBusy, setManualBusy] = React.useState(false);

  // Edit jadwal
  const [editJadwalOpen, setEditJadwalOpen] = React.useState(false);
  const [editPublish, setEditPublish] = React.useState("");
  const [editAutoAlpha, setEditAutoAlpha] = React.useState(false);
  const [savingJadwal, setSavingJadwal] = React.useState(false);

  // Confirm dialogs
  const [confirmPublish, setConfirmPublish] = React.useState(false);
  const [confirmBatal, setConfirmBatal] = React.useState(false);
  const [actionBusy, setActionBusy] = React.useState(false);

  // Token & QR DataURLs
  const [sesiQrState, setSesiQrState] = React.useState<{
    sesiId: number;
    slot: number;
    dataUrl: string;
    error: string;
  } | null>(null);
  const [kartuQrState, setKartuQrState] = React.useState<{
    slot: number;
    dataUrl: string;
    nama: string;
    kelas: string;
    tahun: number | null;
    error: string;
  } | null>(null);
  const sesiTokenFetchRef = React.useRef<string>("");
  const kartuTokenFetchRef = React.useRef<number>(-1);

  // Scan feedback
  const [userFeedback, setUserFeedback] = React.useState<ScanFeedback | null>(
    null,
  );
  const [opFeedback, setOpFeedback] = React.useState<ScanFeedback | null>(null);

  const qrQueryKey = React.useMemo(
    () => ["qr-sesi-list", target, angkatanId ?? 0, acara?.id ?? 0],
    [target, angkatanId, acara?.id],
  );

  const {
    data: sesiData,
    isLoading: loadingSesi,
    refetch: refetchSesi,
  } = useQuery({
    queryKey: qrQueryKey,
    enabled: open && Boolean(user?.id),
    queryFn: async () => {
      if (!user) return { status: "ERR_NO_AUTH", sesi: [] };
      return qrAbsenSesiList({
        userId: user.id,
        target,
        angkatanId,
        acaraId: target === "panitia" ? (acara?.id ?? null) : null,
      });
    },
    refetchInterval:
      open && (tab === "kelola" || tab === "kartu") ? 5000 : false,
  });

  const belumMigrasi = sesiData?.status === "ERR_BELUM_MIGRASI";
  const sesiList = React.useMemo(
    () => (Array.isArray(sesiData?.sesi) ? sesiData.sesi : []),
    [sesiData?.sesi],
  );
  const draftList = React.useMemo(
    () => sesiList.filter((s) => s.status === "draft"),
    [sesiList],
  );
  const publishedList = React.useMemo(
    () => sesiList.filter((s) => s.status === "published").slice(0, 4),
    [sesiList],
  );

  const sesiAktif = React.useMemo(
    () =>
      sesiAktifId != null
        ? draftList.find((s) => Number(s.id) === Number(sesiAktifId)) || null
        : null,
    [draftList, sesiAktifId],
  );

  const draftListRef = React.useRef<QrSesiItem[]>([]);
  draftListRef.current = draftList;

  // Reset modal state saat dibuka
  React.useEffect(() => {
    if (!open) {
      setBigQr(false);
      setManualOpen(false);
      setEditJadwalOpen(false);
      setUserFeedback(null);
      setOpFeedback(null);
      return;
    }
    const desiredTab = initialTab || (canManage ? "kelola" : "scan");
    setTab(desiredTab === "kelola" && !canManage ? "scan" : desiredTab);
    setOpMode("tampil");
    setBigQr(false);
    setManualOpen(false);
    setEditJadwalOpen(false);
    setUserFeedback(null);
    setOpFeedback(null);
    setFormTanggal(tanggalDefault || hariIniIso());
    setFormKegiatan(kegiatanDefault || "");
    setFormTahun(tahunRoster != null ? String(tahunRoster) : "__all__");
    setFormPublish(
      toLocalDateTimeVal(
        new Date(Date.now() + clockOffsetRef.current + 30 * 60_000),
      ),
    );
    setFormPreset(30);
    setFormAutoAlpha(false);
    const currentDrafts = draftListRef.current;
    if (initialSesiId) {
      setSesiAktifId(initialSesiId);
    } else if (currentDrafts.length === 1) {
      setSesiAktifId(currentDrafts[0].id);
    } else {
      setSesiAktifId(null);
    }
  }, [
    open,
    initialTab,
    initialSesiId,
    canManage,
    tanggalDefault,
    kegiatanDefault,
    tahunRoster,
  ]);

  // Sync clock & handle auto-published notification
  React.useEffect(() => {
    if (!sesiData) return;
    if (sesiData.server_now) {
      const ms = new Date(sesiData.server_now).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
    if (Number(sesiData.auto_published || 0) > 0) {
      toast.success("Waktu sesi tiba! Draft QR otomatis masuk ke list absen.");
      onPublished();
    }
  }, [sesiData, onPublished]);

  // Clear sesiAktifId if it just got published or cancelled
  React.useEffect(() => {
    if (sesiAktifId != null && sesiData && !sesiAktif) {
      setSesiAktifId(null);
    }
  }, [sesiAktifId, sesiData, sesiAktif]);

  // 1-second timer for countdown + 20s QR rotation
  React.useEffect(() => {
    if (!open) return;
    const tick = () => setNowMs(Date.now() + clockOffsetRef.current);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const currentSlot = Math.floor(nowMs / 20_000);
  const sisaDetik = Math.max(1, 20 - (Math.floor(nowMs / 1000) % 20));
  const rotPct = Math.round((sisaDetik / 20) * 100);

  // Fetch QR Sesi token setiap 20s slot saat operator di Mode 1 (Tampilkan QR)
  React.useEffect(() => {
    if (
      !open ||
      tab !== "kelola" ||
      opMode !== "tampil" ||
      !sesiAktif ||
      !user
    ) {
      return;
    }
    const fetchKey = `${sesiAktif.id}:${currentSlot}:${bigQr ? "big" : "sm"}`;
    if (sesiTokenFetchRef.current === fetchKey) return;
    sesiTokenFetchRef.current = fetchKey;

    let cancelled = false;
    (async () => {
      try {
        const r = await qrAbsenSesiToken({
          userId: user.id,
          sesiId: sesiAktif.id,
        });
        if (cancelled) return;
        if (r.server_now) {
          const ms = new Date(r.server_now).getTime();
          if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
        }
        if (r.status === "ERR_SESI_PUBLISHED") {
          toast.success("Sesi QR sudah masuk ke list absen.");
          onPublished();
          void refetchSesi();
          return;
        }
        if (r.status !== "OK" || !r.token) {
          setSesiQrState({
            sesiId: sesiAktif.id,
            slot: currentSlot,
            dataUrl: "",
            error: pesanQr(r.status),
          });
          return;
        }
        const url = await QRCode.toDataURL(r.token, {
          width: bigQr ? 320 : 240,
          margin: 2,
          color: { dark: "#141013", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        if (!cancelled) {
          setSesiQrState({
            sesiId: sesiAktif.id,
            slot: Number(r.slot ?? currentSlot),
            dataUrl: url,
            error: "",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setSesiQrState({
            sesiId: sesiAktif.id,
            slot: currentSlot,
            dataUrl: "",
            error:
              err instanceof Error ? err.message : "Gagal memuat token QR.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, tab, opMode, sesiAktif, user, currentSlot, bigQr, onPublished, refetchSesi]);

  // Fetch Kartu QR token setiap 20s slot saat user di Tab 3 (Kartu Saya)
  React.useEffect(() => {
    if (!open || tab !== "kartu" || belumMigrasi) return;
    if (kartuTokenFetchRef.current === currentSlot && kartuQrState?.dataUrl) {
      return;
    }
    kartuTokenFetchRef.current = currentSlot;

    let cancelled = false;
    (async () => {
      try {
        const r = await qrAbsenKartuToken();
        if (cancelled) return;
        if (r.server_now) {
          const ms = new Date(r.server_now).getTime();
          if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
        }
        if (r.status !== "OK" || !r.token) {
          setKartuQrState({
            slot: currentSlot,
            dataUrl: "",
            nama: user?.nama || user?.username || "Pengurus",
            kelas: "",
            tahun: null,
            error: pesanQr(r.status),
          });
          return;
        }
        const url = await QRCode.toDataURL(r.token, {
          width: 240,
          margin: 2,
          color: { dark: "#141013", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        if (!cancelled) {
          setKartuQrState({
            slot: currentSlot,
            dataUrl: url,
            nama: r.nama || user?.nama || "Pengurus",
            kelas: r.kelas || "",
            tahun: r.tahun ?? null,
            error: "",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setKartuQrState({
            slot: currentSlot,
            dataUrl: "",
            nama: user?.nama || "Pengurus",
            kelas: "",
            tahun: null,
            error:
              err instanceof Error ? err.message : "Gagal memuat Kartu QR.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, tab, belumMigrasi, currentSlot, user, kartuQrState?.dataUrl]);

  // ============ HANDLERS ============

  function applyPreset(minutes: number, isEdit: boolean) {
    const val = toLocalDateTimeVal(
      new Date(Date.now() + clockOffsetRef.current + minutes * 60_000),
    );
    if (isEdit) {
      setEditPublish(val);
    } else {
      setFormPublish(val);
      setFormPreset(minutes);
    }
  }

  async function handleBuatSesi(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !butuh("absensi") || creatingSesi) return;

    const isRosterTarget = target === "rutin" || target === "kegiatan";
    if (isRosterTarget && !formTanggal) {
      toast.error("Tanggal absen wajib diisi.");
      return;
    }
    if (target === "panitia" && !acara?.id) {
      toast.error("Pilih acara panitia dulu.");
      return;
    }
    const pubDate = formPublish ? new Date(formPublish) : null;
    if (!pubDate || Number.isNaN(pubDate.getTime())) {
      toast.error("Waktu publish wajib diisi dengan benar.");
      return;
    }

    setCreatingSesi(true);
    try {
      const parsedTahun =
        isRosterTarget && formTahun !== "__all__"
          ? parseInt(formTahun, 10)
          : null;
      const r = await qrAbsenSesiBuat({
        userId: user.id,
        target,
        tanggal: isRosterTarget ? formTanggal : acara?.tanggal || tanggalDefault,
        kegiatan: isRosterTarget
          ? formKegiatan.slice(0, 120)
          : acara?.nama_acara || "",
        publishAt: pubDate.toISOString(),
        autoAlpha: formAutoAlpha,
        tahunRoster: Number.isFinite(parsedTahun) ? parsedTahun : null,
        acaraId: target === "panitia" ? (acara?.id ?? null) : null,
        angkatanId,
      });

      if (r.status !== "OK" || !r.sesi_id) {
        toast.error(pesanQr(r.status));
        return;
      }
      if (r.server_now) {
        const ms = new Date(r.server_now).getTime();
        if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
      }
      toast.success("Sesi Draft QR dimulai!");
      void aktivitasCatat(
        "mulai_sesi_qr",
        "Absensi QR",
        `${target}: ${formKegiatan || acara?.nama_acara || formTanggal}`,
        user,
      );
      sesiTokenFetchRef.current = "";
      setSesiQrState(null);
      setSesiAktifId(Number(r.sesi_id));
      setOpMode("tampil");
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal membuat sesi QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setCreatingSesi(false);
    }
  }

  async function handleSimpanJadwal() {
    if (!user || !sesiAktif || !butuh("absensi") || savingJadwal) return;
    const pubDate = editPublish ? new Date(editPublish) : null;
    if (!pubDate || Number.isNaN(pubDate.getTime())) {
      toast.error("Format waktu publish tidak valid.");
      return;
    }

    setSavingJadwal(true);
    try {
      const r = await qrAbsenSesiUbah({
        userId: user.id,
        sesiId: sesiAktif.id,
        publishAt: pubDate.toISOString(),
        autoAlpha: editAutoAlpha,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Jadwal publish diperbarui.");
      setEditJadwalOpen(false);
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal ubah jadwal: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setSavingJadwal(false);
    }
  }

  async function handleTambahManual(item: QrRosterCandidate) {
    if (!user || !sesiAktif || !butuh("absensi") || manualBusy) return;
    setManualBusy(true);
    try {
      const r = await qrAbsenDraftSet({
        userId: user.id,
        sesiId: sesiAktif.id,
        nama: item.nama,
        status: manualStatus,
        alasan: manualAlasan.slice(0, 200),
        panitiaId: item.panitiaId,
        tahun: item.tahun,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success(`${item.nama} masuk draft (${manualStatus}).`);
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal tambah ke draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setManualBusy(false);
    }
  }

  async function handleCycleDraftStatus(row: QrDraftItem) {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    const order: AbsensiStatus[] = ["hadir", "izin", "sakit", "alpha"];
    const next = order[(order.indexOf(row.status) + 1) % order.length];
    try {
      const r = await qrAbsenDraftSet({
        userId: user.id,
        sesiId: sesiAktif.id,
        nama: row.nama,
        status: next,
        alasan: next === "hadir" ? "" : row.alasan || "",
        panitiaId: row.panitia_id,
        tahun: row.tahun,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.info(`${row.nama} diubah ke ${labelAbsensiStatus(next)}.`);
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal ubah status: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    }
  }

  async function handleHapusDraft(draftId: number) {
    if (!user || !butuh("absensi")) return;
    try {
      const r = await qrAbsenDraftHapus({ userId: user.id, draftId });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Dihapus dari draft.");
      await refetchSesi();
    } catch (err) {
      toast.error(
        "Gagal hapus draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    }
  }

  async function handlePublishSekarang() {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    setActionBusy(true);
    try {
      const r = await qrAbsenSesiPublish({
        userId: user.id,
        sesiId: sesiAktif.id,
      });
      if (r.status !== "OK" && r.status !== "OK_SUDAH") {
        toast.error(pesanQr(r.status));
        return;
      }
      const rk = r.ringkasan || {};
      toast.success(
        `Berhasil dipublish! ${rk.hadir || 0} hadir` +
          (rk.alpha ? `, ${rk.alpha} alpha` : "") +
          (rk.izin ? `, ${rk.izin} izin` : "") +
          (rk.sakit ? `, ${rk.sakit} sakit` : "") +
          ".",
      );
      void aktivitasCatat(
        "publish_sesi_qr",
        "Absensi QR",
        sesiTitle(sesiAktif),
        user,
      );
      setConfirmPublish(false);
      setSesiAktifId(null);
      onPublished();
      void queryClient.invalidateQueries({ queryKey: ["qr-sesi-list"] });
    } catch (err) {
      toast.error(
        "Gagal publish draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleBatalkanDraft() {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    setActionBusy(true);
    try {
      const r = await qrAbsenSesiBatal({
        userId: user.id,
        sesiId: sesiAktif.id,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Draft QR dibatalkan.");
      setConfirmBatal(false);
      setSesiAktifId(null);
      void queryClient.invalidateQueries({ queryKey: ["qr-sesi-list"] });
    } catch (err) {
      toast.error(
        "Gagal batalkan draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setActionBusy(false);
    }
  }

  // Mode 1 (User scan QR Sesi operator)
  async function handleScanSesiUser(raw: string): Promise<boolean> {
    if (!raw.startsWith("QR1|S|")) {
      const msg = raw.startsWith("QR1|U|")
        ? pesanQr("ERR_BUKAN_QR_SESI")
        : pesanQr("ERR_TOKEN");
      playBeep(false);
      setUserFeedback({ kind: "err", title: "QR tidak sesuai", desc: msg });
      return false;
    }

    try {
      const r = await qrAbsenScanSesi(raw);
      if (r.status === "OK" || r.status === "OK_SUDAH") {
        playBeep(true);
        try {
          navigator.vibrate?.(70);
        } catch {
          // ignore
        }
        const keg = r.kegiatan || "Sesi Absen";
        const pubJam = fmtJam(r.publish_at);
        const title =
          r.status === "OK"
            ? `Masuk draft! (${r.nama || "-"})`
            : `Kamu sudah di draft (${r.nama || "-"})`;
        setUserFeedback({
          kind: r.status === "OK" ? "ok" : "info",
          title,
          desc: `${keg} · Masuk ke list absen otomatis jam ${pubJam}.`,
        });
        if (r.status === "OK") toast.success(title);
        else toast.info(title);
        void aktivitasCatat(
          "absen_qr_scan_sesi",
          "Absensi QR",
          String(r.nama || ""),
          user,
        );
        void refetchSesi();
        return true; // matikan kamera setelah user sendiri berhasil absen
      }

      playBeep(false);
      const msg = pesanQr(r.status, r);
      setUserFeedback({ kind: "err", title: "Gagal absen", desc: msg });
      toast.error(msg);
      return false;
    } catch (err) {
      toast.error(
        "Gagal memproses QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
      return false;
    }
  }

  // Mode 2 (Operator scan Kartu QR user)
  async function handleScanKartuOp(raw: string): Promise<boolean> {
    if (!user || !sesiAktif) return false;
    if (!raw.startsWith("QR1|U|")) {
      const msg = raw.startsWith("QR1|S|")
        ? pesanQr("ERR_BUKAN_KARTU")
        : pesanQr("ERR_TOKEN");
      playBeep(false);
      setOpFeedback({ kind: "err", title: "QR tidak sesuai", desc: msg });
      return false;
    }

    try {
      const r = await qrAbsenScanKartu({
        userId: user.id,
        sesiId: sesiAktif.id,
        token: raw,
      });
      if (r.status === "OK" || r.status === "OK_SUDAH") {
        playBeep(true);
        try {
          navigator.vibrate?.(60);
        } catch {
          // ignore
        }
        const title =
          (r.status === "OK" ? "Masuk draft: " : "Sudah di draft: ") +
          (r.nama || "-");
        setOpFeedback({
          kind: r.status === "OK" ? "ok" : "info",
          title,
          desc: r.kelas ? `Kelas ${r.kelas}` : "Tersimpan di draft sesi ini.",
        });
        if (r.status === "OK") toast.success(title);
        else toast.info(title);
        void aktivitasCatat(
          "absen_qr_scan_kartu",
          "Absensi QR",
          String(r.nama || ""),
          user,
        );
        void refetchSesi();
        return false; // tetap nyala untuk scan pengurus berikutnya
      }

      playBeep(false);
      const msg = pesanQr(r.status, r);
      setOpFeedback({
        kind: "err",
        title: r.nama || "Gagal scan kartu",
        desc: msg,
      });
      toast.error(msg);
      return false;
    } catch (err) {
      toast.error(
        "Gagal memproses QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
      return false;
    }
  }

  // Manual picker candidates
  const manualCandidates = React.useMemo(() => {
    if (!sesiAktif || !manualOpen) return [];
    const sudah = new Set((sesiAktif.draft || []).map((d) => normText(d.nama)));
    return roster
      .filter((r) => {
        if (sudah.has(normText(r.nama))) return false;
        return cocokQuery(`${r.nama} ${r.info}`, manualQ);
      })
      .slice(0, 25);
  }, [sesiAktif, manualOpen, roster, manualQ]);

  const sudahDraftSaya = React.useMemo(
    () => draftList.filter((s) => Boolean(s.saya_status)),
    [draftList],
  );

  const isRosterTarget = target === "rutin" || target === "kegiatan";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "max-h-[92vh] overflow-y-auto p-5 sm:p-6",
            bigQr ? "max-w-3xl" : "max-w-2xl",
          )}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]">
                <QrCode className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle>Absen QR Dinamis</DialogTitle>
                <DialogDescription className="truncate">
                  {contextLabel}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Top Navigation Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {canManage && (
              <Button
                type="button"
                variant={tab === "kelola" ? "default" : "outline"}
                size="sm"
                className="flex-1"
                onClick={() => {
                  setTab("kelola");
                  setBigQr(false);
                }}
              >
                <Layers className="h-4 w-4" />
                <span>QR Sesi &amp; Draft</span>
              </Button>
            )}
            <Button
              type="button"
              variant={tab === "scan" ? "default" : "outline"}
              size="sm"
              className="flex-1"
              onClick={() => {
                setTab("scan");
                setBigQr(false);
              }}
            >
              <Camera className="h-4 w-4" />
              <span>Scan QR</span>
            </Button>
            <Button
              type="button"
              variant={tab === "kartu" ? "default" : "outline"}
              size="sm"
              className="col-span-2 sm:col-span-1 flex-1"
              onClick={() => {
                setTab("kartu");
                setBigQr(false);
              }}
            >
              <CreditCard className="h-4 w-4" />
              <span>Kartu QR Saya</span>
            </Button>
          </div>

          {/* Migration Missing Notice */}
          {belumMigrasi ? (
            <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-6 text-center space-y-2">
              <Database className="mx-auto h-9 w-9 text-[var(--red)]" />
              <div className="text-sm font-black">
                Tabel Absen QR v2 belum dipasang di Supabase
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                Jalankan file{" "}
                <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink)]">
                  database/migrations/migrasi-absensi-qr-v2.sql
                </code>{" "}
                di Supabase SQL Editor dulu agar fitur Absen QR aktif.
              </p>
            </div>
          ) : tab === "kelola" && canManage ? (
            /* =================== TAB 1: OPERATOR QR SESI & DRAFT =================== */
            sesiAktif ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSesiAktifId(null);
                      setBigQr(false);
                      setManualOpen(false);
                      setEditJadwalOpen(false);
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Daftar / Buat Sesi</span>
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => void refetchSesi()}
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
                      Masuk list otomatis jam{" "}
                      <b>{fmtJam(sesiAktif.publish_at)}</b>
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
                    onClick={() => {
                      setOpMode("tampil");
                      setOpFeedback(null);
                    }}
                  >
                    <Monitor className="h-4 w-4" />
                    <span>Tampilkan QR (User Scan)</span>
                  </Button>
                  <Button
                    type="button"
                    variant={opMode === "scan" ? "dark" : "outline"}
                    size="sm"
                    onClick={() => {
                      setOpMode("scan");
                      setBigQr(false);
                      setOpFeedback(null);
                    }}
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
                        <b className="text-[var(--ink)]">{sisaDetik} dtk</b> ·
                        Anti screenshot
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBigQr((v) => !v)}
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
                      onCodeDetected={handleScanKartuOp}
                      feedback={opFeedback}
                    />
                  </div>
                )}

                {/* Live Draft Attendees List */}
                <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                      <Users className="h-4 w-4 text-[var(--red)]" />
                      Draft Masuk ({sesiAktif.draft.length})
                    </span>
                    <Button
                      type="button"
                      variant={manualOpen ? "dark" : "outline"}
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => {
                        setManualOpen((v) => !v);
                        setManualQ("");
                      }}
                    >
                      {manualOpen ? (
                        <>
                          <X className="h-3.5 w-3.5" />
                          <span>Tutup</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Tambah Manual</span>
                        </>
                      )}
                    </Button>
                  </div>

                  {manualOpen && (
                    <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Select
                          value={manualStatus}
                          onValueChange={(v) =>
                            setManualStatus(v as AbsensiStatus)
                          }
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="hadir">Hadir</SelectItem>
                            <SelectItem value="izin">Izin</SelectItem>
                            <SelectItem value="sakit">Sakit</SelectItem>
                            <SelectItem value="alpha">Alpha</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          value={manualAlasan}
                          onChange={(e) => setManualAlasan(e.target.value)}
                          placeholder="Alasan (opsional)"
                          maxLength={200}
                          className="h-9"
                        />
                      </div>
                      <Input
                        value={manualQ}
                        onChange={(e) => setManualQ(e.target.value)}
                        placeholder="Cari nama untuk dimasukkan ke draft..."
                        className="h-9"
                      />
                      <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                        {manualCandidates.length === 0 ? (
                          <div className="py-3 text-center text-xs font-semibold text-[var(--gray)]">
                            Tidak ada nama tersedia di roster.
                          </div>
                        ) : (
                          manualCandidates.map((r) => (
                            <button
                              key={`${r.nama}-${r.tahun ?? "x"}`}
                              type="button"
                              disabled={manualBusy}
                              onClick={() => void handleTambahManual(r)}
                              className="flex w-full items-center justify-between rounded-[10px] border-2 border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--paper-2)] cursor-pointer disabled:opacity-50"
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                                <span className="truncate">{r.nama}</span>
                              </span>
                              {r.info && (
                                <span className="ml-2 shrink-0 text-[11px] font-semibold text-[var(--gray)]">
                                  {r.info}
                                </span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {sesiAktif.draft.length === 0 ? (
                    <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] px-4 py-6 text-center text-xs font-semibold text-[var(--gray)]">
                      Belum ada yang masuk draft. Tunjukkan QR sesi atau scan
                      kartu pengurus.
                    </div>
                  ) : (
                    <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                      {sesiAktif.draft.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-extrabold">
                                {d.nama}
                              </span>
                              <Badge
                                variant={statusBadgeVariant(d.status)}
                                className="px-2 py-0 text-[10px]"
                              >
                                {labelAbsensiStatus(d.status)}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {metodeLabel(d.metode)}
                              </Badge>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--gray)]">
                              {fmtJam(d.scanned_at)}
                              {d.kelas ? ` · ${d.kelas}` : ""}
                              {d.alasan ? ` · "${d.alasan}"` : ""}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              onClick={() => void handleCycleDraftStatus(d)}
                              title="Ubah status (Hadir/Izin/Sakit/Alpha)"
                            >
                              <Repeat className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => void handleHapusDraft(d.id)}
                              title="Hapus dari draft"
                              className="text-[var(--red)] hover:text-[var(--red)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Collapsible Edit Jadwal */}
                {editJadwalOpen && (
                  <div className="space-y-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3.5">
                    <div className="text-xs font-black uppercase tracking-wider">
                      Ubah Jadwal &amp; Aturan Publish
                    </div>
                    <div className="space-y-1.5">
                      <Label>Waktu Publish Baru</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {[10, 30, 60].map((m) => (
                          <Button
                            key={m}
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => applyPreset(m, true)}
                          >
                            +{m} mnt
                          </Button>
                        ))}
                      </div>
                      <OsisDatePicker
                        type="datetime-local"
                        value={editPublish}
                        onChange={setEditPublish}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                      <div className="text-xs">
                        <div className="font-extrabold">
                          Otomatis Alpha yang Belum Scan
                        </div>
                        <div className="font-medium text-[var(--gray)]">
                          Berlaku saat sesi dipublish otomatis maupun manual.
                        </div>
                      </div>
                      <Switch
                        checked={editAutoAlpha}
                        onCheckedChange={setEditAutoAlpha}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      disabled={savingJadwal}
                      onClick={() => void handleSimpanJadwal()}
                    >
                      {savingJadwal && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      <span>Simpan Perubahan Jadwal</span>
                    </Button>
                  </div>
                )}

                {/* Control Room Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--line)] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (!editJadwalOpen) {
                          setEditPublish(
                            toLocalDateTimeVal(new Date(sesiAktif.publish_at)),
                          );
                          setEditAutoAlpha(sesiAktif.auto_alpha);
                        }
                        setEditJadwalOpen((v) => !v);
                      }}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Atur Jadwal</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-[var(--red)]"
                      onClick={() => setConfirmBatal(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Batalkan Draft</span>
                    </Button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setConfirmPublish(true)}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Publish Sekarang</span>
                  </Button>
                </div>
              </div>
            ) : (
              /* Session List & Create New Draft Form */
              <div className="space-y-4">
                {loadingSesi && sesiList.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-[var(--gray)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--red)]" />
                    <span>Memuat sesi QR...</span>
                  </div>
                ) : null}

                {/* Active Draft Sessions */}
                {draftList.length > 0 && (
                  <div className="space-y-2 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                      <Zap className="h-3.5 w-3.5 text-[var(--red)]" />
                      Sesi Draft Berjalan ({draftList.length})
                    </div>
                    <div className="space-y-2">
                      {draftList.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            sesiTokenFetchRef.current = "";
                            setSesiQrState(null);
                            setSesiAktifId(s.id);
                            setOpMode("tampil");
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-2.5 text-left transition-colors hover:bg-[var(--yellow)]/20 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-extrabold">
                              {sesiTitle(s)}
                            </div>
                            <div className="text-[11px] font-semibold text-[var(--gray)]">
                              {fmtTanggalPendek(s.tanggal)} · {s.jumlah} di
                              draft · Publish {fmtJam(s.publish_at)} (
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
                      Buat atau pilih dulu acara kepanitiaan di halaman ini
                      sebelum memulai sesi Absen QR.
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => void handleBuatSesi(e)}
                    className="space-y-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-4"
                  >
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                      <Plus className="h-4 w-4 text-[var(--red)]" />
                      Buat Sesi Draft QR Baru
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
                              onChange={setFormTanggal}
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="qr-keg">Nama Kegiatan</Label>
                            <Input
                              id="qr-keg"
                              value={formKegiatan}
                              onChange={(e) => setFormKegiatan(e.target.value)}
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
                          <Select
                            value={formTahun}
                            onValueChange={setFormTahun}
                          >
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
                              {fmtTanggalPendek(acara.tanggal)} ·{" "}
                              {roster.length} panitia ditetapkan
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
                            onClick={() => applyPreset(p.m, false)}
                          >
                            {p.lbl}
                          </Button>
                        ))}
                      </div>
                      <OsisDatePicker
                        id="qr-pub"
                        type="datetime-local"
                        value={formPublish}
                        onChange={(v) => {
                          setFormPublish(v);
                          setFormPreset(null);
                        }}
                        required
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                      <div className="text-xs">
                        <div className="font-extrabold">
                          Otomatis Alpha yang Belum Scan
                        </div>
                        <div className="font-medium text-[var(--gray)]">
                          Semua{" "}
                          {target === "panitia"
                            ? "panitia"
                            : "pengurus periode terpilih"}{" "}
                          yang belum ada di draft otomatis dicatat <b>Alpha</b>{" "}
                          saat publish.
                        </div>
                      </div>
                      <Switch
                        checked={formAutoAlpha}
                        onCheckedChange={setFormAutoAlpha}
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={creatingSesi}
                    >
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
                  <div className="space-y-2 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                      <History className="h-3.5 w-3.5" />
                      Baru Dipublish
                    </div>
                    <div className="space-y-1.5">
                      {publishedList.map((s) => {
                        const rk = s.ringkasan || {};
                        const ring = `${rk.hadir || 0}H · ${rk.izin || 0}I · ${rk.sakit || 0}S · ${rk.alpha || 0}A`;
                        return (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-2"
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
            )
          ) : tab === "kartu" ? (
            /* =================== TAB 3: KARTU QR SAYA =================== */
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-sm font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                  {initialsName(kartuQrState?.nama || user?.nama)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-black">
                    {kartuQrState?.nama || user?.nama || "Pengurus"}
                  </div>
                  <div className="text-xs font-semibold text-[var(--gray)]">
                    {[
                      kartuQrState?.kelas,
                      kartuQrState?.tahun
                        ? `Periode ${kartuQrState.tahun}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Akun OSIS terverifikasi"}
                  </div>
                </div>
              </div>

              {sudahDraftSaya.map((s) => (
                <div
                  key={s.id}
                  className="flex items-start gap-2 rounded-[12px] border-2 border-[var(--green)] bg-[var(--green-bg)] p-3 text-xs font-bold text-[var(--green)]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div>Sudah masuk draft: {sesiTitle(s)}</div>
                    <div className="text-[11px] opacity-85">
                      Otomatis masuk list absen jam {fmtJam(s.publish_at)}
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex flex-col items-center gap-3 rounded-[18px] border-2 border-[var(--bd)] bg-[var(--surface)] p-4">
                <div className="flex h-60 w-60 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-white p-3 shadow-[3px_3px_0_var(--sh)]">
                  {kartuQrState?.dataUrl ? (
                    <img
                      src={kartuQrState.dataUrl}
                      alt="Kartu QR Pribadi"
                      className="block h-52 w-52 rounded-lg"
                    />
                  ) : kartuQrState?.error ? (
                    <div className="px-3 text-center text-xs font-bold text-[var(--red)]">
                      {kartuQrState.error}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-xs font-bold text-[var(--gray)]">
                      <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
                      <span>Menyiapkan Kartu QR...</span>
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
                    <b className="text-[var(--ink)]">{sisaDetik} dtk</b> ·
                    Tunjukkan ke kamera operator
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* =================== TAB 2: SCAN QR (USER) =================== */
            <div className="rounded-[18px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                <Camera className="h-4 w-4 text-[var(--red)]" />
                Mode 1 · Scan QR Sesi Operator
              </div>
              <QrCameraScanner
                key="user-scan-sesi"
                idleHint={
                  draftList.length > 0
                    ? `Ada ${draftList.length} sesi draft aktif. Arahkan kamera ke QR dinamis di HP operator.`
                    : "Arahkan kamera ke QR dinamis yang ditampilkan operator absensi."
                }
                onCodeDetected={handleScanSesiUser}
                feedback={userFeedback}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish Draft Sekarang?"
        description={
          sesiAktif
            ? `Publish draft "${sesiTitle(sesiAktif)}" sekarang (${sesiAktif.jumlah} di draft)?\n\n${
                sesiAktif.auto_alpha
                  ? "Auto-Alpha AKTIF: yang belum ada di draft akan langsung dicatat Alpha."
                  : "Hanya daftar di draft yang akan dimasukkan ke list absen."
              }`
            : ""
        }
        confirmLabel="Publish Sekarang"
        variant="default"
        loading={actionBusy}
        onConfirm={handlePublishSekarang}
      />

      <ConfirmDialog
        open={confirmBatal}
        onOpenChange={setConfirmBatal}
        title="Batalkan & Hapus Draft QR?"
        description="Semua data sementara di draft ini akan dihapus dan tidak akan dimasukkan ke list absen."
        confirmLabel="Ya, Batalkan Draft"
        variant="destructive"
        loading={actionBusy}
        onConfirm={handleBatalkanDraft}
      />
    </>
  );
}
