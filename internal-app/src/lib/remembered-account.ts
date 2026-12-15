import type { OsisUser } from "@/types/auth";

const ACCOUNT_KEY = "osis_remembered_account_v1";
const FLAG_KEY = "osis_remember_me";

export interface RememberedAccount {
  userId: number;
  username: string;
  nama: string;
  jabatan: string | null;
  /** Ada hanya setelah logout manual (dipakai buat "Masuk sebagai" tanpa password). */
  refreshToken: string | null;
  savedAt: number;
}

/** Default aktif (juga untuk user lama yang belum pernah menyimpan preferensi). */
export function isRememberEnabled(): boolean {
  try {
    return localStorage.getItem(FLAG_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setRememberEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(FLAG_KEY, enabled ? "1" : "0");
  } catch {
    // Abaikan error storage
  }
}

export function readRememberedAccount(): RememberedAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<RememberedAccount> | null;
    if (!p || !p.userId || !p.username) return null;
    return {
      userId: Number(p.userId),
      username: String(p.username),
      nama: String(p.nama || p.username),
      jabatan: p.jabatan ?? null,
      refreshToken: p.refreshToken ? String(p.refreshToken) : null,
      savedAt: Number(p.savedAt || 0),
    };
  } catch {
    return null;
  }
}

function writeAccount(acc: RememberedAccount | null): void {
  try {
    if (!acc) localStorage.removeItem(ACCOUNT_KEY);
    else localStorage.setItem(ACCOUNT_KEY, JSON.stringify(acc));
  } catch {
    // Abaikan error storage
  }
}

/** Simpan profil saja (dipanggil saat sedang login) agar sesi habis tetap muncul "Masuk sebagai". */
export function saveRememberedProfile(user: OsisUser): void {
  if (!user?.id || !user.username) return;
  writeAccount({
    userId: user.id,
    username: user.username,
    nama: user.nama || user.username,
    jabatan: user.jabatan ?? null,
    refreshToken: null,
    savedAt: Date.now(),
  });
}

/** Dipanggil saat logout manual: simpan profil + refresh token terakhir. */
export function saveRememberedWithToken(
  user: OsisUser,
  refreshToken: string | null,
): void {
  if (!user?.id || !user.username) return;
  writeAccount({
    userId: user.id,
    username: user.username,
    nama: user.nama || user.username,
    jabatan: user.jabatan ?? null,
    refreshToken: refreshToken || null,
    savedAt: Date.now(),
  });
}

/** Token sudah tidak valid: sisakan profil, minta password. */
export function dropRememberedToken(): void {
  const acc = readRememberedAccount();
  if (acc) writeAccount({ ...acc, refreshToken: null });
}

export function forgetRememberedAccount(): void {
  writeAccount(null);
}
