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
  const msg = String(e.message || e.name || err);
  return (
    e.name === "AuthRetryableFetchError" ||
    (!Number(e.status || 0) &&
      /offline|fetch|network|abort|timeout|retryable/i.test(msg))
  );
}
