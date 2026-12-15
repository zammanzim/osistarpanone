import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  Check,
  Clock,
  Copy,
  CreditCard,
  Globe,
  KeyRound,
  Lock,
  QrCode,
  Send,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildAbsenPublikUrl,
  fmtJam,
  pesanQr,
  qrAbsenSesiList,
  qrAbsenSesiPublish,
  type QrSesiItem,
  type QrTarget,
} from "@/api/absensi";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  fmtCountdown,
  sesiTitle,
  type QrAcaraInfo,
  type QrRosterCandidate,
  type QrTabId,
} from "./AbsensiQrShared";

export type { QrAcaraInfo, QrRosterCandidate, QrTabId };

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
  const { user, isSimulasi, simulasi, bisa } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");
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
      void queryClient.invalidateQueries({ queryKey: ["qr-sesi-overview"] });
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
        const sudahSaya = !isSimulasiUser && Boolean(s.saya_status);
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
                    <Badge
                      variant={s.allow_publik ? "outline" : "dark"}
                      className="gap-1"
                    >
                      {s.allow_publik ? (
                        <>
                          <Globe className="h-3 w-3" /> Terbuka
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" /> Wajib Login
                        </>
                      )}
                    </Badge>
                    {s.butuh_pin && (
                      <Badge variant="default" className="gap-1">
                        <KeyRound className="h-3 w-3" /> PIN
                      </Badge>
                    )}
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
                    {s.kode_publik && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard
                            .writeText(buildAbsenPublikUrl(s.kode_publik!))
                            .then(() => toast.success("Link absensi disalin!"))
                            .catch(() =>
                              toast.error("Gagal menyalin link absensi."),
                            );
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin Link</span>
                      </Button>
                    )}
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
