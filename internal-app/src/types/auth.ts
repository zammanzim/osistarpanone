export interface OsisUser {
  id: number;
  username: string;
  nama: string;
  jabatan?: string | null;
  foto?: string | null;
  bio?: string | null;
  angkatan?: string | null;
  angkatan_id?: number | null;
  lintas_angkatan?: boolean;
  auth_id?: string | null;
  auth_email?: string | null;
  mode: "osis";
}

export interface OsisAkses {
  halaman: string[];
  sekbid_id: number | null;
  sekbid_nama: string | null;
  super: boolean;
  angkatan_id: number | null;
  angkatan: string;
  lintas_angkatan: boolean;
}

export interface AngkatanItem {
  id: number;
  kode?: string;
  nama: string;
  urutan?: number;
  tahun?: number | null;
  aktif?: boolean;
}

export interface SimulasiTargetUser {
  id: number;
  username: string;
  nama: string;
  jabatan: string;
  foto?: string | null;
  bio?: string | null;
  angkatan: string;
  angkatan_id: number | null;
  sekbid_id: number | null;
  sekbid_nama: string | null;
  is_super: boolean;
  lintas_angkatan: boolean;
  halaman: string[];
}

export interface SimulasiState {
  aktif: boolean;
  mode: "readonly" | "custom" | "user";
  halaman: string[];
  sekbid_id?: number | null;
  sekbid_nama?: string | null;
  angkatan_id?: number | null;
  angkatan?: string;
  target?: SimulasiTargetUser | null;
}

/** Aturan hak bawaan jabatan (mirror exact dari tabel public.jabatan_akses + akses_saya). */
const JABATAN_AKSES_MAP: Record<string, readonly string[]> = {
  bendahara: ["keuangan", "tabungan", "uang-kas"],
  "ketua osis": ["kalender"],
  "wakil ketua osis": ["kalender"],
  sekretaris: [
    "absensi",
    "anggota",
    "dokumen",
    "evaluasi",
    "formulir",
    "kalender",
    "notulensi",
  ],
  sekbid: [
    "galeri",
    "kegiatan",
    "poster",
    "prestasi",
    "program",
    "proker",
    "task",
  ],
};

export function resolveEffectiveHalaman(
  explicitHalaman: readonly string[],
  jabatan?: string | null,
): string[] {
  const norm = String(jabatan || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const set = new Set<string>(explicitHalaman);
  const byExact = JABATAN_AKSES_MAP[norm];
  if (byExact) {
    for (const h of byExact) set.add(h);
  }
  if (norm.includes("sekbid")) {
    for (const h of JABATAN_AKSES_MAP.sekbid) set.add(h);
  }
  return Array.from(set).sort();
}

export const SIM_HAL_OSIS: ReadonlyArray<readonly [string, string]> = [
  ["anggota", "Anggota"],
  ["absensi", "Absensi"],
  ["tabungan", "Tabungan"],
  ["uang-kas", "Uang Kas"],
  ["keuangan", "Keuangan"],
  ["kalender", "Kalender"],
  ["agenda", "Agenda"],
  ["dokumen", "Dokumen"],
  ["poster", "Poster"],
  ["informasi", "Informasi"],
  ["notulensi", "Notulensi"],
  ["program", "Program"],
  ["wawancara", "Wawancara"],
  ["tes", "Tes & Kuis"],
  ["changelog", "Changelog"],
];
