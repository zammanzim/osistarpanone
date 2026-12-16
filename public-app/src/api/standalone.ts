import { cekId, cekOk, getDeviceId, supabase } from "@/lib/supabase";
import type { PublicUser } from "@/types/auth";

// =========================================================================
// POLLING WAKETOS
// =========================================================================

export interface PollingKandidatRow {
  id: number;
  nomor: number;
  nama: string;
  kelas?: string | null;
  foto?: string | null;
  visi?: string | null;
  misi?: string | null;
  display_order?: number | null;
  pengunggah?: string | null;
  created_at?: string | null;
}

export interface PollingHasilData {
  perKandidat: Record<string, number>;
  total: number;
}

export interface PollingKandidatInput {
  nomor: number;
  nama: string;
  kelas: string;
  foto: string;
  visi: string;
  misi: string;
  order: number;
}

let pollingHasilTotalOk: boolean | null = null;

export async function getPollingKandidat(): Promise<PollingKandidatRow[]> {
  const { data, error } = await supabase
    .from("polling_kandidat")
    .select("id, nomor, nama, kelas, foto, visi, misi, display_order, pengunggah, created_at")
    .order("display_order", { ascending: true })
    .order("nomor", { ascending: true });
  if (error) throw error;
  return (data || []) as PollingKandidatRow[];
}

export async function getPollingHasil(): Promise<PollingHasilData> {
  if (pollingHasilTotalOk !== false) {
    try {
      const { data, error } = await supabase.rpc("polling_hasil_total");
      if (error) throw error;
      pollingHasilTotalOk = true;
      const obj = (data || {}) as {
        hasil?: Array<{ kandidat_id: number | string; jumlah: number | string }>;
        total?: number | string;
      };
      const map: Record<string, number> = {};
      for (const h of obj.hasil || []) {
        map[String(h.kandidat_id)] = Number(h.jumlah) || 0;
      }
      return { perKandidat: map, total: Number(obj.total) || 0 };
    } catch (err) {
      const e = err as { code?: string; message?: string };
      const msg = String(e?.message || "");
      const hilang =
        e?.code === "PGRST202" ||
        e?.code === "42883" ||
        /not found|does not exist/i.test(msg);
      if (!hilang) throw err;
      pollingHasilTotalOk = false;
    }
  }

  const [hasilRes, totalRes] = await Promise.all([
    supabase.rpc("polling_hasil"),
    supabase.rpc("polling_total"),
  ]);
  if (hasilRes.error) throw hasilRes.error;
  if (totalRes.error) throw totalRes.error;
  const map: Record<string, number> = {};
  for (const h of (hasilRes.data || []) as Array<{ kandidat_id: number | string; jumlah: number | string }>) {
    map[String(h.kandidat_id)] = Number(h.jumlah) || 0;
  }
  return { perKandidat: map, total: Number(totalRes.data) || 0 };
}

export async function getPollingSuaraSaya(): Promise<number | null> {
  const { data, error } = await supabase.rpc("polling_suara_saya", {
    p_device_id: getDeviceId(),
  });
  if (error) throw error;
  return data == null ? null : Number(data);
}

export async function votePolling(
  user: PublicUser | null,
  kandidatId: number,
): Promise<"OK" | "OK_GANTI" | "OK_SAMA"> {
  if (!user || !user.id) throw new Error("ERR_NO_LOGIN");
  const key = user.mode === "osis" ? `osis:${user.id}` : `biasa:${user.id}`;
  const nama = user.nama || user.username || "";
  const { data, error } = await supabase.rpc("vote_polling", {
    p_device_id: getDeviceId(),
    p_user_key: key,
    p_nama: nama,
    p_kandidat_id: kandidatId,
  });
  if (error) throw error;
  if (data === "OK" || data === "OK_GANTI" || data === "OK_SAMA") {
    return data;
  }
  throw new Error(String(data || "ERR_UNKNOWN"));
}

export async function cekStatusPolling(): Promise<"BUKA" | "TUTUP"> {
  try {
    const { data, error } = await supabase
      .from("site_content")
      .select("nilai")
      .eq("kunci", "polling_status")
      .maybeSingle();
    if (error) return "BUKA";
    return String(data?.nilai || "BUKA").trim().toUpperCase() === "TUTUP" ? "TUTUP" : "BUKA";
  } catch {
    return "BUKA";
  }
}

export async function getPollingJudul(): Promise<string> {
  try {
    const { data, error } = await supabase
      .from("site_content")
      .select("nilai")
      .eq("kunci", "polling_judul")
      .maybeSingle();
    if (error) return "Polling Wakil Ketua OSIS";
    return data?.nilai ? String(data.nilai) : "Polling Wakil Ketua OSIS";
  } catch {
    return "Polling Wakil Ketua OSIS";
  }
}

export async function tambahPollingKandidat(
  userId: number,
  f: PollingKandidatInput,
): Promise<number> {
  const { data, error } = await supabase.rpc("polling_kandidat_tambah", {
    p_user_id: userId,
    p_nomor: f.nomor ?? 1,
    p_nama: f.nama || "",
    p_kelas: f.kelas || "",
    p_foto: f.foto || "",
    p_visi: f.visi || "",
    p_misi: f.misi || "",
    p_order: f.order ?? 99,
  });
  if (error) throw error;
  return cekId(data);
}

export async function ubahPollingKandidat(
  userId: number,
  id: number,
  f: PollingKandidatInput,
): Promise<void> {
  const { data, error } = await supabase.rpc("polling_kandidat_ubah", {
    p_user_id: userId,
    p_id: id,
    p_nomor: f.nomor ?? 1,
    p_nama: f.nama || "",
    p_kelas: f.kelas || "",
    p_foto: f.foto || "",
    p_visi: f.visi || "",
    p_misi: f.misi || "",
    p_order: f.order ?? 99,
  });
  if (error) throw error;
  cekOk(data);
}

export async function hapusPollingKandidat(userId: number, id: number): Promise<void> {
  const { data, error } = await supabase.rpc("polling_kandidat_hapus", {
    p_user_id: userId,
    p_id: id,
  });
  if (error) throw error;
  cekOk(data);
}

export async function setPollingStatus(userId: number, status: "BUKA" | "TUTUP"): Promise<void> {
  const { data, error } = await supabase.rpc("set_polling_status", {
    p_user_id: userId,
    p_status: status,
  });
  if (error) throw error;
  cekOk(data);
}

export async function resetPollingSuara(userId: number): Promise<void> {
  const { data, error } = await supabase.rpc("polling_reset", {
    p_user_id: userId,
  });
  if (error) throw error;
  cekOk(data);
}

// =========================================================================
// PENGATURAN GLOBAL PUBLIK
// =========================================================================

export async function getSemuaPengaturan(): Promise<Record<string, string>> {
  const { data, error } = await supabase.from("pengaturan").select("kunci, nilai");
  if (error) throw error;
  const hasil: Record<string, string> = {};
  for (const p of (data || []) as Array<{ kunci?: string; nilai?: string }>) {
    if (p?.kunci && p.kunci !== "admin_pin") {
      hasil[p.kunci] = String(p.nilai ?? "");
    }
  }
  return hasil;
}

export async function simpanPengaturan(
  userId: number,
  kunci: string,
  nilai: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("simpan_pengaturan", {
    p_user_id: userId,
    p_kunci: kunci,
    p_nilai: nilai,
  });
  if (error) throw error;
  cekOk(data);
}
