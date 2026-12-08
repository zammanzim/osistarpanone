import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface TarifRiwayatItem {
  mulai: string;
  nominal: number;
}

export interface SkipAnggotaEntry {
  mulai: string;
  minggu: string[];
}

export interface UangKasConfig {
  nominal_mingguan: number;
  tanggal_mulai: string;
  minggu_libur: string[];
  tarif_riwayat: TarifRiwayatItem[];
  skip_anggota: Record<string, SkipAnggotaEntry>;
  catatan: string;
}

export interface UangKasSetoranRow {
  id: number;
  nama: string;
  tanggal: string;
  nominal: number;
  catatan: string | null;
  created_by: number | null;
  pengunggah: string | null;
  created_at: string;
  updated_at: string | null;
  angkatan_id?: number | null;
}

export type WeekStatus =
  | "lunas"
  | "cicil"
  | "belum"
  | "dimuka"
  | "libur"
  | "skip";

export interface UangKasWeekItem {
  senin: string;
  nomor: number | null;
  status: WeekStatus;
  alasanSkip?: "sebelum_mulai" | "manual";
  tarif: number;
  terbayar: number;
  kurang: number;
  masaDepan: boolean;
}

export type StatusRingkas = "lunas" | "cicil" | "nunggak" | "dimuka";

export interface UangKasProgres {
  nama: string;
  setoran: UangKasSetoranRow[];
  totalSetor: number;
  weeks: UangKasWeekItem[];
  aktifKini: number;
  skipKini: number;
  mulaiOrang: string;
  adaSkip: boolean;
  lunasKini: number;
  dimukaCount: number;
  tunggakanMinggu: number;
  tunggakanRp: number;
  saldoLebih: number;
  persen: number;
  statusRingkas: StatusRingkas;
}

export interface UangKasMemberSummary {
  nama: string;
  jabatan: string;
  kelas: string;
  prog: UangKasProgres;
  saya: boolean;
}

// ============ TANGGAL & FORMAT (WIB-safe) ============

export function normNama(s: string | null | undefined): string {
  return String(s || "")
    .trim()
    .toLowerCase();
}

export function hariIniYmd(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseYmd(s: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtYmd(d: Date): string {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function tambahHari(ymd: string, n: number): string {
  const d = parseYmd(ymd);
  if (!d) return ymd;
  return fmtYmd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

export function seninDari(ymd: string | null | undefined): string {
  const d = parseYmd(ymd);
  if (!d) return "";
  const mundur = (d.getDay() + 6) % 7;
  return fmtYmd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - mundur));
}

export function fmtPendek(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return ymd || "-";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

export function fmtRentang(seninYmd: string): string {
  const mingguYmd = tambahHari(seninYmd, 6);
  const a = parseYmd(seninYmd);
  const b = parseYmd(mingguYmd);
  if (!a || !b) return seninYmd;
  const p = (x: number) => String(x).padStart(2, "0");
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${p(a.getDate())}–${p(b.getDate())} ${b.toLocaleDateString("id-ID", { month: "short" })}`;
  }
  return `${fmtPendek(seninYmd)}–${fmtPendek(mingguYmd)}`;
}

export function fmtSlash(ymd: string | null | undefined): string {
  const d = parseYmd(ymd);
  if (!d) return String(ymd || "-");
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function fmtBulanTahun(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return "Lainnya";
  return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

// ============ CONFIG & FIFO ENGINE (PARITAS uang-kas.js) ============

export function defaultUangKasConfig(): UangKasConfig {
  return {
    nominal_mingguan: 2000,
    tanggal_mulai: seninDari(tambahHari(hariIniYmd(), -21)),
    minggu_libur: [],
    tarif_riwayat: [],
    skip_anggota: {},
    catatan: "",
  };
}

export function normalConfig(raw: unknown): UangKasConfig {
  const def = defaultUangKasConfig();
  const r =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const nom = parseInt(String(r.nominal_mingguan ?? ""), 10);
  const mulai = seninDari(String(r.tanggal_mulai ?? "")) || def.tanggal_mulai;

  const liburArr = Array.isArray(r.minggu_libur) ? r.minggu_libur : [];
  const libur = [
    ...new Set(
      liburArr.map((x) => seninDari(String(x ?? ""))).filter(Boolean),
    ),
  ].sort();

  const riwRaw = Array.isArray(r.tarif_riwayat) ? r.tarif_riwayat : [];
  const riwMap = new Map<string, number>();
  for (const it of riwRaw) {
    if (!it || typeof it !== "object") continue;
    const obj = it as Record<string, unknown>;
    const m = seninDari(String(obj.mulai ?? ""));
    const n = parseInt(String(obj.nominal ?? ""), 10);
    if (m && n > 0) riwMap.set(m, n);
  }
  const riw: TarifRiwayatItem[] = [...riwMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([mulaiKey, nominalVal]) => ({ mulai: mulaiKey, nominal: nominalVal }));

  const skipRaw =
    r.skip_anggota &&
    typeof r.skip_anggota === "object" &&
    !Array.isArray(r.skip_anggota)
      ? (r.skip_anggota as Record<string, unknown>)
      : {};
  const skipMap: Record<string, SkipAnggotaEntry> = {};
  for (const k of Object.keys(skipRaw)) {
    const nk = normNama(k);
    const v = skipRaw[k];
    if (!nk || !v || typeof v !== "object") continue;
    const obj = v as Record<string, unknown>;
    const sm = obj.mulai ? seninDari(String(obj.mulai)) : "";
    const sArr = Array.isArray(obj.minggu)
      ? [
          ...new Set(
            obj.minggu
              .map((x) => seninDari(String(x ?? "")))
              .filter(Boolean),
          ),
        ].sort()
      : [];
    if (sm || sArr.length) skipMap[nk] = { mulai: sm || "", minggu: sArr };
  }

  return {
    nominal_mingguan: nom > 0 ? nom : def.nominal_mingguan,
    tanggal_mulai: mulai,
    minggu_libur: libur,
    tarif_riwayat: riw,
    skip_anggota: skipMap,
    catatan: String(r.catatan ?? "").trim(),
  };
}

export function skipInfoDari(
  nama: string,
  cfg: UangKasConfig,
): SkipAnggotaEntry {
  const map = cfg.skip_anggota || {};
  const hit = map[normNama(nama)];
  return hit
    ? {
        mulai: hit.mulai || "",
        minggu: Array.isArray(hit.minggu) ? hit.minggu : [],
      }
    : { mulai: "", minggu: [] };
}

export function tarifPada(seninYmd: string, cfg: UangKasConfig): number {
  const riw = Array.isArray(cfg.tarif_riwayat) ? cfg.tarif_riwayat : [];
  if (!riw.length) return cfg.nominal_mingguan || 2000;
  let pilih = riw[0].nominal;
  for (let i = 0; i < riw.length; i++) {
    if (riw[i].mulai <= seninYmd) pilih = riw[i].nominal;
    else break;
  }
  return pilih > 0 ? pilih : cfg.nominal_mingguan || 2000;
}

/**
 * Hitung daftar minggu & status per minggu untuk 1 orang berdasarkan total
 * nominal setoran secara FIFO (minggu aktif terlama lebih dulu).
 */
export function hitungProgres(
  nama: string,
  cfg: UangKasConfig,
  setoranAll: UangKasSetoranRow[],
): UangKasProgres {
  const k = normNama(nama);
  const milik = (setoranAll || [])
    .filter((r) => normNama(r.nama) === k)
    .sort(
      (a, b) =>
        String(b.tanggal || "").localeCompare(String(a.tanggal || "")) ||
        (Number(b.id) || 0) - (Number(a.id) || 0),
    );
  const totalSetor = milik.reduce(
    (s, r) => s + (parseInt(String(r.nominal), 10) || 0),
    0,
  );

  const todayYmd = hariIniYmd();
  const mulai = seninDari(cfg.tanggal_mulai) || seninDari(todayYmd);
  const mingguIni = seninDari(todayYmd);
  const liburSet = new Set(
    (cfg.minggu_libur || []).map((x) => seninDari(x)).filter(Boolean),
  );
  const skipInfo = skipInfoDari(nama, cfg);
  const mulaiOrang = skipInfo.mulai || "";
  const skipSet = new Set(skipInfo.minggu || []);
  const batasLoop =
    mulaiOrang && mulaiOrang > mingguIni ? mulaiOrang : mingguIni;

  const weeks: UangKasWeekItem[] = [];
  let sisa = totalSetor;
  let cur = mulai;
  let nomorAktif = 0;
  let guard = 0;

  while (guard < 208 && (cur <= batasLoop || sisa > 0)) {
    guard++;
    const isLibur = liburSet.has(cur);
    const isMasaDepan = cur > mingguIni;
    const isSkip =
      !isLibur && ((Boolean(mulaiOrang) && cur < mulaiOrang) || skipSet.has(cur));

    if (isLibur) {
      weeks.push({
        senin: cur,
        nomor: null,
        status: "libur",
        tarif: 0,
        terbayar: 0,
        kurang: 0,
        masaDepan: isMasaDepan,
      });
    } else if (isSkip) {
      nomorAktif++;
      weeks.push({
        senin: cur,
        nomor: nomorAktif,
        status: "skip",
        alasanSkip: mulaiOrang && cur < mulaiOrang ? "sebelum_mulai" : "manual",
        tarif: 0,
        terbayar: 0,
        kurang: 0,
        masaDepan: isMasaDepan,
      });
    } else {
      nomorAktif++;
      const tarif = tarifPada(cur, cfg);
      const terbayar = Math.min(sisa, tarif);
      sisa -= terbayar;
      const kurang = Math.max(0, tarif - terbayar);
      let status: WeekStatus = "belum";
      if (kurang === 0) status = isMasaDepan ? "dimuka" : "lunas";
      else if (terbayar > 0) status = "cicil";

      weeks.push({
        senin: cur,
        nomor: nomorAktif,
        status,
        tarif,
        terbayar,
        kurang,
        masaDepan: isMasaDepan,
      });
    }
    cur = tambahHari(cur, 7);
  }

  const wajibKini = weeks.filter(
    (w) => w.status !== "libur" && w.status !== "skip" && !w.masaDepan,
  );
  const skipKini = weeks.filter(
    (w) => w.status === "skip" && !w.masaDepan,
  ).length;
  const lunasKini = wajibKini.filter((w) => w.status === "lunas").length;
  const dimukaCount = weeks.filter(
    (w) => w.masaDepan && w.status === "dimuka",
  ).length;
  const tunggakanMinggu = wajibKini.filter((w) => w.status !== "lunas").length;
  const tunggakanRp = wajibKini.reduce((s, w) => s + w.kurang, 0);
  const adaCicil = wajibKini.some((w) => w.status === "cicil");
  const persen = wajibKini.length
    ? Math.round((lunasKini / wajibKini.length) * 100)
    : 100;

  let statusRingkas: StatusRingkas = "lunas";
  if (tunggakanRp > 0) statusRingkas = adaCicil ? "cicil" : "nunggak";
  else if (dimukaCount > 0) statusRingkas = "dimuka";

  const saldoLebih =
    weeks
      .filter((w) => w.masaDepan)
      .reduce((s, w) => s + w.terbayar, 0) + sisa;

  return {
    nama,
    setoran: milik,
    totalSetor,
    weeks,
    aktifKini: wajibKini.length,
    skipKini,
    mulaiOrang,
    adaSkip: Boolean(mulaiOrang || skipSet.size),
    lunasKini,
    dimukaCount,
    tunggakanMinggu,
    tunggakanRp,
    saldoLebih,
    persen,
    statusRingkas,
  };
}

export function isTabelUangKasBelumAda(err: unknown): boolean {
  const e = err as { message?: string; code?: string } | null;
  const msg = String(e?.message || err || "");
  const code = String(e?.code || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    /osis_uang_kas|schema cache|relation .* does not exist|could not find the table|function .* does not exist|PGRST202|42883/i.test(
      msg,
    )
  );
}

// ============ SUPABASE QUERIES & RPCS ============

export async function fetchUangKasConfig(
  angkatanId?: number | null,
): Promise<UangKasConfig> {
  const ang = angkatanId && angkatanId > 0 ? angkatanId : null;
  const attempts: Array<{ cols: string; useAng: boolean }> = ang
    ? [
        {
          cols: "angkatan_id, nominal_mingguan, tanggal_mulai, minggu_libur, tarif_riwayat, skip_anggota, catatan, updated_at",
          useAng: true,
        },
        {
          cols: "angkatan_id, nominal_mingguan, tanggal_mulai, minggu_libur, tarif_riwayat, catatan, updated_at",
          useAng: true,
        },
        {
          cols: "nominal_mingguan, tanggal_mulai, minggu_libur, tarif_riwayat, catatan, updated_at",
          useAng: false,
        },
      ]
    : [
        {
          cols: "angkatan_id, nominal_mingguan, tanggal_mulai, minggu_libur, tarif_riwayat, skip_anggota, catatan, updated_at",
          useAng: false,
        },
        {
          cols: "angkatan_id, nominal_mingguan, tanggal_mulai, minggu_libur, tarif_riwayat, catatan, updated_at",
          useAng: false,
        },
      ];

  let lastErr: unknown = null;
  for (const att of attempts) {
    let q = supabase.from("osis_uang_kas_config").select(att.cols).limit(1);
    if (att.useAng && ang) q = q.eq("angkatan_id", ang);
    const { data, error } = await q;
    if (!error) {
      const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
      return row ? normalConfig(row) : defaultUangKasConfig();
    }
    lastErr = error;
    if (!/skip_anggota|angkatan_id|column/i.test(String(error.message || ""))) {
      break;
    }
  }
  throw lastErr || new Error("Gagal memuat pengaturan uang kas.");
}

export async function fetchUangKasSetoran(
  angkatanId?: number | null,
): Promise<UangKasSetoranRow[]> {
  const ang = angkatanId && angkatanId > 0 ? angkatanId : null;
  const baseCols =
    "id, nama, tanggal, nominal, catatan, created_by, pengunggah, created_at, updated_at";
  const batchSize = 1000;
  let useAng = Boolean(ang);
  const semua: UangKasSetoranRow[] = [];
  const seen = new Set<number>();

  for (let guard = 0; guard < 20; guard++) {
    const offset = guard * batchSize;
    let q = supabase
      .from("osis_uang_kas_setoran")
      .select(useAng ? `${baseCols}, angkatan_id` : baseCols)
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + batchSize - 1);

    if (useAng && ang) q = q.eq("angkatan_id", ang);

    const res = await q;
    let part: UangKasSetoranRow[] = [];
    let err = res.error;
    if (
      err &&
      useAng &&
      offset === 0 &&
      /angkatan_id|column/i.test(String(err.message || ""))
    ) {
      useAng = false;
      const fb = await supabase
        .from("osis_uang_kas_setoran")
        .select(baseCols)
        .order("tanggal", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + batchSize - 1);
      err = fb.error;
      part = (fb.data || []) as unknown as UangKasSetoranRow[];
    } else {
      part = (res.data || []) as unknown as UangKasSetoranRow[];
    }

    if (err) throw err;
    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      semua.push(r);
    }
    if (part.length < batchSize) break;
  }

  return semua;
}

function escapeIlikeExact(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export async function fetchAnggotaNamaUntukUser(params: {
  userId: number;
  userUsername?: string | null;
  angkatanId?: number | null;
  isSimulasi?: boolean;
}): Promise<string | null> {
  const ang =
    params.angkatanId && params.angkatanId > 0 ? params.angkatanId : null;

  // Saat Mode Uji sebagai user lain, RPC anggota_saya selalu mengembalikan akun JWT asli (Super Admin),
  // sehingga kita lookup langsung ke tabel anggota berdasarkan username target (logika 1:1 SQL).
  if (params.isSimulasi) {
    const cleanUser = String(params.userUsername || "").trim().toLowerCase();
    if (!cleanUser) return null;
    let q = supabase
      .from("anggota")
      .select("nama, username, tahun, id, angkatan_id")
      .ilike("username", escapeIlikeExact(cleanUser))
      .order("tahun", { ascending: false })
      .order("id", { ascending: false })
      .limit(10);
    if (ang) q = q.eq("angkatan_id", ang);
    const { data, error } = await q;
    if (error || !Array.isArray(data)) return null;
    const hit = (data as Array<{ nama?: string; username?: string }>).find(
      (r) => String(r.username || "").trim().toLowerCase() === cleanUser,
    );
    return hit?.nama ? String(hit.nama).trim() : null;
  }

  const { data, error } = await supabase.rpc("anggota_saya", {
    p_user_id: params.userId,
    p_angkatan_id: ang,
  });
  if (error) return null;
  const row = data as { nama?: string } | null;
  return row?.nama ? String(row.nama).trim() : null;
}

export async function fetchPengurusNamaUntukUser(params: {
  userId: number;
  userUsername?: string | null;
  isSimulasi?: boolean;
}): Promise<string | null> {
  if (params.isSimulasi) {
    const cleanUser = String(params.userUsername || "").trim().toLowerCase();
    if (!cleanUser) return null;
    const { data, error } = await supabase
      .from("pengurus")
      .select("nama, username, tahun, id")
      .ilike("username", escapeIlikeExact(cleanUser))
      .order("tahun", { ascending: false })
      .order("id", { ascending: false })
      .limit(10);
    if (error || !Array.isArray(data)) return null;
    const hit = (data as Array<{ nama?: string; username?: string }>).find(
      (r) => String(r.username || "").trim().toLowerCase() === cleanUser,
    );
    return hit?.nama ? String(hit.nama).trim() : null;
  }

  const { data, error } = await supabase.rpc("pengurus_saya", {
    p_user_id: params.userId,
  });
  if (error) return null;
  const row = data as { nama?: string } | null;
  return row?.nama ? String(row.nama).trim() : null;
}

export async function fetchNamaSayaIdentities(params: {
  userId: number;
  userNama?: string | null;
  userUsername?: string | null;
  angkatanId?: number | null;
  isSimulasi?: boolean;
}): Promise<string[]> {
  const set = new Set<string>();
  const tambah = (n: unknown) => {
    const k = normNama(typeof n === "string" ? n : "");
    if (k) set.add(k);
  };
  tambah(params.userNama);

  const [angNama, pengNama] = await Promise.all([
    fetchAnggotaNamaUntukUser({
      userId: params.userId,
      userUsername: params.userUsername,
      angkatanId: params.angkatanId,
      isSimulasi: params.isSimulasi,
    }).catch(() => null),
    fetchPengurusNamaUntukUser({
      userId: params.userId,
      userUsername: params.userUsername,
      isSimulasi: params.isSimulasi,
    }).catch(() => null),
  ]);

  if (angNama) tambah(angNama);
  if (pengNama) tambah(pengNama);

  return [...set];
}

export async function createUangKasSetoran(params: {
  userId: number;
  nama: string;
  tanggal: string;
  nominal: number;
  catatan: string;
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("buat_uang_kas_setoran", {
    p_user_id: params.userId,
    p_nama: params.nama.trim(),
    p_tanggal: params.tanggal,
    p_nominal: params.nominal,
    p_catatan: params.catatan.trim(),
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function updateUangKasSetoran(params: {
  userId: number;
  id: number;
  nama: string;
  tanggal: string;
  nominal: number;
  catatan: string;
}): Promise<void> {
  const { data, error } = await supabase.rpc("update_uang_kas_setoran", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama: params.nama.trim(),
    p_tanggal: params.tanggal,
    p_nominal: params.nominal,
    p_catatan: params.catatan.trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteUangKasSetoran(params: {
  userId: number;
  id: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_uang_kas_setoran", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function saveUangKasConfig(params: {
  userId: number;
  config: UangKasConfig;
  angkatanId: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("simpan_uang_kas_config", {
    p_user_id: params.userId,
    p_nominal_mingguan: params.config.nominal_mingguan,
    p_tanggal_mulai: params.config.tanggal_mulai,
    p_minggu_libur: params.config.minggu_libur,
    p_tarif_riwayat: params.config.tarif_riwayat,
    p_catatan: params.config.catatan,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  cekOk(data);
}

export async function saveUangKasSkipAnggota(params: {
  userId: number;
  nama: string;
  mulai: string | null;
  minggu: string[];
  angkatanId: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("atur_uang_kas_skip_anggota", {
    p_user_id: params.userId,
    p_nama: params.nama.trim(),
    p_mulai: params.mulai,
    p_minggu: params.minggu,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  cekOk(data);
}
