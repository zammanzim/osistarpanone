import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface SekbidRow {
  id: number;
  nama: string;
  kategori: string | null;
  urutan: number | null;
}

export interface KalenderRow {
  id: number;
  sekbid_id: number | null;
  program_id: number | null;
  agenda_id: number | null;
  judul: string;
  kategori: string;
  deskripsi: string | null;
  tanggal: string;
  tgl_selesai: string | null;
  jam_mulai: string | null;
  jam_selesai: string | null;
  lokasi: string | null;
  pengingat: string;
  selesai: boolean;
  pengunggah: string | null;
  created_at: string;
  angkatan_id: number | null;
}

export interface ProgramRow {
  id: number;
  sekbid_id: number | null;
  nama: string;
  tipe: "bulanan" | "tahunan" | string;
  deskripsi: string | null;
  pj: string | null;
  tgl_mulai: string | null;
  tgl_selesai: string | null;
  lokasi: string | null;
  target_peserta: string | null;
  status: string;
  progress: number;
  catatan: string | null;
  pengunggah: string | null;
  created_at: string;
  angkatan_id: number | null;
}

export interface KalenderFormPayload {
  sekbid_id: number | null;
  program_id: number | null;
  judul: string;
  kategori: string;
  deskripsi: string;
  tanggal: string;
  tgl_selesai: string | null;
  jam_mulai: string;
  jam_selesai: string;
  lokasi: string;
  pengingat: string;
}

export async function fetchSekbidList(): Promise<SekbidRow[]> {
  const { data, error } = await supabase
    .from("sekbid")
    .select("id, nama, kategori, urutan")
    .order("urutan", { ascending: true });
  if (error) throw error;
  return (data || []) as SekbidRow[];
}

export async function fetchKalenderList(
  angkatanId?: number | null,
): Promise<KalenderRow[]> {
  let q = supabase
    .from("osis_kalender")
    .select(
      "id, sekbid_id, program_id, agenda_id, judul, kategori, deskripsi, tanggal, tgl_selesai, jam_mulai, jam_selesai, lokasi, pengingat, selesai, pengunggah, created_at, angkatan_id",
    )
    .order("tanggal", { ascending: true })
    .order("id", { ascending: true });

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as KalenderRow[];
}

export async function fetchProgramList(
  angkatanId?: number | null,
): Promise<ProgramRow[]> {
  let q = supabase
    .from("program")
    .select(
      "id, sekbid_id, nama, tipe, deskripsi, pj, tgl_mulai, tgl_selesai, lokasi, target_peserta, status, progress, catatan, pengunggah, created_at, angkatan_id",
    )
    .order("created_at", { ascending: false });

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as ProgramRow[];
}

export async function createKalender(params: {
  userId: number;
  angkatanId: number | null;
  form: KalenderFormPayload;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_kalender", {
    p_user_id: params.userId,
    p_sekbid_id: params.form.sekbid_id || null,
    p_program_id: params.form.program_id || null,
    p_judul: params.form.judul.trim(),
    p_kategori: params.form.kategori || "rapat",
    p_deskripsi: params.form.deskripsi.trim(),
    p_tanggal: params.form.tanggal,
    p_tgl_selesai: params.form.tgl_selesai || null,
    p_jam_mulai: params.form.jam_mulai.trim(),
    p_jam_selesai: params.form.jam_selesai.trim(),
    p_lokasi: params.form.lokasi.trim(),
    p_pengingat: params.form.pengingat || "hari_h",
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateKalender(params: {
  userId: number;
  id: number;
  form: KalenderFormPayload;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_kalender", {
    p_user_id: params.userId,
    p_id: params.id,
    p_sekbid_id: params.form.sekbid_id || null,
    p_program_id: params.form.program_id || null,
    p_judul: params.form.judul.trim(),
    p_kategori: params.form.kategori || "rapat",
    p_deskripsi: params.form.deskripsi.trim(),
    p_tanggal: params.form.tanggal,
    p_tgl_selesai: params.form.tgl_selesai || null,
    p_jam_mulai: params.form.jam_mulai.trim(),
    p_jam_selesai: params.form.jam_selesai.trim(),
    p_lokasi: params.form.lokasi.trim(),
    p_pengingat: params.form.pengingat || "hari_h",
  });
  if (error) throw error;
  cekOk(data);
}

export async function setKalenderSelesai(params: {
  userId: number;
  id: number;
  selesai: boolean;
}): Promise<void> {
  const { data, error } = await supabase.rpc("set_kalender_selesai", {
    p_user_id: params.userId,
    p_id: params.id,
    p_selesai: params.selesai,
  });
  if (error) throw error;
  cekOk(data);
}

export async function tautkanKalenderAgenda(params: {
  userId: number;
  id: number;
  agendaId: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("tautkan_kalender_agenda", {
    p_user_id: params.userId,
    p_id: params.id,
    p_agenda_id: params.agendaId,
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteKalender(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_kalender", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}
