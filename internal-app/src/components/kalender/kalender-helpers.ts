import {
  Bell,
  Check,
  Copy,
  Eye,
  Flag,
  Hourglass,
  Pencil,
  RotateCcw,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import { normalizeAgendaFotos, type AgendaRow } from "@/api/agenda";
import type { KalenderRow, ProgramRow } from "@/api/kalender";
import {
  copyToClipboard,
  type OsisCtxSpec,
} from "@/components/osis/OsisContextMenu";

export const KATEGORI_LIST = [
  { key: "rapat", label: "Rapat", icon: Users },
  { key: "kegiatan", label: "Kegiatan", icon: Flag },
  { key: "deadline", label: "Deadline", icon: Hourglass },
  { key: "pengingat", label: "Pengingat", icon: Bell },
  { key: "lainnya", label: "Lainnya", icon: Tag },
] as const;

export const PENGINGAT_OPTIONS: Record<string, string> = {
  hari_h: "Hari-H Pagi (06:30 WIB)",
  keduanya: "H-1 Malam & Hari-H Pagi",
  h_min_1: "H-1 Malam (19:00 WIB)",
  "1_jam": "1 Jam Sebelum Mulai",
  mati: "Tanpa Push HP",
};

export const HARI_LABEL = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export interface UnifiedEntry {
  uid: string;
  rawId: number;
  sumber: "kalender" | "bulanan" | "tahunan" | "agenda";
  judul: string;
  kategori: string;
  kategoriLabel: string;
  mulai: string;
  selesaiTgl: string;
  jamMulai: string;
  jamSelesai: string;
  lokasi: string;
  deskripsi: string;
  sekbidId: number | null;
  pengunggah: string;
  selesai: boolean;
  pengingat: string;
  programId: number | null;
  agendaId: number | null;
  progress: number;
  statusProg: string;
  pj: string;
  fotosCount: number;
}

export interface MonthCell {
  ymd: string;
  day: number;
  inMonth: boolean;
}

export type DayTone = "none" | "urgent" | "proker" | "jadwal" | "done";

export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fromYmd(ymd: string): Date {
  const [y, m, d] = String(ymd || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function fmtTanggalPanjang(ymd: string): string {
  if (!ymd) return "-";
  return fromYmd(ymd).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function fmtTanggalPendek(ymd: string): string {
  if (!ymd) return "-";
  return fromYmd(ymd).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtJam(mulai?: string | null, selesai?: string | null): string {
  if (!mulai) return "Seharian";
  if (selesai) return `${mulai} – ${selesai} WIB`;
  return `${mulai} WIB`;
}

export function buildMonthCells(tahunAktif: number, bulanAktif: number): MonthCell[] {
  const first = new Date(tahunAktif, bulanAktif, 1, 12, 0, 0);
  const startWeekday = first.getDay();
  const start = new Date(tahunAktif, bulanAktif, 1 - startWeekday, 12, 0, 0);
  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(start);
    cur.setDate(start.getDate() + i);
    cells.push({
      ymd: toYmd(cur),
      day: cur.getDate(),
      inMonth: cur.getMonth() === bulanAktif,
    });
  }
  return cells;
}

export function buildUnifiedEntries(
  jadwalList: KalenderRow[],
  programList: ProgramRow[],
  agendaList: AgendaRow[],
): UnifiedEntry[] {
  const out: UnifiedEntry[] = [];

  for (const k of jadwalList) {
    const m = String(k.tanggal || "").slice(0, 10);
    if (!m) continue;
    const sRaw = k.tgl_selesai ? String(k.tgl_selesai).slice(0, 10) : "";
    const katMeta = KATEGORI_LIST.find((x) => x.key === k.kategori);
    out.push({
      uid: `kal-${k.id}`,
      rawId: k.id,
      sumber: "kalender",
      judul: k.judul,
      kategori: k.kategori || "rapat",
      kategoriLabel: katMeta?.label || "Jadwal",
      mulai: m,
      selesaiTgl: sRaw && sRaw >= m ? sRaw : m,
      jamMulai: k.jam_mulai || "",
      jamSelesai: k.jam_selesai || "",
      lokasi: k.lokasi || "",
      deskripsi: k.deskripsi || "",
      sekbidId: k.sekbid_id,
      pengunggah: k.pengunggah || "",
      selesai: Boolean(k.selesai),
      pengingat: k.pengingat || "hari_h",
      programId: k.program_id,
      agendaId: k.agenda_id,
      progress: 0,
      statusProg: "",
      pj: "",
      fotosCount: 0,
    });
  }

  for (const p of programList) {
    const m = String(p.tgl_mulai || p.tgl_selesai || "").slice(0, 10);
    if (!m) continue;
    const sRaw = p.tgl_selesai ? String(p.tgl_selesai).slice(0, 10) : "";
    const isBul = p.tipe === "bulanan";
    out.push({
      uid: `prog-${p.id}`,
      rawId: p.id,
      sumber: isBul ? "bulanan" : "tahunan",
      judul: p.nama,
      kategori: "kegiatan",
      kategoriLabel: isBul ? "Program Bulanan" : "Program Tahunan",
      mulai: m,
      selesaiTgl: sRaw && sRaw >= m ? sRaw : m,
      jamMulai: "",
      jamSelesai: "",
      lokasi: p.lokasi || "",
      deskripsi: p.deskripsi || "",
      sekbidId: p.sekbid_id,
      pengunggah: p.pengunggah || "",
      selesai: p.status === "selesai",
      pengingat: "mati",
      programId: p.id,
      agendaId: null,
      progress: Number(p.progress || 0),
      statusProg: p.status || "rencana",
      pj: p.pj || "",
      fotosCount: 0,
    });
  }

  for (const a of agendaList) {
    const m = String(a.tanggal || "").slice(0, 10);
    if (!m) continue;
    out.push({
      uid: `agd-${a.id}`,
      rawId: a.id,
      sumber: "agenda",
      judul: a.judul,
      kategori: "kegiatan",
      kategoriLabel: "Agenda Dokumentasi",
      mulai: m,
      selesaiTgl: m,
      jamMulai: "",
      jamSelesai: "",
      lokasi: a.lokasi || "",
      deskripsi: a.deskripsi || "",
      sekbidId: a.sekbid_id,
      pengunggah: a.pengunggah || "",
      selesai: true,
      pengingat: "mati",
      programId: null,
      agendaId: a.id,
      progress: 100,
      statusProg: "selesai",
      pj: "",
      fotosCount: normalizeAgendaFotos(a.fotos).length,
    });
  }

  return out;
}

export function entryPillColor(
  sumber: UnifiedEntry["sumber"],
  selesai: boolean,
): string {
  if (selesai && sumber === "kalender") {
    return "bg-[var(--green-bg)] text-[var(--green)] border-[var(--green)]";
  }
  if (sumber === "kalender") {
    return "bg-[var(--red)] text-white border-[var(--bd)]";
  }
  if (sumber === "bulanan" || sumber === "tahunan") {
    return "bg-blue-100 text-blue-800 border-blue-700 dark:bg-[#14243d] dark:text-[#8ab8ff]";
  }
  return "bg-[var(--green-bg)] text-[var(--green)] border-[var(--green)]";
}

export function entryDotColor(it: UnifiedEntry, diffDays: number): string {
  if (it.selesai && it.sumber === "kalender") return "bg-[var(--green)]";
  if (
    (it.sumber === "bulanan" || it.sumber === "tahunan") &&
    !it.selesai &&
    diffDays >= 0 &&
    diffDays <= 7
  ) {
    return "bg-[var(--red)]";
  }
  if (it.sumber === "kalender" && !it.selesai) {
    if (
      it.kategori === "rapat" ||
      it.kategori === "deadline" ||
      (diffDays >= 0 && diffDays <= 3)
    ) {
      return "bg-[var(--red)]";
    }
    return "bg-[var(--tone-amber-fg)]";
  }
  if (it.sumber === "bulanan" || it.sumber === "tahunan") {
    return "bg-[var(--tone-blue-fg)]";
  }
  return "bg-[var(--green)]";
}

export function getDayVisual(
  ymd: string,
  items: UnifiedEntry[],
  todayMs: number,
): { tone: DayTone; pulse: boolean; diffDays: number } {
  const diffDays = Math.round((fromYmd(ymd).getTime() - todayMs) / 86_400_000);
  if (items.length === 0) return { tone: "none", pulse: false, diffDays };

  const isNearWeek = diffDays >= 0 && diffDays <= 7;
  const isNear3 = diffDays >= 0 && diffDays <= 3;

  const hasUrgent = items.some(
    (it) =>
      (!it.selesai &&
        it.sumber === "kalender" &&
        (it.kategori === "rapat" || it.kategori === "deadline" || isNear3)) ||
      (!it.selesai &&
        (it.sumber === "bulanan" || it.sumber === "tahunan") &&
        isNearWeek),
  );
  if (hasUrgent) {
    return { tone: "urgent", pulse: diffDays >= 0 && diffDays <= 7, diffDays };
  }

  if (
    items.some(
      (it) =>
        (it.sumber === "bulanan" || it.sumber === "tahunan") && !it.selesai,
    )
  ) {
    return { tone: "proker", pulse: false, diffDays };
  }

  if (items.some((it) => it.sumber === "kalender" && !it.selesai)) {
    return { tone: "jadwal", pulse: false, diffDays };
  }

  return { tone: "done", pulse: false, diffDays };
}

export interface EntryContextMenuDeps {
  jadwalList: KalenderRow[];
  bisaKendali: (sekbidId: number | null | undefined) => boolean;
  togglePending: boolean;
  onOpenDetail: (uid: string) => void;
  onToggleSelesai: (entry: UnifiedEntry) => void;
  onEdit: (row: KalenderRow) => void;
  onDelete: (row: KalenderRow) => void;
}

export function buildEntryContextMenu(
  it: UnifiedEntry,
  deps: EntryContextMenuDeps,
): OsisCtxSpec {
  const rawKal =
    it.sumber === "kalender"
      ? deps.jadwalList.find((j) => j.id === it.rawId) || null
      : null;
  const canEdit = Boolean(rawKal && deps.bisaKendali(it.sekbidId));
  return {
    title: it.judul,
    subtitle: `${fmtTanggalPendek(it.mulai)} · ${fmtJam(it.jamMulai, it.jamSelesai)}`,
    badge: it.kategoriLabel,
    items: [
      {
        label: "Lihat Detail",
        icon: Eye,
        tone: "blue",
        onSelect: () => deps.onOpenDetail(it.uid),
      },
      {
        label: it.selesai ? "Batal Selesai" : "Tandai Selesai",
        icon: it.selesai ? RotateCcw : Check,
        tone: "green",
        hidden: !canEdit,
        disabled: deps.togglePending,
        onSelect: () => deps.onToggleSelesai(it),
      },
      {
        label: "Salin Judul",
        icon: Copy,
        onSelect: () => copyToClipboard(it.judul, "Judul jadwal disalin!"),
      },
      { type: "separator" },
      {
        label: "Edit Jadwal",
        icon: Pencil,
        tone: "yellow",
        hidden: !canEdit,
        onSelect: () => {
          if (rawKal) deps.onEdit(rawKal);
        },
      },
      {
        label: "Hapus Jadwal",
        icon: Trash2,
        danger: true,
        hidden: !canEdit,
        onSelect: () => {
          if (rawKal) deps.onDelete(rawKal);
        },
      },
    ],
  };
}
