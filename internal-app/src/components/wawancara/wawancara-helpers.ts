import type {
  OsisSeniorItem,
  PengurusKakakAsuh,
  WawancaraCalon,
  WawancaraHasilStatus,
  WawancaraJawaban,
  WawancaraPertanyaan,
  WawancaraPetugas,
  WawancaraSesi,
  WawancaraSesiStatus,
  WawancaraTemplates,
  WawancaraTurunan,
} from "@/api/wawancara";
import {
  OSIS_PRINT_HEADER_CSS,
  renderOsisPrintHeaderHtml,
} from "@/components/osis/OsisPrintHeader";

export const SESI_STATUS_META: Record<
  WawancaraSesiStatus,
  {
    label: string;
    short: string;
    badge: "secondary" | "yellow" | "green";
    dotClass: string;
  }
> = {
  belum: {
    label: "Belum dimulai",
    short: "Belum",
    badge: "secondary",
    dotClass: "bg-[var(--gray)]",
  },
  berlangsung: {
    label: "Sedang berlangsung",
    short: "Berlangsung",
    badge: "yellow",
    dotClass: "bg-[#f59e0b] animate-pulse",
  },
  selesai: {
    label: "Selesai",
    short: "Selesai",
    badge: "green",
    dotClass: "bg-[#16a34a]",
  },
};

export const HASIL_STATUS_META: Record<
  WawancaraHasilStatus,
  {
    label: string;
    badge: "secondary" | "green" | "default";
  }
> = {
  "": { label: "Belum diputuskan", badge: "secondary" },
  lolos: { label: "LANJUT", badge: "green" },
  tidak_lolos: { label: "GAGAL", badge: "default" },
};

export function normTeks(teks: string): string {
  return String(teks || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slugNama(nama: string): string {
  return normTeks(nama).replace(/\s+/g, "-");
}

export function inisialNama(nama: string): string {
  const parts = String(nama || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

export function fmtHariTanggal(t: string | null | undefined): string {
  if (!t) return "Belum dijadwalkan";
  try {
    const d = new Date(`${String(t).slice(0, 10)}T12:00:00+07:00`);
    return d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return String(t).slice(0, 10);
  }
}

export function fmtTanggalPanjang(t: string | null | undefined): string {
  if (!t) return "";
  try {
    const d = new Date(`${String(t).slice(0, 10)}T12:00:00+07:00`);
    return d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return String(t).slice(0, 10);
  }
}

export function fmtWaktuSingkat(ts: string | null | undefined): string {
  if (!ts) return "";
  try {
    return new Date(ts)
      .toLocaleString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
      .replace(/\./g, ":");
  } catch {
    return "";
  }
}

export function fmtDurasiLive(mulaiAt: string | null, selesaiAt?: string | null): string {
  if (!mulaiAt) return "00:00:00";
  const end = selesaiAt ? new Date(selesaiAt).getTime() : Date.now();
  const ms = end - new Date(mulaiAt).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function fmtUkuranFile(bytes: number): string {
  const n = Number(bytes) || 0;
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function getPetugasIdsForSesi(
  sesi: WawancaraSesi | null | undefined,
  petugas: WawancaraPetugas[],
): number[] {
  if (!sesi) return [];
  const rows = petugas.filter((p) => p.sesi_id === sesi.id).map((p) => p.user_id);
  if (rows.length > 0) return Array.from(new Set(rows));
  return [sesi.pewawancara1_id, sesi.pewawancara2_id].filter(
    (id): id is number => id != null && id > 0,
  );
}

export function isUserAssignedToSesi(
  sesi: WawancaraSesi | null | undefined,
  petugas: WawancaraPetugas[],
  userId: number | null | undefined,
): boolean {
  if (!sesi || !userId) return false;
  return getPetugasIdsForSesi(sesi, petugas).includes(userId);
}

export function getNamaPetugasList(
  sesi: WawancaraSesi | null | undefined,
  petugas: WawancaraPetugas[],
  senior: OsisSeniorItem[],
): string[] {
  const ids = getPetugasIdsForSesi(sesi, petugas);
  return ids.map((id) => {
    const hit = senior.find((s) => s.id === id);
    return hit ? hit.nama || hit.username || `#${id}` : `#${id}`;
  });
}

export function parseKakasuhList(raw: string | null | undefined): string[] {
  const s = String(raw || "").trim();
  if (!s) return [];
  try {
    const parsed = JSON.parse(s);
    if (Array.isArray(parsed)) {
      return parsed.map((x) => String(x || "").trim()).filter(Boolean);
    }
  } catch {
    // Fallback comma-separated
  }
  return s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

export function cariPengurusKakakAsuh(
  nama: string,
  pengurusAktif: PengurusKakakAsuh[],
  pengurusSemua: PengurusKakakAsuh[],
): PengurusKakakAsuh | null {
  const target = String(nama || "").trim().toLowerCase();
  if (!target) return null;
  const match = (x: PengurusKakakAsuh) => x.nama.trim().toLowerCase() === target;
  const hitAktif = pengurusAktif.find(match);
  if (hitAktif) return hitAktif;
  const semua = pengurusSemua.filter(match);
  return (
    semua
      .slice()
      .reverse()
      .find((x) => x.wa.trim().length > 0) ||
    semua[semua.length - 1] ||
    null
  );
}

export function buildWaKakasuhHref(
  calonNama: string,
  kakakNama: string,
  waRaw: string,
): string {
  const digits = String(waRaw || "").replace(/\D/g, "");
  const phone = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  const pesan = `Assalamualaikum Kak ${kakakNama}, saya ${calonNama}, hasil wawancara OSIS saya dinyatakan LANJUT. Saya adik asuh kakak yang baru, mohon bimbingannya yaa kak.`;
  const q = encodeURIComponent(pesan);
  return phone ? `https://wa.me/${phone}?text=${q}` : `https://wa.me/?text=${q}`;
}

export function buildPublicHasilUrl(calon?: WawancaraCalon | null): string {
  const origin =
    typeof window !== "undefined" &&
    window.location.origin &&
    !/localhost|127\.0\.0\.1/i.test(window.location.origin)
      ? window.location.origin.replace(/\/$/, "")
      : "https://app.osistarpanone.my.id";
  if (!calon) return `${origin}/hasil`;
  const slug = slugNama(calon.nama) || `calon-${calon.id}`;
  return `${origin}/hasil/${encodeURIComponent(slug)}`;
}

export interface ParsedTemplateLine {
  kind: "stamp" | "paragraph";
  text: string;
}

export function renderTemplateLines(
  calon: WawancaraCalon,
  templates: WawancaraTemplates,
): ParsedTemplateLine[] {
  const raw =
    calon.hasil === "lolos"
      ? templates.lanjut
      : calon.hasil === "tidak_lolos"
        ? templates.gagal
        : "";
  if (!raw) return [];
  const tanggal = fmtTanggalPanjang(calon.tanggal) || "-";
  const kaList = parseKakasuhList(calon.hasil_kakasuh);
  const kaText = kaList.length > 0 ? kaList.join(", ") : "belum ditentukan";

  return raw
    .split("\n")
    .map((line) =>
      line
        .replace(/\{tanggal\}/gi, tanggal)
        .replace(/\{kakasuh\}/gi, kaText)
        .trim(),
    )
    .filter(Boolean)
    .map((text) => ({
      kind: text === "LANJUT" || text === "GAGAL" ? "stamp" : "paragraph",
      text,
    }));
}

function escapeHtml(raw: string | null | undefined): string {
  return String(raw ?? "").replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[ch] || ch;
  });
}

export function exportWawancaraSessionPdf(params: {
  calon: WawancaraCalon;
  sesi: WawancaraSesi;
  petugasNama: string;
  pertanyaanUtama: WawancaraPertanyaan[];
  jawaban: WawancaraJawaban[];
  turunan: WawancaraTurunan[];
}): void {
  const { calon, sesi, petugasNama, pertanyaanUtama, jawaban, turunan } = params;
  const blok = (tanya: string, jawab: string | null | undefined) => `
    <div class="q">
      <div class="t">${escapeHtml(tanya) || "-"}</div>
      <div class="j">${jawab && jawab.trim() ? escapeHtml(jawab) : "<i>Belum dijawab</i>"}</div>
    </div>`;

  let htmlBody = "";
  pertanyaanUtama.forEach((p, idx) => {
    const j = jawaban.find((x) => !x.is_spontan && x.pertanyaan_id === p.id);
    htmlBody +=
      `<div class="nomor">${idx + 1}.</div>` +
      blok((p.penting ? "★ " : "") + p.teks, j?.jawaban_teks);
    const anak = turunan
      .filter((t) => t.parent_id === p.id)
      .sort((a, b) => a.urutan - b.urutan || a.id - b.id);
    anak.forEach((a) => {
      htmlBody += `<div class="anak">${blok(`⤷ ${a.teks}`, a.jawaban_teks)}</div>`;
    });
  });

  const spontan = jawaban.filter((x) => x.is_spontan);
  if (spontan.length > 0) {
    htmlBody += `<h2>Pertanyaan Spontan</h2>`;
    spontan.forEach((j) => {
      htmlBody += blok(j.pertanyaan_teks || "Pertanyaan spontan", j.jawaban_teks);
    });
  }

  htmlBody +=
    `<h2>Catatan Akhir</h2>` +
    blok("Kesimpulan / Rekomendasi Pewawancara", sesi.catatan_akhir);

  const dicetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const doc = `<!doctype html><html lang="id"><head><meta charset="utf-8">
    <title>Hasil Wawancara - ${escapeHtml(calon.nama)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:24px;line-height:1.6;font-size:13px}
      h1{font-size:19px;margin:0 0 2px}
      h2{font-size:15px;margin:18px 0 8px;border-bottom:2px solid #000;padding-bottom:3px}
      .meta{font-size:12px;margin-bottom:14px}.meta b{display:inline-block;min-width:130px}
      .nomor{font-weight:bold;margin-top:12px}.q{margin:2px 0 8px}.t{font-weight:bold}
      .j{white-space:pre-line;margin-top:2px}.j i{color:#555}
      .anak{margin-left:18px;border-left:3px solid #999;padding-left:10px}
      ${OSIS_PRINT_HEADER_CSS}
    </style></head><body>
    ${renderOsisPrintHeaderHtml({
      title: "HASIL WAWANCARA CALON OSIS",
      lines: [
        calon.nama ? `Calon Pengurus — ${calon.nama}` : "Seleksi Pengurus OSIS",
      ],
    })}
    <div class="meta">
      <b>Nama</b>: ${escapeHtml(calon.nama || "-")}<br>
      <b>Kelas</b>: ${escapeHtml(calon.kelas || "-")}
      ${calon.keterangan ? `<br><b>Keterangan</b>: ${escapeHtml(calon.keterangan)}` : ""}
      <br><b>Tanggal</b>: ${escapeHtml(calon.tanggal ? fmtHariTanggal(calon.tanggal) : "-")}
      <br><b>Pewawancara</b>: ${escapeHtml(petugasNama || "Belum ditugaskan")}
      <br><b>Status Sesi</b>: ${escapeHtml(SESI_STATUS_META[sesi.status].label)}
      <br><b>Keputusan</b>: ${escapeHtml(HASIL_STATUS_META[calon.hasil].label)}
      <br><b>Dicetak</b>: ${escapeHtml(dicetak)}
    </div>
    ${htmlBody || "<p>Belum ada pertanyaan.</p>"}
  </body></html>`;

  let fr = document.getElementById("wwPrintFrame") as HTMLIFrameElement | null;
  if (!fr) {
    fr = document.createElement("iframe");
    fr.id = "wwPrintFrame";
    fr.style.cssText =
      "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(fr);
  }
  const win = fr.contentWindow;
  if (!win) return;
  win.document.open();
  win.document.write(doc);
  win.document.close();
  window.setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      // ignore print cancel
    }
  }, 250);
}

function csvCell(v: string | number | boolean | null | undefined): string {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportWawancaraHasilCsv(params: {
  calon: WawancaraCalon[];
  sesiByCalon: Map<number, WawancaraSesi>;
  petugas: WawancaraPetugas[];
  senior: OsisSeniorItem[];
}): void {
  const headers = [
    "No",
    "Nama Calon",
    "Kelas",
    "Tanggal Wawancara",
    "Keterangan",
    "Pewawancara",
    "Status Sesi",
    "Keputusan",
    "Kakak Asuh",
    "Diumumkan",
    "Link Publik",
  ];
  const rows = params.calon.map((c, idx) => {
    const s = params.sesiByCalon.get(c.id);
    const pew = getNamaPetugasList(s, params.petugas, params.senior).join(", ");
    return [
      idx + 1,
      c.nama,
      c.kelas,
      c.tanggal || "",
      c.keterangan,
      pew,
      s ? SESI_STATUS_META[s.status].label : "Belum dimulai",
      HASIL_STATUS_META[c.hasil].label,
      parseKakasuhList(c.hasil_kakasuh).join(", "),
      c.hasil_diumumkan ? "Ya" : "Belum",
      buildPublicHasilUrl(c),
    ].map(csvCell);
  });

  const csv = "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `rekap-wawancara-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
