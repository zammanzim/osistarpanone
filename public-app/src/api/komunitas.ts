import { cekId, cekOk, getDeviceId, supabase } from "@/lib/supabase";

// ===== ASPIRASI =====
export interface AspirasiRow {
  id: number;
  device_id?: string | null;
  nama?: string | null;
  kelas?: string | null;
  isi: string;
  is_private?: boolean;
  balasan?: string | null;
  dibalas_oleh?: string | null;
  dibalas_at?: string | null;
  created_at: string;
}

export async function getAspirasi(limit = 15, offset = 0): Promise<AspirasiRow[]> {
  const { data, error } = await supabase.rpc("aspirasi_list_publik", {
    p_device_id: getDeviceId(),
    p_limit: limit,
    p_offset: offset,
  });
  if (!error && Array.isArray(data)) {
    return data as AspirasiRow[];
  }
  if (error && !/aspirasi_list_publik|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
    throw error;
  }
  const fb = await supabase
    .from("aspirasi")
    .select("id, nama, kelas, isi, is_private, balasan, dibalas_oleh, dibalas_at, created_at")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (fb.error) throw fb.error;
  return ((fb.data || []) as AspirasiRow[]).map((r) => ({ ...r, device_id: "" }));
}

export async function cekStatusAspirasi(): Promise<"BUKA" | "TUTUP"> {
  try {
    const { data, error } = await supabase
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "status_aspirasi")
      .maybeSingle();
    if (error) return "BUKA";
    return String(data?.nilai || "BUKA").trim().toUpperCase() === "TUTUP" ? "TUTUP" : "BUKA";
  } catch {
    return "BUKA";
  }
}

export async function getBatasAspirasi(): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "batas_harian_aspirasi")
      .maybeSingle();
    if (error) return 1;
    const n = Number.parseInt(String(data?.nilai ?? "1").trim(), 10);
    return Number.isFinite(n) && n >= 0 ? Math.min(50, n) : 1;
  } catch {
    return 1;
  }
}

export async function kirimAspirasi(
  nama: string,
  kelas: string,
  isi: string,
  isPrivate = false,
): Promise<void> {
  const { data, error } = await supabase.rpc("kirim_aspirasi_terbatas", {
    p_device_id: getDeviceId(),
    p_nama: nama,
    p_kelas: kelas,
    p_isi: isi,
    p_is_private: Boolean(isPrivate),
  });
  if (error) throw error;
  cekOk(data);
}

export async function editAspirasiSendiri(
  id: number,
  nama: string,
  kelas: string,
  isi: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("edit_aspirasi_own", {
    p_device_id: getDeviceId(),
    p_id: id,
    p_nama: nama,
    p_kelas: kelas,
    p_isi: isi,
  });
  if (error) throw error;
  cekOk(data);
}

export async function editAspirasiOsis(
  userId: number,
  id: number,
  nama: string,
  kelas: string,
  isi: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("edit_aspirasi_osis", {
    p_user_id: userId,
    p_id: id,
    p_nama: nama,
    p_kelas: kelas,
    p_isi: isi,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusAspirasiSendiri(id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_aspirasi_own", {
    p_device_id: getDeviceId(),
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusAspirasiOsis(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_aspirasi_osis", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function balasAspirasiOsis(
  userId: number,
  id: number,
  balasan: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("balas_aspirasi_osis", {
    p_user_id: userId,
    p_id: id,
    p_balasan: balasan,
  });
  if (error) throw error;
  cekOk(data);
}

// ===== LAGU REQUEST =====
export interface LaguRow {
  id: number;
  device_id?: string | null;
  judul: string;
  penyanyi: string;
  pesan?: string | null;
  nama?: string | null;
  selesai?: boolean;
  balasan?: string | null;
  dibalas_oleh?: string | null;
  dibalas_at?: string | null;
  created_at: string;
}

export async function getRequestLagu(batas = 30): Promise<LaguRow[]> {
  const n = Math.min(200, Math.max(1, batas));
  const { data, error } = await supabase.rpc("lagu_list_publik", {
    p_device_id: getDeviceId(),
    p_batas: n,
  });
  if (!error && Array.isArray(data)) {
    return data as LaguRow[];
  }
  if (error && !/lagu_list_publik|PGRST202|42883|not found|does not exist/i.test(String(error.message || ""))) {
    throw error;
  }
  const fb = await supabase
    .from("lagu_requests")
    .select("id, judul, penyanyi, pesan, nama, selesai, balasan, dibalas_oleh, dibalas_at, created_at")
    .order("created_at", { ascending: false })
    .range(0, n - 1);
  if (fb.error) throw fb.error;
  return ((fb.data || []) as LaguRow[]).map((r) => ({ ...r, device_id: "" }));
}

export async function getLaguCount(): Promise<number> {
  const { count, error } = await supabase
    .from("lagu_requests")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count || 0;
}

export async function cekStatusLagu(): Promise<"BUKA" | "TUTUP"> {
  try {
    const { data, error } = await supabase
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "status_lagu")
      .maybeSingle();
    if (error) return "BUKA";
    return String(data?.nilai || "BUKA").trim().toUpperCase() === "TUTUP" ? "TUTUP" : "BUKA";
  } catch {
    return "BUKA";
  }
}

export async function getBatasLagu(): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("pengaturan")
      .select("nilai")
      .eq("kunci", "batas_harian_lagu")
      .maybeSingle();
    if (error) return 1;
    const n = Number.parseInt(String(data?.nilai ?? "1").trim(), 10);
    return Number.isFinite(n) && n >= 0 ? Math.min(50, n) : 1;
  } catch {
    return 1;
  }
}

export async function kirimRequestLagu(
  judul: string,
  penyanyi: string,
  pesan: string,
  nama: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("kirim_lagu_terbatas", {
    p_device_id: getDeviceId(),
    p_judul: judul,
    p_penyanyi: penyanyi,
    p_pesan: pesan,
    p_nama: nama,
  });
  if (error) throw error;
  cekOk(data);
}

export async function editLaguSendiri(
  id: number,
  judul: string,
  penyanyi: string,
  pesan: string,
  nama: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("edit_lagu_own", {
    p_device_id: getDeviceId(),
    p_id: id,
    p_judul: judul,
    p_penyanyi: penyanyi,
    p_pesan: pesan,
    p_nama: nama,
  });
  if (error) throw error;
  cekOk(data);
}

export async function editLaguOsis(
  userId: number,
  id: number,
  judul: string,
  penyanyi: string,
  pesan: string,
  nama: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("edit_lagu_osis", {
    p_user_id: userId,
    p_id: id,
    p_judul: judul,
    p_penyanyi: penyanyi,
    p_pesan: pesan,
    p_nama: nama,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusLaguSendiri(id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_lagu_own", {
    p_device_id: getDeviceId(),
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusLaguOsis(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_lagu_osis", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function balasLaguOsis(
  userId: number,
  id: number,
  balasan: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("balas_lagu_osis", {
    p_user_id: userId,
    p_id: id,
    p_balasan: balasan,
  });
  if (error) throw error;
  cekOk(data);
}

export async function tandaiLaguSelesai(
  userId: number,
  id: number,
  selesai = true,
): Promise<void> {
  const { data, error } = await supabase.rpc("tandai_lagu_selesai", {
    p_user_id: userId,
    p_id: id,
    p_selesai: Boolean(selesai),
  });
  if (error) throw error;
  cekOk(data);
}

// ===== INFORMASI PUBLIK =====
export type InfoKategori = "pengumuman" | "libur" | "acara" | "penting";

export interface InformasiPublikRow {
  id: number;
  judul: string;
  kategori: InfoKategori | string;
  slug?: string | null;
  ringkasan?: string | null;
  isi?: string | null;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
  waktu?: string | null;
  lokasi?: string | null;
  sasaran?: string | null;
  link_lampiran?: string | null;
  label_lampiran?: string | null;
  is_pinned?: boolean;
  pengunggah?: string | null;
  created_by?: number | null;
  created_at: string;
  updated_at?: string | null;
}

export interface InformasiPublikPayload {
  judul: string;
  kategori: string;
  ringkasan: string;
  isi: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  waktu: string;
  lokasi: string;
  sasaran: string;
  link_lampiran: string;
  label_lampiran: string;
  is_pinned: boolean;
  slug: string;
}

const INFO_PUBLIK_KOLOM =
  "id, judul, kategori, slug, ringkasan, isi, tanggal_mulai, tanggal_selesai, waktu, lokasi, sasaran, link_lampiran, label_lampiran, is_pinned, pengunggah, created_by, created_at, updated_at";

export async function getInformasiPublikList(
  limit = 12,
  offset = 0,
  maxAgeMs?: number,
): Promise<InformasiPublikRow[]> {
  let query = supabase.from("informasi_publik").select(INFO_PUBLIK_KOLOM);
  if (maxAgeMs !== undefined) {
    const now = Date.now();
    query = query
      .gt("created_at", new Date(now - maxAgeMs).toISOString())
      .lte("created_at", new Date(now).toISOString());
  }
  const { data, error } = await query
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data || []) as InformasiPublikRow[];
}

export async function buatInformasiPublik(
  userId: number,
  f: InformasiPublikPayload,
): Promise<number> {
  const { data, error } = await supabase.rpc("buat_informasi_publik", {
    p_user_id: userId,
    p_judul: f.judul,
    p_kategori: f.kategori || "pengumuman",
    p_ringkasan: f.ringkasan || "",
    p_isi: f.isi || "",
    p_tanggal_mulai: f.tanggal_mulai || "",
    p_tanggal_selesai: f.tanggal_selesai || "",
    p_waktu: f.waktu || "",
    p_lokasi: f.lokasi || "",
    p_sasaran: f.sasaran || "",
    p_link_lampiran: f.link_lampiran || "",
    p_label_lampiran: f.label_lampiran || "",
    p_is_pinned: Boolean(f.is_pinned),
    p_slug: f.slug || "",
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateInformasiPublik(
  userId: number,
  id: number,
  f: InformasiPublikPayload,
): Promise<void> {
  const { data, error } = await supabase.rpc("update_informasi_publik", {
    p_user_id: userId,
    p_id: id,
    p_judul: f.judul,
    p_kategori: f.kategori ?? null,
    p_ringkasan: f.ringkasan ?? null,
    p_isi: f.isi ?? null,
    p_tanggal_mulai: f.tanggal_mulai ?? null,
    p_tanggal_selesai: f.tanggal_selesai ?? null,
    p_waktu: f.waktu ?? null,
    p_lokasi: f.lokasi ?? null,
    p_sasaran: f.sasaran ?? null,
    p_link_lampiran: f.link_lampiran ?? null,
    p_label_lampiran: f.label_lampiran ?? null,
    p_is_pinned: f.is_pinned ?? null,
    p_slug: f.slug ?? null,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusInformasiPublik(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_informasi_publik", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
