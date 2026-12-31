import {
  Archive,
  Award,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Camera,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  ClipboardPen,
  Coins,
  Compass,
  Crown,
  ExternalLink,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  Flag,
  FolderOpen,
  Globe,
  GraduationCap,
  Heart,
  History,
  Home,
  Image,
  Inbox,
  Info,
  KeyRound,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Mic,
  Music,
  Newspaper,
  Package,
  Palette,
  PieChart,
  PiggyBank,
  QrCode,
  Rocket,
  Send,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Trophy,
  UserCheck,
  UserCircle,
  UserCog,
  Users,
  Video,
  Vote,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface SidebarIconEntry {
  key: string;
  label: string;
  keywords: string;
  icon: LucideIcon;
}

export const SIDEBAR_ICON_LIST: SidebarIconEntry[] = [
  // Bawaan modul & grup OSIS
  { key: "compass", label: "Kompas", keywords: "utama navigasi arah", icon: Compass },
  { key: "rocket", label: "Roket", keywords: "proker media launching", icon: Rocket },
  { key: "clipboard-check", label: "Ceklis Papan", keywords: "absensi rekrutmen tes", icon: ClipboardCheck },
  { key: "folder-open", label: "Folder", keywords: "dokumen arsip sekretaris", icon: FolderOpen },
  { key: "coins", label: "Koin", keywords: "uang kas bendahara iuran", icon: Coins },
  { key: "crown", label: "Mahkota", keywords: "super admin ketua vip", icon: Crown },
  { key: "layout-grid", label: "Grid", keywords: "dashboard beranda menu", icon: LayoutGrid },
  { key: "calendar-check", label: "Kalender Cek", keywords: "kalender jadwal kegiatan", icon: CalendarCheck },
  { key: "calendar-days", label: "Kalender Hari", keywords: "agenda timeline tanggal", icon: CalendarDays },
  { key: "calendar-range", label: "Kalender Rentang", keywords: "program bulanan jadwal", icon: CalendarRange },
  { key: "calendar", label: "Kalender", keywords: "program tahunan jadwal", icon: Calendar },
  { key: "megaphone", label: "Toa", keywords: "informasi pengumuman broadcast", icon: Megaphone },
  { key: "users", label: "Anggota", keywords: "orang tim pengurus siswa", icon: Users },
  { key: "newspaper", label: "Koran", keywords: "poster berita feed publikasi", icon: Newspaper },
  { key: "messages-square", label: "Diskusi", keywords: "wawancara obrolan chat", icon: MessagesSquare },
  { key: "file-bar-chart", label: "Grafik Laporan", keywords: "hasil wawancara rekap", icon: FileBarChart },
  { key: "clipboard-pen", label: "Soal & Pena", keywords: "tes kuis ujian form", icon: ClipboardPen },
  { key: "user-check", label: "Cek Pengurus", keywords: "panitia hadir verifikasi", icon: UserCheck },
  { key: "qr-code", label: "Kode QR", keywords: "scan absen qr", icon: QrCode },
  { key: "clipboard-list", label: "Daftar Catatan", keywords: "notulensi rapat catatan", icon: ClipboardList },
  { key: "wallet", label: "Dompet", keywords: "keuangan kas saldo uang", icon: Wallet },
  { key: "piggy-bank", label: "Celengan", keywords: "tabungan simpanan uang", icon: PiggyBank },
  { key: "user-cog", label: "Kelola Akun", keywords: "users akses pengaturan", icon: UserCog },
  { key: "history", label: "Riwayat", keywords: "logs aktivitas waktu", icon: History },
  { key: "send", label: "Kirim", keywords: "notifikasi broadcast pesan", icon: Send },
  { key: "user-circle", label: "Profil", keywords: "akun saya pengguna", icon: UserCircle },
  { key: "palette", label: "Palet", keywords: "tema warna tampilan", icon: Palette },
  { key: "info", label: "Info", keywords: "tentang about versi aplikasi", icon: Info },

  // Tambahan serbaguna untuk menu & grup custom
  { key: "link-2", label: "Tautan", keywords: "link url web shortcut", icon: Link2 },
  { key: "globe", label: "Web / Globe", keywords: "website internet situs publik", icon: Globe },
  { key: "external-link", label: "Buka Luar", keywords: "eksternal link tab baru", icon: ExternalLink },
  { key: "layers", label: "Lapisan", keywords: "grup kategori bagian sekbid", icon: Layers },
  { key: "home", label: "Rumah", keywords: "beranda sekolah utama", icon: Home },
  { key: "file-text", label: "Dokumen Teks", keywords: "surat proposal lpj berkas", icon: FileText },
  { key: "file-spreadsheet", label: "Spreadsheet", keywords: "sheet excel tabel data", icon: FileSpreadsheet },
  { key: "book-open", label: "Buku", keywords: "panduan sop materi ad art", icon: BookOpen },
  { key: "check-square", label: "Tugas", keywords: "todo checklist kerjaan", icon: CheckSquare },
  { key: "bar-chart-3", label: "Statistik", keywords: "grafik analitik angka", icon: BarChart3 },
  { key: "pie-chart", label: "Diagram", keywords: "persentase laporan data", icon: PieChart },
  { key: "star", label: "Bintang", keywords: "favorit unggulan penting", icon: Star },
  { key: "sparkles", label: "Kilau", keywords: "spesial fitur baru highlight", icon: Sparkles },
  { key: "trophy", label: "Piala", keywords: "prestasi lomba juara event", icon: Trophy },
  { key: "award", label: "Medali", keywords: "penghargaan sertifikat", icon: Award },
  { key: "flag", label: "Bendera", keywords: "upacara target milestone", icon: Flag },
  { key: "heart", label: "Hati", keywords: "sosial peduli aspirasi", icon: Heart },
  { key: "bell", label: "Lonceng", keywords: "pengingat notif alarm", icon: Bell },
  { key: "mail", label: "Surat", keywords: "email masuk keluar pesan", icon: Mail },
  { key: "message-circle", label: "Pesan", keywords: "whatsapp grup aspirasi chat", icon: MessageCircle },
  { key: "camera", label: "Kamera", keywords: "foto dokumentasi galeri", icon: Camera },
  { key: "image", label: "Gambar", keywords: "galeri desain banner", icon: Image },
  { key: "video", label: "Video", keywords: "youtube tiktok konten", icon: Video },
  { key: "mic", label: "Mikrofon", keywords: "podcast mc humas audio", icon: Mic },
  { key: "music", label: "Musik", keywords: "lagu seni hiburan", icon: Music },
  { key: "graduation-cap", label: "Topi Wisuda", keywords: "sekolah siswa kelas ekskul", icon: GraduationCap },
  { key: "briefcase", label: "Tas Kerja", keywords: "divisi operasional proyek", icon: Briefcase },
  { key: "shield", label: "Perisai", keywords: "keamanan tatib disiplin", icon: Shield },
  { key: "lock", label: "Gembok", keywords: "privat khusus rahasia", icon: Lock },
  { key: "key-round", label: "Kunci", keywords: "akses izin token", icon: KeyRound },
  { key: "settings", label: "Pengaturan", keywords: "konfigurasi opsi sistem", icon: Settings },
  { key: "wrench", label: "Alat", keywords: "tools utilitas perbaikan", icon: Wrench },
  { key: "map-pin", label: "Lokasi", keywords: "tempat peta ruangan", icon: MapPin },
  { key: "share-2", label: "Bagikan", keywords: "sosmed instagram linktree", icon: Share2 },
  { key: "tag", label: "Label", keywords: "kategori jenis tag", icon: Tag },
  { key: "bookmark", label: "Penanda", keywords: "simpan penting arsip", icon: Bookmark },
  { key: "archive", label: "Arsip", keywords: "gudang lama cadangan", icon: Archive },
  { key: "package", label: "Paket / Barang", keywords: "inventaris aset barang logistik", icon: Package },
  { key: "inbox", label: "Kotak Masuk", keywords: "formulir kiriman aspirasi", icon: Inbox },
  { key: "vote", label: "Voting", keywords: "polling pemilu pilihan", icon: Vote },
  { key: "ticket", label: "Tiket", keywords: "acara pentas pendaftaran", icon: Ticket },
  { key: "zap", label: "Kilat", keywords: "cepat aksi pintasan", icon: Zap },
];

const ICON_MAP = new Map<string, LucideIcon>(
  SIDEBAR_ICON_LIST.map((entry) => [entry.key, entry.icon]),
);

export function getSidebarIcon(
  key: string | null | undefined,
  fallback: LucideIcon = Link2,
): LucideIcon {
  if (!key) return fallback;
  return ICON_MAP.get(key.trim().toLowerCase()) || fallback;
}

export const BUILTIN_MODULE_ICON_KEYS: Record<string, string> = {
  index: "layout-grid",
  profil: "user-circle",
  tema: "palette",
  about: "info",
  kalender: "calendar-check",
  agenda: "calendar-days",
  informasi: "megaphone",
  anggota: "users",
  rapor: "award",
  changelog: "history",
  "program-bulanan": "calendar-range",
  "program-tahunan": "calendar",
  poster: "newspaper",
  wawancara: "messages-square",
  tes: "clipboard-pen",
  absensi: "clipboard-check",
  "absensi-kegiatan": "calendar-check",
  "absensi-panitia": "user-check",
  "absensi-qr": "qr-code",
  notulensi: "clipboard-list",
  pemilihan: "vote",
  dokumen: "folder-open",
  inventaris: "package",
  keuangan: "wallet",
  tabungan: "piggy-bank",
  "uang-kas": "coins",
  users: "user-cog",
  logs: "history",
  notifikasi: "send",
};

export type GroupToneId =
  | "red"
  | "orange"
  | "purple"
  | "blue"
  | "green"
  | "ink"
  | "amber"
  | "pink"
  | "teal"
  | "slate";

export interface GroupToneDef {
  id: GroupToneId;
  label: string;
  accentColor: string;
  badgeClass: string;
  iconToneClass: string;
}

export const GROUP_TONES: GroupToneDef[] = [
  {
    id: "red",
    label: "Merah",
    accentColor: "#e11d2e",
    badgeClass:
      "bg-[#ffe8ea] text-[#9f1239] dark:bg-[#34161e] dark:text-[#ff8c99]",
    iconToneClass: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  },
  {
    id: "orange",
    label: "Oranye",
    accentColor: "#ea580c",
    badgeClass:
      "bg-[#ffedd5] text-[#c2410c] dark:bg-[#331f12] dark:text-[#ffaf66]",
    iconToneClass: "bg-[var(--tone-orange-bg)] text-[var(--tone-orange-fg)]",
  },
  {
    id: "amber",
    label: "Kuning",
    accentColor: "#d97706",
    badgeClass:
      "bg-[#fef3c7] text-[#92400e] dark:bg-[#332710] dark:text-[#fcd34d]",
    iconToneClass: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  },
  {
    id: "green",
    label: "Hijau",
    accentColor: "#1a7f37",
    badgeClass:
      "bg-[#dcfce7] text-[#166534] dark:bg-[#122d1f] dark:text-[#7ce8a8]",
    iconToneClass: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  },
  {
    id: "teal",
    label: "Teal",
    accentColor: "#0d9488",
    badgeClass:
      "bg-[#ccfbf1] text-[#115e59] dark:bg-[#102e2c] dark:text-[#5eead4]",
    iconToneClass:
      "bg-[#ccfbf1] text-[#115e59] dark:bg-[#102e2c] dark:text-[#5eead4]",
  },
  {
    id: "blue",
    label: "Biru",
    accentColor: "#2563eb",
    badgeClass:
      "bg-[#dbeafe] text-[#1d4ed8] dark:bg-[#14243d] dark:text-[#8ab8ff]",
    iconToneClass: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  },
  {
    id: "purple",
    label: "Ungu",
    accentColor: "#7c3aed",
    badgeClass:
      "bg-[#ede9fe] text-[#6d28d9] dark:bg-[#261a3b] dark:text-[#c4a5ff]",
    iconToneClass: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  },
  {
    id: "pink",
    label: "Pink",
    accentColor: "#db2777",
    badgeClass:
      "bg-[#fce7f3] text-[#9d174d] dark:bg-[#351629] dark:text-[#f9a8d4]",
    iconToneClass:
      "bg-[#fce7f3] text-[#9d174d] dark:bg-[#351629] dark:text-[#f9a8d4]",
  },
  {
    id: "ink",
    label: "Hitam Emas",
    accentColor: "#ffd11a",
    badgeClass:
      "bg-[#1a1314] text-[#ffd11a] dark:bg-[#2a2112] dark:text-[#ffd666]",
    iconToneClass: "bg-[var(--inv-bg)] text-[var(--yellow)]",
  },
  {
    id: "slate",
    label: "Netral",
    accentColor: "#64748b",
    badgeClass:
      "bg-[#efeae4] text-[#3f3835] dark:bg-[#252227] dark:text-[#e2dad2]",
    iconToneClass: "bg-[var(--paper-2)] text-[var(--ink)]",
  },
];

const TONE_MAP = new Map<GroupToneId, GroupToneDef>(
  GROUP_TONES.map((t) => [t.id, t]),
);

export function getGroupTone(tone: string | null | undefined): GroupToneDef {
  if (!tone) return TONE_MAP.get("slate")!;
  return (
    TONE_MAP.get(tone.trim().toLowerCase() as GroupToneId) ||
    TONE_MAP.get("slate")!
  );
}
