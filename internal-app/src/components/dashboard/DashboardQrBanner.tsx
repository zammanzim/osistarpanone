import * as React from "react";
import { Link } from "react-router-dom";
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
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { buildAbsenPublikUrl, fmtJam } from "@/api/absensi";
import {
  buildAbsensiQrUrl,
  fetchQrSesiOverview,
  fmtCountdown,
  sesiTitle,
  targetLabel,
} from "@/components/absensi/AbsensiQrShared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { preloadRoute } from "@/lib/route-preload";
import { cn } from "@/lib/utils";

export function DashboardQrBanner() {
  const { user, angkatanAktif, isSimulasi, simulasi, bisa } = useAuth();
  const queryClient = useQueryClient();
  const canManage = bisa("absensi");
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");

  const [nowTick, setNowTick] = React.useState(() => Date.now());
  const clockOffsetRef = React.useRef(0);
  const autoPubLockRef = React.useRef(false);

  const { data, refetch } = useQuery({
    queryKey: ["qr-sesi-overview", user?.id ?? 0, angkatanAktif ?? 0],
    enabled: Boolean(user?.id),
    queryFn: () => fetchQrSesiOverview(user!.id, angkatanAktif),
    refetchInterval: 20_000,
    staleTime: 10_000,
  });

  React.useEffect(() => {
    if (data?.serverNow) {
      const ms = new Date(data.serverNow).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
    if (data && data.autoPublished > 0) {
      toast.success("Waktu sesi tiba! Draft QR otomatis masuk ke list absen.");
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["absensi"] });
    }
  }, [data, queryClient]);

  const drafts = React.useMemo(() => data?.drafts || [], [data?.drafts]);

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

  if (drafts.length === 0) return null;

  const syncedNow = nowTick || Date.now() + clockOffsetRef.current;

  return (
    <section aria-label="Sesi Absen QR Aktif" className="space-y-2.5">
      {drafts.map((s) => {
        const sudahSaya = !isSimulasiUser && Boolean(s.saya_status);
        const progressTxt =
          s.target === "panitia" && s.panitia_total
            ? `${s.jumlah} / ${s.panitia_total} panitia`
            : `${s.jumlah} masuk draft`;

        const scanUrl = buildAbsensiQrUrl({
          target: s.target,
          tab: "scan",
          acaraId: s.acara_id,
        });
        const kartuUrl = buildAbsensiQrUrl({
          target: s.target,
          tab: "kartu",
          acaraId: s.acara_id,
        });
        const kelolaUrl = buildAbsensiQrUrl({
          target: s.target,
          tab: "kelola",
          sesiId: s.id,
          acaraId: s.acara_id,
        });

        return (
          <div
            key={`${s.target}-${s.id}`}
            className={cn(
              "rounded-[20px] border-[2.5px] border-[var(--bd)] p-3.5 sm:p-4 shadow-[4px_4px_0_var(--sh)]",
              sudahSaya ? "bg-[var(--green-bg)]" : "bg-[var(--yellow)]/25",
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
                      Absen QR Aktif
                    </Badge>
                    <Badge variant="outline">{targetLabel(s.target)}</Badge>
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
                  <div className="truncate text-sm sm:text-base font-black">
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
                      <b className="text-[var(--ink)]">
                        {fmtJam(s.publish_at)}
                      </b>{" "}
                      (sisa{" "}
                      <b className="font-mono text-[var(--red)]">
                        {fmtCountdown(s.publish_at, syncedNow)}
                      </b>
                      )
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                {!sudahSaya && (
                  <>
                    <Button asChild size="sm">
                      <Link
                        to={scanUrl}
                        onMouseEnter={() => preloadRoute("/absensi-qr")}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Scan QR</span>
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link
                        to={kartuUrl}
                        onMouseEnter={() => preloadRoute("/absensi-qr")}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>Kartu Saya</span>
                      </Link>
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
                    <Button asChild variant="dark" size="sm">
                      <Link
                        to={kelolaUrl}
                        onMouseEnter={() => preloadRoute("/absensi-qr")}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Kelola Sesi</span>
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
