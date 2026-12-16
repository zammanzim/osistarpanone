import { getDeviceId, supabase } from "./supabase";

export interface PublicUserIdentity {
  mode: "osis" | "biasa";
  id: number | string;
  username: string;
  nama: string;
}

export function modeAkses(): "app" | "browser" {
  try {
    if (window.matchMedia?.("(display-mode: standalone)").matches) return "app";
    if ((window.navigator as { standalone?: boolean }).standalone === true) return "app";
    if (document.referrer.startsWith("android-app://")) return "app";
  } catch {
    // Abaikan
  }
  return "browser";
}

export function userKeyOf(user: PublicUserIdentity | null): string {
  if (!user) return "";
  const id = String(user.id ?? user.username ?? "")
    .trim()
    .toLowerCase();
  if (!id) return "";
  return `${user.mode === "osis" ? "osis" : "biasa"}:${id}`;
}

let lastHeartbeatKey = "";
let lastHeartbeatAt = 0;
let lastCatatKey = "";
let lastCatatAt = 0;

export async function aktivitasHeartbeat(
  halaman: string,
  user: PublicUserIdentity | null,
): Promise<void> {
  const uk = userKeyOf(user);
  const key = `${halaman}|${uk}`;
  const now = Date.now();
  if (key === lastHeartbeatKey && now - lastHeartbeatAt < 5_000) return;
  lastHeartbeatKey = key;
  lastHeartbeatAt = now;
  try {
    await supabase.rpc("aktivitas_heartbeat", {
      p_device_id: getDeviceId(),
      p_user_key: uk,
      p_nama: String(user?.nama || "").trim(),
      p_halaman: halaman || "",
      p_mode: modeAkses(),
    });
  } catch {
    // Fire-and-forget
  }
}

export async function aktivitasCatat(
  aksi: string,
  halaman: string,
  detail: string,
  user: PublicUserIdentity | null,
): Promise<void> {
  const uk = userKeyOf(user);
  const key = `${aksi}|${halaman}|${detail}|${uk}`;
  const now = Date.now();
  if (key === lastCatatKey && now - lastCatatAt < 2_000) return;
  lastCatatKey = key;
  lastCatatAt = now;
  try {
    await supabase.rpc("aktivitas_catat", {
      p_device_id: getDeviceId(),
      p_user_key: uk,
      p_nama: String(user?.nama || "").trim(),
      p_aksi: aksi || "",
      p_halaman: halaman || "",
      p_detail: String(detail || "").slice(0, 200),
      p_mode: modeAkses(),
    });
  } catch {
    // Fire-and-forget
  }
}
