import * as React from "react";
import {
  AlertCircle,
  BellRing,
  CalendarClock,
  Loader2,
  Megaphone,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  enablePushNotifications,
  isNativeFcmApp,
  shouldShowInAppNotifPrompt,
  snoozeNotifPermissionPrompt,
  subscribePushStateChange,
} from "@/lib/push-api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Pre-permission modal di dalam aplikasi (setelah user masuk & dashboard tampil).
 * Tidak ketutup kalau user reflek ketap area kosong luar modal, sehingga jatah
 * dialog izin sistem Android 13+ tidak hangus percuma.
 */
export function NotifPermissionModal() {
  const { userAsli, isSimulasi } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errMsg, setErrMsg] = React.useState("");
  const inNativeApk = React.useMemo(() => isNativeFcmApp(), []);

  React.useEffect(() => {
    if (!userAsli || isSimulasi) {
      setOpen(false);
      return;
    }

    // Beri jeda 850ms setelah masuk dashboard agar user melihat aplikasi dulu
    const timer = window.setTimeout(() => {
      if (shouldShowInAppNotifPrompt()) {
        setErrMsg("");
        setOpen(true);
      }
    }, 850);

    const unsub = subscribePushStateChange(() => {
      if (!shouldShowInAppNotifPrompt()) {
        setOpen(false);
      }
    });

    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, [userAsli, isSimulasi]);

  function handleLater() {
    if (busy) return;
    snoozeNotifPermissionPrompt(24);
    setOpen(false);
  }

  async function handleAllow() {
    if (busy || !userAsli) return;
    setBusy(true);
    setErrMsg("");
    try {
      await enablePushNotifications(userAsli);
      toast.success("Notifikasi OSIS aktif! Info penting bakal langsung masuk.");
      setOpen(false);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Izin notifikasi belum aktif. Coba klik sekali lagi lalu pilih Izinkan.";
      setErrMsg(msg);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) handleLater();
      }}
    >
      <DialogContent
        raw
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="max-w-[420px]"
      >
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          {/* Header visual */}
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
              <BellRing className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-black uppercase tracking-[0.1em] text-[var(--red)]">
                Notifikasi Pengurus
              </div>
              <DialogTitle className="mt-0.5 text-lg sm:text-[1.2rem] font-black leading-tight text-[var(--ink)]">
                Aktifkan Notifikasi OSIS
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                {inNativeApk
                  ? "Biar pengumuman & pengingat langsung masuk sebagai banner meski aplikasi sedang ditutup."
                  : "Biar gak ketinggalan jadwal rapat, absen QR, dan info terbaru pengurus OSIS."}
              </DialogDescription>
            </div>
          </div>

          {/* Manfaat singkat */}
          <div className="space-y-2 rounded-[16px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] p-3">
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-[var(--ink)]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]">
                <CalendarClock className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              <span>Pengingat rapat &amp; jadwal kegiatan penting</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-[var(--ink)]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]">
                <QrCode className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              <span>Pemberitahuan sesi Absen QR sedang dibuka</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-[var(--ink)]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                <Megaphone className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              <span>Info resmi BPH &amp; sekbid langsung ke HP kamu</span>
            </div>
          </div>

          {/* Pesan kalau user sempat menolak / ketap luar dialog sistem */}
          {errMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3 py-2 text-xs font-bold leading-snug text-[var(--tone-red-fg)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errMsg}</span>
            </div>
          )}

          {/* Aksi */}
          <div className="flex flex-col gap-2 pt-0.5">
            <Button
              type="button"
              size="lg"
              disabled={busy}
              onClick={() => void handleAllow()}
              className="min-h-[44px] w-full text-sm font-black"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Meminta izin...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" strokeWidth={2.5} />
                  <span>{errMsg ? "Coba Izinkan Lagi" : "Izinkan Notifikasi"}</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={handleLater}
              className="min-h-[40px] w-full text-xs font-extrabold"
            >
              Nanti aja
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
