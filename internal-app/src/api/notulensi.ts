import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export type NotulensiStatus =
  | "rencana"
  | "selesai"
  | "belum_tindaklanjut"
  | "batal";

export interface TindakLanjutItem {
  tugas: string;
  pic: string;
  deadline: string;
  status: "belum" | "selesai";
}

export interface LampiranItem {
  path: string;
  caption: string;
}

export interface NotulensiRow {
  id: number;
  judul: string;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  lokasi: string;
  divisi: string;
  pimpinan: string;
  notulis: string;
  peserta: string;
  agenda_topik: string;
  isi_pembahasan: string;
  keputusan: string;
  tindak_lanjut: TindakLanjutItem[];
  lampiran: LampiranItem[];
  status: NotulensiStatus | string;
  pengunggah: string | null;
  created_by: number | null;
  created_at: string;
  angkatan_id: number | null;
}

export interface NotulensiFormPayload {
  judul: string;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  lokasi: string;
  divisi: string;
  pimpinan: string;
  notulis: string;
  peserta: string;
  agenda_topik: string;
  isi_pembahasan: string;
  keputusan: string;
  tindak_lanjut: TindakLanjutItem[];
  status: NotulensiStatus;
}

const NOTULENSI_SELECT =
  "id, judul, tanggal, waktu_mulai, waktu_selesai, lokasi, divisi, pimpinan, notulis, peserta, agenda_topik, isi_pembahasan, keputusan, tindak_lanjut, lampiran, status, pengunggah, created_by, created_at, angkatan_id";

export function normalizeTindakLanjut(raw: unknown): TindakLanjutItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TindakLanjutItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const tugas = String(rec.tugas ?? "").trim();
    const pic = String(rec.pic ?? "").trim();
    const deadline = String(rec.deadline ?? "").trim();
    const status = String(rec.status ?? "").toLowerCase() === "selesai" ? "selesai" : "belum";
    if (!tugas && !pic) continue;
    out.push({ tugas, pic, deadline, status });
  }
  return out;
}

export function normalizeLampiran(raw: unknown): LampiranItem[] {
  if (!Array.isArray(raw)) return [];
  const out: LampiranItem[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const p = item.trim();
      if (p) out.push({ path: p, caption: "" });
    } else if (item && typeof item === "object") {
      const rec = item as Record<string, unknown>;
      const p = String(rec.path ?? "").trim();
      if (p) {
        out.push({
          path: p,
          caption: String(rec.caption ?? "").trim(),
        });
      }
    }
  }
  return out;
}

function normalizeRow(raw: Record<string, unknown>): NotulensiRow {
  return {
    id: Number(raw.id),
    judul: String(raw.judul ?? ""),
    tanggal: String(raw.tanggal ?? "").slice(0, 10),
    waktu_mulai: String(raw.waktu_mulai ?? ""),
    waktu_selesai: String(raw.waktu_selesai ?? ""),
    lokasi: String(raw.lokasi ?? ""),
    divisi: String(raw.divisi ?? ""),
    pimpinan: String(raw.pimpinan ?? ""),
    notulis: String(raw.notulis ?? ""),
    peserta: String(raw.peserta ?? ""),
    agenda_topik: String(raw.agenda_topik ?? ""),
    isi_pembahasan: String(raw.isi_pembahasan ?? ""),
    keputusan: String(raw.keputusan ?? ""),
    tindak_lanjut: normalizeTindakLanjut(raw.tindak_lanjut),
    lampiran: normalizeLampiran(raw.lampiran),
    status: String(raw.status ?? "selesai"),
    pengunggah: raw.pengunggah ? String(raw.pengunggah) : null,
    created_by: raw.created_by ? Number(raw.created_by) : null,
    created_at: String(raw.created_at ?? ""),
    angkatan_id: raw.angkatan_id ? Number(raw.angkatan_id) : null,
  };
}

export async function fetchNotulensiList(
  angkatanId?: number | null,
  limit = 200,
): Promise<NotulensiRow[]> {
  let q = supabase
    .from("rapat_notulensi")
    .select(NOTULENSI_SELECT)
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false })
    .range(0, limit - 1);

  if (angkatanId && angkatanId > 0) {
    q = q.eq("angkatan_id", angkatanId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return ((data || []) as Record<string, unknown>[]).map(normalizeRow);
}

export async function fetchNotulensiById(
  id: number,
): Promise<NotulensiRow | null> {
  const { data, error } = await supabase
    .from("rapat_notulensi")
    .select(NOTULENSI_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizeRow(data as Record<string, unknown>);
}

async function uploadPendingLampiran(
  userId: number,
  files: File[],
): Promise<LampiranItem[]> {
  const uploaded: LampiranItem[] = [];
  const stamp = Date.now();
  for (let i = 0; i < files.length; i++) {
    const fl = files[i];
    if (!fl.type.startsWith("image/")) continue;
    const rawExt = (fl.name.split(".").pop() || "jpg")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const ext = rawExt || "jpg";
    const path = `notulensi/notulensi-${userId}-${stamp}-${i}.${ext}`;
    await uploadMediaR2(fl, path);
    uploaded.push({ path, caption: "" });
  }
  return uploaded;
}

export async function createNotulensi(params: {
  userId: number;
  angkatanId: number | null;
  form: NotulensiFormPayload;
  pendingFiles: File[];
}): Promise<number> {
  const uploaded = await uploadPendingLampiran(
    params.userId,
    params.pendingFiles,
  );
  const cleanTl = params.form.tindak_lanjut
    .map((t) => ({
      tugas: t.tugas.trim(),
      pic: t.pic.trim(),
      deadline: t.deadline.trim(),
      status: t.status === "selesai" ? ("selesai" as const) : ("belum" as const),
    }))
    .filter((t) => t.tugas || t.pic);

  const { data, error } = await supabase.rpc("buat_notulensi", {
    p_user_id: params.userId,
    p_judul: params.form.judul.trim(),
    p_tanggal: params.form.tanggal || null,
    p_waktu_mulai: params.form.waktu_mulai.trim(),
    p_waktu_selesai: params.form.waktu_selesai.trim(),
    p_lokasi: params.form.lokasi.trim(),
    p_divisi: params.form.divisi.trim(),
    p_pimpinan: params.form.pimpinan.trim(),
    p_notulis: params.form.notulis.trim(),
    p_peserta: params.form.peserta.trim(),
    p_agenda_topik: params.form.agenda_topik.trim(),
    p_isi_pembahasan: params.form.isi_pembahasan.trim(),
    p_keputusan: params.form.keputusan.trim(),
    p_tindak_lanjut: cleanTl,
    p_lampiran: uploaded,
    p_status: params.form.status || "selesai",
    p_angkatan_id: params.angkatanId,
  });

  if (error) {
    // Cleanup file terlanjur terupload bila RPC gagal
    for (const u of uploaded) {
      await hapusMediaR2(u.path).catch(() => {});
    }
    throw error;
  }
  return cekId(data);
}

export async function updateNotulensi(params: {
  userId: number;
  id: number;
  form: NotulensiFormPayload;
  existingLampiran: LampiranItem[];
  pendingFiles: File[];
  removedPaths: string[];
}): Promise<void> {
  const uploaded = await uploadPendingLampiran(
    params.userId,
    params.pendingFiles,
  );
  const allLampiran = [...params.existingLampiran, ...uploaded];
  const cleanTl = params.form.tindak_lanjut
    .map((t) => ({
      tugas: t.tugas.trim(),
      pic: t.pic.trim(),
      deadline: t.deadline.trim(),
      status: t.status === "selesai" ? ("selesai" as const) : ("belum" as const),
    }))
    .filter((t) => t.tugas || t.pic);

  const { data, error } = await supabase.rpc("update_notulensi", {
    p_user_id: params.userId,
    p_id: params.id,
    p_judul: params.form.judul.trim(),
    p_tanggal: params.form.tanggal || null,
    p_waktu_mulai: params.form.waktu_mulai.trim(),
    p_waktu_selesai: params.form.waktu_selesai.trim(),
    p_lokasi: params.form.lokasi.trim(),
    p_divisi: params.form.divisi.trim(),
    p_pimpinan: params.form.pimpinan.trim(),
    p_notulis: params.form.notulis.trim(),
    p_peserta: params.form.peserta.trim(),
    p_agenda_topik: params.form.agenda_topik.trim(),
    p_isi_pembahasan: params.form.isi_pembahasan.trim(),
    p_keputusan: params.form.keputusan.trim(),
    p_tindak_lanjut: cleanTl,
    p_lampiran: allLampiran,
    p_status: params.form.status || "selesai",
  });

  if (error) {
    for (const u of uploaded) {
      await hapusMediaR2(u.path).catch(() => {});
    }
    throw error;
  }
  cekOk(data);

  // Best-effort hapus lampiran R2 yang dicabut dari notulensi
  for (const p of params.removedPaths) {
    await hapusMediaR2(p).catch(() => {});
  }
}

export async function toggleNotulensiTindakLanjut(params: {
  userId: number;
  item: NotulensiRow;
  nextTindakLanjut: TindakLanjutItem[];
}): Promise<void> {
  const { item } = params;
  const { data, error } = await supabase.rpc("update_notulensi", {
    p_user_id: params.userId,
    p_id: item.id,
    p_judul: item.judul,
    p_tanggal: item.tanggal || null,
    p_waktu_mulai: item.waktu_mulai,
    p_waktu_selesai: item.waktu_selesai,
    p_lokasi: item.lokasi,
    p_divisi: item.divisi,
    p_pimpinan: item.pimpinan,
    p_notulis: item.notulis,
    p_peserta: item.peserta,
    p_agenda_topik: item.agenda_topik,
    p_isi_pembahasan: item.isi_pembahasan,
    p_keputusan: item.keputusan,
    p_tindak_lanjut: params.nextTindakLanjut,
    p_lampiran: item.lampiran,
    p_status: item.status,
  });
  if (error) throw error;
  cekOk(data);
}

export async function deleteNotulensi(params: {
  userId: number;
  id: number;
  lampiran?: LampiranItem[];
}): Promise<void> {
  const { data, error } = await supabase.rpc("hapus_notulensi", {
    p_user_id: params.userId,
    p_id: params.id,
  });
  if (error) throw error;
  cekOk(data);

  for (const l of params.lampiran || []) {
    if (l.path) await hapusMediaR2(l.path).catch(() => {});
  }
}
