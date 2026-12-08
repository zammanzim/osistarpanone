import {
  Crown,
  FileSignature,
  Flag,
  FolderOpen,
  Heart,
  Landmark,
  Languages,
  Laptop,
  Megaphone,
  Palette,
  Shield,
  Sparkles,
  Store,
  Trophy,
  UserCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AgendaRow, NamaPengurusOption } from "@/api/agenda";
import type { SekbidRow } from "@/api/kalender";

export const VIEW_STORAGE_KEY = "agenda_view_mode";
export const AGENDA_PAGE_SIZE = 24;

export type AgendaViewMode = "grid" | "list";

export interface AgendaFormState {
  sekbid_id: string;
  judul: string;
  tanggal: string;
  lokasi: string;
  deskripsi: string;
}

export interface PendingFotoFile {
  file: File;
  previewUrl: string;
}

export interface NamaGroup {
  label: string;
  names: string[];
}

export interface AgendaDayGroup {
  key: string;
  label: string;
  items: AgendaRow[];
  nSekbidHari: number;
}

export function localTodayYmd(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

export function kunciTanggal(a: AgendaRow): string {
  const t = String(a.tanggal || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : "";
}

export function labelTanggalHari(key: string): string {
  if (!key) return "Tanpa tanggal";
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function fmtTanggalPendek(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtTanggalLengkap(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  return labelTanggalHari(ymd.slice(0, 10));
}

/** Pemetaan ikon per sekbid (paritas AgendaAdmin.sekbidIcon di agenda.js) */
export function getSekbidIcon(nama: string): LucideIcon {
  const n = String(nama || "").toLowerCase();
  if (/wakil/.test(n)) return UserCheck;
  if (/ketua/.test(n)) return Crown;
  if (/sekretaris/.test(n)) return FileSignature;
  if (/bendahara/.test(n)) return Wallet;
  if (/humas/.test(n)) return Megaphone;
  if (/rohani/.test(n)) return Sparkles;
  if (/budi|pekerti/.test(n)) return Heart;
  if (/politik/.test(n)) return Landmark;
  if (/olahraga/.test(n)) return Trophy;
  if (/berbangsa|bernegara/.test(n)) return Flag;
  if (/bela/.test(n)) return Shield;
  if (/seni/.test(n)) return Palette;
  if (/bahasa/.test(n)) return Languages;
  if (/wirausaha/.test(n)) return Store;
  if (/\bit\b|teknologi|media/.test(n)) return Laptop;
  return FolderOpen;
}

export function getSekbidTone(sid: number | null | undefined): string {
  const n = Number(sid);
  return `sb-t${Number.isFinite(n) ? Math.abs(n) % 6 : 0}`;
}

/** Grup daftar pengunggah per angkatan, urut angkatan terbaru di atas (paritas agenda.js) */
export function groupNamaByAngkatan(namaList: NamaPengurusOption[]): NamaGroup[] {
  const grup: Record<string, string[]> = {};
  for (const x of namaList) {
    const g = String(x.angkatan || "").trim() || "Lainnya";
    (grup[g] = grup[g] || []).push(x.nama);
  }
  const keys = Object.keys(grup).sort((a, b) => {
    const na = /(\d+)\s*$/.exec(a);
    const nb = /(\d+)\s*$/.exec(b);
    if (na && nb) return parseInt(nb[1], 10) - parseInt(na[1], 10);
    if (na) return -1;
    if (nb) return 1;
    return a.localeCompare(b);
  });
  return keys.map((label) => ({ label, names: grup[label] }));
}

/** Kelompokkan agenda per hari (newest -> oldest), kartu di tiap hari urut master sekbid */
export function groupAgendaByDay(
  visibleRows: AgendaRow[],
  sekbidList: SekbidRow[],
): AgendaDayGroup[] {
  const orderSekbid: Record<number, number> = {};
  sekbidList.forEach((s, idx) => {
    orderSekbid[Number(s.id)] = idx;
  });

  const map: Record<string, AgendaRow[]> = {};
  for (const a of visibleRows) {
    const key = kunciTanggal(a);
    (map[key] = map[key] || []).push(a);
  }

  const keys = Object.keys(map).sort((x, y) => {
    if (x === "" && y !== "") return 1;
    if (y === "" && x !== "") return -1;
    return y.localeCompare(x);
  });

  return keys.map((key) => {
    const items = [...map[key]].sort((a, b) => {
      const ox = orderSekbid[Number(a.sekbid_id)];
      const oy = orderSekbid[Number(b.sekbid_id)];
      if (ox != null && oy != null && ox !== oy) return ox - oy;
      if (ox == null && oy != null) return 1;
      if (oy == null && ox != null) return -1;
      return (
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
      );
    });
    const nSekbidHari = new Set(items.map((a) => Number(a.sekbid_id))).size;
    return {
      key,
      label: labelTanggalHari(key),
      items,
      nSekbidHari,
    };
  });
}
