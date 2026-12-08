import { cekOk, supabase } from "@/lib/supabase";
import { fetchAnggotaList, type AnggotaRow } from "./anggota";
import { fetchAgendaRingkas, type AgendaRingkas } from "./agenda";
import { fetchInformasiList, type InformasiRow } from "./informasi";
import {
  fetchKalenderList,
  fetchProgramList,
  fetchSekbidList,
  type KalenderRow,
  type ProgramRow,
  type SekbidRow,
} from "./kalender";
import { fetchAbsensiList } from "./absensi";
import { fetchKasRingkas, type KasRingkas } from "./keuangan";
import { fetchTabunganList } from "./tabungan";
import {
  fetchAnggotaNamaUntukUser,
  fetchNamaSayaIdentities,
  fetchUangKasConfig,
  fetchUangKasSetoran,
  type UangKasConfig,
  type UangKasSetoranRow,
} from "./uang-kas";

export interface TabunganRow {
  id: number;
  nama: string;
  tanggal: string;
  nominal: number;
  jenis?: string | null;
  cek?: boolean | null;
  created_at: string;
}

export interface AbsensiRow {
  id: number;
  tanggal: string;
  nama: string;
  status: string;
  kegiatan?: string;
  created_at: string;
}

export interface PersonalTimestampRow {
  id: number;
  tanggal?: string | null;
  created_at?: string | null;
}

export const DASH_QUOTES_KEY = "dash_santai_quotes";
export const DASH_QUOTES_MAX_CHARS = 2000;

export function parseDashboardQuotes(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return String(raw)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface DashboardBundle {
  anggota: AnggotaRow[];
  tabungan: TabunganRow[];
  uangKasConfig: UangKasConfig | null;
  uangKasSetoran: UangKasSetoranRow[];
  kasRingkas: KasRingkas | null;
  absensi: AbsensiRow[];
  sekbid: SekbidRow[];
  informasi: InformasiRow[];
  kalender: KalenderRow[];
  program: ProgramRow[];
  agendaSayaRows: PersonalTimestampRow[];
  agendaSayaRingkas: AgendaRingkas | null;
  agendaGlobalRingkas: AgendaRingkas | null;
  agendaGlobal30Dates: string[];
  namaSayaIdentities: string[];
  anggotaSayaNama: string | null;
  santaiQuotes: string[];
}

async function safe<T>(promise: PromiseLike<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

function ymdDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function fetchAgendaDatesSince(
  sinceYmd: string,
  angkatanId: number | null,
): Promise<string[]> {
  const batchSize = 1000;
  const out: string[] = [];
  for (let batch = 0; batch < 4; batch++) {
    const offset = batch * batchSize;
    let q = supabase
      .from("sekbid_agenda")
      .select("tanggal")
      .gte("tanggal", sinceYmd)
      .order("tanggal", { ascending: false })
      .range(offset, offset + batchSize - 1);
    if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
    const { data, error } = await q;
    if (error) break;
    const part = (data || []) as Array<{ tanggal?: string | null }>;
    for (const r of part) {
      if (r.tanggal) out.push(String(r.tanggal).slice(0, 10));
    }
    if (part.length < batchSize) break;
  }
  return out;
}

export async function fetchDashboardBundle(params: {
  userId: number;
  userNama?: string | null;
  userUsername?: string | null;
  angkatanId: number | null;
  isSimulasi?: boolean;
}): Promise<DashboardBundle> {
  const { userId, userNama, userUsername, angkatanId, isSimulasi } = params;
  const since30Ymd = ymdDaysAgo(29);

  const [
    anggota,
    tabungan,
    uangKasConfig,
    uangKasSetoran,
    kasRingkas,
    absensi,
    sekbid,
    informasi,
    kalender,
    program,
    agendaSayaRows,
    agendaSayaRingkas,
    agendaGlobalRingkas,
    agendaGlobal30Dates,
    namaSayaIdentities,
    anggotaSaya,
    santaiQuotes,
  ] = await Promise.all([
    safe(fetchAnggotaList(angkatanId), []),
    safe(fetchTabunganList(angkatanId), []),
    safe(fetchUangKasConfig(angkatanId), null),
    safe(fetchUangKasSetoran(angkatanId), []),
    safe(
      fetchKasRingkas({
        userId,
        scope: { angkatanId },
      }),
      null,
    ),
    safe(
      fetchAbsensiList("rutin", angkatanId).then((r) =>
        r.rows.map((x) => ({
          id: x.id,
          tanggal: x.tanggal,
          nama: x.nama,
          status: x.status,
          kegiatan: x.kegiatan || "",
          created_at: x.created_at || "",
        })),
      ),
      [],
    ),
    safe(fetchSekbidList(), []),
    safe(fetchInformasiList(angkatanId, 5), []),
    safe(fetchKalenderList(angkatanId), []),
    safe(fetchProgramList(angkatanId), []),
    safe(
      (() => {
        let q = supabase
          .from("sekbid_agenda")
          .select("id, tanggal, created_at")
          .eq("created_by", userId)
          .order("tanggal", { ascending: false })
          .range(0, 999);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as PersonalTimestampRow[]);
      })(),
      [],
    ),
    userNama
      ? safe(
          fetchAgendaRingkas({
            userId,
            nama: userNama,
            angkatanId,
          }),
          null,
        )
      : Promise.resolve(null),
    safe(
      fetchAgendaRingkas({
        userId,
        angkatanId,
      }),
      null,
    ),
    safe(fetchAgendaDatesSince(since30Ymd, angkatanId), []),
    safe(
      fetchNamaSayaIdentities({
        userId,
        userNama,
        userUsername,
        angkatanId,
        isSimulasi,
      }),
      [],
    ),
    safe(
      fetchAnggotaNamaUntukUser({
        userId,
        userUsername,
        angkatanId,
        isSimulasi,
      }),
      null,
    ),
    safe(
      supabase
        .from("site_content")
        .select("nilai")
        .eq("kunci", DASH_QUOTES_KEY)
        .maybeSingle()
        .then((r) =>
          parseDashboardQuotes((r.data as { nilai?: string } | null)?.nilai),
        ),
      [],
    ),
  ]);

  return {
    anggota,
    tabungan,
    uangKasConfig,
    uangKasSetoran,
    kasRingkas,
    absensi,
    sekbid,
    informasi,
    kalender,
    program,
    agendaSayaRows,
    agendaSayaRingkas,
    agendaGlobalRingkas,
    agendaGlobal30Dates,
    namaSayaIdentities,
    anggotaSayaNama: anggotaSaya,
    santaiQuotes,
  };
}

export async function saveDashboardQuotes(params: {
  userId: number;
  quotes: string[];
}): Promise<string[]> {
  const cleaned = params.quotes
    .map((q) => String(q || "").replace(/[\r\n]+/g, " ").trim())
    .filter(Boolean);
  const serialized = cleaned.join("\n");
  if (serialized.length > DASH_QUOTES_MAX_CHARS) {
    throw new Error(
      `Total teks melebihi batas ${DASH_QUOTES_MAX_CHARS.toLocaleString("id-ID")} karakter.`,
    );
  }
  const { data, error } = await supabase.rpc("save_site_text", {
    p_user_id: params.userId,
    p_key: DASH_QUOTES_KEY,
    p_value: serialized,
  });
  if (error) throw error;
  cekOk(data);
  return cleaned;
}
