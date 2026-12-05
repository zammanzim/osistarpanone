import { getDeviceId } from "@/lib/aktivitas";
import { supabase } from "@/lib/supabase";
import { fetchAnggotaList, type AnggotaRow } from "./anggota";
import {
  fetchAgendaList,
  fetchAgendaRingkas,
  type AgendaRingkas,
  type AgendaRow,
} from "./agenda";
import { fetchInformasiList, type InformasiRow } from "./informasi";
import {
  fetchKalenderList,
  fetchProgramList,
  fetchSekbidList,
  type KalenderRow,
  type ProgramRow,
  type SekbidRow,
} from "./kalender";

export interface KasRow {
  id: number;
  jenis: "masuk" | "keluar" | string;
  tanggal: string;
  keterangan: string;
  kategori: string | null;
  nominal: number;
  divisi: string | null;
  pengunggah: string | null;
  created_at: string;
}

export interface KasRingkas {
  masuk?: number;
  keluar?: number;
  n?: number;
}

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
  akun_mode?: string | null;
  akun_id?: number | null;
  created_at: string;
}

export interface NotulensiRow {
  id: number;
  judul: string;
  tanggal: string | null;
  lokasi: string | null;
  divisi: string | null;
  status: string | null;
  pengunggah: string | null;
  created_at: string;
}

export interface DokumenRow {
  id: number;
  nama: string;
  kategori: string | null;
  divisi: string | null;
  file_type: string | null;
  pengunggah: string | null;
  created_at: string;
}

export interface AspirasiRow {
  id: number;
  nama: string | null;
  kelas: string | null;
  isi: string;
  balasan: string | null;
  created_at: string;
}

export interface LaguRow {
  id: number;
  judul: string;
  penyanyi: string | null;
  nama: string | null;
  selesai: boolean | null;
  created_at: string;
}

export interface PeriodeRow {
  tahun: number;
  aktif: boolean;
}

export interface DashboardBundle {
  agenda: AgendaRow[];
  agendaRingkas: AgendaRingkas | null;
  anggota: AnggotaRow[];
  periode: PeriodeRow[];
  kas: KasRow[];
  kasRingkas: KasRingkas | null;
  tabungan: TabunganRow[];
  absensi: AbsensiRow[];
  dokumen: DokumenRow[];
  sekbid: SekbidRow[];
  informasi: InformasiRow[];
  kalender: KalenderRow[];
  program: ProgramRow[];
  notulensi: NotulensiRow[];
  aspirasi: AspirasiRow[];
  lagu: LaguRow[];
  anggotaSayaNama: string | null;
}

async function safe<T>(promise: PromiseLike<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

export async function fetchDashboardBundle(params: {
  userId: number;
  angkatanId: number | null;
}): Promise<DashboardBundle> {
  const { userId, angkatanId } = params;
  const did = getDeviceId();

  const [
    agenda,
    agendaRingkas,
    anggota,
    periode,
    kas,
    kasRingkas,
    tabungan,
    absensi,
    dokumen,
    sekbid,
    informasi,
    kalender,
    program,
    notulensi,
    aspirasi,
    lagu,
    anggotaSaya,
  ] = await Promise.all([
    safe(fetchAgendaList({ angkatanId, limit: 24 }), []),
    safe(fetchAgendaRingkas({ userId, angkatanId }), null),
    safe(fetchAnggotaList(angkatanId), []),
    safe(
      supabase
        .from("periode")
        .select("tahun, aktif")
        .order("tahun", { ascending: true })
        .then((r) => (r.data || []) as PeriodeRow[]),
      [],
    ),
    safe(
      (() => {
        let q = supabase
          .from("osis_kas")
          .select(
            "id, jenis, tanggal, keterangan, kategori, nominal, divisi, pengunggah, created_at",
          )
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false })
          .range(0, 14);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as KasRow[]);
      })(),
      [],
    ),
    safe(
      supabase
        .rpc("osis_kas_ringkas", {
          p_user_id: userId,
          p_tahun: null,
          p_jenis: null,
          p_kategori: null,
          p_divisi: null,
          p_q: null,
          p_angkatan_id: angkatanId,
        })
        .then((r) =>
          r.error || !r.data || "error" in (r.data as Record<string, unknown>)
            ? null
            : (r.data as KasRingkas),
        ),
      null,
    ),
    safe(
      (() => {
        let q = supabase
          .from("osis_tabungan")
          .select("id, nama, tanggal, nominal, jenis, cek, created_at")
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false });
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as TabunganRow[]);
      })(),
      [],
    ),
    safe(
      (() => {
        let q = supabase
          .from("osis_absensi")
          .select("id, tanggal, nama, status, created_at")
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false });
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as AbsensiRow[]);
      })(),
      [],
    ),
    safe(
      (() => {
        let q = supabase
          .from("osis_dokumen")
          .select("id, nama, kategori, divisi, file_type, pengunggah, created_at")
          .order("created_at", { ascending: false })
          .range(0, 7);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as DokumenRow[]);
      })(),
      [],
    ),
    safe(fetchSekbidList(), []),
    safe(fetchInformasiList(angkatanId, 5), []),
    safe(fetchKalenderList(angkatanId), []),
    safe(fetchProgramList(angkatanId), []),
    safe(
      (() => {
        let q = supabase
          .from("rapat_notulensi")
          .select("id, judul, tanggal, lokasi, divisi, status, pengunggah, created_at")
          .order("tanggal", { ascending: false })
          .order("created_at", { ascending: false })
          .range(0, 5);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as NotulensiRow[]);
      })(),
      [],
    ),
    safe(
      supabase
        .rpc("aspirasi_list_publik", {
          p_device_id: did,
          p_limit: 12,
          p_offset: 0,
        })
        .then(async (r) => {
          if (!r.error && Array.isArray(r.data)) return r.data as AspirasiRow[];
          const fb = await supabase
            .from("aspirasi")
            .select("id, nama, kelas, isi, balasan, created_at")
            .order("created_at", { ascending: false })
            .range(0, 11);
          return (fb.data || []) as AspirasiRow[];
        }),
      [],
    ),
    safe(
      supabase
        .rpc("lagu_list_publik", { p_device_id: did, p_batas: 12 })
        .then(async (r) => {
          if (!r.error && Array.isArray(r.data)) return r.data as LaguRow[];
          const fb = await supabase
            .from("lagu_requests")
            .select("id, judul, penyanyi, nama, selesai, created_at")
            .order("created_at", { ascending: false })
            .range(0, 11);
          return (fb.data || []) as LaguRow[];
        }),
      [],
    ),
    safe(
      supabase
        .rpc("anggota_saya", {
          p_user_id: userId,
          p_angkatan_id: angkatanId,
        })
        .then((r) => {
          const row = r.data as { nama?: string } | null;
          return row?.nama ? String(row.nama) : null;
        }),
      null,
    ),
  ]);

  return {
    agenda,
    agendaRingkas,
    anggota,
    periode,
    kas,
    kasRingkas,
    tabungan,
    absensi,
    dokumen,
    sekbid,
    informasi,
    kalender,
    program,
    notulensi,
    aspirasi,
    lagu,
    anggotaSayaNama: anggotaSaya,
  };
}
