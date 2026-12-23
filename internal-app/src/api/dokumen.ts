import { copyMediaR2, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export type DokumenKind =
  | "pdf"
  | "gambar"
  | "video"
  | "audio"
  | "word"
  | "excel"
  | "presentasi"
  | "teks"
  | "arsip"
  | "lainnya";

export interface DokumenAcaraRow {
  id: number;
  nama: string;
  deskripsi: string;
  tanggal: string;
  lokasi: string;
  tahun: number;
  divisi: string;
  angkatan_id: number | null;
  created_by: number | null;
  pengunggah: string;
  created_at: string;
  updated_at: string;
}

export interface DokumenAcaraFormPayload {
  nama: string;
  deskripsi: string;
  tanggal: string;
  lokasi: string;
  tahun: number;
  divisi: string;
}

export interface DokumenFolderRow {
  id: number;
  nama: string;
  acara_id: number | null;
  parent_id: number | null;
  angkatan_id: number | null;
  created_by: number | null;
  pengunggah: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  deleted_by?: number | null;
  deleted_by_nama?: string;
  deleted_with_folder_id?: number | null;
}

export interface DokumenRow {
  id: number;
  nama: string;
  kategori: string;
  tahun: number;
  divisi: string;
  deskripsi: string;
  file_path: string;
  file_type: string;
  mime: string;
  ukuran_bytes: number;
  pengunggah: string;
  created_by: number | null;
  created_at: string;
  angkatan_id: number | null;
  acara_id: number | null;
  folder_id: number | null;
  deleted_at?: string | null;
  deleted_by?: number | null;
  deleted_by_nama?: string;
  deleted_with_folder_id?: number | null;
}

export interface DokumenTrashFolderItem {
  folder: DokumenFolderRow;
  childFolders: number;
  childDocs: number;
  totalBytes: number;
}

export interface DokumenTrashData {
  folders: DokumenTrashFolderItem[];
  docs: DokumenRow[];
  totalCount: number;
  totalBytes: number;
}

export interface DokumenFormPayload {
  nama: string;
  kategori: string;
  tahun: number;
  divisi: string;
  deskripsi: string;
  acaraId: number | null;
  folderId: number | null;
}

export const MAX_DOKUMEN_BYTES = 500 * 1024 * 1024;

/** Daftar ekstensi & MIME yang ditampilkan di file picker (validasi tetap di validasiFileDokumen). */
export const DOKUMEN_ACCEPT = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".odt",
  ".ods",
  ".odp",
  ".rtf",
  ".csv",
  ".tsv",
  ".txt",
  ".md",
  ".json",
  ".xml",
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  "image/*",
  "video/*",
  "audio/*",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/csv",
  "text/plain",
].join(",");

/** Samakan dengan CONTENT_BOLEH di worker/osis-media-presign.js. */
const WORKER_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
  "audio/mpeg",
  "audio/mp4",
  "audio/webm",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.oasis.opendocument.presentation",
  "application/rtf",
  "text/rtf",
  "text/csv",
  "text/tab-separated-values",
  "text/plain",
  "text/markdown",
  "application/json",
  "application/xml",
  "text/xml",
  "application/zip",
  "application/x-zip-compressed",
  "application/vnd.rar",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
  "application/x-tar",
  "application/gzip",
]);

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  rtf: "application/rtf",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  txt: "text/plain",
  md: "text/markdown",
  json: "application/json",
  xml: "application/xml",
  zip: "application/zip",
  rar: "application/vnd.rar",
  "7z": "application/x-7z-compressed",
  tar: "application/x-tar",
  gz: "application/gzip",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  m4v: "video/x-m4v",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
};

/** Ekstensi berbahaya yang tetap ditolak walau user mau upload "semua tipe". */
const BLOCKED_EXT = new Set([
  "exe",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "pif",
  "ps1",
  "vbs",
  "vbe",
  "wsf",
  "wsh",
  "js",
  "jse",
  "mjs",
  "cjs",
  "jar",
  "dll",
  "sh",
  "bash",
  "apk",
  "app",
  "deb",
  "rpm",
  "reg",
  "lnk",
  "svg",
  "html",
  "htm",
  "xhtml",
]);

const ACARA_SELECT =
  "id, nama, deskripsi, tanggal, lokasi, tahun, divisi, angkatan_id, created_by, pengunggah, created_at, updated_at";

const FOLDER_SELECT =
  "id, nama, acara_id, parent_id, angkatan_id, created_by, pengunggah, created_at, updated_at, deleted_at, deleted_by, deleted_by_nama, deleted_with_folder_id";

const DOKUMEN_SELECT =
  "id, nama, kategori, tahun, divisi, deskripsi, file_path, file_type, mime, ukuran_bytes, pengunggah, created_by, created_at, angkatan_id, acara_id, folder_id, deleted_at, deleted_by, deleted_by_nama, deleted_with_folder_id";

function normalizeFolderRow(raw: Record<string, unknown>): DokumenFolderRow {
  return {
    id: Number(raw.id),
    nama: String(raw.nama ?? ""),
    acara_id: raw.acara_id ? Number(raw.acara_id) : null,
    parent_id: raw.parent_id ? Number(raw.parent_id) : null,
    angkatan_id: raw.angkatan_id ? Number(raw.angkatan_id) : null,
    created_by: raw.created_by ? Number(raw.created_by) : null,
    pengunggah: String(raw.pengunggah ?? ""),
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? ""),
    deleted_at: raw.deleted_at ? String(raw.deleted_at) : null,
    deleted_by: raw.deleted_by ? Number(raw.deleted_by) : null,
    deleted_by_nama: String(raw.deleted_by_nama ?? ""),
    deleted_with_folder_id: raw.deleted_with_folder_id
      ? Number(raw.deleted_with_folder_id)
      : null,
  };
}

function normalizeAcaraRow(raw: Record<string, unknown>): DokumenAcaraRow {
  const rawTanggal = String(raw.tanggal ?? "");
  return {
    id: Number(raw.id),
    nama: String(raw.nama ?? ""),
    deskripsi: String(raw.deskripsi ?? ""),
    tanggal: rawTanggal ? rawTanggal.slice(0, 10) : "",
    lokasi: String(raw.lokasi ?? ""),
    tahun:
      Number(raw.tahun ?? new Date().getFullYear()) || new Date().getFullYear(),
    divisi: String(raw.divisi ?? ""),
    angkatan_id: raw.angkatan_id ? Number(raw.angkatan_id) : null,
    created_by: raw.created_by ? Number(raw.created_by) : null,
    pengunggah: String(raw.pengunggah ?? ""),
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? ""),
  };
}

function normalizeRow(raw: Record<string, unknown>): DokumenRow {
  return {
    id: Number(raw.id),
    nama: String(raw.nama ?? ""),
    kategori: String(raw.kategori ?? "lainnya"),
    tahun:
      Number(raw.tahun ?? new Date().getFullYear()) || new Date().getFullYear(),
    divisi: String(raw.divisi ?? ""),
    deskripsi: String(raw.deskripsi ?? ""),
    file_path: String(raw.file_path ?? ""),
    file_type: String(raw.file_type ?? ""),
    mime: String(raw.mime ?? ""),
    ukuran_bytes: Number(raw.ukuran_bytes ?? 0) || 0,
    pengunggah: String(raw.pengunggah ?? ""),
    created_by: raw.created_by ? Number(raw.created_by) : null,
    created_at: String(raw.created_at ?? ""),
    angkatan_id: raw.angkatan_id ? Number(raw.angkatan_id) : null,
    acara_id: raw.acara_id ? Number(raw.acara_id) : null,
    folder_id: raw.folder_id ? Number(raw.folder_id) : null,
    deleted_at: raw.deleted_at ? String(raw.deleted_at) : null,
    deleted_by: raw.deleted_by ? Number(raw.deleted_by) : null,
    deleted_by_nama: String(raw.deleted_by_nama ?? ""),
    deleted_with_folder_id: raw.deleted_with_folder_id
      ? Number(raw.deleted_with_folder_id)
      : null,
  };
}

export function extOfPath(path: string | null | undefined): string {
  const clean = String(path || "").split("?")[0].split("#")[0];
  const base = clean.split("/").pop() || "";
  const idx = base.lastIndexOf(".");
  if (idx < 0) return "";
  return base
    .slice(idx + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function kindOfDokumen(
  row: Pick<DokumenRow, "file_type" | "mime" | "file_path">,
): DokumenKind {
  const type = String(row.file_type || "").toLowerCase();
  const mime = String(row.mime || "").toLowerCase();
  const ext = extOfPath(row.file_path);

  if (mime === "application/pdf" || ext === "pdf" || type === "pdf") {
    return "pdf";
  }
  if (
    mime.startsWith("image/") ||
    type === "gambar" ||
    ["jpg", "jpeg", "png", "webp", "gif"].includes(ext)
  ) {
    return "gambar";
  }
  if (
    mime.startsWith("video/") ||
    type === "video" ||
    ["mp4", "webm", "mov", "m4v"].includes(ext)
  ) {
    return "video";
  }
  if (
    mime.startsWith("audio/") ||
    type === "audio" ||
    ["mp3", "m4a", "wav", "ogg"].includes(ext)
  ) {
    return "audio";
  }
  if (
    type === "word" ||
    ["doc", "docx", "odt", "rtf"].includes(ext) ||
    mime === "application/msword" ||
    mime.includes("wordprocessingml") ||
    mime.includes("opendocument.text") ||
    mime.includes("rtf")
  ) {
    return "word";
  }
  if (
    type === "excel" ||
    ["xls", "xlsx", "ods", "csv", "tsv"].includes(ext) ||
    mime === "application/vnd.ms-excel" ||
    mime.includes("spreadsheetml") ||
    mime.includes("opendocument.spreadsheet") ||
    mime === "text/csv" ||
    mime === "text/tab-separated-values"
  ) {
    return "excel";
  }
  if (
    type === "presentasi" ||
    ["ppt", "pptx", "odp"].includes(ext) ||
    mime === "application/vnd.ms-powerpoint" ||
    mime.includes("presentationml") ||
    mime.includes("opendocument.presentation")
  ) {
    return "presentasi";
  }
  if (
    type === "teks" ||
    ["txt", "md", "json", "xml", "log", "yaml", "yml", "ini"].includes(ext) ||
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml"
  ) {
    return "teks";
  }
  if (
    type === "arsip" ||
    ["zip", "rar", "7z", "tar", "gz", "bz2", "xz"].includes(ext) ||
    mime.includes("zip") ||
    mime.includes("rar") ||
    mime.includes("7z") ||
    mime.includes("gzip") ||
    mime.includes("tar")
  ) {
    return "arsip";
  }
  return "lainnya";
}

export function kindOfFile(file: File): DokumenKind {
  return kindOfDokumen({
    file_type: "",
    mime: file.type || "",
    file_path: file.name || "",
  });
}

function inferDokumenMime(file: File): string {
  const raw = String(file.type || "").toLowerCase();
  if (WORKER_MIME.has(raw)) return raw;
  const byExt = MIME_BY_EXT[extOfPath(file.name)];
  if (byExt && WORKER_MIME.has(byExt)) return byExt;
  return "";
}

export function normalizeDokumenFile(file: File): File {
  const mime = inferDokumenMime(file);
  if (mime && mime !== file.type) {
    try {
      return new File([file], file.name, {
        type: mime,
        lastModified: file.lastModified,
      });
    } catch {
      return file;
    }
  }
  return file;
}

export function validasiFileDokumen(file: File): string | null {
  const ext = extOfPath(file.name);
  if (ext && BLOCKED_EXT.has(ext)) {
    return "Tipe file ini tidak diizinkan (executable/script/HTML).";
  }
  if (file.size <= 0) {
    return "File kosong atau tidak valid.";
  }
  if (file.size > MAX_DOKUMEN_BYTES) {
    return "Ukuran file maksimal 500 MB.";
  }
  if (!inferDokumenMime(file)) {
    return "Tipe file tidak dikenali atau tidak diizinkan.";
  }
  return null;
}

/* =========================== Acara Dokumen =========================== */

export async function fetchDokumenAcaraList(
  angkatanId?: number | null,
  limit = 300,
): Promise<DokumenAcaraRow[]> {
  let q = supabase
    .from("osis_dokumen_acara")
    .select(ACARA_SELECT)
    .order("tahun", { ascending: false })
    .order("tanggal", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, Math.max(0, limit - 1));

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return ((data || []) as Record<string, unknown>[]).map(normalizeAcaraRow);
}

export async function fetchDokumenAcaraById(
  id: number,
): Promise<DokumenAcaraRow | null> {
  const { data, error } = await supabase
    .from("osis_dokumen_acara")
    .select(ACARA_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizeAcaraRow(data as Record<string, unknown>);
}

export async function createDokumenAcara(params: {
  userId: number;
  angkatanId: number | null;
  pengunggah: string;
  form: DokumenAcaraFormPayload;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_dokumen_acara", {
    p_user_id: params.userId,
    p_nama: params.form.nama.trim(),
    p_deskripsi: params.form.deskripsi.trim(),
    p_tanggal: params.form.tanggal || null,
    p_lokasi: params.form.lokasi.trim(),
    p_tahun: params.form.tahun,
    p_divisi: params.form.divisi.trim(),
    p_pengunggah: params.pengunggah.trim(),
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateDokumenAcara(params: {
  userId: number;
  id: number;
  form: DokumenAcaraFormPayload;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_dokumen_acara", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama: params.form.nama.trim(),
    p_deskripsi: params.form.deskripsi.trim(),
    p_tanggal: params.form.tanggal || null,
    p_lokasi: params.form.lokasi.trim(),
    p_tahun: params.form.tahun,
    p_divisi: params.form.divisi.trim(),
  });
  if (error) throw error;
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Acara sudah tidak ditemukan.");
  }
  cekOk(data);
}

export async function deleteDokumenAcara(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_dokumen_acara", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Acara sudah tidak ditemukan.");
  }
  cekOk(data);
}

/* =========================== Folder Dokumen =========================== */

export async function fetchDokumenFolderList(
  angkatanId?: number | null,
  limit = 1000,
): Promise<DokumenFolderRow[]> {
  let q = supabase
    .from("osis_dokumen_folder")
    .select(FOLDER_SELECT)
    .is("deleted_at", null)
    .order("nama", { ascending: true })
    .order("id", { ascending: true })
    .range(0, Math.max(0, limit - 1));

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return ((data || []) as Record<string, unknown>[]).map(normalizeFolderRow);
}

export async function fetchDokumenFolderByAcara(
  acaraId: number,
  limit = 1000,
): Promise<DokumenFolderRow[]> {
  const { data, error } = await supabase
    .from("osis_dokumen_folder")
    .select(FOLDER_SELECT)
    .eq("acara_id", acaraId)
    .is("deleted_at", null)
    .order("nama", { ascending: true })
    .order("id", { ascending: true })
    .range(0, Math.max(0, limit - 1));
  if (error) throw error;
  return ((data || []) as Record<string, unknown>[]).map(normalizeFolderRow);
}

export async function createDokumenFolder(params: {
  userId: number;
  nama: string;
  acaraId: number | null;
  parentId: number | null;
  pengunggah: string;
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_dokumen_folder", {
    p_user_id: params.userId,
    p_nama: params.nama.trim(),
    p_acara_id: params.acaraId && params.acaraId > 0 ? params.acaraId : null,
    p_parent_id:
      params.parentId && params.parentId > 0 ? params.parentId : null,
    p_pengunggah: params.pengunggah.trim(),
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  if (Number(data) === -2) throw new Error("Nama folder wajib diisi.");
  if (Number(data) === -3) {
    throw new Error("Lokasi induk folder/acara tidak ditemukan di angkatan ini.");
  }
  return cekId(data);
}

export async function updateDokumenFolder(params: {
  userId: number;
  id: number;
  nama: string;
  pindah?: boolean;
  acaraId?: number | null;
  parentId?: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_dokumen_folder", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama: params.nama.trim(),
    p_acara_id:
      params.pindah && params.acaraId && params.acaraId > 0
        ? params.acaraId
        : null,
    p_parent_id:
      params.pindah && params.parentId && params.parentId > 0
        ? params.parentId
        : null,
    p_pindah: Boolean(params.pindah),
  });
  if (error) throw error;
  if (data === "ERR_NAMA") throw new Error("Nama folder wajib diisi.");
  if (data === "ERR_CYCLE") {
    throw new Error("Folder tidak bisa dipindahkan ke dalam dirinya sendiri.");
  }
  if (data === "ERR_FOLDER") {
    throw new Error("Folder tujuan tidak ditemukan di angkatan ini.");
  }
  if (data === "ERR_ACARA") {
    throw new Error("Acara tujuan tidak ditemukan di angkatan ini.");
  }
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Folder sudah tidak ditemukan.");
  }
  cekOk(data);
}

export async function deleteDokumenFolder(params: {
  userId: number;
  id: number;
}): Promise<{ deletedFolders: number; deletedDocs: number }> {
  const { data, error } = await supabase.rpc("hapus_dokumen_folder", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  const res = (data || {}) as {
    status?: string;
    deleted_folders?: number;
    deleted_docs?: number;
    file_paths?: unknown;
  };
  if (res.status === "ERR_NOT_FOUND") {
    throw new Error("Folder sudah tidak ditemukan.");
  }
  if (res.status !== "OK") {
    throw new Error("Kamu tidak punya izin menghapus folder ini.");
  }

  const paths = Array.isArray(res.file_paths)
    ? res.file_paths.map((p) => String(p || "")).filter(Boolean)
    : [];
  if (paths.length > 0) {
    await Promise.allSettled(paths.map((p) => hapusMediaR2(p)));
  }

  return {
    deletedFolders: Number(res.deleted_folders || 0),
    deletedDocs: Number(res.deleted_docs || 0),
  };
}

export async function moveDokumen(params: {
  userId: number;
  id: number;
  acaraId: number | null;
  folderId: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("pindah_dokumen", {
    p_user_id: params.userId,
    p_id: params.id,
    p_acara_id: params.acaraId && params.acaraId > 0 ? params.acaraId : null,
    p_folder_id:
      params.folderId && params.folderId > 0 ? params.folderId : null,
  });
  if (error) throw error;
  if (data === "ERR_FOLDER") {
    throw new Error("Folder tujuan tidak ditemukan di angkatan ini.");
  }
  if (data === "ERR_ACARA") {
    throw new Error("Acara tujuan tidak ditemukan di angkatan ini.");
  }
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Dokumen sudah tidak ditemukan.");
  }
  cekOk(data);
}

/* =========================== Dokumen =========================== */

export async function fetchDokumenList(
  angkatanId?: number | null,
  limit = 500,
): Promise<DokumenRow[]> {
  let q = supabase
    .from("osis_dokumen")
    .select(DOKUMEN_SELECT)
    .is("deleted_at", null)
    .order("tahun", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, Math.max(0, limit - 1));

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return ((data || []) as Record<string, unknown>[]).map(normalizeRow);
}

export async function fetchDokumenByAcara(
  acaraId: number,
  limit = 500,
): Promise<DokumenRow[]> {
  const { data, error } = await supabase
    .from("osis_dokumen")
    .select(DOKUMEN_SELECT)
    .eq("acara_id", acaraId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, Math.max(0, limit - 1));
  if (error) throw error;
  return ((data || []) as Record<string, unknown>[]).map(normalizeRow);
}

/* =========================== Sampah / Trash =========================== */

export async function fetchDokumenTrash(
  angkatanId?: number | null,
): Promise<DokumenTrashData> {
  let fq = supabase
    .from("osis_dokumen_folder")
    .select(FOLDER_SELECT)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .range(0, 999);
  let dq = supabase
    .from("osis_dokumen")
    .select(DOKUMEN_SELECT)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .range(0, 999);

  if (angkatanId && angkatanId > 0) {
    fq = fq.eq("angkatan_id", angkatanId);
    dq = dq.eq("angkatan_id", angkatanId);
  }

  const [fRes, dRes] = await Promise.all([fq, dq]);
  if (fRes.error) throw fRes.error;
  if (dRes.error) throw dRes.error;

  const allTrashedFolders = ((fRes.data || []) as Record<string, unknown>[]).map(
    normalizeFolderRow,
  );
  const allTrashedDocs = ((dRes.data || []) as Record<string, unknown>[]).map(
    normalizeRow,
  );

  const subFolderCount = new Map<number, number>();
  for (const f of allTrashedFolders) {
    if (f.deleted_with_folder_id) {
      subFolderCount.set(
        f.deleted_with_folder_id,
        (subFolderCount.get(f.deleted_with_folder_id) || 0) + 1,
      );
    }
  }
  const subDocStats = new Map<number, { count: number; bytes: number }>();
  for (const d of allTrashedDocs) {
    if (d.deleted_with_folder_id) {
      const prev = subDocStats.get(d.deleted_with_folder_id) || {
        count: 0,
        bytes: 0,
      };
      prev.count += 1;
      prev.bytes += Number(d.ukuran_bytes || 0);
      subDocStats.set(d.deleted_with_folder_id, prev);
    }
  }

  const rootFolders: DokumenTrashFolderItem[] = allTrashedFolders
    .filter((f) => !f.deleted_with_folder_id)
    .map((folder) => {
      const st = subDocStats.get(folder.id) || { count: 0, bytes: 0 };
      return {
        folder,
        childFolders: subFolderCount.get(folder.id) || 0,
        childDocs: st.count,
        totalBytes: st.bytes,
      };
    });

  const rootDocs = allTrashedDocs.filter((d) => !d.deleted_with_folder_id);
  const totalBytes = allTrashedDocs.reduce(
    (sum, d) => sum + Number(d.ukuran_bytes || 0),
    0,
  );

  return {
    folders: rootFolders,
    docs: rootDocs,
    totalCount: rootFolders.length + rootDocs.length,
    totalBytes,
  };
}

export async function trashDokumen(params: {
  userId: number;
  id: number;
  deletedByNama: string;
}): Promise<void> {
  const { data, error } = await supabase.rpc("buang_dokumen_ke_sampah", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama_penghapus: params.deletedByNama.trim(),
  });
  if (error) throw error;
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Dokumen sudah tidak ditemukan.");
  }
  cekOk(data);
}

export async function trashDokumenFolder(params: {
  userId: number;
  id: number;
  deletedByNama: string;
}): Promise<{ trashedFolders: number; trashedDocs: number }> {
  const { data, error } = await supabase.rpc("buang_folder_ke_sampah", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama_penghapus: params.deletedByNama.trim(),
  });
  if (error) throw error;
  const res = (data || {}) as {
    status?: string;
    trashed_folders?: number;
    trashed_docs?: number;
  };
  if (res.status === "ERR_NOT_FOUND") {
    throw new Error("Folder sudah tidak ditemukan.");
  }
  if (res.status !== "OK") {
    throw new Error("Kamu tidak punya izin memindahkan folder ke Sampah.");
  }
  return {
    trashedFolders: Number(res.trashed_folders || 0),
    trashedDocs: Number(res.trashed_docs || 0),
  };
}

export async function restoreDokumen(params: {
  userId: number;
  id: number;
}): Promise<{ restoredToRoot: boolean }> {
  const { data, error } = await supabase.rpc("pulihkan_dokumen", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  const res = (data || {}) as { status?: string; restored_to_root?: boolean };
  if (res.status === "ERR_NOT_FOUND") {
    throw new Error("Dokumen sudah tidak ditemukan di Sampah.");
  }
  if (res.status !== "OK") {
    throw new Error("Kamu tidak punya izin memulihkan dokumen ini.");
  }
  return { restoredToRoot: Boolean(res.restored_to_root) };
}

export async function restoreDokumenFolder(params: {
  userId: number;
  id: number;
}): Promise<{
  restoredFolders: number;
  restoredDocs: number;
  restoredToRoot: boolean;
}> {
  const { data, error } = await supabase.rpc("pulihkan_folder", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  const res = (data || {}) as {
    status?: string;
    restored_folders?: number;
    restored_docs?: number;
    restored_to_root?: boolean;
  };
  if (res.status === "ERR_NOT_FOUND") {
    throw new Error("Folder sudah tidak ditemukan di Sampah.");
  }
  if (res.status !== "OK") {
    throw new Error("Kamu tidak punya izin memulihkan folder ini.");
  }
  return {
    restoredFolders: Number(res.restored_folders || 0),
    restoredDocs: Number(res.restored_docs || 0),
    restoredToRoot: Boolean(res.restored_to_root),
  };
}

export async function emptyDokumenTrash(params: {
  userId: number;
  angkatanId: number | null;
}): Promise<{ deletedFolders: number; deletedDocs: number }> {
  const { data, error } = await supabase.rpc("kosongkan_sampah_dokumen", {
    p_user_id: params.userId,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  const res = (data || {}) as {
    status?: string;
    deleted_folders?: number;
    deleted_docs?: number;
    file_paths?: unknown;
  };
  if (res.status !== "OK") {
    throw new Error("Kamu tidak punya izin mengosongkan Sampah.");
  }
  const paths = Array.isArray(res.file_paths)
    ? res.file_paths.map((p) => String(p || "")).filter(Boolean)
    : [];
  if (paths.length > 0) {
    await Promise.allSettled(paths.map((p) => hapusMediaR2(p)));
  }
  return {
    deletedFolders: Number(res.deleted_folders || 0),
    deletedDocs: Number(res.deleted_docs || 0),
  };
}

/* ====================== Quick Rename & Server-side Copy ====================== */

export async function renameDokumenQuick(params: {
  userId: number;
  item: DokumenRow;
  nama: string;
}): Promise<void> {
  const clean = params.nama.trim();
  if (!clean) throw new Error("Nama dokumen wajib diisi.");
  const { data, error } = await supabase.rpc("update_dokumen", {
    p_user_id: params.userId,
    p_id: params.item.id,
    p_nama: clean,
    p_kategori: params.item.kategori || "Lainnya",
    p_tahun: params.item.tahun,
    p_divisi: params.item.divisi || "",
    p_deskripsi: params.item.deskripsi || "",
    p_file_path: params.item.file_path,
    p_file_type: params.item.file_type,
    p_mime: params.item.mime,
    p_ukuran_bytes: params.item.ukuran_bytes,
    p_pengunggah: params.item.pengunggah || "",
    p_acara_id: params.item.acara_id ?? null,
    p_folder_id: params.item.folder_id ?? null,
  });
  if (error) throw error;
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Dokumen sudah tidak ditemukan.");
  }
  cekOk(data);
}

async function buildDokumenCopyPath(
  sourcePath: string,
  userId: number,
): Promise<string> {
  const original = String(sourcePath || "").split(/[\\/]/).pop() || "";
  const rawExt = extOfPath(original) || "bin";
  const ext = (rawExt.replace(/[^a-z0-9]/g, "") || "bin").slice(0, 10);
  const rawBase = original.replace(/\.[^.]+$/, "").replace(/-salinan(-\d+)?$/i, "");
  const base = sanitizeDokumenFileName(rawBase) || `dokumen-${userId}`;

  let candidate = `dokumen/${base}-salinan.${ext}`;
  for (let n = 2; n < 1000; n++) {
    const { data, error } = await supabase
      .from("osis_dokumen")
      .select("id")
      .eq("file_path", candidate)
      .limit(1);
    if (error) throw error;
    if (!data || data.length === 0) return candidate;
    candidate = `dokumen/${base}-salinan-${n}.${ext}`;
  }
  throw new Error("Terlalu banyak salinan untuk file ini.");
}

export async function duplicateDokumen(params: {
  userId: number;
  angkatanId: number | null;
  pengunggah: string;
  item: DokumenRow;
  targetAcaraId: number | null;
  targetFolderId: number | null;
  customName?: string;
}): Promise<number> {
  const destPath = await buildDokumenCopyPath(params.item.file_path, params.userId);
  await copyMediaR2(params.item.file_path, destPath);
  const baseNama = (params.customName ?? `${params.item.nama} (Salinan)`).slice(
    0,
    160,
  );
  try {
    const { data, error } = await supabase.rpc("buat_dokumen", {
      p_user_id: params.userId,
      p_nama: baseNama,
      p_kategori: params.item.kategori || "Lainnya",
      p_tahun: params.item.tahun,
      p_divisi: params.item.divisi || "",
      p_deskripsi: params.item.deskripsi || "",
      p_file_path: destPath,
      p_file_type: params.item.file_type || "lainnya",
      p_mime: params.item.mime || "",
      p_ukuran_bytes: params.item.ukuran_bytes || 0,
      p_pengunggah: params.pengunggah.trim() || params.item.pengunggah || "",
      p_angkatan_id: params.item.angkatan_id ?? params.angkatanId,
      p_acara_id:
        params.targetAcaraId && params.targetAcaraId > 0
          ? params.targetAcaraId
          : null,
      p_folder_id:
        params.targetFolderId && params.targetFolderId > 0
          ? params.targetFolderId
          : null,
    });
    if (error) throw error;
    return cekId(data);
  } catch (err) {
    await hapusMediaR2(destPath).catch(() => {});
    throw err;
  }
}

export async function duplicateDokumenFolderRecursive(params: {
  userId: number;
  angkatanId: number | null;
  pengunggah: string;
  sourceFolder: DokumenFolderRow;
  allFolders: DokumenFolderRow[];
  allDocs: DokumenRow[];
  targetAcaraId: number | null;
  targetParentId: number | null;
  sameLocation?: boolean;
}): Promise<{ createdFolders: number; createdDocs: number }> {
  let createdFolders = 0;
  let createdDocs = 0;

  const cloneNode = async (
    srcFolder: DokumenFolderRow,
    destParentId: number | null,
    isRoot: boolean,
  ) => {
    const newNama =
      isRoot && params.sameLocation
        ? `${srcFolder.nama} (Salinan)`.slice(0, 120)
        : srcFolder.nama;
    const newFolderId = await createDokumenFolder({
      userId: params.userId,
      nama: newNama,
      acaraId: params.targetAcaraId,
      parentId: destParentId,
      pengunggah: params.pengunggah,
      angkatanId: srcFolder.angkatan_id ?? params.angkatanId,
    });
    createdFolders += 1;

    const childDocs = params.allDocs.filter(
      (d) => (d.folder_id ?? null) === srcFolder.id,
    );
    for (const d of childDocs) {
      await duplicateDokumen({
        userId: params.userId,
        angkatanId: params.angkatanId,
        pengunggah: params.pengunggah,
        item: d,
        targetAcaraId: params.targetAcaraId,
        targetFolderId: newFolderId,
        customName: d.nama,
      });
      createdDocs += 1;
    }

    const childFolders = params.allFolders.filter(
      (f) => (f.parent_id ?? null) === srcFolder.id,
    );
    for (const cf of childFolders) {
      await cloneNode(cf, newFolderId, false);
    }
  };

  await cloneNode(params.sourceFolder, params.targetParentId, true);
  return { createdFolders, createdDocs };
}

function sanitizeDokumenFileName(raw: string): string {
  return String(raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "")
    .slice(0, 120)
    .replace(/[-_.]+$/g, "");
}

/** Pertahankan nama file asli (disanitasi sesuai validasi path Worker). */
async function buildDokumenPath(userId: number, file: File): Promise<string> {
  const original = String(file.name || "").split(/[\\/]/).pop() || "";
  const rawExt =
    extOfPath(original) || (kindOfFile(file) === "pdf" ? "pdf" : "bin");
  const ext = (rawExt.replace(/[^a-z0-9]/g, "") || "bin").slice(0, 10);
  const base =
    sanitizeDokumenFileName(original.replace(/\.[^.]+$/, "")) ||
    `dokumen-${userId}`;

  let candidate = `dokumen/${base}.${ext}`;
  for (let n = 2; n < 1000; n++) {
    const { data, error } = await supabase
      .from("osis_dokumen")
      .select("id")
      .eq("file_path", candidate)
      .limit(1);
    if (error) throw error;
    if (!data || data.length === 0) return candidate;
    candidate = `dokumen/${base}-${n}.${ext}`;
  }
  throw new Error("Terlalu banyak file dengan nama yang sama.");
}

export async function createDokumenWithFile(params: {
  userId: number;
  angkatanId: number | null;
  pengunggah: string;
  form: DokumenFormPayload;
  file: File;
  onUploadProgress?: (pct: number) => void;
}): Promise<number> {
  const file = normalizeDokumenFile(params.file);
  const path = await buildDokumenPath(params.userId, file);
  await uploadMediaR2(file, path, {
    onProgress: params.onUploadProgress,
    skipCompress: true,
  });

  try {
    const { data, error } = await supabase.rpc("buat_dokumen", {
      p_user_id: params.userId,
      p_nama: params.form.nama.trim(),
      p_kategori: params.form.kategori.trim() || "Lainnya",
      p_tahun: params.form.tahun,
      p_divisi: params.form.divisi.trim(),
      p_deskripsi: params.form.deskripsi.trim(),
      p_file_path: path,
      p_file_type: kindOfFile(file),
      p_mime: file.type,
      p_ukuran_bytes: file.size,
      p_pengunggah: params.pengunggah.trim(),
      p_angkatan_id: params.angkatanId,
      p_acara_id:
        params.form.acaraId && params.form.acaraId > 0
          ? params.form.acaraId
          : null,
      p_folder_id:
        params.form.folderId && params.form.folderId > 0
          ? params.form.folderId
          : null,
    });
    if (error) throw error;
    if (Number(data) === -3) {
      throw new Error("Acara yang dipilih tidak ditemukan di angkatan ini.");
    }
    if (Number(data) === -4) {
      throw new Error("Folder yang dipilih tidak ditemukan di angkatan ini.");
    }
    return cekId(data);
  } catch (err) {
    // Bersihkan file R2 yatim bila RPC simpan gagal
    await hapusMediaR2(path).catch(() => {});
    throw err;
  }
}

export async function updateDokumenWithFile(params: {
  userId: number;
  pengunggah: string;
  existing: DokumenRow;
  form: DokumenFormPayload;
  newFile?: File | null;
  onUploadProgress?: (pct: number) => void;
}): Promise<void> {
  const { existing } = params;
  let nextPath = existing.file_path;
  let nextType = existing.file_type;
  let nextMime = existing.mime;
  let nextSize = existing.ukuran_bytes;
  let uploadedNewPath: string | null = null;

  if (params.newFile) {
    const file = normalizeDokumenFile(params.newFile);
    uploadedNewPath = await buildDokumenPath(params.userId, file);
    await uploadMediaR2(file, uploadedNewPath, {
      onProgress: params.onUploadProgress,
      skipCompress: true,
    });
    nextPath = uploadedNewPath;
    nextType = kindOfFile(file);
    nextMime = file.type;
    nextSize = file.size;
  }

  try {
    const { data, error } = await supabase.rpc("update_dokumen", {
      p_user_id: params.userId,
      p_id: existing.id,
      p_nama: params.form.nama.trim(),
      p_kategori: params.form.kategori.trim() || "Lainnya",
      p_tahun: params.form.tahun,
      p_divisi: params.form.divisi.trim(),
      p_deskripsi: params.form.deskripsi.trim(),
      p_file_path: nextPath,
      p_file_type: nextType,
      p_mime: nextMime,
      p_ukuran_bytes: nextSize,
      p_pengunggah: existing.pengunggah || params.pengunggah.trim(),
      p_acara_id:
        params.form.acaraId && params.form.acaraId > 0
          ? params.form.acaraId
          : null,
      p_folder_id:
        params.form.folderId && params.form.folderId > 0
          ? params.form.folderId
          : null,
    });
    if (error) throw error;
    if (data === "ERR_ACARA") {
      throw new Error("Acara yang dipilih tidak ditemukan di angkatan ini.");
    }
    if (data === "ERR_FOLDER") {
      throw new Error("Folder yang dipilih tidak ditemukan di angkatan ini.");
    }
    if (data === "ERR_NOT_FOUND") {
      throw new Error("Dokumen sudah tidak ditemukan.");
    }
    cekOk(data);
  } catch (err) {
    if (uploadedNewPath) {
      await hapusMediaR2(uploadedNewPath).catch(() => {});
    }
    throw err;
  }

  if (
    uploadedNewPath &&
    existing.file_path &&
    existing.file_path !== uploadedNewPath
  ) {
    await hapusMediaR2(existing.file_path).catch(() => {});
  }
}

export async function deleteDokumenWithFile(params: {
  userId: number;
  item: DokumenRow;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_dokumen", {
    p_user_id: params.userId,
    p_id: params.item.id,
  });
  if (error) throw error;
  if (data === "ERR_NOT_FOUND") {
    throw new Error("Dokumen sudah tidak ditemukan.");
  }
  cekOk(data);

  if (params.item.file_path) {
    await hapusMediaR2(params.item.file_path).catch(() => {});
  }
}
