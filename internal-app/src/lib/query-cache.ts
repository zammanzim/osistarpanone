import type { QueryClient } from "@tanstack/react-query";

const STORAGE_KEY = "osis_internal_qcache_v1";
const MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 jam
const MAX_TOTAL_BYTES = 1_600_000; // ~1.6 MB batas aman localStorage
const MAX_ENTRY_BYTES = 280_000; // Skip 1 entry raksasa agar tidak makan kuota

// Query kunci yang tidak perlu dipersist ke localStorage
const SKIP_PREFIXES = new Set(["osis-visitor"]);

interface PersistedEntry {
  queryKey: readonly unknown[];
  queryHash: string;
  data: unknown;
  dataUpdatedAt: number;
}

interface PersistedBlob {
  v: 1;
  savedAt: number;
  entries: PersistedEntry[];
}

export function clearQueryCacheStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Abaikan error storage
  }
}

/**
 * Hydrate QueryClient secara sinkron dari localStorage saat boot (pola SWR db.js lama).
 * Data langsung tampil 0ms, lalu TanStack Query refresh diam-diam di background bila stale.
 */
export function hydrateQueryCache(queryClient: QueryClient): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as PersistedBlob | null;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.entries)) return;

    const now = Date.now();
    for (const entry of parsed.entries) {
      if (!entry || !Array.isArray(entry.queryKey)) continue;
      if (!entry.dataUpdatedAt || now - entry.dataUpdatedAt > MAX_AGE_MS) {
        continue;
      }
      queryClient.setQueryData(entry.queryKey, entry.data, {
        updatedAt: entry.dataUpdatedAt,
      });
    }
  } catch {
    clearQueryCacheStorage();
  }
}

/**
 * Subscribe perubahan QueryClient dan simpan snapshot sukses ke localStorage (debounced).
 */
export function attachQueryCachePersistence(
  queryClient: QueryClient,
): () => void {
  let timer: number | null = null;

  const flush = () => {
    timer = null;
    try {
      const now = Date.now();
      const queries = queryClient.getQueryCache().getAll();
      const candidates: Array<{ entry: PersistedEntry; size: number }> = [];

      for (const q of queries) {
        if (q.state.status !== "success" || q.state.data === undefined) continue;
        const firstKey = String(q.queryKey[0] ?? "");
        if (SKIP_PREFIXES.has(firstKey)) continue;
        if (!q.state.dataUpdatedAt || now - q.state.dataUpdatedAt > MAX_AGE_MS) {
          continue;
        }
        const entry: PersistedEntry = {
          queryKey: q.queryKey,
          queryHash: q.queryHash,
          data: q.state.data,
          dataUpdatedAt: q.state.dataUpdatedAt,
        };
        const serialized = JSON.stringify(entry);
        if (serialized.length > MAX_ENTRY_BYTES) continue;
        candidates.push({ entry, size: serialized.length });
      }

      // Prioritaskan query paling baru diakses
      candidates.sort((a, b) => b.entry.dataUpdatedAt - a.entry.dataUpdatedAt);

      const kept: PersistedEntry[] = [];
      let total = 64;
      for (const c of candidates) {
        if (total + c.size > MAX_TOTAL_BYTES) break;
        kept.push(c.entry);
        total += c.size;
      }

      const blob: PersistedBlob = { v: 1, savedAt: now, entries: kept };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(blob));
    } catch {
      // Kalau quota browser penuh, bersihkan cache lama agar app tetap lancar
      clearQueryCacheStorage();
    }
  };

  const schedule = () => {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(flush, 550);
  };

  const unsub = queryClient.getQueryCache().subscribe((event) => {
    if (
      event.type === "updated" &&
      event.action?.type === "success"
    ) {
      schedule();
    } else if (event.type === "removed") {
      schedule();
    }
  });

  return () => {
    unsub();
    if (timer !== null) window.clearTimeout(timer);
  };
}
