import * as React from "react";
import { toast } from "sonner";
import { aktivitasCatat } from "@/lib/aktivitas";
import { clearQueryCacheStorage } from "@/lib/query-cache";
import { isNetworkError, supabase } from "@/lib/supabase";
import type { OsisAkses, PublicUser, SimulasiState } from "@/types/auth";

const USER_KEY = "osis_user";
const AKSES_KEY = "osis_akses";
const SIM_KEY = "osis_simulasi";

function readCachedUser(): PublicUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicUser> | null;
    if (!parsed || (parsed.mode !== "osis" && parsed.mode !== "biasa")) {
      localStorage.removeItem(USER_KEY);
      return null;
    }
    return parsed as PublicUser;
  } catch {
    return null;
  }
}

function readCachedAkses(): OsisAkses | null {
  try {
    const raw = localStorage.getItem(AKSES_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OsisAkses;
  } catch {
    return null;
  }
}

function readSimulasi(): SimulasiState | null {
  try {
    const raw = sessionStorage.getItem(SIM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SimulasiState | null;
    return parsed?.aktif ? parsed : null;
  } catch {
    return null;
  }
}

function clearLocalAuthCache(): void {
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(AKSES_KEY);
    localStorage.removeItem("osis_angkatan_aktif");
    sessionStorage.removeItem(SIM_KEY);
  } catch {
    // Abaikan
  }
}

interface AuthContextValue {
  user: PublicUser | null;
  aksesAsli: OsisAkses | null;
  akses: OsisAkses | null;
  simulasi: SimulasiState | null;
  isLoading: boolean;
  isOsis: boolean;
  isBiasa: boolean;
  isSuper: boolean;
  isSuperAsli: boolean;
  isSimulasi: boolean;
  bisa: (halaman: string) => boolean;
  butuh: (halaman: string, pesan?: string) => boolean;
  refreshAkses: () => Promise<OsisAkses | null>;
  setSimulasiState: (next: SimulasiState | null) => void;
  loginOsis: (u: Omit<PublicUser, "mode">) => Promise<void>;
  loginBiasa: (u: Omit<PublicUser, "mode">) => void;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<PublicUser | null>(readCachedUser);
  const [aksesAsli, setAksesAsli] = React.useState<OsisAkses | null>(readCachedAkses);
  const [simulasi, setSimulasi] = React.useState<SimulasiState | null>(readSimulasi);
  const [isLoading, setIsLoading] = React.useState(true);

  const isSuperAsli = Boolean(user?.mode === "osis" && aksesAsli?.super === true);
  const activeSim = isSuperAsli && simulasi?.aktif ? simulasi : null;

  // Pastikan simulasi langsung dibersihkan jika bukan super asli
  React.useEffect(() => {
    if (simulasi && !isSuperAsli && !isLoading) {
      setSimulasi(null);
      try {
        sessionStorage.removeItem(SIM_KEY);
      } catch {
        // ignore
      }
    }
  }, [simulasi, isSuperAsli, isLoading]);

  const akses = React.useMemo<OsisAkses | null>(() => {
    if (!user || user.mode !== "osis") return null;
    if (!aksesAsli) return null;
    if (!activeSim) return aksesAsli;
    return {
      halaman: activeSim.mode === "baca" ? [] : activeSim.halaman || [],
      sekbid_id: activeSim.mode === "baca" ? null : (activeSim.sekbid_id ?? null),
      sekbid_nama: activeSim.mode === "baca" ? null : (activeSim.sekbid_nama ?? null),
      super: false,
      angkatan_id: activeSim.angkatan_id ?? aksesAsli.angkatan_id ?? null,
      angkatan: activeSim.angkatan ?? aksesAsli.angkatan ?? null,
      lintas_angkatan: false,
    };
  }, [user, aksesAsli, activeSim]);

  const refreshAksesFor = React.useCallback(async (u: PublicUser | null) => {
    if (!u || u.mode !== "osis" || !u.id) {
      setAksesAsli(null);
      try {
        localStorage.removeItem(AKSES_KEY);
      } catch {
        // ignore
      }
      return null;
    }
    try {
      const { data, error } = await supabase.rpc("akses_saya", { p_user_id: u.id });
      if (error || !data) return readCachedAkses();
      const raw = (Array.isArray(data) ? data[0] : data) as Partial<OsisAkses>;
      const clean: OsisAkses = {
        halaman: Array.isArray(raw.halaman) ? raw.halaman.map(String) : [],
        sekbid_id: raw.sekbid_id ?? null,
        sekbid_nama: raw.sekbid_nama ?? null,
        super: Boolean(raw.super),
        angkatan_id: raw.angkatan_id ?? u.angkatan_id ?? null,
        angkatan: raw.angkatan ?? u.angkatan ?? null,
        lintas_angkatan: Boolean(raw.lintas_angkatan),
      };
      setAksesAsli(clean);
      try {
        localStorage.setItem(AKSES_KEY, JSON.stringify(clean));
        const syncedUser: PublicUser = {
          ...u,
          angkatan_id: clean.angkatan_id,
          angkatan: clean.angkatan,
          lintas_angkatan: clean.lintas_angkatan,
        };
        setUser(syncedUser);
        localStorage.setItem(USER_KEY, JSON.stringify(syncedUser));
      } catch {
        // ignore
      }
      return clean;
    } catch {
      return readCachedAkses();
    }
  }, []);

  const refreshAkses = React.useCallback(
    () => refreshAksesFor(user),
    [refreshAksesFor, user],
  );

  // Sync Supabase Auth session saat boot (tahan offline)
  React.useEffect(() => {
    let cancelled = false;

    async function sync() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          if (!isNetworkError(error)) {
            clearLocalAuthCache();
            if (!cancelled) {
              setUser(null);
              setAksesAsli(null);
            }
          }
          return;
        }

        const session = data.session;
        if (!session?.user) {
          if (navigator.onLine !== false) {
            clearLocalAuthCache();
            if (!cancelled) {
              setUser(null);
              setAksesAsli(null);
            }
          }
          return;
        }

        const authId = session.user.id;
        const cached = readCachedUser();

        // Jika cache cocok auth_id, refresh akses di background
        if (cached && cached.auth_id === authId) {
          if (!cancelled) setUser(cached);
          if (cached.mode === "osis") {
            await refreshAksesFor(cached);
          }
          return;
        }

        // Lookup osis_users terlebih dahulu, lalu biasa_users
        const { data: osisRow } = await supabase
          .from("osis_users")
          .select("id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email")
          .eq("auth_id", authId)
          .maybeSingle();

        if (osisRow && !cancelled) {
          const nextUser: PublicUser = {
            mode: "osis",
            id: Number(osisRow.id),
            username: String(osisRow.username || ""),
            nama: String(osisRow.nama || osisRow.username || ""),
            jabatan: osisRow.jabatan,
            foto: osisRow.foto,
            bio: osisRow.bio,
            angkatan: osisRow.angkatan,
            angkatan_id: osisRow.angkatan_id,
            auth_id: osisRow.auth_id,
            auth_email: osisRow.auth_email,
          };
          setUser(nextUser);
          try {
            localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
          } catch {
            // ignore
          }
          await refreshAksesFor(nextUser);
          return;
        }

        const { data: biasaRow } = await supabase
          .from("biasa_users")
          .select("id, username, nama, auth_id, auth_email")
          .eq("auth_id", authId)
          .maybeSingle();

        if (biasaRow && !cancelled) {
          const nextUser: PublicUser = {
            mode: "biasa",
            id: Number(biasaRow.id),
            username: String(biasaRow.username || ""),
            nama: String(biasaRow.nama || biasaRow.username || ""),
            auth_id: biasaRow.auth_id,
            auth_email: biasaRow.auth_email,
          };
          setUser(nextUser);
          setAksesAsli(null);
          try {
            localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
            localStorage.removeItem(AKSES_KEY);
          } catch {
            // ignore
          }
          return;
        }

        // Session yatim -> signOut lokal saja
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        clearLocalAuthCache();
        if (!cancelled) {
          setUser(null);
          setAksesAsli(null);
        }
      } catch (err) {
        if (!isNetworkError(err)) {
          // Jangan hapus cache pada error jaringan sementara
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void sync();
    return () => {
      cancelled = true;
    };
  }, [refreshAksesFor]);

  const bisa = React.useCallback(
    (halaman: string): boolean => {
      if (!user || user.mode !== "osis" || !akses) return false;
      if (akses.super) return true;
      return akses.halaman.includes(halaman) || akses.halaman.includes("*");
    },
    [user, akses],
  );

  const butuh = React.useCallback(
    (halaman: string, pesan?: string): boolean => {
      if (bisa(halaman)) return true;
      toast.error(pesan || "Kamu tidak punya kendali atas halaman ini.");
      return false;
    },
    [bisa],
  );

  const setSimulasiState = React.useCallback(
    (next: SimulasiState | null) => {
      if (!isSuperAsli) return;
      setSimulasi(next);
      try {
        if (next?.aktif) {
          sessionStorage.setItem(SIM_KEY, JSON.stringify(next));
        } else {
          sessionStorage.removeItem(SIM_KEY);
        }
      } catch {
        // ignore
      }
    },
    [isSuperAsli],
  );

  const loginOsis = React.useCallback(
    async (u: Omit<PublicUser, "mode">) => {
      const full: PublicUser = { ...u, mode: "osis" };
      setUser(full);
      try {
        localStorage.setItem(USER_KEY, JSON.stringify(full));
      } catch {
        // ignore
      }
      await refreshAksesFor(full);
    },
    [refreshAksesFor],
  );

  const loginBiasa = React.useCallback((u: Omit<PublicUser, "mode">) => {
    const full: PublicUser = { ...u, mode: "biasa" };
    setUser(full);
    setAksesAsli(null);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(full));
      localStorage.removeItem(AKSES_KEY);
    } catch {
      // ignore
    }
  }, []);

  const logout = React.useCallback(async () => {
    if (user) {
      void aktivitasCatat("logout", "Publik", "", user);
    }
    clearLocalAuthCache();
    clearQueryCacheStorage();
    setUser(null);
    setAksesAsli(null);
    setSimulasi(null);
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // ignore
    }
  }, [user]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      aksesAsli,
      akses,
      simulasi: activeSim,
      isLoading,
      isOsis: user?.mode === "osis",
      isBiasa: user?.mode === "biasa",
      isSuper: Boolean(user?.mode === "osis" && akses?.super === true),
      isSuperAsli,
      isSimulasi: Boolean(activeSim),
      bisa,
      butuh,
      refreshAkses,
      setSimulasiState,
      loginOsis,
      loginBiasa,
      logout,
    }),
    [
      user,
      aksesAsli,
      akses,
      activeSim,
      isLoading,
      isSuperAsli,
      bisa,
      butuh,
      refreshAkses,
      setSimulasiState,
      loginOsis,
      loginBiasa,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai dalam AuthProvider");
  return ctx;
}
