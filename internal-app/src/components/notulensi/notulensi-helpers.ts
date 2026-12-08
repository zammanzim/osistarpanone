import { toast } from "sonner";
import type {
  NotulensiFormPayload,
  NotulensiRow,
  TindakLanjutItem,
} from "@/api/notulensi";

export const DRAFT_KEY = "osis_internal_draft_notulensi_v1";

export interface PendingFileItem {
  file: File;
  previewUrl: string;
}

export interface PendingTaskEntry {
  notulensiId: number;
  notulensiJudul: string;
  tanggal: string;
  task: TindakLanjutItem;
}

export interface NotulensiStats {
  total: number;
  selesai: number;
  belumTl: number;
  rencana: number;
  batal: number;
  pendingTasks: PendingTaskEntry[];
}

export const STATUS_META: Record<
  string,
  {
    label: string;
    shortLabel: string;
    badgeCls: string;
    dotCls: string;
  }
> = {
  selesai: {
    label: "Selesai",
    shortLabel: "Selesai",
    badgeCls:
      "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--bd)]",
    dotCls: "bg-[var(--green)]",
  },
  belum_tindaklanjut: {
    label: "Belum Tindak Lanjut",
    shortLabel: "Belum TL",
    badgeCls:
      "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] border-[var(--bd)]",
    dotCls: "bg-[var(--red)]",
  },
  rencana: {
    label: "Rencana",
    shortLabel: "Rencana",
    badgeCls:
      "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--bd)]",
    dotCls: "bg-[var(--yellow)]",
  },
  batal: {
    label: "Batal",
    shortLabel: "Batal",
    badgeCls: "bg-[var(--inv-bg)] text-[var(--inv-fg)] border-[var(--bd)]",
    dotCls: "bg-[var(--gray)]",
  },
};

export const STATUS_OPTIONS = [
  { value: "selesai", label: "Selesai" },
  { value: "belum_tindaklanjut", label: "Belum Tindak Lanjut" },
  { value: "rencana", label: "Rencana" },
  { value: "batal", label: "Batal" },
];

export function statusInfo(status?: string | null) {
  const k = String(status || "").trim();
  return (
    STATUS_META[k] || {
      label: k || "-",
      shortLabel: k || "-",
      badgeCls: "bg-[var(--paper-2)] text-[var(--ink)] border-[var(--bd)]",
      dotCls: "bg-[var(--gray)]",
    }
  );
}

export function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function blankTl(): TindakLanjutItem {
  return { tugas: "", pic: "", deadline: "", status: "belum" };
}

export function createEmptyForm(notulisDefault = ""): NotulensiFormPayload {
  return {
    judul: "",
    tanggal: todayYmd(),
    waktu_mulai: "",
    waktu_selesai: "",
    lokasi: "",
    divisi: "Umum",
    pimpinan: "",
    notulis: notulisDefault,
    peserta: "",
    agenda_topik: "",
    isi_pembahasan: "",
    keputusan: "",
    tindak_lanjut: [blankTl()],
    status: "selesai",
  };
}

export function parsePesertaList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return String(raw)
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function fmtTanggalPanjang(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  const clean = String(ymd).slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function fmtTanggalPendek(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  const clean = String(ymd).slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtBulanTahunSingkat(ymd: string | null | undefined): string {
  if (!ymd) return "";
  const clean = String(ymd).slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
    month: "short",
    year: "2-digit",
  });
}

export function fmtWaktu(
  mulai?: string | null,
  selesai?: string | null,
): string {
  const m = String(mulai || "").trim();
  const s = String(selesai || "").trim();
  if (m && s) return `${m} – ${s}`;
  return m || s || "-";
}

export function linkUntuk(id: number): string {
  return `${window.location.origin}/notulensi?id=${id}`;
}

export function formatTeksWA(item: NotulensiRow): string {
  const st = statusInfo(item.status);
  const peserta = parsePesertaList(item.peserta);
  const lines: string[] = [
    `📋 *NOTULENSI RAPAT — ${item.judul || "Tanpa Judul"}*`,
    `Status: ${st.label}${item.divisi ? ` · ${item.divisi}` : ""}`,
    "",
    `📅 Tanggal: ${fmtTanggalPanjang(item.tanggal)}`,
    `⏰ Waktu: ${fmtWaktu(item.waktu_mulai, item.waktu_selesai)}`,
  ];
  if (item.lokasi) lines.push(`📍 Tempat: ${item.lokasi}`);
  if (item.pimpinan) lines.push(`🎙️ Pimpinan: ${item.pimpinan}`);
  if (item.notulis) lines.push(`✍️ Notulis: ${item.notulis}`);
  if (peserta.length > 0) lines.push(`👥 Peserta: ${peserta.length} orang`);

  if (item.agenda_topik) {
    lines.push("", `*Agenda Pembahasan:*`, item.agenda_topik);
  }
  if (item.isi_pembahasan) {
    lines.push("", `*Hasil Pembahasan:*`, item.isi_pembahasan);
  }
  if (item.keputusan) {
    lines.push("", `*Keputusan Rapat:*`, item.keputusan);
  }
  if (item.tindak_lanjut.length > 0) {
    lines.push("", `*Tindak Lanjut (${item.tindak_lanjut.length}):*`);
    item.tindak_lanjut.forEach((t, i) => {
      const mark = t.status === "selesai" ? "✅" : "⬜";
      const meta = [t.pic, t.deadline ? fmtTanggalPendek(t.deadline) : ""]
        .filter(Boolean)
        .join(" · ");
      lines.push(
        `${i + 1}. ${mark} ${t.tugas || "-"}${meta ? ` (${meta})` : ""}`,
      );
    });
  }
  lines.push("", `🔗 Baca lengkap: ${linkUntuk(item.id)}`);
  return lines.join("\n");
}

export async function copyText(text: string, msg: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(msg);
  } catch {
    toast.error("Gagal menyalin ke clipboard.");
  }
}

export function readDraft(): NotulensiFormPayload | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NotulensiFormPayload>;
    if (!parsed || typeof parsed !== "object") return null;
    const hasContent = Boolean(
      parsed.judul?.trim() ||
        parsed.agenda_topik?.trim() ||
        parsed.isi_pembahasan?.trim() ||
        parsed.keputusan?.trim() ||
        parsed.peserta?.trim(),
    );
    if (!hasContent) return null;
    return {
      ...createEmptyForm(),
      ...parsed,
      tindak_lanjut:
        Array.isArray(parsed.tindak_lanjut) && parsed.tindak_lanjut.length > 0
          ? parsed.tindak_lanjut
          : [blankTl()],
    };
  } catch {
    return null;
  }
}

export function writeDraft(form: NotulensiFormPayload | null) {
  try {
    if (!form) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  } catch {
    // Abaikan error storage
  }
}
