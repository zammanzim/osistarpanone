import type { AbsensiStatus, QrDraftItem, QrSesiItem } from "@/api/absensi";

export type QrTabId = "kelola" | "scan" | "kartu";

export interface QrRosterCandidate {
  nama: string;
  tahun: number | null;
  panitiaId: number | null;
  info: string;
}

export interface QrAcaraInfo {
  id: number;
  nama_acara: string;
  tanggal: string;
}

export function toLocalDateTimeVal(dateObj: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
}

export function fmtCountdown(
  targetIso: string | null | undefined,
  nowMs: number,
): string {
  if (!targetIso) return "-";
  const target = new Date(targetIso).getTime();
  if (!Number.isFinite(target)) return "-";
  const diff = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diff <= 0) return "00:00";
  const j = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const d = diff % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return j > 0 ? `${j}:${pad(m)}:${pad(d)}` : `${pad(m)}:${pad(d)}`;
}

export function sesiTitle(s: QrSesiItem): string {
  return (
    s.kegiatan ||
    s.nama_acara ||
    (s.target === "panitia"
      ? "Absen Panitia"
      : s.target === "kegiatan"
        ? "Absensi Kegiatan"
        : "Absensi Rutin")
  );
}

export function metodeLabel(m: QrDraftItem["metode"]): string {
  if (m === "scan_sesi") return "Scan QR";
  if (m === "scan_kartu") return "Scan Kartu";
  return "Manual";
}

export function statusBadgeVariant(
  status: AbsensiStatus,
): "green" | "yellow" | "secondary" | "default" {
  if (status === "hadir") return "green";
  if (status === "izin") return "yellow";
  if (status === "sakit") return "secondary";
  return "default";
}
