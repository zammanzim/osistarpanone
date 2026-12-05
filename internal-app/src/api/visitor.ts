import type { OsisUser } from "@/types/auth";
import { getDeviceId, modeAkses } from "@/lib/aktivitas";
import { supabase } from "@/lib/supabase";

export interface OsisVisitorRow {
  id?: string | number;
  device_key?: string;
  label?: string;
  tipe?: string;
  name?: string | null;
  halaman?: string | null;
  jumlah?: number | null;
  masuk?: string | null;
  last_seen?: string | null;
}

function deteksiPerangkat(): { label: string; tipe: string; ua: string; resolusi: string } {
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

export function tanggalWibKey(input: string | number | Date | null | undefined): string {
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

export async function catatOsisVisitor(
  user: OsisUser | null,
  halaman: string,
): Promise<void> {
  if (!user?.id) return;
  try {
    const dev = deteksiPerangkat();
    const userKey = `osis:${String(user.id).trim().toLowerCase()}`;
    await supabase.rpc("tambah_osis_visitor_unik", {
      p_user_id: user.id,
      p_key: getDeviceId(),
      p_label: dev.label,
      p_tipe: dev.tipe,
      p_ua: dev.ua,
      p_resolusi: dev.resolusi,
      p_name: String(user.nama || user.username || "").trim(),
      p_user_key: userKey,
      p_halaman: halaman || "osis/index",
      p_mode: modeAkses(),
    });
  } catch {
    // Fire-and-forget seperti osis-visitor.js
  }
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
