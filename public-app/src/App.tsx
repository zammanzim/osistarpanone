import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { FirstVisitSplash } from "@/components/FirstVisitSplash";
import { PublicShell } from "@/components/PublicShell";
import { BrandStatusCard, StandalonePageSkeleton } from "@/components/PublicSkeleton";
import { PwaUpdateNotice } from "@/components/PwaUpdateNotice";
import { Toaster } from "@/components/Toaster";
import { AuthProvider } from "@/contexts/AuthContext";
import { SiteEditProvider } from "@/contexts/SiteEditContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";
import { attachQueryCachePersistence, hydrateQueryCache } from "@/lib/query-cache";
import HomePage from "@/pages/HomePage";

// HomePage eager agar beranda langsung tampil 0ms; halaman lain tetap code-split.
const PengurusPage = React.lazy(() => import("@/pages/PengurusPage"));
const SekbidPage = React.lazy(() => import("@/pages/SekbidPage"));
const GaleriPage = React.lazy(() => import("@/pages/GaleriPage"));
const FeedPage = React.lazy(() => import("@/pages/FeedPage"));
const ArsipPage = React.lazy(() => import("@/pages/ArsipPage"));
const PelantikanPage = React.lazy(() => import("@/pages/PelantikanPage"));
const AspirasiPage = React.lazy(() => import("@/pages/AspirasiPage"));
const KontakPage = React.lazy(() => import("@/pages/KontakPage"));
const MusikPage = React.lazy(() => import("@/pages/MusikPage"));
const InformasiPage = React.lazy(() => import("@/pages/InformasiPage"));
const LoginPage = React.lazy(() => import("@/pages/LoginPage"));
const ChangelogPage = React.lazy(() => import("@/pages/ChangelogPage"));
const PollingPage = React.lazy(() => import("@/pages/PollingPage"));
const PengaturanPage = React.lazy(() => import("@/pages/PengaturanPage"));

const VALID_HASH_ROUTES = new Set([
  "",
  "home",
  "pengurus",
  "sekbid",
  "galeri",
  "feed",
  "arsip",
  "pelantikan",
  "aspirasi",
  "kontak",
  "musik",
  "informasi",
  "login",
  "changelog",
  "polling",
  "hasil-wawancara",
  "pengaturan",
]);

const PAGE_TITLES: Record<string, string> = {
  "/": "OSIS TARPAN ONE — SMK Taruna Harapan 1 Cipatat",
  "/pengurus": "Pengurus OSIS — OSIS TARPAN ONE",
  "/sekbid": "Seksi Bidang — OSIS TARPAN ONE",
  "/galeri": "Galeri Kegiatan — OSIS TARPAN ONE",
  "/feed": "Feed OSIS — OSIS TARPAN ONE",
  "/arsip": "Arsip Galeri — OSIS TARPAN ONE",
  "/pelantikan": "Foto Pelantikan — OSIS TARPAN ONE",
  "/aspirasi": "Suara Tarpan (Aspirasi) — OSIS TARPAN ONE",
  "/kontak": "Kontak & Sosial Media — OSIS TARPAN ONE",
  "/musik": "Request Lagu Radio Tarpan — OSIS TARPAN ONE",
  "/informasi": "Papan Informasi — OSIS TARPAN ONE",
  "/login": "Masuk — OSIS TARPAN ONE",
  "/changelog": "Changelog Situs Publik — OSIS TARPAN ONE",
  "/polling": "Polling Waketos — OSIS TARPAN ONE",
  "/hasil-wawancara": "Hasil Wawancara Calon OSIS — OSIS TARPAN ONE",
  "/pengaturan": "Pengaturan — OSIS TARPAN ONE",
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

hydrateQueryCache(queryClient);

function StandaloneRoute({ children }: { children: React.ReactNode }) {
  return <React.Suspense fallback={<StandalonePageSkeleton />}>{children}</React.Suspense>;
}

/**
 * Bridge kompatibilitas URL hash lama (#/sekbid, #/feed?id=5, #/informasi?id=slug)
 * agar bookmark, tautan share lama, dan push notification tetap mendarat mulus.
 */
function HashRouteBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  React.useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash || "";
      if (!hash.startsWith("#/")) return;
      const raw = hash.slice(2);
      const qIdx = raw.indexOf("?");
      const seg = (qIdx >= 0 ? raw.slice(0, qIdx) : raw).replace(/^\/+|\/+$/g, "").toLowerCase();
      const query = qIdx >= 0 ? raw.slice(qIdx) : "";
      if (!VALID_HASH_ROUTES.has(seg)) return;
      const targetPath = seg === "" || seg === "home" ? "/" : `/${seg}`;
      navigate(`${targetPath}${query}`, { replace: true });
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [navigate]);

  React.useEffect(() => {
    const p = location.pathname.replace(/\/+$/, "") || "/";
    if (PAGE_TITLES[p]) {
      document.title = PAGE_TITLES[p];
    }
  }, [location.pathname]);

  return null;
}

function PreserveQueryRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

/**
 * Semua tautan lama dashboard internal (/osis, /osis/migrasi, /osis/<slug>.html)
 * dialihkan ke Portal Internal app.osistarpanone.my.id/migrasi agar public-app tetap
 * bersih khusus situs publik.
 */
function ExternalOsisMigrasiRedirect() {
  const { pathname, search, hash } = useLocation();
  const slug = pathname
    .replace(/^\/osis\/?/i, "")
    .replace(/\.html$/i, "")
    .replace(/\/+$/, "")
    .toLowerCase();

  let query = search;
  if (slug && slug !== "migrasi" && slug !== "index") {
    const sp = new URLSearchParams(search);
    if (!sp.has("from")) sp.set("from", slug);
    const qs = sp.toString();
    query = qs ? `?${qs}` : "";
  }

  const target = `${APP_CONFIG.INTERNAL_APP_URL.replace(/\/$/, "")}/migrasi${query}${hash}`;

  React.useEffect(() => {
    window.location.replace(target);
  }, [target]);

  return (
    <BrandStatusCard
      subtitle="Mengalihkan ke halaman Migrasi Portal Internal OSIS..."
      action={
        <a href={target} className="btn btn-red btn-sm">
          <i className="fa-solid fa-arrow-up-right-from-square" /> Buka Halaman Migrasi
        </a>
      }
    />
  );
}

/**
 * Pengumuman hasil wawancara publik dipindah ke Portal Internal (app.osistarpanone.my.id/hasil)
 * sejajar dengan link publik Absensi (/absen/:kode) & Quiz (/quiz/:kode).
 * Redirect ini menjaga tautan lama osistarpanone.my.id/hasil-wawancara?n=... tetap jalan.
 */
function ExternalHasilWawancaraRedirect() {
  const { search, hash } = useLocation();
  const target = `${APP_CONFIG.INTERNAL_APP_URL.replace(/\/$/, "")}/hasil${search}${hash}`;

  React.useEffect(() => {
    window.location.replace(target);
  }, [target]);

  return (
    <BrandStatusCard
      subtitle="Mengalihkan ke halaman Pengumuman Hasil Wawancara..."
      action={
        <a href={target} className="btn btn-red btn-sm">
          <i className="fa-solid fa-arrow-up-right-from-square" /> Buka Hasil Wawancara
        </a>
      }
    />
  );
}

export default function App() {
  React.useEffect(() => attachQueryCachePersistence(queryClient), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <SiteEditProvider>
            <BrowserRouter>
              <HashRouteBridge />
              <Routes>
                {/* Halaman standalone (tanpa BottomNav) */}
                <Route
                  path="/login"
                  element={
                    <StandaloneRoute>
                      <LoginPage />
                    </StandaloneRoute>
                  }
                />
                <Route
                  path="/changelog"
                  element={
                    <StandaloneRoute>
                      <ChangelogPage />
                    </StandaloneRoute>
                  }
                />
                <Route
                  path="/polling"
                  element={
                    <StandaloneRoute>
                      <PollingPage />
                    </StandaloneRoute>
                  }
                />
                <Route
                  path="/pengaturan"
                  element={
                    <StandaloneRoute>
                      <PengaturanPage />
                    </StandaloneRoute>
                  }
                />
                <Route path="/osis" element={<ExternalOsisMigrasiRedirect />} />
                <Route path="/osis/*" element={<ExternalOsisMigrasiRedirect />} />

                {/* Kompatibilitas URL .html lama & redirect Hasil Wawancara ke app.osistarpanone.my.id/hasil */}
                <Route path="/index.html" element={<PreserveQueryRedirect to="/" />} />
                <Route path="/login.html" element={<PreserveQueryRedirect to="/login" />} />
                <Route path="/changelog.html" element={<PreserveQueryRedirect to="/changelog" />} />
                <Route path="/polling.html" element={<PreserveQueryRedirect to="/polling" />} />
                <Route path="/pengaturan.html" element={<PreserveQueryRedirect to="/pengaturan" />} />
                <Route path="/hasil-wawancara" element={<ExternalHasilWawancaraRedirect />} />
                <Route path="/hasil-wawancara.html" element={<ExternalHasilWawancaraRedirect />} />

                <Route element={<PublicShell />}>
                  <Route index element={<HomePage />} />
                  <Route path="/home" element={<Navigate to="/" replace />} />
                  <Route path="/pengurus" element={<PengurusPage />} />
                  <Route path="/sekbid" element={<SekbidPage />} />
                  <Route path="/galeri" element={<GaleriPage />} />
                  <Route path="/feed" element={<FeedPage />} />
                  <Route path="/arsip" element={<ArsipPage />} />
                  <Route path="/pelantikan" element={<PelantikanPage />} />
                  <Route path="/aspirasi" element={<AspirasiPage />} />
                  <Route path="/kontak" element={<KontakPage />} />
                  <Route path="/musik" element={<MusikPage />} />
                  <Route path="/informasi" element={<InformasiPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
            <Toaster />
            <PwaUpdateNotice />
            <FirstVisitSplash />
          </SiteEditProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
