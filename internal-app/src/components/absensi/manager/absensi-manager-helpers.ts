import type { AbsensiTidakHadirStatus } from "@/api/absensi";

export type AbsensiViewTab = "tidak" | "hadir" | "rekap";
export type RekapSortMode = "nama" | "hadir-desc" | "tidak-desc";

export interface RosterPerson {
  nama: string;
  tahun: number | null;
  kelas: string;
  jabatan: string;
  angkatan_id: number | null;
}

export interface DraftTidakHadirRow {
  key: string;
  id: number | null;
  nama: string;
  status: AbsensiTidakHadirStatus;
  alasan: string;
}

export interface SettingDraft {
  tahunList: number[];
  tahunAktif: number[];
  tahunDefault: number | null;
  periodeAktif: number[];
  addedYears: number[];
  showArsip: boolean;
}

export interface SingleEditState {
  tanggal: string;
  kegiatan: string;
  status: AbsensiTidakHadirStatus;
  alasan: string;
}

export interface StatsTidakHadir {
  izin: number;
  sakit: number;
  alpha: number;
  totalSesi: number;
  totalCatatan: number;
  hariUnik: number;
  tglSub: string;
}

export interface StatsHadir {
  nHadir: number;
  nTk: number;
  pct: number;
  tglSub: string;
  totalHari: number;
  manualDays: number;
  rosterLen: number;
  tahunLbl: string;
}

export interface DateRailItem {
  tanggal: string;
  keg: string;
  badge: string;
}

export interface TopPersonItem {
  nama: string;
  sub: string;
  badge: string;
}

export interface HadirGroupItem {
  tanggal: string;
  daftar: string[];
  otomatis: boolean;
  keg: string;
  tkCount: number;
}

export interface MemberStatItem {
  nama: string;
  kelas: string;
  jabatan: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  tidak: number;
  totalSesi: number;
  pct: number;
}

export interface FormPickerData {
  tersedia: RosterPerson[];
  diblokir: Array<RosterPerson & { status: string }>;
}

export interface LangsungData {
  belum: RosterPerson[];
  belumSemua: RosterPerson[];
  sudah: RosterPerson[];
  blokir: Array<RosterPerson & { status: string }>;
  total: number;
  hadirCount: number;
}

export function grupByTahun<T extends { tahun: number | null }>(
  list: T[],
): Array<[number | "?", T[]]> {
  const m = new Map<number | "?", T[]>();
  for (const item of list) {
    const k: number | "?" = item.tahun != null ? item.tahun : "?";
    const bucket = m.get(k);
    if (bucket) bucket.push(item);
    else m.set(k, [item]);
  }
  return [...m.entries()].sort(
    (a, b) =>
      (a[0] === "?" ? 9999 : a[0]) - (b[0] === "?" ? 9999 : b[0]),
  );
}

export function labelTahun(t: number | "?"): string {
  return t === "?" ? "Tanpa tahun" : `Periode ${t}`;
}

export function statusBadgeVariant(
  status: string,
): "green" | "yellow" | "secondary" | "default" {
  if (status === "hadir") return "green";
  if (status === "izin") return "yellow";
  if (status === "sakit") return "secondary";
  return "default";
}
