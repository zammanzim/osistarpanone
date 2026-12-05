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

export interface SimulasiState {
  aktif: boolean;
  mode: "readonly" | "custom";
  halaman: string[];
  sekbid_id?: number | null;
  sekbid_nama?: string | null;
  angkatan_id?: number | null;
  angkatan?: string;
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
