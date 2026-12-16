import { cekId, cekOk, supabase } from "@/lib/supabase";

export type ChangelogTipe = "major" | "minor" | "patch";
export type ChangelogScope = "internal" | "publik" | "keduanya";
export type ChangelogTab = "internal" | "publik" | "semua";

export interface ChangelogRow {
  id: number;
  versi: string;
  tanggal: string;
  tipe: ChangelogTipe;
  judul: string;
  deskripsi: string;
  komit: string;
  pesan: string;
  files: number;
  tambah: number;
  kurang: number;
  scope: ChangelogScope;
  tags: string[];
  sorotan: string[];
  created_by: number | null;
  created_at: string;
}

export interface ChangelogFormPayload {
  versi: string;
  tipe: ChangelogTipe;
  scope: ChangelogScope;
  judul: string;
  deskripsi: string;
  tanggal: string;
  tags: string[];
  sorotan: string[];
  komit: string;
  pesan: string;
  files: number;
  tambah: number;
  kurang: number;
}

const CHANGELOG_SELECT =
  "id, versi, tanggal, tipe, judul, deskripsi, komit, pesan, files, tambah, kurang, scope, tags, sorotan, created_by, created_at";

export function parseSemver(ver: string | null | undefined): [number, number, number] {
  const m = String(ver || "")
    .trim()
    .match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareChangelogDesc(a: ChangelogRow, b: ChangelogRow): number {
  const pa = parseSemver(a.versi);
  const pb = parseSemver(b.versi);
  if (pb[0] !== pa[0]) return pb[0] - pa[0];
  if (pb[1] !== pa[1]) return pb[1] - pa[1];
  if (pb[2] !== pa[2]) return pb[2] - pa[2];
  if (b.tanggal !== a.tanggal) {
    return String(b.tanggal || "").localeCompare(String(a.tanggal || ""));
  }
  return b.id - a.id;
}

export function bumpSemver(
  latestVersi: string | null | undefined,
  tipe: ChangelogTipe,
): string {
  const [x, y, z] = parseSemver(latestVersi || "v1.0.0");
  if (x === 0 && y === 0 && z === 0) {
    return tipe === "major" ? "v1.0.0" : tipe === "minor" ? "v1.1.0" : "v1.0.1";
  }
  if (tipe === "major") return `v${x + 1}.0.0`;
  if (tipe === "minor") return `v${x}.${y + 1}.0`;
  return `v${x}.${y}.${z + 1}`;
}

export function filterByTab(
  rows: ChangelogRow[],
  tab: ChangelogTab,
): ChangelogRow[] {
  if (tab === "semua") return rows;
  if (tab === "publik") {
    return rows.filter((r) => r.scope === "publik" || r.scope === "keduanya");
  }
  return rows.filter((r) => r.scope === "internal" || r.scope === "keduanya");
}

function normalizeRow(raw: Record<string, unknown>): ChangelogRow {
  const tipeRaw = String(raw.tipe || "patch").toLowerCase();
  const tipe: ChangelogTipe =
    tipeRaw === "major" || tipeRaw === "minor" || tipeRaw === "patch"
      ? tipeRaw
      : "patch";

  const scopeRaw = String(raw.scope || "internal").toLowerCase();
  const scope: ChangelogScope =
    scopeRaw === "publik" || scopeRaw === "internal" || scopeRaw === "keduanya"
      ? scopeRaw
      : "internal";

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t || "").trim()).filter(Boolean)
    : [];

  const sorotan = Array.isArray(raw.sorotan)
    ? raw.sorotan.map((s) => String(s || "").trim()).filter(Boolean)
    : [];

  return {
    id: Number(raw.id) || 0,
    versi: String(raw.versi || ""),
    tanggal: String(raw.tanggal || ""),
    tipe,
    judul: String(raw.judul || ""),
    deskripsi: String(raw.deskripsi || ""),
    komit: String(raw.komit || ""),
    pesan: String(raw.pesan || ""),
    files: Number(raw.files) || 0,
    tambah: Number(raw.tambah) || 0,
    kurang: Number(raw.kurang) || 0,
    scope,
    tags,
    sorotan,
    created_by: raw.created_by != null ? Number(raw.created_by) : null,
    created_at: String(raw.created_at || ""),
  };
}

export async function fetchChangelogList(limit = 500): Promise<ChangelogRow[]> {
  const { data, error } = await supabase
    .from("changelog")
    .select(CHANGELOG_SELECT)
    .order("tanggal", { ascending: false })
    .order("id", { ascending: false })
    .range(0, limit - 1);

  if (error) throw error;
  const rows = ((data || []) as Record<string, unknown>[]).map(normalizeRow);
  return rows.sort(compareChangelogDesc);
}

export async function createChangelog(params: {
  userId: number;
  form: ChangelogFormPayload;
}): Promise<number> {
  const { form } = params;
  const { data, error } = await supabase.rpc("buat_changelog_v2", {
    p_user_id: params.userId,
    p_versi: form.versi.trim(),
    p_tipe: form.tipe,
    p_judul: form.judul.trim(),
    p_deskripsi: form.deskripsi.trim(),
    p_komit: form.komit.trim(),
    p_pesan: form.pesan.trim(),
    p_files: Math.max(0, Math.round(form.files || 0)),
    p_tambah: Math.max(0, Math.round(form.tambah || 0)),
    p_kurang: Math.max(0, Math.round(form.kurang || 0)),
    p_tanggal: form.tanggal.trim() || null,
    p_scope: form.scope,
    p_tags: form.tags,
    p_sorotan: form.sorotan,
  });

  if (error) throw error;
  if (data === -3) {
    throw new Error(`Versi ${form.versi.trim()} sudah dipakai — segarkan dulu.`);
  }
  return cekId(data);
}

export async function updateChangelog(params: {
  userId: number;
  id: number;
  form: Omit<ChangelogFormPayload, "versi">;
}): Promise<void> {
  const { form } = params;
  const { data, error } = await supabase.rpc("update_changelog_v2", {
    p_user_id: params.userId,
    p_id: params.id,
    p_tipe: form.tipe,
    p_judul: form.judul.trim(),
    p_deskripsi: form.deskripsi.trim(),
    p_tanggal: form.tanggal.trim() || null,
    p_scope: form.scope,
    p_tags: form.tags,
    p_sorotan: form.sorotan,
    p_komit: form.komit.trim(),
    p_pesan: form.pesan.trim(),
    p_files: Math.max(0, Math.round(form.files || 0)),
    p_tambah: Math.max(0, Math.round(form.tambah || 0)),
    p_kurang: Math.max(0, Math.round(form.kurang || 0)),
  });

  if (error) throw error;
  cekOk(data);
}

export async function deleteChangelog(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_changelog", {
    p_user_id: params.userId,
    p_id: params.id,
  });

  if (error) throw error;
  cekOk(data);
}
