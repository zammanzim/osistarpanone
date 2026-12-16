import { createClient } from "@supabase/supabase-js";
import { APP_CONFIG } from "./config";

export const supabase = createClient(
  APP_CONFIG.SUPABASE_URL,
  APP_CONFIG.SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

export function cekOk(data: unknown): void {
  if (data === "OK") return;
  throw new Error(
    data === "ERR_NO_AUTH"
      ? "Kamu tidak punya kendali atas halaman ini."
      : String(data || "Gagal memproses aksi."),
  );
}

export function cekId(data: unknown): number {
  const n = Number(data);
  if (Number.isFinite(n) && n > 0) return n;
  if (n === -1) {
    throw new Error("Kamu tidak punya kendali atas halaman ini.");
  }
  throw new Error(`Gagal simpan (${String(data)})`);
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (!err) return false;
  const e = err as { name?: string; message?: string; status?: number };
  const status = Number(e.status || 0);
  const msg = String(e.message || e.name || err);
  return (
    e.name === "AuthRetryableFetchError" ||
    e.name === "AbortError" ||
    status >= 500 ||
    status === 408 ||
    status === 429 ||
    /offline|fetch|network|abort|timeout|retryable|lock|acquire|temporarily/i.test(msg)
  );
}

const DEVICE_STORAGE_KEY = "osis_device_id";
const DEVICE_COOKIE = "osis_did";

function bacaCookie(nama: string): string {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${nama}=([^;]*)`));
    return m ? decodeURIComponent(m[1]) : "";
  } catch {
    return "";
  }
}

function simpanCookie(nama: string, nilai: string): void {
  try {
    document.cookie = `${nama}=${encodeURIComponent(nilai)};max-age=63072000;path=/;SameSite=Lax`;
  } catch {
    // Abaikan
  }
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_STORAGE_KEY) || bacaCookie(DEVICE_COOKIE);
    if (!id) {
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    localStorage.setItem(DEVICE_STORAGE_KEY, id);
    simpanCookie(DEVICE_COOKIE, id);
    return id;
  } catch {
    return `dev_mem_${Math.random().toString(36).slice(2, 10)}`;
  }
}
