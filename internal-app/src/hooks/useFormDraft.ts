import * as React from "react";
import {
  clearFormDraft,
  readFilesDraft,
  readTextDraft,
  writeFilesDraft,
  writeTextDraft,
} from "@/lib/form-draft";

const EMPTY_FILES: File[] = [];

function filesSignature(files: File[]): string {
  if (files.length === 0) return "";
  return files
    .map((f) => `${f.name}:${f.size}:${f.lastModified}:${f.type}`)
    .join("|");
}

function safeJson(val: unknown): string {
  try {
    return JSON.stringify(val);
  } catch {
    return "";
  }
}

export interface UseFormDraftOptions<T> {
  /** Kunci unik draft (mis. makeDraftKey(user?.id, "agenda", editingId ? `edit:${editingId}` : "create")). Null = nonaktif. */
  draftKey: string | null;
  /** True selama form terbuka / aktif dipakai user. */
  active: boolean;
  /** Nilai form saat ini (teks, tanggal, dropdown, checkbox, array). JANGAN simpan password! */
  data: T;
  /** File media yang sedang dipilih user (opsional, disimpan langsung ke IndexedDB). */
  files?: File[];
  /** Tentukan apakah form punya perubahan yang layak disimpan. Default: true. */
  isDirty?: (data: T, files: File[]) => boolean;
  /** Dipanggil otomatis saat draft teks ditemukan sewaktu form dibuka. */
  onRestoreData: (savedData: T) => void;
  /** Dipanggil otomatis saat draft media di IndexedDB ditemukan sewaktu form dibuka. */
  onRestoreFiles?: (savedFiles: File[]) => void;
}

export interface UseFormDraftResult {
  /** True bila form ini memulihkan draft sebelumnya (untuk menampilkan FormDraftBanner). */
  restored: boolean;
  /** Timestamp (ms) terakhir tersimpan. */
  savedAt: number | null;
  /** Jumlah file media yang ikut dipulihkan dari IndexedDB. */
  restoredFileCount: number;
  /** Hapus draft secara permanen (panggil saat submit sukses atau tombol Buang Draft). */
  clearDraft: () => void;
}

/**
 * Hook universal form persistence (localStorage sinkron + IndexedDB media + TTL 24 jam):
 * - Auto-restore teks & media saat form dibuka kembali (aman di React StrictMode).
 * - Debounce simpan teks 300ms + flush sinkron saat close app (pagehide / beforeunload / visibilitychange).
 * - Simpan file media langsung ke IndexedDB saat dipilih (tanpa tunggu close app).
 */
export function useFormDraft<T>({
  draftKey,
  active,
  data,
  files = EMPTY_FILES,
  isDirty,
  onRestoreData,
  onRestoreFiles,
}: UseFormDraftOptions<T>): UseFormDraftResult {
  const [restored, setRestored] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);
  const [restoredFileCount, setRestoredFileCount] = React.useState(0);

  const dataRef = React.useRef(data);
  const filesRef = React.useRef(files);
  // Hanya sinkronkan ref saat active=true agar reset state di closeForm() tidak menimpa data sebelum cleanup flush
  if (active) {
    dataRef.current = data;
    filesRef.current = files;
  }
  const isDirtyRef = React.useRef(isDirty);
  isDirtyRef.current = isDirty;
  const onRestoreDataRef = React.useRef(onRestoreData);
  onRestoreDataRef.current = onRestoreData;
  const onRestoreFilesRef = React.useRef(onRestoreFiles);
  onRestoreFilesRef.current = onRestoreFiles;

  const hydratedKeyRef = React.useRef<string | null>(null);
  const restoringFilesRef = React.useRef(false);
  const rebaseliningRef = React.useRef(false);
  const rebaselineRafRef = React.useRef<number | null>(null);
  const clearedKeyRef = React.useRef<string | null>(null);
  const dirtySinceOpenRef = React.useRef(false);
  const baselineJsonRef = React.useRef<string>("");
  const lastFilesSigRef = React.useRef<string>("");
  const debounceRef = React.useRef<number | null>(null);

  const flushTextNow = React.useCallback((key: string) => {
    if (!key) return;
    if (hydratedKeyRef.current !== key) return;
    if (clearedKeyRef.current === key) return;
    if (!dirtySinceOpenRef.current) return;

    const curData = dataRef.current;
    const curFiles = filesRef.current;
    const dirty = isDirtyRef.current
      ? isDirtyRef.current(curData, curFiles)
      : true;

    if (!dirty && curFiles.length === 0) {
      clearFormDraft(key);
      return;
    }

    const ts = writeTextDraft(key, curData, curFiles.length > 0);
    if (ts) setSavedAt(ts);
  }, []);

  // 1) Restore draft otomatis saat form dibuka atau draftKey berganti
  React.useEffect(() => {
    if (!active || !draftKey) {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      hydratedKeyRef.current = null;
      restoringFilesRef.current = false;
      dirtySinceOpenRef.current = false;
      setRestored(false);
      setRestoredFileCount(0);
      return;
    }

    let alive = true;
    clearedKeyRef.current = null;
    hydratedKeyRef.current = null;
    dirtySinceOpenRef.current = false;
    lastFilesSigRef.current = filesSignature(filesRef.current);

    const savedText = readTextDraft<T>(draftKey);
    if (savedText) {
      baselineJsonRef.current = safeJson(savedText.data);
      onRestoreDataRef.current(savedText.data);
      setRestored(true);
      setSavedAt(savedText.savedAt);
    } else {
      baselineJsonRef.current = safeJson(dataRef.current);
      setRestored(false);
      setSavedAt(null);
    }

    setRestoredFileCount(0);

    const shouldLoadFiles = Boolean(onRestoreFilesRef.current);
    if (shouldLoadFiles) {
      restoringFilesRef.current = true;
      void readFilesDraft(draftKey).then((savedFiles) => {
        if (!alive) return;
        if (savedFiles.length > 0 && onRestoreFilesRef.current) {
          lastFilesSigRef.current = filesSignature(savedFiles);
          onRestoreFilesRef.current(savedFiles);
          setRestored(true);
          setRestoredFileCount(savedFiles.length);
          if (!savedText) setSavedAt(Date.now());
        }
        restoringFilesRef.current = false;
        hydratedKeyRef.current = draftKey;
      });
    } else {
      // Tunggu 1 microtask/frame setelah state restore ter-commit sebelum menandai hydrated
      const raf = requestAnimationFrame(() => {
        if (!alive) return;
        hydratedKeyRef.current = draftKey;
      });
      return () => {
        alive = false;
        cancelAnimationFrame(raf);
        if (rebaselineRafRef.current !== null) {
          cancelAnimationFrame(rebaselineRafRef.current);
          rebaselineRafRef.current = null;
        }
        rebaseliningRef.current = false;
        if (debounceRef.current !== null) {
          window.clearTimeout(debounceRef.current);
          debounceRef.current = null;
        }
        flushTextNow(draftKey);
        hydratedKeyRef.current = null;
        dirtySinceOpenRef.current = false;
      };
    }

    return () => {
      alive = false;
      if (rebaselineRafRef.current !== null) {
        cancelAnimationFrame(rebaselineRafRef.current);
        rebaselineRafRef.current = null;
      }
      rebaseliningRef.current = false;
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      flushTextNow(draftKey);
      hydratedKeyRef.current = null;
      restoringFilesRef.current = false;
      dirtySinceOpenRef.current = false;
    };
  }, [active, draftKey, flushTextNow]);

  // 2) Auto-save teks ber-debounce (300ms) setiap field berubah setelah hydrated
  const curDataJson = active && draftKey ? safeJson(data) : "";
  React.useEffect(() => {
    if (!active || !draftKey) return;
    if (hydratedKeyRef.current !== draftKey) return;
    if (rebaseliningRef.current) return;
    if (curDataJson === baselineJsonRef.current && !dirtySinceOpenRef.current) {
      return;
    }

    dirtySinceOpenRef.current = true;

    const curDirty = isDirtyRef.current
      ? isDirtyRef.current(dataRef.current, filesRef.current)
      : true;
    if (clearedKeyRef.current === draftKey) {
      if (!curDirty && filesRef.current.length === 0) return;
      clearedKeyRef.current = null;
    }

    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      flushTextNow(draftKey);
    }, 300);

    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [active, draftKey, curDataJson, flushTextNow]);

  // 3) Simpan media File[] langsung ke IndexedDB begitu dipilih/dihapus (tanpa tunggu close app)
  const curFilesSig = filesSignature(files);
  React.useEffect(() => {
    if (!active || !draftKey) return;
    if (hydratedKeyRef.current !== draftKey) return;
    if (restoringFilesRef.current || rebaseliningRef.current) return;
    if (curFilesSig === lastFilesSigRef.current) return;

    lastFilesSigRef.current = curFilesSig;
    dirtySinceOpenRef.current = true;

    if (clearedKeyRef.current === draftKey && files.length > 0) {
      clearedKeyRef.current = null;
    }

    void writeFilesDraft(draftKey, files).then((ts) => {
      if (ts) setSavedAt(ts);
    });
    flushTextNow(draftKey);
  }, [active, draftKey, curFilesSig, files, flushTextNow]);

  // 4) Flush sinkron seketika jika user langsung tutup app / swipe-kill / pindah tab
  React.useEffect(() => {
    if (!active || !draftKey) return;

    const onUrgentFlush = () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      flushTextNow(draftKey);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        onUrgentFlush();
      }
    };

    window.addEventListener("pagehide", onUrgentFlush);
    window.addEventListener("beforeunload", onUrgentFlush);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pagehide", onUrgentFlush);
      window.removeEventListener("beforeunload", onUrgentFlush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, draftKey, flushTextNow]);

  const clearDraft = React.useCallback(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (rebaselineRafRef.current !== null) {
      cancelAnimationFrame(rebaselineRafRef.current);
      rebaselineRafRef.current = null;
    }
    if (draftKey) {
      clearedKeyRef.current = draftKey;
      clearFormDraft(draftKey);
    }
    dirtySinceOpenRef.current = false;
    rebaseliningRef.current = true;
    rebaselineRafRef.current = requestAnimationFrame(() => {
      rebaselineRafRef.current = null;
      baselineJsonRef.current = safeJson(dataRef.current);
      lastFilesSigRef.current = filesSignature(filesRef.current);
      rebaseliningRef.current = false;
    });
    setRestored(false);
    setSavedAt(null);
    setRestoredFileCount(0);
  }, [draftKey]);

  return {
    restored,
    savedAt,
    restoredFileCount,
    clearDraft,
  };
}
