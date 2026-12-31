import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  Eye,
  FlaskConical,
  GraduationCap,
  Home,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  Moon,
  Palette,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import {
  catatOsisVisitor,
  fetchOsisVisitorList,
  tanggalWibKey,
} from "@/api/visitor";
import { useAuth } from "@/contexts/AuthContext";
import { useSidebarConfig } from "@/contexts/SidebarConfigContext";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { THEME_PRESETS, useTheme } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";
import { getFoto } from "@/lib/r2";
import { preloadRoute } from "@/lib/route-preload";
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushSubscriptionState,
  subscribePushStateChange,
  syncExistingPushSubscription,
  type PushSubState,
} from "@/lib/push-api";
import { cn, initialsName } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const LazySimulasiDialog = React.lazy(() =>
  import("./SimulasiDialog").then((m) => ({ default: m.SimulasiDialog })),
);
const LazyVisitorPopup = React.lazy(() =>
  import("./VisitorPopup").then((m) => ({ default: m.VisitorPopup })),
);

interface HeaderProps {
  onOpenMobile: () => void;
}

const TWA_REFERRER_PREFIX = "android-app://id.my.osistarpanone.internal";
const TWA_SESSION_KEY = "osis_twa_session";

function isChromeBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  // Jangan pakai localStorage (isRunningInAndroidApk) karena TWA & Chrome
  // Android berbagi localStorage yang sama -> tab Chrome biasa ikut ketutup.
  try {
    const hash = window.location.hash || "";
    const fromTwa =
      document.referrer?.startsWith(TWA_REFERRER_PREFIX) ||
      hash.includes("fcm_token=") ||
      hash.includes("apk_v=");
    if (fromTwa) {
      sessionStorage.setItem(TWA_SESSION_KEY, "1");
      return false;
    }
    if (sessionStorage.getItem(TWA_SESSION_KEY) === "1") return false;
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
  if (isStandalone) return false;
  if (Boolean((navigator as Navigator & { brave?: unknown }).brave)) {
    return false;
  }
  const ua = navigator.userAgent || "";
  if (!/Chrome\/|CriOS\//i.test(ua)) return false;
  if (
    /Edg\/|EdgA\/|EdgiOS\/|OPR\/|Opera|SamsungBrowser|UCBrowser|DuckDuckGo|; wv\)/i.test(
      ua,
    )
  ) {
    return false;
  }
  return true;
}

/**
 * Header Internal OSIS 1:1 (paritas osis/*.html + osis-header.js + osis-visitor.js):
 * - Mobile (<1024px): Hamburger + Brand (logo + modul) | kanan: User Chip kuning + Titik-Tiga
 * - Desktop (>=1024px, tinggi 76.4px): Ikon merah + Judul halaman | kanan: Visitor Pill + Beranda + User Chip kuning + Titik-Tiga
 * - Titik-Tiga (rotate 90deg + cascade stagger): Angkatan Switcher, (HP: Beranda & Visitor), Mode Gelap toggle, (Super: Mode Uji OSIS toggle), Keluar
 */
export function Header({ onOpenMobile }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, prefs, setTheme } = useTheme();
  const activePreset =
    THEME_PRESETS.find((p) => p.id === prefs.preset) || THEME_PRESETS[0];
  const showDownloadApk = React.useMemo(() => isChromeBrowser(), []);
  const {
    user,
    userAsli,
    angkatanList,
    angkatanAktif,
    angkatanAktifObj,
    isLintasAngkatan,
    isSuperAsli,
    simulasi,
    isSimulasi,
    setAngkatanAktif,
    clearSimulasi,
    logout,
  } = useAuth();

  const [moreOpen, setMoreOpen] = React.useState(false);
  const [visitorOpen, setVisitorOpen] = React.useState(false);
  const [visitorMounted, setVisitorMounted] = React.useState(false);
  const [simDialogOpen, setSimDialogOpen] = React.useState(false);
  const [simMounted, setSimMounted] = React.useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = React.useState(false);
  const [headerScrolled, setHeaderScrolled] = React.useState(false);
  const logoutConfirmRef = React.useRef<HTMLButtonElement>(null);
  const logoutCancelRef = React.useRef<HTMLButtonElement>(null);

  // Munculkan gradasi header secara halus begitu halaman di-scroll
  React.useEffect(() => {
    const sync = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const next = y > 8;
      setHeaderScrolled((prev) => (prev === next ? prev : next));
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, [location.pathname]);

  // Tombol Back HP / browser menutup menu titik-tiga
  useOverlayBackClose(moreOpen, () => setMoreOpen(false));

  // Enter & Ctrl+Enter = Ya, Keluar saat konfirmasi logout terbuka
  React.useEffect(() => {
    if (!logoutDialogOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.isComposing || e.defaultPrevented) return;
      const isCtrlEnter = e.ctrlKey || e.metaKey;
      if (
        !isCtrlEnter &&
        (document.activeElement === logoutCancelRef.current ||
          document.activeElement?.getAttribute("aria-label") === "Tutup")
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      void handleLogout();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logoutDialogOpen]);

  React.useEffect(() => {
    if (visitorOpen) setVisitorMounted(true);
  }, [visitorOpen]);

  React.useEffect(() => {
    if (simDialogOpen) setSimMounted(true);
  }, [simDialogOpen]);
  const [pushState, setPushState] = React.useState<PushSubState>("mati");
  const [pushBusy, setPushBusy] = React.useState(false);
  const moreWrapRef = React.useRef<HTMLDivElement>(null);

  // Buka dialog Mode Uji dari banner di AppShell via custom event
  React.useEffect(() => {
    const onOpenSim = () => {
      if (isSuperAsli) setSimDialogOpen(true);
    };
    window.addEventListener("osis:open-simulasi", onOpenSim);
    return () => window.removeEventListener("osis:open-simulasi", onOpenSim);
  }, [isSuperAsli]);

  // Sinkron status Web Push perangkat + auto-sync subscription aktif ke DB (selalu pakai userAsli)
  React.useEffect(() => {
    let alive = true;
    const refreshPush = () => {
      void getPushSubscriptionState().then((st) => {
        if (alive) setPushState(st);
      });
    };
    refreshPush();
    void syncExistingPushSubscription(userAsli);
    const unsub = subscribePushStateChange(refreshPush);
    return () => {
      alive = false;
      unsub();
    };
  }, [userAsli]);

  async function handleTogglePush(checked: boolean) {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (checked) {
        await enablePushNotifications(userAsli);
        toast.success("Notifikasi HP aktif (mode OSIS — info internal)!");
      } else {
        await disablePushNotifications();
        toast.info("Notifikasi HP dimatikan.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah notifikasi.",
      );
    } finally {
      setPushBusy(false);
    }
  }

  const { findModule } = useSidebarConfig();
  const currentMod = findModule(location.pathname);
  const isUnknownRoute = !currentMod && location.pathname !== "/";
  const PageIcon = currentMod?.icon || (isUnknownRoute ? Compass : LayoutGrid);
  const pageTitle =
    currentMod?.label || (isUnknownRoute ? "404 · Tidak Ditemukan" : "Dashboard");
  const pageSub =
    currentMod?.group || (isUnknownRoute ? "Alamat Tidak Terdaftar" : "Dashboard Khusus");

  // Catat kunjungan & muat daftar pengunjung OSIS (pakai userAsli; skip catat saat Mode Uji)
  const visitorQuery = useQuery({
    queryKey: ["osis-visitor", userAsli?.id, angkatanAktif],
    queryFn: () => fetchOsisVisitorList(userAsli!.id, angkatanAktif),
    enabled: Boolean(userAsli?.id),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  React.useEffect(() => {
    if (!userAsli?.id || isSimulasi) return;
    const slug =
      location.pathname === "/"
        ? "osis/index"
        : `osis/${location.pathname.replace(/^\/+/, "")}`;
    void catatOsisVisitor(userAsli, slug).then((recorded) => {
      if (recorded) void visitorQuery.refetch();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, userAsli?.id, isSimulasi]);

  const visitorHariIni = React.useMemo(() => {
    const rows = visitorQuery.data || [];
    const today = tanggalWibKey(Date.now());
    return rows.filter((r) => tanggalWibKey(r.last_seen) === today).length;
  }, [visitorQuery.data]);

  // Tutup dropdown titik-tiga saat klik di luar / tekan Escape / pindah route
  React.useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    if (!moreOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const tgt = e.target as Element | null;
      if (
        tgt?.closest?.(
          "[data-osis-dd-portal], [data-radix-popper-content-wrapper]",
        )
      ) {
        return;
      }
      if (
        moreWrapRef.current &&
        !moreWrapRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (
          document.querySelector(
            '[data-osis-dd-portal="open"], [data-radix-select-viewport]',
          )
        ) {
          return;
        }
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  function openVisitorModal() {
    setMoreOpen(false);
    setVisitorOpen(true);
    void visitorQuery.refetch();
  }

  async function handleLogout() {
    setLogoutDialogOpen(false);
    await logout();
    toast.success("Berhasil keluar dari portal internal.");
    navigate("/login", { replace: true });
  }

  const displayName = (user?.nama || user?.username || "Akun").trim();
  const firstName = displayName.split(/\s+/)[0] || displayName;

  // Cascade stagger delay helper (paritas osis-header.js: 0.03s + idx * 0.04s)
  const staggerStyle = (idx: number): React.CSSProperties => ({
    transitionDelay: moreOpen ? `${(0.03 + idx * 0.04).toFixed(2)}s` : "0s",
  });

  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "osis-header-scrim print:hidden",
          headerScrolled && "is-scrolled",
        )}
      />
      <header
        data-osis-header="1"
        className="osis-header print:hidden flex h-16 lg:h-[76.4px] items-center justify-between gap-2.5 px-3 sm:px-5"
      >
        {/* KIRI: Mobile = Hamburger + Brand; Desktop = Ikon Merah + Judul Halaman Besar */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobile}
            title="Menu OSIS"
            aria-label="Buka menu OSIS"
            className="grid h-10 w-10 -ml-1.5 shrink-0 place-items-center rounded-[10px] text-[var(--ink)] transition-all hover:bg-[var(--paper-2)] active:scale-90 lg:hidden cursor-pointer"
          >
            <Menu className="h-[25px] w-[25px]" strokeWidth={2.6} />
          </button>

          {/* Mobile Brand (.brand — disembunyikan di desktop seperti osis2.css) */}
          <Link
            to="/"
            className="flex items-center gap-2.5 min-w-0 lg:hidden"
          >
            <div className="h-10 w-10 sm:h-11 sm:w-11 shrink-0">
              <img
                src="/logo.png"
                alt="Logo OSIS"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <h2 className="truncate text-sm sm:text-base font-black uppercase tracking-[-0.02em] text-[var(--ink)]">
                {pageTitle}
              </h2>
              <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] text-[var(--red)]">
                {pageSub}
              </p>
            </div>
          </Link>

          {/* Desktop Page Title (.osis-top-judul — 1:1 osis2.css) */}
          <div className="hidden lg:flex items-center gap-2.5 min-w-0">
            <PageIcon
              className="h-5 w-5 shrink-0 text-[var(--red)]"
              strokeWidth={2.5}
            />
            <h1 className="truncate text-[1.45rem] font-black tracking-[-0.02em] text-[var(--ink)] leading-none">
              {pageTitle}
            </h1>
          </div>
        </div>

        {/* SLOT SEARCH TOP-NAV (diisi portal OsisSearchBar, paritas osis-header.js) */}
        <div id="osisHeaderSearchSlot" className="contents" />

        {/* KANAN (.top-nav-extra): User Trigger (Beranda & Visitor di dalam more menu) */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Simulasi indikator cepat saat aktif (tampil di mobile & desktop) */}
          {isSimulasi && (
            <button
              type="button"
              onClick={() => setSimDialogOpen(true)}
              title="Mode Uji OSIS aktif — klik untuk ganti user atau matikan"
              className="osis-top-ctrl inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--red)] px-2.5 py-1.5 text-[11px] font-black text-white shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[78px] truncate sm:max-w-[130px]">
                {simulasi?.mode === "user" && simulasi.target
                  ? simulasi.target.nama
                  : "Uji Aktif"}
              </span>
            </button>
          )}

          {/* Trigger More Menu: Unwrapped "Hai, (nama) [PP] v" */}
          <div ref={moreWrapRef} className="relative inline-flex">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              title={`${displayName} — buka menu akun & preferensi`}
              aria-label="Menu akun dan lainnya"
              aria-expanded={moreOpen}
              className={cn(
                "osis-user-trigger relative inline-flex h-11 sm:h-12 items-center gap-2 sm:gap-2.5 rounded-xl px-1.5 sm:px-2 text-[0.95rem] sm:text-[1.05rem] text-[var(--ink)] cursor-pointer",
                moreOpen && "active",
              )}
            >
              <span className="inline-flex items-baseline gap-1 min-w-0">
                <span className="font-medium text-[var(--gray)]">Hai,</span>
                <span className="max-w-[100px] sm:max-w-[155px] truncate font-extrabold text-[var(--ink)]">
                  {firstName}
                </span>
              </span>

              <span className="relative shrink-0">
                <Avatar className="h-9 w-9 sm:h-10 sm:w-10 border-2 border-[var(--bd)]">
                  {user?.foto && (
                    <AvatarImage src={getFoto(user.foto)} alt={displayName} />
                  )}
                  <AvatarFallback className="bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)]">
                    {initialsName(displayName)}
                  </AvatarFallback>
                </Avatar>
                {pushState === "mati" && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--surface)] bg-[var(--red)]"
                  />
                )}
              </span>

              <ChevronDown
                className={cn(
                  "osis-more-chev h-[18px] w-[18px] shrink-0 text-[var(--gray)]",
                  moreOpen && "open",
                )}
                strokeWidth={2.4}
              />
            </button>

            <div
              className={cn("osis-more-menu", moreOpen && "open")}
              role="menu"
              aria-hidden={!moreOpen}
            >
              {/* 0. Shortcut Profil Saya */}
              <div className="border-b-2 border-dashed border-[var(--line)] p-2">
                <button
                  type="button"
                  onMouseEnter={() => preloadRoute("/profil")}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate("/profil");
                  }}
                  style={staggerStyle(0)}
                  className="osis-more-row osis-more-item w-full text-left"
                >
                  <Avatar className="h-8 w-8 shrink-0 border-2 border-[var(--bd)]">
                    {user?.foto && (
                      <AvatarImage src={getFoto(user.foto)} alt={displayName} />
                    )}
                    <AvatarFallback className="bg-[var(--yellow)] text-[10.5px] font-black text-[var(--on-yellow)]">
                      {initialsName(displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="osis-more-copy">
                    <span className="osis-more-title">{displayName}</span>
                    <span className="osis-more-sub">
                      {user?.jabatan || "Lihat Profil Saya"}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[var(--gray)]"
                    strokeWidth={2.4}
                  />
                </button>
              </div>

              {/* 1. Scope Angkatan */}
              <div className="osis-more-head">
                <div className="osis-more-sec-lbl">
                  <span className="inline-flex items-center gap-1.5">
                    {isLintasAngkatan ? (
                      <Layers className="h-3 w-3 text-[var(--red)]" strokeWidth={2.6} />
                    ) : (
                      <GraduationCap className="h-3 w-3 text-[var(--red)]" strokeWidth={2.6} />
                    )}
                    <span>
                      {isLintasAngkatan ? "Angkatan Aktif" : "Angkatan"}
                    </span>
                  </span>
                  {!isLintasAngkatan && (
                    <span className="osis-more-lock-pill">
                      <Lock className="h-2.5 w-2.5" strokeWidth={2.6} />
                      Terkunci
                    </span>
                  )}
                </div>

                {isLintasAngkatan && angkatanList.length > 0 ? (
                  <OsisDropdown
                    ariaLabel="Pilih angkatan"
                    title="Ganti angkatan aktif"
                    variant="yellow"
                    size="sm"
                    value={angkatanAktif ? String(angkatanAktif) : ""}
                    options={angkatanList.map((a) => ({
                      value: String(a.id),
                      label: `${a.nama}${a.aktif === false ? " (Arsip)" : ""}`,
                    }))}
                    onChange={(val) => {
                      const id = Number(val || 0);
                      if (!id || id === angkatanAktif) return;
                      setAngkatanAktif(id);
                      const picked = angkatanList.find(
                        (x) => Number(x.id) === id,
                      );
                      toast.info(
                        `Scope dialihkan ke ${picked?.nama || "Angkatan " + id}`,
                      );
                      setMoreOpen(false);
                    }}
                  />
                ) : (
                  <div
                    title="Angkatan terkunci ke akunmu"
                    className="osis-more-ang-locked"
                  >
                    <GraduationCap
                      className="h-3.5 w-3.5 shrink-0 text-[var(--red)]"
                      strokeWidth={2.5}
                    />
                    <span className="truncate">
                      {angkatanAktifObj?.nama || user?.angkatan || "OSIS"}
                    </span>
                  </div>
                )}
              </div>

              {/* 2. Quick Tiles (Mobile & Desktop): Beranda & Visitor */}
              <div className="osis-more-quick">
                <a
                  href={APP_CONFIG.PUBLIC_SITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setMoreOpen(false)}
                  style={staggerStyle(0)}
                  className="osis-more-tile osis-more-item"
                >
                  <span className="osis-more-tile-top">
                    <span className="osis-more-ico tone-blue">
                      <Home className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <ExternalLink
                      className="h-3 w-3 text-[var(--gray)]"
                      strokeWidth={2.4}
                    />
                  </span>
                  <span className="osis-more-tile-title">Beranda</span>
                  <span className="osis-more-tile-sub">Web publik</span>
                </a>

                <button
                  type="button"
                  onClick={openVisitorModal}
                  style={staggerStyle(1)}
                  className="osis-more-tile osis-more-item"
                >
                  <span className="osis-more-tile-top">
                    <span className="osis-more-ico tone-red">
                      <Eye className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <b className="osis-more-tile-num tabular">
                      {visitorQuery.isPending
                        ? "-"
                        : visitorHariIni.toLocaleString("id-ID")}
                    </b>
                  </span>
                  <span className="osis-more-tile-title">Visitor</span>
                  <span className="osis-more-tile-sub">Hari ini</span>
                </button>
              </div>

              {/* 3. Preferensi (Toggle bersih tanpa dibungkus) */}
              <div className="osis-more-sec">
                <div className="osis-more-sec-lbl px-1.5 pb-1">Preferensi</div>

                {pushState !== "tak-dukung" && (
                  <label
                    style={staggerStyle(2)}
                    title={
                      pushState === "diblokir"
                        ? "Izin notifikasi diblokir di Pengaturan HP/browser"
                        : "Terima notifikasi push di perangkat ini"
                    }
                    className={cn(
                      "osis-more-row osis-more-item",
                      pushBusy && "opacity-65",
                      pushState === "diblokir" && "is-disabled",
                    )}
                  >
                    <span
                      className={cn(
                        "osis-more-ico",
                        pushState === "aktif"
                          ? "tone-green"
                          : pushState === "diblokir"
                            ? "tone-muted"
                            : "tone-red",
                      )}
                    >
                      {pushState === "diblokir" ? (
                        <BellOff className="h-3.5 w-3.5" strokeWidth={2.5} />
                      ) : (
                        <Bell className="h-3.5 w-3.5" strokeWidth={2.5} />
                      )}
                    </span>
                    <span className="osis-more-copy">
                      <span className="osis-more-title">
                        {pushState === "diblokir"
                          ? "Notif Diblokir"
                          : "Notifikasi HP"}
                      </span>
                      <span
                        className={cn(
                          "osis-more-sub",
                          pushState === "aktif" && "is-on",
                        )}
                      >
                        {pushState === "aktif"
                          ? "Aktif di perangkat ini"
                          : pushState === "diblokir"
                            ? "Izinkan di browser"
                            : "Belum diaktifkan"}
                      </span>
                    </span>
                    <span className="osis-switch">
                      <input
                        type="checkbox"
                        checked={pushState === "aktif"}
                        disabled={pushBusy || pushState === "diblokir"}
                        onChange={(e) =>
                          void handleTogglePush(e.target.checked)
                        }
                      />
                      <span className="osis-switch-track" />
                    </span>
                  </label>
                )}

                <label
                  style={staggerStyle(3)}
                  className="osis-more-row osis-more-item"
                >
                  <span
                    className={cn(
                      "osis-more-ico",
                      isDark ? "tone-purple" : "tone-amber",
                    )}
                  >
                    {isDark ? (
                      <Moon className="h-3.5 w-3.5" strokeWidth={2.5} />
                    ) : (
                      <Sun className="h-3.5 w-3.5" strokeWidth={2.5} />
                    )}
                  </span>
                  <span className="osis-more-copy">
                    <span className="osis-more-title">Mode Gelap</span>
                    <span className="osis-more-sub">
                      {isDark ? "Tema gelap aktif" : "Tema terang"}
                    </span>
                  </span>
                  <span className="osis-switch">
                    <input
                      type="checkbox"
                      checked={isDark}
                      onChange={(e) =>
                        setTheme(e.target.checked ? "dark" : "light")
                      }
                    />
                    <span className="osis-switch-track" />
                  </span>
                </label>

                <button
                  type="button"
                  style={staggerStyle(4)}
                  onMouseEnter={() => preloadRoute("/tema")}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate("/tema");
                  }}
                  className="osis-more-row osis-more-item w-full text-left"
                >
                  <span className="osis-more-ico tone-amber">
                    <Palette className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <span className="osis-more-copy">
                    <span className="osis-more-title">Tema &amp; Tampilan</span>
                    <span className="osis-more-sub">
                      {activePreset.name} ·{" "}
                      {prefs.mode === "system"
                        ? "Sistem"
                        : isDark
                          ? "Gelap"
                          : "Terang"}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[var(--gray)]"
                    strokeWidth={2.4}
                  />
                </button>

                {showDownloadApk && (
                  <a
                    href={APP_CONFIG.APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMoreOpen(false)}
                    style={staggerStyle(5)}
                    className="osis-more-row osis-more-item w-full text-left"
                  >
                    <span className="osis-more-ico tone-green">
                      <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <span className="osis-more-copy">
                      <span className="osis-more-title">Download Aplikasi</span>
                      <span className="osis-more-sub">
                        APK Android · v{APP_CONFIG.APK_LATEST_VERSION_NAME}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[var(--gray)]"
                      strokeWidth={2.4}
                    />
                  </a>
                )}

                <button
                  type="button"
                  style={staggerStyle(showDownloadApk ? 6 : 5)}
                  onMouseEnter={() => preloadRoute("/about")}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate("/about");
                  }}
                  className="osis-more-row osis-more-item w-full text-left"
                >
                  <span className="osis-more-ico tone-blue">
                    <Info className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <span className="osis-more-copy">
                    <span className="osis-more-title">Tentang Aplikasi</span>
                    <span className="osis-more-sub">
                      Versi, sistem &amp; info OSIS TARPAN ONE
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[var(--gray)]"
                    strokeWidth={2.4}
                  />
                </button>

                {isSuperAsli && (
                  <label
                    style={staggerStyle(showDownloadApk ? 7 : 6)}
                    title="Uji tampilan sebagai pengurus OSIS biasa"
                    className="osis-more-row osis-more-item"
                  >
                    <span
                      className={cn(
                        "osis-more-ico",
                        isSimulasi ? "tone-red" : "tone-purple",
                      )}
                    >
                      <FlaskConical className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <span className="osis-more-copy">
                      <span className="osis-more-title">Mode Uji OSIS</span>
                      <span
                        className={cn(
                          "osis-more-sub",
                          isSimulasi && "is-alert",
                        )}
                      >
                        {isSimulasi
                          ? simulasi?.mode === "user" && simulasi.target
                            ? `Sbg ${simulasi.target.nama}`
                            : "Simulasi sedang aktif"
                          : "Masuk sbg akun lain"}
                      </span>
                    </span>
                    <span className="osis-switch">
                      <input
                        type="checkbox"
                        checked={isSimulasi}
                        onChange={(e) => {
                          setMoreOpen(false);
                          if (e.target.checked) {
                            setSimDialogOpen(true);
                          } else {
                            clearSimulasi();
                            toast.info("Mode Uji OSIS dimatikan.");
                          }
                        }}
                      />
                      <span className="osis-switch-track" />
                    </span>
                  </label>
                )}
              </div>

              {/* 4. Footer Keluar */}
              <div className="osis-more-foot">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setLogoutDialogOpen(true);
                  }}
                  style={staggerStyle(
                    6 + (showDownloadApk ? 1 : 0) + (isSuperAsli ? 1 : 0),
                  )}
                  className="osis-more-logout osis-more-item"
                >
                  <span className="osis-more-ico tone-red">
                    <LogOut className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <span className="osis-more-copy">
                    <span className="osis-more-title">Keluar</span>
                    <span className="osis-more-sub">Akhiri sesi di perangkat ini</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Popup Pengunjung OSIS — lazy-loaded saat pertama dibuka */}
      {(visitorMounted || visitorOpen) && (
        <React.Suspense fallback={null}>
          <LazyVisitorPopup
            open={visitorOpen}
            onOpenChange={setVisitorOpen}
            rows={visitorQuery.data || []}
            isLoading={visitorQuery.isPending}
            isRefreshing={visitorQuery.isFetching}
            onRefresh={() => void visitorQuery.refetch()}
            currentUserId={userAsli?.id}
            angkatanLabel={angkatanAktifObj?.nama}
          />
        </React.Suspense>
      )}

      {/* Simulasi Pengurus Dialog (Super Admin) — lazy-loaded saat pertama dibuka */}
      {(simMounted || simDialogOpen) && (
        <React.Suspense fallback={null}>
          <LazySimulasiDialog
            open={simDialogOpen}
            onOpenChange={setSimDialogOpen}
          />
        </React.Suspense>
      )}

      {/* Konfirmasi Logout */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent
          className="max-w-md"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            logoutConfirmRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Keluar dari Portal Internal?</DialogTitle>
            <DialogDescription>
              Sesi login akun{" "}
              <strong>{userAsli?.nama || userAsli?.username}</strong> akan
              diakhiri di perangkat ini.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              ref={logoutCancelRef}
              type="button"
              variant="outline"
              onClick={() => setLogoutDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              ref={logoutConfirmRef}
              type="button"
              variant="destructive"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              Ya, Keluar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
