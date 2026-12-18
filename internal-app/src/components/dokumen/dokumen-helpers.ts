import {
  File as FileIcon,
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Music,
  Presentation,
  Video,
  type LucideIcon,
} from "lucide-react";
import {
  extOfPath,
  kindOfDokumen,
  type DokumenAcaraRow,
  type DokumenKind,
  type DokumenRow,
} from "@/api/dokumen";

export const KATEGORI_DASAR = [
  "Surat",
  "Proposal",
  "LPJ",
  "Notulen",
  "SK",
  "Formulir",
  "Laporan",
  "Lainnya",
];

export type DokumenSortKey = "baru" | "lama" | "nama" | "ukuran";

export interface DokumenStats {
  total: number;
  pdf: number;
  gambar: number;
  lainnya: number;
  totalBytes: number;
  tahunIni: number;
}

export interface DokumenArsipStats {
  totalAcara: number;
  totalDokumen: number;
  totalBytes: number;
  tahunIni: number;
  dokumenLepas: number;
}

export interface DokumenKindMeta {
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  tileClass: string;
  badgeVariant: "default" | "yellow" | "green" | "secondary" | "outline" | "dark";
}

const KIND_META: Record<DokumenKind, DokumenKindMeta> = {
  pdf: {
    label: "Dokumen PDF",
    shortLabel: "PDF",
    icon: FileText,
    tileClass:
      "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
    badgeVariant: "default",
  },
  gambar: {
    label: "Gambar",
    shortLabel: "Gambar",
    icon: ImageIcon,
    tileClass:
      "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
    badgeVariant: "yellow",
  },
  video: {
    label: "Video",
    shortLabel: "Video",
    icon: Video,
    tileClass:
      "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
    badgeVariant: "secondary",
  },
  audio: {
    label: "Audio",
    shortLabel: "Audio",
    icon: Music,
    tileClass:
      "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
    badgeVariant: "green",
  },
  word: {
    label: "Dokumen Word",
    shortLabel: "Word",
    icon: FileText,
    tileClass: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
    badgeVariant: "secondary",
  },
  excel: {
    label: "Spreadsheet / CSV",
    shortLabel: "Excel",
    icon: FileSpreadsheet,
    tileClass: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
    badgeVariant: "green",
  },
  presentasi: {
    label: "Presentasi",
    shortLabel: "Slide",
    icon: Presentation,
    tileClass: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
    badgeVariant: "yellow",
  },
  teks: {
    label: "Teks & Data",
    shortLabel: "Teks",
    icon: FileCode,
    tileClass: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
    badgeVariant: "outline",
  },
  arsip: {
    label: "Arsip Kompresi",
    shortLabel: "Arsip",
    icon: FileArchive,
    tileClass: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
    badgeVariant: "dark",
  },
  lainnya: {
    label: "File Lainnya",
    shortLabel: "File",
    icon: FileIcon,
    tileClass: "bg-[var(--paper-2)] text-[var(--ink)]",
    badgeVariant: "outline",
  },
};

export function kindMeta(kind: DokumenKind): DokumenKindMeta {
  return KIND_META[kind] || KIND_META.lainnya;
}

export function rowKind(row: DokumenRow): DokumenKind {
  return kindOfDokumen(row);
}

export function kategoriLabel(raw: string | null | undefined): string {
  const val = String(raw || "").trim();
  if (!val) return "Lainnya";
  const hit = KATEGORI_DASAR.find(
    (k) => k.toLowerCase() === val.toLowerCase(),
  );
  return hit || val;
}

export function kategoriOptionsFrom(
  rows: DokumenRow[],
  current?: string,
): string[] {
  const names: string[] = [...KATEGORI_DASAR];
  const lowerSet = new Set(names.map((n) => n.toLowerCase()));
  for (const row of rows) {
    const label = kategoriLabel(row.kategori);
    if (!lowerSet.has(label.toLowerCase())) {
      lowerSet.add(label.toLowerCase());
      names.push(label);
    }
  }
  if (current) {
    const label = kategoriLabel(current);
    if (!lowerSet.has(label.toLowerCase())) {
      names.push(label);
    }
  }
  return names;
}

export function tahunOptionsFrom(
  rows: Array<{ tahun?: number | null }>,
  current?: number,
): number[] {
  const nowYear = new Date().getFullYear();
  const set = new Set<number>();
  for (let y = nowYear + 1; y >= nowYear - 8; y--) set.add(y);
  for (const row of rows) {
    if (Number.isFinite(Number(row.tahun)) && Number(row.tahun) > 1900) {
      set.add(Number(row.tahun));
    }
  }
  if (current && Number.isFinite(current) && current > 1900) set.add(current);
  return Array.from(set).sort((a, b) => b - a);
}

export function divisiOptionsFrom(
  sekbidNames: string[],
  rows: Array<{ divisi?: string | null }>,
  current?: string,
): string[] {
  const names = new Set<string>(["Umum", "BPH"]);
  for (const n of sekbidNames) {
    const clean = String(n || "").trim();
    if (clean) names.add(clean);
  }
  for (const row of rows) {
    const clean = String(row.divisi || "").trim();
    if (clean) names.add(clean);
  }
  if (current) {
    const clean = String(current).trim();
    if (clean) names.add(clean);
  }
  return Array.from(names);
}

export function formatBytes(bytes: number | null | undefined): string {
  const n = Number(bytes || 0);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) {
    return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  }
  if (n < 1024 * 1024 * 1024) {
    return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  }
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function parseTanggal(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const raw = String(iso).trim();
  if (!raw) return null;
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dateOnly) {
    const d = new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtTanggal(iso: string | null | undefined): string {
  const d = parseTanggal(iso);
  if (!d) return "";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtTanggalLengkap(iso: string | null | undefined): string {
  const d = parseTanggal(iso);
  if (!d) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function safeDownloadName(item: DokumenRow): string {
  const ext =
    extOfPath(item.file_path) ||
    (rowKind(item) === "pdf" ? "pdf" : rowKind(item) === "gambar" ? "jpg" : "bin");
  const rawBase = String(item.nama || `dokumen-${item.id}`)
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
  const base = rawBase || `dokumen-${item.id}`;
  if (base.toLowerCase().endsWith(`.${ext}`)) return base;
  return `${base}.${ext}`;
}

export function computeStats(rows: DokumenRow[]): DokumenStats {
  const curYear = new Date().getFullYear();
  let pdf = 0;
  let gambar = 0;
  let lainnya = 0;
  let totalBytes = 0;
  let tahunIni = 0;
  for (const row of rows) {
    const kind = rowKind(row);
    if (kind === "pdf") pdf++;
    else if (kind === "gambar") gambar++;
    else lainnya++;
    totalBytes += Number(row.ukuran_bytes || 0);
    if (Number(row.tahun) === curYear) tahunIni++;
  }
  return { total: rows.length, pdf, gambar, lainnya, totalBytes, tahunIni };
}

export function computeArsipStats(
  acaraRows: DokumenAcaraRow[],
  docRows: DokumenRow[],
): DokumenArsipStats {
  const curYear = new Date().getFullYear();
  let totalBytes = 0;
  let tahunIni = 0;
  let dokumenLepas = 0;
  const acaraIds = new Set(acaraRows.map((a) => a.id));
  for (const a of acaraRows) {
    if (Number(a.tahun) === curYear) tahunIni++;
  }
  for (const d of docRows) {
    totalBytes += Number(d.ukuran_bytes || 0);
    if (!d.acara_id || !acaraIds.has(d.acara_id)) dokumenLepas++;
  }
  return {
    totalAcara: acaraRows.length,
    totalDokumen: docRows.length,
    totalBytes,
    tahunIni,
    dokumenLepas,
  };
}

export function createEmptyAcaraForm(divisi = "Umum"): {
  nama: string;
  deskripsi: string;
  tanggal: string;
  lokasi: string;
  tahun: number;
  divisi: string;
} {
  return {
    nama: "",
    deskripsi: "",
    tanggal: "",
    lokasi: "",
    tahun: new Date().getFullYear(),
    divisi: divisi || "Umum",
  };
}

export function createEmptyDokumenForm(
  divisi = "Umum",
  acaraId: number | null = null,
  defaults?: Partial<{ tahun: number; divisi: string }>,
): {
  nama: string;
  kategori: string;
  tahun: number;
  divisi: string;
  deskripsi: string;
  acaraId: number | null;
} {
  return {
    nama: "",
    kategori: "Surat",
    tahun: defaults?.tahun || new Date().getFullYear(),
    divisi: defaults?.divisi || divisi || "Umum",
    deskripsi: "",
    acaraId,
  };
}
