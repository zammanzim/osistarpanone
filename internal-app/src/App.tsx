import * as React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { SIDEBAR_MODULES } from "@/lib/menu";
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
import { LoginPage } from "@/pages/LoginPage";
import { ModulePlaceholderPage } from "@/pages/ModulePlaceholderPage";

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
  "program-bulanan": <LazyPages.ProgramBulananPage />,
  "program-tahunan": <LazyPages.ProgramTahunanPage />,
  poster: <LazyPages.PosterPage />,
  users: <LazyPages.SuperAdminUsersPage />,
  logs: <LazyPages.SuperAdminLogsPage />,
  notifikasi: <LazyPages.SuperAdminNotifikasiPage />,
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

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider delayDuration={200}>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                <Route
                  element={
                    <RequireAuth>
                      <AppShell />
                    </RequireAuth>
                  }
                >
                  <Route index element={<LazyPages.DashboardPage />} />
                  <Route path="profil" element={<LazyPages.ProfilPage />} />
                  <Route
                    path="akses"
                    element={
                      <RequireSuper>
                        <Navigate to="/users" replace />
                      </RequireSuper>
                    }
                  />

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
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
