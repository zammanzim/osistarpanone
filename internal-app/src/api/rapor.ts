import { fetchAnggotaList, type AnggotaRow } from "@/api/anggota";
import {
  fetchAbsensiAcara,
  fetchAbsensiList,
  fetchAbsensiPanitia,
  type AbsensiAcaraRow,
  type AbsensiPanitiaRow,
  type AbsensiRow,
} from "@/api/absensi";
import {
  fetchNamaSayaIdentities,
  fetchUangKasConfig,
  fetchUangKasSetoran,
  isTabelUangKasBelumAda,
  type UangKasConfig,
  type UangKasSetoranRow,
} from "@/api/uang-kas";
import { cekOk, supabase } from "@/lib/supabase";

export interface RaporThresholds {
  minAktif: number;
  minCukup: number;
}

export const DEFAULT_RAPOR_THRESHOLDS: RaporThresholds = {
  minAktif: 70,
  minCukup: 50,
};

function sanitizeThresholds(
  rawAktif: unknown,
  rawCukup: unknown,
): RaporThresholds {
  const minAktif = Number(rawAktif);
  const minCukup = Number(rawCukup);
  if (
    Number.isInteger(minAktif) &&
    Number.isInteger(minCukup) &&
    minAktif >= 1 &&
    minAktif <= 100 &&
    minCukup >= 0 &&
    minCukup <= 99 &&
    minAktif > minCukup
  ) {
    return { minAktif, minCukup };
  }
  return { ...DEFAULT_RAPOR_THRESHOLDS };
}

function isMissingRaporConfigError(err: unknown): boolean {
  if (!err) return false;
  const e = err as { code?: string; message?: string };
  const text = `${String(e.code || "")} ${String(e.message || "")}`;
  return /42P01|PGRST205|does not exist|schema cache/i.test(text);
}

export async function fetchRaporThresholds(): Promise<{
  thresholds: RaporThresholds;
  tableReady: boolean;
}> {
  const { data, error } = await supabase
    .from("osis_rapor_config")
    .select("min_aktif, min_cukup")
    .eq("id", "default")
    .maybeSingle();

  if (error) {
    if (isMissingRaporConfigError(error)) {
      return { thresholds: { ...DEFAULT_RAPOR_THRESHOLDS }, tableReady: false };
    }
    return { thresholds: { ...DEFAULT_RAPOR_THRESHOLDS }, tableReady: true };
  }
  if (!data) {
    return { thresholds: { ...DEFAULT_RAPOR_THRESHOLDS }, tableReady: true };
  }
  return {
    thresholds: sanitizeThresholds(data.min_aktif, data.min_cukup),
    tableReady: true,
  };
}

export async function saveRaporThresholds(params: {
  userId: number;
  minAktif: number;
  minCukup: number;
}): Promise<void> {
  const { data, error } = await supabase.rpc("simpan_rapor_config", {
    p_user_id: params.userId,
    p_min_aktif: params.minAktif,
    p_min_cukup: params.minCukup,
  });
  if (error) throw error;
  cekOk(data);
}

export interface RaporAgendaLight {
  id: number;
  judul: string;
  tanggal: string | null;
  pengunggah: string | null;
  created_at: string;
}

export interface RaporNotulensiLight {
  id: number;
  judul: string;
  tanggal: string | null;
  pimpinan: string | null;
  notulis: string | null;
  pengunggah: string | null;
  created_at: string;
}

export interface RaporUserLight {
  id: number;
  username: string;
  nama: string;
  jabatan: string | null;
  foto: string | null;
  angkatan_id: number | null;
}

export interface RaporBundle {
  anggota: AnggotaRow[];
  absensiRutin: AbsensiRow[];
  absensiKegiatan: AbsensiRow[];
  absensiAcara: AbsensiAcaraRow[];
  absensiPanitia: AbsensiPanitiaRow[];
  hasUangKas: boolean;
  uangKasConfig: UangKasConfig | null;
  uangKasSetoran: UangKasSetoranRow[];
  agenda: RaporAgendaLight[];
  notulensi: RaporNotulensiLight[];
  users: RaporUserLight[];
  myIdentities: string[];
  thresholds: RaporThresholds;
  configTableReady: boolean;
}

async function safe<T>(promise: PromiseLike<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

async function fetchAgendaLightForRapor(
  angkatanId: number | null,
): Promise<RaporAgendaLight[]> {
  const batchSize = 1000;
  const maxBatches = 4;
  const out: RaporAgendaLight[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < maxBatches; batch++) {
    const offset = batch * batchSize;
    let q = supabase
      .from("sekbid_agenda")
      .select("id, judul, tanggal, pengunggah, created_at")
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + batchSize - 1);
    if (angkatanId && angkatanId > 0) {
      q = q.eq("angkatan_id", angkatanId);
    }
    const { data, error } = await q;
    if (error) break;
    const part = (data || []) as RaporAgendaLight[];
    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        judul: String(r.judul || ""),
        tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : null,
        pengunggah: r.pengunggah ? String(r.pengunggah) : null,
        created_at: String(r.created_at || ""),
      });
    }
    if (part.length < batchSize) break;
  }
  return out;
}

async function fetchNotulensiLightForRapor(
  angkatanId: number | null,
): Promise<RaporNotulensiLight[]> {
  const batchSize = 1000;
  const maxBatches = 2;
  const out: RaporNotulensiLight[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < maxBatches; batch++) {
    const offset = batch * batchSize;
    let q = supabase
      .from("notulensi")
      .select("id, judul, tanggal, pimpinan, notulis, pengunggah, created_at")
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + batchSize - 1);
    if (angkatanId && angkatanId > 0) {
      q = q.eq("angkatan_id", angkatanId);
    }
    const { data, error } = await q;
    if (error) break;
    const part = (data || []) as RaporNotulensiLight[];
    for (const r of part) {
      const id = Number(r.id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        judul: String(r.judul || ""),
        tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : null,
        pimpinan: r.pimpinan ? String(r.pimpinan) : null,
        notulis: r.notulis ? String(r.notulis) : null,
        pengunggah: r.pengunggah ? String(r.pengunggah) : null,
        created_at: String(r.created_at || ""),
      });
    }
    if (part.length < batchSize) break;
  }
  return out;
}

async function fetchOsisUsersLightForRapor(
  angkatanId: number | null,
): Promise<RaporUserLight[]> {
  let q = supabase
    .from("osis_users")
    .select("id, username, nama, jabatan, foto, angkatan_id")
    .limit(500);
  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }
  const { data, error } = await q;
  if (error) return [];
  return (data || []) as RaporUserLight[];
}

export async function fetchRaporBundle(params: {
  userId: number;
  userNama?: string | null;
  userUsername?: string | null;
  angkatanId: number | null;
  isSimulasi?: boolean;
}): Promise<RaporBundle> {
  const { userId, userNama, userUsername, angkatanId, isSimulasi } = params;

  const [
    anggota,
    absRutinRes,
    absKegiatanRes,
    absAcaraRes,
    absPanitiaRes,
    uangKasCfgRes,
    uangKasSetoranRes,
    agenda,
    notulensi,
    users,
    myIdentities,
    cfgRes,
  ] = await Promise.all([
    safe(fetchAnggotaList(angkatanId), []),
    safe(fetchAbsensiList("rutin", angkatanId), {
      rows: [],
      belumMigrasi: false,
    }),
    safe(fetchAbsensiList("kegiatan", angkatanId), {
      rows: [],
      belumMigrasi: false,
    }),
    safe(fetchAbsensiAcara(angkatanId), { rows: [], belumMigrasi: false }),
    safe(fetchAbsensiPanitia(angkatanId), { rows: [], belumMigrasi: false }),
    fetchUangKasConfig(angkatanId)
      .then((data) => ({ ok: true as const, data, missing: false }))
      .catch((err) => ({
        ok: false as const,
        data: null,
        missing: isTabelUangKasBelumAda(err),
      })),
    safe(fetchUangKasSetoran(angkatanId), []),
    safe(fetchAgendaLightForRapor(angkatanId), []),
    safe(fetchNotulensiLightForRapor(angkatanId), []),
    safe(fetchOsisUsersLightForRapor(angkatanId), []),
    safe(
      fetchNamaSayaIdentities({
        userId,
        userNama,
        userUsername,
        angkatanId,
        isSimulasi,
      }),
      userNama ? [userNama.trim().toLowerCase()] : [],
    ),
    safe(fetchRaporThresholds(), {
      thresholds: { ...DEFAULT_RAPOR_THRESHOLDS },
      tableReady: false,
    }),
  ]);

  const hasUangKas = Boolean(
    uangKasCfgRes.ok && uangKasCfgRes.data && !uangKasCfgRes.missing,
  );

  return {
    anggota,
    absensiRutin: absRutinRes.rows,
    absensiKegiatan: absKegiatanRes.rows,
    absensiAcara: absAcaraRes.rows,
    absensiPanitia: absPanitiaRes.rows,
    hasUangKas,
    uangKasConfig: hasUangKas ? uangKasCfgRes.data : null,
    uangKasSetoran: hasUangKas ? uangKasSetoranRes : [],
    agenda,
    notulensi,
    users,
    myIdentities,
    thresholds: cfgRes.thresholds,
    configTableReady: cfgRes.tableReady,
  };
}
