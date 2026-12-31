import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";
import {
  Download,
  FlaskConical,
  RefreshCw,
  ShieldOff,
  Smartphone,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useSidebarConfig } from "@/contexts/SidebarConfigContext";
import { aktivitasCatat, aktivitasHeartbeat } from "@/lib/aktivitas";
import {
  dismissApkUpdate,
  hasApkUpdateAvailable,
  isApkUpdateDismissed,
} from "@/lib/apk-update";
import { APP_CONFIG } from "@/lib/config";
import { preloadAllActiveRoutesIdle } from "@/lib/route-preload";
import { PageRouteSkeleton } from "@/components/osis/OsisSkeleton";
import { useOsisSplitScroll } from "@/hooks/useOsisSplitScroll";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";
import { NotifPermissionModal } from "./NotifPermissionModal";
import { Sidebar } from "./Sidebar";

export function AppShell() {
  const { user, userAsli, simulasi, isSimulasi, clearSimulasi } = useAuth();
  const { sidebar, setSidebarPrefs } = usePreferences();
  const { findModule } = useSidebarConfig();
  const location = useLocation();
  const pageRef = React.useRef<HTMLDivElement>(null);
  const lastPathRef = React.useRef(location.pathname);
  const pageKey = `${user?.id ?? 0}:${isSimulasi ? simulasi?.mode || "sim" : "real"}`;
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [apkBannerOpen, setApkBannerOpen] = React.useState(
    () => hasApkUpdateAvailable() && !isApkUpdateDismissed(),
  );
  const collapsed = Boolean(sidebar.collapsed);

  const handleToggleCollapse = React.useCallback(() => {
    setSidebarPrefs({ collapsed: !collapsed });
  }, [collapsed, setSidebarPrefs]);

  const handleCloseMobile = React.useCallback(() => {
    setMobileOpen(false);
  }, []);

  const handleToggleMobile = React.useCallback(() => {
    setMobileOpen((prev) => !prev);
  }, []);

  // Diam-diam preload seluruh 15 chunk halaman aktif saat browser idle
  React.useEffect(() => {
    if (!userAsli) return;
    preloadAllActiveRoutesIdle();
  }, [userAsli]);

  // Base module path agar perpindahan sub-route (/absensi-qr/scan <-> /absensi-qr/kartu)
  // tidak me-remount halaman atau spam heartbeat log
  const activeMod = findModule(location.pathname);
  const activeModKey = activeMod?.path || location.pathname;

  // Split-scroll desktop 1:1 untuk halaman dengan layout 70/30 (.osis-cols)
  useOsisSplitScroll(location.pathname);

  // Stagger reveal konten tiap pindah halaman (restart animasi tanpa remount).
  React.useLayoutEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    // Ganti tab di dalam editor Quiz (/quiz/edit/:id/:tab) dan hub Wawancara
    // tidak perlu replay animasi satu halaman penuh.
    const animPath = location.pathname
      .replace(/^(\/quiz\/edit\/\d+)\/(?:soal|jawaban|pengaturan)$/, "$1")
      .replace(/^\/wawancara\/(?:calon|hasil|pertanyaan)$/, "/wawancara")
      .replace(/^\/(?:drive|dokumen)(?:\/.*)?$/, "/drive");
    const pathChanged = lastPathRef.current !== animPath;
    lastPathRef.current = animPath;
    if (!pathChanged) return;
    el.classList.remove("is-enter");
    void el.offsetWidth;
    el.classList.add("is-enter");
  }, [location.pathname]);

  // Lepas class setelah animasi selesai supaya konten yang muncul belakangan tidak ikut beranimasi.
  React.useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => el.classList.remove("is-enter"), 1000);
    return () => window.clearTimeout(timer);
  }, [location.pathname, pageKey]);

  // Presence heartbeat & catat buka halaman (skip saat Mode Uji biar tidak nyatat log atas nama user target)
  React.useEffect(() => {
    if (!userAsli || isSimulasi) return;
    const mod = findModule(activeModKey);
    const label = mod ? mod.label : "Internal OSIS";

    void aktivitasHeartbeat(label, userAsli);
    void aktivitasCatat("buka_halaman", label, mod?.id || "", userAsli);

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void aktivitasHeartbeat(label, userAsli);
      }
    }, 60_000);

    const onVis = () => {
      if (!document.hidden) void aktivitasHeartbeat(label, userAsli);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [activeModKey, userAsli, isSimulasi, findModule]);

  return (
    <div className="flex min-h-screen text-[var(--ink)]">
      <div className="print:hidden">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={handleCloseMobile}
        />
      </div>

      <div className="osis-app-shell-main flex min-w-0 flex-1 flex-col">
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main className="osis-app-main mx-auto w-full max-w-[1280px] min-w-0 flex-1 px-3.5 pt-4 pb-28 sm:px-5 sm:pt-5 lg:pb-24">
          {/* Banner permanen saat Mode Uji OSIS aktif (Mobile & Desktop) */}
          {isSimulasi && simulasi && (
            <div
              role="status"
              className="mb-4 flex flex-col gap-2.5 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] px-3.5 py-2.5 text-[var(--ink)] shadow-[4px_4px_0_var(--red)] sm:flex-row sm:items-center sm:justify-between sm:px-4 print:hidden"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]">
                  <FlaskConical className="h-4 w-4" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-[13px] font-black leading-snug text-[var(--tone-red-fg)]">
                    <span>
                      {simulasi.mode === "user" && simulasi.target
                        ? `Mode Uji: ${simulasi.target.nama}`
                        : simulasi.mode === "custom"
                          ? `Mode Uji Custom (${simulasi.halaman.length} modul)`
                          : "Mode Uji: Pengurus Read-Only"}
                    </span>
                    {simulasi.mode === "user" && simulasi.target && (
                      <span className="font-bold text-[var(--ink)]/80">
                        @{simulasi.target.username}
                        {simulasi.target.jabatan
                          ? ` · ${simulasi.target.jabatan}`
                          : ""}
                        {simulasi.target.sekbid_nama
                          ? ` · ${simulasi.target.sekbid_nama}`
                          : ""}
                        {simulasi.target.angkatan
                          ? ` · ${simulasi.target.angkatan}`
                          : ""}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-[var(--gray)]">
                    Tampilan, menu &amp; guard halaman ikut akun ini (log aktivitas tidak dicatat; sesi DB tetap Super Admin).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent("osis:open-simulasi"))
                  }
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 py-1.5 text-xs font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span>Ganti User</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearSimulasi();
                    toast.success("Kembali ke akun Super Admin.");
                  }}
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-1.5 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-transform hover:bg-[var(--red)] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
                >
                  <ShieldOff className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span>Keluar Uji</span>
                </button>
              </div>
            </div>
          )}

          {/* Banner update APK Android (hanya muncul di dalam APK versi lama) */}
          {apkBannerOpen && (
            <div
              role="status"
              className="mb-4 flex flex-col gap-2.5 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3.5 py-2.5 text-[var(--ink)] shadow-[4px_4px_0_var(--sh)] sm:flex-row sm:items-center sm:justify-between sm:px-4 print:hidden"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                  <Smartphone className="h-4 w-4" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-black leading-snug text-[var(--ink)]">
                    Update Aplikasi Android v{APP_CONFIG.APK_LATEST_VERSION_NAME} tersedia!
                  </p>
                  <p className="text-[11px] font-semibold text-[var(--gray)]">
                    {APP_CONFIG.APK_RELEASE_NOTES}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={APP_CONFIG.APK_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--red)] px-3 py-1.5 text-xs font-black text-white shadow-[2px_2px_0_var(--sh)] transition-transform hover:brightness-110 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span>Download &amp; Update</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    dismissApkUpdate();
                    setApkBannerOpen(false);
                  }}
                  aria-label="Tutup pengingat update APK"
                  className="inline-flex items-center justify-center gap-1 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-transform hover:bg-[var(--paper-2)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span>Nanti</span>
                </button>
              </div>
            </div>
          )}

          <React.Suspense fallback={<PageRouteSkeleton />}>
            <div
              key={pageKey}
              ref={pageRef}
              className="osis-page-stagger is-enter min-w-0"
            >
              <Outlet />
            </div>
          </React.Suspense>
        </main>
      </div>

      <MobileBottomNav
        mobileOpen={mobileOpen}
        onToggleMenu={handleToggleMobile}
        onCloseMenu={handleCloseMobile}
      />

      <NotifPermissionModal />
    </div>
  );
}
