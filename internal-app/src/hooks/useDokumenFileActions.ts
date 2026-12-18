import * as React from "react";
import { toast } from "sonner";
import type { DokumenRow } from "@/api/dokumen";
import { safeDownloadName } from "@/components/dokumen/dokumen-helpers";
import { copyToClipboard } from "@/components/osis/OsisContextMenu";
import { getFoto } from "@/lib/r2";

/** Aksi file dokumen bersama (unduh & salin link) untuk halaman Dokumen. */
export function useDokumenFileActions() {
  const [downloadingId, setDownloadingId] = React.useState<number | null>(null);

  const handleDownload = React.useCallback(
    async (item: DokumenRow) => {
      const url = getFoto(item.file_path);
      if (!url) {
        toast.error("File dokumen tidak tersedia.");
        return;
      }
      if (downloadingId === item.id) return;
      if (item.ukuran_bytes > 60 * 1024 * 1024) {
        window.open(url, "_blank", "noopener,noreferrer");
        toast.info("File besar — dibuka di tab baru untuk diunduh.");
        return;
      }
      setDownloadingId(item.id);
      try {
        const res = await fetch(url, { mode: "cors" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = safeDownloadName(item);
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        toast.success("File mulai diunduh.");
      } catch {
        window.open(url, "_blank", "noopener,noreferrer");
        toast.info("Membuka file di tab baru (unduh manual dari sana).");
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId],
  );

  const handleCopyLink = React.useCallback((item: DokumenRow) => {
    const url = getFoto(item.file_path);
    if (!url) {
      toast.error("Link file belum tersedia.");
      return;
    }
    copyToClipboard(url, "Link dokumen disalin!");
  }, []);

  return { downloadingId, handleDownload, handleCopyLink };
}
