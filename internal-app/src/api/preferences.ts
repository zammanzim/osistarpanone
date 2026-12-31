import { supabase } from "@/lib/supabase";
import type { ThemePrefs } from "@/contexts/ThemeContext";

export interface SidebarPrefs {
  collapsed?: boolean;
  closedGroups?: string[];
  width?: number;
}

export interface DashboardPrefs {
  prefScope?: "pribadi" | "global";
  prokerScope?: "sekbid" | "global";
}

export interface UserPreferencesData {
  user_id: number;
  menu_favorit: string[] | null;
  tema: Partial<ThemePrefs>;
  sidebar: SidebarPrefs;
  dashboard: DashboardPrefs;
  extra: Record<string, unknown>;
  updated_at: string | null;
}

export interface UserPreferencesPatch {
  menu_favorit?: string[] | null;
  tema?: Partial<ThemePrefs> | Record<string, never> | null;
  sidebar?: Partial<SidebarPrefs> | Record<string, never> | null;
  dashboard?: Partial<DashboardPrefs> | Record<string, never> | null;
  extra?: Record<string, unknown> | null;
}

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function normalizePrefs(
  raw: Record<string, unknown> | null | undefined,
  fallbackUserId: number,
): UserPreferencesData {
  const r = raw || {};
  const rawPins = r.menu_favorit;
  const menuFavorit =
    rawPins === null || rawPins === undefined
      ? null
      : Array.isArray(rawPins)
        ? rawPins.map(String).filter(Boolean)
        : null;

  return {
    user_id: Number(r.user_id) || fallbackUserId,
    menu_favorit: menuFavorit,
    tema: asObj(r.tema) as Partial<ThemePrefs>,
    sidebar: asObj(r.sidebar) as SidebarPrefs,
    dashboard: asObj(r.dashboard) as DashboardPrefs,
    extra: asObj(r.extra),
    updated_at: r.updated_at ? String(r.updated_at) : null,
  };
}

export async function fetchUserPreferences(
  userId: number,
): Promise<UserPreferencesData> {
  const { data, error } = await supabase.rpc("preferensi_saya", {
    p_user_id: userId,
  });

  if (!error && data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (!("error" in obj)) {
      return normalizePrefs(obj, userId);
    }
    throw new Error(String(obj.error || "ERR_PREFS"));
  }

  // Fallback direct SELECT jika RPC belum muncul di schema cache
  const fb = await supabase
    .from("osis_user_preferences")
    .select("user_id, menu_favorit, tema, sidebar, dashboard, extra, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (fb.error) {
    throw error || fb.error;
  }

  return normalizePrefs(
    (fb.data as Record<string, unknown> | null) || null,
    userId,
  );
}

export async function saveUserPreferences(
  userId: number,
  patch: UserPreferencesPatch,
): Promise<UserPreferencesData> {
  const { data, error } = await supabase.rpc("simpan_preferensi_saya", {
    p_user_id: userId,
    p_patch: patch,
  });

  if (error) throw error;

  const obj = (data || {}) as Record<string, unknown>;
  if ("error" in obj) {
    throw new Error(String(obj.error || "Gagal menyimpan preferensi."));
  }

  return normalizePrefs(
    asObj(obj.data) as Record<string, unknown>,
    userId,
  );
}
