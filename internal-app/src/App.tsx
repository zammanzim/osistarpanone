import * as React from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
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
const LazyHasilWawancaraPublikPage = React.lazy(() =>
  import("@/pages/HasilWawancaraPublikPage").then((m) => ({
    default: m.HasilWawancaraPublikPage,
  })),
);
const LazyPemilihanPublikPage = React.lazy(() =>
  import("@/pages/PemilihanPublikPage").then((m) => ({
    default: m.PemilihanPublikPage,
  })),
);
const LazyNotFoundPage = React.lazy(() =>
  import("@/pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })),
);

const LIVE_PAGE_MAP: Record<string, React.ReactNode> = {
  anggota: <LazyPages.AnggotaPage />,
  rapor: <LazyPages.RaporPage />,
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
  dokumen: <LazyPages.DokumenPage />,
  inventaris: <LazyPages.InventarisPage />,
  "program-bulanan": <LazyPages.ProgramBulananPage />,
  "program-tahunan": <LazyPages.ProgramTahunanPage />,
  poster: <LazyPages.PosterPage />,
  wawancara: <LazyPages.WawancaraPage />,
  tes: <LazyPages.QuizPage />,
  pemilihan: <LazyPages.PemilihanPage />,
  users: <LazyPages.SuperAdminUsersPage />,
  logs: <LazyPages.SuperAdminLogsPage />,
  notifikasi: <LazyPages.SuperAdminNotifikasiPage />,
  changelog: <LazyPages.ChangelogPage />,
};

const MODULE_ROUTE_PATH_MAP: Record<string, string> = {
  informasi: "informasi/:id?",
  notulensi: "notulensi/:id?",
  changelog: "changelog/:versi?",
  "absensi-panitia": "absensi-panitia/:acaraId?",
  dokumen: "drive/*",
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

function ScrollToTopOnNavigate() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  React.useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document
      .querySelectorAll<HTMLElement>(".osis-main, .osis-side")
      .forEach((pane) => {
        pane.scrollTop = 0;
      });
  }, [pathname]);

  return null;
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
                <ScrollToTopOnNavigate />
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
                    path="/migrasi.html"
                    element={<Navigate to="/migrasi" replace />}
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
                    path="/hasil"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyHasilWawancaraPublikPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/hasil/:slug"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyHasilWawancaraPublikPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/hasil/:slug/buka"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyHasilWawancaraPublikPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/pilih/:kode"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyPemilihanPublikPage />
                      </React.Suspense>
                    }
                  />
                  <Route
                    path="/pilih/:kode/hasil"
                    element={
                      <React.Suspense fallback={<ShellBootSkeleton />}>
                        <LazyPemilihanPublikPage />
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
                    <Route path="about" element={<LazyPages.AboutPage />} />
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
                      const routePath =
                        MODULE_ROUTE_PATH_MAP[mod.id] ?? mod.path.slice(1);
                      return (
                        <Route
                          key={mod.id}
                          path={routePath}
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

                    {/* Clean sub-routes eksplisit agar sub-path ngawur langsung jatuh ke 404 */}
                    <Route
                      path="dokumen"
                      element={<Navigate to="/drive" replace />}
                    />
                    <Route
                      path="dokumen/view/:id"
                      element={<LazyPages.DokumenAcaraViewPage />}
                    />
                    <Route
                      path="absensi-qr/scan"
                      element={<LazyPages.AbsensiQrPage />}
                    />
                    <Route
                      path="absensi-qr/kartu"
                      element={<LazyPages.AbsensiQrPage />}
                    />
                    <Route
                      path="absensi-qr/operator/:sesiId?"
                      element={<LazyPages.AbsensiQrPage />}
                    />
                    <Route
                      path="absensi-qr/kelola/:sesiId?"
                      element={<LazyPages.AbsensiQrPage />}
                    />

                    <Route
                      path="kalender/jadwal/:id"
                      element={<LazyPages.KalenderPage />}
                    />
                    <Route
                      path="kalender/tanggal/:tgl"
                      element={<LazyPages.KalenderPage />}
                    />
                    <Route
                      path="kalender/global"
                      element={<LazyPages.KalenderPage />}
                    />
                    <Route
                      path="kalender/sekbid"
                      element={<LazyPages.KalenderPage />}
                    />

                    <Route
                      path="wawancara/calon"
                      element={<LazyPages.WawancaraPage />}
                    />
                    <Route
                      path="wawancara/hasil/:slug?"
                      element={<LazyPages.WawancaraPage />}
                    />
                    <Route
                      path="hasil-wawancara"
                      element={<Navigate to="/wawancara/hasil" replace />}
                    />
                    <Route
                      path="hasil-wawancara/*"
                      element={<Navigate to="/wawancara/hasil" replace />}
                    />
                    <Route
                      path="wawancara/pertanyaan"
                      element={<LazyPages.WawancaraPage />}
                    />
                    <Route
                      path="wawancara/sesi/:calonId"
                      element={<LazyPages.WawancaraPage />}
                    />
                    <Route
                      path="wawancara/sesi/:calonId/atur"
                      element={<LazyPages.WawancaraPage />}
                    />
                    <Route
                      path="wawancara/sesi/:calonId/hasil"
                      element={<LazyPages.WawancaraPage />}
                    />
                    <Route
                      path="wawancara/sesi/:calonId/wawancara/:soal?"
                      element={<LazyPages.WawancaraPage />}
                    />

                    {/* Clean sub-routes internal Quiz (2-3 segmen agar tidak bentrok dengan /quiz/:kode publik) */}
                    <Route
                      path="quiz/kerjakan/:id"
                      element={<LazyPages.QuizPage />}
                    />
                    <Route
                      path="quiz/hasil/:id"
                      element={<LazyPages.QuizPage />}
                    />
                    <Route
                      path="quiz/edit/:id/:tab?"
                      element={<LazyPages.QuizPage />}
                    />
                    <Route
                      path="pemilihan/edit/:id/:tab?"
                      element={<LazyPages.PemilihanPage />}
                    />
                    <Route
                      path="pemilihan/monitor/:id/:tab?"
                      element={<LazyPages.PemilihanPage />}
                    />
                    <Route
                      path="notifikasi/status"
                      element={
                        <RequireSuper>
                          <LazyPages.SuperAdminNotifikasiPage />
                        </RequireSuper>
                      }
                    />

                    {/* 404 di dalam AppShell agar Sidebar, Header & BottomNav tetap tampil */}
                    <Route path="*" element={<LazyNotFoundPage />} />
                  </Route>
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
