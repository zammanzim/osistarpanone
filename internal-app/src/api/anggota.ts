import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface AnggotaRow {
  id: number;
  tahun: number;
  nama: string;
  jabatan: string | null;
  kelas: string | null;
  username: string | null;
  angkatan_id: number | null;
  created_at: string | null;
}

export async function fetchAnggotaList(
  angkatanId?: number | null,
): Promise<AnggotaRow[]> {
  let q = supabase
    .from("anggota")
    .select("id, tahun, nama, jabatan, kelas, username, created_at, angkatan_id")
    .order("tahun", { ascending: true })
    .order("nama", { ascending: true });

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as AnggotaRow[];
}

export async function createAnggota(params: {
  userId: number;
  tahun: number;
  nama: string;
  jabatan: string;
  kelas: string;
  username: string;
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("tambah_anggota", {
    p_user_id: params.userId,
    p_tahun: params.tahun,
    p_nama: params.nama.trim(),
    p_jabatan: params.jabatan.trim(),
    p_kelas: params.kelas.trim(),
    p_username: params.username.trim(),
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateAnggota(params: {
  userId: number;
  id: number;
  nama: string;
  jabatan: string;
  kelas: string;
  username: string;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_anggota", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama: params.nama.trim(),
    p_jabatan: params.jabatan.trim(),
    p_kelas: params.kelas.trim(),
    p_username: params.username.trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteAnggota(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_anggota", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}
