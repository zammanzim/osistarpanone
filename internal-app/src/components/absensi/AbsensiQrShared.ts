import {
  qrAbsenSesiList,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
  type QrTarget,
} from "@/api/absensi";

export interface QrSesiOverviewResult {
  belumMigrasi: boolean;
  autoPublished: number;
  serverNow: string;
  drafts: QrSesiItem[];
  published: QrSesiItem[];
}

export async function fetchQrSesiOverview(
  userId: number,
  angkatanId: number | null,
): Promise<QrSesiOverviewResult> {
  // v3: 1 RPC untuk semua target sekaligus; fallback ke 3 RPC bila migrasi v3 belum diterapkan
  const first = await qrAbsenSesiList({
    userId,
    target: "all",
    angkatanId,
  });

  if (first.status === "ERR_BELUM_MIGRASI") {
    return {
      belumMigrasi: true,
      autoPublished: 0,
      serverNow: "",
      drafts: [],
      published: [],
    };
  }

  let all: QrSesiItem[] = first.sesi || [];
  let autoPublished = Number(first.auto_published || 0);
  let serverNow = first.server_now || "";

  if (!first.v3) {
    const [rKeg, rPan] = await Promise.all([
      qrAbsenSesiList({ userId, target: "kegiatan", angkatanId }),
      qrAbsenSesiList({ userId, target: "panitia", angkatanId }),
    ]);
    all = [...all, ...(rKeg.sesi || []), ...(rPan.sesi || [])];
    autoPublished +=
      Number(rKeg.auto_published || 0) + Number(rPan.auto_published || 0);
    serverNow = serverNow || rKeg.server_now || rPan.server_now || "";
  }

  const drafts = all
    .filter((s) => s.status === "draft")
    .sort(
      (a, b) =>
        new Date(a.publish_at).getTime() - new Date(b.publish_at).getTime(),
    );
  const published = all
    .filter((s) => s.status === "published")
    .sort(
      (a, b) =>
        new Date(b.published_at || b.created_at).getTime() -
        new Date(a.published_at || a.created_at).getTime(),
    )
    .slice(0, 10);

  return {
    belumMigrasi: false,
    autoPublished,
    serverNow,
    drafts,
    published,
  };
}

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

export function targetLabel(t: QrTarget): string {
  if (t === "kegiatan") return "Absen Kegiatan";
  if (t === "panitia") return "Absen Panitia";
  return "Absen Rutin";
}

export interface AbsensiQrRouteState {
  target?: QrTarget;
  acaraId?: number | null;
  tahun?: number | null;
  tanggal?: string | null;
  kegiatan?: string | null;
}

export function buildAbsensiQrNavState(
  opts?: AbsensiQrRouteState,
): AbsensiQrRouteState {
  return {
    target: opts?.target,
    acaraId: opts?.acaraId ?? null,
    tahun: opts?.tahun ?? null,
    tanggal: opts?.tanggal ?? null,
    kegiatan: opts?.kegiatan ?? null,
  };
}

export function buildAbsensiQrUrl(opts?: {
  target?: QrTarget;
  tab?: QrTabId;
  sesiId?: number | null;
  acaraId?: number | null;
  tahun?: number | null;
  tanggal?: string | null;
  kegiatan?: string | null;
}): string {
  const tab = opts?.tab;
  const sesiId = opts?.sesiId && opts.sesiId > 0 ? opts.sesiId : null;
  if (tab === "scan") return "/absensi-qr/scan";
  if (tab === "kartu") return "/absensi-qr/kartu";
  if (tab === "kelola") {
    return sesiId ? `/absensi-qr/operator/${sesiId}` : "/absensi-qr/operator";
  }
  return sesiId ? `/absensi-qr/operator/${sesiId}` : "/absensi-qr";
}

export function extractAbsenKodeFromScan(raw: string): string | null {
  const clean = String(raw || "").trim();
  if (!clean) return null;
  const urlMatch = clean.match(
    /(?:^|\/)absen\/([A-Za-z0-9-]{4,24})(?:[/?#]|$)/i,
  );
  if (urlMatch?.[1]) return urlMatch[1].toUpperCase();
  const bareMatch = clean.match(/^(?:ABS|RPT)-[A-Z0-9]{4,10}$/i);
  if (bareMatch?.[0]) return bareMatch[0].toUpperCase();
  return null;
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
  if (m === "scan_sesi") return "QR / Link";
  if (m === "scan_kartu") return "Kartu ID";
  if (m === "link_publik") return "Tanpa Login";
  return "Manual";
}

export function generateRandomPin(len = 4): string {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

export function formatRekapWaDraft(sesi: QrSesiItem): string {
  const judul = sesiTitle(sesi);
  const rows = sesi.draft || [];
  const groups = new Map<string, QrDraftItem[]>();
  for (const r of rows) {
    const key =
      (r.angkatan_label || "").trim() ||
      (r.tahun ? `Periode ${r.tahun}` : "Peserta");
    const arr = groups.get(key) || [];
    arr.push(r);
    groups.set(key, arr);
  }
  const hadirCount = rows.filter((r) => r.status === "hadir").length;
  const lines: string[] = [
    `*REKAP ABSENSI — ${judul}*`,
    `Tanggal: ${sesi.tanggal}`,
    `Total tercatat: ${rows.length} orang (${hadirCount} hadir)`,
    "",
  ];
  for (const [grp, items] of groups.entries()) {
    lines.push(`*${grp} (${items.length})*`);
    items.forEach((it, idx) => {
      const st =
        it.status === "hadir"
          ? "Hadir"
          : it.status === "izin"
            ? `Izin${it.alasan ? ` (${it.alasan})` : ""}`
            : it.status === "sakit"
              ? `Sakit${it.alasan ? ` (${it.alasan})` : ""}`
              : "Alpha";
      lines.push(
        `${idx + 1}. ${it.nama}${it.kelas ? ` (${it.kelas})` : ""} — ${st}`,
      );
    });
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function statusBadgeVariant(
  status: AbsensiStatus,
): "green" | "yellow" | "secondary" | "default" {
  if (status === "hadir") return "green";
  if (status === "izin") return "yellow";
  if (status === "sakit") return "secondary";
  return "default";
}
