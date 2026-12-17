import type { MenuGroupName, MenuItemDef } from "@/lib/menu";
import type { ResolvedSidebarItem } from "@/lib/sidebar-config";
import { getGroupTone } from "@/lib/sidebar-icons";

export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fromYmd(s: string): Date {
  const [y, m, d] = String(s || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d, 12, 0, 0) : new Date();
}

export function shiftYmd(ymd: string, delta: number): string {
  const d = fromYmd(ymd);
  d.setDate(d.getDate() + delta);
  return toYmd(d);
}

export function diffDays(target: string, from: string): number {
  return Math.round(
    (fromYmd(target).getTime() - fromYmd(from).getTime()) / 86400000,
  );
}

export function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export type WibSlot = "pagi" | "siang" | "sore" | "malam";

export type FlagCode =
  | "id"
  | "gb"
  | "fr"
  | "es"
  | "it"
  | "de"
  | "jp"
  | "pt"
  | "nl"
  | "kr"
  | "sa"
  | "cn"
  | "us";

export interface ForeignGreeting {
  text: string;
  lang: string;
}

const LANG_FLAG_MAP: Record<string, FlagCode> = {
  Inggris: "gb",
  Prancis: "fr",
  Spanyol: "es",
  Italia: "it",
  Jerman: "de",
  Jepang: "jp",
  Portugis: "pt",
  Belanda: "nl",
  Korea: "kr",
  Arab: "sa",
  Mandarin: "cn",
  Hawaii: "us",
  Indonesia: "id",
  Sunda: "id",
  Jawa: "id",
  Bali: "id",
  Padang: "id",
  Aceh: "id",
  Banjar: "id",
  Bugis: "id",
  Ambon: "id",
  Batak: "id",
  Papua: "id",
};

export function getGreetingFlagCode(lang: string): FlagCode {
  return LANG_FLAG_MAP[lang] || "id";
}

export const FOREIGN_GREETINGS: Record<WibSlot, readonly ForeignGreeting[]> = {
  pagi: [
    { text: "Selamat pagi", lang: "Indonesia" },
    { text: "Good morning", lang: "Inggris" },
    { text: "Bonjour", lang: "Prancis" },
    { text: "Buenos días", lang: "Spanyol" },
    { text: "Buongiorno", lang: "Italia" },
    { text: "Guten Morgen", lang: "Jerman" },
    { text: "Ohayou", lang: "Jepang" },
    { text: "Bom dia", lang: "Portugis" },
    { text: "Goedemorgen", lang: "Belanda" },
    { text: "Annyeong", lang: "Korea" },
    { text: "Hola", lang: "Spanyol" },
    { text: "صباح الخير", lang: "Arab" },
    { text: "Zao an", lang: "Mandarin" },
    { text: "Aloha", lang: "Hawaii" },
    { text: "Wilujeng enjing", lang: "Sunda" },
    { text: "Sugeng enjang", lang: "Jawa" },
    { text: "Rahajeng semeng", lang: "Bali" },
    { text: "Salamaik pagi", lang: "Padang" },
    { text: "Seulamat beungoh", lang: "Aceh" },
    { text: "Salamat baisukan", lang: "Banjar" },
    { text: "Salama' ele", lang: "Bugis" },
    { text: "Slamat pagi", lang: "Ambon" },
    { text: "Horas", lang: "Batak" },
    { text: "Amole", lang: "Papua" },
  ],
  siang: [
    { text: "Selamat siang", lang: "Indonesia" },
    { text: "Good afternoon", lang: "Inggris" },
    { text: "Bonjour", lang: "Prancis" },
    { text: "Buenas tardes", lang: "Spanyol" },
    { text: "Buon pomeriggio", lang: "Italia" },
    { text: "Guten Tag", lang: "Jerman" },
    { text: "Konnichiwa", lang: "Jepang" },
    { text: "Boa tarde", lang: "Portugis" },
    { text: "Goedemiddag", lang: "Belanda" },
    { text: "Hola", lang: "Spanyol" },
    { text: "Ciao", lang: "Italia" },
    { text: "Annyeong", lang: "Korea" },
    { text: "مرحبا", lang: "Arab" },
    { text: "Ni hao", lang: "Mandarin" },
    { text: "Aloha", lang: "Hawaii" },
    { text: "Wilujeng siang", lang: "Sunda" },
    { text: "Sugeng siang", lang: "Jawa" },
    { text: "Rahajeng tengai", lang: "Bali" },
    { text: "Salamaik siang", lang: "Padang" },
    { text: "Seulamat cot uroe", lang: "Aceh" },
    { text: "Salamat tangah hari", lang: "Banjar" },
    { text: "Salama' tangasso", lang: "Bugis" },
    { text: "Halo basudara", lang: "Ambon" },
    { text: "Horas", lang: "Batak" },
    { text: "Tabea", lang: "Papua" },
  ],
  sore: [
    { text: "Selamat sore", lang: "Indonesia" },
    { text: "Good afternoon", lang: "Inggris" },
    { text: "Bonsoir", lang: "Prancis" },
    { text: "Buenas tardes", lang: "Spanyol" },
    { text: "Buonasera", lang: "Italia" },
    { text: "Guten Tag", lang: "Jerman" },
    { text: "Konnichiwa", lang: "Jepang" },
    { text: "Boa tarde", lang: "Portugis" },
    { text: "Goedemiddag", lang: "Belanda" },
    { text: "Annyeong", lang: "Korea" },
    { text: "Salut", lang: "Prancis" },
    { text: "Ciao", lang: "Italia" },
    { text: "Hola", lang: "Spanyol" },
    { text: "مساء الخير", lang: "Arab" },
    { text: "Ni hao", lang: "Mandarin" },
    { text: "Aloha", lang: "Hawaii" },
    { text: "Wilujeng sonten", lang: "Sunda" },
    { text: "Sugeng sonten", lang: "Jawa" },
    { text: "Rahajeng sanja", lang: "Bali" },
    { text: "Salamaik patang", lang: "Padang" },
    { text: "Seulamat seupot", lang: "Aceh" },
    { text: "Salamat kamarian", lang: "Banjar" },
    { text: "Salama' araweng", lang: "Bugis" },
    { text: "Halo basudara", lang: "Ambon" },
    { text: "Horas", lang: "Batak" },
    { text: "Tabea", lang: "Papua" },
  ],
  malam: [
    { text: "Selamat malam", lang: "Indonesia" },
    { text: "Good evening", lang: "Inggris" },
    { text: "Bonsoir", lang: "Prancis" },
    { text: "Buenas noches", lang: "Spanyol" },
    { text: "Buonasera", lang: "Italia" },
    { text: "Guten Abend", lang: "Jerman" },
    { text: "Konbanwa", lang: "Jepang" },
    { text: "Boa noite", lang: "Portugis" },
    { text: "Goedenavond", lang: "Belanda" },
    { text: "Annyeong", lang: "Korea" },
    { text: "Ciao", lang: "Italia" },
    { text: "مساء الخير", lang: "Arab" },
    { text: "Wanshang hao", lang: "Mandarin" },
    { text: "Aloha", lang: "Hawaii" },
    { text: "Wilujeng wengi", lang: "Sunda" },
    { text: "Sugeng dalu", lang: "Jawa" },
    { text: "Rahajeng wengi", lang: "Bali" },
    { text: "Salamaik malam", lang: "Padang" },
    { text: "Seulamat malam", lang: "Aceh" },
    { text: "Salamat malam", lang: "Banjar" },
    { text: "Salama' wenni", lang: "Bugis" },
    { text: "Slamat malam", lang: "Ambon" },
    { text: "Horas", lang: "Batak" },
    { text: "Kinaonak", lang: "Papua" },
  ],
};

export const SANTAI_QUOTES: readonly string[] = [
  "Hari ini lengang — santai dulu, jangan lupa cek info terbaru di bawah.",
  "Satu keluarga, satu gerak — hal kecil hari ini bikin acara besok makin rapi.",
  "Kerja bareng biar ringan, jangan lupa istirahat juga di sela kesibukan.",
  "Belum ada jadwal mendesak — waktu pas buat nyicil proker atau rapihin arsip.",
  "Ada ide seru buat sekolah? Catat dulu di agenda atau bahas bareng sekbid.",
  "Pelan-pelan yang penting jalan — semangat terus buat pengurus OSIS Tarpan One.",
  "Semua aman terkendali hari ini — langsung pilih menu favoritmu di bawah.",
  "Kompak di belakang layar, kerasa dampaknya buat satu sekolah.",
];

export function getWibSlot(now: Date): WibSlot {
  try {
    const h = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        hour12: false,
      }).format(now),
    );
    if (h >= 4 && h <= 10) return "pagi";
    if (h >= 11 && h <= 14) return "siang";
    if (h >= 15 && h <= 17) return "sore";
    return "malam";
  } catch {
    return "pagi";
  }
}

export const GROUP_ICON_TONE: Record<MenuGroupName, string> = {
  Utama: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  "Proker & Media": "bg-[var(--tone-orange-bg)] text-[var(--tone-orange-fg)]",
  "Rekrutmen & Tes": "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  Sekretaris: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  Bendahara: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  "Super Admin": "bg-[var(--inv-bg)] text-[var(--yellow)]",
};

export function iconToneForModule(mod: MenuItemDef | ResolvedSidebarItem): string {
  if (mod.id === "informasi" || mod.id === "tabungan") {
    return "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]";
  }
  if (mod.id === "anggota") {
    return "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]";
  }
  if ("groupTone" in mod && mod.groupTone) {
    return getGroupTone(mod.groupTone).iconToneClass;
  }
  if (mod.group && mod.group in GROUP_ICON_TONE) {
    return GROUP_ICON_TONE[mod.group as MenuGroupName];
  }
  return "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]";
}
