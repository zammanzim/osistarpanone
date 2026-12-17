import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  Info,
  Link2,
  Loader2,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Users,
  Wifi,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { fetchSekbidList } from "@/api/kalender";
import {
  fetchMasterAngkatan,
  fetchSuperAdminUsers,
} from "@/api/superadmin";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import {
  disablePushNotifications,
  enablePushNotifications,
  fetchPushStatus,
  getPushSubscriptionState,
  isNativeFcmApp,
  kirimPushManual,
  subscribePushStateChange,
  type PushKirimResult,
  type PushSubState,
} from "@/lib/push-api";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisHero, OsisPanel } from "@/components/osis/OsisKit";
import { Skel } from "@/components/osis/OsisSkeleton";
import { NotifSubscribersPanel } from "@/components/superadmin/NotifSubscribersPanel";
import {
  NotifTargetSelector,
  type NotifTargetMode,
} from "@/components/superadmin/NotifTargetSelector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface QuickTemplate {
  id: string;
  label: string;
  judul: string;
  isi: string;
  url: string;
  mode: NotifTargetMode;
}

const QUICK_TEMPLATES: QuickTemplate[] = [
  {
    id: "rapat",
    label: "Rapat OSIS",
    judul: "Rapat Pengurus OSIS Hari Ini",
    isi: "Seluruh pengurus diharapkan hadir tepat waktu. Cek jadwal & ruangan di Kalender.",
    url: "/kalender",
    mode: "osis",
  },
  {
    id: "kas",
    label: "Pengingat Uang Kas",
    judul: "Pengingat Iuran Uang Kas Mingguan",
    isi: "Yuk cek status iuran uang kas mingguanmu di menu Uang Kas.",
    url: "/uang-kas",
    mode: "osis",
  },
  {
    id: "absen",
    label: "Buka Absensi QR",
    judul: "Absensi QR Pengurus Sudah Dibuka",
    isi: "Segera lakukan scan QR atau tunjukkan Kartu ID-mu melalui menu Absen QR.",
    url: "/absensi-qr",
    mode: "osis",
  },
  {
    id: "info",
    label: "Pengumuman Publik",
    judul: "Pengumuman Baru di Papan Informasi",
    isi: "Ada informasi terbaru dari OSIS SMK Taruna Harapan 1 Cipatat. Klik untuk membaca.",
    url: "#/informasi",
    mode: "publik",
  },
];

const DEST_CHIPS: Array<{ label: string; url: string; tag: string }> = [
  { label: "Info Internal", url: "/informasi", tag: "App" },
  { label: "Agenda OSIS", url: "/agenda", tag: "App" },
  { label: "Absen QR", url: "/absensi-qr", tag: "App" },
  { label: "Absensi", url: "/absensi", tag: "App" },
  { label: "Kalender", url: "/kalender", tag: "App" },
  { label: "Uang Kas", url: "/uang-kas", tag: "App" },
  { label: "Notulensi", url: "/notulensi", tag: "App" },
  { label: "Papan Informasi", url: "#/informasi", tag: "Publik" },
  { label: "Galeri", url: "#/galeri", tag: "Publik" },
  { label: "Polling", url: "polling", tag: "Publik" },
  { label: "Aspirasi", url: "#/aspirasi", tag: "Publik" },
];

function formatRincian(rincian?: Record<string, number>): string {
  if (!rincian || typeof rincian !== "object") return "";
  const keys = Object.keys(rincian);
  if (keys.length === 0) return "";
  const MAP: Record<string, string> = {
    "400": "payload ditolak push service (cek enkripsi Worker)",
    "401": "VAPID tidak cocok — cek secret Worker vs config frontend",
    "403": "VAPID ditolak push service — cek secret + subject",
    "404": "subscription basi (dibersihkan otomatis)",
    "410": "subscription kadaluarsa (dibersihkan otomatis)",
    "429": "rate limit push service — coba lagi nanti",
  };
  const parts = keys.map((k) => {
    const n = rincian[k];
    if (k.startsWith("ERR:")) return `${k} ×${n} (error internal Worker)`;
    return `${k} ×${n} (${MAP[k] || "push service menolak"})`;
  });
  return ` Rincian: ${parts.join("; ")}.`;
}

function getWibClock(): { time: string; date: string } {
  const now = new Date();
  const time = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(now)
    .replace(".", ":");
  const date = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  return { time, date };
}

export function SuperAdminNotifikasiPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab: "kirim" | "status" = React.useMemo(() => {
    const p = location.pathname.replace(/\/+$/, "");
    return p === "/notifikasi/status" ? "status" : "kirim";
  }, [location.pathname]);

  const setActiveTab = React.useCallback(
    (tab: "kirim" | "status") => {
      const next = tab === "status" ? "/notifikasi/status" : "/notifikasi";
      if (location.pathname !== next) navigate(next);
    },
    [location.pathname, navigate],
  );

  const [judul, setJudul] = React.useState("");
  const [isi, setIsi] = React.useState("");
  const [url, setUrl] = React.useState("/informasi");
  const [targetMode, setTargetMode] = React.useState<NotifTargetMode>("osis");
  const [selectedSekbidIds, setSelectedSekbidIds] = React.useState<number[]>([]);
  const [selectedUserIds, setSelectedUserIds] = React.useState<number[]>([]);
  const [targetAngkatanId, setTargetAngkatanId] = React.useState<number | null>(
    null,
  );
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [testingLocal, setTestingLocal] = React.useState(false);
  const [sendProgress, setSendProgress] = React.useState<string | null>(null);
  const [resultBanner, setResultBanner] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [clock, setClock] = React.useState(getWibClock);
  const [devicePushState, setDevicePushState] =
    React.useState<PushSubState>("mati");
  const [devicePushBusy, setDevicePushBusy] = React.useState(false);

  const notifDraftKey = React.useMemo(
    () => makeDraftKey(user?.id, "superadmin-notifikasi", "compose"),
    [user?.id],
  );

  const notifDraftData = React.useMemo(
    () => ({
      judul,
      isi,
      url,
      targetMode,
      selectedSekbidIds,
      selectedUserIds,
      targetAngkatanId,
    }),
    [
      judul,
      isi,
      url,
      targetMode,
      selectedSekbidIds,
      selectedUserIds,
      targetAngkatanId,
    ],
  );

  const {
    restored: notifDraftRestored,
    savedAt: notifDraftSavedAt,
    clearDraft: clearNotifDraft,
  } = useFormDraft({
    draftKey: notifDraftKey,
    active: Boolean(user?.id),
    data: notifDraftData,
    isDirty: (d) =>
      Boolean(
        d.judul.trim() ||
          d.isi.trim() ||
          (d.url.trim() && d.url.trim() !== "/informasi") ||
          d.targetMode !== "osis" ||
          d.selectedSekbidIds.length > 0 ||
          d.selectedUserIds.length > 0 ||
          d.targetAngkatanId !== null,
      ),
    onRestoreData: (saved) => {
      if (typeof saved.judul === "string") setJudul(saved.judul);
      if (typeof saved.isi === "string") setIsi(saved.isi);
      if (typeof saved.url === "string") setUrl(saved.url);
      if (
        saved.targetMode === "semua" ||
        saved.targetMode === "osis" ||
        saved.targetMode === "sekbid" ||
        saved.targetMode === "custom" ||
        saved.targetMode === "publik"
      ) {
        setTargetMode(saved.targetMode);
      }
      if (Array.isArray(saved.selectedSekbidIds)) {
        setSelectedSekbidIds(saved.selectedSekbidIds);
      }
      if (Array.isArray(saved.selectedUserIds)) {
        setSelectedUserIds(saved.selectedUserIds);
      }
      if (
        saved.targetAngkatanId === null ||
        typeof saved.targetAngkatanId === "number"
      ) {
        setTargetAngkatanId(saved.targetAngkatanId);
      }
    },
  });

  function handleDiscardNotifDraft() {
    clearNotifDraft();
    setJudul("");
    setIsi("");
    setUrl("/informasi");
    setTargetMode("osis");
    setSelectedSekbidIds([]);
    setSelectedUserIds([]);
    setTargetAngkatanId(null);
    setResultBanner(null);
    toast.info("Draft notifikasi dibuang.");
  }

  React.useEffect(() => {
    const id = window.setInterval(() => setClock(getWibClock()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  React.useEffect(() => {
    let alive = true;
    const sync = () => {
      void getPushSubscriptionState().then((st) => {
        if (alive) setDevicePushState(st);
      });
    };
    sync();
    const unsub = subscribePushStateChange(sync);
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  const statusQuery = useQuery({
    queryKey: ["superadmin", "push-status"],
    queryFn: fetchPushStatus,
    retry: false,
  });

  const usersQuery = useQuery({
    queryKey: ["superadmin", "notif-users", user?.id ?? 0],
    enabled: Boolean(user?.id),
    queryFn: () => fetchSuperAdminUsers(user!.id, null),
  });

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const angkatanQuery = useQuery({
    queryKey: ["superadmin", "angkatan"],
    queryFn: fetchMasterAngkatan,
  });

  const allUsers = React.useMemo(() => usersQuery.data || [], [usersQuery.data]);
  const sekbidList = React.useMemo(
    () => sekbidQuery.data || [],
    [sekbidQuery.data],
  );
  const angkatanList = React.useMemo(
    () => angkatanQuery.data || [],
    [angkatanQuery.data],
  );

  async function handleDevicePushToggle() {
    if (devicePushBusy) return;
    setDevicePushBusy(true);
    try {
      if (devicePushState === "aktif") {
        await disablePushNotifications();
        toast.info("Notifikasi di perangkat ini dimatikan.");
      } else {
        await enablePushNotifications(user);
        toast.success("Perangkat ini terdaftar menerima notifikasi OSIS!");
      }
      void statusQuery.refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengatur notifikasi HP ini.",
      );
    } finally {
      setDevicePushBusy(false);
    }
  }

  const sendMut = useMutation({
    mutationFn: async (): Promise<PushKirimResult> => {
      setSendProgress(null);
      const effectiveAudience: "publik" | "osis" | "semua" =
        targetMode === "publik" || targetMode === "semua" ? targetMode : "osis";
      return kirimPushManual({
        judul: judul.trim(),
        isi: isi.trim(),
        url: url.trim() || "/informasi",
        audience: effectiveAudience,
        only_super: true,
        target_user_ids: targetMode === "custom" ? selectedUserIds : undefined,
        target_sekbid_ids:
          targetMode === "sekbid" ? selectedSekbidIds : undefined,
        target_angkatan_id:
          targetMode === "osis" || targetMode === "sekbid"
            ? targetAngkatanId
            : undefined,
        onProgress: (p) => {
          if (p.perkiraanTotal > p.diproses || p.batch > 1) {
            setSendProgress(
              `Batch ${p.batch}: ${p.diproses}/${p.perkiraanTotal} HP…`,
            );
          }
        },
      });
    },
    onSettled: () => {
      setSendProgress(null);
    },
    onSuccess: (r) => {
      const total = Number(r.total || 0);
      const terkirim = Number(r.terkirim || 0);
      const gagal = Number(r.gagal || 0);
      const dibersihkan = Number(r.dibersihkan || 0);
      const msg = total
        ? `Terkirim ke ${terkirim} dari ${total} HP${gagal ? ` (${gagal} gagal)` : ""}${dibersihkan ? `, ${dibersihkan} subscription basi dibersihkan.` : "."}${formatRincian(r.rincian)}`
        : "Belum ada HP yang mengaktifkan notifikasi di target ini.";

      setResultBanner({ ok: gagal === 0 && total > 0, message: msg });
      if (gagal === 0 && total > 0) {
        toast.success(`Notifikasi terkirim ke ${terkirim} perangkat!`);
      } else {
        toast.info(msg);
      }
      void aktivitasCatat(
        "push_broadcast",
        "Kirim Notifikasi",
        `${judul.trim().slice(0, 60)} [${targetSummaryLabel}]`,
        user,
      );
      clearNotifDraft();
      setConfirmOpen(false);
      void statusQuery.refetch();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Gagal mengirim notifikasi.";
      setResultBanner({ ok: false, message: `Gagal kirim: ${msg}` });
      toast.error(msg);
      setConfirmOpen(false);
    },
  });

  async function handleLocalTest() {
    if (!judul.trim() || !isi.trim()) {
      setResultBanner({
        ok: false,
        message: "Isi judul dan isi pesan dulu sebelum melakukan tes lokal.",
      });
      toast.error("Judul & isi wajib diisi.");
      return;
    }
    setTestingLocal(true);
    try {
      if (!("Notification" in window)) {
        throw new Error("Perangkat / browser ini tidak mendukung notifikasi.");
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        throw new Error("Izin notifikasi ditolak browser.");
      }
      const targetUrl = url.trim() || "/informasi";
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.showNotification(judul.trim().slice(0, 80), {
            body: isi.trim().slice(0, 180),
            icon: "/icons/icon-192.png",
            badge: "/favicon-32.png",
            tag: `tarpan-uji-${Date.now()}`,
            renotify: true,
            vibrate: [160, 80, 160],
            data: { url: targetUrl },
          } as NotificationOptions);
        } else {
          new Notification(judul.trim().slice(0, 80), {
            body: isi.trim().slice(0, 180),
            icon: "/icons/icon-192.png",
          });
        }
      } else {
        new Notification(judul.trim().slice(0, 80), {
          body: isi.trim().slice(0, 180),
          icon: "/icons/icon-192.png",
        });
      }
      setResultBanner({
        ok: true,
        message:
          "Tes notifikasi lokal terkirim ke perangkat ini (tidak dikirim ke orang lain). Cek shade notifikasi.",
      });
      toast.success("Notifikasi tes muncul di perangkat ini!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setResultBanner({ ok: false, message: `Gagal tes lokal: ${msg}` });
      toast.error(msg);
    } finally {
      setTestingLocal(false);
    }
  }

  function applyTemplate(tpl: QuickTemplate) {
    setJudul(tpl.judul);
    setIsi(tpl.isi);
    setUrl(tpl.url);
    setTargetMode(tpl.mode);
    toast.info(`Template "${tpl.label}" diterapkan.`);
  }

  const pushStatus = statusQuery.data;
  const sub = pushStatus?.subscriber || {};
  const userDevices = React.useMemo(
    () => pushStatus?.user_devices || {},
    [pushStatus?.user_devices],
  );
  const serverHealthy = Boolean(
    pushStatus?.vapid_public_ok &&
      pushStatus?.vapid_private_ok &&
      pushStatus?.kunci_cocok_frontend !== false,
  );

  const selectedAngkatanNama = React.useMemo(() => {
    if (!targetAngkatanId) return "";
    return angkatanList.find((a) => a.id === targetAngkatanId)?.nama || "";
  }, [targetAngkatanId, angkatanList]);

  const targetCount = React.useMemo<number | undefined>(() => {
    if (targetMode === "publik") return sub.publik;
    if (targetMode === "semua") return sub.total;
    if (targetMode === "osis") {
      if (!targetAngkatanId) return sub.osis;
      return allUsers
        .filter((u) => Number(u.angkatan_id) === targetAngkatanId)
        .reduce((sum, u) => sum + Number(userDevices[String(u.id)] || 0), 0);
    }
    if (targetMode === "sekbid") {
      if (selectedSekbidIds.length === 0) return 0;
      const sekSet = new Set(selectedSekbidIds);
      return allUsers
        .filter(
          (u) =>
            u.sekbid_id != null &&
            sekSet.has(u.sekbid_id) &&
            (!targetAngkatanId || Number(u.angkatan_id) === targetAngkatanId),
        )
        .reduce((sum, u) => sum + Number(userDevices[String(u.id)] || 0), 0);
    }
    return selectedUserIds.reduce(
      (sum, id) => sum + Number(userDevices[String(id)] || 0),
      0,
    );
  }, [
    targetMode,
    sub.publik,
    sub.total,
    sub.osis,
    targetAngkatanId,
    allUsers,
    userDevices,
    selectedSekbidIds,
    selectedUserIds,
  ]);

  const targetSummaryLabel = React.useMemo(() => {
    if (targetMode === "publik") return "Publik";
    if (targetMode === "semua") return "Semua (Publik + OSIS)";
    if (targetMode === "osis") {
      return selectedAngkatanNama
        ? `Pengurus OSIS (${selectedAngkatanNama})`
        : "Semua Pengurus OSIS";
    }
    if (targetMode === "sekbid") {
      if (selectedSekbidIds.length === 0) return "Belum pilih sekbid";
      const names = selectedSekbidIds
        .map((id) => sekbidList.find((s) => s.id === id)?.nama)
        .filter(Boolean) as string[];
      const baseLabel =
        names.length <= 2
          ? names.join(", ")
          : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
      return selectedAngkatanNama
        ? `Sekbid: ${baseLabel} (${selectedAngkatanNama})`
        : `Sekbid: ${baseLabel}`;
    }
    if (selectedUserIds.length === 0) return "Belum pilih user";
    if (selectedUserIds.length <= 2) {
      const names = selectedUserIds
        .map((id) => allUsers.find((u) => u.id === id)?.nama)
        .filter(Boolean) as string[];
      return `Custom: ${names.join(", ")}`;
    }
    return `Custom: ${selectedUserIds.length} pengurus`;
  }, [
    targetMode,
    selectedAngkatanNama,
    selectedSekbidIds,
    sekbidList,
    selectedUserIds,
    allUsers,
  ]);

  const hasValidTarget =
    targetMode === "sekbid"
      ? selectedSekbidIds.length > 0
      : targetMode === "custom"
        ? selectedUserIds.length > 0
        : true;

  const canSubmit =
    Boolean(judul.trim() && isi.trim()) && hasValidTarget && !sendMut.isPending;

  const activeUsersSummary = React.useMemo(() => {
    const defaultAngId =
      user?.angkatan_id ??
      angkatanList.find((a) => a.aktif)?.id ??
      null;
    const scope = defaultAngId
      ? allUsers.filter((u) => Number(u.angkatan_id) === defaultAngId)
      : allUsers;
    const aktif = scope.filter(
      (u) => Number(userDevices[String(u.id)] || 0) > 0,
    ).length;
    return { aktif, total: scope.length, defaultAngId };
  }, [allUsers, userDevices, user?.angkatan_id, angkatanList]);

  const handlePickUserForBroadcast = React.useCallback(
    (uid: number) => {
      const targetUser = allUsers.find((u) => u.id === uid);
      setTargetMode("custom");
      setSelectedUserIds((prev) => (prev.includes(uid) ? prev : [...prev, uid]));
      setActiveTab("kirim");
      if (targetUser) {
        toast.info(`${targetUser.nama} ditambahkan ke target Custom User.`);
      }
    },
    [allUsers, setActiveTab],
  );

  return (
    <div className="space-y-4">
      {/* Hero */}
      <OsisHero
        icon={activeTab === "status" ? Users : Send}
        iconTone={activeTab === "status" ? "yellow" : "red"}
        kicker="SUPER ADMIN · WEB PUSH VAPID"
        title={
          activeTab === "status"
            ? "Status Notifikasi Pengurus"
            : "Kirim Notifikasi Broadcast"
        }
        subtitle={
          activeTab === "status"
            ? "Pantau pengurus yang sudah mengaktifkan notifikasi di perangkatnya dan yang belum, plus salin daftar pengingat untuk WA."
            : "Kirim pemberitahuan langsung ke HP pengurus atau publik lewat Cloudflare Worker Web Push — muncul walau aplikasi ditutup."
        }
        footer={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("kirim")}
              className={cn(
                "inline-flex items-center gap-2 rounded-[12px] border-2 border-[var(--bd)] px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer",
                activeTab === "kirim"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
              )}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kirim Broadcast</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("status")}
              className={cn(
                "inline-flex items-center gap-2 rounded-[12px] border-2 border-[var(--bd)] px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer",
                activeTab === "status"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
              )}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Status Pengurus</span>
              {activeUsersSummary.total > 0 && (
                <span className="rounded-full bg-[var(--inv-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--yellow)] tabular">
                  {activeUsersSummary.aktif}/{activeUsersSummary.total}
                </span>
              )}
            </button>
          </div>
        }
      />

      {activeTab === "status" ? (
        <NotifSubscribersPanel
          users={allUsers}
          sekbidList={sekbidList}
          angkatanList={angkatanList}
          userDevices={userDevices}
          defaultAngkatanId={activeUsersSummary.defaultAngId}
          loading={usersQuery.isLoading || statusQuery.isLoading}
          refreshing={statusQuery.isFetching || usersQuery.isFetching}
          onRefresh={() => {
            void statusQuery.refetch();
            void usersQuery.refetch();
          }}
          onPickUserForBroadcast={handlePickUserForBroadcast}
        />
      ) : (
      /* Split Workspace 70/30 */
      <div className="osis-cols">
        {/* SIDEBAR KANAN 30%: Live Android Lockscreen Preview + Server Health */}
        <aside className="osis-side space-y-3.5">
          {/* Mockup Lockscreen Android Live */}
          <div className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[#141216] text-white shadow-[5px_5px_0_var(--sh)]">
            {/* Phone Status Bar */}
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[10.5px] font-bold text-white/75">
              <span>OSIS · Android Preview</span>
              <span className="inline-flex items-center gap-1.5">
                <Wifi className="h-3 w-3" />
                <span className="tabular">{clock.time}</span>
              </span>
            </div>

            {/* Lockscreen Clock & Notification Shade */}
            <div className="p-4 space-y-4 bg-[radial-gradient(circle_at_top_right,rgba(225,29,46,0.28),transparent_58%),radial-gradient(circle_at_bottom_left,rgba(255,209,26,0.16),transparent_55%)]">
              <div className="text-center pt-1">
                <div className="text-3xl font-black tracking-tight tabular">
                  {clock.time}
                </div>
                <div className="text-[11px] font-semibold text-white/65">
                  {clock.date}
                </div>
              </div>

              {/* Android Push Notification Card */}
              <div className="rounded-[16px] border-2 border-white/15 bg-[#232026]/95 p-3 shadow-lg backdrop-blur">
                <div className="flex items-start gap-2.5">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] border-2 border-white/20 bg-white">
                    <img
                      src="/icons/icon-192.png"
                      alt="OSIS TARPAN ONE"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-white/60">
                      <span className="inline-flex items-center gap-1 truncate">
                        <BellRing className="h-3 w-3 text-[var(--yellow)] shrink-0" />
                        <span className="truncate">OSIS TARPAN ONE</span>
                      </span>
                      <span className="shrink-0">baru saja</span>
                    </div>
                    <div className="mt-0.5 break-words text-[13px] font-black leading-snug text-white">
                      {judul.trim() || "Judul notifikasi akan muncul di sini…"}
                    </div>
                    <div className="mt-0.5 break-words text-[11.5px] font-medium leading-relaxed text-white/80">
                      {isi.trim() ||
                        "Isi pesan singkat yang tampil di layar kunci HP penerima."}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="truncate max-w-[190px] rounded-full bg-[var(--yellow)] px-2 py-0.5 text-[9.5px] font-black uppercase text-[var(--on-yellow)]">
                        {targetSummaryLabel}
                      </span>
                      <span className="truncate rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-white/75 max-w-[160px]">
                        {url.trim() || "/informasi"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Status Pendaftaran Perangkat Ini */}
          <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]",
                    devicePushState === "aktif"
                      ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                      : "bg-[var(--yellow)] text-[var(--on-yellow)]",
                  )}
                >
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[var(--ink)]">
                    Notif di Perangkat Ini
                  </div>
                  <div className="text-[11px] font-bold text-[var(--gray)]">
                    {devicePushState === "aktif"
                      ? isNativeFcmApp()
                        ? "Terdaftar via FCM Native (APK)"
                        : "Terdaftar sebagai subscriber OSIS"
                      : devicePushState === "diblokir"
                        ? "Izin diblokir di Pengaturan HP"
                        : devicePushState === "tak-dukung"
                          ? "Browser ini tidak mendukung push"
                          : "Belum aktif di perangkat ini"}
                  </div>
                </div>
              </div>
              <Badge
                variant={
                  devicePushState === "aktif"
                    ? "green"
                    : devicePushState === "diblokir"
                      ? "default"
                      : "secondary"
                }
              >
                {devicePushState === "aktif"
                  ? "Aktif"
                  : devicePushState === "diblokir"
                    ? "Diblokir"
                    : "Mati"}
              </Badge>
            </div>
            {devicePushState !== "tak-dukung" && (
              <Button
                type="button"
                size="sm"
                variant={devicePushState === "aktif" ? "outline" : "yellow"}
                className="w-full"
                disabled={devicePushBusy || devicePushState === "diblokir"}
                onClick={() => void handleDevicePushToggle()}
              >
                {devicePushBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BellRing className="h-3.5 w-3.5" />
                )}
                <span>
                  {devicePushState === "aktif"
                    ? "Matikan Notif Perangkat Ini"
                    : "Aktifkan Notif di Perangkat Ini"}
                </span>
              </Button>
            )}
          </div>

          {/* Kartu Kesehatan Server Push */}
          <OsisPanel
            title="Status Push Server"
            subtitle="Diagnostik VAPID & subscriber"
            icon={Activity}
            iconTone={serverHealthy ? "green" : "yellow"}
            action={
              <Button
                size="sm"
                variant="outline"
                disabled={statusQuery.isFetching}
                onClick={() => void statusQuery.refetch()}
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    statusQuery.isFetching && "animate-spin",
                  )}
                />
              </Button>
            }
            contentClassName="space-y-3 p-3.5"
          >
            {statusQuery.isLoading ? (
              <div className="space-y-2">
                <Skel className="h-10 w-full rounded-[10px]" />
                <Skel className="h-16 w-full rounded-[10px]" />
              </div>
            ) : statusQuery.isError ? (
              <div className="rounded-[12px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] p-3 text-xs font-bold text-[var(--tone-red-fg)]">
                Gagal cek server:{" "}
                {statusQuery.error instanceof Error
                  ? statusQuery.error.message
                  : "Tidak dapat terhubung ke Worker."}
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  {(
                    [
                      ["VAPID Public Secret", Boolean(pushStatus?.vapid_public_ok)],
                      ["VAPID Private Secret", Boolean(pushStatus?.vapid_private_ok)],
                      ["FCM Native (APK Android)", Boolean(pushStatus?.fcm_ok)],
                      [
                        "Kunci Frontend Cocok",
                        pushStatus?.kunci_cocok_frontend !== false,
                      ],
                    ] as Array<[string, boolean]>
                  ).map(([lbl, ok]) => (
                    <div
                      key={lbl}
                      className="flex items-center justify-between gap-2 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper)] px-2.5 py-1.5 text-xs font-extrabold"
                    >
                      <span className="truncate text-[var(--ink)]">{lbl}</span>
                      {ok ? (
                        <span className="inline-flex items-center gap-1 text-[var(--green)] shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          OK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--red)] shrink-0">
                          <XCircle className="h-3.5 w-3.5" />
                          Cek
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Breakdown Subscriber */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-[11px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-2 text-center">
                    <div className="text-[10px] font-black uppercase text-[var(--gray)]">
                      Total
                    </div>
                    <div className="text-base font-black text-[var(--ink)] tabular">
                      {sub.total ?? 0}
                    </div>
                  </div>
                  <div className="rounded-[11px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] p-2 text-center">
                    <div className="text-[10px] font-black uppercase text-[var(--tone-blue-fg)]">
                      OSIS
                    </div>
                    <div className="text-base font-black text-[var(--tone-blue-fg)] tabular">
                      {sub.osis ?? 0}
                    </div>
                  </div>
                  <div className="rounded-[11px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] p-2 text-center">
                    <div className="text-[10px] font-black uppercase text-[var(--tone-green-fg)]">
                      Publik
                    </div>
                    <div className="text-base font-black text-[var(--tone-green-fg)] tabular">
                      {sub.publik ?? 0}
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => setActiveTab("status")}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>
                      Cek Sudah / Belum Aktif ({activeUsersSummary.aktif}/
                      {activeUsersSummary.total})
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </OsisPanel>

          {/* Panduan Singkat */}
          <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 text-xs font-semibold leading-relaxed text-[var(--gray)] space-y-1.5">
            <div className="flex items-center gap-1.5 font-black text-[var(--ink)]">
              <Info className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Cara Pakai Cepat</span>
            </div>
            <p>
              1. <b className="text-[var(--ink)]">Tes di HP Ini</b> memunculkan
              notif lokal hanya di perangkatmu untuk cek tampilan.
            </p>
            <p>
              2. <b className="text-[var(--ink)]">Kirim Broadcast</b> mengirim
              Web Push sungguhan ke semua HP subscriber di target terpilih.
            </p>
          </div>
        </aside>

        {/* AREA UTAMA KIRI 70%: Composer */}
        <section className="osis-main space-y-3.5">
          {/* Quick Templates */}
          <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3px_3px_0_var(--sh)] space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.06em] text-[var(--gray)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Template Cepat (1-Klik)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-1.5 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] active:translate-y-0 active:shadow-none cursor-pointer"
                >
                  <Bell className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>{tpl.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form Composer */}
          <OsisPanel
            title="Susun Pesan Notifikasi"
            subtitle="Judul, isi singkat, halaman tujuan, dan target penerima"
            icon={Send}
            iconTone="red"
            contentClassName="space-y-4"
          >
            <FormDraftBanner
              visible={notifDraftRestored}
              savedAt={notifDraftSavedAt}
              onDiscard={handleDiscardNotifDraft}
            />

            {/* Judul */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="notifJudul">Judul Notifikasi *</Label>
                <span
                  className={cn(
                    "text-[11px] font-extrabold tabular",
                    judul.length > 70 ? "text-[var(--red)]" : "text-[var(--gray)]",
                  )}
                >
                  {judul.length}/80
                </span>
              </div>
              <Input
                id="notifJudul"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canSubmit && !confirmOpen) {
                    e.preventDefault();
                    setConfirmOpen(true);
                  }
                }}
                maxLength={80}
                placeholder="cth: Besok rapat pengurus OSIS jam 14.00!"
                autoComplete="off"
              />
            </div>

            {/* Isi */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="notifIsi">Isi Pesan *</Label>
                <span
                  className={cn(
                    "text-[11px] font-extrabold tabular",
                    isi.length > 160 ? "text-[var(--red)]" : "text-[var(--gray)]",
                  )}
                >
                  {isi.length}/180
                </span>
              </div>
              <Textarea
                id="notifIsi"
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    (e.ctrlKey || e.metaKey) &&
                    canSubmit &&
                    !confirmOpen
                  ) {
                    e.preventDefault();
                    setConfirmOpen(true);
                  }
                }}
                maxLength={180}
                rows={3}
                placeholder="cth: Pengumuman lengkap & agenda rapat sudah tersedia di Papan Informasi."
              />
            </div>

            {/* URL Tujuan */}
            <div className="space-y-2">
              <Label htmlFor="notifUrl" className="inline-flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-[var(--red)]" />
                <span>Halaman Tujuan Saat Notif Diklik</span>
              </Label>
              <Input
                id="notifUrl"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canSubmit && !confirmOpen) {
                    e.preventDefault();
                    setConfirmOpen(true);
                  }
                }}
                maxLength={300}
                placeholder="/informasi"
                autoComplete="off"
              />
              <div className="flex flex-wrap gap-1.5">
                {DEST_CHIPS.map((chip) => {
                  const active = url.trim() === chip.url;
                  return (
                    <button
                      key={chip.url}
                      type="button"
                      onClick={() => setUrl(chip.url)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] px-2.5 py-0.5 text-[11px] font-extrabold transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                      )}
                    >
                      <span>{chip.label}</span>
                      <span className="opacity-65 text-[9.5px]">
                        · {chip.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Penerima (Semua / OSIS / Khusus Sekbid / Custom User / Publik) */}
            <NotifTargetSelector
              mode={targetMode}
              onModeChange={setTargetMode}
              selectedSekbidIds={selectedSekbidIds}
              onSelectedSekbidIdsChange={setSelectedSekbidIds}
              selectedUserIds={selectedUserIds}
              onSelectedUserIdsChange={setSelectedUserIds}
              targetAngkatanId={targetAngkatanId}
              onTargetAngkatanIdChange={setTargetAngkatanId}
              users={allUsers}
              sekbidList={sekbidList}
              angkatanList={angkatanList}
              userDevices={userDevices}
              subCounts={sub}
              loadingRef={usersQuery.isLoading || sekbidQuery.isLoading}
            />

            {/* Result Banner */}
            {resultBanner && (
              <div
                role="status"
                aria-live="polite"
                className={cn(
                  "flex items-start gap-2.5 rounded-[13px] border-2 border-[var(--bd)] p-3 text-xs font-bold leading-relaxed",
                  resultBanner.ok
                    ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                    : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                )}
              >
                {resultBanner.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{resultBanner.message}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[var(--line)] pt-3.5">
              <Button
                type="button"
                variant="outline"
                disabled={testingLocal || sendMut.isPending}
                onClick={() => void handleLocalTest()}
              >
                {testingLocal ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
                <span>Tes di HP Ini</span>
              </Button>

              <Button
                type="button"
                disabled={!canSubmit}
                onClick={() => setConfirmOpen(true)}
              >
                {sendMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {sendMut.isPending && sendProgress
                    ? sendProgress
                    : `Kirim Broadcast${typeof targetCount === "number" ? ` (${targetCount} HP)` : ""}`}
                </span>
              </Button>
            </div>
          </OsisPanel>
        </section>
      </div>
      )}

      {/* Confirm Broadcast */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Kirim notifikasi broadcast sekarang?"
        description={`Judul: "${judul.trim()}"\nTarget: ${targetSummaryLabel}${typeof targetCount === "number" ? ` (~${targetCount} HP aktif)` : ""}\nHalaman tujuan: ${url.trim() || "/informasi"}`}
        confirmLabel={
          sendMut.isPending && sendProgress ? sendProgress : "Ya, Kirim Sekarang"
        }
        variant="default"
        loading={sendMut.isPending}
        onConfirm={() => sendMut.mutate()}
      />
    </div>
  );
}
