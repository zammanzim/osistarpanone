import type { MediaItem } from "@/api/home";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface GalleryRow {
  id: number;
  judul: string;
  deskripsi?: string | null;
  fotos: string[];
  created_by?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
}

export interface ArsipRow {
  id: number;
  judul: string;
  deskripsi?: string | null;
  badge?: string | null;
  fotos: MediaItem[];
  display_order?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
}

export interface PelantikanMintaRow {
  id: number;
  nama?: string | null;
  username?: string | null;
  tipe?: string | null;
  alasan?: string | null;
  status: string;
  created_at?: string | null;
}

export type PelantikanStatus = "owner" | "setuju" | "pending" | "tolak" | "belum" | "butuh_login";

/**
 * Normalisasi status dari DB (mengakomodasi kedua varian migrasi:
 * 'disetujui'/'setuju'/'SUDAH_BOLEH'/'OK_SUDAH', 'menunggu'/'pending', 'ditolak'/'tolak').
 */
export function normalizePelantikanStatus(raw: string | null | undefined): PelantikanStatus {
  const s = String(raw || "belum").trim().toLowerCase();
  if (s === "owner") return "owner";
  if (s === "setuju" || s === "disetujui" || s === "ok_sudah" || s === "sudah_boleh") {
    return "setuju";
  }
  if (s === "pending" || s === "menunggu") return "pending";
  if (s === "tolak" || s === "ditolak") return "tolak";
  if (s === "butuh_login") return "butuh_login";
  return "belum";
}

// ===== GALLERY =====
export async function getGallery(limit = 12, offset = 0): Promise<GalleryRow[]> {
  const { data, error } = await supabase
    .from("gallery")
    .select("id, judul, deskripsi, fotos, created_by, pengunggah, created_at")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data || []) as GalleryRow[];
}

export async function buatGallery(
  userId: number,
  judul: string,
  deskripsi: string,
  fotos: string[],
): Promise<number> {
  const { data, error } = await supabase.rpc("buat_gallery", {
    p_user_id: userId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_fotos: fotos,
  });
  if (error) throw error;
  return cekId(data);
}

export async function galeriUpdateMeta(
  userId: number,
  id: number,
  judul: string,
  deskripsi: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("galeri_update_meta", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
  });
  if (error) throw error;
  cekOk(data);
}

export async function galeriUpdateFotos(
  userId: number,
  id: number,
  fotos: string[],
): Promise<void> {
  const { data, error } = await supabase.rpc("galeri_update_fotos", {
    p_user_id: userId,
    p_id: id,
    p_fotos: fotos,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusGallery(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_gallery", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// ===== ARSIP =====
export async function getArsipCount(): Promise<number> {
  const { count, error } = await supabase
    .from("arsip")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count || 0;
}

export async function getArsipPage(page = 1, perPage = 6): Promise<ArsipRow[]> {
  const p = Math.max(1, page);
  const n = Math.min(24, Math.max(1, perPage));
  const from = (p - 1) * n;
  const to = from + n - 1;
  const { data, error } = await supabase
    .from("arsip")
    .select("id, judul, deskripsi, badge, fotos, display_order, pengunggah, created_at")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return (data || []) as ArsipRow[];
}

export async function getArsipMinOrder(): Promise<number> {
  const { data, error } = await supabase
    .from("arsip")
    .select("display_order")
    .order("display_order", { ascending: true })
    .limit(1);
  if (error) throw error;
  const o = Number.parseInt(String(data?.[0]?.display_order ?? ""), 10);
  return Number.isFinite(o) ? o : 99;
}

export async function buatArsip(
  userId: number,
  judul: string,
  deskripsi: string,
  badge: string,
  fotos: MediaItem[],
  order = 99,
): Promise<number> {
  const { data, error } = await supabase.rpc("buat_arsip", {
    p_user_id: userId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateArsip(
  userId: number,
  id: number,
  judul: string,
  deskripsi: string,
  badge: string,
  fotos: MediaItem[],
  order: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("update_arsip", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusArsip(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_arsip", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// ===== PELANTIKAN (RUANG KHUSUS) =====
async function getAuthId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id || null;
  } catch {
    return null;
  }
}

export async function statusAksesPelantikan(fallbackAuthId?: string | null): Promise<PelantikanStatus> {
  const authId = (await getAuthId()) || fallbackAuthId || null;
  if (!authId) return "butuh_login";
  const { data, error } = await supabase.rpc("status_akses_pelantikan", {
    p_auth_id: authId,
  });
  if (error) throw error;
  return normalizePelantikanStatus(String(data || "belum"));
}

export async function mintaAksesPelantikan(
  alasan: string,
  fallbackAuthId?: string | null,
): Promise<string> {
  const authId = (await getAuthId()) || fallbackAuthId || null;
  if (!authId) throw new Error("Login dulu yaa.");
  const { data, error } = await supabase.rpc("minta_akses_pelantikan", {
    p_auth_id: authId,
    p_alasan: alasan || "",
  });
  if (error) throw error;
  return String(data || "");
}

export async function daftarMintaPelantikan(userId: number): Promise<PelantikanMintaRow[]> {
  const { data, error } = await supabase.rpc("daftar_minta_pelantikan", {
    p_user_id: userId,
  });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as PelantikanMintaRow[];
}

export async function putusMintaPelantikan(
  userId: number,
  mintaId: number,
  setuju: boolean,
): Promise<void> {
  const { data, error } = await supabase.rpc("putus_minta_pelantikan", {
    p_user_id: userId,
    p_minta_id: mintaId,
    p_setuju: Boolean(setuju),
  });
  if (error) throw error;
  cekOk(data);
}

export async function getPelantikan(
  page = 1,
  perPage = 6,
  fallbackAuthId?: string | null,
): Promise<{ total: number; rows: ArsipRow[] }> {
  const authId = (await getAuthId()) || fallbackAuthId || null;
  if (!authId) throw new Error("ERR_LOGIN");
  const { data, error } = await supabase.rpc("get_pelantikan", {
    p_auth_id: authId,
    p_page: Math.max(1, page),
    p_per: Math.max(1, perPage),
  });
  if (error) throw error;
  const obj = (data || {}) as { total?: number; rows?: ArsipRow[] };
  return {
    total: Number(obj.total || 0),
    rows: Array.isArray(obj.rows) ? obj.rows : [],
  };
}

export async function buatPelantikan(
  userId: number,
  judul: string,
  deskripsi: string,
  badge: string,
  fotos: MediaItem[],
  order = 99,
): Promise<number> {
  const { data, error } = await supabase.rpc("buat_pelantikan", {
    p_user_id: userId,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updatePelantikan(
  userId: number,
  id: number,
  judul: string,
  deskripsi: string,
  badge: string,
  fotos: MediaItem[],
  order: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("update_pelantikan", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_deskripsi: deskripsi,
    p_badge: badge,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusPelantikan(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_pelantikan", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
