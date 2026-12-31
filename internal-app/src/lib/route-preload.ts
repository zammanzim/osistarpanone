import * as React from "react";

type LazyLoader = () => Promise<{ default: React.ComponentType }>;

const loaders = {
  "/": () =>
    import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
  "/profil": () =>
    import("@/pages/ProfilPage").then((m) => ({ default: m.ProfilPage })),
  "/tema": () =>
    import("@/pages/TemaPage").then((m) => ({ default: m.TemaPage })),
  "/about": () =>
    import("@/pages/AboutPage").then((m) => ({ default: m.AboutPage })),
  "/anggota": () =>
    import("@/pages/AnggotaPage").then((m) => ({ default: m.AnggotaPage })),
  "/rapor": () =>
    import("@/pages/RaporPage").then((m) => ({ default: m.RaporPage })),
  "/informasi": () =>
    import("@/pages/InformasiPage").then((m) => ({ default: m.InformasiPage })),
  "/kalender": () =>
    import("@/pages/KalenderPage").then((m) => ({ default: m.KalenderPage })),
  "/agenda": () =>
    import("@/pages/AgendaPage").then((m) => ({ default: m.AgendaPage })),
  "/keuangan": () =>
    import("@/pages/KeuanganPage").then((m) => ({ default: m.KeuanganPage })),
  "/uang-kas": () =>
    import("@/pages/UangKasPage").then((m) => ({ default: m.UangKasPage })),
  "/tabungan": () =>
    import("@/pages/TabunganPage").then((m) => ({ default: m.TabunganPage })),
  "/absensi": () =>
    import("@/pages/AbsensiPage").then((m) => ({ default: m.AbsensiPage })),
  "/absensi-kegiatan": () =>
    import("@/pages/AbsensiKegiatanPage").then((m) => ({
      default: m.AbsensiKegiatanPage,
    })),
  "/absensi-panitia": () =>
    import("@/pages/AbsensiPanitiaPage").then((m) => ({
      default: m.AbsensiPanitiaPage,
    })),
  "/absensi-qr": () =>
    import("@/pages/AbsensiQrPage").then((m) => ({
      default: m.AbsensiQrPage,
    })),
  "/program-bulanan": () =>
    import("@/pages/ProgramBulananPage").then((m) => ({
      default: m.ProgramBulananPage,
    })),
  "/program-tahunan": () =>
    import("@/pages/ProgramTahunanPage").then((m) => ({
      default: m.ProgramTahunanPage,
    })),
  "/poster": () =>
    import("@/pages/PosterPage").then((m) => ({ default: m.PosterPage })),
  "/notulensi": () =>
    import("@/pages/NotulensiPage").then((m) => ({ default: m.NotulensiPage })),
  "/drive": () =>
    import("@/pages/DokumenPage").then((m) => ({ default: m.DokumenPage })),
  "/inventaris": () =>
    import("@/pages/InventarisPage").then((m) => ({
      default: m.InventarisPage,
    })),
  "/dokumen/view": () =>
    import("@/pages/DokumenAcaraViewPage").then((m) => ({
      default: m.DokumenAcaraViewPage,
    })),
  "/wawancara": () =>
    import("@/pages/WawancaraPage").then((m) => ({ default: m.WawancaraPage })),
  "/quiz": () =>
    import("@/pages/QuizPage").then((m) => ({ default: m.QuizPage })),
  "/pemilihan": () =>
    import("@/pages/PemilihanPage").then((m) => ({
      default: m.PemilihanPage,
    })),
  "/users": () =>
    import("@/pages/SuperAdminUsersPage").then((m) => ({
      default: m.SuperAdminUsersPage,
    })),
  "/logs": () =>
    import("@/pages/SuperAdminLogsPage").then((m) => ({
      default: m.SuperAdminLogsPage,
    })),
  "/notifikasi": () =>
    import("@/pages/SuperAdminNotifikasiPage").then((m) => ({
      default: m.SuperAdminNotifikasiPage,
    })),
  "/changelog": () =>
    import("@/pages/ChangelogPage").then((m) => ({
      default: m.ChangelogPage,
    })),
} satisfies Record<string, LazyLoader>;

export type ActiveRoutePath = keyof typeof loaders;

export const LazyPages = {
  DashboardPage: React.lazy(loaders["/"]),
  ProfilPage: React.lazy(loaders["/profil"]),
  TemaPage: React.lazy(loaders["/tema"]),
  AboutPage: React.lazy(loaders["/about"]),
  AnggotaPage: React.lazy(loaders["/anggota"]),
  RaporPage: React.lazy(loaders["/rapor"]),
  InformasiPage: React.lazy(loaders["/informasi"]),
  KalenderPage: React.lazy(loaders["/kalender"]),
  AgendaPage: React.lazy(loaders["/agenda"]),
  KeuanganPage: React.lazy(loaders["/keuangan"]),
  UangKasPage: React.lazy(loaders["/uang-kas"]),
  TabunganPage: React.lazy(loaders["/tabungan"]),
  AbsensiPage: React.lazy(loaders["/absensi"]),
  AbsensiKegiatanPage: React.lazy(loaders["/absensi-kegiatan"]),
  AbsensiPanitiaPage: React.lazy(loaders["/absensi-panitia"]),
  AbsensiQrPage: React.lazy(loaders["/absensi-qr"]),
  ProgramBulananPage: React.lazy(loaders["/program-bulanan"]),
  ProgramTahunanPage: React.lazy(loaders["/program-tahunan"]),
  PosterPage: React.lazy(loaders["/poster"]),
  NotulensiPage: React.lazy(loaders["/notulensi"]),
  DokumenPage: React.lazy(loaders["/drive"]),
  InventarisPage: React.lazy(loaders["/inventaris"]),
  DokumenAcaraViewPage: React.lazy(loaders["/dokumen/view"]),
  WawancaraPage: React.lazy(loaders["/wawancara"]),
  QuizPage: React.lazy(loaders["/quiz"]),
  PemilihanPage: React.lazy(loaders["/pemilihan"]),
  SuperAdminUsersPage: React.lazy(loaders["/users"]),
  SuperAdminLogsPage: React.lazy(loaders["/logs"]),
  SuperAdminNotifikasiPage: React.lazy(loaders["/notifikasi"]),
  ChangelogPage: React.lazy(loaders["/changelog"]),
};

const preloaded = new Set<string>();

/**
 * Preload chunk JS untuk satu route (aman dipanggil berulang saat hover / focus / touchstart).
 */
export function preloadRoute(path: string): void {
  const raw = path.split("?")[0].split("#")[0] || "/";
  const clean = raw === "/" ? "/" : raw.replace(/\/+$/, "");
  const loaderMap = loaders as Record<string, LazyLoader | undefined>;
  let normalized = "/";
  if (clean !== "/") {
    const segments = clean.split("/").filter(Boolean);
    for (let i = segments.length; i >= 1; i--) {
      const candidate = `/${segments.slice(0, i).join("/")}`;
      if (loaderMap[candidate]) {
        normalized = candidate;
        break;
      }
    }
  }
  if (preloaded.has(normalized)) return;
  const loader = loaderMap[normalized];
  if (!loader) return;
  preloaded.add(normalized);
  void loader().catch(() => {
    preloaded.delete(normalized);
  });
}

let idleStarted = false;

/**
 * Diam-diam preload seluruh 15 halaman aktif saat browser idle (setelah login).
 * Memastikan perpindahan antar modul terasa 0ms instan tanpa membebani render awal.
 */
export function preloadAllActiveRoutesIdle(): void {
  if (idleStarted) return;
  idleStarted = true;

  // Urutan prioritas modul paling sering dibuka dulu
  const queue: ActiveRoutePath[] = [
    "/",
    "/kalender",
    "/absensi",
    "/keuangan",
    "/uang-kas",
    "/tabungan",
    "/agenda",
    "/informasi",
    "/anggota",
    "/rapor",
    "/program-bulanan",
    "/program-tahunan",
    "/absensi-kegiatan",
    "/absensi-panitia",
    "/absensi-qr",
    "/notulensi",
    "/drive",
    "/inventaris",
    "/dokumen/view",
    "/poster",
    "/wawancara",
    "/quiz",
    "/pemilihan",
    "/profil",
    "/tema",
    "/about",
  ];

  const runNext = (idx: number) => {
    if (idx >= queue.length) return;
    const step = () => {
      preloadRoute(queue[idx]);
      window.setTimeout(() => runNext(idx + 1), 70);
    };
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === "function") {
      ric(step, { timeout: 1200 });
    } else {
      window.setTimeout(step, 90);
    }
  };

  window.setTimeout(() => runNext(0), 650);
}
