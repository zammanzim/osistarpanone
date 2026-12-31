import {
  normalizePengaturan,
  type QuizHasilDetailResponse,
  type QuizHasilListRow,
  type QuizKunci,
  type QuizMatchingOpsi,
  type QuizMode,
  type QuizOpsiItem,
  type QuizPengaturan,
  type QuizPenilaianItem,
  type QuizSkalaOpsi,
  type QuizSoal,
  type QuizStatus,
  type QuizSummary,
  type QuizTipeSoal,
} from "@/api/quiz";
import {
  OSIS_PRINT_HEADER_CSS,
  renderOsisPrintHeaderHtml,
} from "@/components/osis/OsisPrintHeader";

export interface QuizTipeMeta {
  id: QuizTipeSoal;
  label: string;
  shortLabel: string;
  hint: string;
  isObjective: boolean;
}

export const QUIZ_TIPE_LIST: QuizTipeMeta[] = [
  {
    id: "pg",
    label: "Pilihan Ganda",
    shortLabel: "PG",
    hint: "Pilih 1 jawaban yang paling tepat.",
    isObjective: true,
  },
  {
    id: "multi",
    label: "Pilih > 1",
    shortLabel: "Multi",
    hint: "Boleh pilih lebih dari satu jawaban yang benar.",
    isObjective: true,
  },
  {
    id: "bs",
    label: "Benar / Salah",
    shortLabel: "B/S",
    hint: "Tentukan pernyataan ini Benar atau Salah.",
    isObjective: true,
  },
  {
    id: "isian",
    label: "Isian Singkat",
    shortLabel: "Isian",
    hint: "Ketik jawaban singkat dengan tepat.",
    isObjective: true,
  },
  {
    id: "essay",
    label: "Essay / Uraian",
    shortLabel: "Essay",
    hint: "Tulis penjelasan lengkap. Dinilai manual oleh pembuat quiz.",
    isObjective: false,
  },
  {
    id: "bobot",
    label: "Pilihan Berpoin",
    shortLabel: "Berpoin",
    hint: "Pilih jawaban yang paling sesuai (setiap pilihan bernilai poin).",
    isObjective: true,
  },
  {
    id: "skala",
    label: "Skala / Rating",
    shortLabel: "Skala",
    hint: "Pilih angka pada rentang skala berikut.",
    isObjective: true,
  },
  {
    id: "matching",
    label: "Menjodohkan",
    shortLabel: "Jodohkan",
    hint: "Pasangkan setiap pernyataan di kiri dengan jawaban yang cocok di kanan.",
    isObjective: true,
  },
  {
    id: "ordering",
    label: "Urutkan",
    shortLabel: "Urutkan",
    hint: "Susun item di bawah ini ke urutan yang benar dari atas ke bawah.",
    isObjective: true,
  },
];

export const LIKERT_DEFAULT = [
  "Tidak pernah",
  "Jarang",
  "Kadang-kadang",
  "Sering",
  "Konsisten",
];

export const QUIZ_MODE_META: Record<
  QuizMode,
  {
    label: string;
    desc: string;
    badgeTone: "default" | "yellow" | "green" | "dark";
    defaults: Partial<QuizPengaturan>;
  }
> = {
  ujian: {
    label: "Ujian / Seleksi",
    desc: "Ketat: timer, acak soal & opsi, 1x percobaan, KKM, anti-cheat, kunci disembunyikan.",
    badgeTone: "default",
    defaults: {
      durasi_menit: 45,
      kkm: 75,
      maks_percobaan: 1,
      boleh_ulang: false,
      acak_soal: true,
      acak_opsi: true,
      tampil_nilai: true,
      tampil_kunci: false,
      instant_feedback: false,
      tampil_leaderboard: false,
      anti_cheat: true,
      layout: "focus",
    },
  },
  kuis: {
    label: "Kuis Interaktif",
    desc: "Seru: feedback instan & pembahasan, leaderboard, bisa diulang dengan skor tertinggi.",
    badgeTone: "yellow",
    defaults: {
      durasi_menit: 15,
      kkm: 0,
      maks_percobaan: 0,
      boleh_ulang: true,
      mode_skor_ulang: "tertinggi",
      acak_soal: false,
      acak_opsi: true,
      tampil_nilai: true,
      tampil_kunci: true,
      instant_feedback: true,
      tampil_leaderboard: true,
      anti_cheat: false,
      layout: "focus",
    },
  },
  kuesioner: {
    label: "Kuesioner / Evaluasi",
    desc: "Cocok buat skala Likert / evaluasi pengurus: tampilan daftar, tanpa anti-cheat, rekap aspek.",
    badgeTone: "green",
    defaults: {
      durasi_menit: 0,
      kkm: 0,
      maks_percobaan: 1,
      boleh_ulang: false,
      acak_soal: false,
      acak_opsi: false,
      tampil_nilai: false,
      tampil_kunci: false,
      instant_feedback: false,
      tampil_leaderboard: false,
      anti_cheat: false,
      layout: "list",
    },
  },
};

export const QUIZ_STATUS_LABEL: Record<QuizStatus, string> = {
  draft: "Draft",
  aktif: "Aktif",
  ditutup: "Ditutup",
};

export function tipeMeta(tipe: QuizTipeSoal): QuizTipeMeta {
  return QUIZ_TIPE_LIST.find((t) => t.id === tipe) || QUIZ_TIPE_LIST[0];
}

export function hurufOpsi(i: number): string {
  const abjad = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return i < abjad.length ? abjad[i] : String(i + 1);
}

export function fmtAngka(n: number | null | undefined): string {
  const num = Number(n);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num)
    ? String(num)
    : num.toFixed(2).replace(/\.?0+$/, "");
}

export function fmtWaktu(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso)
      .toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
      .replace(/\./g, ":");
  } catch {
    return String(iso);
  }
}

export function fmtClock(detik: number): string {
  const s = Math.max(0, Math.floor(detik || 0));
  const j = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = s % 60;
  const pad = (x: number) => String(x).padStart(2, "0");
  if (s >= 86400) {
    const hari = Math.floor(s / 86400);
    return `${hari}h ${fmtClock(s % 86400)}`;
  }
  return j > 0 ? `${j}:${pad(m)}:${pad(d)}` : `${pad(m)}:${pad(d)}`;
}

export function hitungDurasiDetik(
  mulaiAt: string | null | undefined,
  selesaiAt: string | null | undefined,
): number | null {
  if (!mulaiAt || !selesaiAt) return null;
  const m = new Date(mulaiAt).getTime();
  const s = new Date(selesaiAt).getTime();
  if (!Number.isFinite(m) || !Number.isFinite(s) || s < m) return null;
  return Math.round((s - m) / 1000);
}

export function fmtDurasiPanjang(detik: number | null | undefined): string {
  if (detik === null || detik === undefined || !Number.isFinite(Number(detik))) {
    return "-";
  }
  const s = Math.max(0, Math.floor(Number(detik)));
  if (s === 0) return "0 dtk";
  const j = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = s % 60;
  const parts: string[] = [];
  if (j > 0) parts.push(`${j} jam`);
  if (m > 0) parts.push(`${m} mnt`);
  if (d > 0) parts.push(`${d} dtk`);
  return parts.join(" ");
}

export function toDatetimeLocalVal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromDatetimeLocalVal(val: string): string | null {
  const s = String(val || "").trim();
  if (!s) return null;
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function getQuizScheduleState(
  tes: Pick<QuizSummary, "status" | "pengaturan">,
  nowMs = Date.now(),
): "draft" | "belum_buka" | "aktif" | "waktu_habis" | "ditutup" {
  if (tes.status === "draft") return "draft";
  if (tes.status === "ditutup") return "ditutup";
  const bukaMs = parseIsoMs(tes.pengaturan.buka_at);
  if (bukaMs !== null && nowMs < bukaMs) return "belum_buka";
  const tutupMs = parseIsoMs(tes.pengaturan.tutup_at);
  if (tutupMs !== null && nowMs >= tutupMs) return "waktu_habis";
  return "aktif";
}

export function getDeadlineMs(
  pengaturan: QuizPengaturan,
  startedAtIso: string,
): number | null {
  const durasi = Number(pengaturan.durasi_menit || 0);
  const tutupMs = parseIsoMs(pengaturan.tutup_at);
  const startMs = parseIsoMs(startedAtIso) ?? Date.now();
  const dDurasi = durasi > 0 ? startMs + durasi * 60_000 : Infinity;
  const dTutup = tutupMs !== null ? tutupMs : Infinity;
  const min = Math.min(dDurasi, dTutup);
  return Number.isFinite(min) ? min : null;
}

export function buildPublicQuizUrl(kode: string | null | undefined): string {
  if (!kode) return "";
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://app.osistarpanone.my.id";
  return `${origin.replace(/\/$/, "")}/quiz/${encodeURIComponent(kode.trim().toUpperCase())}`;
}

export function acakArray<T>(arr: T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function ekstrakAspekSoal(soal: Pick<QuizSoal, "bagian" | "pertanyaan">): string {
  if (soal.bagian && soal.bagian.trim()) return soal.bagian.trim();
  const m = String(soal.pertanyaan || "").match(/^\[([^\]]{1,48})\]/);
  return m ? m[1].trim() : "";
}

export function bersihkanTeksPertanyaan(soal: Pick<QuizSoal, "bagian" | "pertanyaan">): string {
  const txt = String(soal.pertanyaan || "");
  if (soal.bagian && soal.bagian.trim()) return txt;
  return txt;
}

// ================= BUILDER NORMALIZATION & DEFAULTS =================
export interface BuilderSoalItem {
  key: string;
  id: number | null;
  tipe: QuizTipeSoal;
  bagian: string;
  pertanyaan: string;
  media_path: string;
  media_type: "" | "image" | "audio";
  opsi: QuizSoal["opsi"];
  kunci: QuizKunci;
  poin: number;
  wajib: boolean;
  pembahasan: string;
}

export function makeSoalKey(prefix = "s"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function opsiDefaultUntuk(tipe: QuizTipeSoal): QuizSoal["opsi"] {
  if (tipe === "bobot") {
    return LIKERT_DEFAULT.map((teks, i) => ({
      id: String(i + 1),
      teks,
      poin: i + 1,
    }));
  }
  if (tipe === "pg" || tipe === "multi") {
    return [
      { id: "o1", teks: "" },
      { id: "o2", teks: "" },
      { id: "o3", teks: "" },
      { id: "o4", teks: "" },
    ];
  }
  if (tipe === "bs") {
    return [
      { id: "benar", teks: "Benar" },
      { id: "salah", teks: "Salah" },
    ];
  }
  if (tipe === "skala") {
    return { min: 1, max: 5, min_label: "Kurang", max_label: "Sangat Baik" };
  }
  if (tipe === "matching") {
    return {
      kiri: [
        { id: "l1", teks: "" },
        { id: "l2", teks: "" },
        { id: "l3", teks: "" },
      ],
      kanan: [
        { id: "r1", teks: "" },
        { id: "r2", teks: "" },
        { id: "r3", teks: "" },
      ],
    };
  }
  if (tipe === "ordering") {
    return [
      { id: "u1", teks: "" },
      { id: "u2", teks: "" },
      { id: "u3", teks: "" },
    ];
  }
  return { placeholder: "" };
}

export function kunciDefaultUntuk(
  tipe: QuizTipeSoal,
  opsi: QuizSoal["opsi"],
): QuizKunci {
  if (tipe === "pg") {
    const first = Array.isArray(opsi) && opsi[0] ? opsi[0].id : "o1";
    return { id: first };
  }
  if (tipe === "bobot") return { terbalik: false };
  if (tipe === "multi") return { ids: [], parsial: true };
  if (tipe === "bs") return { nilai: "benar" };
  if (tipe === "isian") return { terima: [""] };
  if (tipe === "skala") return { nilai: "" };
  if (tipe === "matching") {
    const m = opsi as QuizMatchingOpsi;
    const pasangan: Record<string, string> = {};
    (m.kiri || []).forEach((l, i) => {
      if (m.kanan?.[i]) pasangan[l.id] = m.kanan[i].id;
    });
    return { pasangan, parsial: true };
  }
  if (tipe === "ordering") {
    const arr = Array.isArray(opsi) ? opsi : [];
    return { urutan: arr.map((o) => o.id), parsial: true };
  }
  return {};
}

export function buatSoalKosong(tipe: QuizTipeSoal = "pg", bagian = ""): BuilderSoalItem {
  const opsi = opsiDefaultUntuk(tipe);
  return {
    key: makeSoalKey(),
    id: null,
    tipe,
    bagian,
    pertanyaan: "",
    media_path: "",
    media_type: "",
    opsi,
    kunci: kunciDefaultUntuk(tipe, opsi),
    poin: tipe === "skala" ? 0 : tipe === "bobot" ? 5 : 10,
    wajib: true,
    pembahasan: "",
  };
}

export function normalizeSoalForBuilder(s: QuizSoal): BuilderSoalItem {
  const tipe = s.tipe;
  let opsi: QuizSoal["opsi"] = s.opsi;

  if (tipe === "bobot") {
    opsi =
      Array.isArray(opsi) && opsi.length
        ? opsi.map((o, i) => ({
            id: String(o.id || String(i + 1)),
            teks: String(o.teks || ""),
            poin: Number.isFinite(Number(o.poin))
              ? Math.max(0, Number(o.poin))
              : i + 1,
          }))
        : opsiDefaultUntuk("bobot");
  } else if (tipe === "pg" || tipe === "multi" || tipe === "ordering") {
    opsi =
      Array.isArray(opsi) && opsi.length
        ? opsi.map((o, i) => ({
            id: String(o.id || `${tipe === "ordering" ? "u" : "o"}${i + 1}`),
            teks: String(o.teks || ""),
          }))
        : opsiDefaultUntuk(tipe);
  } else if (tipe === "bs") {
    const arr = Array.isArray(opsi) ? opsi : [];
    const b = arr.find((x) => x.id === "benar") || arr[0];
    const sl = arr.find((x) => x.id === "salah") || arr[1];
    opsi = [
      { id: "benar", teks: String(b?.teks || "Benar") },
      { id: "salah", teks: String(sl?.teks || "Salah") },
    ];
  } else if (tipe === "skala") {
    const o = (opsi && !Array.isArray(opsi) ? opsi : {}) as Partial<QuizSkalaOpsi>;
    opsi = {
      min: Number(o.min ?? 1) || 1,
      max: Number(o.max ?? 5) || 5,
      min_label: String(o.min_label || ""),
      max_label: String(o.max_label || ""),
    };
  } else if (tipe === "matching") {
    const o = (opsi && !Array.isArray(opsi) ? opsi : {}) as Partial<QuizMatchingOpsi>;
    const kiri =
      Array.isArray(o.kiri) && o.kiri.length
        ? o.kiri.map((x, i) => ({ id: String(x.id || `l${i + 1}`), teks: String(x.teks || "") }))
        : (opsiDefaultUntuk("matching") as QuizMatchingOpsi).kiri;
    const kanan =
      Array.isArray(o.kanan) && o.kanan.length
        ? o.kanan.map((x, i) => ({ id: String(x.id || `r${i + 1}`), teks: String(x.teks || "") }))
        : (opsiDefaultUntuk("matching") as QuizMatchingOpsi).kanan;
    opsi = { kiri, kanan };
  } else {
    const o = (opsi && !Array.isArray(opsi) ? opsi : {}) as { placeholder?: string };
    opsi = { placeholder: String(o.placeholder || "") };
  }

  const rawK = (s.kunci && typeof s.kunci === "object" ? s.kunci : {}) as QuizKunci;
  let kunci: QuizKunci = {};
  if (tipe === "pg") {
    kunci = { id: String(rawK.id || "") };
  } else if (tipe === "bobot") {
    kunci = { terbalik: Boolean(rawK.terbalik) };
  } else if (tipe === "multi") {
    kunci = {
      ids: Array.isArray(rawK.ids) ? rawK.ids.map(String) : [],
      parsial: rawK.parsial !== false,
    };
  } else if (tipe === "bs") {
    kunci = {
      nilai:
        rawK.nilai === "salah"
          ? "salah"
          : rawK.nilai === "benar"
            ? "benar"
            : "",
    };
  } else if (tipe === "isian") {
    kunci = {
      terima:
        Array.isArray(rawK.terima) && rawK.terima.length
          ? rawK.terima.map(String)
          : [""],
    };
  } else if (tipe === "skala") {
    kunci = { nilai: String(rawK.nilai ?? "") };
  } else if (tipe === "matching") {
    kunci = {
      pasangan:
        rawK.pasangan && typeof rawK.pasangan === "object"
          ? { ...rawK.pasangan }
          : {},
      parsial: rawK.parsial !== false,
    };
  } else if (tipe === "ordering") {
    const arr = Array.isArray(opsi) ? opsi : [];
    kunci = {
      urutan:
        Array.isArray(rawK.urutan) && rawK.urutan.length
          ? rawK.urutan.map(String)
          : arr.map((x) => x.id),
      parsial: rawK.parsial !== false,
    };
  }

  const poinAuto =
    tipe === "bobot" && Array.isArray(opsi)
      ? Math.max(0, ...opsi.map((o) => Number(o.poin) || 0))
      : Number.isFinite(Number(s.poin))
        ? Number(s.poin)
        : 10;

  return {
    key: s.id ? `s_${s.id}` : makeSoalKey(),
    id: s.id ?? null,
    tipe,
    bagian: String(s.bagian || ""),
    pertanyaan: String(s.pertanyaan || ""),
    media_path: String(s.media_path || ""),
    media_type: s.media_type === "image" || s.media_type === "audio" ? s.media_type : "",
    opsi,
    kunci,
    poin: poinAuto,
    wajib: s.wajib !== false,
    pembahasan: String(s.pembahasan || ""),
  };
}

export function createEmptyQuizDraft(
  angkatanId: number | null,
  mode: QuizMode = "ujian",
) {
  const preset = QUIZ_MODE_META[mode].defaults;
  return {
    id: null as number | null,
    angkatan_id: angkatanId,
    global: false,
    mode,
    allow_publik: false,
    kode_publik: "",
    pin_publik: "",
    judul: "",
    deskripsi: "",
    kategori: "",
    status: "draft" as QuizStatus,
    pengaturan: normalizePengaturan(preset),
  };
}

// ================= ANSWER HELPERS & FORMATTERS =================
export function isSoalTerjawab(soal: QuizSoal, val: unknown): boolean {
  if (val === undefined || val === null) return false;
  if (soal.tipe === "multi") {
    return Array.isArray(val) && val.length > 0;
  }
  if (soal.tipe === "matching") {
    if (!val || typeof val !== "object" || Array.isArray(val)) return false;
    const rec = val as Record<string, string>;
    const mOpsi = soal.opsi as QuizMatchingOpsi;
    const totalKiri = (mOpsi?.kiri || []).length;
    const filled = Object.values(rec).filter((v) => String(v || "").trim() !== "").length;
    return totalKiri > 0 ? filled > 0 : false;
  }
  if (soal.tipe === "ordering") {
    return Array.isArray(val) && val.length > 0;
  }
  return String(val).trim() !== "";
}

export function formatJawabanTeks(soal: QuizSoal, rawVal: unknown): string {
  if (rawVal === undefined || rawVal === null) return "";
  if (soal.tipe === "pg" || soal.tipe === "bobot") {
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    const hit = ops.find((o) => String(o.id) === String(rawVal));
    return hit ? hit.teks : String(rawVal || "");
  }
  if (soal.tipe === "multi") {
    const arr = Array.isArray(rawVal) ? rawVal : [];
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    return arr
      .map((id) => {
        const hit = ops.find((o) => String(o.id) === String(id));
        return hit ? hit.teks : String(id);
      })
      .filter(Boolean)
      .join(", ");
  }
  if (soal.tipe === "bs") {
    const s = String(rawVal || "").toLowerCase();
    if (!s) return "";
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    const hit = ops.find((o) => String(o.id) === s);
    return hit ? hit.teks : s === "benar" ? "Benar" : "Salah";
  }
  if (soal.tipe === "matching") {
    if (typeof rawVal !== "object" || Array.isArray(rawVal)) return "";
    const rec = rawVal as Record<string, string>;
    const mOpsi = soal.opsi as QuizMatchingOpsi;
    const kiriMap = new Map((mOpsi?.kiri || []).map((x) => [x.id, x.teks]));
    const kananMap = new Map((mOpsi?.kanan || []).map((x) => [x.id, x.teks]));
    return Object.entries(rec)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => `${kiriMap.get(k) || k} → ${kananMap.get(v) || v}`)
      .join(" | ");
  }
  if (soal.tipe === "ordering") {
    const arr = Array.isArray(rawVal) ? rawVal : [];
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    const map = new Map(ops.map((o) => [String(o.id), o.teks]));
    return arr.map((id, i) => `${i + 1}. ${map.get(String(id)) || id}`).join(" → ");
  }
  return String(rawVal);
}

export function formatKunciTeks(soal: QuizSoal): string {
  const k = soal.kunci;
  if (!k) return "";
  if (soal.tipe === "pg") {
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    const hit = ops.find((o) => String(o.id) === String(k.id || ""));
    return hit ? hit.teks : "";
  }
  if (soal.tipe === "multi") {
    const ids = Array.isArray(k.ids) ? k.ids.map(String) : [];
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    return ids
      .map((id) => ops.find((o) => String(o.id) === id)?.teks || id)
      .filter(Boolean)
      .join(", ");
  }
  if (soal.tipe === "bs") {
    const v = String(k.nilai || "");
    if (!v) return "";
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    return ops.find((o) => o.id === v)?.teks || (v === "benar" ? "Benar" : "Salah");
  }
  if (soal.tipe === "isian") {
    return (Array.isArray(k.terima) ? k.terima : [])
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .join(" / ");
  }
  if (soal.tipe === "skala") {
    return k.nilai ? String(k.nilai) : "";
  }
  if (soal.tipe === "matching" && k.pasangan) {
    const mOpsi = soal.opsi as QuizMatchingOpsi;
    const kiriMap = new Map((mOpsi?.kiri || []).map((x) => [x.id, x.teks]));
    const kananMap = new Map((mOpsi?.kanan || []).map((x) => [x.id, x.teks]));
    return Object.entries(k.pasangan)
      .map(([lk, rk]) => `${kiriMap.get(lk) || lk} → ${kananMap.get(rk) || rk}`)
      .join(" | ");
  }
  if (soal.tipe === "ordering" && Array.isArray(k.urutan)) {
    const ops = Array.isArray(soal.opsi) ? soal.opsi : [];
    const map = new Map(ops.map((o) => [String(o.id), o.teks]));
    return k.urutan.map((id, i) => `${i + 1}. ${map.get(String(id)) || id}`).join(" → ");
  }
  return "";
}

/** Client-side evaluator khusus instant feedback (hanya bekerja saat server mengirim kunci). */
export function evaluasiInstantSoal(
  soal: QuizSoal,
  rawVal: unknown,
): { checked: boolean; benar: boolean | null; poin: number; maks: number } {
  if (!soal.kunci) return { checked: false, benar: null, poin: 0, maks: soal.poin };
  if (soal.tipe === "pg") {
    const keyId = String(soal.kunci.id || "");
    if (!keyId) return { checked: false, benar: null, poin: 0, maks: soal.poin };
    const ok = String(rawVal || "") === keyId;
    return { checked: true, benar: ok, poin: ok ? soal.poin : 0, maks: soal.poin };
  }
  if (soal.tipe === "bs") {
    const keyVal = String(soal.kunci.nilai || "").toLowerCase();
    if (!keyVal) return { checked: false, benar: null, poin: 0, maks: soal.poin };
    const ok = String(rawVal || "").toLowerCase() === keyVal;
    return { checked: true, benar: ok, poin: ok ? soal.poin : 0, maks: soal.poin };
  }
  if (soal.tipe === "isian") {
    const terima = (soal.kunci.terima || [])
      .map((x) => x.trim().replace(/\s+/g, " ").toLowerCase())
      .filter(Boolean);
    if (!terima.length) return { checked: false, benar: null, poin: 0, maks: soal.poin };
    const ans = String(rawVal || "").trim().replace(/\s+/g, " ").toLowerCase();
    const ok = Boolean(ans && terima.includes(ans));
    return { checked: true, benar: ok, poin: ok ? soal.poin : 0, maks: soal.poin };
  }
  if (soal.tipe === "multi") {
    const keyIds = new Set((soal.kunci.ids || []).map(String));
    if (!keyIds.size) return { checked: false, benar: null, poin: 0, maks: soal.poin };
    const ansArr = Array.isArray(rawVal) ? rawVal.map(String) : [];
    const hit = ansArr.filter((x) => keyIds.has(x)).length;
    const wrong = ansArr.filter((x) => !keyIds.has(x)).length;
    const ok = hit === keyIds.size && wrong === 0;
    const poin = ok
      ? soal.poin
      : soal.kunci.parsial !== false
        ? Math.round(soal.poin * Math.max(0, (hit - wrong) / keyIds.size) * 100) / 100
        : 0;
    return { checked: true, benar: ok, poin, maks: soal.poin };
  }
  if (soal.tipe === "matching" && soal.kunci.pasangan) {
    const entries = Object.entries(soal.kunci.pasangan).filter(([, v]) => Boolean(v));
    if (!entries.length) return { checked: false, benar: null, poin: 0, maks: soal.poin };
    const rec =
      rawVal && typeof rawVal === "object" && !Array.isArray(rawVal)
        ? (rawVal as Record<string, string>)
        : {};
    const hit = entries.filter(([k, v]) => rec[k] === v).length;
    const ok = hit === entries.length;
    const poin = ok
      ? soal.poin
      : soal.kunci.parsial !== false
        ? Math.round((soal.poin * hit) / entries.length * 100) / 100
        : 0;
    return { checked: true, benar: ok, poin, maks: soal.poin };
  }
  if (soal.tipe === "ordering" && Array.isArray(soal.kunci.urutan)) {
    const key = soal.kunci.urutan;
    if (!key.length) return { checked: false, benar: null, poin: 0, maks: soal.poin };
    const ans = Array.isArray(rawVal) ? rawVal.map(String) : [];
    const hit = key.filter((id, i) => ans[i] === id).length;
    const ok = hit === key.length && ans.length === key.length;
    const poin = ok
      ? soal.poin
      : soal.kunci.parsial !== false
        ? Math.round((soal.poin * hit) / key.length * 100) / 100
        : 0;
    return { checked: true, benar: ok, poin, maks: soal.poin };
  }
  return { checked: false, benar: null, poin: 0, maks: soal.poin };
}

// ================= ANALYTICS & ASPECTS =================
export interface AspekScoreRow {
  nama: string;
  skor: number;
  maks: number;
  jml: number;
  pct: number;
}

export function hitungAspekScores(
  soal: QuizSoal[],
  penilaian: Record<string, QuizPenilaianItem>,
): AspekScoreRow[] {
  const map = new Map<string, { nama: string; skor: number; maks: number; jml: number }>();
  for (const s of soal) {
    const asp = ekstrakAspekSoal(s);
    if (!asp) continue;
    const p = s.id != null ? penilaian[String(s.id)] : undefined;
    const maks = Number(p?.maks ?? s.poin ?? 0);
    const dapat = Number(p?.poin ?? 0);
    const cur = map.get(asp) || { nama: asp, skor: 0, maks: 0, jml: 0 };
    cur.skor += dapat;
    cur.maks += maks;
    cur.jml += 1;
    map.set(asp, cur);
  }
  return Array.from(map.values()).map((r) => ({
    ...r,
    pct: r.maks > 0 ? Math.round((r.skor / r.maks) * 100) : 0,
  }));
}

export interface QuizQuestionAnalytics {
  soalId: number;
  nomor: number;
  tipe: QuizTipeSoal;
  bagian: string;
  pertanyaan: string;
  dijawabCount: number;
  benarCount: number;
  salahCount: number;
  pctBenar: number | null;
  rataPoin: number;
  maksPoin: number;
  tingkat: "mudah" | "sedang" | "sulit" | "netral";
  opsiDistribusi: Array<{ id: string; teks: string; count: number; pct: number; isKunci: boolean }>;
}

export interface QuizAnalyticsSummary {
  total: number;
  selesai: number;
  perluKoreksi: number;
  internalCount: number;
  publikCount: number;
  rataSkor: number;
  rataPct: number;
  medianPct: number;
  tertinggiSkor: number;
  terendahSkor: number;
  lulusCount: number;
  tidakLulusCount: number;
  passRate: number | null;
  rataDurasiDetik: number | null;
  tabSwitchAlertCount: number;
  buckets: Array<{ label: string; min: number; max: number; count: number; pct: number }>;
  aspekAvg: Array<{ nama: string; rataPct: number; jmlSoal: number }>;
  butirSoal: QuizQuestionAnalytics[];
}

export function computeQuizAnalytics(
  tes: QuizSummary,
  soal: QuizSoal[],
  list: QuizHasilListRow[],
): QuizAnalyticsSummary {
  const total = list.length;
  const selesai = list.filter((x) => x.status === "selesai").length;
  const perluKoreksi = list.filter((x) => x.status === "menunggu_koreksi").length;
  const internalCount = list.filter((x) => x.sumber === "internal").length;
  const publikCount = list.filter((x) => x.sumber === "publik").length;
  const tabSwitchAlertCount = list.filter((x) => x.tab_switch_count > 0).length;

  const pcts = list
    .map((x) => (x.skor_maks > 0 ? (x.skor_total / x.skor_maks) * 100 : 0))
    .sort((a, b) => a - b);

  const rataSkor = total
    ? list.reduce((acc, r) => acc + Number(r.skor_total || 0), 0) / total
    : 0;
  const rataPct = total
    ? Math.round(pcts.reduce((a, b) => a + b, 0) / total)
    : 0;
  const medianPct = total
    ? Math.round(
        total % 2 === 1
          ? pcts[(total - 1) / 2]
          : (pcts[total / 2 - 1] + pcts[total / 2]) / 2,
      )
    : 0;
  const tertinggiSkor = total
    ? Math.max(...list.map((r) => Number(r.skor_total || 0)))
    : 0;
  const terendahSkor = total
    ? Math.min(...list.map((r) => Number(r.skor_total || 0)))
    : 0;

  const kkm = Number(tes.pengaturan.kkm || 0);
  const lulusCount =
    kkm > 0
      ? list.filter((r) =>
          typeof r.lulus === "boolean"
            ? r.lulus
            : r.status === "selesai" && r.skor_maks > 0
              ? (r.skor_total / r.skor_maks) * 100 >= kkm
              : false,
        ).length
      : 0;
  const tidakLulusCount =
    kkm > 0
      ? list.filter((r) =>
          typeof r.lulus === "boolean"
            ? !r.lulus
            : r.status === "selesai" && r.skor_maks > 0
              ? (r.skor_total / r.skor_maks) * 100 < kkm
              : false,
        ).length
      : 0;
  const dinilaiKkm = lulusCount + tidakLulusCount;
  const passRate = kkm > 0 && dinilaiKkm > 0 ? Math.round((lulusCount / dinilaiKkm) * 100) : null;

  const durList = list
    .map((r) => hitungDurasiDetik(r.mulai_at, r.selesai_at))
    .filter((d): d is number => d !== null);
  const rataDurasiDetik = durList.length
    ? Math.round(durList.reduce((a, b) => a + b, 0) / durList.length)
    : null;

  const bucketDefs = [
    { label: "0–20%", min: 0, max: 20 },
    { label: "21–40%", min: 20.001, max: 40 },
    { label: "41–60%", min: 40.001, max: 60 },
    { label: "61–80%", min: 60.001, max: 80 },
    { label: "81–100%", min: 80.001, max: 100 },
  ];
  const buckets = bucketDefs.map((b) => {
    const count = pcts.filter((p) => p >= b.min && p <= b.max).length;
    return {
      ...b,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  // Rata-rata per aspek
  const aspekMap = new Map<string, { sumPct: number; cnt: number; jmlSoal: number }>();
  if (total > 0) {
    for (const r of list) {
      const rows = hitungAspekScores(soal, r.penilaian || {});
      for (const a of rows) {
        const cur = aspekMap.get(a.nama) || { sumPct: 0, cnt: 0, jmlSoal: a.jml };
        cur.sumPct += a.pct;
        cur.cnt += 1;
        cur.jmlSoal = a.jml;
        aspekMap.set(a.nama, cur);
      }
    }
  }
  const aspekAvg = Array.from(aspekMap.entries()).map(([nama, v]) => ({
    nama,
    rataPct: v.cnt > 0 ? Math.round(v.sumPct / v.cnt) : 0,
    jmlSoal: v.jmlSoal,
  }));

  // Analisis butir soal
  const butirSoal: QuizQuestionAnalytics[] = soal.map((s, idx) => {
    const sid = s.id != null ? String(s.id) : "";
    let dijawabCount = 0;
    let benarCount = 0;
    let salahCount = 0;
    let totalPoin = 0;
    const opsiCount = new Map<string, number>();

    for (const r of list) {
      const val = sid ? r.jawaban?.[sid] : undefined;
      if (isSoalTerjawab(s, val)) dijawabCount += 1;
      const pen = sid ? r.penilaian?.[sid] : undefined;
      if (pen) {
        totalPoin += Number(pen.poin || 0);
        if (pen.benar === true) benarCount += 1;
        else if (pen.benar === false) salahCount += 1;
      }
      if (s.tipe === "pg" || s.tipe === "bobot" || s.tipe === "bs") {
        const k = String(val || "");
        if (k) opsiCount.set(k, (opsiCount.get(k) || 0) + 1);
      } else if (s.tipe === "multi" && Array.isArray(val)) {
        for (const v of val) {
          const k = String(v || "");
          if (k) opsiCount.set(k, (opsiCount.get(k) || 0) + 1);
        }
      }
    }

    const dinilai = benarCount + salahCount;
    const pctBenar = dinilai > 0 ? Math.round((benarCount / dinilai) * 100) : null;
    const tingkat: QuizQuestionAnalytics["tingkat"] =
      pctBenar === null
        ? "netral"
        : pctBenar >= 75
          ? "mudah"
          : pctBenar >= 45
            ? "sedang"
            : "sulit";

    let opsiDistribusi: QuizQuestionAnalytics["opsiDistribusi"] = [];
    if (
      (s.tipe === "pg" || s.tipe === "bobot" || s.tipe === "bs" || s.tipe === "multi") &&
      Array.isArray(s.opsi)
    ) {
      const keySet = new Set<string>(
        s.tipe === "pg"
          ? [String(s.kunci?.id || "")]
          : s.tipe === "bs"
            ? [String(s.kunci?.nilai || "")]
            : s.tipe === "multi"
              ? (s.kunci?.ids || []).map(String)
              : [],
      );
      opsiDistribusi = s.opsi.map((o) => {
        const count = opsiCount.get(String(o.id)) || 0;
        return {
          id: String(o.id),
          teks: o.teks || String(o.id),
          count,
          pct: total > 0 ? Math.round((count / total) * 100) : 0,
          isKunci: keySet.has(String(o.id)),
        };
      });
    }

    return {
      soalId: s.id || idx + 1,
      nomor: idx + 1,
      tipe: s.tipe,
      bagian: ekstrakAspekSoal(s),
      pertanyaan: s.pertanyaan,
      dijawabCount,
      benarCount,
      salahCount,
      pctBenar,
      rataPoin: total > 0 ? Math.round((totalPoin / total) * 100) / 100 : 0,
      maksPoin: Number(s.poin || 0),
      tingkat,
      opsiDistribusi,
    };
  });

  return {
    total,
    selesai,
    perluKoreksi,
    internalCount,
    publikCount,
    rataSkor,
    rataPct,
    medianPct,
    tertinggiSkor,
    terendahSkor,
    lulusCount,
    tidakLulusCount,
    passRate,
    rataDurasiDetik,
    tabSwitchAlertCount,
    buckets,
    aspekAvg,
    butirSoal,
  };
}

// ================= EXPORT CSV & PRINT PDF =================
function slugFile(teks: string, fallback = "quiz"): string {
  return (
    String(teks || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || fallback
  );
}

export function downloadCsv(filename: string, rows: Array<Array<unknown>>): void {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + rows.map((row) => row.map(esc).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportQuizDetailCsv(
  detail: QuizHasilDetailResponse,
  showNilai: boolean,
  showKunci: boolean,
): void {
  const { tes, peserta, soal, hasil } = detail;
  const durDetik = hitungDurasiDetik(hasil.mulai_at, hasil.selesai_at);
  const maks = Number(hasil.skor_maks || 0);
  const tot = hasil.skor_total;
  const pct = maks > 0 && tot !== null ? `${Math.round((tot / maks) * 100)}%` : "-";

  const rows: Array<Array<unknown>> = [
    ["Quiz", tes.judul],
    ["Nama", peserta.nama],
    ["Sumber", peserta.sumber === "publik" ? "Link Publik" : "Internal OSIS"],
    ["Kelas / Jabatan", peserta.kelas || peserta.jabatan || "-"],
    ["Status", hasil.status === "menunggu_koreksi" ? "Menunggu Koreksi" : "Selesai"],
    [
      "Skor Total",
      showNilai && tot !== null ? `${fmtAngka(tot)} / ${fmtAngka(maks)} (${pct})` : "-",
    ],
    [
      "Kelulusan KKM",
      hasil.lulus === true ? "LULUS" : hasil.lulus === false ? "TIDAK LULUS" : "-",
    ],
    ["Percobaan Ke", hasil.percobaan_ke],
    ["Pindah Tab", hasil.tab_switch_count],
    ["Mulai", fmtWaktu(hasil.mulai_at)],
    ["Selesai", fmtWaktu(hasil.selesai_at)],
    ["Durasi", fmtDurasiPanjang(durDetik)],
  ];
  if (hasil.catatan_koreksi) rows.push(["Catatan Korektor", hasil.catatan_koreksi]);

  const aspekRows = showNilai ? hitungAspekScores(soal, hasil.penilaian || {}) : [];
  if (aspekRows.length >= 2) {
    rows.push([]);
    rows.push(["Ringkasan Aspek", "Skor", "Maks", "Persentase"]);
    aspekRows.forEach((a) =>
      rows.push([a.nama, fmtAngka(a.skor), fmtAngka(a.maks), `${a.pct}%`]),
    );
  }

  rows.push([]);
  const head = ["No", "Bagian/Aspek", "Tipe", "Pertanyaan", "Jawaban"];
  if (showNilai) head.push("Poin", "Poin Maks");
  if (showKunci) head.push("Kunci");
  head.push("Catatan Soal");
  rows.push(head);

  soal.forEach((s, idx) => {
    const sid = s.id != null ? String(s.id) : "";
    const p = sid ? hasil.penilaian?.[sid] : undefined;
    const row: unknown[] = [
      idx + 1,
      ekstrakAspekSoal(s) || "-",
      tipeMeta(s.tipe).label,
      s.pertanyaan,
      formatJawabanTeks(s, sid ? hasil.jawaban?.[sid] : undefined),
    ];
    if (showNilai) {
      row.push(p?.poin != null ? fmtAngka(p.poin) : "", fmtAngka(p?.maks ?? s.poin));
    }
    if (showKunci) {
      row.push(formatKunciTeks(s));
    }
    row.push(p?.catatan || "");
    rows.push(row);
  });

  downloadCsv(
    `hasil-${slugFile(peserta.nama, "peserta")}-${slugFile(tes.judul, "quiz")}.csv`,
    rows,
  );
}

export function exportQuizRekapCsv(
  tes: QuizSummary,
  soal: QuizSoal[],
  list: QuizHasilListRow[],
): void {
  const aspekList = hitungAspekScores(soal, {}).map((a) => a.nama);
  const pakaiAspek = aspekList.length >= 2;

  const header: string[] = [
    "No",
    "Nama",
    "Sumber",
    "Username",
    "Jabatan / Kelas",
    "Info Tambahan",
    "Status",
    "Lulus KKM",
    "Skor Otomatis",
    "Skor Manual",
    "Skor Total",
    "Skor Maks",
    "Persentase (%)",
    "Percobaan",
    "Pindah Tab",
    "Mulai",
    "Selesai",
    "Durasi",
    "Catatan Korektor",
  ];
  if (pakaiAspek) {
    aspekList.forEach((asp) => header.push(`Skor ${asp}`));
  }
  soal.forEach((s, idx) => {
    const t = s.pertanyaan.replace(/[\r\n]+/g, " ").trim().slice(0, 80);
    header.push(`${idx + 1}. ${t}`);
    header.push(`${idx + 1}. Poin`);
  });

  const dataRows = list.map((r, rIdx) => {
    const maks = Number(r.skor_maks || 0);
    const pct = maks > 0 ? Math.round((r.skor_total / maks) * 100) : "";
    const durDetik = hitungDurasiDetik(r.mulai_at, r.selesai_at);
    const row: unknown[] = [
      rIdx + 1,
      r.nama,
      r.sumber === "publik" ? "Publik" : "Internal",
      r.username,
      r.kelas || r.jabatan,
      r.peserta_info,
      r.status,
      r.lulus === true ? "Lulus" : r.lulus === false ? "Tidak Lulus" : "-",
      r.skor_otomatis,
      r.skor_manual,
      r.skor_total,
      r.skor_maks,
      pct,
      r.percobaan_ke,
      r.tab_switch_count,
      fmtWaktu(r.mulai_at),
      fmtWaktu(r.selesai_at),
      fmtDurasiPanjang(durDetik),
      r.catatan_koreksi,
    ];
    if (pakaiAspek) {
      const m = new Map(
        hitungAspekScores(soal, r.penilaian || {}).map((a) => [a.nama, a.skor]),
      );
      aspekList.forEach((a) => row.push(fmtAngka(m.get(a) || 0)));
    }
    soal.forEach((s) => {
      const sid = s.id != null ? String(s.id) : "";
      const p = sid ? r.penilaian?.[sid] : undefined;
      row.push(
        formatJawabanTeks(s, sid ? r.jawaban?.[sid] : undefined),
        p?.poin != null ? fmtAngka(p.poin) : "",
      );
    });
    return row;
  });

  downloadCsv(`rekap-${slugFile(tes.judul, "quiz")}.csv`, [header, ...dataRows]);
}

function escHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function printHtmlDocument(html: string): void {
  let fr = document.getElementById("quizPrintFrame") as HTMLIFrameElement | null;
  if (!fr) {
    fr = document.createElement("iframe");
    fr.id = "quizPrintFrame";
    fr.style.cssText =
      "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(fr);
  }
  const win = fr.contentWindow;
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  window.setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      // Abaikan jika browser memblokir print
    }
  }, 250);
}

export function printQuizRekapPdf(
  tes: QuizSummary,
  list: QuizHasilListRow[],
  stats: QuizAnalyticsSummary,
): void {
  const rowsHtml = list
    .map((r, idx) => {
      const pct = r.skor_maks > 0 ? Math.round((r.skor_total / r.skor_maks) * 100) : 0;
      const dur = fmtDurasiPanjang(hitungDurasiDetik(r.mulai_at, r.selesai_at));
      const lulusTxt =
        r.lulus === true ? "Lulus" : r.lulus === false ? "Belum Lulus" : "-";
      return `<tr>
        <td>${idx + 1}</td>
        <td><b>${escHtml(r.nama)}</b><br><small>${escHtml(r.kelas || r.jabatan || (r.sumber === "publik" ? "Publik" : "OSIS"))}</small></td>
        <td>${r.sumber === "publik" ? "Publik" : "Internal"}</td>
        <td><b>${fmtAngka(r.skor_total)}</b> / ${fmtAngka(r.skor_maks)} (${pct}%)</td>
        <td>${escHtml(lulusTxt)}</td>
        <td>${escHtml(dur)}</td>
        <td>${r.tab_switch_count > 0 ? `${r.tab_switch_count}x` : "-"}</td>
        <td>${escHtml(fmtWaktu(r.selesai_at))}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8">
    <title>Rekap Quiz - ${escHtml(tes.judul)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:24px;font-size:12px;line-height:1.5}
      .kop{text-align:center;border-bottom:3px double #111;padding-bottom:8px;margin-bottom:14px}
      .kop h1{font-size:17px;margin:0}
      .kop p{margin:3px 0 0;color:#444}
      .kpi{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px}
      .kpi div{border:1.5px solid #222;padding:6px 10px;border-radius:8px;min-width:110px}
      .kpi small{display:block;font-size:10px;text-transform:uppercase;color:#555}
      .kpi b{font-size:15px}
      table{width:100%;border-collapse:collapse}
      th,td{border:1px solid #bbb;padding:6px 8px;text-align:left;vertical-align:top}
      th{background:#f3f3f3;font-size:11px;text-transform:uppercase}
      small{color:#555}
      ${OSIS_PRINT_HEADER_CSS}
    </style></head><body>
    ${renderOsisPrintHeaderHtml({
      title: "REKAP HASIL QUIZ",
      lines: [tes.judul],
    })}
    <div class="kpi">
      <div><small>Total Peserta</small><b>${stats.total}</b></div>
      <div><small>Rata-rata</small><b>${fmtAngka(stats.rataSkor)} (${stats.rataPct}%)</b></div>
      <div><small>Median</small><b>${stats.medianPct}%</b></div>
      <div><small>Tertinggi</small><b>${fmtAngka(stats.tertinggiSkor)}</b></div>
      ${stats.passRate !== null ? `<div><small>Lulus KKM (${tes.pengaturan.kkm}%)</small><b>${stats.lulusCount} (${stats.passRate}%)</b></div>` : ""}
    </div>
    <table>
      <thead><tr><th>#</th><th>Peserta</th><th>Sumber</th><th>Skor</th><th>KKM</th><th>Durasi</th><th>Tab</th><th>Selesai</th></tr></thead>
      <tbody>${rowsHtml || '<tr><td colspan="8">Belum ada peserta.</td></tr>'}</tbody>
    </table>
    <p style="font-size:11px;color:#555;margin-top:12px">Dicetak ${escHtml(fmtWaktu(new Date().toISOString()))} dari Portal Internal OSIS Tarpan One.</p>
    </body></html>`;

  printHtmlDocument(html);
}

export function printQuizDetailPdf(
  detail: QuizHasilDetailResponse,
  showNilai: boolean,
  showKunci: boolean,
): void {
  const { tes, peserta, soal, hasil } = detail;
  const pct =
    hasil.skor_maks > 0 && hasil.skor_total !== null
      ? Math.round((hasil.skor_total / hasil.skor_maks) * 100)
      : null;

  const itemsHtml = soal
    .map((s, idx) => {
      const sid = s.id != null ? String(s.id) : "";
      const ans = formatJawabanTeks(s, sid ? hasil.jawaban?.[sid] : undefined);
      const p = sid ? hasil.penilaian?.[sid] : undefined;
      const kunci = showKunci ? formatKunciTeks(s) : "";
      return `<div class="q">
        <div class="qh"><b>#${idx + 1} (${escHtml(tipeMeta(s.tipe).label)})</b>${showNilai && s.poin > 0 ? ` — <span>${fmtAngka(p?.poin ?? 0)} / ${fmtAngka(p?.maks ?? s.poin)} poin</span>` : ""}</div>
        <div class="qt">${escHtml(s.pertanyaan)}</div>
        <div class="qa">Jawaban: ${ans ? escHtml(ans) : "<i>Tidak dijawab</i>"}</div>
        ${kunci ? `<div class="qk">Kunci: ${escHtml(kunci)}</div>` : ""}
        ${showKunci && s.pembahasan ? `<div class="qb">Pembahasan: ${escHtml(s.pembahasan)}</div>` : ""}
        ${p?.catatan ? `<div class="qb">Catatan: ${escHtml(p.catatan)}</div>` : ""}
      </div>`;
    })
    .join("");

  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8">
    <title>Hasil Quiz - ${escHtml(peserta.nama)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:24px;font-size:12px;line-height:1.55}
      .kop{text-align:center;border-bottom:3px double #111;padding-bottom:8px;margin-bottom:14px}
      .kop h1{font-size:17px;margin:0}
      .meta{margin-bottom:14px;border:1.5px solid #222;border-radius:8px;padding:10px}
      .q{border-bottom:1px solid #ddd;padding:8px 0;page-break-inside:avoid}
      .qh{font-size:11px;color:#444}
      .qt{font-weight:bold;margin:3px 0;white-space:pre-wrap}
      .qa{white-space:pre-wrap}
      .qk{color:#166534;font-weight:bold;margin-top:2px}
      .qb{color:#555;font-style:italic;margin-top:2px}
      ${OSIS_PRINT_HEADER_CSS}
    </style></head><body>
    ${renderOsisPrintHeaderHtml({
      title: "HASIL QUIZ",
      lines: [tes.judul],
    })}
    <div class="meta">
      <b>Peserta:</b> ${escHtml(peserta.nama)} ${peserta.kelas || peserta.jabatan ? `(${escHtml(peserta.kelas || peserta.jabatan)})` : ""}<br>
      <b>Waktu Selesai:</b> ${escHtml(fmtWaktu(hasil.selesai_at))} · <b>Durasi:</b> ${escHtml(fmtDurasiPanjang(hitungDurasiDetik(hasil.mulai_at, hasil.selesai_at)))}<br>
      ${showNilai && hasil.skor_total !== null ? `<b>Skor:</b> ${fmtAngka(hasil.skor_total)} / ${fmtAngka(hasil.skor_maks)}${pct !== null ? ` (${pct}%)` : ""}${hasil.lulus === true ? " · LULUS" : hasil.lulus === false ? " · BELUM LULUS" : ""}` : "<b>Status:</b> Terkumpul"}
      ${hasil.catatan_koreksi ? `<br><b>Catatan Korektor:</b> ${escHtml(hasil.catatan_koreksi)}` : ""}
    </div>
    ${itemsHtml}
    </body></html>`;

  printHtmlDocument(html);
}

// ================= BULK IMPORT PARSER (TEXT / JSON / CSV) =================
export function parseQuickTextImport(raw: string): BuilderSoalItem[] {
  const blocks = raw
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const out: BuilderSoalItem[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    let pertanyaan = "";
    let bagian = "";
    let pembahasan = "";
    let poin = 10;
    let kunciRaw = "";
    let tipeHint = "";
    const ops: QuizOpsiItem[] = [];

    for (const line of lines) {
      const mBag = line.match(/^(?:bagian|aspek|section)\s*:\s*(.+)$/i);
      if (mBag) {
        bagian = mBag[1].trim();
        continue;
      }
      const mTipe = line.match(/^tipe\s*:\s*(.+)$/i);
      if (mTipe) {
        tipeHint = mTipe[1].trim().toLowerCase();
        continue;
      }
      const mPoin = line.match(/^poin\s*:\s*(\d+(?:\.\d+)?)$/i);
      if (mPoin) {
        poin = Number(mPoin[1]) || 10;
        continue;
      }
      const mKunci = line.match(/^(?:kunci|jawaban|answer)\s*:\s*(.+)$/i);
      if (mKunci) {
        kunciRaw = mKunci[1].trim();
        continue;
      }
      const mBahas = line.match(/^(?:pembahasan|penjelasan)\s*:\s*(.+)$/i);
      if (mBahas) {
        pembahasan = mBahas[1].trim();
        continue;
      }
      const mOpt = line.match(/^([A-Ha-h])[.)]\s+(.+)$/);
      if (mOpt) {
        const letter = mOpt[1].toUpperCase();
        const teks = mOpt[2].trim();
        const isStar = teks.endsWith("*");
        const cleanTeks = isStar ? teks.slice(0, -1).trim() : teks;
        const oid = `o${ops.length + 1}`;
        ops.push({ id: oid, teks: cleanTeks });
        if (isStar && !kunciRaw) kunciRaw = letter;
        continue;
      }
      const cleanQ = line.replace(/^(?:Q\d*\s*:\s*|\d+[.)]\s+)/i, "");
      pertanyaan = pertanyaan ? `${pertanyaan}\n${cleanQ}` : cleanQ;
    }

    if (!pertanyaan) continue;

    if (tipeHint === "essay" || (ops.length === 0 && !kunciRaw)) {
      const s = buatSoalKosong("essay", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.pembahasan = pembahasan;
      out.push(s);
    } else if (
      tipeHint === "bs" ||
      (ops.length === 0 && /^(benar|salah|true|false)$/i.test(kunciRaw))
    ) {
      const s = buatSoalKosong("bs", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.kunci = {
        nilai: /^(benar|true)$/i.test(kunciRaw) ? "benar" : "salah",
      };
      s.pembahasan = pembahasan;
      out.push(s);
    } else if (ops.length === 0 && kunciRaw) {
      const s = buatSoalKosong("isian", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.kunci = {
        terima: kunciRaw
          .split("|")
          .map((x) => x.trim())
          .filter(Boolean),
      };
      s.pembahasan = pembahasan;
      out.push(s);
    } else {
      const letters = kunciRaw
        .toUpperCase()
        .split(/[,;\s]+/)
        .filter((x) => /^[A-H]$/.test(x));
      const isMulti = tipeHint === "multi" || letters.length > 1;
      const s = buatSoalKosong(isMulti ? "multi" : "pg", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.opsi = ops.length >= 2 ? ops : opsiDefaultUntuk("pg");
      if (isMulti) {
        s.kunci = {
          ids: letters
            .map((l) => ops[l.charCodeAt(0) - 65]?.id)
            .filter((x): x is string => Boolean(x)),
          parsial: true,
        };
      } else {
        const idx = letters[0] ? letters[0].charCodeAt(0) - 65 : 0;
        s.kunci = { id: ops[idx]?.id || ops[0]?.id || "o1" };
      }
      s.pembahasan = pembahasan;
      out.push(s);
    }
  }
  return out;
}

export function parseJsonQuizImport(raw: string): BuilderSoalItem[] {
  const parsed = JSON.parse(raw) as unknown;
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { soal?: unknown }).soal)
      ? (parsed as { soal: unknown[] }).soal
      : [];
  const out: BuilderSoalItem[] = [];
  for (const el of arr) {
    if (!el || typeof el !== "object") continue;
    const rec = el as Record<string, unknown>;
    const normalized = normalizeSoalForBuilder({
      id: null,
      tipe: (String(rec.tipe || "pg").toLowerCase() as QuizTipeSoal) || "pg",
      bagian: String(rec.bagian || ""),
      pertanyaan: String(rec.pertanyaan || ""),
      media_path: String(rec.media_path || ""),
      media_type:
        rec.media_type === "image" || rec.media_type === "audio"
          ? rec.media_type
          : "",
      opsi: (rec.opsi ?? opsiDefaultUntuk("pg")) as QuizSoal["opsi"],
      kunci: (rec.kunci && typeof rec.kunci === "object"
        ? rec.kunci
        : {}) as QuizKunci,
      poin: Number(rec.poin ?? 10),
      wajib: rec.wajib !== false,
      pembahasan: String(rec.pembahasan || ""),
    });
    if (normalized.pertanyaan.trim()) {
      normalized.id = null;
      normalized.key = makeSoalKey("imp");
      out.push(normalized);
    }
  }
  return out;
}

function parseCsvLine(line: string): string[] {
  const res: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ",") {
      res.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  res.push(cur.trim());
  return res;
}

export function parseCsvQuizImport(raw: string): BuilderSoalItem[] {
  const lines = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (name: string) => header.findIndex((h) => h.includes(name));
  const iTipe = col("tipe");
  const iBag = col("bagian");
  const iTanya = col("pertanyaan");
  const iA = col("opsi_a");
  const iB = col("opsi_b");
  const iC = col("opsi_c");
  const iD = col("opsi_d");
  const iKunci = col("kunci");
  const iPoin = col("poin");
  const iBahas = col("pembahasan");

  const out: BuilderSoalItem[] = [];
  for (let r = 1; r < lines.length; r++) {
    const vals = parseCsvLine(lines[r]);
    const pertanyaan = iTanya >= 0 ? vals[iTanya] || "" : vals[2] || "";
    if (!pertanyaan) continue;
    const tipeRaw = (iTipe >= 0 ? vals[iTipe] : vals[0] || "pg").toLowerCase();
    const bagian = iBag >= 0 ? vals[iBag] || "" : "";
    const kunciStr = iKunci >= 0 ? vals[iKunci] || "" : "";
    const poin = Number(iPoin >= 0 ? vals[iPoin] : 10) || 10;
    const pembahasan = iBahas >= 0 ? vals[iBahas] || "" : "";

    if (tipeRaw === "essay") {
      const s = buatSoalKosong("essay", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.pembahasan = pembahasan;
      out.push(s);
    } else if (tipeRaw === "bs") {
      const s = buatSoalKosong("bs", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.kunci = { nilai: /^salah|false$/i.test(kunciStr) ? "salah" : "benar" };
      s.pembahasan = pembahasan;
      out.push(s);
    } else if (tipeRaw === "isian") {
      const s = buatSoalKosong("isian", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.kunci = { terima: kunciStr.split("|").map((x) => x.trim()).filter(Boolean) };
      s.pembahasan = pembahasan;
      out.push(s);
    } else {
      const rawOps = [iA, iB, iC, iD]
        .map((ci) => (ci >= 0 ? vals[ci] || "" : ""))
        .filter(Boolean);
      const ops: QuizOpsiItem[] = (rawOps.length >= 2 ? rawOps : ["Opsi A", "Opsi B"]).map(
        (teks, idx) => ({ id: `o${idx + 1}`, teks }),
      );
      const isMulti = tipeRaw === "multi";
      const s = buatSoalKosong(isMulti ? "multi" : "pg", bagian);
      s.pertanyaan = pertanyaan;
      s.poin = poin;
      s.opsi = ops;
      const letters = kunciStr
        .toUpperCase()
        .split(/[,;\s]+/)
        .filter((x) => /^[A-D]$/.test(x));
      if (isMulti) {
        s.kunci = {
          ids: letters
            .map((l) => ops[l.charCodeAt(0) - 65]?.id)
            .filter((x): x is string => Boolean(x)),
          parsial: true,
        };
      } else {
        const idx = letters[0] ? letters[0].charCodeAt(0) - 65 : 0;
        s.kunci = { id: ops[idx]?.id || ops[0].id };
      }
      s.pembahasan = pembahasan;
      out.push(s);
    }
  }
  return out;
}

export function downloadQuizImportCsvTemplate(): void {
  downloadCsv("template-import-quiz.csv", [
    ["tipe", "bagian", "pertanyaan", "opsi_a", "opsi_b", "opsi_c", "opsi_d", "kunci", "poin", "pembahasan"],
    ["pg", "AD/ART", "Kepanjangan dari OSIS adalah...", "Organisasi Siswa Intra Sekolah", "Organisasi Sekolah Indonesia Satu", "Organisasi Siswa Indonesia", "Organisasi Studi Intra Sekolah", "A", "10", "OSIS adalah Organisasi Siswa Intra Sekolah."],
    ["multi", "Kepemimpinan", "Pilih 2 nilai utama pengurus OSIS:", "Disiplin", "Egois", "Tanggung jawab", "Menunda tugas", "A,C", "10", "Disiplin dan tanggung jawab."],
    ["bs", "Umum", "Rapat evaluasi wajib memiliki notulensi.", "", "", "", "", "benar", "5", "Setiap rapat harus tercatat."],
    ["isian", "Umum", "Nama sekolah kita adalah SMK ... 1 Cipatat", "", "", "", "", "Taruna Harapan|Taruna Harapan 1", "10", "SMK Taruna Harapan 1 Cipatat."],
    ["essay", "Motivasi", "Jelaskan motivasi kamu bergabung dengan OSIS!", "", "", "", "", "", "20", "Dinilai berdasarkan ketulusan dan visi."],
  ]);
}
