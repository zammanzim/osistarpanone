export type PublicUserMode = "osis" | "biasa";

export interface PublicUser {
  mode: PublicUserMode;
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
}

export interface OsisAkses {
  halaman: string[];
  sekbid_id: number | null;
  sekbid_nama: string | null;
  super: boolean;
  angkatan_id: number | null;
  angkatan: string | null;
  lintas_angkatan: boolean;
}

export interface SimulasiState {
  aktif: boolean;
  mode: "baca" | "custom";
  halaman: string[];
  sekbid_id?: number | null;
  sekbid_nama?: string | null;
  angkatan_id?: number | null;
  angkatan?: string | null;
}

export const SIM_HAL_WEB: Array<[string, string]> = [
  ["galeri", "Galeri"],
  ["prestasi", "Prestasi"],
  ["kegiatan", "Kegiatan"],
  ["aspirasi", "Aspirasi"],
  ["lagu", "Request Lagu"],
  ["polling", "Polling"],
  ["site", "Edit Situs"],
];

export const SIM_HAL_OSIS: Array<[string, string]> = [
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
  ["tes", "Quiz / Tes"],
  ["changelog", "Changelog"],
];
