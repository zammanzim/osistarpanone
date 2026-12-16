import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface PimpinanRow {
  tahun: number;
  ketua_nama?: string | null;
  wakil_nama?: string | null;
  ketua_foto?: string | null;
  wakil_foto?: string | null;
  foto_angkatan?: string | null;
}

export interface PengurusRow {
  id: number;
  tahun: number;
  nama: string;
  jabatan?: string | null;
  urutan?: number | null;
  foto?: string | null;
  panggilan?: string | null;
  nama_panggilan?: string | null;
  ttl?: string | null;
  tempat_tanggal_lahir?: string | null;
  tempat_lahir?: string | null;
  kelas?: string | null;
  visi?: string | null;
  misi?: string | null;
  motto?: string | null;
  ig?: string | null;
  instagram?: string | null;
  wa?: string | null;
  whatsapp?: string | null;
  no_wa?: string | null;
  tiktok?: string | null;
  username?: string | null;
}

export interface SekbidRow {
  id: number;
  nama: string;
  kategori?: string | null;
  icon?: string | null;
  deskripsi?: string | null;
  urutan?: number | null;
  foto?: string | null;
}

export type MediaItem = string | { path: string; caption?: string };

export interface PrestasiRow {
  id: number;
  tag?: string | null;
  caption?: string | null;
  fotos: MediaItem[];
  display_order?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
}

export interface KegiatanRow {
  id: number;
  judul: string;
  deskripsi?: string | null;
  badge?: string | null;
  fotos: MediaItem[];
  display_order?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
}

export function labelTahun(thn: number): string {
  if (thn >= 2023) return `ADIABI JILID ${thn - 2022}`;
  return `Angkatan ${thn - 2009}`;
}

export function isVideoFile(file: File): boolean {
  const t = String(file.type || "").toLowerCase();
  if (t.startsWith("video/")) return true;
  return /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name || "");
}

export function isVideoOk(file: File): boolean {
  const t = String(file.type || "").toLowerCase();
  if (["video/mp4", "video/webm", "video/quicktime"].includes(t)) return true;
  return /\.(mp4|webm|mov)$/i.test(file.name || "");
}

export function pilahMediaFiles(files: File[]) {
  const valid: File[] = [];
  let tolakTipe = 0;
  let tolakBesar = 0;
  for (const f of files) {
    const okImg = Boolean(f && f.type && f.type.startsWith("image/"));
    const okVid = isVideoOk(f);
    if (!okImg && !okVid) {
      tolakTipe += 1;
      continue;
    }
    if (okVid && f.size > 100 * 1024 * 1024) {
      tolakBesar += 1;
      continue;
    }
    valid.push(f);
  }
  return { valid, tolakTipe, tolakBesar };
}

export function getMediaPath(item: MediaItem | undefined): string {
  if (!item) return "";
  return typeof item === "string" ? item : item.path || "";
}

export function getMediaCaption(item: MediaItem | undefined): string {
  if (!item || typeof item === "string") return "";
  return item.caption || "";
}

// ===== PIMPINAN =====
export async function getPimpinan(): Promise<PimpinanRow[]> {
  const { data, error } = await supabase
    .from("pimpinan")
    .select("*")
    .order("tahun", { ascending: true });
  if (error) throw error;
  return (data || []) as PimpinanRow[];
}

export async function simpanPimpinan(userId: number, row: PimpinanRow): Promise<void> {
  const { data, error } = await supabase.rpc("simpan_pimpinan", {
    p_user_id: userId,
    p_tahun: row.tahun,
    p_ketua_nama: row.ketua_nama || "",
    p_wakil_nama: row.wakil_nama || "",
    p_ketua_foto: row.ketua_foto || "",
    p_wakil_foto: row.wakil_foto || "",
    p_foto_angkatan: row.foto_angkatan || "",
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusPimpinan(userId: number, tahun: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_pimpinan", {
    p_user_id: userId,
    p_tahun: tahun,
  });
  if (error) throw error;
  cekOk(data);
}

// ===== PENGURUS =====
export async function getPengurus(): Promise<PengurusRow[]> {
  const { data, error } = await supabase
    .from("pengurus")
    .select("*")
    .order("tahun", { ascending: true })
    .order("urutan", { ascending: true });
  if (error) throw error;
  return (data || []) as PengurusRow[];
}

export async function getPengurusSaya(userId: number): Promise<PengurusRow | null> {
  if (!userId) return null;
  const { data, error } = await supabase.rpc("pengurus_saya", { p_user_id: userId });
  if (error) throw error;
  return (data as PengurusRow | null) || null;
}

export async function tambahPengurus(
  userId: number,
  row: Partial<PengurusRow> & { tahun: number },
): Promise<number> {
  const { data, error } = await supabase.rpc("tambah_pengurus", {
    p_user_id: userId,
    p_tahun: row.tahun,
    p_nama: row.nama || "",
    p_jabatan: row.jabatan || "",
    p_urutan: row.urutan ?? 99,
    p_foto: row.foto || "",
    p_panggilan: row.panggilan || "",
    p_ttl: row.ttl || "",
    p_visi: row.visi || "",
    p_misi: row.misi || "",
    p_ig: row.ig || "",
    p_wa: row.wa || "",
    p_tiktok: row.tiktok || "",
    p_motto: row.motto || "",
    p_kelas: row.kelas || "",
    p_username: row.username || "",
  });
  if (error) throw error;
  return cekId(data);
}

export async function updatePengurus(
  userId: number,
  id: number,
  row: Partial<PengurusRow>,
): Promise<void> {
  const bio = (k: keyof PengurusRow) => (k in row ? String(row[k] ?? "") : null);
  const { data, error } = await supabase.rpc("update_pengurus", {
    p_user_id: userId,
    p_id: id,
    p_nama: row.nama || "",
    p_jabatan: row.jabatan || "",
    p_urutan: row.urutan ?? 99,
    p_foto: "foto" in row ? row.foto || "" : null,
    p_panggilan: bio("panggilan"),
    p_ttl: bio("ttl"),
    p_visi: bio("visi"),
    p_misi: bio("misi"),
    p_ig: bio("ig"),
    p_wa: bio("wa"),
    p_tiktok: bio("tiktok"),
    p_motto: bio("motto"),
    p_kelas: bio("kelas"),
    p_username: bio("username"),
  });
  if (error) throw error;
  cekOk(data);
}

export async function updatePengurusSendiri(
  userId: number,
  id: number,
  row: {
    panggilan?: string;
    ttl?: string;
    kelas?: string;
    visi?: string;
    misi?: string;
    ig?: string;
    wa?: string;
    tiktok?: string;
    motto?: string;
    foto?: string;
  },
): Promise<void> {
  const { data, error } = await supabase.rpc("update_pengurus_sendiri", {
    p_user_id: userId,
    p_id: id,
    p_panggilan: row.panggilan || "",
    p_ttl: row.ttl || "",
    p_kelas: row.kelas || "",
    p_visi: row.visi || "",
    p_misi: row.misi || "",
    p_ig: row.ig || "",
    p_wa: row.wa || "",
    p_tiktok: row.tiktok || "",
    p_motto: row.motto || "",
    p_foto: row.foto || "",
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusPengurus(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_pengurus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// ===== SEKBID =====
export async function getSekbid(): Promise<SekbidRow[]> {
  const { data, error } = await supabase
    .from("sekbid")
    .select("*")
    .order("urutan", { ascending: true });
  if (error) throw error;
  return (data || []) as SekbidRow[];
}

// ===== PRESTASI =====
export async function getPrestasi(limit = 12, offset = 0): Promise<PrestasiRow[]> {
  const { data, error } = await supabase
    .from("prestasi")
    .select("id, tag, caption, fotos, display_order, pengunggah, created_at")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data || []) as PrestasiRow[];
}

export async function buatPrestasi(
  userId: number,
  tag: string,
  caption: string,
  fotos: MediaItem[],
  order = 99,
): Promise<number> {
  const { data, error } = await supabase.rpc("buat_prestasi", {
    p_user_id: userId,
    p_tag: tag,
    p_caption: caption,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updatePrestasi(
  userId: number,
  id: number,
  tag: string,
  caption: string,
  fotos: MediaItem[],
  order: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("update_prestasi", {
    p_user_id: userId,
    p_id: id,
    p_tag: tag,
    p_caption: caption,
    p_fotos: fotos,
    p_display_order: order,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusPrestasi(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_prestasi", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// ===== KEGIATAN =====
export async function getKegiatan(limit = 12, offset = 0): Promise<KegiatanRow[]> {
  const { data, error } = await supabase
    .from("kegiatan")
    .select("id, judul, deskripsi, badge, fotos, display_order, pengunggah, created_at")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data || []) as KegiatanRow[];
}

export async function buatKegiatan(
  userId: number,
  judul: string,
  deskripsi: string,
  badge: string,
  fotos: MediaItem[],
  order = 99,
): Promise<number> {
  const { data, error } = await supabase.rpc("buat_kegiatan", {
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

export async function updateKegiatan(
  userId: number,
  id: number,
  judul: string,
  deskripsi: string,
  badge: string,
  fotos: MediaItem[],
  order: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("update_kegiatan", {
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

export async function hapusKegiatan(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_kegiatan", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
