import { getOsisUserById } from "@/lib/auth-api";
import { cekOk, supabase } from "@/lib/supabase";
import {
  DEFAULT_JABATAN_AKSES_MAP,
  normJabatanKey,
  resolveEffectiveHalaman,
  type JabatanAksesMap,
  type SimulasiState,
} from "@/types/auth";

export interface SuperAdminUserRow {
  id: number;
  username: string;
  nama: string;
  jabatan: string;
  angkatan: string;
  angkatan_id: number | null;
  sekbid_id: number | null;
  sekbid_nama: string;
  is_super: boolean;
  lintas_angkatan: boolean;
  tertaut: boolean;
  siap_klaim: boolean;
  halaman: string[];
}

export interface MasterAngkatanRow {
  id: number;
  kode: string;
  nama: string;
  urutan: number;
  tahun: number | null;
  aktif: boolean;
}

export interface PeriodeOption {
  tahun: number;
  aktif: boolean;
}

export interface AktivitasRow {
  id: number;
  created_at: string;
  nama: string | null;
  user_key: string | null;
  device_id: string | null;
  aksi: string | null;
  halaman: string | null;
  detail: string | null;
  angkatan_id?: number | null;
}

export interface VisitorOnlineRow {
  device_id: string;
  name: string | null;
  user_key: string | null;
  halaman: string | null;
  last_seen: string;
}

export interface PermissionDef {
  key: string;
  label: string;
  desc: string;
  group: "inti" | "sekretaris" | "bendahara" | "web";
}

export const PERMISSION_DEFS: PermissionDef[] = [
  // Inti & Umum
  { key: "anggota", label: "Anggota", desc: "Data anggota pengurus", group: "inti" },
  { key: "informasi", label: "Informasi Harian", desc: "Papan informasi & pengumuman", group: "inti" },
  { key: "kalender", label: "Kalender", desc: "Jadwal umum OSIS & semua sekbid (global)", group: "inti" },
  { key: "agenda", label: "Agenda", desc: "Kelola agenda semua sekbid (global)", group: "inti" },
  { key: "program", label: "Program Kerja", desc: "Kelola proker semua sekbid (global)", group: "inti" },
  { key: "poster", label: "Poster", desc: "Galeri poster & publikasi", group: "inti" },
  { key: "wawancara", label: "Wawancara Calon", desc: "Seleksi & catatan calon", group: "inti" },
  { key: "tes", label: "Quiz", desc: "Bank soal, quiz publik, & analitik", group: "inti" },
  { key: "pemilihan", label: "Pemilihan (E-Voting)", desc: "Kelola event pemilihan, kandidat, DPT/token, bilik TPS & rekap suara", group: "inti" },
  { key: "changelog", label: "Changelog", desc: "Catatan rilis aplikasi", group: "inti" },
  // Sekretaris
  { key: "absensi", label: "Absensi", desc: "Absen rutin, kegiatan, panitia & operator QR", group: "sekretaris" },
  { key: "notulensi", label: "Notulensi", desc: "Catatan rapat & PDF", group: "sekretaris" },
  { key: "dokumen", label: "Dokumen", desc: "Arsip berkas digital R2", group: "sekretaris" },
  // Bendahara
  { key: "keuangan", label: "Keuangan", desc: "Kas masuk/keluar & nota", group: "bendahara" },
  { key: "uang-kas", label: "Uang Kas", desc: "Iuran mingguan pengurus", group: "bendahara" },
  { key: "tabungan", label: "Tabungan", desc: "Setoran tabungan anggota", group: "bendahara" },
  // Edit Beranda Publik
  { key: "galeri", label: "Galeri", desc: "Foto galeri publik", group: "web" },
  { key: "prestasi", label: "Prestasi", desc: "Daftar prestasi sekolah", group: "web" },
  { key: "kegiatan", label: "Kegiatan", desc: "Highlight kegiatan publik", group: "web" },
  { key: "aspirasi", label: "Aspirasi", desc: "Kotak aspirasi siswa", group: "web" },
  { key: "lagu", label: "Lagu", desc: "Request lagu sekolah", group: "web" },
  { key: "polling", label: "Polling Waketos", desc: "Kelola e-voting kandidat", group: "web" },
  { key: "site", label: "Site / Edit", desc: "Mode edit teks beranda", group: "web" },
];

export interface RolePreset {
  id: string;
  label: string;
  desc: string;
  halaman: string[];
}

export const ROLE_PRESETS: RolePreset[] = [
  {
    id: "bph",
    label: "Inti / BPH",
    desc: "Kendali luas agenda, info, kalender, anggota, program",
    halaman: [
      "anggota",
      "informasi",
      "kalender",
      "agenda",
      "program",
      "absensi",
      "notulensi",
      "dokumen",
      "poster",
      "aspirasi",
    ],
  },
  {
    id: "sekretaris",
    label: "Sekretaris",
    desc: "Absensi, notulensi, dokumen, anggota, kalender, info",
    halaman: [
      "anggota",
      "absensi",
      "notulensi",
      "dokumen",
      "kalender",
      "informasi",
      "program",
    ],
  },
  {
    id: "bendahara",
    label: "Bendahara",
    desc: "Keuangan, uang kas, tabungan, anggota",
    halaman: ["keuangan", "uang-kas", "tabungan", "anggota"],
  },
  {
    id: "pubdok",
    label: "Pubdok / Humas",
    desc: "Poster, galeri, prestasi, kegiatan, info, lagu",
    halaman: [
      "poster",
      "informasi",
      "agenda",
      "galeri",
      "prestasi",
      "kegiatan",
      "lagu",
    ],
  },
  {
    id: "sekbid",
    label: "Standar Sekbid",
    desc: "Info & kalender (agenda/program otomatis ikut sekbid)",
    halaman: ["informasi", "kalender"],
  },
];

const ERROR_CODE_MAP: Record<string, string> = {
  ERR_NO_AUTH: "Kamu bukan super admin.",
  ERR_INVALID: "Username 3-30 karakter: huruf, angka, titik, _ atau -.",
  ERR_NO_NAMA: "Nama wajib diisi.",
  ERR_PASSWORD: "Password minimal 6 karakter (atau kosongkan).",
  ERR_TAKEN: "Username atau kode sudah dipakai.",
  ERR_NOT_FOUND: "Data tidak ditemukan (mungkin sudah dihapus).",
  ERR_LINKED:
    "Akun ini sudah tertaut Supabase Auth — password tidak bisa diubah dari sini.",
  ERR_SELF: "Tidak bisa menghapus atau mencabut super admin diri sendiri.",
  ERR_ANGKATAN: "Angkatan tidak ditemukan.",
  ERR_KODE: "Kode angkatan 2-40 karakter huruf kapital, angka, _ atau -.",
  ERR_TAHUN: "Tahun tidak ditemukan di master periode.",
  ERR_DIPAKAI:
    "Angkatan masih memiliki akun atau data sehingga tidak bisa dihapus.",
};

export function translateAdminError(err: unknown): string {
  const raw =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const clean = raw.trim();
  for (const [code, msg] of Object.entries(ERROR_CODE_MAP)) {
    if (clean === code || clean.includes(code)) return msg;
  }
  return clean || "Terjadi kesalahan saat memproses permintaan.";
}

/** Gabungkan osis_user_list + akses_matriks dalam satu panggilan paralel. */
export async function fetchSuperAdminUsers(
  adminId: number,
  angkatanId?: number | null,
): Promise<SuperAdminUserRow[]> {
  const userParams: Record<string, unknown> = { p_user_id: adminId };
  const aksesParams: Record<string, unknown> = { p_admin: adminId };
  if (angkatanId !== null && angkatanId !== undefined) {
    userParams.p_angkatan_id = Number(angkatanId);
    aksesParams.p_angkatan_id = Number(angkatanId);
  }

  const [usersRes, aksesRes] = await Promise.all([
    supabase.rpc("osis_user_list", userParams),
    supabase.rpc("akses_matriks", aksesParams),
  ]);

  if (usersRes.error) throw usersRes.error;
  if (aksesRes.error) throw aksesRes.error;

  const usersRaw = usersRes.data as unknown;
  const aksesRaw = aksesRes.data as unknown;
  if (
    usersRaw &&
    typeof usersRaw === "object" &&
    "error" in (usersRaw as Record<string, unknown>)
  ) {
    throw new Error(String((usersRaw as { error: unknown }).error));
  }
  if (
    aksesRaw &&
    typeof aksesRaw === "object" &&
    "error" in (aksesRaw as Record<string, unknown>)
  ) {
    throw new Error(String((aksesRaw as { error: unknown }).error));
  }

  const aksesById = new Map<
    number,
    {
      halaman: string[];
      is_super: boolean;
      sekbid_id: number | null;
      sekbid_nama: string;
    }
  >();

  for (const a of Array.isArray(aksesRaw) ? aksesRaw : []) {
    if (!a || typeof a !== "object") continue;
    const rec = a as Record<string, unknown>;
    const id = Number(rec.id || 0);
    if (!id) continue;
    aksesById.set(id, {
      halaman: Array.isArray(rec.halaman)
        ? (rec.halaman as unknown[]).map((x) => String(x))
        : [],
      is_super: Boolean(rec.is_super),
      sekbid_id: rec.sekbid_id ? Number(rec.sekbid_id) : null,
      sekbid_nama: String(rec.sekbid_nama || ""),
    });
  }

  const merged: SuperAdminUserRow[] = [];
  for (const u of Array.isArray(usersRaw) ? usersRaw : []) {
    if (!u || typeof u !== "object") continue;
    const rec = u as Record<string, unknown>;
    const id = Number(rec.id || 0);
    if (!id) continue;
    const ak = aksesById.get(id);
    merged.push({
      id,
      username: String(rec.username || ""),
      nama: String(rec.nama || ""),
      jabatan: String(rec.jabatan || ""),
      angkatan: String(rec.angkatan || ""),
      angkatan_id: rec.angkatan_id ? Number(rec.angkatan_id) : null,
      sekbid_id: ak?.sekbid_id ?? null,
      sekbid_nama: String(rec.sekbid_nama || ak?.sekbid_nama || ""),
      is_super: Boolean(rec.is_super ?? ak?.is_super),
      lintas_angkatan: Boolean(rec.lintas_angkatan),
      tertaut: Boolean(rec.tertaut),
      siap_klaim: Boolean(rec.siap_klaim),
      halaman: ak?.halaman || [],
    });
  }

  return merged.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

export async function saveOsisUser(params: {
  adminId: number;
  id?: number | null;
  username: string;
  nama: string;
  jabatan: string;
  angkatan: string;
  angkatanId: number | null;
  password: string | null;
}): Promise<string> {
  if (params.id) {
    const { data, error } = await supabase.rpc("update_osis_user", {
      p_user_id: params.adminId,
      p_id: params.id,
      p_username: params.username.trim(),
      p_nama: params.nama.trim(),
      p_jabatan: params.jabatan.trim(),
      p_angkatan: params.angkatan.trim(),
      p_password: params.password,
      p_angkatan_id: params.angkatanId,
    });
    if (error) throw error;
    const res = String(data || "");
    if (res !== "OK") throw new Error(translateAdminError(res));
    return res;
  }

  const { data, error } = await supabase.rpc("tambah_osis_user", {
    p_user_id: params.adminId,
    p_username: params.username.trim(),
    p_nama: params.nama.trim(),
    p_jabatan: params.jabatan.trim(),
    p_angkatan: params.angkatan.trim(),
    p_password: params.password || "",
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  const res = String(data || "");
  if (!(res === "OK" || /^\d+$/.test(res))) {
    throw new Error(translateAdminError(res));
  }
  return res;
}

export async function deleteOsisUser(
  adminId: number,
  targetId: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_osis_user", {
    p_user_id: adminId,
    p_id: targetId,
  });
  if (error) throw error;
  const res = String(data || "");
  if (res !== "OK") throw new Error(translateAdminError(res));
}

export async function saveUserAkses(params: {
  adminId: number;
  targetId: number;
  halaman: string[];
  prevSuper: boolean;
  nextSuper: boolean;
}): Promise<void> {
  const { data, error } = await supabase.rpc("set_akses", {
    p_admin: params.adminId,
    p_target: params.targetId,
    p_halaman: params.halaman,
    p_sekbid_id: null,
    p_ubah_sekbid: false,
  });
  if (error) throw error;
  cekOk(data);

  if (params.prevSuper !== params.nextSuper) {
    const { data: sData, error: sErr } = await supabase.rpc("set_super", {
      p_admin: params.adminId,
      p_target: params.targetId,
      p_jadikan_super: params.nextSuper,
    });
    if (sErr) throw sErr;
    const res = String(sData || "");
    if (res && res !== "OK" && res.startsWith("ERR_")) {
      throw new Error(translateAdminError(res));
    }
    cekOk(sData);
  }
}

export async function fetchJabatanAksesMap(): Promise<JabatanAksesMap> {
  const { data, error } = await supabase.rpc("jabatan_akses_list");
  if (error) {
    if (
      /jabatan_akses_list|PGRST202|42883|does not exist/i.test(
        String(error.message || ""),
      )
    ) {
      return DEFAULT_JABATAN_AKSES_MAP;
    }
    throw error;
  }
  if (
    data &&
    typeof data === "object" &&
    "error" in (data as Record<string, unknown>)
  ) {
    const code = String((data as { error: unknown }).error);
    if (code === "ERR_NO_AUTH") return DEFAULT_JABATAN_AKSES_MAP;
    throw new Error(translateAdminError(code));
  }
  const map: Record<string, string[]> = {};
  if (Array.isArray(data)) {
    for (const item of data as Array<{ jabatan?: string; halaman?: unknown }>) {
      const k = normJabatanKey(item?.jabatan);
      if (!k) continue;
      map[k] = Array.isArray(item.halaman)
        ? item.halaman.map((x) => String(x || "").trim()).filter(Boolean)
        : [];
    }
  }
  return map;
}

export async function saveJabatanAkses(params: {
  adminId: number;
  jabatan: string;
  halaman: string[];
}): Promise<void> {
  const { data, error } = await supabase.rpc("jabatan_akses_simpan", {
    p_user_id: params.adminId,
    p_jabatan: params.jabatan,
    p_halaman: params.halaman,
  });
  if (error) throw error;
  const res = String(data || "");
  if (res !== "OK") throw new Error(translateAdminError(res));
}

export async function fetchMasterAngkatan(): Promise<MasterAngkatanRow[]> {
  const { data, error } = await supabase.rpc("angkatan_list");
  if (error) throw error;
  if (
    data &&
    typeof data === "object" &&
    "error" in (data as Record<string, unknown>)
  ) {
    const code = String((data as { error: unknown }).error);
    if (code === "ERR_NO_AUTH") return [];
    throw new Error(translateAdminError(code));
  }
  return Array.isArray(data) ? (data as MasterAngkatanRow[]) : [];
}

export async function fetchPeriodeList(): Promise<PeriodeOption[]> {
  const { data, error } = await supabase
    .from("periode")
    .select("tahun, aktif")
    .order("tahun", { ascending: false });
  if (error) return [];
  return (data || []) as PeriodeOption[];
}

export async function saveMasterAngkatan(params: {
  adminId: number;
  id?: number | null;
  kode: string;
  nama: string;
  urutan: number;
  tahun: number | null;
  aktif: boolean;
}): Promise<void> {
  const { data, error } = await supabase.rpc("angkatan_simpan", {
    p_user_id: params.adminId,
    p_id: params.id ? Number(params.id) : null,
    p_kode: params.kode.trim().toUpperCase(),
    p_nama: params.nama.trim(),
    p_urutan: Number(params.urutan || 0),
    p_tahun: params.tahun ? Number(params.tahun) : null,
    p_aktif: Boolean(params.aktif),
  });
  if (error) throw error;
  const res = String(data || "");
  if (res !== "OK") throw new Error(translateAdminError(res));
}

export async function deleteMasterAngkatan(
  adminId: number,
  id: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("angkatan_hapus", {
    p_user_id: adminId,
    p_id: id,
  });
  if (error) throw error;
  const res = String(data || "");
  if (res !== "OK") throw new Error(translateAdminError(res));
}

export async function fetchAktivitasLogs(params: {
  limit: number;
  offset: number;
  angkatanId?: number | null;
}): Promise<AktivitasRow[]> {
  const rpcParams: Record<string, unknown> = {
    p_limit: params.limit,
    p_offset: params.offset,
  };
  if (params.angkatanId !== undefined) {
    rpcParams.p_angkatan_id = params.angkatanId;
  }
  const { data, error } = await supabase.rpc("aktivitas_list", rpcParams);
  if (error) throw error;
  return Array.isArray(data) ? (data as AktivitasRow[]) : [];
}

/** Bangun state simulasi "Lihat Sebagai User" (termasuk foto & bio bila tersedia). */
export async function buildUserSimulasiState(
  row: SuperAdminUserRow,
  jabatanRules?: JabatanAksesMap,
): Promise<SimulasiState> {
  const profil = await getOsisUserById(row.id).catch(() => null);
  const mergedHalaman = resolveEffectiveHalaman(
    row.halaman,
    row.jabatan,
    row.sekbid_nama,
    jabatanRules,
  );

  return {
    aktif: true,
    mode: "user",
    halaman: mergedHalaman,
    sekbid_id: row.sekbid_id,
    sekbid_nama: row.sekbid_nama || null,
    angkatan_id: row.angkatan_id,
    angkatan: row.angkatan || "",
    target: {
      id: row.id,
      username: row.username,
      nama: row.nama || row.username,
      jabatan: row.jabatan || "",
      foto: profil?.foto ?? null,
      bio: profil?.bio ?? null,
      angkatan: row.angkatan || "",
      angkatan_id: row.angkatan_id,
      sekbid_id: row.sekbid_id,
      sekbid_nama: row.sekbid_nama || null,
      is_super: row.is_super,
      lintas_angkatan: row.lintas_angkatan,
      halaman: row.halaman,
    },
  };
}

export async function fetchVisitorOnline(): Promise<VisitorOnlineRow[]> {
  // Buffer 4 menit di query DB untuk toleransi beda jam kecil antara klien & server
  const cutoffIso = new Date(Date.now() - 4 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("visitor")
    .select("device_id, name, user_key, halaman, last_seen")
    .gte("last_seen", cutoffIso)
    .order("last_seen", { ascending: false })
    .limit(200);
  if (error) throw error;
  const now = Date.now();
  return ((data || []) as VisitorOnlineRow[])
    .filter((v) => {
      const t = new Date(v.last_seen).getTime();
      const diff = now - t;
      return !Number.isNaN(diff) && diff >= -60_000 && diff < 3 * 60 * 1000;
    })
    .sort(
      (a, b) =>
        new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime(),
    );
}
