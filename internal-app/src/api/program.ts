import { cekId, cekOk, supabase } from "@/lib/supabase";
import {
  fetchProgramList,
  fetchSekbidList,
  type ProgramRow,
  type SekbidRow,
} from "./kalender";

export { fetchProgramList, fetchSekbidList, type ProgramRow, type SekbidRow };

export type ProgramTipe = "bulanan" | "tahunan";
export type ProgramStatus = "rencana" | "berjalan" | "selesai" | "batal";

export const PROGRAM_STATUS_OPTIONS: ReadonlyArray<{
  value: ProgramStatus;
  label: string;
}> = [
  { value: "rencana", label: "Rencana" },
  { value: "berjalan", label: "Berjalan" },
  { value: "selesai", label: "Selesai" },
  { value: "batal", label: "Batal" },
];

export const PROGRAM_STATUS_LABEL: Record<string, string> = {
  rencana: "Rencana",
  berjalan: "Berjalan",
  selesai: "Selesai",
  batal: "Batal",
};

export interface ProgramFormPayload {
  sekbid_id: number;
  tipe: ProgramTipe;
  nama: string;
  deskripsi: string;
  pj: string;
  tgl_mulai: string | null;
  tgl_selesai: string | null;
  lokasi: string;
  target_peserta: string;
  status: ProgramStatus;
  progress: number;
  catatan: string;
}

function clampProgress(value: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export async function createProgram(params: {
  userId: number;
  angkatanId: number | null;
  form: ProgramFormPayload;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_program", {
    p_user_id: params.userId,
    p_sekbid_id: params.form.sekbid_id,
    p_tipe: params.form.tipe,
    p_nama: params.form.nama.trim(),
    p_deskripsi: params.form.deskripsi.trim(),
    p_pj: params.form.pj.trim(),
    p_tgl_mulai: params.form.tgl_mulai || null,
    p_tgl_selesai: params.form.tgl_selesai || null,
    p_lokasi: params.form.lokasi.trim(),
    p_target_peserta: params.form.target_peserta.trim(),
    p_status: params.form.status || "rencana",
    p_progress: clampProgress(params.form.progress),
    p_catatan: params.form.catatan.trim(),
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateProgram(params: {
  userId: number;
  id: number;
  form: ProgramFormPayload;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_program", {
    p_user_id: params.userId,
    p_id: params.id,
    p_sekbid_id: params.form.sekbid_id,
    p_tipe: params.form.tipe,
    p_nama: params.form.nama.trim(),
    p_deskripsi: params.form.deskripsi.trim(),
    p_pj: params.form.pj.trim(),
    p_tgl_mulai: params.form.tgl_mulai || null,
    p_tgl_selesai: params.form.tgl_selesai || null,
    p_lokasi: params.form.lokasi.trim(),
    p_target_peserta: params.form.target_peserta.trim(),
    p_status: params.form.status || "rencana",
    p_progress: clampProgress(params.form.progress),
    p_catatan: params.form.catatan.trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteProgram(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_program", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}
