import {
  normText,
  type AbsensiPanitiaRow,
  type PanitiaStatus,
} from "@/api/absensi";

export interface RosterCandidate {
  nama: string;
  tahun: number | null;
  jabatan: string;
  kelas: string;
  angkatan_id: number | null;
}

export interface RekapAcara {
  rows: AbsensiPanitiaRow[];
  total: number;
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  tidak: number;
  belum: number;
}

export const VALID_PANITIA_STATUS: ReadonlySet<string> = new Set([
  "belum",
  "hadir",
  "izin",
  "sakit",
  "alpha",
]);

export function parseNamaBebas(raw: string): string[] {
  const parts = String(raw || "").split(/[,;\r\n]+/);
  const seen = new Set<string>();
  const hasil: string[] = [];
  for (const p of parts) {
    let s = p.trim();
    if (!s) continue;
    const stripped = s.replace(/^(?:[-•*]|\d+[.)])\s+/, "").trim();
    if (stripped) s = stripped;
    s = s.slice(0, 80).trim();
    if (!s) continue;
    const k = normText(s);
    if (seen.has(k)) continue;
    seen.add(k);
    hasil.push(s);
  }
  return hasil;
}

export function panitiaStatusBadgeVariant(
  st: PanitiaStatus,
): "green" | "yellow" | "secondary" | "default" | "outline" {
  if (st === "hadir") return "green";
  if (st === "izin") return "yellow";
  if (st === "sakit") return "secondary";
  if (st === "alpha") return "default";
  return "outline";
}

export function hitungRekapAcara(rows: AbsensiPanitiaRow[]): RekapAcara {
  let hadir = 0;
  let izin = 0;
  let sakit = 0;
  let alpha = 0;
  let belum = 0;
  for (const r of rows) {
    if (r.status === "hadir") hadir += 1;
    else if (r.status === "izin") izin += 1;
    else if (r.status === "sakit") sakit += 1;
    else if (r.status === "alpha") alpha += 1;
    else belum += 1;
  }
  return {
    rows,
    total: rows.length,
    hadir,
    izin,
    sakit,
    alpha,
    tidak: izin + sakit + alpha,
    belum,
  };
}
