import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export type KasJenis = "masuk" | "keluar";

export const KAT_MASUK = [
  "Sponsorship",
  "Donasi",
  "Dana Sekolah",
  "Penjualan",
  "Lainnya",
] as const;

export const KAT_KELUAR = [
  "Konsumsi",
  "Perlengkapan",
  "Transportasi",
  "Administrasi",
  "Dokumentasi",
  "Acara",
  "Lainnya",
] as const;

export interface KasRow {
  id: number;
  jenis: KasJenis | string;
  tanggal: string;
  keterangan: string;
  kategori: string | null;
  nominal: number;
  divisi: string | null;
  pic: string | null;
  proker_id: number | null;
  agenda_id?: number | null;
  catatan: string | null;
  bukti_path: string | null;
  created_by: number | null;
  pengunggah: string | null;
  created_at: string;
  updated_at: string | null;
  uang_kas_setoran_id?: number | null;
  angkatan_id?: number | null;
}

export interface KasUkGroupItem {
  id: number;
  setoran_id: number;
  nama: string;
  tanggal: string;
  nominal: number;
  catatan: string;
  pengunggah: string;
}

export interface KasUkBulanSplit {
  ym: string;
  nominal: number;
  nSetor: number;
}

export interface KasUkGroupRow {
  id: string;
  _isUkGroup: true;
  uang_kas_setoran_id: -1;
  senin: string;
  rentangLabel: string;
  jenis: "masuk";
  tanggal: string;
  keterangan: string;
  kategori: string;
  nominal: number;
  divisi: "";
  pic: string;
  catatan: "";
  bukti_path: "";
  pengunggah: string;
  created_at: string;
  updated_at: string;
  items: KasUkGroupItem[];
  bulanBreakdown: KasUkBulanSplit[];
  nOrang: number;
  nSetor: number;
}

export type KasDisplayItem = (KasRow & { _isUkGroup?: false }) | KasUkGroupRow;

export interface KasScope {
  tahun?: string;
  jenis?: string;
  kategori?: string;
  divisi?: string;
  q?: string;
  angkatanId?: number | null;
}

export interface KasRingkasBulan {
  ym: string;
  masuk: number;
  keluar: number;
  n: number;
}

export interface KasRingkas {
  masuk: number;
  keluar: number;
  n: number;
  per_bulan: KasRingkasBulan[];
  tahuns: string[];
  kategoris: string[];
}

export interface KasFormPayload {
  jenis: KasJenis;
  tanggal: string;
  keterangan: string;
  kategori: string;
  nominal: number;
  divisi: string;
  pic: string;
  proker_id?: number | null;
  agenda_id?: number | null;
  catatan: string;
}

export interface SaldoAwalRow {
  periode: string;
  nominal: number;
  angkatan_id?: number | null;
}

export function isKasUkGroup(item: KasDisplayItem): item is KasUkGroupRow {
  return Boolean(item._isUkGroup);
}

export function parseRupiahInput(raw: string | number): number {
  const digits = String(raw ?? "").replace(/[^\d]/g, "");
  if (!digits) return 0;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : 0;
}

export function formatRupiahInput(raw: string | number): string {
  const n = parseRupiahInput(raw);
  if (!n) return "";
  return n.toLocaleString("id-ID");
}

export function formatKasError(err: unknown): string {
  const m =
    err instanceof Error ? err.message : String(err || "Terjadi kesalahan.");
  if (m.includes("ERR_DARI_UANG_KAS")) {
    return "Transaksi ini otomatis dari Uang Kas — ubah atau hapus lewat halaman Uang Kas.";
  }
  if (m.includes("ERR_KATEGORI_UANG_KAS") || m.includes("(-4)")) {
    return 'Kategori "Uang Kas" khusus sinkron otomatis dari halaman Uang Kas.';
  }
  if (m.includes("(-2)")) return "Keterangan transaksi wajib diisi.";
  if (m.includes("(-3)") || m.includes("ERR_NOMINAL")) {
    return "Nominal harus lebih dari 0.";
  }
  return m;
}

function parseYmd(s: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function fmtYmd(d: Date): string {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function seninDariKas(ymd: string | null | undefined): string {
  const d = parseYmd(ymd);
  if (!d) return "";
  const mundur = (d.getDay() + 6) % 7;
  return fmtYmd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - mundur));
}

export function fmtRentangMingguKas(seninYmd: string): string {
  const a = parseYmd(seninYmd);
  if (!a) return seninYmd || "-";
  const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
  const p = (x: number) => String(x).padStart(2, "0");
  const blnA = a.toLocaleDateString("id-ID", { month: "short" });
  const blnB = b.toLocaleDateString("id-ID", { month: "short" });
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${p(a.getDate())}–${p(b.getDate())} ${blnB} ${b.getFullYear()}`;
  }
  if (a.getFullYear() === b.getFullYear()) {
    return `${p(a.getDate())} ${blnA}–${p(b.getDate())} ${blnB} ${b.getFullYear()}`;
  }
  return `${p(a.getDate())} ${blnA} ${a.getFullYear()}–${p(b.getDate())} ${blnB} ${b.getFullYear()}`;
}

/**
 * Gabungkan baris setoran Uang Kas (uang_kas_setoran_id != null) menjadi 1 blok
 * mingguan (Senin–Minggu), konsisten dengan RPC osis_kas_ringkas dan keuangan.js.
 */
export function gabungBlokUangKas(rows: KasRow[]): KasDisplayItem[] {
  const hasil: KasDisplayItem[] = [];
  const grupMap = new Map<
    string,
    {
      group: KasUkGroupRow;
      orangSet: Set<string>;
      bulanMap: Map<string, KasUkBulanSplit>;
    }
  >();

  for (const t of rows || []) {
    if (!t) continue;
    if (!t.uang_kas_setoran_id) {
      hasil.push(t);
      continue;
    }

    const senin = seninDariKas(t.tanggal) || String(t.tanggal || "tanpa-tgl");
    let entry = grupMap.get(senin);
    if (!entry) {
      const rentang = fmtRentangMingguKas(senin);
      const group: KasUkGroupRow = {
        id: "uk-week-" + senin,
        _isUkGroup: true,
        uang_kas_setoran_id: -1,
        senin,
        rentangLabel: rentang,
        jenis: "masuk",
        tanggal: String(t.tanggal || senin),
        keterangan: `Uang Kas Mingguan (${rentang})`,
        kategori: t.kategori || "Uang Kas",
        nominal: 0,
        divisi: "",
        pic: "",
        catatan: "",
        bukti_path: "",
        pengunggah: t.pengunggah || "",
        created_at: t.created_at || "",
        updated_at: t.updated_at || "",
        items: [],
        bulanBreakdown: [],
        nOrang: 0,
        nSetor: 0,
      };
      entry = { group, orangSet: new Set<string>(), bulanMap: new Map() };
      grupMap.set(senin, entry);
      hasil.push(group);
    }

    const g = entry.group;
    const nom = Number(t.nominal) || 0;
    g.nominal += nom;
    if (String(t.tanggal || "") > String(g.tanggal || "")) {
      g.tanggal = t.tanggal;
    }
    if (String(t.updated_at || "") > String(g.updated_at || "")) {
      g.updated_at = String(t.updated_at || "");
    }
    const ym = String(t.tanggal || "").slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      const b = entry.bulanMap.get(ym) || { ym, nominal: 0, nSetor: 0 };
      b.nominal += nom;
      b.nSetor += 1;
      entry.bulanMap.set(ym, b);
    }
    const nama =
      String(t.pic || "").trim() ||
      String(t.keterangan || "")
        .replace(/^Uang\s*Kas:\s*/i, "")
        .trim() ||
      "Anggota";
    entry.orangSet.add(nama.toLowerCase());
    g.items.push({
      id: t.id,
      setoran_id: Number(t.uang_kas_setoran_id),
      nama,
      tanggal: t.tanggal,
      nominal: nom,
      catatan: t.catatan || "",
      pengunggah: t.pengunggah || "",
    });
  }

  for (const { group, orangSet, bulanMap } of grupMap.values()) {
    group.nOrang = orangSet.size;
    group.nSetor = group.items.length;
    group.pic = `${group.nOrang} anggota`;
    group.bulanBreakdown = [...bulanMap.values()].sort((a, b) =>
      a.ym.localeCompare(b.ym),
    );
  }

  return hasil;
}

export async function fetchKasPage(params: {
  limit?: number;
  offset?: number;
  scope?: KasScope;
}): Promise<KasRow[]> {
  const s = params.scope || {};
  const angId = s.angkatanId && s.angkatanId > 0 ? s.angkatanId : null;
  const baseCols =
    "id, jenis, tanggal, keterangan, kategori, nominal, divisi, pic, proker_id, catatan, bukti_path, created_by, pengunggah, created_at, updated_at";

  const attempts: Array<{ cols: string; useAng: boolean }> = angId
    ? [
        { cols: `${baseCols}, uang_kas_setoran_id, angkatan_id`, useAng: true },
        { cols: `${baseCols}, angkatan_id`, useAng: true },
        { cols: `${baseCols}, uang_kas_setoran_id`, useAng: false },
        { cols: baseCols, useAng: false },
      ]
    : [
        { cols: `${baseCols}, uang_kas_setoran_id`, useAng: false },
        { cols: baseCols, useAng: false },
      ];

  let lastErr: unknown = null;
  for (const att of attempts) {
    let q = supabase
      .from("osis_kas")
      .select(att.cols)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });

    if (att.useAng && angId) q = q.eq("angkatan_id", angId);
    if (s.tahun) {
      const y = parseInt(s.tahun, 10);
      if (Number.isFinite(y)) {
        q = q.gte("tanggal", `${y}-01-01`).lt("tanggal", `${y + 1}-01-01`);
      }
    }
    if (s.jenis) q = q.eq("jenis", s.jenis);
    if (s.kategori) q = q.eq("kategori", s.kategori);
    if (s.divisi) q = q.eq("divisi", s.divisi);
    if (s.q) {
      const k = String(s.q)
        .replace(/[%_,()"']/g, "")
        .trim()
        .slice(0, 60);
      if (k) {
        q = q.or(`keterangan.ilike.*${k}*,catatan.ilike.*${k}*,pic.ilike.*${k}*`);
      }
    }
    if (params.limit && params.limit > 0) {
      const off = params.offset ?? 0;
      q = q.range(off, off + params.limit - 1);
    }

    const { data, error } = await q;
    if (!error) return (data || []) as unknown as KasRow[];
    lastErr = error;
    if (!/uang_kas_setoran_id|angkatan_id|column/i.test(String(error.message || ""))) {
      break;
    }
  }
  throw lastErr || new Error("Gagal memuat transaksi keuangan.");
}

export async function fetchSemuaKas(scope?: KasScope): Promise<KasRow[]> {
  const semua: KasRow[] = [];
  const seen = new Set<number>();
  const batchSize = 1000;
  let offset = 0;
  for (let guard = 0; guard < 20; guard++) {
    const part = await fetchKasPage({ limit: batchSize, offset, scope });
    if (!part.length) break;
    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      semua.push(r);
    }
    if (part.length < batchSize) break;
    offset += part.length;
  }
  return semua;
}

export async function fetchKasRingkas(params: {
  userId: number;
  scope?: KasScope;
}): Promise<KasRingkas | null> {
  const s = params.scope || {};
  const nul = (v: string | undefined) => {
    const clean = String(v ?? "").trim();
    return clean ? clean : null;
  };

  const { data, error } = await supabase.rpc("osis_kas_ringkas", {
    p_user_id: params.userId,
    p_tahun: nul(s.tahun),
    p_jenis: nul(s.jenis),
    p_kategori: nul(s.kategori),
    p_divisi: nul(s.divisi),
    p_q: nul(s.q),
    p_angkatan_id: s.angkatanId && s.angkatanId > 0 ? s.angkatanId : null,
  });

  if (error || !data) return null;
  const obj = data as Record<string, unknown>;
  if ("error" in obj) return null;

  return {
    masuk: Number(obj.masuk) || 0,
    keluar: Number(obj.keluar) || 0,
    n: Number(obj.n) || 0,
    per_bulan: Array.isArray(obj.per_bulan)
      ? (obj.per_bulan as KasRingkasBulan[])
      : [],
    tahuns: Array.isArray(obj.tahuns) ? obj.tahuns.map(String) : [],
    kategoris: Array.isArray(obj.kategoris) ? obj.kategoris.map(String) : [],
  };
}

export async function fetchSaldoAwal(
  angkatanId?: number | null,
): Promise<SaldoAwalRow[]> {
  const ang = angkatanId && angkatanId > 0 ? angkatanId : null;
  let q = supabase
    .from("osis_saldo_awal")
    .select(ang ? "periode, nominal, angkatan_id" : "periode, nominal");
  if (ang) q = q.eq("angkatan_id", ang);
  const { data, error } = await q;
  if (error) return [];
  return (data || []) as unknown as SaldoAwalRow[];
}

export async function setSaldoAwal(params: {
  userId: number;
  periode: string;
  nominal: number;
  angkatanId: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("set_saldo_awal", {
    p_user_id: params.userId,
    p_periode: params.periode,
    p_nominal: params.nominal,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  cekOk(data);
}

export async function saveKasWithBukti(params: {
  userId: number;
  id?: number | null;
  angkatanId: number | null;
  form: KasFormPayload;
  existingBukti?: string;
  removeBukti?: boolean;
  newFile?: File | null;
  onUploadProgress?: (pct: number) => void;
}): Promise<number> {
  const oldBukti = String(params.existingBukti || "").trim();
  let finalBukti = params.removeBukti ? "" : oldBukti;
  let uploadedNewPath = "";

  if (params.newFile) {
    const ext = (params.newFile.name.split(".").pop() || "jpg").toLowerCase();
    const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : "jpg";
    const path = `kas/kas-${params.userId}-${Date.now()}.${safeExt}`;
    await uploadMediaR2(params.newFile, path, {
      onProgress: params.onUploadProgress,
    });
    uploadedNewPath = path;
    finalBukti = path;
  }

  try {
    if (params.id) {
      const { data, error } = await supabase.rpc("update_kas", {
        p_user_id: params.userId,
        p_id: params.id,
        p_jenis: params.form.jenis,
        p_tanggal: params.form.tanggal,
        p_keterangan: params.form.keterangan.trim(),
        p_kategori: params.form.kategori.trim() || "Lainnya",
        p_nominal: params.form.nominal,
        p_divisi: params.form.divisi.trim(),
        p_pic: params.form.pic.trim(),
        p_proker_id: params.form.proker_id ?? null,
        p_agenda_id: params.form.agenda_id ?? null,
        p_catatan: params.form.catatan.trim(),
        p_bukti_path: finalBukti,
      });
      if (error) throw error;
      cekOk(data);

      // Bersihkan bukti lama dari R2 jika diganti atau dihapus (best-effort)
      if (oldBukti && oldBukti !== finalBukti) {
        await hapusMediaR2(oldBukti).catch(() => {});
      }
      return params.id;
    }

    const { data, error } = await supabase.rpc("buat_kas", {
      p_user_id: params.userId,
      p_jenis: params.form.jenis,
      p_tanggal: params.form.tanggal,
      p_keterangan: params.form.keterangan.trim(),
      p_kategori: params.form.kategori.trim() || "Lainnya",
      p_nominal: params.form.nominal,
      p_divisi: params.form.divisi.trim(),
      p_pic: params.form.pic.trim(),
      p_proker_id: params.form.proker_id ?? null,
      p_agenda_id: params.form.agenda_id ?? null,
      p_catatan: params.form.catatan.trim(),
      p_bukti_path: finalBukti,
      p_angkatan_id: params.angkatanId,
    });
    if (error) throw error;
    return cekId(data);
  } catch (err) {
    // Jika RPC gagal setelah file baru terlanjur terupload, bersihkan file baru (best-effort)
    if (uploadedNewPath) {
      await hapusMediaR2(uploadedNewPath).catch(() => {});
    }
    throw err;
  }
}

export async function deleteKasWithBukti(params: {
  userId: number;
  item: KasRow;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_kas", {
    p_user_id: params.userId,
    p_id: params.item.id,
  });
  if (error) throw error;
  cekOk(data);

  if (params.item.bukti_path) {
    await hapusMediaR2(params.item.bukti_path).catch(() => {});
  }
}
