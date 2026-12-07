import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { FlaskConical, RefreshCw, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat, aktivitasHeartbeat } from "@/lib/aktivitas";
import { findModuleByPath } from "@/lib/menu";
import { preloadAllActiveRoutesIdle } from "@/lib/route-preload";
import { PageRouteSkeleton } from "@/components/osis/OsisSkeleton";
import { useOsisSplitScroll } from "@/hooks/useOsisSplitScroll";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";
import { Sidebar } from "./Sidebar";

const RAIL_STORAGE_KEY = "osis_internal_sidebar_collapsed";

export function AppShell() {
  const { userAsli, simulasi, isSimulasi, clearSimulasi } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(RAIL_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Abaikan
      }
      return next;
    });
  }, []);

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

  // Split-scroll desktop 1:1 untuk halaman dengan layout 70/30 (.osis-cols)
  useOsisSplitScroll(location.pathname);

  // Presence heartbeat & catat buka halaman (skip saat Mode Uji biar tidak nyatat log atas nama user target)
  React.useEffect(() => {
    if (!userAsli || isSimulasi) return;
    const mod = findModuleByPath(location.pathname);
    const label = mod ? mod.label : "Internal OSIS";

    void aktivitasHeartbeat(label, userAsli);
    void aktivitasCatat("buka_halaman", label, "", userAsli);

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
  }, [location.pathname, userAsli, isSimulasi]);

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

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main className="osis-app-main mx-auto w-full max-w-[1280px] min-w-0 flex-1 px-3.5 pt-4 pb-36 sm:px-5 sm:pt-5 lg:pb-24">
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

          <React.Suspense fallback={<PageRouteSkeleton />}>
            <div key={location.pathname} className="osis-view-enter min-w-0">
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
    </div>
  );
}
