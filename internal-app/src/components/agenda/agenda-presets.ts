import type { AgendaQuickData, AgendaRecentSourceRow } from "@/api/agenda";
import { fmtTanggalPendek, localTodayYmd } from "./agenda-helpers";

export interface AgendaQuickPreset {
  id: string;
  judul: string;
  lokasi: string;
  deskripsi: string;
  tanggal?: string;
  tag: "sekbid" | "global" | "sering" | "acara";
  badge?: string;
  kalenderId?: number | null;
  sekbidId?: number | null;
}

/**
 * Normalisasi judul kanonis anti-typo untuk deduplikasi preset & acara.
 */
export function canonicalAgendaTitle(raw: string | null | undefined): string {
  const s = String(raw || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return "";

  if (/\bist(i|r)?a?hat\b.*\b(bersama+|bareng)\b/.test(s)) {
    return "istirahat bersama";
  }
  if (/\bpenyambutan\b/.test(s)) {
    return "penyambutan siswa";
  }
  if (/\bmenaik+an\s+bendera\b/.test(s)) {
    return "menaikkan bendera";
  }
  if (/\bmenurunkan\s+bendera\b/.test(s)) {
    return "menurunkan bendera";
  }
  if (/\bprepare\s+sh[oa]lat\s+dhuha\b/.test(s)) {
    return "prepare shalat dhuha";
  }
  if (/\bbaksos\b/.test(s)) {
    return "baksos";
  }
  if (/\bkumpulan\s+(rutin|bersama)\b/.test(s) || s === "kumpulan") {
    return "kumpulan rutin";
  }
  if (/\b(latihan\s+)?pbb(\s+dasar)?\b/.test(s)) {
    return "latihan pbb dasar";
  }
  if (/\b(melatih|ngelatih|latihan)\s+upacara\b/.test(s)) {
    return "melatih upacara";
  }
  if (/\btartib\b/.test(s)) {
    return "tartib";
  }
  if (s === "evaluasi bulanan") {
    return "evaluasi bulanan";
  }
  if (s === "evaluasi") {
    return "evaluasi";
  }
  return s;
}

const DAILY_ROUTINE_KEYS = new Set<string>([
  "istirahat bersama",
  "penyambutan siswa",
  "menaikkan bendera",
  "menurunkan bendera",
  "kumpulan rutin",
  "prepare shalat dhuha",
  "tartib",
  "melatih upacara",
  "latihan pbb dasar",
]);

const GLOBAL_ROUTINE_PRESETS: Array<Omit<AgendaQuickPreset, "id" | "tag">> = [
  {
    judul: "Istirahat Bersama",
    lokasi: "Depan Ballroom",
    deskripsi:
      "Istirahat bersama pengurus OSIS untuk berkumpul dan mempererat kekompakan.",
  },
  {
    judul: "Penyambutan Siswa",
    lokasi: "Gerbang Sekolah",
    deskripsi:
      "Menyambut dan menyapa warga sekolah di pagi hari agar suasana sekolah nyaman.",
  },
  {
    judul: "Kumpulan Rutin",
    lokasi: "Ballroom",
    deskripsi:
      "Pertemuan rutin pengurus OSIS untuk koordinasi dan pembahasan kegiatan.",
  },
  {
    judul: "Latihan PBB Dasar",
    lokasi: "Lapangan Utama",
    deskripsi:
      "Latihan PBB dasar untuk melatih kedisiplinan, kekompakan, dan ketangkasan.",
  },
  {
    judul: "Prepare Shalat Dhuha",
    lokasi: "Lapangan Utama",
    deskripsi:
      "Persiapan pelaksanaan shalat Dhuha bersama di lingkungan sekolah.",
  },
  {
    judul: "TARTIB Upacara",
    lokasi: "Lapangan Upacara",
    deskripsi:
      "Membantu menertibkan serta mengatur barisan peserta upacara bendera.",
  },
  {
    judul: "Baksos (Bakti Sosial)",
    lokasi: "Area Sekolah",
    deskripsi:
      "Kegiatan bakti sosial dan bersih-bersih bersama pengurus OSIS.",
  },
  {
    judul: "Evaluasi Bulanan",
    lokasi: "Ballroom",
    deskripsi:
      "Evaluasi kegiatan bulanan pengurus OSIS serta rencana perbaikan ke depan.",
  },
];

function getSekbidSpecificPresets(
  sekbidNama: string,
): Array<Omit<AgendaQuickPreset, "id" | "tag">> {
  const n = String(sekbidNama || "").trim();
  if (!n) return [];
  const out: Array<Omit<AgendaQuickPreset, "id" | "tag">> = [];

  if (/berbangsa|bela|politik/i.test(n)) {
    out.push(
      {
        judul: "Menaikkan Bendera",
        lokasi: "Lapangan Upacara",
        deskripsi: "Pelaksanaan tugas rutin menaikkan bendera di lapangan upacara.",
      },
      {
        judul: "Menurunkan Bendera",
        lokasi: "Lapangan Upacara",
        deskripsi:
          "Pelaksanaan tugas rutin menurunkan bendera di lapangan upacara.",
      },
      {
        judul: "Melatih Upacara",
        lokasi: "Lapangan Upacara",
        deskripsi: "Melatih petugas upacara bendera untuk persiapan hari Senin.",
      },
      {
        judul: "Mengepel Lantai Bendera",
        lokasi: "Lapangan Upacara",
        deskripsi: "Membersihkan dan mengepel area tiang bendera.",
      },
    );
  }
  if (/wirausaha/i.test(n)) {
    out.push(
      {
        judul: "Jualan Pulpen",
        lokasi: "Area Sekolah",
        deskripsi: "Kegiatan kewirausahaan penjualan pulpen di lingkungan sekolah.",
      },
      {
        judul: "Teka-Teki Kewirausahaan",
        lokasi: "Depan Ballroom",
        deskripsi: "Program rutin teka-teki bertema kewirausahaan bersama siswa.",
      },
    );
  }
  if (/\bit\b|teknologi|media/i.test(n)) {
    out.push(
      {
        judul: "Muskal",
        lokasi: "Area Sekolah",
        deskripsi: "Pelaksanaan program Muskal di lingkungan sekolah.",
      },
      {
        judul: "Memutar Musik",
        lokasi: "Sekolah",
        deskripsi: "Memutar musik di jam istirahat untuk menyemarakkan suasana sekolah.",
      },
    );
  }
  if (/bahasa/i.test(n)) {
    out.push({
      judul: "Vocab Quest",
      lokasi: "Depan Ballroom",
      deskripsi: "Kegiatan edukasi kosakata bahasa bersama siswa.",
    });
  }
  if (/seni/i.test(n)) {
    out.push({
      judul: "Wakanda",
      lokasi: "Depan Ballroom",
      deskripsi: "Kegiatan rutin seksi bidang kesenian.",
    });
  }
  if (/olahraga/i.test(n)) {
    out.push({
      judul: "Run For Fun",
      lokasi: "Lapangan",
      deskripsi: "Kegiatan olahraga lari santai bersama.",
    });
  }
  if (/rohani/i.test(n)) {
    out.push({
      judul: "Prepare Shalat Dhuha",
      lokasi: "Lapangan Utama",
      deskripsi:
        "Persiapan pelaksanaan shalat Dhuha bersama di lingkungan sekolah.",
    });
  }
  if (/ketua|wakil|sekretaris|bendahara|humas/i.test(n)) {
    out.push({
      judul: "Rapat Koordinasi BPH",
      lokasi: "Ballroom",
      deskripsi:
        "Rapat koordinasi Badan Pengurus Harian OSIS terkait agenda dan evaluasi.",
    });
  }

  return out;
}

function mostFrequent(values: string[]): string {
  const map = new Map<string, number>();
  for (const raw of values) {
    const v = raw.trim();
    if (!v) continue;
    map.set(v, (map.get(v) || 0) + 1);
  }
  let best = "";
  let bestCount = 0;
  for (const [k, c] of map.entries()) {
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}

function shiftYmd(baseYmd: string, deltaDays: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function prettyTitle(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function buildRoutinePresets(params: {
  sekbidId: number | null;
  sekbidNama: string;
  recentAgendas: AgendaRecentSourceRow[];
}): AgendaQuickPreset[] {
  const { sekbidId, sekbidNama, recentAgendas } = params;
  const seen = new Set<string>();
  const out: AgendaQuickPreset[] = [];

  // 1) Preset khas sekbid aktif
  for (const item of getSekbidSpecificPresets(sekbidNama)) {
    const key = canonicalAgendaTitle(item.judul);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `sekbid:${key}`,
      ...item,
      tag: "sekbid",
      badge: "Khas Sekbid",
      sekbidId,
    });
  }

  // 2) Auto-deteksi dari riwayat sekbid aktif yang muncul >= 2x
  if (sekbidId && recentAgendas.length > 0) {
    const bucket = new Map<
      string,
      {
        count: number;
        titles: string[];
        lokasi: string[];
        deskripsi: string[];
      }
    >();
    for (const r of recentAgendas) {
      if (Number(r.sekbid_id) !== Number(sekbidId)) continue;
      const key = canonicalAgendaTitle(r.judul);
      if (!key || seen.has(key)) continue;
      let entry = bucket.get(key);
      if (!entry) {
        entry = { count: 0, titles: [], lokasi: [], deskripsi: [] };
        bucket.set(key, entry);
      }
      entry.count++;
      if (r.judul) entry.titles.push(r.judul.trim());
      if (r.lokasi) entry.lokasi.push(r.lokasi.trim());
      if (r.deskripsi) entry.deskripsi.push(r.deskripsi.trim());
    }

    const freqItems = Array.from(bucket.entries())
      .filter(([, v]) => v.count >= 2)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 6);

    for (const [key, val] of freqItems) {
      seen.add(key);
      out.push({
        id: `sering:${key}`,
        judul: prettyTitle(mostFrequent(val.titles) || key),
        lokasi: mostFrequent(val.lokasi),
        deskripsi: mostFrequent(val.deskripsi),
        tag: "sering",
        badge: `${val.count}×`,
        sekbidId,
      });
    }
  }

  // 3) Preset rutin global terkurasi
  for (const item of GLOBAL_ROUTINE_PRESETS) {
    const key = canonicalAgendaTitle(item.judul);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `global:${key}`,
      ...item,
      tag: "global",
      badge: "Rutin",
    });
  }

  return out;
}

export function buildRecentEventPresets(params: {
  data: AgendaQuickData | undefined;
}): AgendaQuickPreset[] {
  const { data } = params;
  if (!data) return [];

  const today = localTodayYmd();
  const since1 = shiftYmd(today, -1);
  const until1 = shiftYmd(today, 1);

  interface MergedEvent {
    key: string;
    judul: string;
    tanggal: string;
    lokasi: string;
    deskripsi: string;
    badge: string;
    priority: number;
    count: number;
    kalenderId: number | null;
    sekbidId: number | null;
  }

  const merged = new Map<string, MergedEvent>();

  function upsert(ev: MergedEvent) {
    const mapKey = `${ev.tanggal}|${ev.key}`;
    const prev = merged.get(mapKey);
    if (!prev) {
      merged.set(mapKey, { ...ev });
      return;
    }
    if (!prev.lokasi && ev.lokasi) prev.lokasi = ev.lokasi;
    if (!prev.deskripsi && ev.deskripsi) prev.deskripsi = ev.deskripsi;
    if (!prev.kalenderId && ev.kalenderId) prev.kalenderId = ev.kalenderId;
    if (!prev.sekbidId && ev.sekbidId) prev.sekbidId = ev.sekbidId;
    if (ev.count > prev.count) prev.count = ev.count;
    if (ev.priority > prev.priority) {
      prev.priority = ev.priority;
      prev.badge = ev.badge;
    }
  }

  // 1) Kalender (-1..+1 hari)
  for (const k of data.kalender) {
    const tgl = String(k.tanggal || "").slice(0, 10);
    if (!tgl || tgl < since1 || tgl > until1) continue;
    const key = canonicalAgendaTitle(k.judul);
    if (!key) continue;
    upsert({
      key,
      judul: prettyTitle(k.judul),
      tanggal: tgl,
      lokasi: String(k.lokasi || "").trim(),
      deskripsi: String(k.deskripsi || "").trim(),
      badge: "Kalender",
      priority: k.agenda_id == null ? 5 : 3,
      count: 1,
      kalenderId: k.agenda_id == null ? k.id : null,
      sekbidId: k.sekbid_id,
    });
  }

  // 2) Acara Panitia (-1..+1 hari)
  for (const p of data.panitiaAcara) {
    const tgl = String(p.tanggal || "").slice(0, 10);
    if (!tgl || tgl < since1 || tgl > until1) continue;
    const key = canonicalAgendaTitle(p.nama_acara);
    if (!key) continue;
    upsert({
      key,
      judul: prettyTitle(p.nama_acara),
      tanggal: tgl,
      lokasi: String(p.lokasi || "").trim(),
      deskripsi: String(p.catatan || "").trim(),
      badge: "Panitia",
      priority: 4,
      count: 1,
      kalenderId: null,
      sekbidId: null,
    });
  }

  // 3) Absensi Kegiatan (-1..+1 hari, unik per tanggal + judul)
  const absSeen = new Set<string>();
  for (const ak of data.absensiKegiatan) {
    const tgl = String(ak.tanggal || "").slice(0, 10);
    if (!tgl || tgl < since1 || tgl > until1) continue;
    const key = canonicalAgendaTitle(ak.kegiatan);
    if (!key) continue;
    const dedupKey = `${tgl}|${key}`;
    if (absSeen.has(dedupKey)) continue;
    absSeen.add(dedupKey);
    upsert({
      key,
      judul: prettyTitle(ak.kegiatan),
      tanggal: tgl,
      lokasi: "",
      deskripsi: "",
      badge: "Absensi",
      priority: 3,
      count: 1,
      kalenderId: null,
      sekbidId: null,
    });
  }

  // 4) Program Kerja dalam rentang -1..+1 hari (ketat, tanpa status berjalan di luar tanggal)
  for (const pr of data.programs) {
    const tglMulai = pr.tgl_mulai ? String(pr.tgl_mulai).slice(0, 10) : "";
    const tglSelesai = pr.tgl_selesai ? String(pr.tgl_selesai).slice(0, 10) : "";
    const hasStart = Boolean(tglMulai);
    const hasEnd = Boolean(tglSelesai);
    if (!hasStart && !hasEnd) continue;

    const isNear =
      (hasStart && tglMulai >= since1 && tglMulai <= until1) ||
      (hasEnd && tglSelesai >= since1 && tglSelesai <= until1) ||
      (hasStart && hasEnd && tglMulai <= until1 && tglSelesai >= since1);
    if (!isNear) continue;

    const key = canonicalAgendaTitle(pr.nama);
    if (!key) continue;
    const tglPick =
      hasStart && tglMulai >= since1 && tglMulai <= until1
        ? tglMulai
        : hasEnd && tglSelesai >= since1 && tglSelesai <= until1
          ? tglSelesai
          : today;
    upsert({
      key,
      judul: prettyTitle(pr.nama),
      tanggal: tglPick,
      lokasi: String(pr.lokasi || "").trim(),
      deskripsi: String(pr.deskripsi || "").trim(),
      badge: "Proker",
      priority: 2,
      count: 1,
      kalenderId: null,
      sekbidId: pr.sekbid_id,
    });
  }

  // 5) Postingan rekan dalam -1..+1 hari (kecuali rutinitas harian)
  const rekanMap = new Map<
    string,
    {
      key: string;
      tanggal: string;
      titles: string[];
      lokasi: string[];
      deskripsi: string[];
      sekbidIds: Set<number>;
      count: number;
    }
  >();
  for (const r of data.recentAgendas) {
    const tgl = r.tanggal ? String(r.tanggal).slice(0, 10) : "";
    if (!tgl || tgl < since1 || tgl > until1) continue;
    const key = canonicalAgendaTitle(r.judul);
    if (!key || DAILY_ROUTINE_KEYS.has(key)) continue;
    const rk = `${tgl}|${key}`;
    let entry = rekanMap.get(rk);
    if (!entry) {
      entry = {
        key,
        tanggal: tgl,
        titles: [],
        lokasi: [],
        deskripsi: [],
        sekbidIds: new Set<number>(),
        count: 0,
      };
      rekanMap.set(rk, entry);
    }
    entry.count++;
    if (r.judul) entry.titles.push(r.judul.trim());
    if (r.lokasi) entry.lokasi.push(r.lokasi.trim());
    if (r.deskripsi) entry.deskripsi.push(r.deskripsi.trim());
    if (r.sekbid_id) entry.sekbidIds.add(Number(r.sekbid_id));
  }

  for (const val of rekanMap.values()) {
    upsert({
      key: val.key,
      judul: prettyTitle(mostFrequent(val.titles) || val.key),
      tanggal: val.tanggal,
      lokasi: mostFrequent(val.lokasi),
      deskripsi: mostFrequent(val.deskripsi),
      badge: val.count >= 2 ? `${val.count} pengurus` : "Baru saja",
      priority: val.count >= 3 ? 4 : 2,
      count: val.count,
      kalenderId: null,
      sekbidId: null,
    });
  }

  return Array.from(merged.values())
    .sort((a, b) => {
      const aToday = a.tanggal === today ? 1 : 0;
      const bToday = b.tanggal === today ? 1 : 0;
      if (bToday !== aToday) return bToday - aToday;
      if (b.tanggal !== a.tanggal) return b.tanggal.localeCompare(a.tanggal);
      if (b.priority !== a.priority) return b.priority - a.priority;
      return b.count - a.count;
    })
    .slice(0, 2)
    .map((ev) => ({
      id: `acara:${ev.tanggal}:${ev.key}`,
      judul: ev.judul,
      lokasi: ev.lokasi,
      deskripsi: ev.deskripsi,
      tanggal: ev.tanggal,
      tag: "acara" as const,
      badge: `${ev.badge} · ${ev.tanggal === today ? "Hari ini" : fmtTanggalPendek(ev.tanggal)}`,
      kalenderId: ev.kalenderId,
      sekbidId: ev.sekbidId,
    }));
}
