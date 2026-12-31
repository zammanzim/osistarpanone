import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export interface AgendaFoto {
  path: string;
  caption?: string;
}

export interface AgendaRow {
  id: number;
  sekbid_id: number;
  judul: string;
  deskripsi: string | null;
  tanggal: string | null;
  lokasi: string | null;
  status: string | null;
  fotos: Array<string | AgendaFoto> | null;
  pengunggah: string | null;
  created_at: string;
  angkatan_id: number | null;
}

export interface NamaPengurusOption {
  nama: string;
  sekbid_id: number | null;
  angkatan: string;
}

export interface AgendaRingkas {
  total?: number;
  bulan_ini?: number;
  n_sekbid?: number;
  n_orang?: number;
  berfoto?: number;
}

export function normalizeAgendaFotos(
  fotos: AgendaRow["fotos"],
): AgendaFoto[] {
  if (!Array.isArray(fotos)) return [];
  return fotos
    .map((f) =>
      typeof f === "string"
        ? { path: f, caption: "" }
        : { path: String(f?.path || ""), caption: String(f?.caption || "") },
    )
    .filter((f) => Boolean(f.path));
}

export async function fetchAgendaList(params: {
  sekbidId?: number | null;
  nama?: string | null;
  angkatanId?: number | null;
  tglMulai?: string | null;
  tglSelesai?: string | null;
  limit?: number;
  offset?: number;
}): Promise<AgendaRow[]> {
  const limit = params.limit ?? 60;
  const offset = params.offset ?? 0;

  let q = supabase
    .from("sekbid_agenda")
    .select(
      "id, sekbid_id, judul, deskripsi, tanggal, lokasi, status, fotos, pengunggah, created_at, angkatan_id",
    )
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.sekbidId && params.sekbidId > 0) {
    q = q.eq("sekbid_id", params.sekbidId);
  }
  if (params.angkatanId && params.angkatanId > 0) {
    q = q.eq("angkatan_id", params.angkatanId);
  }
  if (params.nama) {
    q = q.eq("pengunggah", params.nama);
  }
  if (params.tglMulai) {
    q = q.gte("tanggal", params.tglMulai);
  }
  if (params.tglSelesai) {
    q = q.lte("tanggal", params.tglSelesai);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as AgendaRow[];
}

export async function fetchAgendaRange(params: {
  angkatanId?: number | null;
  sekbidId?: number | null;
  tglMulai: string;
  tglSelesai: string;
}): Promise<AgendaRow[]> {
  const batchSize = 1000;
  const maxBatches = 10;
  const all: AgendaRow[] = [];
  const seen = new Set<number>();

  for (let batch = 0; batch < maxBatches; batch++) {
    const part = await fetchAgendaList({
      angkatanId: params.angkatanId,
      sekbidId: params.sekbidId,
      tglMulai: params.tglMulai,
      tglSelesai: params.tglSelesai,
      limit: batchSize,
      offset: batch * batchSize,
    });
    for (const r of part) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      all.push(r);
    }
    if (part.length < batchSize) break;
  }

  return all;
}

export async function fetchAgendaRingkas(params: {
  userId: number;
  sekbidId?: number | null;
  nama?: string | null;
  angkatanId?: number | null;
}): Promise<AgendaRingkas | null> {
  const { data, error } = await supabase.rpc("sekbid_agenda_ringkas", {
    p_user_id: params.userId,
    p_sekbid_id: params.sekbidId || null,
    p_nama: params.nama || null,
    p_angkatan_id: params.angkatanId || null,
  });
  if (error) return null;
  if (!data || (typeof data === "object" && "error" in data)) return null;
  return data as AgendaRingkas;
}

export async function fetchNamaPengurusList(
  angkatanId?: number | null,
): Promise<NamaPengurusOption[]> {
  let uq = supabase
    .from("osis_users")
    .select("nama, jabatan, sekbid_id, angkatan, angkatan_id")
    .order("nama", { ascending: true });
  if (angkatanId && angkatanId > 0) {
    uq = uq.or(`angkatan_id.eq.${angkatanId},angkatan_id.is.null`);
  }

  const [usersRes, sekbidRes] = await Promise.all([
    uq,
    supabase.from("sekbid").select("id, nama"),
  ]);
  if (usersRes.error) throw usersRes.error;
  if (sekbidRes.error) throw sekbidRes.error;

  const byJabatan: Record<string, number> = {};
  for (const s of sekbidRes.data || []) {
    const key = String(s.nama || "").trim().toLowerCase();
    if (key && !(key in byJabatan)) byJabatan[key] = Number(s.id);
  }

  const uniq: Record<string, NamaPengurusOption> = {};
  for (const r of usersRes.data || []) {
    const nama = String(r.nama || "").trim();
    if (!nama || uniq[nama]) continue;
    const jab = String(r.jabatan || "").trim().toLowerCase();
    const sb =
      r.sekbid_id != null ? Number(r.sekbid_id) : byJabatan[jab] ?? null;
    uniq[nama] = {
      nama,
      sekbid_id: Number.isFinite(sb) ? sb : null,
      angkatan: String(r.angkatan || "").trim(),
    };
  }

  return Object.values(uniq);
}

export async function saveAgendaWithFotos(params: {
  userId: number;
  id?: number | null;
  sekbidId: number;
  angkatanId: number | null;
  judul: string;
  deskripsi: string;
  tanggal: string | null;
  lokasi: string;
  existingFotos: AgendaFoto[];
  removedPaths?: string[];
  newFiles: File[];
  onUploadProgress?: (current: number, total: number, pct: number) => void;
}): Promise<number> {
  const fotos: AgendaFoto[] = [...params.existingFotos];
  const validFiles = params.newFiles.filter((f) => f.type.startsWith("image/"));
  const uploadedPaths: string[] = [];

  try {
    for (let i = 0; i < validFiles.length; i++) {
      const f = validFiles[i];
      const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
      const path = `agenda/agenda-${params.userId}-${Date.now()}-${i}.${ext}`;
      await uploadMediaR2(f, path, {
        onProgress: (pct) => params.onUploadProgress?.(i + 1, validFiles.length, pct),
      });
      uploadedPaths.push(path);
      fotos.push({ path, caption: "" });
    }

    if (params.id) {
      const { data, error } = await supabase.rpc("update_agenda", {
        p_user_id: params.userId,
        p_id: params.id,
        p_judul: params.judul.trim(),
        p_deskripsi: params.deskripsi.trim(),
        p_tanggal: params.tanggal || null,
        p_lokasi: params.lokasi.trim(),
        p_status: "selesai",
        p_fotos: fotos,
      });
      if (error) throw error;
      cekOk(data);

      // Bersihkan foto lama yang dihapus user dari R2 (best-effort)
      for (const p of params.removedPaths || []) {
        await hapusMediaR2(p).catch(() => {});
      }
      return params.id;
    }

    const { data, error } = await supabase.rpc("buat_agenda", {
      p_user_id: params.userId,
      p_sekbid_id: params.sekbidId,
      p_judul: params.judul.trim(),
      p_deskripsi: params.deskripsi.trim(),
      p_tanggal: params.tanggal || null,
      p_lokasi: params.lokasi.trim(),
      p_status: "selesai",
      p_fotos: fotos,
      p_angkatan_id: params.angkatanId,
    });
    if (error) throw error;
    return cekId(data);
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await Promise.all(uploadedPaths.map((p) => hapusMediaR2(p).catch(() => {})));
    }
    throw err;
  }
}

export async function deleteAgendaWithFotos(params: {
  userId: number;
  agenda: AgendaRow;
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_agenda", {
    p_user_id: params.userId,
    p_id: params.agenda.id,
  });
  if (error) throw error;
  cekOk(data);

  for (const f of normalizeAgendaFotos(params.agenda.fotos)) {
    await hapusMediaR2(f.path).catch(() => {});
  }
}

export interface AgendaRecentSourceRow {
  id: number;
  sekbid_id: number;
  judul: string;
  deskripsi: string | null;
  tanggal: string | null;
  lokasi: string | null;
  created_at: string;
}

export interface AgendaQuickEventItem {
  key: string;
  judul: string;
  tanggal: string;
  lokasi: string;
  deskripsi: string;
  source: "kalender" | "panitia" | "absensi" | "proker" | "rekan";
  sourceLabel: string;
  sekbidId: number | null;
  kalenderId: number | null;
  count: number;
}

export interface AgendaQuickData {
  recentAgendas: AgendaRecentSourceRow[];
  kalender: Array<{
    id: number;
    sekbid_id: number | null;
    agenda_id: number | null;
    judul: string;
    deskripsi: string | null;
    tanggal: string;
    lokasi: string | null;
  }>;
  panitiaAcara: Array<{
    id: number;
    nama_acara: string;
    tanggal: string;
    lokasi: string | null;
    catatan: string | null;
  }>;
  absensiKegiatan: Array<{
    tanggal: string;
    kegiatan: string;
  }>;
  programs: Array<{
    id: number;
    sekbid_id: number | null;
    nama: string;
    deskripsi: string | null;
    tgl_mulai: string | null;
    tgl_selesai: string | null;
    lokasi: string | null;
    status: string | null;
  }>;
}

async function safeQuick<T>(promise: PromiseLike<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

function shiftLocalYmd(baseYmd: string, deltaDays: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function todayLocalYmd(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

export async function fetchAgendaQuickData(
  angkatanId: number | null,
): Promise<AgendaQuickData> {
  const today = todayLocalYmd();
  const since90 = shiftLocalYmd(today, -90);
  const since1 = shiftLocalYmd(today, -1);
  const until1 = shiftLocalYmd(today, 1);
  const hasAng = Boolean(angkatanId && angkatanId > 0);

  let qAgenda = supabase
    .from("sekbid_agenda")
    .select("id, sekbid_id, judul, deskripsi, tanggal, lokasi, created_at")
    .gte("tanggal", since90)
    .order("tanggal", { ascending: false })
    .order("id", { ascending: false })
    .limit(400);
  if (hasAng) qAgenda = qAgenda.eq("angkatan_id", angkatanId!);

  let qKal = supabase
    .from("osis_kalender")
    .select("id, sekbid_id, agenda_id, judul, deskripsi, tanggal, lokasi")
    .gte("tanggal", since1)
    .lte("tanggal", until1)
    .order("tanggal", { ascending: false })
    .limit(30);
  if (hasAng) qKal = qKal.eq("angkatan_id", angkatanId!);

  let qPan = supabase
    .from("osis_absensi_acara")
    .select("id, nama_acara, tanggal, lokasi, catatan")
    .gte("tanggal", since1)
    .lte("tanggal", until1)
    .order("tanggal", { ascending: false })
    .limit(20);
  if (hasAng) qPan = qPan.eq("angkatan_id", angkatanId!);

  let qAbsKeg = supabase
    .from("osis_absensi_kegiatan")
    .select("tanggal, kegiatan")
    .gte("tanggal", since1)
    .lte("tanggal", until1)
    .order("tanggal", { ascending: false })
    .limit(200);
  if (hasAng) qAbsKeg = qAbsKeg.eq("angkatan_id", angkatanId!);

  let qProg = supabase
    .from("program")
    .select(
      "id, sekbid_id, nama, deskripsi, tgl_mulai, tgl_selesai, lokasi, status",
    )
    .neq("status", "batal")
    .order("created_at", { ascending: false })
    .limit(60);
  if (hasAng) qProg = qProg.eq("angkatan_id", angkatanId!);

  const [agRes, kalRes, panRes, absKegRes, progRes] = await Promise.all([
    safeQuick(
      qAgenda.then(({ data, error }) =>
        error ? [] : ((data || []) as AgendaRecentSourceRow[]),
      ),
      [],
    ),
    safeQuick(
      qKal.then(({ data, error }) =>
        error
          ? []
          : ((data || []) as AgendaQuickData["kalender"]),
      ),
      [],
    ),
    safeQuick(
      qPan.then(({ data, error }) =>
        error
          ? []
          : ((data || []) as AgendaQuickData["panitiaAcara"]),
      ),
      [],
    ),
    safeQuick(
      qAbsKeg.then(({ data, error }) =>
        error
          ? []
          : ((data || []) as AgendaQuickData["absensiKegiatan"]),
      ),
      [],
    ),
    safeQuick(
      qProg.then(({ data, error }) =>
        error
          ? []
          : ((data || []) as AgendaQuickData["programs"]),
      ),
      [],
    ),
  ]);

  return {
    recentAgendas: agRes,
    kalender: kalRes,
    panitiaAcara: panRes,
    absensiKegiatan: absKegRes,
    programs: progRes,
  };
}
