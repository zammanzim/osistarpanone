import type { OsisUser } from "@/types/auth";

const ACCOUNT_KEY = "osis_remembered_account_v1";
const FLAG_KEY = "osis_remember_me";
const REMEMBERED_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface RememberedAccount {
  userId: number;
  username: string;
  nama: string;
  jabatan: string | null;
  savedAt: number;
}

/** Default aktif: hanya menyimpan profil ringan (username/nama) untuk prefill layar login, TANPA token. */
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
    const p = JSON.parse(raw) as
      | (Partial<RememberedAccount> & { refreshToken?: unknown })
      | null;
    if (!p || !p.userId || !p.username) return null;
    const savedAt = Number(p.savedAt || 0);
    if (savedAt > 0 && Date.now() - savedAt > REMEMBERED_TTL_MS) {
      writeAccount(null);
      return null;
    }
    const clean: RememberedAccount = {
      userId: Number(p.userId),
      username: String(p.username),
      nama: String(p.nama || p.username),
      jabatan: p.jabatan ?? null,
      savedAt,
    };
    // Bersihkan sisa refreshToken versi lama bila masih tertinggal di localStorage
    if ("refreshToken" in p && p.refreshToken !== undefined) {
      writeAccount(clean);
    }
    return clean;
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

/** Simpan profil ringan (tanpa token) agar layar login menampilkan kartu akun terakhir & prefill username. */
export function saveRememberedProfile(user: OsisUser): void {
  if (!user?.id || !user.username) return;
  writeAccount({
    userId: user.id,
    username: user.username,
    nama: user.nama || user.username,
    jabatan: user.jabatan ?? null,
    savedAt: Date.now(),
  });
}

export function forgetRememberedAccount(): void {
  writeAccount(null);
}
