import { APP_CONFIG } from "./config";
import { supabase } from "./supabase";

export interface PushKirimPayload {
  judul: string;
  isi: string;
  url?: string;
  audience?: "publik" | "osis" | "semua";
  only_super?: boolean;
  modul?: string;
  kalender_id?: number;
}

export interface PushKirimResult {
  terkirim?: number;
  total?: number;
  gagal?: number;
  dibersihkan?: number;
  error?: string;
}

export async function kirimPushManual(
  payload: PushKirimPayload,
): Promise<PushKirimResult> {
  const judul = payload.judul.trim().slice(0, 80);
  const isi = payload.isi.trim().slice(0, 180);
  if (!judul || !isi) throw new Error("Judul dan isi notifikasi wajib diisi.");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  if (!token) throw new Error("Sesi habis — login ulang dulu.");

  const res = await fetch(APP_CONFIG.PUSH_KIRIM_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      judul,
      isi,
      url: String(payload.url || "#/informasi").trim().slice(0, 300),
      audience: payload.audience || "osis",
      only_super: Boolean(payload.only_super),
      modul: payload.modul || undefined,
      kalender_id: payload.kalender_id ? Number(payload.kalender_id) : undefined,
    }),
  });

  let body: PushKirimResult | null = null;
  try {
    body = (await res.json()) as PushKirimResult;
  } catch {
    body = null;
  }

  if (!res.ok) {
    throw new Error(body?.error || `Gagal kirim push (${res.status})`);
  }
  return body || {};
}
