import type {
  DokumenAcaraRow,
  DokumenFolderRow,
  DokumenKind,
  DokumenRow,
} from "@/api/dokumen";

export type DriveScope = "semua" | "acara" | "umum" | "sampah";
export type DriveViewMode = "list" | "grid";
export type DriveSortField = "nama" | "diubah" | "ukuran" | "tipe";
export type DriveSortDir = "asc" | "desc";

export type DriveItemKind = "acara" | "folder" | "doc";

export interface DriveItemRef {
  key: string; // "acara:12" | "folder:34" | "doc:56"
  kind: DriveItemKind;
  id: number;
}

export type DriveEntry =
  | { key: string; kind: "acara"; id: number; nama: string; row: DokumenAcaraRow }
  | { key: string; kind: "folder"; id: number; nama: string; row: DokumenFolderRow }
  | { key: string; kind: "doc"; id: number; nama: string; row: DokumenRow };

export interface DriveClipboard {
  mode: "copy" | "cut";
  items: DriveItemRef[];
}

export interface DriveUploadItem {
  id: string;
  fileName: string;
  size: number;
  targetLabel: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

export interface DriveDropTarget {
  type: "acara" | "folder" | "umum-root";
  acaraId: number | null;
  folderId: number | null;
}

export interface DriveFilterState {
  tahun: string;
  divisi: string;
  tipe: DokumenKind | "";
}

export const DRIVE_DRAG_MIME = "application/x-osis-drive-items";

export function makeItemKey(kind: DriveItemKind, id: number): string {
  return `${kind}:${id}`;
}

export function parseItemKey(key: string): DriveItemRef | null {
  const m = /^(acara|folder|doc):(\d+)$/.exec(key);
  if (!m) return null;
  return {
    key,
    kind: m[1] as DriveItemKind,
    id: Number(m[2]),
  };
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const now = Date.now();
  const diffSec = Math.round((now - d.getTime()) / 1000);
  if (diffSec < 60 && diffSec >= -60) return "Baru saja";
  if (diffSec < 3600 && diffSec > 0) return `${Math.floor(diffSec / 60)} mnt lalu`;
  if (diffSec < 86400 && diffSec > 0) return `${Math.floor(diffSec / 3600)} jam lalu`;
  if (diffSec < 7 * 86400 && diffSec > 0) return `${Math.floor(diffSec / 86400)} hari lalu`;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

export function daysSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
}
