import { cekId, cekOk, supabase } from "@/lib/supabase";

export type AbsensiMode = "rutin" | "kegiatan";
export type AbsensiStatus = "hadir" | "izin" | "sakit" | "alpha";
export type AbsensiTidakHadirStatus = "izin" | "sakit" | "alpha";
export type PanitiaStatus = "belum" | "hadir" | "izin" | "sakit" | "alpha";
export type QrTarget = "rutin" | "kegiatan" | "panitia";
export type QrMetode = "scan_sesi" | "scan_kartu" | "manual" | "link_publik";

export interface AbsensiRow {
  id: number;
  tanggal: string;
  nama: string;
  status: AbsensiStatus;
  alasan: string;
  kegiatan: string;
  created_by?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  angkatan_id?: number | null;
}

export interface AbsensiFetchResult {
  rows: AbsensiRow[];
  belumMigrasi: boolean;
}

export interface PeriodeRow {
  tahun: number;
  aktif: boolean;
}

export interface AbsensiConfigRow {
  angkatan_id: number;
  tahun_aktif: number[];
  tahun_default: number | null;
  updated_by?: number | null;
  updated_at?: string | null;
}

export interface AbsensiAcaraRow {
  id: number;
  angkatan_id: number;
  nama_acara: string;
  tanggal: string;
  lokasi: string;
  catatan: string;
  created_by?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AbsensiPanitiaRow {
  id: number;
  acara_id: number;
  angkatan_id: number;
  nama: string;
  tahun: number | null;
  sie: string;
  urutan: number;
  status: PanitiaStatus;
  alasan: string;
  checked_by?: number | null;
  checked_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PanitiaInputItem {
  nama: string;
  tahun: number | null;
  sie: string;
}

export interface QrDraftItem {
  id: number;
  nama: string;
  kelas: string;
  tahun: number | null;
  angkatan_label?: string;
  status: AbsensiStatus;
  alasan: string;
  metode: QrMetode;
  user_id?: number | null;
  panitia_id: number | null;
  scanned_at: string;
}

export interface QrRingkasan {
  hadir?: number;
  izin?: number;
  sakit?: number;
  alpha?: number;
  alpha_auto?: number;
  dilewati?: number;
}

export interface QrSesiItem {
  id: number;
  target: QrTarget;
  angkatan_id: number;
  tahun_roster: number | null;
  acara_id: number | null;
  nama_acara: string;
  tanggal: string;
  kegiatan: string;
  auto_alpha: boolean;
  publish_at: string;
  status: "draft" | "published" | "batal";
  published_at: string | null;
  ringkasan: QrRingkasan;
  pengunggah: string;
  created_at: string;
  allow_publik?: boolean;
  kode_publik?: string | null;
  pin_publik?: string | null;
  butuh_pin?: boolean;
  jumlah: number;
  jumlah_hadir: number;
  panitia_total: number;
  saya_status: AbsensiStatus | null;
  draft: QrDraftItem[];
}

export interface QrSesiListResult {
  status: string;
  v3?: boolean;
  server_now?: string;
  is_operator?: boolean;
  auto_published?: number;
  sesi: QrSesiItem[];
}

export interface QrSesiResetKodeResult {
  status: string;
  kode_publik?: string | null;
  server_now?: string;
}

export interface QrSesiBuatResult {
  status: string;
  sesi_id?: number;
  publish_at?: string;
  allow_publik?: boolean;
  kode_publik?: string | null;
  pin_publik?: string | null;
  server_now?: string;
}

export interface QrPublikAturResult {
  status: string;
  allow_publik?: boolean;
  kode_publik?: string | null;
  pin_publik?: string | null;
}

export interface QrPublikAngkatanItem {
  id: number;
  nama: string;
  tahun: number | null;
}

export interface QrPublikRosterItem {
  panitia_id: number | null;
  nama: string;
  kelas: string;
  jabatan: string;
  tahun: number | null;
  angkatan_id: number | null;
  angkatan_nama: string;
  sudah_absen: boolean;
}

export interface QrPublikMyDraft {
  nama: string;
  kelas: string;
  tahun: number | null;
  angkatan_label: string;
  status: AbsensiStatus;
  alasan: string;
  scanned_at: string;
}

export interface QrPublikMe {
  id: number;
  nama: string;
  jabatan: string;
  kelas: string;
  angkatan_id: number | null;
  angkatan_nama: string;
  tahun: number | null;
}

export interface QrPublikInfoResult {
  status: string;
  closed_reason?: string;
  server_now?: string;
  sesi?: {
    id: number;
    kode_publik: string;
    target: QrTarget;
    angkatan_id?: number;
    tahun_roster?: number | null;
    kegiatan: string;
    nama_acara: string;
    tanggal: string;
    publish_at?: string;
    published_at?: string | null;
    allow_publik?: boolean;
    butuh_pin?: boolean;
    jumlah: number;
    jumlah_hadir: number;
    panitia_total?: number;
  };
  angkatan?: QrPublikAngkatanItem[];
  roster?: QrPublikRosterItem[];
  me?: QrPublikMe | null;
  my_draft?: QrPublikMyDraft | null;
  eligible?: boolean;
  ineligible_reason?: string | null;
}

export interface QrPublikSubmitResult {
  status: string;
  nama?: string;
  kelas?: string;
  tahun?: number | null;
  angkatan_label?: string;
  status_absen?: AbsensiStatus;
  alasan?: string;
  scanned_at?: string;
  kegiatan?: string;
  tahun_sesi?: number;
}

export interface QrSesiTokenResult {
  status: string;
  token?: string;
  slot?: number;
  sisa_detik?: number;
  publish_at?: string;
  server_now?: string;
}

export interface QrKartuTokenResult {
  status: string;
  token?: string;
  ver?: number;
  nama?: string;
  kelas?: string;
  tahun?: number | null;
  jabatan?: string;
  angkatan_nama?: string;
  di_roster?: boolean;
  sisa_detik?: number;
  server_now?: string;
}

export interface QrScanResult {
  status: string;
  nama?: string;
  kelas?: string;
  kegiatan?: string;
  tanggal?: string;
  publish_at?: string;
  target?: string;
  jam?: string;
  tahun_sesi?: number;
  draft_status?: string;
}

export interface QrPublishResult {
  status: string;
  sesi_id?: number;
  ringkasan?: QrRingkasan;
}

export interface QrActionResult {
  status: string;
  nama?: string;
  server_now?: string;
}

// ================= HELPER UTILITAS =================

export function isMigrationMissingError(err: unknown): boolean {
  if (!err) return false;
  const e = err as { message?: string; code?: string };
  const text = `${String(e.message || "")} ${String(e.code || "")}`;
  return /does not exist|schema cache|42883|42P01|PGRST202|PGRST205/i.test(text);
}

export function normText(s: string | null | undefined): string {
  return String(s || "")
    .trim()
    .toLowerCase();
}

export function cocokQuery(
  teks: string | null | undefined,
  q: string | null | undefined,
): boolean {
  const toks = normText(q).split(/\s+/).filter(Boolean);
  if (toks.length === 0) return true;
  const target = normText(teks);
  return toks.every((t) => target.includes(t));
}

export function hariIniIso(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fmtTanggalPanjang(t: string | null | undefined): string {
  if (!t) return "-";
  const d = new Date(String(t).length <= 10 ? `${t}T00:00:00` : t);
  if (Number.isNaN(d.getTime())) return String(t);
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function fmtTanggalPendek(t: string | null | undefined): string {
  if (!t) return "-";
  const d = new Date(String(t).length <= 10 ? `${t}T00:00:00` : t);
  if (Number.isNaN(d.getTime())) return String(t);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtTanggalRail(t: string | null | undefined): string {
  if (!t) return "-";
  const d = new Date(String(t).length <= 10 ? `${t}T00:00:00` : t);
  if (Number.isNaN(d.getTime())) return String(t);
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtBulan(ym: string | null | undefined): string {
  if (!ym) return "-";
  const d = new Date(`${ym}-01T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(ym);
  const s = d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fmtJam(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

export function labelAbsensiStatus(status: string): string {
  if (status === "hadir") return "Hadir";
  if (status === "izin") return "Izin";
  if (status === "sakit") return "Sakit";
  if (status === "alpha") return "Alpha";
  return "Belum";
}

export function ekstrakKodeDb(msg: unknown): string {
  const s = String(msg instanceof Error ? msg.message : msg || "").trim();
  const m = s.match(/^Gagal simpan \((-\d+|ERR_[A-Z_]+)\)$/i);
  return m ? m[1] : s;
}

export function pesanDbAbsensi(raw: unknown): string {
  const s = String(raw instanceof Error ? raw.message : raw || "").trim();
  if (isMigrationMissingError({ message: s })) {
    return "Tabel/fungsi DB belum terpasang — jalankan migrasi SQL terkait di Supabase.";
  }
  const k = ekstrakKodeDb(s);
  const map: Record<string, string> = {
    "-1": "tidak ada akses",
    "-2": "tanggal wajib diisi",
    "-3": "nama wajib diisi",
    "-4": "status tidak valid",
    "-5": "sudah tercatat pada tanggal ini",
    ERR_DUPLIKAT: "sudah tercatat pada tanggal ini",
    ERR_NO_AUTH: "tidak ada akses",
    ERR_NO_TANGGAL: "tanggal wajib diisi",
    ERR_NO_NAMA: "nama wajib diisi",
    ERR_STATUS: "status tidak valid",
    ERR_TAHUN: "tahun tidak valid (harus 2000–2100)",
    ERR_NOT_FOUND: "data tidak ditemukan",
  };
  return map[k] || s || "Terjadi kesalahan.";
}

export function pesanDbPanitia(raw: unknown): string {
  const s = String(raw instanceof Error ? raw.message : raw || "").trim();
  if (isMigrationMissingError({ message: s })) {
    return "Tabel/fungsi DB belum terpasang — jalankan SQL migrasi-absensi-panitia.sql dulu.";
  }
  const k = ekstrakKodeDb(s);
  const map: Record<string, string> = {
    "-1": "tidak ada akses",
    "-2": "tanggal acara wajib diisi",
    "-3": "nama acara wajib diisi",
    "-4": "minimal pilih 1 panitia",
    ERR_NO_AUTH: "tidak ada akses",
    ERR_NOT_FOUND: "data acara/panitia tidak ditemukan",
    ERR_NO_TANGGAL: "tanggal acara wajib diisi",
    ERR_NO_ACARA: "nama acara wajib diisi",
    ERR_NO_PANITIA: "minimal pilih 1 panitia",
    ERR_STATUS: "status kehadiran tidak valid",
    ERR_MODE: "mode pembaruan tidak valid",
  };
  return map[k] || s || "Terjadi kesalahan.";
}

export function pesanQr(
  kode: string | null | undefined,
  extra?: { nama?: string; tahun_sesi?: number; draft_status?: string },
): string {
  const m: Record<string, string> = {
    ERR_NO_AUTH: "Sesi login tidak valid. Coba muat ulang.",
    ERR_NO_LOGIN: "Kamu harus login akun OSIS dulu.",
    ERR_NO_AKSES: "Kamu tidak punya hak akses kelola absensi.",
    ERR_BUKAN_OSIS: "Absen QR khusus pengurus OSIS.",
    ERR_TOKEN: "QR tidak dikenali atau tidak valid.",
    ERR_KEDALUWARSA:
      "QR format lama sudah kedaluwarsa. Minta pengurus buka Kartu ID terbaru.",
    ERR_KARTU_RESET: extra?.nama
      ? `Kartu QR milik ${extra.nama} sudah direset. Minta tunjukkan Kartu ID terbaru.`
      : "Kartu QR ini sudah direset. Minta pengurus buka Kartu ID terbaru.",
    ERR_SESI: "Sesi QR tidak ditemukan.",
    ERR_SESI_TUTUP: "Sesi absensi ini sudah ditutup atau sudah dipublish.",
    ERR_SESI_PUBLISHED: "Sesi absensi sudah selesai dan masuk ke rekap absen.",
    ERR_BUKAN_QR_SESI: "Itu Kartu ID pribadi pengurus, bukan QR sesi absensi.",
    ERR_BUKAN_KARTU: "Itu QR sesi absensi, bukan Kartu ID pribadi pengurus.",
    ERR_BUKAN_PANITIA: extra?.nama
      ? `${extra.nama} tidak terdaftar sebagai panitia di acara ini.`
      : "Kamu tidak terdaftar sebagai panitia di acara ini.",
    ERR_BEDA_ANGKATAN: "Akun berbeda angkatan dengan sesi absensi ini.",
    ERR_BEDA_PERIODE: extra?.tahun_sesi
      ? `Sesi ini khusus roster periode ${extra.tahun_sesi}.`
      : "Berbeda periode roster dengan sesi absensi ini.",
    ERR_BENTROK_DRAFT: `Sudah tercatat ${extra?.draft_status || "izin/sakit"} di draft sesi ini.`,
    ERR_WAKTU_LEWAT: "Waktu publish minimal 1 menit dari sekarang.",
    ERR_WAKTU_LAMA: "Waktu publish maksimal 48 jam dari sekarang.",
    ERR_NO_TANGGAL: "Tanggal kegiatan wajib diisi.",
    ERR_NO_ACARA: "Pilih acara kepanitiaan dulu sebelum membuat sesi QR.",
    ERR_ACARA_NOT_FOUND: "Acara panitia tidak ditemukan.",
    ERR_NO_NAMA: "Nama lengkap wajib diisi (minimal 2 huruf).",
    ERR_NOT_FOUND: "Link absensi tidak ditemukan atau kodenya sudah diganti.",
    ERR_NOT_PUBLIC: "Sesi ini mewajibkan login akun pengurus OSIS.",
    ERR_PIN_SALAH: "PIN sesi tidak cocok — cek PIN yang tampil di layar operator.",
    LOGIN_REQUIRED: "Sesi ini khusus pengurus OSIS. Login dulu untuk absen.",
    ERR_BELUM_MIGRASI:
      "Migrasi SQL Absen QR belum dijalankan di Supabase.",
  };
  return m[String(kode || "")] || String(kode || "Gagal memproses.");
}

// ================= ABSENSI RUTIN & KEGIATAN =================

export async function fetchAbsensiList(
  mode: AbsensiMode,
  angkatanId?: number | null,
): Promise<AbsensiFetchResult> {
  const tableName =
    mode === "kegiatan" ? "osis_absensi_kegiatan" : "osis_absensi";
  const selects = [
    "id, tanggal, nama, status, alasan, kegiatan, created_by, pengunggah, created_at, updated_at, angkatan_id",
    "id, tanggal, nama, status, alasan, created_by, pengunggah, created_at, updated_at, angkatan_id",
    "id, tanggal, nama, status, alasan, kegiatan, created_by, pengunggah, created_at, updated_at",
    "id, tanggal, nama, status, alasan, created_by, pengunggah, created_at, updated_at",
  ];

  const batchSize = 1000;
  const maxBatches = 20;
  const rows: AbsensiRow[] = [];
  const seen = new Set<number>();
  let chosenSel: string | null = null;

  for (let batch = 0; batch < maxBatches; batch++) {
    const offset = batch * batchSize;
    const candidates: string[] = chosenSel ? [chosenSel] : selects;
    let part: Array<Record<string, unknown>> | null = null;
    let lastErr: unknown = null;

    for (const sel of candidates) {
      let q = supabase
        .from(tableName)
        .select(sel)
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + batchSize - 1);

      if (angkatanId && angkatanId > 0 && sel.includes("angkatan_id")) {
        q = q.eq("angkatan_id", angkatanId);
      }

      const { data, error } = await q;
      if (!error) {
        chosenSel = sel;
        part = (data || []) as unknown as Array<Record<string, unknown>>;
        break;
      }

      if (isMigrationMissingError(error)) {
        return { rows: [], belumMigrasi: true };
      }

      lastErr = error;
      if (!/column/i.test(String(error.message || ""))) break;
    }

    if (part === null) {
      throw lastErr instanceof Error
        ? lastErr
        : new Error(
            `Gagal memuat ${mode === "kegiatan" ? "absensi kegiatan" : "absensi"}.`,
          );
    }

    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({
        id,
        tanggal: String(r.tanggal || ""),
        nama: String(r.nama || ""),
        status: String(r.status || "alpha") as AbsensiStatus,
        alasan: String(r.alasan ?? ""),
        kegiatan: String(r.kegiatan ?? ""),
        created_by: r.created_by != null ? Number(r.created_by) : null,
        pengunggah: r.pengunggah != null ? String(r.pengunggah) : "",
        created_at: r.created_at != null ? String(r.created_at) : null,
        updated_at: r.updated_at != null ? String(r.updated_at) : null,
        angkatan_id: r.angkatan_id != null ? Number(r.angkatan_id) : null,
      });
    }

    if (part.length < batchSize) break;
  }

  return { rows, belumMigrasi: false };
}

export async function createAbsensi(
  mode: AbsensiMode,
  params: {
    userId: number;
    tanggal: string;
    nama: string;
    status: AbsensiStatus;
    alasan: string;
    kegiatan?: string;
    angkatanId?: number | null;
  },
): Promise<number> {
  const rpcName =
    mode === "kegiatan" ? "buat_absensi_kegiatan" : "buat_absensi";
  const payload = {
    p_user_id: params.userId,
    p_tanggal: params.tanggal,
    p_nama: params.nama.trim(),
    p_status: params.status,
    p_alasan: params.alasan.trim(),
    p_kegiatan: (params.kegiatan || "").trim(),
    p_angkatan_id: params.angkatanId ?? null,
  };

  let { data, error } = await supabase.rpc(rpcName, payload);

  if (
    mode === "rutin" &&
    error &&
    /p_kegiatan|p_angkatan_id|function|signature|argument/i.test(
      String(error.message || ""),
    )
  ) {
    const fb = await supabase.rpc("buat_absensi", {
      p_user_id: payload.p_user_id,
      p_tanggal: payload.p_tanggal,
      p_nama: payload.p_nama,
      p_status: payload.p_status,
      p_alasan: payload.p_alasan,
    });
    data = fb.data;
    error = fb.error;
  }

  if (error) throw error;
  return cekId(data);
}

export async function updateAbsensi(
  mode: AbsensiMode,
  params: {
    userId: number;
    id: number;
    tanggal: string;
    nama: string;
    status: AbsensiStatus;
    alasan: string;
    kegiatan?: string;
  },
): Promise<void> {
  const rpcName =
    mode === "kegiatan" ? "update_absensi_kegiatan" : "update_absensi";
  const payload = {
    p_user_id: params.userId,
    p_id: params.id,
    p_tanggal: params.tanggal,
    p_nama: params.nama.trim(),
    p_status: params.status,
    p_alasan: params.alasan.trim(),
    p_kegiatan: (params.kegiatan || "").trim(),
  };

  let { data, error } = await supabase.rpc(rpcName, payload);

  if (
    mode === "rutin" &&
    error &&
    /p_kegiatan|function|signature|argument/i.test(String(error.message || ""))
  ) {
    const fb = await supabase.rpc("update_absensi", {
      p_user_id: payload.p_user_id,
      p_id: payload.p_id,
      p_tanggal: payload.p_tanggal,
      p_nama: payload.p_nama,
      p_status: payload.p_status,
      p_alasan: payload.p_alasan,
    });
    data = fb.data;
    error = fb.error;
  }

  if (error) throw error;
  cekOk(data);
}

export async function deleteAbsensi(
  mode: AbsensiMode,
  params: { userId: number; id: number },
): Promise<void> {
  const rpcName =
    mode === "kegiatan" ? "hapus_absensi_kegiatan" : "hapus_absensi";
  const { data, error } = await supabase.rpc(rpcName, {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}

// ================= PERIODE & CONFIG TAHUN AKTIF =================

export async function fetchPeriodeList(): Promise<PeriodeRow[]> {
  const { data, error } = await supabase
    .from("periode")
    .select("tahun, aktif")
    .order("tahun", { ascending: true });
  if (error) {
    if (isMigrationMissingError(error)) return [];
    throw error;
  }
  return ((data || []) as PeriodeRow[]).map((p) => ({
    tahun: Number(p.tahun),
    aktif: Boolean(p.aktif),
  }));
}

export async function fetchAbsensiConfig(
  angkatanId: number | null,
): Promise<AbsensiConfigRow | null> {
  if (!angkatanId || angkatanId <= 0) return null;
  const { data, error } = await supabase
    .from("osis_absensi_config")
    .select("angkatan_id, tahun_aktif, tahun_default, updated_by, updated_at")
    .eq("angkatan_id", angkatanId)
    .maybeSingle();

  if (error) {
    if (isMigrationMissingError(error)) return null;
    throw error;
  }
  if (!data) return null;
  return {
    angkatan_id: Number(data.angkatan_id),
    tahun_aktif: Array.isArray(data.tahun_aktif)
      ? data.tahun_aktif.map((n: unknown) => Number(n)).filter(Number.isFinite)
      : [],
    tahun_default:
      data.tahun_default != null ? Number(data.tahun_default) : null,
    updated_by: data.updated_by != null ? Number(data.updated_by) : null,
    updated_at: data.updated_at != null ? String(data.updated_at) : null,
  };
}

export async function saveAbsensiConfig(params: {
  userId: number;
  angkatanId: number | null;
  tahunAktif: number[];
  tahunDefault: number | null;
  periodeAktif: number[] | null;
  tambahTahun: number[];
}): Promise<void> {
  const { data, error } = await supabase.rpc("simpan_absensi_config", {
    p_user_id: params.userId,
    p_tahun_aktif: params.tahunAktif,
    p_tahun_default: params.tahunDefault,
    p_angkatan_id: params.angkatanId,
    p_periode_aktif: params.periodeAktif,
    p_tambah_tahun: params.tambahTahun,
  });
  if (error) throw error;
  cekOk(data);
}

// ================= ABSENSI KHUSUS PANITIA ACARA =================

export async function fetchAbsensiAcara(
  angkatanId?: number | null,
): Promise<{ rows: AbsensiAcaraRow[]; belumMigrasi: boolean }> {
  const batchSize = 1000;
  const maxBatches = 10;
  const rows: AbsensiAcaraRow[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < maxBatches; batch++) {
    const offset = batch * batchSize;
    let q = supabase
      .from("osis_absensi_acara")
      .select(
        "id, angkatan_id, nama_acara, tanggal, lokasi, catatan, created_by, pengunggah, created_at, updated_at",
      )
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + batchSize - 1);

    if (angkatanId && angkatanId > 0) {
      q = q.eq("angkatan_id", angkatanId);
    }

    const { data, error } = await q;
    if (error) {
      if (isMigrationMissingError(error)) {
        return { rows: [], belumMigrasi: true };
      }
      throw error;
    }

    const part = (data || []) as AbsensiAcaraRow[];
    for (const a of part) {
      const id = Number(a.id);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({
        ...a,
        id,
        angkatan_id: Number(a.angkatan_id),
        lokasi: String(a.lokasi || ""),
        catatan: String(a.catatan || ""),
      });
    }

    if (part.length < batchSize) break;
  }

  return { rows, belumMigrasi: false };
}

export async function fetchAbsensiPanitia(
  angkatanId?: number | null,
  acaraId?: number | null,
): Promise<{ rows: AbsensiPanitiaRow[]; belumMigrasi: boolean }> {
  const batchSize = 1000;
  const maxBatches = 20;
  const rows: AbsensiPanitiaRow[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < maxBatches; batch++) {
    const offset = batch * batchSize;
    let q = supabase
      .from("osis_absensi_panitia")
      .select(
        "id, acara_id, angkatan_id, nama, tahun, sie, urutan, status, alasan, checked_by, checked_at, created_at, updated_at",
      )
      .order("acara_id", { ascending: false })
      .order("urutan", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (acaraId && acaraId > 0) {
      q = q.eq("acara_id", acaraId);
    } else if (angkatanId && angkatanId > 0) {
      q = q.eq("angkatan_id", angkatanId);
    }

    const { data, error } = await q;
    if (error) {
      if (isMigrationMissingError(error)) {
        return { rows: [], belumMigrasi: true };
      }
      throw error;
    }

    const part = (data || []) as AbsensiPanitiaRow[];
    for (const p of part) {
      const id = Number(p.id);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({
        ...p,
        id,
        acara_id: Number(p.acara_id),
        angkatan_id: Number(p.angkatan_id),
        tahun: p.tahun != null ? Number(p.tahun) : null,
        sie: String(p.sie || ""),
        urutan: Number(p.urutan || 0),
        status: (p.status || "belum") as PanitiaStatus,
        alasan: String(p.alasan || ""),
      });
    }

    if (part.length < batchSize) break;
  }

  return { rows, belumMigrasi: false };
}

export async function createAbsensiAcara(params: {
  userId: number;
  namaAcara: string;
  tanggal: string;
  lokasi: string;
  catatan: string;
  panitia: PanitiaInputItem[];
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_absensi_acara", {
    p_user_id: params.userId,
    p_nama_acara: params.namaAcara.trim(),
    p_tanggal: params.tanggal,
    p_lokasi: params.lokasi.trim(),
    p_catatan: params.catatan.trim(),
    p_panitia: params.panitia,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateAbsensiAcara(params: {
  userId: number;
  id: number;
  namaAcara: string;
  tanggal: string;
  lokasi: string;
  catatan: string;
  panitia: PanitiaInputItem[] | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_absensi_acara", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama_acara: params.namaAcara.trim(),
    p_tanggal: params.tanggal,
    p_lokasi: params.lokasi.trim(),
    p_catatan: params.catatan.trim(),
    p_panitia: params.panitia,
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteAbsensiAcara(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_absensi_acara", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function setStatusAbsensiPanitia(params: {
  userId: number;
  panitiaId: number;
  status: PanitiaStatus;
  alasan?: string;
}): Promise<void> {
  const { data, error } = await supabase.rpc("set_status_absensi_panitia", {
    p_user_id: params.userId,
    p_panitia_id: params.panitiaId,
    p_status: params.status,
    p_alasan: (params.alasan || "").trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function setSemuaAbsensiPanitia(params: {
  userId: number;
  acaraId: number;
  mode?: "sisa_belum" | "semua";
  status?: PanitiaStatus;
}): Promise<void> {
  const { data, error } = await supabase.rpc("set_semua_absensi_panitia", {
    p_user_id: params.userId,
    p_acara_id: params.acaraId,
    p_mode: params.mode || "sisa_belum",
    p_status: params.status || "alpha",
  });
  if (error) throw error;
  cekOk(data);
}

// ================= ABSENSI QR V3 (TERPADU, TANPA REFRESH 20 DTK) =================

export async function qrAbsenSesiList(params: {
  userId: number;
  target: QrTarget | "all";
  angkatanId?: number | null;
  acaraId?: number | null;
}): Promise<QrSesiListResult> {
  const { data, error } = await supabase.rpc("qr_absen_sesi_list", {
    p_user_id: params.userId,
    p_target: params.target,
    p_angkatan_id: params.angkatanId ?? null,
    p_acara_id: params.acaraId ?? null,
  });

  if (error) {
    if (isMigrationMissingError(error)) {
      return { status: "ERR_BELUM_MIGRASI", sesi: [] };
    }
    throw error;
  }

  const res = (data || {}) as Partial<QrSesiListResult>;
  return {
    status: String(res.status || "ERR_UNKNOWN"),
    v3: Boolean(res.v3),
    server_now: res.server_now,
    is_operator: Boolean(res.is_operator),
    auto_published: Number(res.auto_published || 0),
    sesi: Array.isArray(res.sesi) ? res.sesi : [],
  };
}

export async function qrAbsenSesiBuat(params: {
  userId: number;
  target: QrTarget;
  tanggal?: string | null;
  kegiatan?: string;
  publishAt: string;
  autoAlpha: boolean;
  tahunRoster?: number | null;
  acaraId?: number | null;
  angkatanId?: number | null;
  allowPublik?: boolean;
  pinPublik?: string | null;
}): Promise<QrSesiBuatResult> {
  const cleanPin = (params.pinPublik || "").trim() || null;
  const { data, error } = await supabase.rpc("qr_absen_sesi_buat", {
    p_user_id: params.userId,
    p_target: params.target,
    p_tanggal: params.tanggal || null,
    p_kegiatan: (params.kegiatan || "").trim(),
    p_publish_at: params.publishAt,
    p_auto_alpha: Boolean(params.autoAlpha),
    p_tahun_roster:
      params.tahunRoster != null ? Number(params.tahunRoster) : null,
    p_acara_id: params.acaraId ? Number(params.acaraId) : null,
    p_angkatan_id: params.angkatanId ?? null,
    p_allow_publik: Boolean(params.allowPublik),
    p_pin_publik: cleanPin,
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrSesiBuatResult;
}

export async function qrAbsenSesiPublikAtur(params: {
  userId: number;
  sesiId: number;
  allowPublik: boolean;
  pinPublik?: string | null;
}): Promise<QrPublikAturResult> {
  const cleanPin = (params.pinPublik || "").trim() || null;
  const { data, error } = await supabase.rpc("qr_absen_sesi_publik_atur", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
    p_allow_publik: Boolean(params.allowPublik),
    p_pin_publik: cleanPin,
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrPublikAturResult;
}

export async function qrAbsenSesiResetKode(params: {
  userId: number;
  sesiId: number;
}): Promise<QrSesiResetKodeResult> {
  const { data, error } = await supabase.rpc("qr_absen_sesi_reset_kode", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrSesiResetKodeResult;
}

export async function qrAbsenPublikInfo(
  kode: string,
  deviceId = "",
): Promise<QrPublikInfoResult> {
  const { data, error } = await supabase.rpc("qr_absen_publik_info", {
    p_kode: (kode || "").trim(),
    p_device_id: (deviceId || "").trim(),
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrPublikInfoResult;
}

export async function qrAbsenPublikSubmit(params: {
  kode: string;
  nama: string;
  kelas?: string;
  tahun?: number | null;
  angkatanLabel?: string;
  status?: "hadir" | "izin" | "sakit";
  alasan?: string;
  pin?: string;
  deviceId?: string;
  panitiaId?: number | null;
}): Promise<QrPublikSubmitResult> {
  const { data, error } = await supabase.rpc("qr_absen_publik_submit", {
    p_kode: params.kode.trim(),
    p_nama: params.nama.trim(),
    p_kelas: (params.kelas || "").trim(),
    p_tahun: params.tahun != null ? Number(params.tahun) : null,
    p_angkatan_label: (params.angkatanLabel || "").trim(),
    p_status: params.status || "hadir",
    p_alasan: (params.alasan || "").trim(),
    p_pin: (params.pin || "").trim(),
    p_device_id: (params.deviceId || "").trim(),
    p_panitia_id: params.panitiaId ? Number(params.panitiaId) : null,
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrPublikSubmitResult;
}

export function buildAbsenPublikUrl(kode: string): string {
  const clean = encodeURIComponent(kode.trim().toUpperCase());
  const origin =
    typeof window !== "undefined" &&
    window.location.origin &&
    !/localhost|127\.0\.0\.1/i.test(window.location.origin)
      ? window.location.origin
      : "https://app.osistarpanone.my.id";
  return `${origin}/absen/${clean}`;
}

export async function qrAbsenSesiUbah(params: {
  userId: number;
  sesiId: number;
  publishAt?: string | null;
  autoAlpha?: boolean | null;
  kegiatan?: string | null;
}): Promise<QrActionResult> {
  const { data, error } = await supabase.rpc("qr_absen_sesi_ubah", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
    p_publish_at: params.publishAt ?? null,
    p_auto_alpha:
      typeof params.autoAlpha === "boolean" ? params.autoAlpha : null,
    p_kegiatan: typeof params.kegiatan === "string" ? params.kegiatan : null,
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrActionResult;
}

export async function qrAbsenSesiToken(params: {
  userId: number;
  sesiId: number;
}): Promise<QrSesiTokenResult> {
  const { data, error } = await supabase.rpc("qr_absen_sesi_token", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrSesiTokenResult;
}

export async function qrAbsenSesiPublish(params: {
  userId: number;
  sesiId: number;
}): Promise<QrPublishResult> {
  const { data, error } = await supabase.rpc("qr_absen_sesi_publish", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrPublishResult;
}

export async function qrAbsenSesiBatal(params: {
  userId: number;
  sesiId: number;
}): Promise<QrActionResult> {
  const { data, error } = await supabase.rpc("qr_absen_sesi_batal", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrActionResult;
}

export async function qrAbsenDraftSet(params: {
  userId: number;
  sesiId: number;
  nama: string;
  status: AbsensiStatus;
  alasan?: string;
  panitiaId?: number | null;
  tahun?: number | null;
}): Promise<QrActionResult> {
  const { data, error } = await supabase.rpc("qr_absen_draft_set", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
    p_nama: params.nama.trim(),
    p_status: params.status,
    p_alasan: (params.alasan || "").trim(),
    p_panitia_id: params.panitiaId ? Number(params.panitiaId) : null,
    p_tahun: params.tahun != null ? Number(params.tahun) : null,
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrActionResult;
}

export async function qrAbsenDraftHapus(params: {
  userId: number;
  draftId: number;
}): Promise<QrActionResult> {
  const { data, error } = await supabase.rpc("qr_absen_draft_hapus", {
    p_user_id: params.userId,
    p_draft_id: Number(params.draftId),
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrActionResult;
}

export async function qrAbsenKartuToken(): Promise<QrKartuTokenResult> {
  const { data, error } = await supabase.rpc("qr_absen_kartu_token");
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrKartuTokenResult;
}

export async function qrAbsenKartuReset(): Promise<QrKartuTokenResult> {
  const { data, error } = await supabase.rpc("qr_absen_kartu_reset");
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrKartuTokenResult;
}

export async function qrAbsenScanSesi(token: string): Promise<QrScanResult> {
  const { data, error } = await supabase.rpc("qr_absen_scan_sesi", {
    p_token: token || "",
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrScanResult;
}

export async function qrAbsenScanKartu(params: {
  userId: number;
  sesiId: number;
  token: string;
}): Promise<QrScanResult> {
  const { data, error } = await supabase.rpc("qr_absen_scan_kartu", {
    p_user_id: params.userId,
    p_sesi_id: Number(params.sesiId),
    p_token: params.token || "",
  });
  if (error) throw error;
  return (data || { status: "ERR_UNKNOWN" }) as QrScanResult;
}
