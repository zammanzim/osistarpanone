import { cekId, cekOk, supabase } from "@/lib/supabase";

export type FeedKategori = "aib" | "serius" | "kocak";

export interface FeedPostRow {
  id: number;
  media_type: "photo" | "video";
  media_key: string;
  thumb_key?: string | null;
  caption?: string | null;
  kategori?: string | null;
  created_by?: number | null;
  pengunggah?: string | null;
  like_count: number;
  comment_count: number;
  share_count: number;
  liked?: boolean;
  created_at: string;
}

export interface FeedKomenRow {
  id: number;
  user_key: string;
  nama: string;
  teks: string;
  created_at: string;
}

export async function feedPostsList(
  limit: number,
  offset: number,
  userKey: string,
): Promise<FeedPostRow[]> {
  const { data, error } = await supabase.rpc("feed_posts_list", {
    p_limit: limit || 8,
    p_offset: offset || 0,
    p_user_key: userKey || "",
  });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as FeedPostRow[];
}

export async function feedPostSatu(
  id: number,
  userKey: string,
): Promise<FeedPostRow | null> {
  const { data, error } = await supabase.rpc("feed_post_satu", {
    p_id: id,
    p_user_key: userKey || "",
  });
  if (error) throw error;
  return (data as FeedPostRow | null) || null;
}

export async function feedPostBuat(
  userId: number,
  f: {
    media_type: "photo" | "video";
    media_key: string;
    thumb_key?: string;
    caption: string;
    kategori: FeedKategori;
  },
): Promise<number> {
  const kat = ["aib", "serius", "kocak"].includes(f.kategori) ? f.kategori : "aib";
  const { data, error } = await supabase.rpc("feed_post_buat", {
    p_user_id: userId,
    p_media_type: f.media_type || "photo",
    p_media_key: f.media_key || "",
    p_thumb_key: f.thumb_key || "",
    p_caption: f.caption || "",
    p_kategori: kat,
  });
  if (error) throw error;
  return cekId(data);
}

export async function feedPostHapus(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("feed_post_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function feedLikeToggle(postId: number, userKey: string): Promise<number> {
  const { data, error } = await supabase.rpc("feed_like_toggle", {
    p_post_id: postId,
    p_user_key: userKey || "",
  });
  if (error) throw error;
  if (typeof data === "string" && /^ERR/i.test(data)) throw new Error(data);
  const n = Number.parseInt(String(data ?? ""), 10);
  if (!Number.isFinite(n) || n < 0) throw new Error("LIKE_GAGAL");
  return n;
}

export async function feedKomenList(
  postId: number,
  limit = 20,
  offset = 0,
): Promise<FeedKomenRow[]> {
  const { data, error } = await supabase.rpc("feed_komen_list", {
    p_post_id: postId,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as FeedKomenRow[];
}

export async function feedKomenTambah(
  postId: number,
  userKey: string,
  nama: string,
  teks: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("feed_komen_tambah", {
    p_post_id: postId,
    p_user_key: userKey || "",
    p_nama: nama || "Anonim",
    p_teks: teks || "",
  });
  if (error) throw error;
  return cekId(data);
}

export async function feedKomenHapus(
  userId: number,
  userKey: string,
  id: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("feed_komen_hapus", {
    p_user_id: userId || 0,
    p_user_key: userKey || "",
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function feedShareCat(postId: number): Promise<void> {
  try {
    await supabase.rpc("feed_share_cat", { p_post_id: postId });
  } catch {
    // best-effort
  }
}
