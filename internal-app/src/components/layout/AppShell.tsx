import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";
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
  const { user } = useAuth();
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
    if (!user) return;
    preloadAllActiveRoutesIdle();
  }, [user]);

  // Split-scroll desktop 1:1 untuk halaman dengan layout 70/30 (.osis-cols)
  useOsisSplitScroll(location.pathname);

  // Presence heartbeat & catat buka halaman (paritas aktivitas.js)
  React.useEffect(() => {
    if (!user) return;
    const mod = findModuleByPath(location.pathname);
    const label = mod ? mod.label : "Internal OSIS";

    void aktivitasHeartbeat(label, user);
    void aktivitasCatat("buka_halaman", label, "", user);

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void aktivitasHeartbeat(label, user);
      }
    }, 60_000);

    const onVis = () => {
      if (!document.hidden) void aktivitasHeartbeat(label, user);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [location.pathname, user]);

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
        <main className="osis-app-main mx-auto w-full max-w-[1280px] flex-1 px-3.5 pt-4 pb-36 sm:px-5 sm:pt-5 lg:pb-24">
          <React.Suspense fallback={<PageRouteSkeleton />}>
            <div key={location.pathname} className="osis-view-enter">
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
