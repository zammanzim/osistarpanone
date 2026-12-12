import { supabase } from "@/lib/supabase";
import {
  isRawConfigNonEmpty,
  type GlobalSidebarConfig,
} from "@/lib/sidebar-config";

export interface InternalSidebarResponse {
  config: GlobalSidebarConfig | null;
  updated_at: string | null;
  updated_by: number | null;
  migrationMissing?: boolean;
}

const LOCAL_CACHE_KEY = "osis_internal_sidebar_global_v1";

export function readCachedGlobalSidebar(): InternalSidebarResponse | null {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InternalSidebarResponse>;
    return {
      config: isRawConfigNonEmpty(parsed.config)
        ? (parsed.config as GlobalSidebarConfig)
        : null,
      updated_at: parsed.updated_at ? String(parsed.updated_at) : null,
      updated_by: parsed.updated_by ? Number(parsed.updated_by) : null,
    };
  } catch {
    return null;
  }
}

export function writeCachedGlobalSidebar(data: InternalSidebarResponse): void {
  try {
    localStorage.setItem(
      LOCAL_CACHE_KEY,
      JSON.stringify({
        config: data.config,
        updated_at: data.updated_at,
        updated_by: data.updated_by,
      }),
    );
  } catch {
    // Abaikan error storage
  }
}

function isMissingSchemaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  const code = String(e.code || "");
  const msg = String(e.message || "");
  return (
    code === "42P01" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST205" ||
    /does not exist|Could not find the (function|table)/i.test(msg)
  );
}

function normalizeServerPayload(
  raw: Record<string, unknown> | null | undefined,
): InternalSidebarResponse {
  const r = raw || {};
  const cfg = isRawConfigNonEmpty(r.config)
    ? (r.config as GlobalSidebarConfig)
    : null;
  return {
    config: cfg,
    updated_at: r.updated_at ? String(r.updated_at) : null,
    updated_by: r.updated_by ? Number(r.updated_by) : null,
  };
}

export async function fetchInternalSidebar(
  userId: number,
): Promise<InternalSidebarResponse> {
  const { data, error } = await supabase.rpc("ambil_internal_sidebar", {
    p_user_id: userId,
  });

  if (!error && data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (!("error" in obj)) {
      const normalized = normalizeServerPayload(obj);
      writeCachedGlobalSidebar(normalized);
      return normalized;
    }
    throw new Error(String(obj.error || "ERR_SIDEBAR"));
  }

  // Fallback direct SELECT jika RPC belum ada di schema cache PostgREST
  const fb = await supabase
    .from("osis_internal_sidebar")
    .select("config, updated_at, updated_by")
    .eq("id", "default")
    .maybeSingle();

  if (!fb.error) {
    const normalized = normalizeServerPayload(
      (fb.data as Record<string, unknown> | null) || null,
    );
    writeCachedGlobalSidebar(normalized);
    return normalized;
  }

  // Graceful fallback bila file migrasi SQL belum sempat dijalankan
  if (isMissingSchemaError(error) || isMissingSchemaError(fb.error)) {
    return {
      config: null,
      updated_at: null,
      updated_by: null,
      migrationMissing: true,
    };
  }

  throw error || fb.error;
}

const ERROR_LABELS: Record<string, string> = {
  ERR_NO_AUTH: "Sesi login tidak valid. Silakan login ulang.",
  ERR_SUPER_ONLY: "Hanya Super Admin yang bisa mengubah menu sidebar global.",
  ERR_CONFIG_INVALID: "Format konfigurasi sidebar tidak valid.",
  ERR_PAYLOAD_TOO_LARGE: "Konfigurasi sidebar terlalu besar (maks 32 KB).",
  ERR_GROUPS_INVALID: "Jumlah grup harus antara 1 sampai 20.",
  ERR_ITEMS_INVALID: "Jumlah menu harus antara 1 sampai 60.",
  ERR_GROUP_FIELD_INVALID: "Nama atau ID grup tidak valid.",
  ERR_GROUP_DUPLICATE: "Ada ID grup yang duplikat.",
  ERR_ITEM_ID_INVALID: "ID menu tidak valid.",
  ERR_ITEM_DUPLICATE: "Ada ID menu yang duplikat.",
  ERR_ITEM_KIND_INVALID: "Tipe menu tidak valid.",
  ERR_ITEM_LABEL_TOO_LONG: "Nama menu terlalu panjang (maks 48 karakter).",
  ERR_CUSTOM_ITEM_REQUIRED: "Nama dan tautan menu custom wajib diisi.",
  ERR_ITEM_PATH_TOO_LONG: "Tautan menu terlalu panjang (maks 300 karakter).",
  ERR_ITEM_PATH_UNSAFE: "Tautan harus diawali /, https://, atau http://.",
};

export async function saveInternalSidebar(
  userId: number,
  config: GlobalSidebarConfig | null,
): Promise<InternalSidebarResponse> {
  const { data, error } = await supabase.rpc("simpan_internal_sidebar", {
    p_user_id: userId,
    p_config: config ?? {},
  });

  if (error) {
    if (isMissingSchemaError(error)) {
      throw new Error(
        "Tabel/RPC sidebar belum ada di Supabase. Jalankan dulu database/migrations/migrasi-internal-sidebar.sql di SQL Editor.",
      );
    }
    throw error;
  }

  const obj = (data || {}) as Record<string, unknown>;
  if ("error" in obj) {
    const code = String(obj.error || "");
    throw new Error(
      ERROR_LABELS[code] || `Gagal menyimpan sidebar (${code || "unknown"}).`,
    );
  }

  const normalized = normalizeServerPayload(
    (obj.data as Record<string, unknown> | null) || null,
  );
  writeCachedGlobalSidebar(normalized);
  return normalized;
}

export interface PopularMenuItem {
  id: string;
  score: number;
  unique_users: number;
  today_users: number;
  peak_daily_users: number;
  idle_days: number;
  active_days: number;
  action_days: number;
  last_used_at: string | null;
}

const POPULAR_CACHE_KEY = "osis_internal_popular_menus_v2";

function normalizePopularItems(raw: unknown): PopularMenuItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;
      const id = String(r.id || "").trim().toLowerCase();
      if (!id) return null;
      return {
        id,
        score: Number(r.score) || 0,
        unique_users: Number(r.unique_users) || 0,
        today_users: Number(r.today_users) || 0,
        peak_daily_users: Number(r.peak_daily_users) || 0,
        idle_days: Number(r.idle_days) || 0,
        active_days: Number(r.active_days) || 0,
        action_days: Number(r.action_days) || 0,
        last_used_at: r.last_used_at ? String(r.last_used_at) : null,
      };
    })
    .filter((x): x is PopularMenuItem => Boolean(x));
}

export function readCachedPopularMenus(): PopularMenuItem[] {
  try {
    const raw = localStorage.getItem(POPULAR_CACHE_KEY);
    if (!raw) return [];
    return normalizePopularItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeCachedPopularMenus(items: PopularMenuItem[]): void {
  try {
    localStorage.setItem(POPULAR_CACHE_KEY, JSON.stringify(items));
  } catch {
    // Abaikan error storage
  }
}

export async function fetchPopularMenus(
  userId: number,
  limit = 8,
  days = 30,
): Promise<PopularMenuItem[]> {
  const { data, error } = await supabase.rpc("menu_populer_internal", {
    p_user_id: userId,
    p_limit: limit,
    p_days: days,
  });

  if (error) {
    if (isMissingSchemaError(error)) return [];
    throw error;
  }

  if (!data || typeof data !== "object") return [];
  const obj = data as Record<string, unknown>;
  if ("error" in obj) return [];

  const items = normalizePopularItems(obj.items);
  writeCachedPopularMenus(items);
  return items;
}
