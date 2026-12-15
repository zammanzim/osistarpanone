/**
 * Engine Form Persistence Hibrida (localStorage + IndexedDB):
 * - Nilai teks/angka/tanggal/dropdown/array disimpan sinkron ke localStorage
 *   agar tahan terhadap penutupan paksa app (pagehide / visibilitychange / swipe-kill).
 * - File media (File / Blob) disimpan langsung ke IndexedDB begitu dipilih,
 *   sehingga aman dari batas 5MB localStorage dan tetap ada setelah app ditutup.
 * - Setiap draft memiliki masa berlaku 24 jam (DRAFT_TTL_MS) dan dibersihkan otomatis.
 */

export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
const LOCAL_PREFIX = "osis_form_draft_v1:";
const IDB_NAME = "osis_form_drafts_v1";
const IDB_VERSION = 1;
const IDB_STORE = "files";

export interface StoredTextDraft<T> {
  v: 1;
  data: T;
  savedAt: number;
  expiresAt: number;
  hasFiles?: boolean;
}

interface StoredFileBlob {
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
}

interface StoredFilesRecord {
  key: string;
  files: StoredFileBlob[];
  savedAt: number;
  expiresAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDraftDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

export function makeDraftKey(
  userId: number | string | null | undefined,
  formId: string,
  scope = "create",
): string {
  const uid = userId ? `u${String(userId)}` : "anon";
  return `${uid}:${formId}:${scope}`;
}

export function readTextDraft<T>(key: string): StoredTextDraft<T> | null {
  if (typeof localStorage === "undefined" || !key) return null;
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTextDraft<T> | null;
    if (!parsed || parsed.v !== 1 || typeof parsed.expiresAt !== "number") {
      localStorage.removeItem(`${LOCAL_PREFIX}${key}`);
      return null;
    }
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(`${LOCAL_PREFIX}${key}`);
      void deleteFilesDraft(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeTextDraft<T>(
  key: string,
  data: T,
  hasFiles = false,
): number | null {
  if (typeof localStorage === "undefined" || !key) return null;
  try {
    const now = Date.now();
    const record: StoredTextDraft<T> = {
      v: 1,
      data,
      savedAt: now,
      expiresAt: now + DRAFT_TTL_MS,
      hasFiles,
    };
    localStorage.setItem(`${LOCAL_PREFIX}${key}`, JSON.stringify(record));
    return now;
  } catch {
    return null;
  }
}

export async function readFilesDraft(key: string): Promise<File[]> {
  if (!key) return [];
  const db = await openDraftDb();
  if (!db) return [];

  return new Promise<File[]>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as StoredFilesRecord | undefined;
        if (!rec || !Array.isArray(rec.files)) {
          resolve([]);
          return;
        }
        if (typeof rec.expiresAt === "number" && Date.now() > rec.expiresAt) {
          void deleteFilesDraft(key);
          resolve([]);
          return;
        }
        const restored: File[] = [];
        for (const item of rec.files) {
          if (!item || !item.blob) continue;
          try {
            restored.push(
              new File([item.blob], item.name || "lampiran", {
                type: item.type || item.blob.type || "application/octet-stream",
                lastModified: item.lastModified || Date.now(),
              }),
            );
          } catch {
            // Fallback bila konstruktor File tidak didukung lingkungan tertentu
            const b = item.blob as File;
            restored.push(b);
          }
        }
        resolve(restored);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function writeFilesDraft(
  key: string,
  files: File[],
): Promise<number | null> {
  if (!key) return null;
  if (files.length === 0) {
    await deleteFilesDraft(key);
    return null;
  }
  const db = await openDraftDb();
  if (!db) return null;

  const now = Date.now();
  const payload: StoredFilesRecord = {
    key,
    files: files.map((f) => ({
      name: f.name,
      type: f.type,
      lastModified: f.lastModified || now,
      blob: f,
    })),
    savedAt: now,
    expiresAt: now + DRAFT_TTL_MS,
  };

  return new Promise<number | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(payload);
      tx.oncomplete = () => resolve(now);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteFilesDraft(key: string): Promise<void> {
  if (!key) return;
  const db = await openDraftDb();
  if (!db) return;

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function clearFormDraft(key: string): void {
  if (!key) return;
  try {
    localStorage.removeItem(`${LOCAL_PREFIX}${key}`);
  } catch {
    // Abaikan
  }
  void deleteFilesDraft(key);
}

/** Hapus seluruh draft form (teks di localStorage & file di IndexedDB) saat logout atau ganti akun. */
export function clearAllFormDrafts(): void {
  if (typeof localStorage !== "undefined") {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LOCAL_PREFIX)) keys.push(k);
      }
      for (const k of keys) {
        localStorage.removeItem(k);
      }
    } catch {
      // Abaikan
    }
  }

  void openDraftDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
    } catch {
      // Abaikan
    }
  });
}

/** Bersihkan semua draft yang melewati masa berlaku 24 jam di localStorage & IndexedDB. */
export function purgeExpiredFormDrafts(): void {
  const now = Date.now();

  if (typeof localStorage !== "undefined") {
    try {
      const expiredKeys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(LOCAL_PREFIX)) continue;
        try {
          const raw = localStorage.getItem(k);
          const parsed = raw
            ? (JSON.parse(raw) as { expiresAt?: number } | null)
            : null;
          if (
            !parsed ||
            typeof parsed.expiresAt !== "number" ||
            now > parsed.expiresAt
          ) {
            expiredKeys.push(k);
          }
        } catch {
          expiredKeys.push(k);
        }
      }
      for (const k of expiredKeys) {
        localStorage.removeItem(k);
      }
    } catch {
      // Abaikan
    }
  }

  void openDraftDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const val = cursor.value as StoredFilesRecord | undefined;
        if (!val || typeof val.expiresAt !== "number" || now > val.expiresAt) {
          cursor.delete();
        }
        cursor.continue();
      };
    } catch {
      // Abaikan
    }
  });
}

export function formatDraftAge(savedAt: number | null): string {
  if (!savedAt) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
  if (diffSec < 45) return "baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return "hampir kedaluwarsa";
}
