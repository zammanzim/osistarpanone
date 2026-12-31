import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export type InventarisKondisi =
  | "baik"
  | "rusak_ringan"
  | "rusak_berat"
  | "hilang";

export type InventarisPinjamStatus = "dipinjam" | "dikembalikan";

export const INVENTARIS_KATEGORI = [
  "Audio & Elektronik",
  "Perlengkapan Acara",
  "Atribut & Seragam",
  "Dekorasi",
  "Sekretariat & ATK",
  "Olahraga & Lomba",
  "Lainnya",
] as const;

export const INVENTARIS_KONDISI_OPTIONS: Array<{
  value: InventarisKondisi;
  label: string;
}> = [
  { value: "baik", label: "Baik" },
  { value: "rusak_ringan", label: "Rusak Ringan" },
  { value: "rusak_berat", label: "Rusak Berat" },
  { value: "hilang", label: "Hilang" },
];

export interface InventarisRow {
  id: number;
  kode: string;
  nama: string;
  kategori: string;
  lokasi: string;
  jumlah_total: number;
  kondisi: InventarisKondisi;
  catatan: string;
  foto_path: string;
  created_by: number | null;
  pengunggah: string;
  created_at: string;
  updated_at: string;
}

export interface InventarisPinjamRow {
  id: number;
  barang_id: number;
  peminjam_nama: string;
  peminjam_unit: string;
  peminjam_kontak: string;
  jumlah: number;
  tanggal_pinjam: string;
  jatuh_tempo: string;
  tanggal_kembali: string | null;
  status: InventarisPinjamStatus;
  keperluan: string;
  kondisi_kembali: InventarisKondisi | "";
  catatan_kembali: string;
  foto_pinjam_path: string;
  foto_kembali_path: string;
  created_by: number | null;
  pengunggah: string;
  dikembalikan_oleh: number | null;
  created_at: string;
  updated_at: string;
}

export interface InventarisBarangPayload {
  kode: string;
  nama: string;
  kategori: string;
  lokasi: string;
  jumlah_total: number;
  kondisi: InventarisKondisi;
  catatan: string;
  foto_path: string;
}

export interface InventarisPinjamPayload {
  barang_id: number;
  peminjam_nama: string;
  peminjam_unit: string;
  peminjam_kontak: string;
  jumlah: number;
  tanggal_pinjam: string;
  jatuh_tempo: string;
  keperluan: string;
  foto_pinjam_path: string;
}

export interface InventarisKembaliPayload {
  pinjam_id: number;
  tanggal_kembali: string;
  kondisi_kembali: InventarisKondisi;
  catatan_kembali: string;
  foto_kembali_path: string;
  update_kondisi_barang: boolean;
}

export function isTabelInventarisBelumAda(err: unknown): boolean {
  if (!err) return false;
  const e = err as { code?: string; message?: string };
  const text = `${String(e.code || "")} ${String(e.message || "")}`;
  return /osis_inventaris|42P01|PGRST205|PGRST202|42883|does not exist|schema cache/i.test(
    text,
  );
}

export function formatInventarisError(err: unknown): string {
  const raw =
    err instanceof Error ? err.message : String(err || "Terjadi kesalahan.");
  if (isTabelInventarisBelumAda({ message: raw })) {
    return "Tabel inventaris belum terpasang. Jalankan migrasi-inventaris.sql di Supabase.";
  }
  const m = raw.match(/\((-\d+)\)/);
  const code = m ? m[1] : raw.trim();
  const map: Record<string, string> = {
    "-1": "Kamu tidak punya akses untuk mengelola inventaris.",
    "-2": "Data wajib belum diisi.",
    "-3": "Jumlah tidak valid.",
    "-4": "Barang atau kondisi tidak valid.",
    "-5": "Kode barang sudah dipakai atau stok tersedia tidak mencukupi.",
    "-6": "Barang berstatus rusak berat/hilang tidak dapat dipinjam.",
    ERR_NO_AUTH: "Kamu tidak punya akses untuk mengelola inventaris.",
    ERR_NO_NAMA: "Nama barang wajib diisi.",
    ERR_JUMLAH: "Jumlah harus berupa angka 0 atau lebih.",
    ERR_KONDISI: "Kondisi barang tidak valid.",
    ERR_NOT_FOUND: "Data inventaris tidak ditemukan.",
    ERR_KODE_DUPLIKAT: "Kode barang sudah dipakai oleh barang lain.",
    ERR_STOK_DIPINJAM:
      "Jumlah total tidak boleh kurang dari jumlah unit yang sedang dipinjam.",
    ERR_SEDANG_DIPINJAM:
      "Barang tidak bisa dihapus karena masih ada yang sedang dipinjam.",
    ERR_SUDAH_DIKEMBALIKAN: "Peminjaman ini sudah ditandai dikembalikan.",
  };
  return map[code] || raw;
}

function extDariFile(file: File): string {
  const name = String(file.name || "");
  const idx = name.lastIndexOf(".");
  if (idx >= 0) {
    const ext = name.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
    if (ext) return ext;
  }
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "jpg";
}

export async function uploadFotoInventaris(
  file: File,
  folder: "barang" | "pinjam" | "kembali" = "barang",
): Promise<string> {
  const rand = Math.random().toString(36).slice(2, 8);
  const path = `inventaris/${folder}/${Date.now()}-${rand}.${extDariFile(file)}`;
  return uploadMediaR2(file, path);
}

export async function hapusFotoInventarisBestEffort(
  path: string | null | undefined,
): Promise<void> {
  if (!path) return;
  try {
    await hapusMediaR2(path);
  } catch {
    // Best-effort hapus media lama di R2
  }
}

export async function fetchInventarisList(): Promise<{
  rows: InventarisRow[];
  belumMigrasi: boolean;
}> {
  const batchSize = 1000;
  const rows: InventarisRow[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < 10; batch++) {
    const offset = batch * batchSize;
    const { data, error } = await supabase
      .from("osis_inventaris")
      .select(
        "id, kode, nama, kategori, lokasi, jumlah_total, kondisi, catatan, foto_path, created_by, pengunggah, created_at, updated_at",
      )
      .order("nama", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (error) {
      if (isTabelInventarisBelumAda(error)) {
        return { rows: [], belumMigrasi: true };
      }
      throw error;
    }

    const part = (data || []) as InventarisRow[];
    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({
        ...r,
        id,
        jumlah_total: Number(r.jumlah_total || 0),
        kode: String(r.kode || ""),
        catatan: String(r.catatan || ""),
        foto_path: String(r.foto_path || ""),
        pengunggah: String(r.pengunggah || ""),
      });
    }
    if (part.length < batchSize) break;
  }

  return { rows, belumMigrasi: false };
}

export async function fetchInventarisPinjamList(): Promise<{
  rows: InventarisPinjamRow[];
  belumMigrasi: boolean;
}> {
  const batchSize = 1000;
  const rows: InventarisPinjamRow[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < 10; batch++) {
    const offset = batch * batchSize;
    const { data, error } = await supabase
      .from("osis_inventaris_pinjam")
      .select(
        "id, barang_id, peminjam_nama, peminjam_unit, peminjam_kontak, jumlah, tanggal_pinjam, jatuh_tempo, tanggal_kembali, status, keperluan, kondisi_kembali, catatan_kembali, foto_pinjam_path, foto_kembali_path, created_by, pengunggah, dikembalikan_oleh, created_at, updated_at",
      )
      .order("tanggal_pinjam", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + batchSize - 1);

    if (error) {
      if (isTabelInventarisBelumAda(error)) {
        return { rows: [], belumMigrasi: true };
      }
      throw error;
    }

    const part = (data || []) as InventarisPinjamRow[];
    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({
        ...r,
        id,
        barang_id: Number(r.barang_id),
        jumlah: Number(r.jumlah || 1),
        tanggal_pinjam: String(r.tanggal_pinjam || "").slice(0, 10),
        jatuh_tempo: String(r.jatuh_tempo || "").slice(0, 10),
        tanggal_kembali: r.tanggal_kembali
          ? String(r.tanggal_kembali).slice(0, 10)
          : null,
        peminjam_unit: String(r.peminjam_unit || ""),
        peminjam_kontak: String(r.peminjam_kontak || ""),
        keperluan: String(r.keperluan || ""),
        kondisi_kembali: (r.kondisi_kembali || "") as InventarisKondisi | "",
        catatan_kembali: String(r.catatan_kembali || ""),
        foto_pinjam_path: String(r.foto_pinjam_path || ""),
        foto_kembali_path: String(r.foto_kembali_path || ""),
        pengunggah: String(r.pengunggah || ""),
      });
    }
    if (part.length < batchSize) break;
  }

  return { rows, belumMigrasi: false };
}

export async function createInventaris(params: {
  userId: number;
  payload: InventarisBarangPayload;
}): Promise<number> {
  const { payload } = params;
  const { data, error } = await supabase.rpc("buat_inventaris", {
    p_user_id: params.userId,
    p_kode: payload.kode.trim(),
    p_nama: payload.nama.trim(),
    p_kategori: payload.kategori,
    p_lokasi: payload.lokasi.trim(),
    p_jumlah_total: payload.jumlah_total,
    p_kondisi: payload.kondisi,
    p_catatan: payload.catatan.trim(),
    p_foto_path: payload.foto_path.trim(),
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateInventaris(params: {
  userId: number;
  id: number;
  payload: InventarisBarangPayload;
}): Promise<void> {
  const { payload } = params;
  const { data, error } = await supabase.rpc("update_inventaris", {
    p_user_id: params.userId,
    p_id: params.id,
    p_kode: payload.kode.trim(),
    p_nama: payload.nama.trim(),
    p_kategori: payload.kategori,
    p_lokasi: payload.lokasi.trim(),
    p_jumlah_total: payload.jumlah_total,
    p_kondisi: payload.kondisi,
    p_catatan: payload.catatan.trim(),
    p_foto_path: payload.foto_path.trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteInventaris(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_inventaris", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function pinjamInventaris(params: {
  userId: number;
  payload: InventarisPinjamPayload;
}): Promise<number> {
  const { payload } = params;
  const { data, error } = await supabase.rpc("pinjam_inventaris", {
    p_user_id: params.userId,
    p_barang_id: payload.barang_id,
    p_peminjam_nama: payload.peminjam_nama.trim(),
    p_peminjam_unit: payload.peminjam_unit.trim(),
    p_peminjam_kontak: payload.peminjam_kontak.trim(),
    p_jumlah: payload.jumlah,
    p_tanggal_pinjam: payload.tanggal_pinjam,
    p_jatuh_tempo: payload.jatuh_tempo,
    p_keperluan: payload.keperluan.trim(),
    p_foto_pinjam_path: payload.foto_pinjam_path.trim(),
  });
  if (error) throw error;
  return cekId(data);
}

export async function kembalikanInventaris(params: {
  userId: number;
  payload: InventarisKembaliPayload;
}): Promise<void> {
  const { payload } = params;
  const { data, error } = await supabase.rpc("kembalikan_inventaris", {
    p_user_id: params.userId,
    p_pinjam_id: payload.pinjam_id,
    p_tanggal_kembali: payload.tanggal_kembali,
    p_kondisi_kembali: payload.kondisi_kembali,
    p_catatan_kembali: payload.catatan_kembali.trim(),
    p_foto_kembali_path: payload.foto_kembali_path.trim(),
    p_update_kondisi_barang: payload.update_kondisi_barang,
  });
  if (error) throw error;
  cekOk(data);
}

export async function deletePinjamInventaris(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_pinjam_inventaris", {
    p_user_id: params.userId,
    p_pinjam_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}
