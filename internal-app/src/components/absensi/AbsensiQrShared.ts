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
  const [rRutin, rKeg, rPan] = await Promise.all([
    qrAbsenSesiList({ userId, target: "rutin", angkatanId }),
    qrAbsenSesiList({ userId, target: "kegiatan", angkatanId }),
    qrAbsenSesiList({ userId, target: "panitia", angkatanId }),
  ]);
  const belumMigrasi =
    rRutin.status === "ERR_BELUM_MIGRASI" &&
    rKeg.status === "ERR_BELUM_MIGRASI" &&
    rPan.status === "ERR_BELUM_MIGRASI";
  const autoPublished =
    Number(rRutin.auto_published || 0) +
    Number(rKeg.auto_published || 0) +
    Number(rPan.auto_published || 0);
  const all = [
    ...(rRutin.sesi || []),
    ...(rKeg.sesi || []),
    ...(rPan.sesi || []),
  ];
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
    .slice(0, 8);

  return {
    belumMigrasi,
    autoPublished,
    serverNow: rRutin.server_now || rKeg.server_now || rPan.server_now || "",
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

export function buildAbsensiQrUrl(opts?: {
  target?: QrTarget;
  tab?: QrTabId;
  sesiId?: number | null;
  acaraId?: number | null;
  tahun?: number | null;
  tanggal?: string | null;
  kegiatan?: string | null;
}): string {
  const sp = new URLSearchParams();
  if (opts?.target) sp.set("target", opts.target);
  if (opts?.tab) sp.set("tab", opts.tab);
  if (opts?.sesiId && opts.sesiId > 0) sp.set("sesi", String(opts.sesiId));
  if (opts?.acaraId && opts.acaraId > 0) sp.set("acara", String(opts.acaraId));
  if (opts?.tahun && opts.tahun > 0) sp.set("tahun", String(opts.tahun));
  if (opts?.tanggal) sp.set("tgl", opts.tanggal);
  if (opts?.kegiatan) sp.set("keg", opts.kegiatan);
  const qs = sp.toString();
  return qs ? `/absensi-qr?${qs}` : "/absensi-qr";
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
  if (m === "link_publik") return "Link Meet";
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
  const lines: string[] = [
    `*REKAP ABSENSI — ${judul}*`,
    `Tanggal: ${sesi.tanggal}`,
    `Total tercatat: ${rows.length} orang (${sesi.jumlah_hadir} hadir)`,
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
