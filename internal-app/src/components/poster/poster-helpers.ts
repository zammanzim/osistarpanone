import type { PosterRow } from "@/api/poster";

export const MAX_POSTER_BYTES = 10 * 1024 * 1024;
export const POSTER_PAGE_SIZE = 36;

export type SortKey = "baru" | "lama" | "judul";

export interface PosterStats {
  total: number;
  tahunIni: number;
  bulanIni: number;
}

export interface PosterFormState {
  judul: string;
  caption: string;
}

export function fmtTanggal(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export function fmtTanggalLengkap(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

export function safeDownloadName(item: PosterRow): string {
  const base = String(item.judul || `poster-${item.id}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const ext = (item.foto.split(".").pop() || "jpg")
    .split(/[?#]/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return `${base || `poster-${item.id}`}.${ext || "jpg"}`;
}
