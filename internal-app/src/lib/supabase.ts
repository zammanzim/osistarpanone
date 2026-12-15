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
  const e = err as { name?: string; message?: string; status?: number; code?: string };
  const status = Number(e.status || 0);
  const msg = String(e.message || e.name || err);
  return (
    e.name === "AuthRetryableFetchError" ||
    e.name === "AbortError" ||
    status >= 500 ||
    status === 408 ||
    status === 429 ||
    /offline|fetch|network|abort|timeout|retryable|lock|acquire|temporarily/i.test(
      msg,
    )
  );
}

/**
 * Bernilai true hanya jika server Auth secara definitif menolak sesi / refresh token
 * (mis. token sudah dicabut, tidak ditemukan, atau invalid_grant) — bukan sekadar
 * kedip jaringan, timeout, atau server 5xx.
 */
export function isDefinitiveAuthError(err: unknown): boolean {
  if (!err || isNetworkError(err)) return false;
  const e = err as { status?: number; code?: string; message?: string };
  const status = Number(e.status || 0);
  const code = String(e.code || "").toLowerCase();
  const msg = String(e.message || "").toLowerCase();
  if (
    code === "refresh_token_not_found" ||
    code === "refresh_token_already_used" ||
    code === "session_not_found" ||
    code === "session_expired" ||
    code === "user_not_found" ||
    code === "bad_jwt"
  ) {
    return true;
  }
  if (status >= 400 && status < 500) {
    return /invalid refresh token|refresh token not found|already used|invalid_grant|session_not_found|session.*expired|user.*not.*found|jwt.*expired|invalid jwt/i.test(
      msg,
    );
  }
  return false;
}

function supabaseAuthStorageKey(): string | null {
  try {
    const host = new URL(APP_CONFIG.SUPABASE_URL).hostname;
    const projectRef = host.split(".")[0];
    return projectRef ? `sb-${projectRef}-auth-token` : null;
  } catch {
    return null;
  }
}

/** Ambil refresh_token yang sedang tersimpan di localStorage (tanpa menyentuh server). */
export function readStoredRefreshToken(): string | null {
  try {
    const key = supabaseAuthStorageKey();
    const raw = key ? localStorage.getItem(key) : null;
    if (!raw) return null;
    const p = JSON.parse(raw) as {
      refresh_token?: string;
      currentSession?: { refresh_token?: string };
    } | null;
    return p?.refresh_token || p?.currentSession?.refresh_token || null;
  } catch {
    return null;
  }
}

/** Hapus sesi Supabase dari localStorage TANPA mencabut sesi di server. */
export function clearStoredSupabaseSession(): void {
  try {
    const key = supabaseAuthStorageKey();
    if (key) localStorage.removeItem(key);
  } catch {
    // Abaikan error storage
  }
}

/** Cek apakah localStorage masih menyimpan refresh_token Supabase. */
export function hasStoredSupabaseSession(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    const host = new URL(APP_CONFIG.SUPABASE_URL).hostname;
    const projectRef = host.split(".")[0];
    if (!projectRef) return false;
    const raw = localStorage.getItem(`sb-${projectRef}-auth-token`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {
      refresh_token?: string;
      currentSession?: { refresh_token?: string };
    } | null;
    return Boolean(
      parsed?.refresh_token || parsed?.currentSession?.refresh_token,
    );
  } catch {
    return false;
  }
}
