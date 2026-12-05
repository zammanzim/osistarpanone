import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface InformasiRow {
  id: number;
  judul: string;
  subjudul: string | null;
  kepada: string | null;
  pembuka: string | null;
  tanggal: string | null;
  jam: string | null;
  tempat: string | null;
  bawaan: string | null;
  penutup: string | null;
  created_by: number | null;
  pengunggah: string | null;
  created_at: string;
  angkatan_id: number | null;
}

export interface InformasiFormPayload {
  judul: string;
  subjudul: string;
  kepada: string;
  pembuka: string;
  tanggal: string;
  jam: string;
  tempat: string;
  bawaan: string;
  penutup: string;
}

const INFO_SELECT =
  "id, judul, subjudul, kepada, pembuka, tanggal, jam, tempat, bawaan, penutup, created_by, pengunggah, created_at, angkatan_id";

export async function fetchInformasiList(
  angkatanId?: number | null,
  limit = 200,
): Promise<InformasiRow[]> {
  let q = supabase
    .from("informasi")
    .select(INFO_SELECT)
    .order("created_at", { ascending: false })
    .range(0, limit - 1);

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as InformasiRow[];
}

export async function fetchInformasiById(
  id: number,
): Promise<InformasiRow | null> {
  const { data, error } = await supabase
    .from("informasi")
    .select(INFO_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as InformasiRow) || null;
}

export async function createInformasi(params: {
  userId: number;
  angkatanId: number | null;
  form: InformasiFormPayload;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_informasi", {
    p_user_id: params.userId,
    p_judul: params.form.judul.trim(),
    p_subjudul: params.form.subjudul.trim(),
    p_kepada: params.form.kepada.trim(),
    p_pembuka: params.form.pembuka.trim(),
    p_tanggal: params.form.tanggal.trim(),
    p_jam: params.form.jam.trim(),
    p_tempat: params.form.tempat.trim(),
    p_bawaan: params.form.bawaan.trim(),
    p_penutup: params.form.penutup.trim(),
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateInformasi(params: {
  userId: number;
  id: number;
  form: InformasiFormPayload;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_informasi", {
    p_user_id: params.userId,
    p_id: params.id,
    p_judul: params.form.judul.trim(),
    p_subjudul: params.form.subjudul.trim(),
    p_kepada: params.form.kepada.trim(),
    p_pembuka: params.form.pembuka.trim(),
    p_tanggal: params.form.tanggal.trim(),
    p_jam: params.form.jam.trim(),
    p_tempat: params.form.tempat.trim(),
    p_bawaan: params.form.bawaan.trim(),
    p_penutup: params.form.penutup.trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteInformasi(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_informasi", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}
