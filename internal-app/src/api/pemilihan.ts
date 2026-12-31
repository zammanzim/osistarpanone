import { getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { supabase } from "@/lib/supabase";

export type PemilihanStatus = "draft" | "aktif" | "ditutup" | "diumumkan";
export type PemilihanMode = "token" | "bilik" | "terbuka";
export type PemilihanHasilVisibilitas = "live" | "terkunci" | "setelah_tutup";
export type PemilihanJadwalState = "belum_buka" | "berlangsung" | "selesai";

export interface PemilihanAnggotaItem {
  nama: string;
  kelas?: string;
  peran?: string;
}

export interface PemilihanPengaturan {
  pesan_sukses?: string;
  catatan_bilik?: string;
}

export interface PemilihanSummary {
  id: number;
  angkatan_id: number;
  kode: string;
  judul: string;
  deskripsi: string;
  status: PemilihanStatus;
  mode_verifikasi: PemilihanMode;
  hasil_visibilitas: PemilihanHasilVisibilitas;
  izinkan_preview: boolean;
  wajib_kelas: boolean;
  buka_at: string | null;
  tutup_at: string | null;
  pengaturan: PemilihanPengaturan;
  created_by: number | null;
  pengunggah: string;
  created_at: string;
  updated_at: string;
  posisi_count?: number;
  kandidat_count?: number;
  pemilih_count?: number;
  pemilih_sudah_count?: number;
  suara_masuk_count: number;
  boleh_lihat_hasil: boolean;
}

export interface PemilihanKandidat {
  id: number | null;
  pemilihan_id?: number;
  posisi_id?: number;
  no_urut: number;
  nama: string;
  subjudul: string;
  anggota: PemilihanAnggotaItem[];
  foto_path: string;
  visi: string;
  misi: string;
  program: string;
  created_at?: string;
  suara_count?: number;
}

export interface PemilihanPosisi {
  id: number | null;
  pemilihan_id?: number;
  urutan: number;
  nama: string;
  deskripsi: string;
  min_pilih: number;
  max_pilih: number;
  wajib: boolean;
  created_at?: string;
  suara_count?: number;
  kandidat: PemilihanKandidat[];
}

export interface PemilihanDetailResponse {
  event: PemilihanSummary;
  posisi: PemilihanPosisi[];
}

export interface PemilihanSavePayload {
  kode?: string;
  judul: string;
  deskripsi?: string;
  status?: PemilihanStatus;
  mode_verifikasi?: PemilihanMode;
  hasil_visibilitas?: PemilihanHasilVisibilitas;
  izinkan_preview?: boolean;
  wajib_kelas?: boolean;
  buka_at?: string | null;
  tutup_at?: string | null;
  pengaturan?: PemilihanPengaturan;
  posisi?: Array<{
    id?: number | null;
    nama: string;
    deskripsi?: string;
    min_pilih: number;
    max_pilih: number;
    wajib: boolean;
    kandidat: Array<{
      id?: number | null;
      no_urut: number;
      nama: string;
      subjudul?: string;
      anggota?: PemilihanAnggotaItem[];
      foto_path?: string;
      visi?: string;
      misi?: string;
      program?: string;
    }>;
  }>;
}

export interface PemilihanPemilihRow {
  id: number;
  pemilihan_id: number;
  token: string;
  nama: string;
  kelas: string;
  nis: string;
  sumber: "dpt" | "massal" | "bilik";
  aktif: boolean;
  sudah_memilih: boolean;
  memilih_at: string | null;
  resi_kode: string;
  dibuka_oleh: number | null;
  created_at: string;
}

export interface PemilihanTerbukaLogRow {
  id: number;
  pemilihan_id: number;
  nama: string;
  kelas: string;
  resi_kode: string;
  created_at: string;
}

export interface PemilihanPemilihListResponse {
  pemilih: PemilihanPemilihRow[];
  terbuka_log: PemilihanTerbukaLogRow[];
}

export interface PemilihanBilikSesiResponse {
  ok: true;
  pemilih_id: number;
  token: string;
  nama: string;
  kelas: string;
}

export interface PemilihanRekapKandidat {
  id: number;
  no_urut: number;
  nama: string;
  subjudul: string;
  anggota: PemilihanAnggotaItem[];
  foto_path: string;
  suara: number;
  persen: number;
}

export interface PemilihanRekapPosisi {
  id: number;
  urutan: number;
  nama: string;
  min_pilih: number;
  max_pilih: number;
  wajib: boolean;
  total_pilih: number;
  pemilih_mengisi: number;
  abstain: number;
  kandidat: PemilihanRekapKandidat[];
}

export interface PemilihanPartisipasiKelas {
  kelas: string;
  total: number;
  sudah: number;
}

export interface PemilihanRekapResponse {
  event: {
    id: number;
    kode: string;
    judul: string;
    status: PemilihanStatus;
    mode_verifikasi: PemilihanMode;
    hasil_visibilitas: PemilihanHasilVisibilitas;
    buka_at: string | null;
    tutup_at: string | null;
    boleh_lihat_hasil: boolean;
  };
  total_suara_masuk: number;
  total_amplop_terisi: number;
  total_pemilih: number;
  total_sudah_memilih: number;
  posisi: PemilihanRekapPosisi[];
  partisipasi_kelas: PemilihanPartisipasiKelas[];
}

export interface PemilihanPublikEvent {
  id: number;
  kode: string;
  judul: string;
  deskripsi: string;
  status: PemilihanStatus;
  mode_verifikasi: PemilihanMode;
  hasil_visibilitas: PemilihanHasilVisibilitas;
  izinkan_preview: boolean;
  wajib_kelas: boolean;
  buka_at: string | null;
  tutup_at: string | null;
  pengaturan: PemilihanPengaturan;
  jadwal_state: PemilihanJadwalState;
  boleh_lihat_hasil: boolean;
  sudah_memilih_device: boolean;
  resi_device: string;
}

export interface PemilihanPublikInfoResponse {
  event: PemilihanPublikEvent;
  posisi: PemilihanPosisi[];
}

export interface PemilihanPublikTokenCheckResponse {
  ok: true;
  mode?: "terbuka";
  nama?: string;
  kelas?: string;
  sumber?: "dpt" | "massal" | "bilik";
}

export interface PemilihanPublikSubmitResponse {
  ok: true;
  resi_kode: string;
  boleh_lihat_hasil: boolean;
  submitted_at: string;
}

export interface PemilihanPublikHasilResponse {
  event: {
    kode: string;
    judul: string;
    deskripsi: string;
    status: PemilihanStatus;
    hasil_visibilitas: PemilihanHasilVisibilitas;
    buka_at: string | null;
    tutup_at: string | null;
    boleh_lihat_hasil: boolean;
  };
  hasil: {
    total_suara_masuk: number;
    posisi: Array<{
      id: number;
      urutan: number;
      nama: string;
      max_pilih: number;
      total_pilih: number;
      kandidat: PemilihanRekapKandidat[];
    }>;
  } | null;
}

const ERR_MESSAGES: Record<string, string> = {
  ERR_NO_AUTH: "Kamu tidak punya izin untuk mengakses fitur pemilihan ini.",
  ERR_NOT_FOUND: "Data pemilihan tidak ditemukan atau masih berstatus draft.",
  ERR_INVALID_PAYLOAD: "Format data pemilihan tidak valid.",
  ERR_INVALID_TITLE: "Judul pemilihan wajib diisi.",
  ERR_INVALID_MODE: "Mode verifikasi tidak valid.",
  ERR_INVALID_STATUS: "Status pemilihan tidak valid.",
  ERR_INVALID_SCHEDULE: "Waktu tutup harus lebih akhir dari waktu buka.",
  ERR_INVALID_ACTION: "Aksi pemilih tidak valid.",
  ERR_INVALID_IDENTITY: "Lengkapi nama dan kelas terlebih dahulu.",
  ERR_INVALID_CHOICE:
    "Pilihan surat suara belum sesuai aturan jumlah minimal/maksimal.",
  ERR_KODE_TAKEN: "Kode/slug pemilihan sudah dipakai. Gunakan kode lain.",
  ERR_HAS_VOTES:
    "Posisi atau kandidat yang sudah menerima suara tidak bisa dihapus.",
  ERR_TOKEN_INVALID: "Token pemilih tidak ditemukan. Periksa kembali kode kamu.",
  ERR_TOKEN_INACTIVE: "Token pemilih sedang dinonaktifkan panitia.",
  ERR_ALREADY_VOTED: "Hak pilih ini sudah digunakan sebelumnya.",
  ERR_NOT_ACTIVE: "Pemungutan suara belum dibuka atau sedang dijeda panitia.",
  ERR_NOT_OPEN_YET: "Pemungutan suara belum memasuki jadwal buka.",
  ERR_CLOSED: "Pemungutan suara sudah ditutup.",
};

function unwrapRpcError(data: unknown): void {
  if (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    "error" in data &&
    typeof (data as { error?: unknown }).error === "string"
  ) {
    throw new Error((data as { error: string }).error);
  }
}

export function isMissingPemilihanSchemaError(err: unknown): boolean {
  const msg = String(
    err instanceof Error ? err.message : (err as { message?: string })?.message || err || "",
  ).toLowerCase();
  const code = String((err as { code?: string })?.code || "").toUpperCase();
  return (
    code === "PGRST202" ||
    code === "42P01" ||
    code === "42883" ||
    msg.includes("pemilihan_daftar") ||
    msg.includes("pemilihan_publik_info") ||
    msg.includes("could not find the function") ||
    msg.includes("does not exist")
  );
}

export function translatePemilihanError(err: unknown): string {
  const raw = String(
    err instanceof Error ? err.message : (err as { message?: string })?.message || err || "",
  ).trim();
  if (!raw) return "Terjadi kesalahan saat memproses pemilihan.";
  if (ERR_MESSAGES[raw]) return ERR_MESSAGES[raw];
  for (const [code, label] of Object.entries(ERR_MESSAGES)) {
    if (raw.includes(code)) return label;
  }
  return raw;
}

export function getPemilihanFotoUrl(path: string | null | undefined): string {
  if (!path) return "";
  return getFoto(path);
}

export async function uploadPemilihanFoto(
  file: File,
  eventKode = "event",
): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const slug =
    eventKode
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 32) || "event";
  const rand = Math.random().toString(36).slice(2, 8);
  const path = `pemilihan/${slug}/${Date.now()}-${rand}.${ext || "jpg"}`;
  return uploadMediaR2(file, path);
}

export async function deletePemilihanFoto(
  path: string | null | undefined,
): Promise<void> {
  if (!path || path.startsWith("http")) return;
  await hapusMediaR2(path);
}

// ================= RPC INTERNAL =================

export async function fetchPemilihanList(
  userId: number,
  angkatanId?: number | null,
): Promise<PemilihanSummary[]> {
  const { data, error } = await supabase.rpc("pemilihan_daftar", {
    p_user_id: userId,
    p_angkatan_id: angkatanId ?? null,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return Array.isArray(data) ? (data as PemilihanSummary[]) : [];
}

export async function fetchPemilihanDetail(
  userId: number,
  id: number,
): Promise<PemilihanDetailResponse> {
  const { data, error } = await supabase.rpc("pemilihan_detail", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanDetailResponse;
}

export async function savePemilihan(
  userId: number,
  id: number | null,
  payload: PemilihanSavePayload,
  angkatanId?: number | null,
): Promise<PemilihanDetailResponse> {
  const { data, error } = await supabase.rpc("pemilihan_simpan", {
    p_user_id: userId,
    p_id: id,
    p_payload: payload,
    p_angkatan_id: angkatanId ?? null,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanDetailResponse;
}

export async function setPemilihanStatus(
  userId: number,
  id: number,
  status: PemilihanStatus,
): Promise<{ ok: true; id: number; status: PemilihanStatus; boleh_lihat_hasil: boolean }> {
  const { data, error } = await supabase.rpc("pemilihan_set_status", {
    p_user_id: userId,
    p_id: id,
    p_status: status,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as {
    ok: true;
    id: number;
    status: PemilihanStatus;
    boleh_lihat_hasil: boolean;
  };
}

export async function deletePemilihan(
  userId: number,
  id: number,
): Promise<{ ok: true; id: number }> {
  const { data, error } = await supabase.rpc("pemilihan_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as { ok: true; id: number };
}

export async function fetchPemilihanPemilihList(
  userId: number,
  pemilihanId: number,
): Promise<PemilihanPemilihListResponse> {
  const { data, error } = await supabase.rpc("pemilihan_pemilih_list", {
    p_user_id: userId,
    p_pemilihan_id: pemilihanId,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanPemilihListResponse;
}

export async function tambahPemilihanPemilih(
  userId: number,
  pemilihanId: number,
  opts: {
    items?: Array<{ nama: string; kelas?: string; nis?: string }>;
    generateCount?: number;
    kelasDefault?: string;
  },
): Promise<{ ok: true; added: number }> {
  const { data, error } = await supabase.rpc("pemilihan_pemilih_tambah", {
    p_user_id: userId,
    p_pemilihan_id: pemilihanId,
    p_items: opts.items ?? [],
    p_generate_count: opts.generateCount ?? 0,
    p_kelas_default: opts.kelasDefault ?? "",
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as { ok: true; added: number };
}

export async function aksiPemilihanPemilih(
  userId: number,
  pemilihanId: number,
  pemilihId: number,
  aksi: "aktifkan" | "nonaktifkan" | "reset_pilih" | "hapus",
): Promise<{ ok: true; id: number; aksi: string }> {
  const { data, error } = await supabase.rpc("pemilihan_pemilih_aksi", {
    p_user_id: userId,
    p_pemilihan_id: pemilihanId,
    p_pemilih_id: pemilihId,
    p_aksi: aksi,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as { ok: true; id: number; aksi: string };
}

export async function buatSesiBilikPemilihan(
  userId: number,
  pemilihanId: number,
  opts: { pemilihId?: number | null; nama?: string; kelas?: string },
): Promise<PemilihanBilikSesiResponse> {
  const { data, error } = await supabase.rpc("pemilihan_bilik_buat_sesi", {
    p_user_id: userId,
    p_pemilihan_id: pemilihanId,
    p_pemilih_id: opts.pemilihId ?? null,
    p_nama: opts.nama ?? "",
    p_kelas: opts.kelas ?? "",
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanBilikSesiResponse;
}

export async function fetchPemilihanRekap(
  userId: number,
  pemilihanId: number,
): Promise<PemilihanRekapResponse> {
  const { data, error } = await supabase.rpc("pemilihan_rekap", {
    p_user_id: userId,
    p_pemilihan_id: pemilihanId,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanRekapResponse;
}

// ================= RPC PUBLIK =================

export async function fetchPemilihanPublikInfo(
  kode: string,
  deviceId = "",
): Promise<PemilihanPublikInfoResponse> {
  const { data, error } = await supabase.rpc("pemilihan_publik_info", {
    p_kode: kode,
    p_device_id: deviceId,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanPublikInfoResponse;
}

export async function cekTokenPemilihanPublik(
  kode: string,
  token: string,
): Promise<PemilihanPublikTokenCheckResponse> {
  const { data, error } = await supabase.rpc("pemilihan_publik_cek_token", {
    p_kode: kode,
    p_token: token,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanPublikTokenCheckResponse;
}

export async function submitPemilihanPublik(params: {
  kode: string;
  pilihan: Record<string, number[]>;
  token?: string;
  nama?: string;
  kelas?: string;
  deviceId?: string;
}): Promise<PemilihanPublikSubmitResponse> {
  const { data, error } = await supabase.rpc("pemilihan_publik_submit", {
    p_kode: params.kode,
    p_pilihan: params.pilihan,
    p_token: params.token ?? "",
    p_nama: params.nama ?? "",
    p_kelas: params.kelas ?? "",
    p_device_id: params.deviceId ?? "",
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanPublikSubmitResponse;
}

export async function fetchPemilihanPublikHasil(
  kode: string,
): Promise<PemilihanPublikHasilResponse> {
  const { data, error } = await supabase.rpc("pemilihan_publik_hasil", {
    p_kode: kode,
  });
  if (error) throw error;
  unwrapRpcError(data);
  return data as PemilihanPublikHasilResponse;
}
