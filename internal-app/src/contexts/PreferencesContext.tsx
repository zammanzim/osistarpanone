import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchUserPreferences,
  saveUserPreferences,
  type DashboardPrefs,
  type SidebarPrefs,
  type UserPreferencesData,
  type UserPreferencesPatch,
} from "@/api/preferences";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemePrefs } from "@/contexts/ThemeContext";
import {
  DEFAULT_PINS,
  MAX_PINS,
  readUserPins,
  writeUserPins,
} from "@/lib/menu";

const RAIL_STORAGE_KEY = "osis_internal_sidebar_collapsed";
const CLOSED_GROUPS_KEY = "osis_internal_closed_groups";
const SIDEBAR_WIDTH_KEY = "osis_internal_sidebar_width";
const DASH_PREFS_KEY = "osis_internal_dash_prefs_v1";
const EXTRA_PREFS_KEY = "osis_internal_extra_prefs_v1";

function clampSidebarWidth(val: unknown): number | undefined {
  const n = Number(val);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(440, Math.max(216, Math.round(n)));
}

function readLocalExtra(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(EXTRA_PREFS_KEY);
    if (raw) {
      const obj = JSON.parse(raw) as unknown;
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        return obj as Record<string, unknown>;
      }
    }
  } catch {
    // Abaikan
  }
  return {};
}

function writeLocalExtra(next: Record<string, unknown>) {
  try {
    localStorage.setItem(EXTRA_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Abaikan
  }
}

function readLocalSidebar(): SidebarPrefs {
  let collapsed = false;
  let closedGroups: string[] = [];
  let width: number | undefined;
  try {
    collapsed = localStorage.getItem(RAIL_STORAGE_KEY) === "1";
    const raw = localStorage.getItem(CLOSED_GROUPS_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as unknown;
      if (Array.isArray(arr)) closedGroups = arr.map(String);
    }
    const rawWidth = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    if (rawWidth !== null) {
      width = clampSidebarWidth(rawWidth);
    }
  } catch {
    // Abaikan
  }
  return { collapsed, closedGroups, ...(width !== undefined ? { width } : {}) };
}

function writeLocalSidebar(next: SidebarPrefs) {
  try {
    if (typeof next.collapsed === "boolean") {
      localStorage.setItem(RAIL_STORAGE_KEY, next.collapsed ? "1" : "0");
    }
    if (Array.isArray(next.closedGroups)) {
      localStorage.setItem(
        CLOSED_GROUPS_KEY,
        JSON.stringify(next.closedGroups),
      );
    }
    const clampedWidth = clampSidebarWidth(next.width);
    if (clampedWidth !== undefined) {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clampedWidth));
    }
  } catch {
    // Abaikan
  }
}

function readLocalDashboard(): DashboardPrefs {
  try {
    const raw = localStorage.getItem(DASH_PREFS_KEY);
    if (raw) {
      const obj = JSON.parse(raw) as Partial<DashboardPrefs>;
      return {
        prefScope:
          obj.prefScope === "global" || obj.prefScope === "pribadi"
            ? obj.prefScope
            : undefined,
        prokerScope:
          obj.prokerScope === "global" || obj.prokerScope === "sekbid"
            ? obj.prokerScope
            : undefined,
      };
    }
  } catch {
    // Abaikan
  }
  return {};
}

function writeLocalDashboard(next: DashboardPrefs) {
  try {
    localStorage.setItem(DASH_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Abaikan
  }
}

interface PreferencesContextValue {
  menuFavorit: string[];
  sidebar: SidebarPrefs;
  dashboard: DashboardPrefs;
  extra: Record<string, unknown>;
  isLoaded: boolean;
  isSaving: boolean;
  lastSyncedAt: string | null;
  setMenuFavorit: (next: string[]) => void;
  toggleMenuFavorit: (id: string, opts?: { prepend?: boolean }) => void;
  resetMenuFavorit: () => void;
  setSidebarPrefs: (patch: Partial<SidebarPrefs>) => void;
  setDashboardPrefs: (patch: Partial<DashboardPrefs>) => void;
  setExtraPref: (key: string, value: unknown) => void;
}

const PreferencesContext = React.createContext<PreferencesContextValue | null>(
  null,
);

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const { user, isSimulasi } = useAuth();
  const { hydratePrefsFromDb, subscribeUserThemeChange } = useTheme();

  const userId = user?.id ?? null;

  const [menuFavorit, setMenuFavoritState] = React.useState<string[]>(() =>
    readUserPins(userId),
  );
  const [sidebar, setSidebarState] = React.useState<SidebarPrefs>(
    readLocalSidebar,
  );
  const [dashboard, setDashboardState] = React.useState<DashboardPrefs>(
    readLocalDashboard,
  );
  const [extra, setExtraState] = React.useState<Record<string, unknown>>(
    readLocalExtra,
  );
  const [isSaving, setIsSaving] = React.useState(false);
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string | null>(null);

  // Batch, debounce 600ms & single-flight queue biar klik cepat tidak balapan / mental B -> A -> B
  const pendingPatchRef = React.useRef<UserPreferencesPatch | null>(null);
  const flushTimerRef = React.useRef<number | null>(null);
  const inFlightRef = React.useRef(false);
  const localMutationSeqRef = React.useRef(0);
  const hydratedUserIdRef = React.useRef<number | null>(null);
  const activeUserIdRef = React.useRef<number | null>(userId);
  activeUserIdRef.current = userId;
  const errorNotifiedRef = React.useRef(false);

  const flushToDb = React.useCallback(
    async (targetUserId: number) => {
      if (
        inFlightRef.current ||
        !pendingPatchRef.current ||
        activeUserIdRef.current !== targetUserId
      ) {
        return;
      }

      const toSend = pendingPatchRef.current;
      pendingPatchRef.current = null;
      const seqAtSend = localMutationSeqRef.current;

      inFlightRef.current = true;
      setIsSaving(true);
      try {
        const saved = await saveUserPreferences(targetUserId, toSend);
        if (activeUserIdRef.current !== targetUserId) return;

        // Kunci hydratedUserId sebelum setQueryData agar echo hasil save sendiri tidak pernah re-hydrate UI
        hydratedUserIdRef.current = targetUserId;
        errorNotifiedRef.current = false;

        if (localMutationSeqRef.current === seqAtSend) {
          setLastSyncedAt(saved.updated_at || new Date().toISOString());
          queryClient.setQueryData<UserPreferencesData>(
            ["user-preferences", targetUserId],
            saved,
          );
        }
      } catch (err) {
        if (activeUserIdRef.current === targetUserId && !errorNotifiedRef.current) {
          errorNotifiedRef.current = true;
          toast.error(
            err instanceof Error
              ? `Preferensi tersimpan lokal (gagal sinkron DB: ${err.message})`
              : "Preferensi tersimpan lokal — gagal sinkron ke DB.",
          );
        }
      } finally {
        inFlightRef.current = false;
        if (
          activeUserIdRef.current === targetUserId &&
          pendingPatchRef.current
        ) {
          if (flushTimerRef.current === null) {
            flushTimerRef.current = window.setTimeout(() => {
              flushTimerRef.current = null;
              void flushToDb(targetUserId);
            }, 250);
          }
        } else {
          setIsSaving(false);
        }
      }
    },
    [queryClient],
  );

  const enqueuePatch = React.useCallback(
    (patch: UserPreferencesPatch) => {
      // Jangan pernah menimpa preferensi DB akun target saat Mode Uji Super Admin
      if (!userId || isSimulasi) return;

      localMutationSeqRef.current += 1;

      const cur = pendingPatchRef.current || {};
      const merged: UserPreferencesPatch = { ...cur };

      if ("menu_favorit" in patch) {
        merged.menu_favorit = patch.menu_favorit;
      }
      if ("tema" in patch) {
        merged.tema =
          patch.tema && Object.keys(patch.tema).length > 0
            ? { ...(cur.tema || {}), ...patch.tema }
            : patch.tema;
      }
      if ("sidebar" in patch) {
        merged.sidebar =
          patch.sidebar && Object.keys(patch.sidebar).length > 0
            ? { ...(cur.sidebar || {}), ...patch.sidebar }
            : patch.sidebar;
      }
      if ("dashboard" in patch) {
        merged.dashboard =
          patch.dashboard && Object.keys(patch.dashboard).length > 0
            ? { ...(cur.dashboard || {}), ...patch.dashboard }
            : patch.dashboard;
      }
      if ("extra" in patch) {
        merged.extra =
          patch.extra && Object.keys(patch.extra).length > 0
            ? { ...(cur.extra || {}), ...patch.extra }
            : patch.extra;
      }

      pendingPatchRef.current = merged;

      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      const uidSnapshot = userId;
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        void flushToDb(uidSnapshot);
      }, 600);
    },
    [userId, isSimulasi, flushToDb],
  );

  // Flush segera jika tab disembunyikan atau halaman ditutup agar perubahan terakhir dalam jendela 600ms tidak hilang
  React.useEffect(() => {
    const flushNow = () => {
      const uid = activeUserIdRef.current;
      if (!uid || !pendingPatchRef.current || inFlightRef.current) return;
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      void flushToDb(uid);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushNow();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushNow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushNow);
    };
  }, [flushToDb]);

  // Reset bersih saat ganti akun
  React.useEffect(() => {
    localMutationSeqRef.current = 0;
    hydratedUserIdRef.current = null;
    pendingPatchRef.current = null;
    setMenuFavoritState(readUserPins(userId));
    setLastSyncedAt(null);
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, [userId]);

  React.useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  // Tarik preferensi akun dari Supabase saat user login/berganti
  const prefsQuery = useQuery({
    queryKey: ["user-preferences", userId],
    queryFn: () => fetchUserPreferences(userId!),
    enabled: Boolean(userId),
    staleTime: 5 * 60_000,
  });

  // Hydrate sekali per userId agar hasil save sendiri atau refetch lambat tidak pernah membalikkan state UI
  React.useEffect(() => {
    if (!userId || !prefsQuery.data) return;
    if (hydratedUserIdRef.current === userId) return;

    // Jika user sudah mengubah preferensi lokal sebelum fetch awal selesai, jangan timpa
    if (
      localMutationSeqRef.current > 0 ||
      pendingPatchRef.current !== null ||
      inFlightRef.current
    ) {
      hydratedUserIdRef.current = userId;
      return;
    }

    const remote = prefsQuery.data;
    hydratedUserIdRef.current = userId;

    // 1. Menu Favorit
    if (remote.menu_favorit !== null) {
      const synced = writeUserPins(userId, remote.menu_favorit);
      setMenuFavoritState(synced);
    }

    // 2. Tema (skip menimpa tema lokal Super Admin saat sedang Mode Uji)
    if (
      !isSimulasi &&
      remote.tema &&
      Object.keys(remote.tema).length > 0
    ) {
      hydratePrefsFromDb(remote.tema);
    }

    // 3. Sidebar
    if (remote.sidebar && Object.keys(remote.sidebar).length > 0) {
      setSidebarState((prev) => {
        const nextWidth = clampSidebarWidth(remote.sidebar.width) ?? prev.width;
        const next: SidebarPrefs = {
          collapsed:
            typeof remote.sidebar.collapsed === "boolean"
              ? remote.sidebar.collapsed
              : prev.collapsed,
          closedGroups: Array.isArray(remote.sidebar.closedGroups)
            ? remote.sidebar.closedGroups.map(String)
            : prev.closedGroups,
          ...(nextWidth !== undefined ? { width: nextWidth } : {}),
        };
        if (!isSimulasi) writeLocalSidebar(next);
        return next;
      });
    }

    // 4. Dashboard
    if (remote.dashboard && Object.keys(remote.dashboard).length > 0) {
      setDashboardState((prev) => {
        const next: DashboardPrefs = {
          prefScope:
            remote.dashboard.prefScope === "global" ||
            remote.dashboard.prefScope === "pribadi"
              ? remote.dashboard.prefScope
              : prev.prefScope,
          prokerScope:
            remote.dashboard.prokerScope === "global" ||
            remote.dashboard.prokerScope === "sekbid"
              ? remote.dashboard.prokerScope
              : prev.prokerScope,
        };
        if (!isSimulasi) writeLocalDashboard(next);
        return next;
      });
    }

    // 5. Extra
    if (remote.extra && Object.keys(remote.extra).length > 0) {
      setExtraState((prev) => {
        const next = { ...prev, ...remote.extra };
        if (!isSimulasi) writeLocalExtra(next);
        return next;
      });
    }

    setLastSyncedAt(remote.updated_at);
  }, [userId, isSimulasi, prefsQuery.data, hydratePrefsFromDb]);

  // Auto-sync perubahan Tema (dari /tema atau toggle Mode Gelap di Header) ke DB
  React.useEffect(() => {
    return subscribeUserThemeChange((nextTema: ThemePrefs) => {
      enqueuePatch({ tema: nextTema });
    });
  }, [subscribeUserThemeChange, enqueuePatch]);

  const setMenuFavorit = React.useCallback(
    (next: string[]) => {
      const clean = writeUserPins(userId, next);
      setMenuFavoritState(clean);
      enqueuePatch({ menu_favorit: clean });
    },
    [userId, enqueuePatch],
  );

  const toggleMenuFavorit = React.useCallback(
    (id: string, opts?: { prepend?: boolean }) => {
      setMenuFavoritState((prev) => {
        const exists = prev.includes(id);
        if (!exists && prev.length >= MAX_PINS && !opts?.prepend) {
          toast.info(
            `Maksimal ${MAX_PINS} menu favorit — lepas salah satu dulu ya.`,
          );
          return prev;
        }
        const next = exists
          ? prev.filter((x) => x !== id)
          : opts?.prepend
            ? [id, ...prev].slice(0, MAX_PINS)
            : [...prev, id].slice(0, MAX_PINS);
        const clean = writeUserPins(userId, next);
        enqueuePatch({ menu_favorit: clean });
        return clean;
      });
    },
    [userId, enqueuePatch],
  );

  const resetMenuFavorit = React.useCallback(() => {
    const clean = writeUserPins(userId, DEFAULT_PINS);
    setMenuFavoritState(clean);
    enqueuePatch({ menu_favorit: null });
  }, [userId, enqueuePatch]);

  const setSidebarPrefs = React.useCallback(
    (patch: Partial<SidebarPrefs>) => {
      setSidebarState((prev) => {
        const next: SidebarPrefs = { ...prev, ...patch };
        if (!isSimulasi) writeLocalSidebar(next);
        return next;
      });
      enqueuePatch({ sidebar: patch });
    },
    [isSimulasi, enqueuePatch],
  );

  const setDashboardPrefs = React.useCallback(
    (patch: Partial<DashboardPrefs>) => {
      setDashboardState((prev) => {
        const next: DashboardPrefs = { ...prev, ...patch };
        if (!isSimulasi) writeLocalDashboard(next);
        return next;
      });
      enqueuePatch({ dashboard: patch });
    },
    [isSimulasi, enqueuePatch],
  );

  const setExtraPref = React.useCallback(
    (key: string, value: unknown) => {
      setExtraState((prev) => {
        const next = { ...prev, [key]: value };
        if (!isSimulasi) writeLocalExtra(next);
        return next;
      });
      enqueuePatch({ extra: { [key]: value } });
    },
    [isSimulasi, enqueuePatch],
  );

  const value = React.useMemo<PreferencesContextValue>(
    () => ({
      menuFavorit,
      sidebar,
      dashboard,
      extra,
      isLoaded: prefsQuery.isFetched,
      isSaving,
      lastSyncedAt,
      setMenuFavorit,
      toggleMenuFavorit,
      resetMenuFavorit,
      setSidebarPrefs,
      setDashboardPrefs,
      setExtraPref,
    }),
    [
      menuFavorit,
      sidebar,
      dashboard,
      extra,
      prefsQuery.isFetched,
      isSaving,
      lastSyncedAt,
      setMenuFavorit,
      toggleMenuFavorit,
      resetMenuFavorit,
      setSidebarPrefs,
      setDashboardPrefs,
      setExtraPref,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = React.useContext(PreferencesContext);
  if (!ctx) {
    throw new Error(
      "usePreferences harus dipakai di dalam PreferencesProvider.",
    );
  }
  return ctx;
}

/**
 * Preferensi mode tampilan (grid/list/table/month) yang sinkron ke DB (`extra[prefKey]`)
 * dengan cache `localStorage` instan 0ms dan kompatibel dengan key lokal lama.
 */
export function useViewModePref<T extends string>(
  prefKey: string,
  allowed: readonly T[],
  fallback: T,
  legacyLocalKey?: string,
): readonly [T, (next: T) => void] {
  const { extra, setExtraPref } = usePreferences();
  const allowedRef = React.useRef(allowed);
  allowedRef.current = allowed;

  const isAllowed = (val: unknown): val is T =>
    typeof val === "string" && (allowedRef.current as readonly string[]).includes(val);

  const remoteVal = extra[prefKey];

  const [mode, setModeState] = React.useState<T>(() => {
    if (isAllowed(remoteVal)) return remoteVal;
    if (legacyLocalKey) {
      try {
        const raw = localStorage.getItem(legacyLocalKey);
        if (isAllowed(raw)) return raw;
      } catch {
        // Abaikan
      }
    }
    return fallback;
  });

  React.useEffect(() => {
    if (isAllowed(remoteVal)) {
      setModeState(remoteVal);
      if (legacyLocalKey) {
        try {
          localStorage.setItem(legacyLocalKey, remoteVal);
        } catch {
          // Abaikan
        }
      }
    }
  }, [remoteVal, legacyLocalKey]);

  const setMode = React.useCallback(
    (next: T) => {
      setModeState(next);
      setExtraPref(prefKey, next);
      if (legacyLocalKey) {
        try {
          localStorage.setItem(legacyLocalKey, next);
        } catch {
          // Abaikan
        }
      }
    },
    [prefKey, legacyLocalKey, setExtraPref],
  );

  return [mode, setMode] as const;
}
