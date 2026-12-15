import { getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { supabase } from "@/lib/supabase";

export type QuizMode = "ujian" | "kuis" | "kuesioner";
export type QuizStatus = "draft" | "aktif" | "ditutup";
export type QuizTipeSoal =
  | "pg"
  | "bobot"
  | "multi"
  | "bs"
  | "isian"
  | "essay"
  | "skala"
  | "matching"
  | "ordering";

export type QuizLayoutMode = "focus" | "list";
export type QuizModeSkorUlang = "terakhir" | "tertinggi";

export interface QuizPengaturan {
  durasi_menit: number;
  buka_at: string | null;
  tutup_at: string | null;
  kkm: number;
  maks_percobaan: number;
  mode_skor_ulang: QuizModeSkorUlang;
  layout: QuizLayoutMode;
  acak_soal: boolean;
  acak_opsi: boolean;
  boleh_ulang: boolean;
  tampil_nilai: boolean;
  tampil_kunci: boolean;
  instant_feedback: boolean;
  tampil_leaderboard: boolean;
  anti_cheat: boolean;
  publik_wajib_kelas: boolean;
  publik_wajib_info: boolean;
  publik_label_info: string;
}

export interface QuizOpsiItem {
  id: string;
  teks: string;
  poin?: number;
}

export interface QuizMatchingOpsi {
  kiri: QuizOpsiItem[];
  kanan: QuizOpsiItem[];
}

export interface QuizSkalaOpsi {
  min: number;
  max: number;
  min_label: string;
  max_label: string;
}

export interface QuizTextOpsi {
  placeholder?: string;
}

export interface QuizKunci {
  id?: string;
  ids?: string[];
  nilai?: string;
  terima?: string[];
  parsial?: boolean;
  terbalik?: boolean;
  pasangan?: Record<string, string>;
  urutan?: string[];
}

export interface QuizSoal {
  id: number | null;
  tes_id?: number;
  urutan?: number;
  tipe: QuizTipeSoal;
  bagian: string;
  pertanyaan: string;
  media_path: string;
  media_type: "" | "image" | "audio";
  opsi: QuizOpsiItem[] | QuizMatchingOpsi | QuizSkalaOpsi | QuizTextOpsi;
  kunci: QuizKunci | null;
  poin: number;
  wajib: boolean;
  pembahasan: string | null;
}

export interface QuizHasilRingkas {
  id: number;
  status: "menunggu_koreksi" | "selesai";
  skor_total: number | null;
  skor_maks: number;
  lulus: boolean | null;
  percobaan_ke: number;
  tab_switch_count?: number;
  mulai_at: string | null;
  selesai_at: string;
}

export interface QuizSummary {
  id: number;
  angkatan_id: number;
  global: boolean;
  mode: QuizMode;
  allow_publik: boolean;
  kode_publik: string | null;
  pin_publik: string | null;
  butuh_pin: boolean;
  judul: string;
  deskripsi: string;
  kategori: string;
  status: QuizStatus;
  pengaturan: QuizPengaturan;
  created_by: number | null;
  pengunggah: string;
  created_at: string;
  updated_at: string;
  soal_count: number;
  poin_maks: number;
  peserta_count: number | null;
  peserta_publik_count: number | null;
  menunggu_koreksi_count: number | null;
  saya_hasil: QuizHasilRingkas | null;
}

export interface QuizPenilaianItem {
  poin: number;
  maks: number;
  benar: boolean | null;
  manual?: boolean;
  catatan?: string;
}

export interface QuizRiwayatItem {
  percobaan_ke: number;
  skor_total: number;
  skor_maks: number;
  status: string;
  lulus: boolean | null;
  durasi_detik: number | null;
  tab_switch_count?: number;
  selesai_at: string;
}

export interface QuizHasilRecord {
  id: number;
  tes_id: number;
  user_id: number | null;
  sumber: "internal" | "publik";
  jawaban: Record<string, unknown>;
  penilaian: Record<string, QuizPenilaianItem>;
  skor_otomatis: number | null;
  skor_manual: number | null;
  skor_total: number | null;
  skor_maks: number;
  lulus: boolean | null;
  status: "menunggu_koreksi" | "selesai";
  catatan_koreksi: string;
  percobaan_ke: number;
  tab_switch_count: number;
  riwayat: QuizRiwayatItem[];
  mulai_at: string | null;
  selesai_at: string;
}

export interface QuizPesertaInfo {
  id: number | null;
  sumber: "internal" | "publik";
  nama: string;
  username: string;
  jabatan: string;
  kelas: string;
  info: string;
}

export interface QuizOpenResponse {
  server_now: string;
  tes: QuizSummary;
  soal: QuizSoal[];
  saya_hasil: QuizHasilRecord | null;
}

export interface QuizHasilListRow {
  id: number;
  tes_id: number;
  user_id: number | null;
  sumber: "internal" | "publik";
  nama: string;
  username: string;
  jabatan: string;
  kelas: string;
  peserta_info: string;
  device_id: string;
  skor_otomatis: number;
  skor_manual: number;
  skor_total: number;
  skor_maks: number;
  lulus: boolean | null;
  status: "menunggu_koreksi" | "selesai";
  catatan_koreksi: string;
  percobaan_ke: number;
  tab_switch_count: number;
  riwayat: QuizRiwayatItem[];
  mulai_at: string | null;
  selesai_at: string;
  jawaban: Record<string, unknown>;
  penilaian: Record<string, QuizPenilaianItem>;
}

export interface QuizHasilDetailResponse {
  tes: QuizSummary;
  peserta: QuizPesertaInfo;
  soal: QuizSoal[];
  hasil: QuizHasilRecord;
}

export interface QuizLeaderboardRow {
  id: number;
  sumber: "internal" | "publik";
  is_me: boolean;
  nama: string;
  sub_label: string;
  skor_total: number;
  skor_maks: number;
  lulus: boolean | null;
  status: string;
  durasi_detik: number | null;
  selesai_at: string;
}

export interface QuizPublikMyResult {
  id: number;
  sumber: "internal" | "publik";
  nama: string;
  kelas: string;
  status: "menunggu_koreksi" | "selesai";
  skor_total: number | null;
  skor_maks: number;
  lulus: boolean | null;
  percobaan_ke: number;
  mulai_at: string | null;
  selesai_at: string;
}

export interface QuizPublikInfoResponse {
  status: "OK" | "CLOSED" | "NOT_STARTED" | "ERR_NOT_FOUND" | "ERR_NOT_PUBLIC";
  server_now?: string;
  butuh_pin?: boolean;
  pin_valid?: boolean;
  tes?: {
    id: number;
    kode_publik: string;
    mode: QuizMode;
    judul: string;
    deskripsi: string;
    kategori: string;
    status: QuizStatus;
    pengaturan: QuizPengaturan;
    soal_count: number;
    poin_maks: number;
  };
  soal?: QuizSoal[];
  me?: {
    id: number;
    nama: string;
    jabatan: string;
    angkatan: string;
  } | null;
  my_results?: QuizPublikMyResult[];
  leaderboard?: QuizLeaderboardRow[];
}

export interface QuizSubmitResponse {
  ok: boolean;
  hasil_id: number;
  status: "menunggu_koreksi" | "selesai";
  tampil_nilai: boolean;
  skor_total: number | null;
  skor_maks: number;
  lulus: boolean | null;
  pertahankan_tertinggi?: boolean;
}

export interface QuizSavePayload {
  id: number | null;
  angkatan_id: number | null;
  global: boolean;
  mode: QuizMode;
  allow_publik: boolean;
  kode_publik: string | null;
  pin_publik: string | null;
  judul: string;
  deskripsi: string;
  kategori: string;
  status: QuizStatus;
  pengaturan: QuizPengaturan;
  soal: Array<{
    id: number | null;
    tipe: QuizTipeSoal;
    bagian: string;
    pertanyaan: string;
    media_path: string;
    media_type: "" | "image" | "audio";
    opsi: unknown;
    kunci: unknown;
    poin: number;
    wajib: boolean;
    pembahasan: string;
  }>;
}

const QUIZ_ERROR_MESSAGES: Record<string, string> = {
  ERR_NO_AUTH: "Kamu tidak punya izin untuk aksi ini.",
  ERR_NOT_FOUND: "Quiz atau data hasil tidak ditemukan.",
  ERR_NOT_PUBLIC: "Link publik untuk quiz ini sedang tidak aktif.",
  ERR_TES_TUTUP: "Quiz ini belum dibuka atau sudah ditutup.",
  ERR_BELUM_BUKA: "Quiz belum masuk jadwal buka.",
  ERR_BATAS_WAKTU: "Batas waktu pengumpulan quiz sudah berakhir.",
  ERR_SUDAH_MENGERJAKAN: "Batas percobaan untuk quiz ini sudah habis.",
  ERR_PIN_SALAH: "PIN akses quiz salah. Cek lagi dari panitia.",
  ERR_NAMA_KOSONG: "Nama peserta wajib diisi (minimal 2 huruf).",
  ERR_KELAS_KOSONG: "Kelas / asal peserta wajib diisi.",
  ERR_KODE_INVALID: "Kode publik minimal 3 karakter (huruf, angka, atau tanda hubung).",
  ERR_KODE_TAKEN: "Kode publik sudah dipakai quiz lain. Gunakan kode lain.",
  ERR_SOAL_INVALID: "Format daftar soal tidak valid.",
};

export function translateQuizError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "";
  const clean = raw.trim();
  for (const [code, msg] of Object.entries(QUIZ_ERROR_MESSAGES)) {
    if (clean === code || clean.includes(code)) return msg;
  }
  if (isMissingQuizSchemaError(err)) {
    return "Migrasi Quiz v2 belum dipasang di database. Jalankan file database/migrations/migrasi-quiz-v2.sql di Supabase SQL Editor dulu.";
  }
  return clean || "Terjadi kesalahan saat memproses quiz.";
}

export function isMissingQuizSchemaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  const code = String(e.code || "");
  const msg = String(e.message || "");
  return (
    code === "42P01" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST205" ||
    /does not exist|Could not find the (function|table)/i.test(msg)
  );
}

export function normalizePengaturan(raw: unknown): QuizPengaturan {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const bolehUlangRaw = o.boleh_ulang !== false;
  const maksRaw =
    typeof o.maks_percobaan === "number" && Number.isFinite(o.maks_percobaan)
      ? Math.max(0, Math.min(99, Math.floor(o.maks_percobaan)))
      : bolehUlangRaw
        ? 0
        : 1;
  return {
    durasi_menit: Math.max(0, Math.min(1440, Number(o.durasi_menit || 0) || 0)),
    buka_at: typeof o.buka_at === "string" && o.buka_at.trim() ? o.buka_at.trim() : null,
    tutup_at: typeof o.tutup_at === "string" && o.tutup_at.trim() ? o.tutup_at.trim() : null,
    kkm: Math.max(0, Math.min(100, Number(o.kkm || 0) || 0)),
    maks_percobaan: maksRaw,
    mode_skor_ulang: o.mode_skor_ulang === "tertinggi" ? "tertinggi" : "terakhir",
    layout: o.layout === "list" ? "list" : "focus",
    acak_soal: Boolean(o.acak_soal),
    acak_opsi: Boolean(o.acak_opsi),
    boleh_ulang: maksRaw !== 1,
    tampil_nilai: o.tampil_nilai !== false,
    tampil_kunci: Boolean(o.tampil_kunci),
    instant_feedback: Boolean(o.instant_feedback),
    tampil_leaderboard: Boolean(o.tampil_leaderboard),
    anti_cheat: Boolean(o.anti_cheat),
    publik_wajib_kelas: o.publik_wajib_kelas !== false,
    publik_wajib_info: Boolean(o.publik_wajib_info),
    publik_label_info: String(o.publik_label_info || "").trim(),
  };
}

function normalizeQuizSummary(raw: Record<string, unknown>): QuizSummary {
  const modeRaw = String(raw.mode || "ujian").toLowerCase();
  const mode: QuizMode =
    modeRaw === "kuis" || modeRaw === "kuesioner" ? modeRaw : "ujian";
  const statusRaw = String(raw.status || "draft").toLowerCase();
  const status: QuizStatus =
    statusRaw === "aktif" || statusRaw === "ditutup" ? statusRaw : "draft";
  const sayaRaw =
    raw.saya_hasil && typeof raw.saya_hasil === "object"
      ? (raw.saya_hasil as Record<string, unknown>)
      : null;

  return {
    id: Number(raw.id || 0),
    angkatan_id: Number(raw.angkatan_id || 0),
    global: Boolean(raw.global),
    mode,
    allow_publik: Boolean(raw.allow_publik),
    kode_publik: raw.kode_publik ? String(raw.kode_publik) : null,
    pin_publik: raw.pin_publik ? String(raw.pin_publik) : null,
    butuh_pin: Boolean(raw.butuh_pin ?? (raw.pin_publik && String(raw.pin_publik).trim())),
    judul: String(raw.judul || "Tanpa judul"),
    deskripsi: String(raw.deskripsi || ""),
    kategori: String(raw.kategori || ""),
    status,
    pengaturan: normalizePengaturan(raw.pengaturan),
    created_by: raw.created_by != null ? Number(raw.created_by) : null,
    pengunggah: String(raw.pengunggah || ""),
    created_at: String(raw.created_at || ""),
    updated_at: String(raw.updated_at || ""),
    soal_count: Number(raw.soal_count || 0),
    poin_maks: Number(raw.poin_maks || 0),
    peserta_count: raw.peserta_count != null ? Number(raw.peserta_count) : null,
    peserta_publik_count:
      raw.peserta_publik_count != null ? Number(raw.peserta_publik_count) : null,
    menunggu_koreksi_count:
      raw.menunggu_koreksi_count != null ? Number(raw.menunggu_koreksi_count) : null,
    saya_hasil: sayaRaw
      ? {
          id: Number(sayaRaw.id || 0),
          status:
            sayaRaw.status === "menunggu_koreksi" ? "menunggu_koreksi" : "selesai",
          skor_total: sayaRaw.skor_total != null ? Number(sayaRaw.skor_total) : null,
          skor_maks: Number(sayaRaw.skor_maks || 0),
          lulus: typeof sayaRaw.lulus === "boolean" ? sayaRaw.lulus : null,
          percobaan_ke: Number(sayaRaw.percobaan_ke || 1),
          tab_switch_count: Number(sayaRaw.tab_switch_count || 0),
          mulai_at: sayaRaw.mulai_at ? String(sayaRaw.mulai_at) : null,
          selesai_at: String(sayaRaw.selesai_at || ""),
        }
      : null,
  };
}

function normalizeQuizSoal(raw: Record<string, unknown>): QuizSoal {
  const validTipes: QuizTipeSoal[] = [
    "pg",
    "bobot",
    "multi",
    "bs",
    "isian",
    "essay",
    "skala",
    "matching",
    "ordering",
  ];
  const tipeRaw = String(raw.tipe || "pg").toLowerCase() as QuizTipeSoal;
  const tipe: QuizTipeSoal = validTipes.includes(tipeRaw) ? tipeRaw : "pg";
  const mt = String(raw.media_type || "").toLowerCase();
  return {
    id: raw.id != null ? Number(raw.id) : null,
    tes_id: raw.tes_id != null ? Number(raw.tes_id) : undefined,
    urutan: raw.urutan != null ? Number(raw.urutan) : 0,
    tipe,
    bagian: String(raw.bagian || ""),
    pertanyaan: String(raw.pertanyaan || ""),
    media_path: String(raw.media_path || ""),
    media_type: mt === "image" || mt === "audio" ? mt : "",
    opsi: (raw.opsi ?? []) as QuizSoal["opsi"],
    kunci:
      raw.kunci && typeof raw.kunci === "object"
        ? (raw.kunci as QuizKunci)
        : null,
    poin: Number(raw.poin ?? 0),
    wajib: raw.wajib !== false,
    pembahasan: raw.pembahasan != null ? String(raw.pembahasan) : null,
  };
}

function normalizeHasilRecord(raw: Record<string, unknown>): QuizHasilRecord {
  return {
    id: Number(raw.id || 0),
    tes_id: Number(raw.tes_id || 0),
    user_id: raw.user_id != null ? Number(raw.user_id) : null,
    sumber: raw.sumber === "publik" ? "publik" : "internal",
    jawaban:
      raw.jawaban && typeof raw.jawaban === "object"
        ? (raw.jawaban as Record<string, unknown>)
        : {},
    penilaian:
      raw.penilaian && typeof raw.penilaian === "object"
        ? (raw.penilaian as Record<string, QuizPenilaianItem>)
        : {},
    skor_otomatis: raw.skor_otomatis != null ? Number(raw.skor_otomatis) : null,
    skor_manual: raw.skor_manual != null ? Number(raw.skor_manual) : null,
    skor_total: raw.skor_total != null ? Number(raw.skor_total) : null,
    skor_maks: Number(raw.skor_maks || 0),
    lulus: typeof raw.lulus === "boolean" ? raw.lulus : null,
    status: raw.status === "menunggu_koreksi" ? "menunggu_koreksi" : "selesai",
    catatan_koreksi: String(raw.catatan_koreksi || ""),
    percobaan_ke: Number(raw.percobaan_ke || 1),
    tab_switch_count: Number(raw.tab_switch_count || 0),
    riwayat: Array.isArray(raw.riwayat)
      ? (raw.riwayat as QuizRiwayatItem[])
      : [],
    mulai_at: raw.mulai_at ? String(raw.mulai_at) : null,
    selesai_at: String(raw.selesai_at || ""),
  };
}

function throwIfRpcError(data: unknown): void {
  if (data && typeof data === "object" && "error" in data) {
    throw new Error(String((data as { error: unknown }).error || "ERR_QUIZ"));
  }
}

export async function fetchQuizList(
  userId: number,
  angkatanId?: number | null,
): Promise<QuizSummary[]> {
  const params: Record<string, unknown> = { p_user_id: userId };
  if (angkatanId) params.p_angkatan_id = angkatanId;

  const { data, error } = await supabase.rpc("tes_daftar", params);
  if (error) throw error;
  throwIfRpcError(data);

  const arr = Array.isArray(data) ? data : [];
  return arr
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
    .map(normalizeQuizSummary);
}

export async function fetchQuizDetail(
  userId: number,
  tesId: number,
  untukEdit = false,
): Promise<QuizOpenResponse> {
  const { data, error } = await supabase.rpc("tes_buka", {
    p_user_id: userId,
    p_tes_id: tesId,
    p_untuk_edit: untukEdit,
  });
  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  const tesRaw = (obj.tes || {}) as Record<string, unknown>;
  const soalRaw = Array.isArray(obj.soal) ? obj.soal : [];
  const hasilRaw =
    obj.saya_hasil && typeof obj.saya_hasil === "object"
      ? (obj.saya_hasil as Record<string, unknown>)
      : null;

  return {
    server_now: String(obj.server_now || new Date().toISOString()),
    tes: normalizeQuizSummary(tesRaw),
    soal: soalRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map(normalizeQuizSoal),
    saya_hasil: hasilRaw ? normalizeHasilRecord(hasilRaw) : null,
  };
}

export async function saveQuiz(
  userId: number,
  payload: QuizSavePayload,
): Promise<{ id: number; kode_publik: string | null }> {
  const v2Params = {
    p_user_id: userId,
    p_id: payload.id || null,
    p_judul: payload.judul,
    p_deskripsi: payload.deskripsi,
    p_kategori: payload.kategori,
    p_status: payload.status,
    p_pengaturan: payload.pengaturan,
    p_soal: payload.soal,
    p_angkatan_id: payload.angkatan_id || null,
    p_global: Boolean(payload.global),
    p_mode: payload.mode,
    p_allow_publik: Boolean(payload.allow_publik),
    p_pin_publik: payload.pin_publik || null,
    p_kode_publik: payload.kode_publik || null,
  };

  const { data, error } = await supabase.rpc("simpan_tes", v2Params);

  // Fallback jika migrasi-quiz-v2.sql belum dijalankan (signature 10 param lama)
  if (error && isMissingQuizSchemaError(error)) {
    const usesV2Only =
      payload.allow_publik ||
      payload.soal.some(
        (s) =>
          s.tipe === "matching" ||
          s.tipe === "ordering" ||
          Boolean(s.media_path),
      );
    if (usesV2Only) {
      throw new Error(
        "Fitur Quiz v2 (link publik, media soal, atau tipe Menjodohkan/Urutkan) membutuhkan migrasi database/migrations/migrasi-quiz-v2.sql di Supabase SQL Editor.",
      );
    }
    const legacyRes = await supabase.rpc("simpan_tes", {
      p_user_id: userId,
      p_id: payload.id || null,
      p_judul: payload.judul,
      p_deskripsi: payload.deskripsi,
      p_kategori: payload.kategori,
      p_status: payload.status,
      p_pengaturan: payload.pengaturan,
      p_soal: payload.soal,
      p_angkatan_id: payload.angkatan_id || null,
      p_global: Boolean(payload.global),
    });
    if (legacyRes.error) throw legacyRes.error;
    throwIfRpcError(legacyRes.data);
    const lObj = (legacyRes.data || {}) as Record<string, unknown>;
    return { id: Number(lObj.id || 0), kode_publik: null };
  }

  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  return {
    id: Number(obj.id || 0),
    kode_publik: obj.kode_publik ? String(obj.kode_publik) : null,
  };
}

export async function duplicateQuiz(
  userId: number,
  tesId: number,
  judulBaru?: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("duplikat_tes", {
    p_user_id: userId,
    p_tes_id: tesId,
    p_judul_baru: judulBaru || null,
  });
  if (error) throw error;
  throwIfRpcError(data);
  const obj = (data || {}) as Record<string, unknown>;
  return Number(obj.id || 0);
}

export async function deleteQuiz(userId: number, tesId: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_tes", {
    p_user_id: userId,
    p_id: tesId,
  });
  if (error) throw error;
  if (data !== "OK") {
    throw new Error(String(data || "ERR_DELETE"));
  }
}

export async function submitQuizInternal(params: {
  userId: number;
  tesId: number;
  jawaban: Record<string, unknown>;
  mulaiAt: string | null;
  tabSwitch?: number;
}): Promise<QuizSubmitResponse> {
  const { data, error } = await supabase.rpc("submit_tes", {
    p_user_id: params.userId,
    p_tes_id: params.tesId,
    p_jawaban: params.jawaban,
    p_mulai_at: params.mulaiAt,
    p_tab_switch: params.tabSwitch || 0,
  });

  // Fallback jika migrasi v2 belum diterapkan (4 param lama)
  if (error && isMissingQuizSchemaError(error)) {
    const legacy = await supabase.rpc("submit_tes", {
      p_user_id: params.userId,
      p_tes_id: params.tesId,
      p_jawaban: params.jawaban,
      p_mulai_at: params.mulaiAt,
    });
    if (legacy.error) throw legacy.error;
    throwIfRpcError(legacy.data);
    const lObj = (legacy.data || {}) as Record<string, unknown>;
    return {
      ok: Boolean(lObj.ok),
      hasil_id: Number(lObj.hasil_id || 0),
      status: lObj.status === "menunggu_koreksi" ? "menunggu_koreksi" : "selesai",
      tampil_nilai: lObj.tampil_nilai !== false,
      skor_total: lObj.skor_total != null ? Number(lObj.skor_total) : null,
      skor_maks: Number(lObj.skor_maks || 0),
      lulus: null,
    };
  }

  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  return {
    ok: Boolean(obj.ok),
    hasil_id: Number(obj.hasil_id || 0),
    status: obj.status === "menunggu_koreksi" ? "menunggu_koreksi" : "selesai",
    tampil_nilai: obj.tampil_nilai !== false,
    skor_total: obj.skor_total != null ? Number(obj.skor_total) : null,
    skor_maks: Number(obj.skor_maks || 0),
    lulus: typeof obj.lulus === "boolean" ? obj.lulus : null,
    pertahankan_tertinggi: Boolean(obj.pertahankan_tertinggi),
  };
}

export async function fetchQuizHasilList(
  userId: number,
  tesId: number,
): Promise<QuizHasilListRow[]> {
  const { data, error } = await supabase.rpc("tes_hasil_list", {
    p_user_id: userId,
    p_tes_id: tesId,
  });
  if (error) throw error;
  throwIfRpcError(data);

  const arr = Array.isArray(data) ? data : [];
  return arr
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
    .map((r) => ({
      id: Number(r.id || 0),
      tes_id: Number(r.tes_id || tesId),
      user_id: r.user_id != null ? Number(r.user_id) : null,
      sumber: r.sumber === "publik" ? "publik" : "internal",
      nama: String(r.nama || "Peserta"),
      username: String(r.username || ""),
      jabatan: String(r.jabatan || ""),
      kelas: String(r.kelas || ""),
      peserta_info: String(r.peserta_info || ""),
      device_id: String(r.device_id || ""),
      skor_otomatis: Number(r.skor_otomatis || 0),
      skor_manual: Number(r.skor_manual || 0),
      skor_total: Number(r.skor_total || 0),
      skor_maks: Number(r.skor_maks || 0),
      lulus: typeof r.lulus === "boolean" ? r.lulus : null,
      status: r.status === "menunggu_koreksi" ? "menunggu_koreksi" : "selesai",
      catatan_koreksi: String(r.catatan_koreksi || ""),
      percobaan_ke: Number(r.percobaan_ke || 1),
      tab_switch_count: Number(r.tab_switch_count || 0),
      riwayat: Array.isArray(r.riwayat) ? (r.riwayat as QuizRiwayatItem[]) : [],
      mulai_at: r.mulai_at ? String(r.mulai_at) : null,
      selesai_at: String(r.selesai_at || ""),
      jawaban:
        r.jawaban && typeof r.jawaban === "object"
          ? (r.jawaban as Record<string, unknown>)
          : {},
      penilaian:
        r.penilaian && typeof r.penilaian === "object"
          ? (r.penilaian as Record<string, QuizPenilaianItem>)
          : {},
    }));
}

export async function fetchQuizHasilDetail(
  userId: number,
  hasilId: number,
): Promise<QuizHasilDetailResponse> {
  const { data, error } = await supabase.rpc("tes_hasil_detail", {
    p_user_id: userId,
    p_hasil_id: hasilId,
  });
  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  const pRaw = (obj.peserta || {}) as Record<string, unknown>;
  return {
    tes: normalizeQuizSummary((obj.tes || {}) as Record<string, unknown>),
    peserta: {
      id: pRaw.id != null ? Number(pRaw.id) : null,
      sumber: pRaw.sumber === "publik" ? "publik" : "internal",
      nama: String(pRaw.nama || "Peserta"),
      username: String(pRaw.username || ""),
      jabatan: String(pRaw.jabatan || ""),
      kelas: String(pRaw.kelas || ""),
      info: String(pRaw.info || ""),
    },
    soal: (Array.isArray(obj.soal) ? obj.soal : [])
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map(normalizeQuizSoal),
    hasil: normalizeHasilRecord((obj.hasil || {}) as Record<string, unknown>),
  };
}

export async function gradeQuizHasil(params: {
  userId: number;
  hasilId: number;
  koreksi: Record<string, { poin: number; catatan: string }>;
  catatan: string;
  selesai: boolean;
}): Promise<{ skor_total: number; skor_maks: number; lulus: boolean | null; status: string }> {
  const { data, error } = await supabase.rpc("koreksi_tes", {
    p_user_id: params.userId,
    p_hasil_id: params.hasilId,
    p_koreksi: params.koreksi,
    p_catatan: params.catatan,
    p_selesai: params.selesai,
  });
  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  return {
    skor_total: Number(obj.skor_total || 0),
    skor_maks: Number(obj.skor_maks || 0),
    lulus: typeof obj.lulus === "boolean" ? obj.lulus : null,
    status: String(obj.status || "selesai"),
  };
}

export async function deleteQuizHasil(
  userId: number,
  hasilId: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_tes_hasil", {
    p_user_id: userId,
    p_hasil_id: hasilId,
  });
  if (error) throw error;
  if (data !== "OK") {
    throw new Error(String(data || "ERR_DELETE_HASIL"));
  }
}

export async function fetchQuizLeaderboard(
  userId: number,
  tesId: number,
): Promise<QuizLeaderboardRow[]> {
  const { data, error } = await supabase.rpc("tes_leaderboard", {
    p_user_id: userId,
    p_tes_id: tesId,
  });
  if (error) {
    if (isMissingQuizSchemaError(error)) return [];
    throw error;
  }
  throwIfRpcError(data);
  return Array.isArray(data) ? (data as QuizLeaderboardRow[]) : [];
}

// ================= PUBLIC QUIZ RPCs (ANON + AUTHENTICATED) =================
export async function fetchQuizPublikInfo(
  kode: string,
  deviceId: string,
  pin = "",
): Promise<QuizPublikInfoResponse> {
  const { data, error } = await supabase.rpc("quiz_publik_info", {
    p_kode: kode,
    p_device_id: deviceId,
    p_pin: pin,
  });
  if (error) throw error;
  const obj = (data || {}) as Record<string, unknown>;
  const status = String(obj.status || "ERR_NOT_FOUND") as QuizPublikInfoResponse["status"];
  const tesRaw =
    obj.tes && typeof obj.tes === "object"
      ? (obj.tes as Record<string, unknown>)
      : null;

  return {
    status,
    server_now: obj.server_now ? String(obj.server_now) : new Date().toISOString(),
    butuh_pin: Boolean(obj.butuh_pin),
    pin_valid: obj.pin_valid !== false,
    tes: tesRaw
      ? {
          id: Number(tesRaw.id || 0),
          kode_publik: String(tesRaw.kode_publik || kode),
          mode:
            tesRaw.mode === "kuis" || tesRaw.mode === "kuesioner"
              ? tesRaw.mode
              : "ujian",
          judul: String(tesRaw.judul || "Quiz OSIS"),
          deskripsi: String(tesRaw.deskripsi || ""),
          kategori: String(tesRaw.kategori || ""),
          status:
            tesRaw.status === "aktif" || tesRaw.status === "ditutup"
              ? tesRaw.status
              : "draft",
          pengaturan: normalizePengaturan(tesRaw.pengaturan),
          soal_count: Number(tesRaw.soal_count || 0),
          poin_maks: Number(tesRaw.poin_maks || 0),
        }
      : undefined,
    soal: Array.isArray(obj.soal)
      ? obj.soal
          .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
          .map(normalizeQuizSoal)
      : [],
    me:
      obj.me && typeof obj.me === "object"
        ? (obj.me as QuizPublikInfoResponse["me"])
        : null,
    my_results: Array.isArray(obj.my_results)
      ? (obj.my_results as QuizPublikMyResult[])
      : [],
    leaderboard: Array.isArray(obj.leaderboard)
      ? (obj.leaderboard as QuizLeaderboardRow[])
      : [],
  };
}

export async function submitQuizPublik(params: {
  kode: string;
  nama: string;
  kelas: string;
  info?: string;
  pin?: string;
  deviceId: string;
  jawaban: Record<string, unknown>;
  mulaiAt: string | null;
  tabSwitch?: number;
  pakaiAkun?: boolean;
}): Promise<QuizSubmitResponse> {
  const { data, error } = await supabase.rpc("quiz_publik_submit", {
    p_kode: params.kode,
    p_nama: params.nama,
    p_kelas: params.kelas,
    p_info: params.info || "",
    p_pin: params.pin || "",
    p_device_id: params.deviceId,
    p_jawaban: params.jawaban,
    p_mulai_at: params.mulaiAt,
    p_tab_switch: params.tabSwitch || 0,
    p_pakai_akun: Boolean(params.pakaiAkun),
  });
  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  return {
    ok: Boolean(obj.ok),
    hasil_id: Number(obj.hasil_id || 0),
    status: obj.status === "menunggu_koreksi" ? "menunggu_koreksi" : "selesai",
    tampil_nilai: obj.tampil_nilai !== false,
    skor_total: obj.skor_total != null ? Number(obj.skor_total) : null,
    skor_maks: Number(obj.skor_maks || 0),
    lulus: typeof obj.lulus === "boolean" ? obj.lulus : null,
    pertahankan_tertinggi: Boolean(obj.pertahankan_tertinggi),
  };
}

export async function fetchQuizPublikHasil(
  kode: string,
  hasilId: number,
  deviceId: string,
): Promise<QuizHasilDetailResponse> {
  const { data, error } = await supabase.rpc("quiz_publik_hasil", {
    p_kode: kode,
    p_hasil_id: hasilId,
    p_device_id: deviceId,
  });
  if (error) throw error;
  throwIfRpcError(data);

  const obj = (data || {}) as Record<string, unknown>;
  const pRaw = (obj.peserta || {}) as Record<string, unknown>;
  return {
    tes: normalizeQuizSummary((obj.tes || {}) as Record<string, unknown>),
    peserta: {
      id: pRaw.id != null ? Number(pRaw.id) : null,
      sumber: pRaw.sumber === "publik" ? "publik" : "internal",
      nama: String(pRaw.nama || "Peserta"),
      username: String(pRaw.username || ""),
      jabatan: String(pRaw.jabatan || ""),
      kelas: String(pRaw.kelas || ""),
      info: String(pRaw.info || ""),
    },
    soal: (Array.isArray(obj.soal) ? obj.soal : [])
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map(normalizeQuizSoal),
    hasil: normalizeHasilRecord((obj.hasil || {}) as Record<string, unknown>),
  };
}

// ================= MEDIA SOAL VIA R2 =================
const ALLOWED_QUIZ_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_QUIZ_AUDIO_MIME = new Set([
  "audio/mpeg",
  "audio/mp4",
  "audio/webm",
]);

export async function uploadQuizMedia(
  file: File,
  tesId: number | null,
  onProgress?: (pct: number) => void,
): Promise<{ path: string; type: "image" | "audio" }> {
  const isImage = ALLOWED_QUIZ_IMAGE_MIME.has(file.type);
  const isAudio = ALLOWED_QUIZ_AUDIO_MIME.has(file.type);
  if (!isImage && !isAudio) {
    throw new Error(
      "Format belum didukung Worker R2. Gunakan gambar (JPG/PNG/WebP/GIF) atau audio (MP3/M4A/WebM).",
    );
  }
  const maxBytes = isAudio ? 12 * 1024 * 1024 : 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Ukuran file terlalu besar (maks ${isAudio ? "12" : "8"} MB).`);
  }

  const extRaw = (file.name.split(".").pop() || (isImage ? "jpg" : "mp3"))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const ext = (extRaw || (isImage ? "jpg" : "mp3")).slice(0, 8);
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  // Pakai folder allowlist Worker ("informasi") agar lolos validasiPath tanpa redeploy Worker.
  const prefix = tesId ? `quiz-${tesId}` : "quiz-draft";
  const path = `informasi/${prefix}-${stamp}-${rand}.${ext}`;

  const key = await uploadMediaR2(file, path, {
    onProgress,
    skipCompress: isAudio,
  });
  return { path: key, type: isImage ? "image" : "audio" };
}

export async function deleteQuizMedia(path: string): Promise<void> {
  if (!path) return;
  await hapusMediaR2(path);
}

export function getQuizMediaUrl(path: string | null | undefined): string {
  return getFoto(path);
}
