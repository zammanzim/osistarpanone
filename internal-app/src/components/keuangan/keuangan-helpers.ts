import type { KasJenis } from "@/api/keuangan";

export type SortMode = "baru" | "lama" | "terbesar" | "terkecil";

export interface KasFormState {
  jenis: KasJenis;
  tanggal: string;
  nominalRaw: string;
  keterangan: string;
  kategori: string;
  divisi: string;
  pic: string;
  catatan: string;
}

export interface KeuanganKpi {
  masuk: number;
  keluar: number;
  saldo: number;
  totalTrans: number;
  nBlokKas: number;
  nNota: number;
  totalFlow: number;
  pctIn: number;
  pctOut: number;
  rasioKeluar: number;
}

export interface KategoriSummaryItem {
  name: string;
  masuk: number;
  keluar: number;
  n: number;
  total: number;
  dom: KasJenis;
}

export function hariIni(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fmtTanggal(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  try {
    const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return ymd;
  }
}

export function fmtTanggalWaktu(ts: string | null | undefined): string {
  if (!ts) return "-";
  try {
    return new Date(ts).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

export function fmtNamaBulan(ym: string): string {
  try {
    const [y, m] = ym.split("-").map(Number);
    if (!y || !m) return ym;
    return new Date(y, m - 1, 1, 12, 0, 0).toLocaleDateString("id-ID", {
      month: "short",
      year: "numeric",
    });
  } catch {
    return ym;
  }
}

export function fmtNamaBulanPanjang(ym: string): string {
  try {
    const [y, m] = ym.split("-").map(Number);
    if (!y || !m) return ym;
    return new Date(y, m - 1, 1, 12, 0, 0).toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  } catch {
    return ym;
  }
}

export function fmtBulanSingkat(ym: string): string {
  try {
    const [y, m] = ym.split("-").map(Number);
    if (!y || !m) return ym;
    return new Date(y, m - 1, 1, 12, 0, 0).toLocaleDateString("id-ID", {
      month: "short",
    });
  } catch {
    return ym;
  }
}

export function fmtTanggalHari(ymd: string | null | undefined): string {
  if (!ymd) return "Tanpa tanggal";
  try {
    const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return ymd;
  }
}

export function fmtRupiahSingkat(n: number): string {
  const abs = Math.abs(Number(n) || 0);
  const sign = n < 0 ? "−" : "";
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 0 : 1);
    return `${sign}Rp${val.replace(/\.0$/, "").replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1);
    return `${sign}Rp${val.replace(/\.0$/, "").replace(".", ",")} jt`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1);
    return `${sign}Rp${val.replace(/\.0$/, "").replace(".", ",")} rb`;
  }
  return `${sign}Rp${Math.round(abs)}`;
}
