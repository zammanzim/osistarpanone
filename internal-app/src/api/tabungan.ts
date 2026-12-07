import { cekId, cekOk, supabase } from "@/lib/supabase";

export type TabunganJenis = "masuk" | "keluar";

export interface TabunganRow {
  id: number;
  nama: string;
  tanggal: string;
  nominal: number;
  jenis: TabunganJenis;
  cek: boolean;
  created_by: number | null;
  pengunggah: string | null;
  created_at: string;
  updated_at: string | null;
  angkatan_id?: number | null;
}

export interface TabunganRowWithTotal extends TabunganRow {
  _total: number;
}

export interface TabunganHariGroup {
  tanggal: string;
  items: TabunganRowWithTotal[];
  net: number;
  belum: number;
}

export interface TabunganPersonGroup {
  kunci: string;
  nama: string;
  rows: TabunganRowWithTotal[];
  total: number;
  sudah: number;
  belum: number;
  hariGroups: TabunganHariGroup[];
}

export interface PeriodeOption {
  tahun: number;
  aktif: boolean;
}

export function isTabunganKeluar(r: Pick<TabunganRow, "jenis">): boolean {
  return r.jenis === "keluar";
}

export function nilaiTabungan(
  r: Pick<TabunganRow, "nominal" | "jenis">,
): number {
  const n = parseInt(String(r.nominal), 10) || 0;
  return isTabunganKeluar(r) ? -n : n;
}

export function formatTabunganError(err: unknown): string {
  const raw =
    err instanceof Error ? err.message : String(err || "Terjadi kesalahan.");
  const m = raw.match(/\((-\d+)\)/);
  const code = m ? m[1] : raw.trim();
  const map: Record<string, string> = {
    "-1": "Kamu tidak punya kendali atas halaman ini.",
    "-2": "Tanggal wajib diisi.",
    "-3": "Nama penabung wajib diisi.",
    "-4": "Nominal harus lebih dari 0.",
    "-5": "Saldo tabungan tidak mencukupi (saldo tidak boleh minus).",
    ERR_DUPLIKAT: "Data duplikat.",
    ERR_NO_AUTH: "Kamu tidak punya kendali atas halaman ini.",
    ERR_NO_TANGGAL: "Tanggal wajib diisi.",
    ERR_NO_NAMA: "Nama penabung wajib diisi.",
    ERR_NOMINAL: "Nominal harus lebih dari 0.",
    ERR_SALDO_KURANG:
      "Saldo tabungan tidak mencukupi (saldo tidak boleh minus).",
    ERR_NOT_FOUND: "Data tidak ditemukan.",
  };
  return map[code] || raw;
}

/**
 * Kelompokkan transaksi per orang (key = lower(nama)), hitung running total
 * kronologis (tanggal naik, id naik), lalu kelompokkan tampilan per hari
 * (hari terbaru di atas, transaksi terbaru dalam hari di atas).
 */
export function groupTabunganByPerson(
  rows: TabunganRow[],
): TabunganPersonGroup[] {
  const grup = new Map<string, { kunci: string; nama: string; rows: TabunganRow[] }>();

  for (const r of rows || []) {
    const nama = String(r.nama || "").trim();
    const kunci = nama.toLowerCase();
    if (!kunci) continue;
    let entry = grup.get(kunci);
    if (!entry) {
      entry = { kunci, nama, rows: [] };
      grup.set(kunci, entry);
    }
    entry.rows.push(r);
  }

  return [...grup.values()]
    .map((g) => {
      const sorted = [...g.rows].sort(
        (a, b) =>
          String(a.tanggal || "").localeCompare(String(b.tanggal || "")) ||
          (Number(a.id) || 0) - (Number(b.id) || 0),
      );
      let jalan = 0;
      const withTotal: TabunganRowWithTotal[] = sorted.map((r) => {
        jalan += nilaiTabungan(r);
        return { ...r, _total: jalan };
      });

      const hariMap = new Map<string, TabunganHariGroup>();
      for (const r of withTotal) {
        const tgl = String(r.tanggal || "").slice(0, 10) || "tanpa-tanggal";
        let h = hariMap.get(tgl);
        if (!h) {
          h = { tanggal: tgl, items: [], net: 0, belum: 0 };
          hariMap.set(tgl, h);
        }
        h.items.push(r);
        h.net += nilaiTabungan(r);
        if (!r.cek) h.belum++;
      }

      const hariGroups = [...hariMap.values()].sort((a, b) =>
        b.tanggal.localeCompare(a.tanggal),
      );
      for (const h of hariGroups) {
        h.items.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
      }

      const sudah = withTotal.filter((r) => Boolean(r.cek)).length;
      return {
        kunci: g.kunci,
        nama: g.nama,
        rows: withTotal,
        total: jalan,
        sudah,
        belum: withTotal.length - sudah,
        hariGroups,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

export async function fetchTabunganList(
  angkatanId?: number | null,
): Promise<TabunganRow[]> {
  const ang = angkatanId && angkatanId > 0 ? angkatanId : null;
  const colsFull =
    "id, nama, tanggal, nominal, jenis, cek, created_by, pengunggah, created_at, updated_at";
  const colsLegacy =
    "id, nama, tanggal, nominal, cek, created_by, pengunggah, created_at, updated_at";

  type TabunganAttempt = { cols: string; useAng: boolean; legacy: boolean };

  const attempts: TabunganAttempt[] =
    ang
      ? [
          { cols: `${colsFull}, angkatan_id`, useAng: true, legacy: false },
          { cols: `${colsLegacy}, angkatan_id`, useAng: true, legacy: true },
          { cols: colsFull, useAng: false, legacy: false },
          { cols: colsLegacy, useAng: false, legacy: true },
        ]
      : [
          { cols: colsFull, useAng: false, legacy: false },
          { cols: colsLegacy, useAng: false, legacy: true },
        ];

  const batchSize = 1000;
  let chosen: TabunganAttempt | null = null;
  const semua: TabunganRow[] = [];
  const seen = new Set<number>();

  const mapRows = (
    raw: unknown,
    legacy: boolean,
  ): TabunganRow[] => {
    const list = (raw || []) as Array<Partial<TabunganRow> & { id: number }>;
    return list.map((r) => ({
      id: Number(r.id),
      nama: String(r.nama || ""),
      tanggal: String(r.tanggal || ""),
      nominal: Number(r.nominal) || 0,
      jenis: legacy
        ? "masuk"
        : r.jenis === "keluar"
          ? "keluar"
          : "masuk",
      cek: Boolean(r.cek),
      created_by: r.created_by ?? null,
      pengunggah: r.pengunggah ?? null,
      created_at: String(r.created_at || ""),
      updated_at: r.updated_at ?? null,
      angkatan_id: r.angkatan_id ?? null,
    }));
  };

  for (let guard = 0; guard < 20; guard++) {
    const offset = guard * batchSize;
    const candidates: TabunganAttempt[] = chosen ? [chosen] : attempts;
    let lastErr: unknown = null;
    let part: TabunganRow[] | null = null;

    for (const att of candidates) {
      let q = supabase
        .from("osis_tabungan")
        .select(att.cols)
        .order("tanggal", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + batchSize - 1);
      if (att.useAng && ang) q = q.eq("angkatan_id", ang);
      const { data, error } = await q;
      if (!error) {
        chosen = att;
        part = mapRows(data, att.legacy);
        break;
      }
      lastErr = error;
      if (!/jenis|angkatan_id|column/i.test(String(error.message || ""))) break;
    }

    if (part === null) {
      throw lastErr || new Error("Gagal memuat data tabungan.");
    }

    for (const row of part) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      semua.push(row);
    }

    if (part.length < batchSize) break;
  }

  return semua;
}

export async function fetchPeriodeList(): Promise<PeriodeOption[]> {
  const { data, error } = await supabase
    .from("periode")
    .select("tahun, aktif")
    .order("tahun", { ascending: true });
  if (error) return [];
  return (data || []) as PeriodeOption[];
}

export async function createTabungan(params: {
  userId: number;
  nama: string;
  tanggal: string;
  nominal: number;
  jenis: TabunganJenis;
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_tabungan", {
    p_user_id: params.userId,
    p_nama: params.nama.trim(),
    p_tanggal: params.tanggal,
    p_nominal: params.nominal,
    p_jenis: params.jenis === "keluar" ? "keluar" : "masuk",
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateTabungan(params: {
  userId: number;
  id: number;
  nama: string;
  tanggal: string;
  nominal: number;
  jenis: TabunganJenis;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_tabungan", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama: params.nama.trim(),
    p_tanggal: params.tanggal,
    p_nominal: params.nominal,
    p_jenis: params.jenis === "keluar" ? "keluar" : "masuk",
  });
  if (error) throw error;
  cekOk(data);
}

export async function toggleTabunganCek(params: {
  userId: number;
  id: number;
  cek: boolean;
}): Promise<void> {
  const { data, error } = await supabase.rpc("toggle_tabungan_cek", {
    p_user_id: params.userId,
    p_id: params.id,
    p_cek: Boolean(params.cek),
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteTabungan(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_tabungan", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}
