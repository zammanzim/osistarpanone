import * as React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { PreferencesProvider } from "@/contexts/PreferencesContext";
import { SidebarConfigProvider } from "@/contexts/SidebarConfigContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { SIDEBAR_MODULES } from "@/lib/menu";
import { purgeExpiredFormDrafts } from "@/lib/form-draft";
import {
  attachQueryCachePersistence,
  hydrateQueryCache,
} from "@/lib/query-cache";
import { LazyPages } from "@/lib/route-preload";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { OsisContextMenu } from "@/components/osis/OsisContextMenu";
import { RequireAuth, RequireSuper } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { PwaUpdateNotice } from "@/components/layout/PwaUpdateNotice";
import { ShellBootSkeleton } from "@/components/osis/OsisSkeleton";
import { ModulePlaceholderPage } from "@/pages/ModulePlaceholderPage";

const LazyLoginPage = React.lazy(() =>
  import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const LazyMigrasiPage = React.lazy(() =>
  import("@/pages/MigrasiPage").then((m) => ({ default: m.MigrasiPage })),
);
const LazyAbsenPublikPage = React.lazy(() =>
  import("@/pages/AbsenPublikPage").then((m) => ({
    default: m.AbsenPublikPage,
  })),
);
const LazyQuizPublikPage = React.lazy(() =>
  import("@/pages/QuizPublikPage").then((m) => ({
    default: m.QuizPublikPage,
  })),
);

const LIVE_PAGE_MAP: Record<string, React.ReactNode> = {
  anggota: <LazyPages.AnggotaPage />,
  informasi: <LazyPages.InformasiPage />,
  kalender: <LazyPages.KalenderPage />,
  agenda: <LazyPages.AgendaPage />,
  keuangan: <LazyPages.KeuanganPage />,
  "uang-kas": <LazyPages.UangKasPage />,
  tabungan: <LazyPages.TabunganPage />,
  absensi: <LazyPages.AbsensiPage />,
  "absensi-kegiatan": <LazyPages.AbsensiKegiatanPage />,
  "absensi-panitia": <LazyPages.AbsensiPanitiaPage />,
  "absensi-qr": <LazyPages.AbsensiQrPage />,
  notulensi: <LazyPages.NotulensiPage />,
  "program-bulanan": <LazyPages.ProgramBulananPage />,
  "program-tahunan": <LazyPages.ProgramTahunanPage />,
  poster: <LazyPages.PosterPage />,
  wawancara: <LazyPages.WawancaraPage />,
  "hasil-wawancara": <LazyPages.HasilWawancaraPage />,
  tes: <LazyPages.QuizPage />,
  users: <LazyPages.SuperAdminUsersPage />,
  logs: <LazyPages.SuperAdminLogsPage />,
  notifikasi: <LazyPages.SuperAdminNotifikasiPage />,
  changelog: <LazyPages.ChangelogPage />,
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60_000,
      gcTime: 30 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Hydrate SWR localStorage cache sebelum render pertama (0ms instant data)
hydrateQueryCache(queryClient);
attachQueryCachePersistence(queryClient);

// Bersihkan draft form kedaluwarsa (>24 jam) saat idle setelah boot
if (typeof window !== "undefined") {
  window.setTimeout(() => {
    purgeExpiredFormDrafts();
  }, 1500);
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <SidebarConfigProvider>
            <PreferencesProvider>
              <TooltipProvider delayDuration={200}>
              <BrowserRouter>
                <Routes>
                  <Route
                    path="/login"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyLoginPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/migrasi"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyMigrasiPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/absen/:kode"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyAbsenPublikPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/quiz/:kode"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyQuizPublikPage />
                      </React.Suspense>
                    }
                  />

                  <Route
                    element={
                      <RequireAuth>
                        <AppShell />
                      </RequireAuth>
                    }
                  >
                    <Route index element={<LazyPages.DashboardPage />} />
                    <Route path="profil" element={<LazyPages.ProfilPage />} />
                    <Route path="tema" element={<LazyPages.TemaPage />} />
                    <Route
                      path="akses"
                      element={
                        <RequireSuper>
                          <Navigate to="/users" replace />
                        </RequireSuper>
                      }
                    />
                    <Route path="tes" element={<Navigate to="/quiz" replace />} />

                    {SIDEBAR_MODULES.map((mod) => {
                      const page = LIVE_PAGE_MAP[mod.id] || (
                        <ModulePlaceholderPage mod={mod} />
                      );
                      return (
                        <Route
                          key={mod.id}
                          path={mod.path.slice(1)}
                          element={
                            mod.superOnly ? (
                              <RequireSuper>{page}</RequireSuper>
                            ) : (
                              page
                            )
                          }
                        />
                      );
                    })}
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                <OsisContextMenu />
              </BrowserRouter>
              <Toaster />
              <PwaUpdateNotice />
            </TooltipProvider>
          </PreferencesProvider>
          </SidebarConfigProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
