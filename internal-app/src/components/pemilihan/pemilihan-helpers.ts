import type {
  PemilihanHasilVisibilitas,
  PemilihanMode,
  PemilihanPemilihRow,
  PemilihanRekapResponse,
  PemilihanSavePayload,
  PemilihanStatus,
} from "@/api/pemilihan";

export const PEMILIHAN_STATUS_META: Record<
  PemilihanStatus,
  { label: string; className: string; desc: string }
> = {
  draft: {
    label: "Draft",
    className:
      "bg-[var(--paper-soft)] text-[var(--gray)] border-[var(--line)]",
    desc: "Belum tampil di halaman publik",
  },
  aktif: {
    label: "Dibuka",
    className:
      "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--bd)]",
    desc: "Pemilih bisa masuk bilik suara",
  },
  ditutup: {
    label: "Ditutup",
    className:
      "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--bd)]",
    desc: "Pemungutan selesai, menunggu pengumuman",
  },
  diumumkan: {
    label: "Diumumkan",
    className:
      "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] border-[var(--bd)]",
    desc: "Hasil akhir terbuka untuk publik",
  },
};

export const PEMILIHAN_MODE_META: Record<
  PemilihanMode,
  { label: string; short: string; desc: string }
> = {
  token: {
    label: "Token Sekali Pakai (DPT / Massal)",
    short: "Token DPT",
    desc: "Tiap siswa pakai 1 kode token unik. Paling aman untuk pemilu resmi.",
  },
  bilik: {
    label: "Bilik TPS / Operator",
    short: "Bilik TPS",
    desc: "Panitia verifikasi siswa di meja operator lalu buka bilik / kasih QR sekali pakai.",
  },
  terbuka: {
    label: "Terbuka (Nama + Kelas + Perangkat)",
    short: "Terbuka",
    desc: "Tanpa token, 1 perangkat 1 suara. Cocok untuk voting santai / non-resmi.",
  },
};

export const PEMILIHAN_VISIBILITAS_META: Record<
  PemilihanHasilVisibilitas,
  { label: string; desc: string }
> = {
  terkunci: {
    label: "Terkunci sampai Diumumkan",
    desc: "Angka suara disembunyikan total di server sampai panitia klik Umumkan Hasil.",
  },
  setelah_tutup: {
    label: "Otomatis setelah Ditutup",
    desc: "Hasil otomatis muncul saat status Ditutup / melewati jadwal tutup.",
  },
  live: {
    label: "Live Count Real-Time",
    desc: "Perolehan suara langsung bisa dipantau publik saat voting berjalan.",
  },
};

export interface PemilihanPreset {
  id: string;
  label: string;
  badge: string;
  desc: string;
  payload: PemilihanSavePayload;
}

export const PEMILIHAN_PRESETS: PemilihanPreset[] = [
  {
    id: "ketos",
    label: "Ketua OSIS Saja",
    badge: "1 Posisi · 1 Orang",
    desc: "Pemilihan perorangan Ketua OSIS. Pemilih memilih tepat 1 kandidat.",
    payload: {
      judul: "Pemilihan Ketua OSIS",
      deskripsi: "Gunakan hak suaramu untuk memilih Ketua OSIS terbaik.",
      status: "draft",
      mode_verifikasi: "token",
      hasil_visibilitas: "terkunci",
      izinkan_preview: true,
      wajib_kelas: true,
      posisi: [
        {
          nama: "Ketua OSIS",
          deskripsi: "Pilih 1 kandidat Ketua OSIS.",
          min_pilih: 1,
          max_pilih: 1,
          wajib: true,
          kandidat: [],
        },
      ],
    },
  },
  {
    id: "waketos",
    label: "Wakil Ketua OSIS Saja",
    badge: "1 Posisi · 1 Orang",
    desc: "Pemilihan khusus Wakil Ketua OSIS secara perorangan.",
    payload: {
      judul: "Pemilihan Wakil Ketua OSIS",
      deskripsi: "Gunakan hak suaramu untuk memilih Wakil Ketua OSIS terbaik.",
      status: "draft",
      mode_verifikasi: "token",
      hasil_visibilitas: "terkunci",
      izinkan_preview: true,
      wajib_kelas: true,
      posisi: [
        {
          nama: "Wakil Ketua OSIS",
          deskripsi: "Pilih 1 kandidat Wakil Ketua OSIS.",
          min_pilih: 1,
          max_pilih: 1,
          wajib: true,
          kandidat: [],
        },
      ],
    },
  },
  {
    id: "ketos-waketos-pisah",
    label: "Ketos & Waketos Terpisah",
    badge: "2 Posisi · 1 Link",
    desc: "Sekali masuk bilik, pemilih mencoblos Ketua OSIS lalu Wakil Ketua OSIS secara berurutan.",
    payload: {
      judul: "Pemilu Ketua & Wakil Ketua OSIS",
      deskripsi: "Pilih 1 Ketua OSIS dan 1 Wakil Ketua OSIS secara berurutan.",
      status: "draft",
      mode_verifikasi: "token",
      hasil_visibilitas: "terkunci",
      izinkan_preview: true,
      wajib_kelas: true,
      posisi: [
        {
          nama: "Ketua OSIS",
          deskripsi: "Surat suara 1: pilih 1 kandidat Ketua OSIS.",
          min_pilih: 1,
          max_pilih: 1,
          wajib: true,
          kandidat: [],
        },
        {
          nama: "Wakil Ketua OSIS",
          deskripsi: "Surat suara 2: pilih 1 kandidat Wakil Ketua OSIS.",
          min_pilih: 1,
          max_pilih: 1,
          wajib: true,
          kandidat: [],
        },
      ],
    },
  },
  {
    id: "paslon",
    label: "Paslon Ketos + Waketos",
    badge: "1 Posisi · Paket",
    desc: "Tiap nomor urut berisi 1 pasangan calon (Ketua & Wakil Ketua OSIS).",
    payload: {
      judul: "Pemilu Paslon Ketua & Wakil Ketua OSIS",
      deskripsi: "Pilih 1 pasangan calon (paslon) Ketua & Wakil Ketua OSIS.",
      status: "draft",
      mode_verifikasi: "token",
      hasil_visibilitas: "terkunci",
      izinkan_preview: true,
      wajib_kelas: true,
      posisi: [
        {
          nama: "Pasangan Calon Ketua & Wakil Ketua OSIS",
          deskripsi: "Pilih 1 paslon favoritmu.",
          min_pilih: 1,
          max_pilih: 1,
          wajib: true,
          kandidat: [],
        },
      ],
    },
  },
  {
    id: "multi-orang",
    label: "Pilih >1 Orang (Formatur / Tim)",
    badge: "Multi-Pilih",
    desc: "Pemilih bisa memilih beberapa orang sekaligus (contoh: 1 sampai 3 kandidat).",
    payload: {
      judul: "Pemilihan Formatur OSIS",
      deskripsi: "Pilih maksimal 3 kandidat yang menurutmu paling tepat.",
      status: "draft",
      mode_verifikasi: "token",
      hasil_visibilitas: "terkunci",
      izinkan_preview: true,
      wajib_kelas: true,
      posisi: [
        {
          nama: "Kandidat Formatur",
          deskripsi: "Pilih 1 sampai 3 kandidat.",
          min_pilih: 1,
          max_pilih: 3,
          wajib: true,
          kandidat: [],
        },
      ],
    },
  },
  {
    id: "custom",
    label: "Custom Bebas",
    badge: "Mulai Kosong",
    desc: "Atur sendiri nama event, jumlah posisi, batas pilihan, dan mode verifikasi.",
    payload: {
      judul: "Pemilihan Baru",
      deskripsi: "",
      status: "draft",
      mode_verifikasi: "token",
      hasil_visibilitas: "terkunci",
      izinkan_preview: true,
      wajib_kelas: true,
      posisi: [
        {
          nama: "Surat Suara 1",
          deskripsi: "",
          min_pilih: 1,
          max_pilih: 1,
          wajib: true,
          kandidat: [],
        },
      ],
    },
  },
];

export function buildPublicPilihUrl(kode: string): string {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://app.osistarpanone.my.id";
  return `${origin}/pilih/${encodeURIComponent(kode.trim().toUpperCase())}`;
}

export function buildPublicHasilUrl(kode: string): string {
  return `${buildPublicPilihUrl(kode)}/hasil`;
}

export function buildBilikUrl(kode: string, token: string): string {
  return `${buildPublicPilihUrl(kode)}?token=${encodeURIComponent(token.trim().toUpperCase())}&bilik=1`;
}

export function fmtDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function localInputToIso(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function aturanPilihLabel(p: {
  min_pilih: number;
  max_pilih: number;
  wajib: boolean;
}): string {
  if (p.max_pilih === 1) {
    return p.wajib ? "Pilih tepat 1" : "Maks 1 (boleh abstain)";
  }
  if (p.min_pilih === p.max_pilih && p.wajib) {
    return `Pilih tepat ${p.max_pilih}`;
  }
  const minTxt = p.wajib ? Math.max(1, p.min_pilih) : p.min_pilih;
  return p.wajib
    ? `Pilih ${minTxt}–${p.max_pilih}`
    : `Maks ${p.max_pilih} (boleh abstain)`;
}

/**
 * Parse teks paste DPT (CSV, titik-koma, atau tab dari Excel/Sheets):
 * format per baris: `Nama, Kelas, NIS` (Kelas & NIS opsional).
 */
export function parseDptText(
  raw: string,
  kelasDefault = "",
): Array<{ nama: string; kelas: string; nis: string }> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: Array<{ nama: string; kelas: string; nis: string }> = [];

  for (const line of lines) {
    const sep = line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",";
    const parts = line.split(sep).map((s) => s.trim().replace(/^"|"$/g, ""));
    const first = (parts[0] || "").toLowerCase();
    // Lewati baris header umum
    if (
      out.length === 0 &&
      (first === "nama" || first === "name" || first === "nama siswa")
    ) {
      continue;
    }
    const nama = (parts[0] || "").trim();
    const kelas = (parts[1] || kelasDefault || "").trim();
    const nis = (parts[2] || "").trim();
    if (!nama && !nis) continue;
    out.push({ nama, kelas, nis });
  }
  return out;
}

function escapeCsvCell(v: string | number | boolean | null | undefined): string {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function downloadCsvFile(filename: string, rows: Array<Array<string | number>>) {
  const csv = "\uFEFF" + rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportPemilihCsv(
  kode: string,
  rows: PemilihanPemilihRow[],
): void {
  const data: Array<Array<string | number>> = [
    ["Token", "Nama", "Kelas", "NIS", "Sumber", "Aktif", "Sudah Memilih", "Waktu Memilih"],
    ...rows.map((r) => [
      r.token,
      r.nama,
      r.kelas,
      r.nis,
      r.sumber,
      r.aktif ? "Ya" : "Tidak",
      r.sudah_memilih ? "Ya" : "Belum",
      r.memilih_at ? fmtDateTimeShort(r.memilih_at) : "",
    ]),
  ];
  downloadCsvFile(`dpt-token-${kode.toLowerCase()}.csv`, data);
}

export function exportRekapCsv(rekap: PemilihanRekapResponse): void {
  const data: Array<Array<string | number>> = [
    ["Event", rekap.event.judul],
    ["Kode", rekap.event.kode],
    ["Total Suara Masuk", rekap.total_suara_masuk],
    [],
    ["Posisi", "No Urut", "Kandidat / Paslon", "Jumlah Suara", "Persentase (%)"],
  ];

  for (const pos of rekap.posisi) {
    for (const k of pos.kandidat) {
      data.push([pos.nama, k.no_urut, k.nama, k.suara, k.persen]);
    }
    if (pos.abstain > 0) {
      data.push([pos.nama, "-", "Abstain / Tidak Memilih", pos.abstain, ""]);
    }
  }

  if (rekap.partisipasi_kelas.length > 0) {
    data.push([]);
    data.push(["Kelas", "Sudah Memilih", "Total Terdaftar", "Persentase (%)"]);
    for (const pk of rekap.partisipasi_kelas) {
      const pct = pk.total > 0 ? Math.round((pk.sudah * 1000) / pk.total) / 10 : 0;
      data.push([pk.kelas, pk.sudah, pk.total, pct]);
    }
  }

  downloadCsvFile(`rekap-pemilihan-${rekap.event.kode.toLowerCase()}.csv`, data);
}
