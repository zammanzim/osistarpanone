import type { ProgramRow, ProgramStatus } from "@/api/program";

export type SortKey =
  | "tgl_desc"
  | "tgl_asc"
  | "progress_desc"
  | "progress_asc"
  | "nama_asc";

export interface ProgramFormState {
  sekbid_id: string;
  nama: string;
  deskripsi: string;
  pj: string;
  tgl_mulai: string;
  tgl_selesai: string;
  lokasi: string;
  target_peserta: string;
  status: ProgramStatus;
  progress: number;
  catatan: string;
}

export interface ProgramStats {
  total: number;
  berjalan: number;
  selesai: number;
  rencana: number;
  batal: number;
  avgProgress: number;
}

export interface ProgramStatusCounts {
  semua: number;
  rencana: number;
  berjalan: number;
  selesai: number;
  batal: number;
}

export interface ProgramDateGroup {
  key: string;
  items: ProgramRow[];
}

export const PROGRESS_PRESETS = [0, 25, 50, 75, 100] as const;

export function todayYmd(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

export function fmtTanggal(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  try {
    const [y, m, d] = String(ymd).slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return String(ymd);
    return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(ymd);
  }
}

export function fmtRentang(
  p: Pick<ProgramRow, "tgl_mulai" | "tgl_selesai">,
): string {
  if (!p.tgl_mulai && !p.tgl_selesai) return "Belum dijadwalkan";
  if (p.tgl_mulai && p.tgl_selesai) {
    if (p.tgl_mulai.slice(0, 10) === p.tgl_selesai.slice(0, 10)) {
      return fmtTanggal(p.tgl_mulai);
    }
    return `${fmtTanggal(p.tgl_mulai)} – ${fmtTanggal(p.tgl_selesai)}`;
  }
  return fmtTanggal(p.tgl_mulai || p.tgl_selesai);
}

export function labelBulan(key: string): string {
  if (!key) return "Tanpa Tanggal";
  try {
    const [y, m] = key.split("-").map(Number);
    if (!y || !m) return key;
    const nama = new Date(y, m - 1, 1, 12, 0, 0).toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
    return nama.charAt(0).toUpperCase() + nama.slice(1);
  } catch {
    return key;
  }
}

export function labelTahun(key: string): string {
  if (!key) return "Tanpa Tanggal";
  return /^\d{4}$/.test(key) ? `Tahun ${key}` : key;
}

export function clampProg(val: number | null | undefined): number {
  const n = Math.round(Number(val ?? 0));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export function normalizeStatus(st: string | null | undefined): ProgramStatus {
  if (
    st === "rencana" ||
    st === "berjalan" ||
    st === "selesai" ||
    st === "batal"
  ) {
    return st;
  }
  return "rencana";
}
