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

export type JabatanAksesMap = Record<string, readonly string[]>;

/** Fallback aturan hak bawaan jabatan (mirror public.jabatan_akses). */
export const DEFAULT_JABATAN_AKSES_MAP: JabatanAksesMap = {
  bendahara: ["keuangan", "tabungan", "uang-kas"],
  "ketua osis": ["kalender"],
  "wakil ketua osis": ["kalender"],
  sekretaris: [
    "absensi",
    "anggota",
    "dokumen",
    "evaluasi",
    "formulir",
    "inventaris",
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

export function normJabatanKey(jabatan?: string | null): string {
  return String(jabatan || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Daftar hak bawaan otomatis dari kolom jabatan & sekbid
 * (mirror exact akses_saya & osis_hak_jabatan di Postgres).
 */
export function getJabatanAkses(
  jabatan?: string | null,
  sekbidNama?: string | null,
  rules: JabatanAksesMap = DEFAULT_JABATAN_AKSES_MAP,
): string[] {
  const norm = normJabatanKey(jabatan);
  const sekbidNorm = normJabatanKey(sekbidNama);
  if (!norm && !sekbidNorm) return [];
  const set = new Set<string>();
  const add = (list?: readonly string[]) => {
    if (!list) return;
    for (const h of list) set.add(h);
  };
  if (norm) add(rules[norm]);
  if (sekbidNorm && sekbidNorm !== norm) add(rules[sekbidNorm]);
  if (norm.includes("sekbid")) add(rules.sekbid);
  return Array.from(set).sort();
}

export function resolveEffectiveHalaman(
  explicitHalaman: readonly string[],
  jabatan?: string | null,
  sekbidNama?: string | null,
  rules: JabatanAksesMap = DEFAULT_JABATAN_AKSES_MAP,
): string[] {
  const set = new Set<string>(explicitHalaman);
  for (const h of getJabatanAkses(jabatan, sekbidNama, rules)) set.add(h);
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
  ["inventaris", "Inventaris"],
  ["poster", "Poster"],
  ["informasi", "Informasi"],
  ["notulensi", "Notulensi"],
  ["program", "Program"],
  ["wawancara", "Wawancara"],
  ["tes", "Tes & Kuis"],
  ["pemilihan", "Pemilihan"],
  ["changelog", "Changelog"],
];
