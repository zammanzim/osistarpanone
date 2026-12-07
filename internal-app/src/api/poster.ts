import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface PosterRow {
  id: number;
  judul: string | null;
  caption: string | null;
  foto: string;
  created_by: number | null;
  pengunggah: string | null;
  created_at: string;
  angkatan_id: number | null;
}

const POSTER_SELECT =
  "id, judul, caption, foto, created_by, pengunggah, created_at, angkatan_id";

export async function fetchPosterList(params?: {
  angkatanId?: number | null;
  limit?: number;
  offset?: number;
}): Promise<PosterRow[]> {
  const limit = params?.limit ?? 60;
  const offset = params?.offset ?? 0;

  let q = supabase
    .from("poster")
    .select(POSTER_SELECT)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params?.angkatanId && params.angkatanId > 0) {
    q = q.eq("angkatan_id", params.angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as PosterRow[];
}

function buildPosterPath(userId: number, file: File): string {
  const rawExt = (file.name.split(".").pop() || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const ext = rawExt || "jpg";
  return `poster/poster-${userId}-${Date.now()}.${ext}`;
}

export async function createPosterWithFoto(params: {
  userId: number;
  angkatanId: number | null;
  judul: string;
  caption: string;
  file: File;
  onUploadProgress?: (pct: number) => void;
}): Promise<number> {
  const path = buildPosterPath(params.userId, params.file);
  await uploadMediaR2(params.file, path, {
    onProgress: params.onUploadProgress,
  });

  try {
    const { data, error } = await supabase.rpc("buat_poster", {
      p_user_id: params.userId,
      p_judul: params.judul.trim(),
      p_caption: params.caption.trim(),
      p_foto: path,
      p_angkatan_id: params.angkatanId,
    });
    if (error) throw error;
    return cekId(data);
  } catch (err) {
    // Bersihkan file R2 yatim jika RPC simpan gagal
    await hapusMediaR2(path).catch(() => {});
    throw err;
  }
}

export async function updatePosterWithFoto(params: {
  userId: number;
  id: number;
  judul: string;
  caption: string;
  existingFoto: string;
  newFile?: File | null;
  onUploadProgress?: (pct: number) => void;
}): Promise<void> {
  let nextPath = params.existingFoto;
  let uploadedNewPath: string | null = null;

  if (params.newFile) {
    uploadedNewPath = buildPosterPath(params.userId, params.newFile);
    await uploadMediaR2(params.newFile, uploadedNewPath, {
      onProgress: params.onUploadProgress,
    });
    nextPath = uploadedNewPath;
  }

  try {
    const { data, error } = await supabase.rpc("update_poster", {
      p_user_id: params.userId,
      p_id: params.id,
      p_judul: params.judul.trim(),
      p_caption: params.caption.trim(),
      p_foto: nextPath,
    });
    if (error) throw error;
    cekOk(data);
  } catch (err) {
    if (uploadedNewPath) {
      await hapusMediaR2(uploadedNewPath).catch(() => {});
    }
    throw err;
  }

  if (uploadedNewPath && params.existingFoto && params.existingFoto !== uploadedNewPath) {
    await hapusMediaR2(params.existingFoto).catch(() => {});
  }
}

export async function deletePosterWithFoto(params: {
  userId: number;
  poster: PosterRow;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_poster", {
    p_user_id: params.userId,
    p_id: params.poster.id,
  });
  if (error) throw error;
  cekOk(data);

  if (params.poster.foto) {
    await hapusMediaR2(params.poster.foto).catch(() => {});
  }
}
