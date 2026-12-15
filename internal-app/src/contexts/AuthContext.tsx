import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  aksesSaya,
  getAngkatanList,
  getOsisUserByAuthId,
  loginOsisWithUsername,
} from "@/lib/auth-api";
import { aktivitasCatat } from "@/lib/aktivitas";
import { clearQueryCacheStorage } from "@/lib/query-cache";
import {
  dropRememberedToken,
  forgetRememberedAccount,
  isRememberEnabled,
  readRememberedAccount,
  saveRememberedProfile,
  saveRememberedWithToken,
  setRememberEnabled,
} from "@/lib/remembered-account";
import {
  clearStoredSupabaseSession,
  hasStoredSupabaseSession,
  isDefinitiveAuthError,
  isNetworkError,
  readStoredRefreshToken,
  supabase,
} from "@/lib/supabase";
import {
  resolveEffectiveHalaman,
  type AngkatanItem,
  type OsisAkses,
  type OsisUser,
  type SimulasiState,
} from "@/types/auth";

const KEYS = {
  USER: "osis_internal_user",
  AKSES: "osis_internal_akses",
  ANGKATAN_AKTIF: "osis_internal_angkatan_aktif",
  ANGKATAN_LIST: "osis_internal_angkatan_list",
  SIMULASI: "osis_internal_simulasi",
} as const;

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage, key: string, value: unknown) {
  try {
    if (value === null || value === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan error storage
  }
}

export interface AuthContextValue {
  user: OsisUser | null;
  userAsli: OsisUser | null;
  akses: OsisAkses | null;
  aksesAsli: OsisAkses | null;
  angkatanList: AngkatanItem[];
  angkatanAktif: number | null;
  angkatanAktifObj: AngkatanItem | null;
  loading: boolean;
  isAuthenticated: boolean;
  isSuper: boolean;
  isSuperAsli: boolean;
  isLintasAngkatan: boolean;
  simulasi: SimulasiState | null;
  isSimulasi: boolean;
  bisa: (halaman: string) => boolean;
  butuh: (halaman: string, pesan?: string) => boolean;
  login: (
    username: string,
    password: string,
    remember?: boolean,
  ) => Promise<void>;
  /** Masuk lagi sebagai akun yang diingat (tanpa password) lewat token tersimpan. */
  resumeRemembered: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  setAngkatanAktif: (id: number | null) => void;
  setSimulasi: (sim: SimulasiState | null) => void;
  clearSimulasi: () => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const [userAsli, setUserAsli] = React.useState<OsisUser | null>(() =>
    readJson<OsisUser>(localStorage, KEYS.USER),
  );
  const [aksesAsli, setAksesAsli] = React.useState<OsisAkses | null>(() =>
    readJson<OsisAkses>(localStorage, KEYS.AKSES),
  );
  const [angkatanList, setAngkatanList] = React.useState<AngkatanItem[]>(
    () => readJson<AngkatanItem[]>(localStorage, KEYS.ANGKATAN_LIST) || [],
  );
  const [savedAngkatanId, setSavedAngkatanId] = React.useState<number | null>(
    () => {
      try {
        const n = Number(localStorage.getItem(KEYS.ANGKATAN_AKTIF) || 0);
        return n > 0 ? n : null;
      } catch {
        return null;
      }
    },
  );
  const [simulasi, setSimulasiState] = React.useState<SimulasiState | null>(
    () => readJson<SimulasiState>(sessionStorage, KEYS.SIMULASI),
  );
  const [loading, setLoading] = React.useState(true);

  const clearLocal = React.useCallback(() => {
    setUserAsli(null);
    setAksesAsli(null);
    setSimulasiState(null);
    setSavedAngkatanId(null);
    writeJson(localStorage, KEYS.USER, null);
    writeJson(localStorage, KEYS.AKSES, null);
    writeJson(localStorage, KEYS.ANGKATAN_AKTIF, null);
    writeJson(sessionStorage, KEYS.SIMULASI, null);
    clearQueryCacheStorage();
  }, []);

  const isSuperAsli = Boolean(
    userAsli && userAsli.mode === "osis" && aksesAsli?.super,
  );

  const activeSimulasi = React.useMemo(() => {
    if (!simulasi?.aktif || !isSuperAsli) return null;
    if (simulasi.mode === "user" && !simulasi.target?.id) return null;
    return simulasi;
  }, [simulasi, isSuperAsli]);

  // Profil user efektif (saat mode "user", berganti ke profil target tanpa ganti sesi auth)
  const user = React.useMemo<OsisUser | null>(() => {
    if (!userAsli) return null;
    if (activeSimulasi?.mode === "user" && activeSimulasi.target) {
      const t = activeSimulasi.target;
      return {
        id: t.id,
        username: t.username,
        nama: t.nama || t.username,
        jabatan: t.jabatan || null,
        foto: t.foto ?? null,
        bio: t.bio ?? null,
        angkatan: t.angkatan || null,
        angkatan_id: t.angkatan_id ?? null,
        lintas_angkatan: Boolean(t.lintas_angkatan),
        auth_id: userAsli.auth_id ?? null,
        auth_email: `osis-${t.id}@osistarpanone.my.id`,
        mode: "osis",
      };
    }
    return userAsli;
  }, [userAsli, activeSimulasi]);

  // Akses efektif (mempertimbangkan mode simulasi super admin)
  const akses = React.useMemo<OsisAkses | null>(() => {
    if (!aksesAsli) return null;
    if (!activeSimulasi) return aksesAsli;

    if (activeSimulasi.mode === "user" && activeSimulasi.target) {
      const t = activeSimulasi.target;
      const mergedHal = resolveEffectiveHalaman(t.halaman || [], t.jabatan);
      return {
        halaman: mergedHal,
        sekbid_id: t.sekbid_id ? Number(t.sekbid_id) : null,
        sekbid_nama: t.sekbid_nama || null,
        super: Boolean(t.is_super),
        angkatan_id: t.angkatan_id ? Number(t.angkatan_id) : null,
        angkatan: t.angkatan || "",
        lintas_angkatan: Boolean(t.lintas_angkatan || t.is_super),
      };
    }

    const isCustom = activeSimulasi.mode === "custom";
    const sbId =
      isCustom && activeSimulasi.sekbid_id
        ? Number(activeSimulasi.sekbid_id)
        : null;
    return {
      ...aksesAsli,
      super: false,
      lintas_angkatan: false,
      halaman:
        isCustom && Array.isArray(activeSimulasi.halaman)
          ? activeSimulasi.halaman
          : [],
      sekbid_id: sbId,
      sekbid_nama: sbId
        ? String(activeSimulasi.sekbid_nama || `Sekbid ${sbId}`)
        : null,
      angkatan_id: activeSimulasi.angkatan_id || aksesAsli.angkatan_id || null,
      angkatan: activeSimulasi.angkatan || aksesAsli.angkatan || "",
    };
  }, [aksesAsli, activeSimulasi]);

  const isSuper = Boolean(user && user.mode === "osis" && akses?.super);

  const isLintasAngkatan = React.useMemo(() => {
    if (!user || user.mode !== "osis") return false;
    if (akses && typeof akses.lintas_angkatan === "boolean") {
      return akses.lintas_angkatan;
    }
    if (akses?.super) return true;
    if (typeof user.lintas_angkatan === "boolean") return user.lintas_angkatan;
    const jab = String(user.jabatan || "").trim().toUpperCase();
    const ang = String(user.angkatan || "").trim().toUpperCase();
    return jab === "PEMBINA" || ang === "PEMBINA";
  }, [user, akses]);

  const angkatanAktif = React.useMemo<number | null>(() => {
    if (!user || user.mode !== "osis") return null;
    if (!isLintasAngkatan) {
      if (akses?.angkatan_id) return Number(akses.angkatan_id);
      return user.angkatan_id ? Number(user.angkatan_id) : null;
    }
    if (
      savedAngkatanId &&
      (angkatanList.length === 0 ||
        angkatanList.some((x) => Number(x.id) === savedAngkatanId))
    ) {
      return savedAngkatanId;
    }
    if (user.angkatan_id && Number(user.angkatan_id) > 0) {
      return Number(user.angkatan_id);
    }
    if (angkatanList.length > 0) {
      const yr = new Date().getFullYear();
      const pick =
        angkatanList.find((x) => x.aktif && Number(x.tahun) === yr) ||
        angkatanList.find((x) => x.aktif) ||
        angkatanList[0];
      if (pick?.id) return Number(pick.id);
    }
    return null;
  }, [user, akses, isLintasAngkatan, savedAngkatanId, angkatanList]);

  const angkatanAktifObj = React.useMemo<AngkatanItem | null>(() => {
    if (!user) return null;
    if (angkatanAktif) {
      const hit = angkatanList.find((x) => Number(x.id) === angkatanAktif);
      if (hit) return hit;
    }
    return {
      id: user.angkatan_id || angkatanAktif || 0,
      nama: String(akses?.angkatan || user.angkatan || "").trim(),
      kode: "",
    };
  }, [user, akses, angkatanAktif, angkatanList]);

  const syncInFlightRef = React.useRef<Promise<void> | null>(null);

  const syncAuth = React.useCallback((): Promise<void> => {
    if (syncInFlightRef.current) return syncInFlightRef.current;

    const run = (async () => {
      try {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          return; // Offline: pertahankan sesi cache lokal
        }

        const { data, error } = await supabase.auth.getSession();
        let session = data.session;

        if (!session) {
          if (error) {
            // Hanya buang cache jika server definitif menolak token (bukan kedip 5xx / timeout)
            if (isDefinitiveAuthError(error)) {
              clearLocal();
            }
            return;
          }
          // Jika token masih ada di localStorage, coba refresh sekali sebelum menyimpulkan logout
          if (hasStoredSupabaseSession()) {
            const { data: refData, error: refErr } =
              await supabase.auth.refreshSession();
            if (refData.session) {
              session = refData.session;
            } else {
              if (refErr && isDefinitiveAuthError(refErr)) {
                clearLocal();
              }
              return;
            }
          } else {
            clearLocal();
            return;
          }
        }

        let row = await getOsisUserByAuthId(session.user.id);
        if (!row) {
          // Jangan langsung signOut — RLS osis_users mengembalikan null bila JWT baru saja kedaluwarsa.
          // Segarkan token dulu lalu cek ulang sekali.
          const { data: refData, error: refErr } =
            await supabase.auth.refreshSession();
          if (refErr) {
            if (isDefinitiveAuthError(refErr)) {
              clearLocal();
            }
            return;
          }
          const freshUid = refData.session?.user?.id || session.user.id;
          row = await getOsisUserByAuthId(freshUid);
          if (!row) {
            // Pastikan sesi di server memang hidup tapi tidak terlink ke osis_users (mis. akun biasa)
            const { data: userCheck, error: userErr } =
              await supabase.auth.getUser();
            if (userErr) {
              if (isDefinitiveAuthError(userErr)) {
                clearLocal();
              }
              return;
            }
            if (userCheck.user) {
              await supabase.auth
                .signOut({ scope: "local" })
                .catch(() => {});
              clearLocal();
            }
            return;
          }
        }

        const [freshAkses, freshAngkatan] = await Promise.all([
          aksesSaya(row.id),
          getAngkatanList().catch(() => [] as AngkatanItem[]),
        ]);

        const merged: OsisUser = {
          ...row,
          angkatan_id: freshAkses.angkatan_id ?? row.angkatan_id,
          angkatan: freshAkses.angkatan || row.angkatan,
          lintas_angkatan: freshAkses.lintas_angkatan,
        };

        setUserAsli(merged);
        setAksesAsli(freshAkses);
        writeJson(localStorage, KEYS.USER, merged);
        writeJson(localStorage, KEYS.AKSES, freshAkses);
        if (isRememberEnabled()) saveRememberedProfile(merged);

        if (freshAngkatan.length > 0) {
          setAngkatanList(freshAngkatan);
          writeJson(localStorage, KEYS.ANGKATAN_LIST, freshAngkatan);
        }
      } catch (err) {
        if (isDefinitiveAuthError(err)) {
          clearLocal();
        } else if (!isNetworkError(err)) {
          console.error("syncAuth gagal:", err);
        }
      } finally {
        setLoading(false);
        syncInFlightRef.current = null;
      }
    })();

    syncInFlightRef.current = run;
    return run;
  }, [clearLocal]);

  React.useEffect(() => {
    void syncAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        clearLocal();
        queryClient.clear();
      } else if (event === "TOKEN_REFRESHED") {
        void syncAuth();
      }
    });

    // Jaga siklus autoRefreshToken di mobile PWA / Android TWA saat keluar-masuk background
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void supabase.auth.startAutoRefresh();
        if (navigator.onLine) {
          void syncAuth();
        }
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    };
    const onOnline = () => {
      void supabase.auth.startAutoRefresh();
      void syncAuth();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);

    return () => {
      listener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
    };
  }, [syncAuth, clearLocal, queryClient]);

  const login = React.useCallback(
    async (username: string, password: string, remember = true) => {
      const prev = readJson<OsisUser>(localStorage, KEYS.USER);
      const { user: nextUser, akses: nextAkses } = await loginOsisWithUsername(
        username,
        password,
      );

      if (prev && prev.id !== nextUser.id) {
        setSavedAngkatanId(null);
        writeJson(localStorage, KEYS.ANGKATAN_AKTIF, null);
        writeJson(sessionStorage, KEYS.SIMULASI, null);
        setSimulasiState(null);
        queryClient.clear();
      }

      setUserAsli(nextUser);
      setAksesAsli(nextAkses);
      writeJson(localStorage, KEYS.USER, nextUser);
      writeJson(localStorage, KEYS.AKSES, nextAkses);
      setRememberEnabled(remember);
      if (remember) saveRememberedProfile(nextUser);
      else forgetRememberedAccount();

      const list = await getAngkatanList().catch(() => [] as AngkatanItem[]);
      if (list.length > 0) {
        setAngkatanList(list);
        writeJson(localStorage, KEYS.ANGKATAN_LIST, list);
      }

      void Promise.race([
        aktivitasCatat("login", "Login Internal", "", nextUser),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    },
    [queryClient],
  );

  const resumeRemembered = React.useCallback(async () => {
    const acc = readRememberedAccount();
    if (!acc?.refreshToken) {
      throw new Error("Sesi tersimpan tidak ada. Masukkan password untuk lanjut.");
    }
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: acc.refreshToken,
    });
    if (error || !data.session) {
      if (error && isDefinitiveAuthError(error)) {
        dropRememberedToken();
        throw new Error(
          "Sesi tersimpan sudah kedaluwarsa. Masukkan password untuk lanjut.",
        );
      }
      throw new Error("Gagal masuk. Cek koneksi internet lalu coba lagi.");
    }

    await syncAuth();
    let u = readJson<OsisUser>(localStorage, KEYS.USER);
    if (!u) {
      await syncAuth();
      u = readJson<OsisUser>(localStorage, KEYS.USER);
    }
    if (!u || u.id !== acc.userId) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      dropRememberedToken();
      throw new Error("Akun tidak valid. Masukkan password untuk lanjut.");
    }

    setRememberEnabled(true);
    void Promise.race([
      aktivitasCatat("login", "Login Internal", "", u),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  }, [syncAuth]);

  const logout = React.useCallback(async () => {
    const currentUser = userAsli;

    // "Ingat saya": simpan token supaya layar login menawarkan "Masuk sebagai ...".
    // Sesi TIDAK dicabut di server (signOut meng-invalidate token), jadi hapus lokal lalu reload bersih.
    if (currentUser && isRememberEnabled()) {
      const token = readStoredRefreshToken();
      if (token) {
        await Promise.race([
          aktivitasCatat("logout", "Internal OSIS", "", currentUser),
          new Promise((r) => setTimeout(r, 800)),
        ]);
        void supabase.auth.stopAutoRefresh();
        saveRememberedWithToken(currentUser, token);
        clearStoredSupabaseSession();
        clearLocal();
        queryClient.clear();
        window.location.replace("/login");
        return;
      }
      saveRememberedProfile(currentUser);
    } else {
      forgetRememberedAccount();
    }

    if (currentUser) {
      void aktivitasCatat("logout", "Internal OSIS", "", currentUser);
    }
    clearLocal();
    queryClient.clear();
    // scope: "local" agar logout di 1 perangkat tidak ikut mengeluarkan HP / browser lain
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  }, [userAsli, clearLocal, queryClient]);

  const setAngkatanAktif = React.useCallback(
    (id: number | null) => {
      if (!isLintasAngkatan) return;
      const num = Number(id || 0);
      const next = num > 0 ? num : null;
      setSavedAngkatanId(next);
      try {
        if (next) localStorage.setItem(KEYS.ANGKATAN_AKTIF, String(next));
        else localStorage.removeItem(KEYS.ANGKATAN_AKTIF);
      } catch {
        // Abaikan error storage
      }
      void queryClient.invalidateQueries();
    },
    [isLintasAngkatan, queryClient],
  );

  const setSimulasi = React.useCallback(
    (sim: SimulasiState | null) => {
      if (!isSuperAsli) return;
      if (!sim || !sim.aktif) {
        setSimulasiState(null);
        writeJson(sessionStorage, KEYS.SIMULASI, null);
        void queryClient.invalidateQueries();
        return;
      }
      setSimulasiState(sim);
      writeJson(sessionStorage, KEYS.SIMULASI, sim);
      void queryClient.invalidateQueries();
    },
    [isSuperAsli, queryClient],
  );

  const clearSimulasi = React.useCallback(() => {
    setSimulasiState(null);
    writeJson(sessionStorage, KEYS.SIMULASI, null);
    void queryClient.invalidateQueries();
  }, [queryClient]);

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

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      userAsli,
      akses,
      aksesAsli,
      angkatanList,
      angkatanAktif,
      angkatanAktifObj,
      loading,
      isAuthenticated: Boolean(user && user.mode === "osis"),
      isSuper,
      isSuperAsli,
      isLintasAngkatan,
      simulasi: activeSimulasi,
      isSimulasi: Boolean(activeSimulasi),
      bisa,
      butuh,
      login,
      resumeRemembered,
      logout,
      refreshAuth: syncAuth,
      setAngkatanAktif,
      setSimulasi,
      clearSimulasi,
    }),
    [
      user,
      userAsli,
      akses,
      aksesAsli,
      angkatanList,
      angkatanAktif,
      angkatanAktifObj,
      loading,
      isSuper,
      isSuperAsli,
      isLintasAngkatan,
      activeSimulasi,
      bisa,
      butuh,
      login,
      resumeRemembered,
      logout,
      syncAuth,
      setAngkatanAktif,
      setSimulasi,
      clearSimulasi,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  return ctx;
}
