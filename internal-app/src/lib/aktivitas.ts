import type { OsisUser } from "@/types/auth";
import { supabase } from "./supabase";

const DEVICE_STORAGE_KEY = "osis_device_id";

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (!id) {
      id =
        "dev_" +
        Date.now().toString(36) +
        "_" +
        Math.random().toString(36).slice(2, 10);
      localStorage.setItem(DEVICE_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return "dev_mem";
  }
}

export function modeAkses(): "app" | "browser" {
  try {
    if (window.matchMedia?.("(display-mode: standalone)").matches) return "app";
    if ((window.navigator as { standalone?: boolean }).standalone === true) {
      return "app";
    }
    if (document.referrer.startsWith("android-app://")) return "app";
  } catch {
    // Abaikan bila API tidak tersedia
  }
  return "browser";
}

function userKeyOf(user: OsisUser | null): string {
  if (!user) return "";
  const id = String(user.id ?? user.username ?? "")
    .trim()
    .toLowerCase();
  return id ? `osis:${id}` : "";
}

export async function aktivitasHeartbeat(
  halaman: string,
  user: OsisUser | null,
): Promise<void> {
  try {
    await supabase.rpc("aktivitas_heartbeat", {
      p_device_id: getDeviceId(),
      p_user_key: userKeyOf(user),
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
  user: OsisUser | null,
): Promise<void> {
  try {
    await supabase.rpc("aktivitas_catat", {
      p_device_id: getDeviceId(),
      p_user_key: userKeyOf(user),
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
