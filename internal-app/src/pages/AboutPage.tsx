import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  GitCommitHorizontal,
  Globe,
  History,
  Info,
  Layers,
  Link2,
  Loader2,
  Monitor,
  MonitorSmartphone,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchChangelogList,
  filterByTab,
  type ChangelogRow,
  type ChangelogTipe,
} from "@/api/changelog";
import { useAuth } from "@/contexts/AuthContext";
import { THEME_PRESETS, useTheme } from "@/contexts/ThemeContext";
import {
  getInstalledApkVersionCode,
  hasApkUpdateAvailable,
} from "@/lib/apk-update";
import { APP_CONFIG } from "@/lib/config";
import { MENU_GROUPS, SIDEBAR_MODULES } from "@/lib/menu";
import {
  getPushSubscriptionState,
  subscribePushStateChange,
  type PushSubState,
} from "@/lib/push-api";
import { preloadRoute } from "@/lib/route-preload";
import { cn } from "@/lib/utils";
import {
  OsisGoPill,
  OsisKvTile,
  OsisPanel,
  OsisStatCard,
} from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const TWA_REFERRER_PREFIX = "android-app://id.my.osistarpanone.internal";
const TWA_SESSION_KEY = "osis_twa_session";
const APP_PACKAGE_ID = "id.my.osistarpanone.internal";
const REPO_URL = "https://github.com/zammanzim/osistarpanone";
const REPO_COMMIT_BASE = `${REPO_URL}/commit/`;

type RuntimeMode = "twa" | "pwa" | "web";
type SwStatus =
  | "checking"
  | "active"
  | "update-ready"
  | "unregistered"
  | "dev"
  | "unsupported";

const BULAN_INDO = [
  "",
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatTanggalIndo(raw: string | null | undefined): string {
  const m = String(raw || "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return raw || "-";
  const bulan = BULAN_INDO[Number(m[2])] || m[2];
  return `${Number(m[3])} ${bulan} ${m[1]}`;
}

function detectRuntimeMode(): RuntimeMode {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "web";
  }
  try {
    const hash = window.location.hash || "";
    const fromTwa =
      document.referrer?.startsWith(TWA_REFERRER_PREFIX) ||
      hash.includes("fcm_token=") ||
      hash.includes("apk_v=");
    if (fromTwa) {
      sessionStorage.setItem(TWA_SESSION_KEY, "1");
      return "twa";
    }
    if (sessionStorage.getItem(TWA_SESSION_KEY) === "1") {
      return "twa";
    }
  } catch {
    // Abaikan error sessionStorage
  }
  const isStandalone =
    Boolean(
      window.matchMedia?.(
        "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)",
      ).matches,
    ) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return isStandalone ? "pwa" : "web";
}

function parseBrowserAndOs(): { browser: string; os: string } {
  if (typeof navigator === "undefined") {
    return { browser: "-", os: "-" };
  }
  const ua = navigator.userAgent || "";

  let browser = "Browser";
  if ((navigator as Navigator & { brave?: unknown }).brave) {
    browser = "Brave";
  } else if (/EdgA?\/|EdgiOS\//i.test(ua)) {
    browser = "Edge";
  } else if (/OPR\/|Opera/i.test(ua)) {
    browser = "Opera";
  } else if (/SamsungBrowser/i.test(ua)) {
    browser = "Samsung Internet";
  } else if (/Firefox\/|FxiOS\//i.test(ua)) {
    browser = "Firefox";
  } else if (/Chrome\/|CriOS\//i.test(ua)) {
    browser = "Chrome";
  } else if (/Safari\//i.test(ua) && !/Chrome\/|CriOS\//i.test(ua)) {
    browser = "Safari";
  }
  if (/; wv\)/i.test(ua)) {
    browser = `${browser} WebView`;
  }

  let os = "Lainnya";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";

  return { browser, os };
}

const RUNTIME_LABEL: Record<RuntimeMode, string> = {
  twa: "Android APK (TWA)",
  pwa: "PWA Terinstal",
  web: "Browser Web",
};

const SW_STATUS_LABEL: Record<SwStatus, string> = {
  checking: "Memeriksa...",
  active: "Aktif (Siap Offline)",
  "update-ready": "Pembaruan Siap",
  unregistered: "Belum Terdaftar",
  dev: "Nonaktif (Mode Dev)",
  unsupported: "Tidak Didukung",
};

const PUSH_LABEL: Record<PushSubState, string> = {
  aktif: "Aktif di perangkat ini",
  mati: "Belum diaktifkan",
  diblokir: "Diblokir browser/HP",
  "tak-dukung": "Tidak didukung",
};

const TIPE_BADGE_CLASS: Record<ChangelogTipe, string> = {
  major:
    "bg-[var(--red)] text-white border-[var(--bd)]",
  minor:
    "bg-[var(--yellow)] text-[var(--on-yellow)] border-[var(--bd)]",
  patch:
    "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] border-[var(--bd)]",
};

const TECH_STACK: ReadonlyArray<{
  label: string;
  role: string;
  tone: string;
}> = [
  {
    label: "React 19",
    role: "Antarmuka SPA",
    tone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  },
  {
    label: "TypeScript",
    role: "Type-safety",
    tone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  },
  {
    label: "Vite 6",
    role: "Build & bundler",
    tone: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  },
  {
    label: "Tailwind CSS v4",
    role: "Sistem styling",
    tone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  },
  {
    label: "TanStack Query",
    role: "Cache & sinkron data",
    tone: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  },
  {
    label: "Radix UI",
    role: "Aksesibilitas komponen",
    tone: "bg-[var(--paper-2)] text-[var(--ink)]",
  },
  {
    label: "Vite PWA",
    role: "Offline & Service Worker",
    tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  },
  {
    label: "Supabase",
    role: "Database, Auth & RPC",
    tone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  },
  {
    label: "Cloudflare Pages",
    role: "Hosting web & CDN",
    tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  },
  {
    label: "Cloudflare R2",
    role: "Penyimpanan media & berkas",
    tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  },
  {
    label: "Cloudflare Workers",
    role: "Presign URL, Push & Cron",
    tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  },
  {
    label: "Web Push & FCM",
    role: "Notifikasi web & Android",
    tone: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  },
];

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "true");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  if (!ok) throw new Error("Clipboard tidak tersedia");
}

function AboutLinkRow({
  icon: Icon,
  iconTone,
  title,
  sub,
  to,
  href,
}: {
  icon: LucideIcon;
  iconTone: "yellow" | "red" | "green" | "blue" | "purple" | "ink";
  title: string;
  sub: string;
  to?: string;
  href?: string;
}) {
  const toneClass =
    iconTone === "yellow"
      ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
      : iconTone === "red"
        ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
        : iconTone === "green"
          ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
          : iconTone === "blue"
            ? "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]"
            : iconTone === "purple"
              ? "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]"
              : "bg-[var(--inv-bg)] text-[var(--yellow)]";

  const inner = (
    <div className="nb-interactive-sm flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3.5 py-3 shadow-[2.5px_2.5px_0_var(--sh)] hover:bg-[var(--paper-2)]">
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]",
          toneClass,
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={2.5} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-black text-[var(--ink)]">
          {title}
        </div>
        <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
          {sub}
        </div>
      </div>
      <ExternalLink
        className="h-4 w-4 shrink-0 text-[var(--gray)]"
        strokeWidth={2.3}
      />
    </div>
  );

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="block">
        {inner}
      </a>
    );
  }
  return (
    <Link
      to={to || "/"}
      onMouseEnter={() => preloadRoute(to || "/")}
      className="block"
    >
      {inner}
    </Link>
  );
}

export function AboutPage() {
  const { angkatanAktifObj } = useAuth();
  const { isDark, prefs } = useTheme();
  const activePreset =
    THEME_PRESETS.find((p) => p.id === prefs.preset) || THEME_PRESETS[0];

  const runtimeMode = React.useMemo<RuntimeMode>(() => detectRuntimeMode(), []);
  const { browser, os } = React.useMemo(() => parseBrowserAndOs(), []);
  const installedApkCode =
    runtimeMode === "twa" ? getInstalledApkVersionCode() : null;
  const apkUpdateReady =
    runtimeMode === "twa" ? hasApkUpdateAvailable() : false;

  const [online, setOnline] = React.useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [viewport, setViewport] = React.useState<string>(() =>
    typeof window === "undefined"
      ? "-"
      : `${window.innerWidth} × ${window.innerHeight} px`,
  );
  const [pushState, setPushState] = React.useState<PushSubState>("mati");
  const [swStatus, setSwStatus] = React.useState<SwStatus>(() => {
    if (!import.meta.env.PROD) return "dev";
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return "unsupported";
    }
    return "checking";
  });
  const [checkingUpdate, setCheckingUpdate] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    const prevTitle = document.title;
    document.title = "Tentang Aplikasi — OSIS TARPAN ONE";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  React.useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onResize = () =>
      setViewport(`${window.innerWidth} × ${window.innerHeight} px`);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  React.useEffect(() => {
    let alive = true;
    const refresh = () => {
      void getPushSubscriptionState().then((st) => {
        if (alive) setPushState(st);
      });
    };
    refresh();
    const unsub = subscribePushStateChange(refresh);
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  React.useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let alive = true;
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!alive) return;
        if (!reg) setSwStatus("unregistered");
        else if (reg.waiting) setSwStatus("update-ready");
        else if (reg.active) setSwStatus("active");
        else setSwStatus("checking");
      })
      .catch(() => {
        if (alive) setSwStatus("unregistered");
      });
    return () => {
      alive = false;
    };
  }, []);

  // Reuse cache React Query milik ChangelogPage
  const changelogQuery = useQuery<ChangelogRow[]>({
    queryKey: ["changelog"],
    queryFn: () => fetchChangelogList(500),
    staleTime: 2 * 60_000,
  });

  const internalReleases = React.useMemo(
    () => filterByTab(changelogQuery.data || [], "internal"),
    [changelogQuery.data],
  );
  const latestRelease = internalReleases[0] || null;
  const webVersion =
    latestRelease?.versi || `v${APP_CONFIG.APK_LATEST_VERSION_NAME}`;

  const moduleGroupStats = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const mod of SIDEBAR_MODULES) {
      const g = mod.group || "Lainnya";
      counts.set(g, (counts.get(g) || 0) + 1);
    }
    return MENU_GROUPS.map((g) => ({
      name: g.name,
      icon: g.icon,
      badgeClass: g.badgeClass,
      count: counts.get(g.name) || 0,
    }));
  }, []);

  const themeModeLabel =
    prefs.mode === "system"
      ? `Ikuti Sistem (${isDark ? "Gelap" : "Terang"})`
      : isDark
        ? "Gelap"
        : "Terang";

  async function handleCheckUpdate() {
    if (checkingUpdate) return;
    if (!import.meta.env.PROD) {
      toast.info("Cek pembaruan Service Worker hanya aktif di build produksi.");
      return;
    }
    if (!("serviceWorker" in navigator)) {
      toast.info("Browser ini tidak mendukung Service Worker.");
      return;
    }
    setCheckingUpdate(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        setSwStatus("unregistered");
        toast.info("Service Worker belum terdaftar di perangkat ini.");
        return;
      }
      if (reg.waiting) {
        setSwStatus("update-ready");
        toast.success("Pembaruan baru sudah siap — klik tombol Refresh di pojok kanan atas.");
        return;
      }
      await reg.update();
      await new Promise((r) => window.setTimeout(r, 450));
      if (reg.waiting || reg.installing) {
        setSwStatus("update-ready");
        toast.success("Pembaruan baru terdeteksi! Tunggu notifikasi Refresh di pojok kanan atas.");
      } else {
        setSwStatus("active");
        toast.success(`Sudah di versi terbaru (${webVersion}).`);
      }
    } catch {
      toast.error("Gagal memeriksa pembaruan. Coba cek koneksi internet.");
    } finally {
      setCheckingUpdate(false);
    }
  }

  async function handleCopyDiagnostic() {
    const lines = [
      "OSIS TARPAN ONE — Info Aplikasi",
      `Versi Web: ${webVersion}${latestRelease?.tanggal ? ` (${formatTanggalIndo(latestRelease.tanggal)})` : ""}`,
      `Versi APK Terbaru: v${APP_CONFIG.APK_LATEST_VERSION_NAME} (Build #${APP_CONFIG.APK_LATEST_VERSION_CODE})`,
      ...(runtimeMode === "twa"
        ? [`Build APK Terpasang: ${installedApkCode ? `#${installedApkCode}` : "Versi lama"}`]
        : []),
      `Mode: ${RUNTIME_LABEL[runtimeMode]}`,
      `Package ID: ${APP_PACKAGE_ID}`,
      `Browser / OS: ${browser} · ${os}`,
      `Resolusi: ${viewport}`,
      `Koneksi: ${online ? "Online" : "Offline"}`,
      `Service Worker: ${SW_STATUS_LABEL[swStatus]}`,
      `Notifikasi Push: ${PUSH_LABEL[pushState]}`,
      `Tema: ${activePreset.name} · ${themeModeLabel}`,
      `URL: ${window.location.origin}`,
    ];
    try {
      await copyText(lines.join("\n"));
      setCopied(true);
      toast.success("Info aplikasi disalin ke clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin info ke clipboard.");
    }
  }

  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-4 sm:space-y-5 pb-6">
      {/* 1. Hero Identitas Aplikasi */}
      <section className="osis-hero-surface">
        <div className="osis-stripe" aria-hidden="true" />
        <div className="flex flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center min-w-0 flex-1">
            <div className="flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-[22px] border-[3px] border-[var(--bd)] bg-white p-2 shadow-[4px_4px_0_var(--sh)]">
              <img
                src="/icons/icon-192.png"
                alt="Logo OSIS TARPAN ONE"
                className="h-full w-full object-contain select-none"
                draggable={false}
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
                SMK Taruna Harapan 1 Cipatat
              </div>
              <h2 className="text-2xl sm:text-3xl font-black leading-[1.1] tracking-[-0.03em] text-[var(--ink)]">
                OSIS TARPAN ONE
              </h2>
              <p className="max-w-[60ch] text-xs sm:text-[13.5px] font-semibold leading-relaxed text-[var(--gray)]">
                Aplikasi internal operasional pengurus OSIS untuk mengelola
                kalender, agenda, absensi, keuangan, notulensi, dokumen, program
                kerja, hingga rekrutmen dalam satu tempat.
              </p>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <Badge className="bg-[var(--yellow)] text-[var(--on-yellow)] border-[var(--bd)]">
                  Web {webVersion}
                </Badge>
                <Badge variant="outline" className="bg-[var(--paper)]">
                  APK v{APP_CONFIG.APK_LATEST_VERSION_NAME}
                </Badge>
                <Badge variant="outline" className="bg-[var(--paper)]">
                  {RUNTIME_LABEL[runtimeMode]}
                </Badge>
                {angkatanAktifObj?.nama && (
                  <Badge variant="outline" className="bg-[var(--paper)]">
                    {angkatanAktifObj.nama}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="yellow"
              size="sm"
              disabled={checkingUpdate}
              onClick={() => void handleCheckUpdate()}
              className="h-10 px-3.5 text-xs font-black"
            >
              {checkingUpdate ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
              ) : (
                <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
              )}
              <span>{checkingUpdate ? "Memeriksa..." : "Cek Pembaruan"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyDiagnostic()}
              className="h-10 px-3.5 text-xs font-black"
            >
              {copied ? (
                <Check className="h-4 w-4 text-[var(--green)]" strokeWidth={2.6} />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={2.5} />
              )}
              <span>{copied ? "Tersalin" : "Salin Info"}</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 2. Ringkasan Versi & Modul */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
        <OsisStatCard
          label="Versi Web"
          value={webVersion}
          sub={
            latestRelease?.tanggal
              ? formatTanggalIndo(latestRelease.tanggal)
              : "Rilis internal aktif"
          }
          icon={Sparkles}
          tone="yellow"
          to="/changelog"
        />
        <OsisStatCard
          label="APK Android"
          value={`v${APP_CONFIG.APK_LATEST_VERSION_NAME}`}
          sub={
            apkUpdateReady
              ? "Pembaruan APK tersedia"
              : `Build #${APP_CONFIG.APK_LATEST_VERSION_CODE}`
          }
          icon={Smartphone}
          tone={apkUpdateReady ? "red" : "green"}
          surface={apkUpdateReady ? "amber" : "default"}
        />
        <OsisStatCard
          label="Total Rilis"
          value={
            changelogQuery.isPending
              ? "-"
              : internalReleases.length.toLocaleString("id-ID")
          }
          sub="Riwayat changelog internal"
          icon={History}
          tone="blue"
          to="/changelog"
        />
        <OsisStatCard
          label="Modul Internal"
          value={SIDEBAR_MODULES.length}
          sub={`${MENU_GROUPS.length} kelompok menu`}
          icon={Layers}
          tone="purple"
        />
      </div>

      {/* 3. Konten Utama 2 Kolom */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 items-start">
        {/* Kolom Kiri */}
        <div className="flex flex-col gap-4 sm:gap-5 lg:col-span-7 min-w-0">
          {/* Tentang Ekosistem */}
          <OsisPanel
            title="Tentang Aplikasi"
            subtitle="Satu platform untuk publik & operasional internal"
            icon={Info}
            iconTone="yellow"
          >
            <div className="space-y-4">
              <p className="text-[13px] font-semibold leading-relaxed text-[var(--ink)]">
                <strong>OSIS TARPAN ONE</strong> adalah ekosistem digital OSIS
                SMK Taruna Harapan 1 Cipatat yang terbagi menjadi dua aplikasi
                yang saling terhubung pada satu backend:
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 shadow-[2px_2px_0_var(--sh)]">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.05em] text-[var(--red)]">
                    <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                    <span>Portal Internal</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-extrabold text-[var(--gray)] break-all">
                    app.osistarpanone.my.id
                  </div>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--ink)]/90">
                    Ruang kerja khusus pengurus aktif (web PWA &amp; APK
                    Android) untuk administrasi, kas, presensi, rapat, dan
                    program kerja.
                  </p>
                </div>

                <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 shadow-[2px_2px_0_var(--sh)]">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.05em] text-[var(--tone-blue-fg)]">
                    <Globe className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                    <span>Situs Publik</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-extrabold text-[var(--gray)] break-all">
                    osistarpanone.my.id
                  </div>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--ink)]/90">
                    Profil resmi OSIS untuk siswa &amp; masyarakat: struktur
                    pengurus, sekbid, galeri, feed, arsip, informasi, dan
                    aspirasi.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-[0.07em] text-[var(--gray)]">
                  Cakupan Modul Internal
                </div>
                <div className="flex flex-wrap gap-2">
                  {moduleGroupStats.map((g) => {
                    const GIcon = g.icon;
                    return (
                      <span
                        key={g.name}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] px-2.5 py-1 text-[11px] font-extrabold shadow-[1.5px_1.5px_0_var(--sh)]",
                          g.badgeClass,
                        )}
                      >
                        <GIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                        <span>{g.name}</span>
                        <span className="tabular opacity-75">· {g.count}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </OsisPanel>

          {/* Rilis Terbaru */}
          <OsisPanel
            title="Pembaruan Terbaru"
            subtitle="Catatan rilis terbaru portal internal"
            icon={Sparkles}
            iconTone="red"
            action={
              <OsisGoPill to="/changelog">
                <History className="h-3 w-3" strokeWidth={2.6} />
                <span>Lihat Changelog</span>
              </OsisGoPill>
            }
          >
            {changelogQuery.isPending ? (
              <div className="flex items-center gap-2 py-4 text-xs font-bold text-[var(--gray)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memuat catatan rilis...</span>
              </div>
            ) : changelogQuery.isError ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-4 text-xs font-semibold text-[var(--gray)]">
                Catatan rilis belum bisa dimuat saat ini. Periksa koneksi atau
                buka halaman{" "}
                <Link
                  to="/changelog"
                  className="font-black text-[var(--red)] underline"
                >
                  Changelog
                </Link>
                .
              </div>
            ) : !latestRelease ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-4 text-xs font-semibold text-[var(--gray)]">
                Belum ada catatan rilis internal yang tercatat.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-[var(--inv-bg)] text-[var(--inv-fg)] border-[var(--bd)] font-mono">
                    {latestRelease.versi}
                  </Badge>
                  <Badge className={TIPE_BADGE_CLASS[latestRelease.tipe]}>
                    {latestRelease.tipe.toUpperCase()}
                  </Badge>
                  <span className="text-[11px] font-bold text-[var(--gray)]">
                    {formatTanggalIndo(latestRelease.tanggal)}
                  </span>
                  {latestRelease.komit && (
                    <a
                      href={`${REPO_COMMIT_BASE}${latestRelease.komit}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--bd)]"
                    >
                      <GitCommitHorizontal className="h-3 w-3" />
                      <span>{latestRelease.komit.slice(0, 7)}</span>
                    </a>
                  )}
                </div>

                <div>
                  <h4 className="text-sm sm:text-[15px] font-black leading-snug text-[var(--ink)]">
                    {latestRelease.judul}
                  </h4>
                  {latestRelease.deskripsi && (
                    <p className="mt-1 text-xs sm:text-[13px] font-semibold leading-relaxed text-[var(--gray)]">
                      {latestRelease.deskripsi}
                    </p>
                  )}
                </div>

                {latestRelease.sorotan.length > 0 && (
                  <ul className="space-y-1.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 text-xs font-semibold text-[var(--ink)]">
                    {latestRelease.sorotan.slice(0, 4).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--red)]" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </OsisPanel>

          {/* Teknologi & Kredit */}
          <OsisPanel
            title="Teknologi & Kredit"
            subtitle="Dibangun untuk operasional OSIS modern"
            icon={Code2}
            iconTone="purple"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {TECH_STACK.map((tech) => (
                  <div
                    key={tech.label}
                    className={cn(
                      "rounded-[11px] border-2 border-[var(--bd)] px-2.5 py-1.5 shadow-[1.5px_1.5px_0_var(--sh)]",
                      tech.tone,
                    )}
                  >
                    <div className="text-[11.5px] font-black leading-tight">
                      {tech.label}
                    </div>
                    <div className="text-[10px] font-bold opacity-80 leading-tight mt-0.5">
                      {tech.role}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 text-xs font-semibold leading-relaxed text-[var(--gray)] space-y-1">
                <div className="font-black text-[var(--ink)]">
                  Pengembang &amp; Pemilik Platform
                </div>
                <p>
                  Dikembangkan dan dikelola untuk{" "}
                  <strong className="text-[var(--ink)]">
                    OSIS SMK Taruna Harapan 1 Cipatat
                  </strong>{" "}
                  oleh Pengurus &amp; Tim IT OSIS.
                </p>
                <p className="text-[11px]">
                  Semua ikon antarmuka menggunakan Lucide Icons; font utama
                  menggunakan Outfit.
                </p>
              </div>
            </div>
          </OsisPanel>
        </div>

        {/* Kolom Kanan */}
        <div className="flex flex-col gap-4 sm:gap-5 lg:col-span-5 min-w-0">
          {/* Info Perangkat & Diagnostik */}
          <OsisPanel
            title="Info Perangkat & Sistem"
            subtitle="Berguna saat melapor kendala ke admin"
            icon={MonitorSmartphone}
            iconTone="blue"
          >
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <OsisKvTile
                  label="Mode Aplikasi"
                  value={RUNTIME_LABEL[runtimeMode]}
                  icon={runtimeMode === "twa" ? Smartphone : Monitor}
                  tone={runtimeMode === "twa" ? "green" : "blue"}
                />
                <OsisKvTile
                  label={
                    runtimeMode === "twa" ? "Build APK Terpasang" : "Rilis APK"
                  }
                  value={
                    runtimeMode === "twa"
                      ? installedApkCode
                        ? `Build #${installedApkCode}${apkUpdateReady ? " (Lama)" : ""}`
                        : "Versi lama"
                      : `v${APP_CONFIG.APK_LATEST_VERSION_NAME} (#${APP_CONFIG.APK_LATEST_VERSION_CODE})`
                  }
                  icon={Download}
                  tone={apkUpdateReady ? "red" : "green"}
                />
                <OsisKvTile
                  label="Browser & OS"
                  value={`${browser} · ${os}`}
                  icon={Globe}
                  tone="purple"
                />
                <OsisKvTile
                  label="Koneksi"
                  value={online ? "Online" : "Offline"}
                  icon={online ? Wifi : WifiOff}
                  tone={online ? "green" : "red"}
                />
                <OsisKvTile
                  label="Service Worker"
                  value={SW_STATUS_LABEL[swStatus]}
                  icon={RefreshCw}
                  tone={
                    swStatus === "update-ready"
                      ? "yellow"
                      : swStatus === "active"
                        ? "green"
                        : "blue"
                  }
                />
                <OsisKvTile
                  label="Notifikasi Push"
                  value={PUSH_LABEL[pushState]}
                  icon={pushState === "diblokir" ? BellOff : Bell}
                  tone={
                    pushState === "aktif"
                      ? "green"
                      : pushState === "diblokir"
                        ? "red"
                        : "yellow"
                  }
                />
                <OsisKvTile
                  label="Tema Tampilan"
                  value={`${activePreset.name} · ${themeModeLabel}`}
                  icon={Palette}
                  tone="yellow"
                />
                <OsisKvTile
                  label="Resolusi Layar"
                  value={viewport}
                  icon={MonitorSmartphone}
                  tone="ink"
                />
              </div>

              <OsisKvTile
                label="Package ID Android"
                value={
                  <span className="font-mono text-[11.5px] break-all">
                    {APP_PACKAGE_ID}
                  </span>
                }
                icon={Smartphone}
                tone="blue"
              />

              <Button
                type="button"
                variant="outline"
                onClick={() => void handleCopyDiagnostic()}
                className="w-full h-10 text-xs font-black"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-[var(--green)]" strokeWidth={2.6} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={2.5} />
                )}
                <span>
                  {copied ? "Info Sistem Disalin!" : "Salin Info Diagnostik"}
                </span>
              </Button>
            </div>
          </OsisPanel>

          {/* Tautan Penting */}
          <OsisPanel
            title="Tautan & Unduhan"
            subtitle="Akses cepat sumber daya resmi"
            icon={Link2}
            iconTone="green"
          >
            <div className="space-y-2.5">
              <AboutLinkRow
                icon={History}
                iconTone="yellow"
                title="Riwayat Pembaruan (Changelog)"
                sub="Daftar lengkap versi internal & publik"
                to="/changelog"
              />
              <AboutLinkRow
                icon={Download}
                iconTone={apkUpdateReady ? "red" : "green"}
                title={
                  apkUpdateReady
                    ? `Update APK Android v${APP_CONFIG.APK_LATEST_VERSION_NAME}`
                    : "Download APK Android"
                }
                sub={`v${APP_CONFIG.APK_LATEST_VERSION_NAME} · Build #${APP_CONFIG.APK_LATEST_VERSION_CODE} (GitHub Releases)`}
                href={APP_CONFIG.APK_DOWNLOAD_URL}
              />
              <AboutLinkRow
                icon={Globe}
                iconTone="blue"
                title="Situs Publik OSIS"
                sub={APP_CONFIG.PUBLIC_SITE_URL.replace(/^https?:\/\//, "")}
                href={APP_CONFIG.PUBLIC_SITE_URL}
              />
              <AboutLinkRow
                icon={Code2}
                iconTone="ink"
                title="Repositori Kode (GitHub)"
                sub="github.com/zammanzim/osistarpanone"
                href={REPO_URL}
              />
            </div>
          </OsisPanel>

          {/* Privasi & Keamanan */}
          <OsisPanel
            title="Privasi & Keamanan"
            subtitle="Ringkasan pengelolaan data internal"
            icon={ShieldCheck}
            iconTone="red"
          >
            <ul className="space-y-2.5 text-xs font-semibold leading-relaxed text-[var(--ink)]">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full border border-[var(--bd)] bg-[var(--yellow)]" />
                <span>
                  Akses hanya tersedia untuk akun pengurus terdaftar dengan hak
                  akses berbasis jabatan dan sekbid.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full border border-[var(--bd)] bg-[var(--green)]" />
                <span>
                  Foto, dokumen, dan bukti transaksi diunggah ke penyimpanan
                  terverifikasi Cloudflare R2.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full border border-[var(--bd)] bg-[var(--blue)]" />
                <span>
                  Preferensi tampilan, pin menu, draft formulir, dan cache cepat
                  disimpan lokal di perangkatmu agar aplikasi tetap ringan.
                </span>
              </li>
            </ul>
          </OsisPanel>
        </div>
      </div>

      {/* 4. Footer Hak Cipta */}
      <footer className="rounded-[18px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)]/70 px-4 py-4 text-center">
        <div className="text-xs font-black text-[var(--ink)]">
          © {currentYear} OSIS SMK Taruna Harapan 1 Cipatat
        </div>
        <div className="mt-1 text-[11px] font-semibold text-[var(--gray)]">
          OSIS TARPAN ONE · Portal Internal Pengurus · {webVersion}
        </div>
      </footer>
    </div>
  );
}
