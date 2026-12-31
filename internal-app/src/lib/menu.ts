import {
  Award,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  ClipboardPen,
  Coins,
  Compass,
  Crown,
  FolderOpen,
  History,
  Info,
  LayoutGrid,
  Megaphone,
  MessagesSquare,
  Newspaper,
  Package,
  Palette,
  PiggyBank,
  QrCode,
  Rocket,
  Send,
  UserCheck,
  UserCircle,
  UserCog,
  Users,
  Vote,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type MenuGroupName =
  | "Utama"
  | "Proker & Media"
  | "Rekrutmen & Tes"
  | "Sekretaris"
  | "Bendahara"
  | "Super Admin";

export interface MenuItemDef {
  id: string;
  path: string;
  label: string;
  description: string;
  icon: LucideIcon;
  group?: MenuGroupName;
  permission?: string;
  superOnly?: boolean;
  defaultPinned?: boolean;
  phase: 1 | 2 | 3 | 4 | 5;
  legacyFile: string;
}

export interface MenuGroupMeta {
  name: MenuGroupName;
  icon: LucideIcon;
  accentColor: string;
  badgeClass: string;
}

export const MENU_GROUPS: MenuGroupMeta[] = [
  {
    name: "Utama",
    icon: Compass,
    accentColor: "#e11d2e",
    badgeClass:
      "bg-[#ffe8ea] text-[#9f1239] dark:bg-[#34161e] dark:text-[#ff8c99]",
  },
  {
    name: "Proker & Media",
    icon: Rocket,
    accentColor: "#ea580c",
    badgeClass:
      "bg-[#ffedd5] text-[#c2410c] dark:bg-[#331f12] dark:text-[#ffaf66]",
  },
  {
    name: "Rekrutmen & Tes",
    icon: ClipboardCheck,
    accentColor: "#7c3aed",
    badgeClass:
      "bg-[#ede9fe] text-[#6d28d9] dark:bg-[#261a3b] dark:text-[#c4a5ff]",
  },
  {
    name: "Sekretaris",
    icon: FolderOpen,
    accentColor: "#2563eb",
    badgeClass:
      "bg-[#dbeafe] text-[#1d4ed8] dark:bg-[#14243d] dark:text-[#8ab8ff]",
  },
  {
    name: "Bendahara",
    icon: Coins,
    accentColor: "#1a7f37",
    badgeClass:
      "bg-[#dcfce7] text-[#166534] dark:bg-[#122d1f] dark:text-[#7ce8a8]",
  },
  {
    name: "Super Admin",
    icon: Crown,
    accentColor: "#ffd11a",
    badgeClass:
      "bg-[#1a1314] text-[#ffd11a] dark:bg-[#2a2112] dark:text-[#ffd666]",
  },
];

export const DASHBOARD_ITEM: MenuItemDef = {
  id: "index",
  path: "/",
  label: "Dashboard",
  description: "Command center ringkasan kas, absensi, agenda, dan aktivitas OSIS.",
  icon: LayoutGrid,
  phase: 1,
  legacyFile: "osis/index.html",
};

export const PROFIL_ITEM: MenuItemDef = {
  id: "profil",
  path: "/profil",
  label: "Profil Saya",
  description: "Kelola nama tampilan, bio, foto profil, dan ganti password.",
  icon: UserCircle,
  phase: 1,
  legacyFile: "osis/profil.html",
};

export const TEMA_ITEM: MenuItemDef = {
  id: "tema",
  path: "/tema",
  label: "Tema & Tampilan",
  description:
    "Atur mode terang/gelap, preset warna aksen, pola background, dan gaya UI.",
  icon: Palette,
  phase: 1,
  legacyFile: "osis/index.html",
};

export const ABOUT_ITEM: MenuItemDef = {
  id: "about",
  path: "/about",
  label: "Tentang Aplikasi",
  description:
    "Informasi OSIS TARPAN ONE, versi rilis web & APK, status sistem, teknologi, dan kredit.",
  icon: Info,
  phase: 5,
  legacyFile: "osis/index.html",
};

export const SIDEBAR_MODULES: MenuItemDef[] = [
  // Utama
  {
    id: "kalender",
    path: "/kalender",
    label: "Kalender",
    description: "Jadwal kegiatan OSIS dan pengingat otomatis.",
    icon: CalendarCheck,
    group: "Utama",
    permission: "kalender",
    defaultPinned: true,
    phase: 1,
    legacyFile: "osis/kalender.html",
  },
  {
    id: "agenda",
    path: "/agenda",
    label: "Agenda",
    description: "Timeline kegiatan per sekbid, filter pengunggah, dan dokumentasi.",
    icon: CalendarDays,
    group: "Utama",
    permission: "agenda",
    defaultPinned: true,
    phase: 1,
    legacyFile: "osis/agenda.html",
  },
  {
    id: "informasi",
    path: "/informasi",
    label: "Informasi",
    description: "Broadcast pengumuman internal pengurus OSIS.",
    icon: Megaphone,
    group: "Utama",
    permission: "informasi",
    phase: 1,
    legacyFile: "osis/informasi.html",
  },
  {
    id: "anggota",
    path: "/anggota",
    label: "Anggota",
    description: "Roster daftar anggota OSIS per angkatan.",
    icon: Users,
    group: "Utama",
    permission: "anggota",
    phase: 1,
    legacyFile: "osis/anggota.html",
  },
  {
    id: "rapor",
    path: "/rapor",
    label: "Rapor Keaktifan",
    description:
      "Rekap keaktifan pengurus lintas absensi, uang kas, dan kontribusi kegiatan.",
    icon: Award,
    group: "Utama",
    permission: "evaluasi",
    phase: 5,
    legacyFile: "osis/index.html",
  },
  {
    id: "changelog",
    path: "/changelog",
    label: "Changelog",
    description: "Riwayat versi, catatan rilis internal (osis & internal-app), dan publik.",
    icon: History,
    group: "Utama",
    phase: 5,
    legacyFile: "changelog.html",
  },

  // Proker & Media
  {
    id: "program-bulanan",
    path: "/program-bulanan",
    label: "Program Bulanan",
    description: "Rencana & progres program kerja bulanan tiap sekbid.",
    icon: CalendarRange,
    group: "Proker & Media",
    permission: "program",
    defaultPinned: true,
    phase: 4,
    legacyFile: "osis/program-bulanan.html",
  },
  {
    id: "program-tahunan",
    path: "/program-tahunan",
    label: "Program Tahunan",
    description: "Rencana program kerja tahunan OSIS per sekbid.",
    icon: Calendar,
    group: "Proker & Media",
    permission: "program",
    phase: 4,
    legacyFile: "osis/program-tahunan.html",
  },
  {
    id: "poster",
    path: "/poster",
    label: "Poster",
    description: "Feed poster peringatan dan dokumentasi publikasi.",
    icon: Newspaper,
    group: "Proker & Media",
    permission: "poster",
    phase: 4,
    legacyFile: "osis/poster.html",
  },

  // Rekrutmen & Tes
  {
    id: "wawancara",
    path: "/wawancara",
    label: "Wawancara",
    description: "Sesi wawancara calon OSIS, multi-pewawancara, dan dokumentasi.",
    icon: MessagesSquare,
    group: "Rekrutmen & Tes",
    permission: "wawancara",
    phase: 4,
    legacyFile: "osis/wawancara.html",
  },
  {
    id: "tes",
    path: "/quiz",
    label: "Quiz",
    description:
      "Buat, bagikan (internal & link publik), kerjakan, dan analisis hasil quiz OSIS.",
    icon: ClipboardPen,
    group: "Rekrutmen & Tes",
    permission: "tes",
    phase: 4,
    legacyFile: "osis/tes.html",
  },
  {
    id: "pemilihan",
    path: "/pemilihan",
    label: "Pemilihan",
    description:
      "E-voting fleksibel (Ketos, Waketos, paslon, multi-posisi), DPT/token, bilik TPS, & rekap suara.",
    icon: Vote,
    group: "Rekrutmen & Tes",
    permission: "pemilihan",
    phase: 5,
    legacyFile: "osis/index.html",
  },

  // Sekretaris
  {
    id: "absensi",
    path: "/absensi",
    label: "Absensi",
    description: "Absensi pengurus (hadir/izin/sakit/alpha) + operator QR.",
    icon: ClipboardCheck,
    group: "Sekretaris",
    permission: "absensi",
    phase: 3,
    legacyFile: "osis/absensi.html",
  },
  {
    id: "absensi-kegiatan",
    path: "/absensi-kegiatan",
    label: "Absen Kegiatan",
    description: "Pencatatan kehadiran peserta & pengurus pada kegiatan OSIS.",
    icon: CalendarCheck,
    group: "Sekretaris",
    permission: "absensi",
    phase: 3,
    legacyFile: "osis/absensi-kegiatan.html",
  },
  {
    id: "absensi-panitia",
    path: "/absensi-panitia",
    label: "Absen Panitia",
    description: "Rekap presensi khusus panitia kegiatan.",
    icon: UserCheck,
    group: "Sekretaris",
    permission: "absensi",
    phase: 3,
    legacyFile: "osis/absensi-panitia.html",
  },
  {
    id: "absensi-qr",
    path: "/absensi-qr",
    label: "Absen QR",
    description:
      "Satu QR & link absensi terpadu (offline & Meet), Kartu ID permanen, dan control room sesi.",
    icon: QrCode,
    group: "Sekretaris",
    permission: "absensi",
    phase: 3,
    legacyFile: "osis/absensi.html",
  },
  {
    id: "notulensi",
    path: "/notulensi",
    label: "Notulensi",
    description: "Catatan rapat OSIS, lampiran, dan mode cetak/PDF.",
    icon: ClipboardList,
    group: "Sekretaris",
    permission: "notulensi",
    phase: 3,
    legacyFile: "osis/notulensi.html",
  },
  {
    id: "dokumen",
    path: "/drive",
    label: "Drive",
    description: "OSIS Drive — simpan, susun folder bebas, dan kelola dokumen OSIS.",
    icon: FolderOpen,
    group: "Sekretaris",
    permission: "dokumen",
    phase: 3,
    legacyFile: "osis/dokumen.html",
  },
  {
    id: "inventaris",
    path: "/inventaris",
    label: "Inventaris",
    description: "Katalog barang OSIS lintas angkatan dan pencatatan peminjaman.",
    icon: Package,
    group: "Sekretaris",
    permission: "inventaris",
    phase: 5,
    legacyFile: "osis/index.html",
  },

  // Bendahara
  {
    id: "keuangan",
    path: "/keuangan",
    label: "Keuangan",
    description: "Kas masuk/keluar OSIS, saldo akhir, bukti R2, dan laporan cetak.",
    icon: Wallet,
    group: "Bendahara",
    permission: "keuangan",
    phase: 2,
    legacyFile: "osis/keuangan.html",
  },
  {
    id: "tabungan",
    path: "/tabungan",
    label: "Tabungan",
    description: "Setoran tabungan per anggota, running total, dan verifikasi.",
    icon: PiggyBank,
    group: "Bendahara",
    permission: "tabungan",
    defaultPinned: true,
    phase: 2,
    legacyFile: "osis/tabungan.html",
  },
  {
    id: "uang-kas",
    path: "/uang-kas",
    label: "Uang Kas",
    description: "Iuran kas mingguan FIFO per anggota, tarif fleksibel, dan minggu libur.",
    icon: Coins,
    group: "Bendahara",
    permission: "uang-kas",
    defaultPinned: true,
    phase: 2,
    legacyFile: "osis/uang-kas.html",
  },

  // Super Admin
  {
    id: "users",
    path: "/users",
    label: "Akun & Akses",
    description:
      "Kelola akun pengurus OSIS, matriks hak akses preset role, dan master angkatan.",
    icon: UserCog,
    group: "Super Admin",
    superOnly: true,
    phase: 5,
    legacyFile: "osis/users.html",
  },
  {
    id: "logs",
    path: "/logs",
    label: "Log Aktivitas",
    description:
      "Monitoring aktivitas pengguna dan radar online real-time.",
    icon: History,
    group: "Super Admin",
    superOnly: true,
    phase: 5,
    legacyFile: "osis/logs.html",
  },
  {
    id: "notifikasi",
    path: "/notifikasi",
    label: "Kirim Notifikasi",
    description:
      "Broadcast Web Push VAPID + pratinjau Android & diagnostik server.",
    icon: Send,
    group: "Super Admin",
    superOnly: true,
    phase: 5,
    legacyFile: "osis/notifikasi.html",
  },
];

export const ALL_MODULES: MenuItemDef[] = [
  DASHBOARD_ITEM,
  PROFIL_ITEM,
  TEMA_ITEM,
  ABOUT_ITEM,
  ...SIDEBAR_MODULES,
];

export function findModuleByPath(pathname: string): MenuItemDef | undefined {
  const clean = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  const exact = ALL_MODULES.find((m) => m.path === clean);
  if (exact) return exact;
  return ALL_MODULES.filter(
    (m) => m.path !== "/" && clean.startsWith(`${m.path}/`),
  ).sort((a, b) => b.path.length - a.path.length)[0];
}

export const MAX_PINS = 6;
export const DEFAULT_PINS: string[] = [
  "kalender",
  "agenda",
  "program-bulanan",
  "tabungan",
  "uang-kas",
];

const PINS_CHANGE_EVENT = "osis-internal-pins-change";

export function pinsStorageKeyOf(userId?: number | string | null): string {
  return `osis_internal_pins_v1_${userId || "anon"}`;
}

export function readUserPins(userId?: number | string | null): string[] {
  try {
    const raw = localStorage.getItem(pinsStorageKeyOf(userId));
    if (raw) {
      const arr = JSON.parse(raw) as unknown;
      if (Array.isArray(arr)) return arr.map(String).slice(0, MAX_PINS);
    }
  } catch {
    // Gunakan default pins
  }
  return DEFAULT_PINS;
}

export function writeUserPins(
  userId: number | string | null | undefined,
  next: string[],
): string[] {
  const clean = next.map(String).slice(0, MAX_PINS);
  try {
    localStorage.setItem(pinsStorageKeyOf(userId), JSON.stringify(clean));
  } catch {
    // Abaikan error storage
  }
  try {
    window.dispatchEvent(
      new CustomEvent(PINS_CHANGE_EVENT, {
        detail: { userId: userId || "anon", pins: clean },
      }),
    );
  } catch {
    // Abaikan
  }
  return clean;
}

export function subscribeUserPins(
  userId: number | string | null | undefined,
  onChange: (pins: string[]) => void,
): () => void {
  const targetKey = pinsStorageKeyOf(userId);
  const onCustom = () => onChange(readUserPins(userId));
  const onStorage = (e: StorageEvent) => {
    if (e.key === targetKey) onChange(readUserPins(userId));
  };
  window.addEventListener(PINS_CHANGE_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PINS_CHANGE_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
