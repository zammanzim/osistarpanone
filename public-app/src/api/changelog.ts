import { cekId, cekOk, supabase } from "@/lib/supabase";

export type ChangelogType = "major" | "minor" | "patch";
export type ChangelogScope = "publik" | "internal" | "keduanya";

export interface ChangelogItem {
  id: number;
  version: string;
  date: string;
  type: ChangelogType;
  scope: ChangelogScope;
  tags: string[];
  sorotan: string[];
  commit: string;
  message: string;
  title: string;
  description: string;
  filesChanged: number;
  insertions: number;
  deletions: number;
}

export interface ChangelogCreatePayload {
  versi: string;
  tipe: ChangelogType;
  judul: string;
  deskripsi: string;
  komit?: string;
  pesan?: string;
  filesChanged?: number;
  insertions?: number;
  deletions?: number;
  date?: string | null;
  scope: ChangelogScope;
  tags: string[];
  sorotan: string[];
}

export interface ChangelogUpdatePayload {
  type?: ChangelogType;
  title?: string;
  description?: string;
  date?: string | null;
  scope?: ChangelogScope;
  tags?: string[];
  sorotan?: string[];
  commit?: string;
  message?: string;
  filesChanged?: number;
  insertions?: number;
  deletions?: number;
}

const CHANGELOG_KOLOM =
  "id, versi, tanggal, tipe, judul, deskripsi, komit, pesan, files, tambah, kurang, scope, tags, sorotan, created_at";

export function parseSemver(ver: string): [number, number, number] {
  const m = String(ver || "")
    .trim()
    .match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareVerDesc(a: Pick<ChangelogItem, "version" | "date" | "id">, b: Pick<ChangelogItem, "version" | "date" | "id">): number {
  const pa = parseSemver(a.version);
  const pb = parseSemver(b.version);
  if (pb[0] !== pa[0]) return pb[0] - pa[0];
  if (pb[1] !== pa[1]) return pb[1] - pa[1];
  if (pb[2] !== pa[2]) return pb[2] - pa[2];
  if (b.date !== a.date) return String(b.date || "").localeCompare(String(a.date || ""));
  return (Number(b.id) || 0) - (Number(a.id) || 0);
}

export function bumpSemver(versi: string, tipe: ChangelogType): string | null {
  const m = String(versi || "v1.0.0").match(/^v?(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  const x = Number(m[1]);
  const y = Number(m[2]);
  const z = Number(m[3]);
  if (tipe === "major") return `v${x + 1}.0.0`;
  if (tipe === "minor") return `v${x}.${y + 1}.0`;
  return `v${x}.${y}.${z + 1}`;
}

export async function getChangelogPublikList(limit = 500): Promise<ChangelogItem[]> {
  const { data, error } = await supabase
    .from("changelog")
    .select(CHANGELOG_KOLOM)
    .in("scope", ["publik", "keduanya"])
    .order("tanggal", { ascending: false })
    .order("id", { ascending: false })
    .range(0, limit - 1);

  if (error) throw error;

  const rows = ((data || []) as Array<Record<string, unknown>>).map((r): ChangelogItem => ({
    id: Number(r.id),
    version: String(r.versi || ""),
    date: String(r.tanggal || ""),
    type: (r.tipe === "major" || r.tipe === "minor" || r.tipe === "patch" ? r.tipe : "patch") as ChangelogType,
    scope: (r.scope === "publik" || r.scope === "internal" || r.scope === "keduanya" ? r.scope : "publik") as ChangelogScope,
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    sorotan: Array.isArray(r.sorotan) ? r.sorotan.map(String) : [],
    commit: String(r.komit || ""),
    message: String(r.pesan || ""),
    title: String(r.judul || ""),
    description: String(r.deskripsi || ""),
    filesChanged: Number(r.files) || 0,
    insertions: Number(r.tambah) || 0,
    deletions: Number(r.kurang) || 0,
  }));

  return rows.sort(compareVerDesc);
}

export async function getMaxGlobalVersion(): Promise<string> {
  const { data, error } = await supabase
    .from("changelog")
    .select("versi, tanggal, id")
    .order("tanggal", { ascending: false })
    .limit(25);
  if (error || !Array.isArray(data) || !data.length) return "v14.0.0";
  const mapped = data.map((r) => ({
    id: Number(r.id),
    version: String(r.versi || ""),
    date: String(r.tanggal || ""),
  }));
  mapped.sort(compareVerDesc);
  return mapped[0]?.version || "v14.0.0";
}

export async function buatChangelog(userId: number, f: ChangelogCreatePayload): Promise<number> {
  const { data, error } = await supabase.rpc("buat_changelog_v2", {
    p_user_id: userId,
    p_versi: f.versi,
    p_tipe: f.tipe || "patch",
    p_judul: f.judul,
    p_deskripsi: f.deskripsi || "",
    p_komit: f.komit || "",
    p_pesan: f.pesan || "",
    p_files: f.filesChanged || 0,
    p_tambah: f.insertions || 0,
    p_kurang: f.deletions || 0,
    p_tanggal: f.date || null,
    p_scope: f.scope || "publik",
    p_tags: Array.isArray(f.tags) ? f.tags : [],
    p_sorotan: Array.isArray(f.sorotan) ? f.sorotan : [],
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateChangelog(
  userId: number,
  id: number,
  f: ChangelogUpdatePayload,
): Promise<void> {
  const { data, error } = await supabase.rpc("update_changelog_v2", {
    p_user_id: userId,
    p_id: id,
    p_tipe: f.type ?? null,
    p_judul: f.title ?? null,
    p_deskripsi: f.description ?? null,
    p_tanggal: f.date ?? null,
    p_scope: f.scope ?? null,
    p_tags: Array.isArray(f.tags) ? f.tags : null,
    p_sorotan: Array.isArray(f.sorotan) ? f.sorotan : null,
    p_komit: f.commit ?? null,
    p_pesan: f.message ?? null,
    p_files: typeof f.filesChanged === "number" ? f.filesChanged : null,
    p_tambah: typeof f.insertions === "number" ? f.insertions : null,
    p_kurang: typeof f.deletions === "number" ? f.deletions : null,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusChangelog(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_changelog", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}
