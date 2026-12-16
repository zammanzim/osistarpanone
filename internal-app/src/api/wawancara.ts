import { getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekId, cekOk, supabase } from "@/lib/supabase";

export type WawancaraSesiStatus = "belum" | "berlangsung" | "selesai";
export type WawancaraHasilStatus = "" | "lolos" | "tidak_lolos";
export type WawancaraDokType = "foto" | "video" | "audio";

export interface WawancaraCalon {
  id: number;
  nama: string;
  kelas: string;
  keterangan: string;
  tanggal: string | null;
  display_order: number;
  angkatan_id: number | null;
  hasil: WawancaraHasilStatus;
  hasil_catatan: string;
  hasil_diumumkan: boolean;
  hasil_kakasuh: string;
  hasil_updated_at: string | null;
  created_by: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface WawancaraSesi {
  id: number;
  calon_id: number;
  status: WawancaraSesiStatus;
  pewawancara1_id: number | null;
  pewawancara2_id: number | null;
  catatan_akhir: string;
  mulai_at: string | null;
  selesai_at: string | null;
  updated_at: string | null;
  angkatan_id: number | null;
}

export interface WawancaraPetugas {
  sesi_id: number;
  user_id: number;
}

export interface WawancaraPertanyaan {
  id: number;
  teks: string;
  urutan: number;
  parent_id: number | null;
  aktif: boolean;
  penting: boolean;
  angkatan_id: number | null;
  created_at: string | null;
}

export interface WawancaraJawaban {
  id: number;
  sesi_id: number;
  calon_id: number;
  pertanyaan_id: number | null;
  pertanyaan_teks: string;
  jawaban_teks: string;
  is_spontan: boolean;
  updated_by: number | null;
  updated_at: string | null;
}

export interface WawancaraTurunan {
  id: number;
  sesi_id: number;
  calon_id: number;
  parent_id: number;
  teks: string;
  jawaban_teks: string;
  urutan: number;
  updated_by: number | null;
  updated_at: string | null;
}

export interface WawancaraUrutan {
  sesi_id: number;
  pertanyaan_id: number;
  urutan: number;
}

export interface WawancaraDokumentasi {
  id: number;
  sesi_id: number;
  calon_id: number;
  file_path: string;
  file_type: WawancaraDokType;
  mime: string;
  ukuran_bytes: number;
  keterangan: string;
  pengunggah: string;
  created_by: number | null;
  created_at: string | null;
}

export interface OsisSeniorItem {
  id: number;
  nama: string;
  username: string;
  jabatan: string;
  foto: string | null;
  angkatan_id: number | null;
}

export interface PengurusKakakAsuh {
  id: number;
  tahun: number;
  nama: string;
  jabatan: string;
  wa: string;
  foto: string | null;
}

export interface WawancaraTemplates {
  lanjut: string;
  gagal: string;
}

export interface SesiProgressMeta {
  terjawabUtama: number;
  totalTurunan: number;
  terjawabTurunan: number;
  spontanCount: number;
  dokCount: number;
}

export interface WawancaraOverviewData {
  calon: WawancaraCalon[];
  sesi: WawancaraSesi[];
  petugas: WawancaraPetugas[];
  pertanyaan: WawancaraPertanyaan[];
  senior: OsisSeniorItem[];
  progressBySesi: Record<number, SesiProgressMeta>;
  pengurusAktif: PengurusKakakAsuh[];
  pengurusSemua: PengurusKakakAsuh[];
  templates: WawancaraTemplates;
}

export interface WawancaraSesiDetailData {
  jawaban: WawancaraJawaban[];
  turunan: WawancaraTurunan[];
  urutan: WawancaraUrutan[];
  dokumentasi: WawancaraDokumentasi[];
}

export const TPL_LANJUT_DEFAULT =
  "Terimakasih atas partisipasi yang anda yang telah melaksanakan tes wawancara kesiapan yang dilaksanakan pada {tanggal}.\nDan hasil anda di nyatakan\nLANJUT\n\nSemoga hasil yang di dapat hari ini, bisa memicu motivasi kedepannya, dan tetap konsisten pada pendirian. Setelah ini silahkan hubungi kakak asuh terbaru kamu yaitu {kakasuh}.";

export const TPL_GAGAL_DEFAULT =
  "Terimakasih atas partisipasi yang anda yang telah melaksanakan tes wawancara kesiapan yang dilaksanakan pada {tanggal}.\nDan hasil anda di nyatakan\nGAGAL\n\nmohon maaf, anda tidak bisa melanjutkan di keorganisasian ini\n\nSemoga anda bisa lebih maju, dan termotivasi lagi di cabang extrakurikuler yang lain.";

function normHasil(v: unknown): WawancaraHasilStatus {
  if (v === "lolos" || v === "tidak_lolos") return v;
  return "";
}

function normStatus(v: unknown): WawancaraSesiStatus {
  if (v === "berlangsung" || v === "selesai") return v;
  return "belum";
}

function normDokType(v: unknown): WawancaraDokType {
  if (v === "video" || v === "audio") return v;
  return "foto";
}

export function isMissingWawancaraError(err: unknown): boolean {
  const msg = String(
    err instanceof Error ? err.message : (err as { message?: string })?.message || err || "",
  );
  return /BUTUH_MIGRASI|wawancara_|relation .* does not exist|schema cache|PGRST202|42883/i.test(
    msg,
  );
}

// ================= READ QUERIES =================

export async function fetchWawancaraOverview(
  angkatanId: number | null,
): Promise<WawancaraOverviewData> {
  const qCalon = () => {
    let q = supabase
      .from("wawancara_calon")
      .select(
        "id, nama, kelas, keterangan, tanggal, display_order, angkatan_id, hasil, hasil_catatan, hasil_diumumkan, hasil_kakasuh, hasil_updated_at, created_by, created_at, updated_at",
      )
      .order("display_order", { ascending: true })
      .order("nama", { ascending: true });
    if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
    return q;
  };

  const qSesi = () => {
    let q = supabase
      .from("wawancara_sesi")
      .select(
        "id, calon_id, status, pewawancara1_id, pewawancara2_id, catatan_akhir, mulai_at, selesai_at, updated_at, angkatan_id",
      )
      .order("updated_at", { ascending: false });
    if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
    return q;
  };

  const qPertanyaan = () => {
    let q = supabase
      .from("wawancara_pertanyaan")
      .select("id, teks, urutan, parent_id, aktif, penting, angkatan_id, created_at")
      .order("urutan", { ascending: true })
      .order("id", { ascending: true });
    if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
    return q;
  };

  const qSenior = () => {
    let q = supabase
      .from("osis_users")
      .select("id, nama, username, jabatan, foto, angkatan_id")
      .order("nama", { ascending: true });
    if (angkatanId && angkatanId > 0) {
      q = q.or(`angkatan_id.eq.${angkatanId},angkatan_id.is.null`);
    }
    return q;
  };

  const [calonRes, sesiRes, petugasRes, tanyaRes, seniorRes, periodeRes, pengurusRes, scRes] =
    await Promise.all([
      qCalon(),
      qSesi(),
      supabase.from("wawancara_sesi_petugas").select("sesi_id, user_id"),
      qPertanyaan(),
      qSenior(),
      supabase.from("periode").select("tahun, aktif"),
      supabase
        .from("pengurus")
        .select("id, tahun, nama, jabatan, wa, foto")
        .order("tahun", { ascending: true })
        .order("urutan", { ascending: true }),
      supabase
        .from("site_content")
        .select("kunci, nilai")
        .in("kunci", ["hasil_wawancara_tpl_lanjut", "hasil_wawancara_tpl_gagal"]),
    ]);

  if (calonRes.error) throw calonRes.error;
  if (sesiRes.error) throw sesiRes.error;
  if (tanyaRes.error) throw tanyaRes.error;

  const calon: WawancaraCalon[] = (calonRes.data || []).map((r) => ({
    id: Number(r.id),
    nama: String(r.nama || ""),
    kelas: String(r.kelas || ""),
    keterangan: String(r.keterangan || ""),
    tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : null,
    display_order: Number(r.display_order ?? 99),
    angkatan_id: r.angkatan_id != null ? Number(r.angkatan_id) : null,
    hasil: normHasil(r.hasil),
    hasil_catatan: String(r.hasil_catatan || ""),
    hasil_diumumkan: Boolean(r.hasil_diumumkan),
    hasil_kakasuh: String(r.hasil_kakasuh || ""),
    hasil_updated_at: r.hasil_updated_at ? String(r.hasil_updated_at) : null,
    created_by: r.created_by != null ? Number(r.created_by) : null,
    created_at: r.created_at ? String(r.created_at) : null,
    updated_at: r.updated_at ? String(r.updated_at) : null,
  }));

  const sesi: WawancaraSesi[] = (sesiRes.data || []).map((r) => ({
    id: Number(r.id),
    calon_id: Number(r.calon_id),
    status: normStatus(r.status),
    pewawancara1_id: r.pewawancara1_id != null ? Number(r.pewawancara1_id) : null,
    pewawancara2_id: r.pewawancara2_id != null ? Number(r.pewawancara2_id) : null,
    catatan_akhir: String(r.catatan_akhir || ""),
    mulai_at: r.mulai_at ? String(r.mulai_at) : null,
    selesai_at: r.selesai_at ? String(r.selesai_at) : null,
    updated_at: r.updated_at ? String(r.updated_at) : null,
    angkatan_id: r.angkatan_id != null ? Number(r.angkatan_id) : null,
  }));

  const petugas: WawancaraPetugas[] = !petugasRes.error
    ? (petugasRes.data || []).map((r) => ({
        sesi_id: Number(r.sesi_id),
        user_id: Number(r.user_id),
      }))
    : [];

  const pertanyaan: WawancaraPertanyaan[] = (tanyaRes.data || []).map((r) => ({
    id: Number(r.id),
    teks: String(r.teks || ""),
    urutan: Number(r.urutan ?? 99),
    parent_id: r.parent_id != null ? Number(r.parent_id) : null,
    aktif: r.aktif !== false,
    penting: Boolean(r.penting),
    angkatan_id: r.angkatan_id != null ? Number(r.angkatan_id) : null,
    created_at: r.created_at ? String(r.created_at) : null,
  }));

  const senior: OsisSeniorItem[] = !seniorRes.error
    ? (seniorRes.data || []).map((r) => ({
        id: Number(r.id),
        nama: String(r.nama || r.username || `#${r.id}`),
        username: String(r.username || ""),
        jabatan: String(r.jabatan || ""),
        foto: r.foto ? String(r.foto) : null,
        angkatan_id: r.angkatan_id != null ? Number(r.angkatan_id) : null,
      }))
    : [];

  // Ringkasan progress per sesi (lightweight query paralel)
  const sesiIds = sesi.map((s) => s.id);
  const progressBySesi: Record<number, SesiProgressMeta> = {};
  if (sesiIds.length > 0) {
    const [jwbSum, turSum, dokSum] = await Promise.all([
      supabase
        .from("wawancara_jawaban")
        .select("sesi_id, is_spontan, jawaban_teks")
        .in("sesi_id", sesiIds),
      supabase
        .from("wawancara_turunan")
        .select("sesi_id, jawaban_teks")
        .in("sesi_id", sesiIds),
      supabase
        .from("wawancara_dokumentasi")
        .select("sesi_id")
        .in("sesi_id", sesiIds),
    ]);

    const ensure = (sid: number) => {
      if (!progressBySesi[sid]) {
        progressBySesi[sid] = {
          terjawabUtama: 0,
          totalTurunan: 0,
          terjawabTurunan: 0,
          spontanCount: 0,
          dokCount: 0,
        };
      }
      return progressBySesi[sid];
    };

    if (!jwbSum.error && jwbSum.data) {
      for (const row of jwbSum.data) {
        const m = ensure(Number(row.sesi_id));
        if (row.is_spontan) {
          m.spontanCount++;
        } else if (String(row.jawaban_teks || "").trim()) {
          m.terjawabUtama++;
        }
      }
    }
    if (!turSum.error && turSum.data) {
      for (const row of turSum.data) {
        const m = ensure(Number(row.sesi_id));
        m.totalTurunan++;
        if (String(row.jawaban_teks || "").trim()) {
          m.terjawabTurunan++;
        }
      }
    }
    if (!dokSum.error && dokSum.data) {
      for (const row of dokSum.data) {
        ensure(Number(row.sesi_id)).dokCount++;
      }
    }
  }

  const tahunAktif = new Set(
    (!periodeRes.error && periodeRes.data ? periodeRes.data : [])
      .filter((p) => Boolean(p.aktif))
      .map((p) => Number(p.tahun)),
  );
  const pengurusSemua: PengurusKakakAsuh[] = !pengurusRes.error
    ? (pengurusRes.data || []).map((p) => ({
        id: Number(p.id),
        tahun: Number(p.tahun || 0),
        nama: String(p.nama || ""),
        jabatan: String(p.jabatan || ""),
        wa: String(p.wa || ""),
        foto: p.foto ? String(p.foto) : null,
      }))
    : [];
  const pengurusAktif =
    tahunAktif.size > 0
      ? pengurusSemua.filter((p) => tahunAktif.has(p.tahun))
      : pengurusSemua;

  const scRows = !scRes.error && scRes.data ? scRes.data : [];
  const findTpl = (kunci: string, fallback: string) => {
    const hit = scRows.find((r) => String(r.kunci) === kunci);
    const val = hit && hit.nilai ? String(hit.nilai).trim() : "";
    return val || fallback;
  };

  return {
    calon,
    sesi,
    petugas,
    pertanyaan,
    senior,
    progressBySesi,
    pengurusAktif,
    pengurusSemua,
    templates: {
      lanjut: findTpl("hasil_wawancara_tpl_lanjut", TPL_LANJUT_DEFAULT),
      gagal: findTpl("hasil_wawancara_tpl_gagal", TPL_GAGAL_DEFAULT),
    },
  };
}

export async function fetchWawancaraSesiDetail(
  sesiId: number,
): Promise<WawancaraSesiDetailData> {
  const [jwbRes, turRes, urRes, dokRes] = await Promise.all([
    supabase
      .from("wawancara_jawaban")
      .select(
        "id, sesi_id, calon_id, pertanyaan_id, pertanyaan_teks, jawaban_teks, is_spontan, updated_by, updated_at",
      )
      .eq("sesi_id", sesiId)
      .order("id", { ascending: true }),
    supabase
      .from("wawancara_turunan")
      .select(
        "id, sesi_id, calon_id, parent_id, teks, jawaban_teks, urutan, updated_by, updated_at",
      )
      .eq("sesi_id", sesiId)
      .order("urutan", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("wawancara_urutan")
      .select("sesi_id, pertanyaan_id, urutan")
      .eq("sesi_id", sesiId),
    supabase
      .from("wawancara_dokumentasi")
      .select(
        "id, sesi_id, calon_id, file_path, file_type, mime, ukuran_bytes, keterangan, pengunggah, created_by, created_at",
      )
      .eq("sesi_id", sesiId)
      .order("created_at", { ascending: true }),
  ]);

  if (jwbRes.error) throw jwbRes.error;
  if (turRes.error) throw turRes.error;
  if (urRes.error) throw urRes.error;

  return {
    jawaban: (jwbRes.data || []).map((r) => ({
      id: Number(r.id),
      sesi_id: Number(r.sesi_id),
      calon_id: Number(r.calon_id),
      pertanyaan_id: r.pertanyaan_id != null ? Number(r.pertanyaan_id) : null,
      pertanyaan_teks: String(r.pertanyaan_teks || ""),
      jawaban_teks: String(r.jawaban_teks || ""),
      is_spontan: Boolean(r.is_spontan),
      updated_by: r.updated_by != null ? Number(r.updated_by) : null,
      updated_at: r.updated_at ? String(r.updated_at) : null,
    })),
    turunan: (turRes.data || []).map((r) => ({
      id: Number(r.id),
      sesi_id: Number(r.sesi_id),
      calon_id: Number(r.calon_id),
      parent_id: Number(r.parent_id),
      teks: String(r.teks || ""),
      jawaban_teks: String(r.jawaban_teks || ""),
      urutan: Number(r.urutan ?? 99),
      updated_by: r.updated_by != null ? Number(r.updated_by) : null,
      updated_at: r.updated_at ? String(r.updated_at) : null,
    })),
    urutan: (urRes.data || []).map((r) => ({
      sesi_id: Number(r.sesi_id),
      pertanyaan_id: Number(r.pertanyaan_id),
      urutan: Number(r.urutan ?? 99),
    })),
    dokumentasi: !dokRes.error
      ? (dokRes.data || []).map((r) => ({
          id: Number(r.id),
          sesi_id: Number(r.sesi_id),
          calon_id: Number(r.calon_id),
          file_path: String(r.file_path || ""),
          file_type: normDokType(r.file_type),
          mime: String(r.mime || ""),
          ukuran_bytes: Number(r.ukuran_bytes || 0),
          keterangan: String(r.keterangan || ""),
          pengunggah: String(r.pengunggah || ""),
          created_by: r.created_by != null ? Number(r.created_by) : null,
          created_at: r.created_at ? String(r.created_at) : null,
        }))
      : [],
  };
}

// ================= CALON RPC =================

export async function tambahCalon(params: {
  userId: number;
  nama: string;
  kelas: string;
  keterangan: string;
  tanggal: string | null;
  order?: number;
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("wawancara_calon_tambah", {
    p_user_id: params.userId,
    p_nama: params.nama.trim(),
    p_kelas: params.kelas.trim(),
    p_keterangan: params.keterangan.trim(),
    p_order: params.order ?? 99,
    p_tanggal: params.tanggal || null,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function ubahCalon(params: {
  userId: number;
  id: number;
  nama: string;
  kelas: string;
  keterangan: string;
  tanggal: string | null;
  order?: number | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_calon_ubah", {
    p_user_id: params.userId,
    p_id: params.id,
    p_nama: params.nama.trim(),
    p_kelas: params.kelas.trim(),
    p_keterangan: params.keterangan.trim(),
    p_order: params.order ?? null,
    p_tanggal: params.tanggal || null,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusCalon(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_calon_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// ================= SESI & PETUGAS RPC =================

export async function pastikanSesi(
  userId: number,
  calonId: number,
): Promise<number> {
  const { data, error } = await supabase.rpc("wawancara_sesi_pastikan", {
    p_user_id: userId,
    p_calon_id: calonId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function simpanPetugasSesi(
  userId: number,
  sesiId: number,
  ids: number[],
): Promise<void> {
  const cleanIds = Array.from(new Set(ids.filter((n) => Number.isFinite(n) && n > 0)));
  if (cleanIds.length === 0) {
    throw new Error("Pilih minimal 1 pewawancara.");
  }
  const { data, error } = await supabase.rpc("wawancara_sesi_petugas_set", {
    p_user_id: userId,
    p_sesi_id: sesiId,
    p_ids: cleanIds,
  });
  if (error) {
    if (isMissingWawancaraError(error)) {
      const fb = await supabase.rpc("wawancara_sesi_petugas", {
        p_user_id: userId,
        p_sesi_id: sesiId,
        p_pewawancara1_id: cleanIds[0] || null,
        p_pewawancara2_id: cleanIds[1] || null,
      });
      if (fb.error) throw fb.error;
      cekOk(fb.data);
      return;
    }
    throw error;
  }
  if (data === "ERR_KOSONG") throw new Error("Pilih minimal 1 pewawancara.");
  if (data === "ERR_PETUGAS") throw new Error("Pewawancara tidak ditemukan.");
  cekOk(data);
}

export async function ubahStatusSesi(
  userId: number,
  sesiId: number,
  status: WawancaraSesiStatus,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_sesi_status", {
    p_user_id: userId,
    p_sesi_id: sesiId,
    p_status: status,
  });
  if (error) throw error;
  if (data === "ERR_ALUR") throw new Error("Alur perubahan status tidak valid.");
  cekOk(data);
}

export async function simpanCatatanSesi(
  userId: number,
  sesiId: number,
  catatan: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_sesi_catatan", {
    p_user_id: userId,
    p_sesi_id: sesiId,
    p_catatan: catatan || "",
  });
  if (error) throw error;
  cekOk(data);
}

// ================= JAWABAN, SPONTAN, TURUNAN, URUTAN RPC =================

export async function simpanJawabanSesi(params: {
  userId: number;
  sesiId: number;
  pertanyaanId?: number | null;
  pertanyaanTeks?: string;
  jawabanTeks: string;
  spontan?: boolean;
  jawabanId?: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("wawancara_jawaban_simpan", {
    p_user_id: params.userId,
    p_sesi_id: params.sesiId,
    p_pertanyaan_id: params.pertanyaanId ?? null,
    p_pertanyaan_teks: params.pertanyaanTeks || "",
    p_jawaban_teks: params.jawabanTeks || "",
    p_is_spontan: Boolean(params.spontan),
    p_jawaban_id: params.jawabanId ?? null,
  });
  if (error) throw error;
  return cekId(data);
}

export async function hapusSpontan(
  userId: number,
  jawabanId: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_spontan_hapus", {
    p_user_id: userId,
    p_jawaban_id: jawabanId,
  });
  if (error) throw error;
  cekOk(data);
}

export async function pastikanUrutanSesi(
  userId: number,
  sesiId: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_urutan_pastikan", {
    p_user_id: userId,
    p_sesi_id: sesiId,
  });
  if (error) throw error;
  cekOk(data);
}

export async function aturUrutanSesi(
  userId: number,
  sesiId: number,
  ids: number[],
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_urutan_atur", {
    p_user_id: userId,
    p_sesi_id: sesiId,
    p_ids: ids,
  });
  if (error) throw error;
  cekOk(data);
}

export async function tambahTurunan(
  userId: number,
  sesiId: number,
  parentId: number,
  teks: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("wawancara_turunan_tambah", {
    p_user_id: userId,
    p_sesi_id: sesiId,
    p_parent_id: parentId,
    p_teks: teks.trim(),
  });
  if (error) throw error;
  return cekId(data);
}

export async function simpanTurunan(params: {
  userId: number;
  id: number;
  teks?: string | null;
  jawaban?: string | null;
}): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_turunan_simpan", {
    p_user_id: params.userId,
    p_id: params.id,
    p_teks: params.teks === undefined ? null : params.teks,
    p_jawaban: params.jawaban === undefined ? null : params.jawaban,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusTurunan(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_turunan_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

// ================= PERTANYAAN MASTER RPC =================

export async function simpanPertanyaanMaster(params: {
  userId: number;
  id?: number | null;
  teks: string;
  parentId?: number | null;
  urutan?: number | null;
  aktif?: boolean | null;
  angkatanId: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc("wawancara_pertanyaan_simpan", {
    p_user_id: params.userId,
    p_id: params.id ?? null,
    p_teks: params.teks.trim(),
    p_parent_id: params.parentId ?? null,
    p_urutan: params.urutan ?? null,
    p_aktif: params.aktif ?? null,
    p_angkatan_id: params.angkatanId,
  });
  if (error) throw error;
  return cekId(data);
}

export async function hapusPertanyaanMaster(
  userId: number,
  id: number,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_pertanyaan_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function togglePentingPertanyaan(
  userId: number,
  id: number,
  penting: boolean,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_pertanyaan_penting", {
    p_user_id: userId,
    p_id: id,
    p_penting: penting,
  });
  if (error) throw error;
  cekOk(data);
}

export async function salinPertanyaanAngkatan(
  userId: number,
  dariAngkatanId: number,
  keAngkatanId: number | null,
): Promise<{ disalin: number; dilewati: number }> {
  const { data, error } = await supabase.rpc("wawancara_pertanyaan_salin", {
    p_user_id: userId,
    p_dari_angkatan_id: dariAngkatanId,
    p_ke_angkatan_id: keAngkatanId,
  });
  if (error) throw error;
  if (data && typeof data === "object" && "error" in data && data.error) {
    throw new Error(String(data.error));
  }
  const obj = (data || {}) as { disalin?: number; dilewati?: number };
  return {
    disalin: Number(obj.disalin || 0),
    dilewati: Number(obj.dilewati || 0),
  };
}

// ================= DOKUMENTASI R2 + RPC =================

const ALLOWED_DOK_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
  "audio/mpeg",
  "audio/mp4",
  "audio/webm",
]);

export function getDokumentasiUrl(path: string | null | undefined): string {
  return getFoto(path);
}

export async function uploadDokumentasiWawancara(params: {
  userId: number;
  sesiId: number;
  file: File;
  keterangan: string;
  pengunggah: string;
  index?: number;
  onProgress?: (pct: number) => void;
}): Promise<number> {
  const f = params.file;
  if (!ALLOWED_DOK_MIME.has(f.type)) {
    throw new Error(
      `Format "${f.name}" tidak didukung. Gunakan foto (JPG/PNG/WebP), video (MP4/WebM/MOV), atau audio (MP3/M4A/WebM).`,
    );
  }
  if (f.size > 100 * 1024 * 1024) {
    throw new Error(`File "${f.name}" melebihi batas 100 MB.`);
  }

  const fileType: WawancaraDokType = f.type.startsWith("video/")
    ? "video"
    : f.type.startsWith("audio/")
      ? "audio"
      : "foto";

  const extRaw = (f.name.split(".").pop() || (fileType === "audio" ? "webm" : fileType === "video" ? "mp4" : "jpg"))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const ext = (extRaw || "bin").slice(0, 8);
  // Pattern wajib dokumen/wawancara-<sesiId>-* agar otomatis lolos cekHakPath Worker tanpa butuh hak dokumen!
  const path = `dokumen/wawancara-${params.sesiId}-${Date.now()}-${params.index ?? 0}.${ext}`;

  await uploadMediaR2(f, path, {
    onProgress: params.onProgress,
    skipCompress: fileType !== "foto",
  });

  try {
    const { data, error } = await supabase.rpc("wawancara_dokumentasi_tambah", {
      p_user_id: params.userId,
      p_sesi_id: params.sesiId,
      p_file_path: path,
      p_file_type: fileType,
      p_mime: f.type || "",
      p_ukuran: f.size || 0,
      p_keterangan: params.keterangan.trim().slice(0, 300),
      p_pengunggah: params.pengunggah.trim().slice(0, 120),
    });
    if (error) throw error;
    return cekId(data);
  } catch (err) {
    void hapusMediaR2(path).catch(() => {});
    throw err;
  }
}

export async function hapusDokumentasiWawancara(
  userId: number,
  id: number,
  filePath: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_dokumentasi_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
  if (filePath) {
    void hapusMediaR2(filePath).catch(() => {});
  }
}

// ================= HASIL & TEMPLATE RPC =================

export async function simpanHasilCalon(params: {
  userId: number;
  calonId: number;
  hasil: WawancaraHasilStatus;
  catatan?: string;
  diumumkan: boolean;
  kakasuhList: string[];
}): Promise<void> {
  const kakasuhStr =
    params.hasil === "lolos" ? JSON.stringify(params.kakasuhList) : "";
  const diumumkan = params.hasil !== "" && params.diumumkan;

  const { data, error } = await supabase.rpc("wawancara_hasil_simpan", {
    p_user_id: params.userId,
    p_calon_id: params.calonId,
    p_hasil: params.hasil,
    p_catatan: params.catatan || "",
    p_diumumkan: diumumkan,
    p_kakasuh: kakasuhStr,
  });
  if (error) throw error;
  if (data !== "OK") {
    if (data === "ERR_NO_AUTH") throw new Error("Kamu tidak punya hak mengatur hasil wawancara.");
    if (data === "ERR_HASIL") throw new Error("Status hasil tidak valid.");
    if (data === "ERR_NOT_FOUND") throw new Error("Calon tidak ditemukan.");
    throw new Error(`Gagal menyimpan hasil (${String(data)}).`);
  }
}

export async function simpanTemplateHasil(
  userId: number,
  tplLanjut: string,
  tplGagal: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("wawancara_template_simpan", {
    p_user_id: userId,
    p_tpl_lanjut: tplLanjut,
    p_tpl_gagal: tplGagal,
  });
  if (error) throw error;
  if (data !== "OK") {
    throw new Error(
      data === "ERR_NO_AUTH"
        ? "Kamu tidak punya hak mengubah template."
        : `Gagal menyimpan template (${String(data)}).`,
    );
  }
}

// ================= HALAMAN PUBLIK HASIL WAWANCARA (TANPA LOGIN) =================

export interface WawancaraHasilPublikItem {
  id: number;
  nama: string;
  kelas: string;
  tanggal: string | null;
  display_order: number;
  hasil: WawancaraHasilStatus;
  hasil_kakasuh: string;
  hasil_diumumkan: boolean;
  hasil_updated_at: string | null;
}

export interface WawancaraHasilPublikData {
  calon: WawancaraHasilPublikItem[];
  pengurusAktif: PengurusKakakAsuh[];
  pengurusSemua: PengurusKakakAsuh[];
  templates: WawancaraTemplates;
}

export async function fetchWawancaraHasilPublik(
  angkatanId: number | null = null,
): Promise<WawancaraHasilPublikData> {
  const params = angkatanId ? { p_angkatan_id: Number(angkatanId) } : {};

  const [calonRes, periodeRes, pengurusRes, scRes] = await Promise.all([
    supabase.rpc("wawancara_hasil_publik", params),
    supabase.from("periode").select("tahun, aktif").order("tahun", { ascending: true }),
    supabase
      .from("pengurus")
      .select("id, tahun, nama, jabatan, wa, foto")
      .order("tahun", { ascending: true })
      .order("urutan", { ascending: true }),
    supabase
      .from("site_content")
      .select("kunci, nilai")
      .in("kunci", ["hasil_wawancara_tpl_lanjut", "hasil_wawancara_tpl_gagal"]),
  ]);

  if (calonRes.error) throw calonRes.error;

  const calon: WawancaraHasilPublikItem[] = ((calonRes.data || []) as Array<Record<string, unknown>>).map(
    (r) => ({
      id: Number(r.id),
      nama: String(r.nama || ""),
      kelas: String(r.kelas || ""),
      tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : null,
      display_order: Number(r.display_order ?? 99),
      hasil: normHasil(r.hasil),
      hasil_kakasuh: String(r.hasil_kakasuh || ""),
      hasil_diumumkan: r.hasil_diumumkan !== false,
      hasil_updated_at: r.hasil_updated_at ? String(r.hasil_updated_at) : null,
    }),
  );

  const tahunAktif = new Set(
    (!periodeRes.error && periodeRes.data ? periodeRes.data : [])
      .filter((p) => Boolean(p.aktif))
      .map((p) => Number(p.tahun)),
  );

  const pengurusSemua: PengurusKakakAsuh[] = !pengurusRes.error
    ? (pengurusRes.data || []).map((p) => ({
        id: Number(p.id),
        tahun: Number(p.tahun || 0),
        nama: String(p.nama || ""),
        jabatan: String(p.jabatan || ""),
        wa: String(p.wa || ""),
        foto: p.foto ? String(p.foto) : null,
      }))
    : [];

  const pengurusAktif =
    tahunAktif.size > 0
      ? pengurusSemua.filter((p) => tahunAktif.has(p.tahun))
      : pengurusSemua;

  const scRows = !scRes.error && scRes.data ? scRes.data : [];
  const findTpl = (kunci: string, fallback: string) => {
    const hit = scRows.find((r) => String(r.kunci) === kunci);
    const val = hit && hit.nilai ? String(hit.nilai).trim() : "";
    return val || fallback;
  };

  return {
    calon,
    pengurusAktif,
    pengurusSemua,
    templates: {
      lanjut: findTpl("hasil_wawancara_tpl_lanjut", TPL_LANJUT_DEFAULT),
      gagal: findTpl("hasil_wawancara_tpl_gagal", TPL_GAGAL_DEFAULT),
    },
  };
}
