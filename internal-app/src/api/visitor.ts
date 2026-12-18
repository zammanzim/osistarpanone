import type { OsisUser } from "@/types/auth";
import { getDeviceId, modeAkses } from "@/lib/aktivitas";
import { supabase } from "@/lib/supabase";

export interface OsisVisitorRow {
  id?: string | number;
  device_id?: string;
  device_key?: string;
  user_key?: string | null;
  label?: string;
  tipe?: string;
  user_agent?: string;
  resolusi?: string;
  name?: string | null;
  halaman?: string | null;
  mode?: string | null;
  jumlah?: number | null;
  masuk?: string | null;
  last_seen?: string | null;
}

const PING_THROTTLE_MS = 20_000;
const inFlightByUser = new Map<string, Promise<boolean>>();
const lastPingByKey = new Map<string, number>();

function deteksiPerangkat(): {
  label: string;
  tipe: string;
  ua: string;
  resolusi: string;
} {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const isMobile = /Android|iPhone|iPod|Mobile/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  const tipe = isTablet ? "tablet" : isMobile ? "mobile" : "desktop";

  let os = "Perangkat";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  const resolusi =
    typeof window !== "undefined"
      ? `${window.screen?.width || window.innerWidth}x${window.screen?.height || window.innerHeight}`
      : "";

  return { label: `${os} · ${browser}`, tipe, ua: ua.slice(0, 240), resolusi };
}

export function tanggalWibKey(
  input: string | number | Date | null | undefined,
): string {
  if (!input) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(new Date(input));
  } catch {
    return "";
  }
}

export function isVisitorOnline(lastSeen: string | null | undefined): boolean {
  if (!lastSeen) return false;
  try {
    const ms = Date.now() - new Date(lastSeen).getTime();
    return ms >= 0 && ms < 3 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * Catat kunjungan pengurus dengan deduplikasi request paralel per user +
 * throttle 20 detik untuk rute yang sama (cegah double-ping dari StrictMode / remount).
 * Mengembalikan `true` jika RPC benar-benar dikirim.
 */
export async function catatOsisVisitor(
  user: OsisUser | null,
  halaman: string,
): Promise<boolean> {
  if (!user?.id) return false;
  const uid = String(user.id).trim().toLowerCase();
  const slug = halaman || "osis/index";
  const throttleKey = `${uid}:${slug}`;
  const now = Date.now();

  if (now - (lastPingByKey.get(throttleKey) || 0) < PING_THROTTLE_MS) {
    return false;
  }

  // Jangan kirim 2 RPC tambah_osis_visitor_unik paralel untuk user yang sama
  const existing = inFlightByUser.get(uid);
  if (existing) {
    await existing;
    return false;
  }

  lastPingByKey.set(throttleKey, now);
  const task = (async () => {
    try {
      const dev = deteksiPerangkat();
      const userKey = `osis:${uid}`;
      const { error } = await supabase.rpc("tambah_osis_visitor_unik", {
        p_user_id: user.id,
        p_key: getDeviceId(),
        p_label: dev.label,
        p_tipe: dev.tipe,
        p_ua: dev.ua,
        p_resolusi: dev.resolusi,
        p_name: String(user.nama || user.username || "").trim(),
        p_user_key: userKey,
        p_halaman: slug,
        p_mode: modeAkses(),
      });
      if (error) {
        lastPingByKey.delete(throttleKey);
        return false;
      }
      return true;
    } catch {
      lastPingByKey.delete(throttleKey);
      return false;
    } finally {
      inFlightByUser.delete(uid);
    }
  })();

  inFlightByUser.set(uid, task);
  return task;
}

export async function fetchOsisVisitorList(
  userId: string | number,
  angkatanId?: number | null,
): Promise<OsisVisitorRow[]> {
  const args: Record<string, unknown> = { p_user_id: userId };
  if (angkatanId) args.p_angkatan_id = angkatanId;
  const { data, error } = await supabase.rpc("osis_visitor_list", args);
  if (error) return [];
  return Array.isArray(data) ? (data as OsisVisitorRow[]) : [];
}
