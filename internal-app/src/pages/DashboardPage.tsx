import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Megaphone,
  Pencil,
  PiggyBank,
  Pin,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  User,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  DASH_QUOTES_MAX_CHARS,
  fetchDashboardBundle,
  saveDashboardQuotes,
} from "@/api/dashboard";
import { hitungProgres, normNama } from "@/api/uang-kas";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import {
  DEFAULT_PINS,
  MAX_PINS,
  MENU_GROUPS,
  SIDEBAR_MODULES,
  readUserPins,
  subscribeUserPins,
  writeUserPins,
  type MenuGroupName,
  type MenuItemDef,
} from "@/lib/menu";
import { getFoto } from "@/lib/r2";
import { preloadRoute } from "@/lib/route-preload";
import { cn, formatRupiah, initialsName } from "@/lib/utils";
import { OsisGoPill } from "@/components/osis/OsisKit";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fromYmd(s: string): Date {
  const [y, m, d] = String(s || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d, 12, 0, 0) : new Date();
}

function shiftYmd(ymd: string, delta: number): string {
  const d = fromYmd(ymd);
  d.setDate(d.getDate() + delta);
  return toYmd(d);
}

function diffDays(target: string, from: string): number {
  return Math.round(
    (fromYmd(target).getTime() - fromYmd(from).getTime()) / 86400000,
  );
}

function fmtShortDate(iso: string | null | undefined): string {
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

type WibSlot = "pagi" | "siang" | "sore" | "malam";

interface ForeignGreeting {
  text: string;
  lang: string;
}

const FOREIGN_GREETINGS: Record<WibSlot, readonly ForeignGreeting[]> = {
  pagi: [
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
    { text: "Good afternoon", lang: "Inggris" },
    { text: "Bonsoir", lang: "Prancis" },
    { text: "Buenas tardes", lang: "Spanyol" },
    { text: "Buonasera", lang: "Italia" },
    { text: "Guten Tag", lang: "Jerman" },
    { text: "Konnichiwa", lang: "Jepang" },
    { text: "Boa tarde", lang: "Portugis" },
    { text: "Goedemiddag", lang: "Belanda" },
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

const SANTAI_QUOTES: readonly string[] = [
  "Hari ini lengang — santai dulu, jangan lupa cek info terbaru di bawah.",
  "Satu keluarga, satu gerak — hal kecil hari ini bikin acara besok makin rapi.",
  "Kerja bareng biar ringan, jangan lupa istirahat juga di sela kesibukan.",
  "Belum ada jadwal mendesak — waktu pas buat nyicil proker atau rapihin arsip.",
  "Ada ide seru buat sekolah? Catat dulu di agenda atau bahas bareng sekbid.",
  "Pelan-pelan yang penting jalan — semangat terus buat pengurus OSIS Tarpan One.",
  "Semua aman terkendali hari ini — langsung pilih menu favoritmu di bawah.",
  "Kompak di belakang layar, kerasa dampaknya buat satu sekolah.",
];

function getWibSlot(now: Date): WibSlot {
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

const GROUP_ICON_TONE: Record<MenuGroupName, string> = {
  Utama: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
  "Proker & Media": "bg-[var(--tone-orange-bg)] text-[var(--tone-orange-fg)]",
  "Rekrutmen & Tes": "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  Sekretaris: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  Bendahara: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  "Super Admin": "bg-[var(--inv-bg)] text-[var(--yellow)]",
};

function iconToneForModule(mod: MenuItemDef): string {
  if (mod.id === "informasi" || mod.id === "tabungan") {
    return "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]";
  }
  if (mod.id === "anggota") {
    return "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]";
  }
  if (mod.group && GROUP_ICON_TONE[mod.group]) {
    return GROUP_ICON_TONE[mod.group];
  }
  return "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]";
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const {
    user,
    akses,
    angkatanAktif,
    angkatanAktifObj,
    isSuper,
    isLintasAngkatan,
    bisa,
  } = useAuth();

  const [now, setNow] = React.useState(() => new Date());
  const [greetingSeed, setGreetingSeed] = React.useState(() =>
    Math.floor(Math.random() * 1000),
  );
  const [pins, setPins] = React.useState<string[]>(() =>
    readUserPins(user?.id),
  );
  const [favSheetOpen, setFavSheetOpen] = React.useState(false);
  const [quotesSheetOpen, setQuotesSheetOpen] = React.useState(false);
  const [draftQuotes, setDraftQuotes] = React.useState<string[]>([]);
  const [newQuoteInput, setNewQuoteInput] = React.useState("");
  const [prefScope, setPrefScope] = React.useState<"pribadi" | "global">(
    "pribadi",
  );
  const [prokerScope, setProkerScope] = React.useState<"sekbid" | "global">(
    () => (akses?.sekbid_id ? "sekbid" : "global"),
  );
  const prokerTouchedRef = React.useRef(false);

  const canEditQuotes = isSuper || bisa("site");

  React.useEffect(() => {
    if (!prokerTouchedRef.current && akses?.sekbid_id) {
      setProkerScope("sekbid");
    }
  }, [akses?.sekbid_id]);

  React.useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  React.useEffect(() => {
    setPins(readUserPins(user?.id));
    return subscribeUserPins(user?.id, setPins);
  }, [user?.id]);

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", user?.id, user?.nama, angkatanAktif],
    queryFn: () =>
      fetchDashboardBundle({
        userId: user!.id,
        userNama: user?.nama,
        angkatanId: angkatanAktif,
      }),
    enabled: Boolean(user?.id),
  });

  const today = toYmd(now);
  const besok = shiftYmd(today, 1);
  const batas7 = shiftYmd(today, 7);

  const wibSlot = getWibSlot(now);
  const sapaan = React.useMemo(() => {
    const pool = FOREIGN_GREETINGS[wibSlot];
    return pool[greetingSeed % pool.length];
  }, [wibSlot, greetingSeed]);
  const namaDepan = React.useMemo(() => {
    const raw = (user?.nama || user?.username || "OSIS").trim();
    return raw.split(/\s+/)[0] || "OSIS";
  }, [user?.nama, user?.username]);

  const jakartaDateShort = React.useMemo(
    () =>
      now.toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
    [now],
  );
  const jakartaTime = React.useMemo(
    () =>
      now
        .toLocaleTimeString("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
        })
        .replace(/\./g, ":"),
    [now],
  );

  const sekbidMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of data?.sekbid || []) map[String(s.id)] = s.nama;
    return map;
  }, [data?.sekbid]);

  const availableModules = React.useMemo(
    () => SIDEBAR_MODULES.filter((m) => !m.superOnly || isSuper),
    [isSuper],
  );

  const favoriteModules = React.useMemo(() => {
    return pins
      .map((id) => availableModules.find((m) => m.id === id))
      .filter((m): m is MenuItemDef => Boolean(m));
  }, [pins, availableModules]);

  function handleToggleFav(id: string) {
    const exists = pins.includes(id);
    if (!exists && pins.length >= MAX_PINS) {
      toast.info(
        `Maksimal ${MAX_PINS} menu favorit — lepas salah satu dulu ya.`,
      );
      return;
    }
    const next = exists ? pins.filter((x) => x !== id) : [...pins, id];
    setPins(writeUserPins(user?.id, next));
  }

  function handleResetFav() {
    setPins(writeUserPins(user?.id, DEFAULT_PINS));
    toast.success("Menu favorit dikembalikan ke bawaan.");
  }

  const kalenderBanner = React.useMemo(() => {
    const sidSaya = akses?.sekbid_id || null;
    const isBph =
      isSuper ||
      isLintasAngkatan ||
      bisa("kalender") ||
      /^(ketua|wakil|sekretaris|bendahara|humas|pembina)\b/i.test(
        String(user?.jabatan || ""),
      );

    const relevant = (sbId: number | null) => {
      if (isBph || !sidSaya || !sbId) return true;
      return Number(sbId) === Number(sidSaya);
    };

    const items: Array<{
      id: string;
      to: string;
      judul: string;
      mulai: string;
      akhir: string;
      jam: string;
      sekbid: string;
      lokasi: string;
    }> = [];

    for (const k of data?.kalender || []) {
      if (k.selesai || !relevant(k.sekbid_id)) continue;
      const m = String(k.tanggal || "").slice(0, 10);
      if (!m) continue;
      const sRaw = k.tgl_selesai ? String(k.tgl_selesai).slice(0, 10) : "";
      items.push({
        id: `k-${k.id}`,
        to: `/kalender?id=${k.id}`,
        judul: k.judul,
        mulai: m,
        akhir: sRaw && sRaw >= m ? sRaw : m,
        jam: k.jam_mulai
          ? k.jam_selesai
            ? `${k.jam_mulai}–${k.jam_selesai}`
            : k.jam_mulai
          : "",
        sekbid: k.sekbid_id
          ? sekbidMap[String(k.sekbid_id)] || "Sekbid"
          : "Umum OSIS",
        lokasi: k.lokasi || "",
      });
    }

    for (const p of data?.program || []) {
      if (
        p.status === "selesai" ||
        p.status === "batal" ||
        !relevant(p.sekbid_id)
      ) {
        continue;
      }
      const m = String(p.tgl_mulai || p.tgl_selesai || "").slice(0, 10);
      if (!m) continue;
      const sRaw = p.tgl_selesai ? String(p.tgl_selesai).slice(0, 10) : "";
      items.push({
        id: `p-${p.id}`,
        to: `/kalender?tgl=${m}`,
        judul: p.nama,
        mulai: m,
        akhir: sRaw && sRaw >= m ? sRaw : m,
        jam: p.tipe === "bulanan" ? "Prog. Bulanan" : "Prog. Tahunan",
        sekbid: p.sekbid_id ? sekbidMap[String(p.sekbid_id)] || "Sekbid" : "OSIS",
        lokasi: p.lokasi || "",
      });
    }

    const hariIniAll = items.filter(
      (it) => today >= it.mulai && today <= it.akhir,
    );
    const mendatangAll = items
      .filter((it) => it.mulai >= besok && it.mulai <= batas7)
      .sort((a, b) => a.mulai.localeCompare(b.mulai));

    return {
      hariIni: hariIniAll.slice(0, 3),
      mendatang: mendatangAll.slice(0, 3),
      hariIniTotal: hariIniAll.length,
      mendatang7Total: mendatangAll.length,
    };
  }, [
    data,
    akses,
    isSuper,
    isLintasAngkatan,
    bisa,
    user?.jabatan,
    sekbidMap,
    today,
    besok,
    batas7,
  ]);

  const dashboardStats = React.useMemo(() => {
    const names = new Set<string>();
    for (const idn of data?.namaSayaIdentities || []) {
      const k = normNama(idn);
      if (k) names.add(k);
    }
    const selfNorm = normNama(user?.nama);
    if (selfNorm) names.add(selfNorm);
    const angNorm = normNama(data?.anggotaSayaNama);
    if (angNorm) names.add(angNorm);

    const isMine = (n: string | null | undefined) => {
      const k = normNama(n);
      return Boolean(k && names.has(k));
    };

    const blnIni = today.slice(0, 7);
    const inBulanIni = (d: string | null | undefined) =>
      String(d || "").slice(0, 7) === blnIni;

    const rosterAll = data?.anggota || [];
    const rosterYears = [
      ...new Set(
        rosterAll
          .map((a) => parseInt(String(a.tahun), 10))
          .filter((t) => Number.isFinite(t) && t > 0),
      ),
    ].sort((a, b) => b - a);
    const activeRosterTahun =
      angkatanAktifObj?.tahun && rosterYears.includes(angkatanAktifObj.tahun)
        ? angkatanAktifObj.tahun
        : (rosterYears[0] ?? null);
    const activeRoster = activeRosterTahun
      ? rosterAll.filter(
          (a) => parseInt(String(a.tahun), 10) === activeRosterTahun,
        )
      : rosterAll;

    // -------------------------------------------------------------------------
    // 1. TABUNGAN (Pribadi & Global)
    // -------------------------------------------------------------------------
    const tabAll = data?.tabungan || [];
    const calcTab = (rows: typeof tabAll) => {
      const saldo = rows.reduce((acc, r) => {
        const val = Number(r.nominal) || 0;
        return acc + (r.jenis === "keluar" ? -val : val);
      }, 0);
      const nSetor = rows.filter((r) => r.jenis !== "keluar").length;
      const nTarik = rows.filter((r) => r.jenis === "keluar").length;
      const sudahCek = rows.filter((r) => Boolean(r.cek)).length;
      const belumCek = rows.length - sudahCek;
      const tercekPct =
        rows.length > 0 ? Math.round((sudahCek / rows.length) * 100) : 0;
      const bulanMasuk = rows
        .filter((r) => r.jenis !== "keluar" && inBulanIni(r.tanggal))
        .reduce((acc, r) => acc + (Number(r.nominal) || 0), 0);
      const penabungCount = new Set(
        rows.map((r) => normNama(r.nama)).filter(Boolean),
      ).size;
      return {
        saldo,
        nSetor,
        nTarik,
        sudahCek,
        belumCek,
        tercekPct,
        bulanMasuk,
        penabungCount,
        totalRows: rows.length,
      };
    };
    const tabPribadi = calcTab(tabAll.filter((r) => isMine(r.nama)));
    const tabGlobal = calcTab(tabAll);

    // -------------------------------------------------------------------------
    // 2. UANG KAS (Pribadi = total saldo setor dia; Global = Saldo Kas OSIS)
    // -------------------------------------------------------------------------
    const setoranAll = data?.uangKasSetoran || [];
    const setoranMine = setoranAll.filter((r) => isMine(r.nama));
    const kasTotalSetorRaw = setoranMine.reduce(
      (s, r) => s + (parseInt(String(r.nominal), 10) || 0),
      0,
    );
    const kasBulanIniMine = setoranMine
      .filter((r) => inBulanIni(r.tanggal))
      .reduce((s, r) => s + (parseInt(String(r.nominal), 10) || 0), 0);
    const inRosterKas = rosterAll.some((a) => isMine(a.nama));
    const cfgKas = data?.uangKasConfig || null;

    let kasProgPribadi = null;
    if (cfgKas && (inRosterKas || setoranMine.length > 0)) {
      const skipMatch = Object.keys(cfgKas.skip_anggota || {}).find((k) =>
        names.has(normNama(k)),
      );
      const rosterMatch = rosterAll.find((a) => isMine(a.nama))?.nama;
      const canonicalName =
        skipMatch ||
        data?.anggotaSayaNama ||
        rosterMatch ||
        setoranMine[0]?.nama ||
        user?.nama ||
        "";
      if (canonicalName) {
        const normalizedSetoran = setoranMine.map((r) => ({
          ...r,
          nama: canonicalName,
        }));
        kasProgPribadi = hitungProgres(canonicalName, cfgKas, normalizedSetoran);
      }
    }

    const kasTotalGlobal = setoranAll.reduce(
      (s, r) => s + (parseInt(String(r.nominal), 10) || 0),
      0,
    );
    const kasRingkas = data?.kasRingkas || null;
    const kasMasukOsis = kasRingkas ? kasRingkas.masuk : kasTotalGlobal;
    const kasKeluarOsis = kasRingkas ? kasRingkas.keluar : 0;
    const kasSaldoOsis = kasRingkas
      ? kasRingkas.masuk - kasRingkas.keluar
      : kasTotalGlobal;
    const kasTransOsis = kasRingkas ? kasRingkas.n : setoranAll.length;
    const kasRasioSisaPct =
      kasMasukOsis > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((kasSaldoOsis / kasMasukOsis) * 100)),
          )
        : 0;

    // -------------------------------------------------------------------------
    // 3. AGENDA (Pengukuran kerajinan harian 30 hari terakhir)
    // -------------------------------------------------------------------------
    const since30Ymd = shiftYmd(today, -29);
    const agRows = data?.agendaSayaRows || [];
    const agRowsBulan = agRows.filter((r) =>
      inBulanIni(r.tanggal || r.created_at),
    ).length;
    const agendaPribadiTotal = Math.max(
      agRows.length,
      Number(data?.agendaSayaRingkas?.total || 0),
    );
    const agendaPribadiBulan = Math.max(
      agRowsBulan,
      Number(data?.agendaSayaRingkas?.bulan_ini || 0),
    );
    const ag30SayaRows = agRows.filter((r) => {
      const ymd = String(r.tanggal || r.created_at || "").slice(0, 10);
      return Boolean(ymd && ymd >= since30Ymd);
    });
    const hariAktif30Saya = new Set(
      ag30SayaRows
        .map((r) => String(r.tanggal || r.created_at || "").slice(0, 10))
        .filter(Boolean),
    ).size;
    const hariAktifTotalSaya = new Set(
      agRows
        .map((r) => String(r.tanggal || r.created_at || "").slice(0, 10))
        .filter(Boolean),
    ).size;

    const ag30GlobalDates = data?.agendaGlobal30Dates || [];
    const hariAktif30Global = new Set(ag30GlobalDates).size;
    const targetHari30Saya = Math.max(hariAktif30Global, 20);
    const agendaRajinSayaPct = Math.min(
      100,
      Math.round((hariAktif30Saya / targetHari30Saya) * 100),
    );
    const agendaRataSaya = Number((ag30SayaRows.length / 30).toFixed(1));

    const agendaGlobalTotal = Math.max(
      Number(data?.agendaGlobalRingkas?.total || 0),
      agendaPribadiTotal,
    );
    const agendaGlobalBulan = Math.max(
      Number(data?.agendaGlobalRingkas?.bulan_ini || 0),
      agendaPribadiBulan,
    );
    const agendaGlobalSekbid = Number(data?.agendaGlobalRingkas?.n_sekbid || 0);
    const agendaGlobalOrang = Number(data?.agendaGlobalRingkas?.n_orang || 0);
    const agendaRajinGlobalPct = Math.min(
      100,
      Math.round((hariAktif30Global / 30) * 100),
    );
    const agendaRataGlobal = Number((ag30GlobalDates.length / 30).toFixed(1));

    // -------------------------------------------------------------------------
    // 4. ABSENSI RUTIN (Pribadi & Global)
    // -------------------------------------------------------------------------
    const absAll = data?.absensi || [];
    const uniqueDates = new Set(
      absAll.map((r) => String(r.tanggal || "")).filter(Boolean),
    );
    const totalHari = uniqueDates.size;

    const missMineMap = new Map<string, string>();
    for (const r of absAll) {
      if (isMine(r.nama) && r.tanggal && r.status && r.status !== "hadir") {
        missMineMap.set(r.tanggal, r.status);
      }
    }
    const missesMine = [...missMineMap.values()];
    const absPribadiIzin = missesMine.filter((s) => s === "izin").length;
    const absPribadiSakit = missesMine.filter((s) => s === "sakit").length;
    const absPribadiAlpha = missesMine.filter((s) => s === "alpha").length;
    const absPribadiHadir = Math.max(0, totalHari - missesMine.length);
    const absPribadiPct =
      totalHari > 0 ? Math.round((absPribadiHadir / totalHari) * 100) : 100;

    const missGlobalMap = new Map<string, string>();
    const absNamesSet = new Set<string>();
    for (const r of absAll) {
      const kNama = normNama(r.nama);
      if (kNama) absNamesSet.add(kNama);
      if (r.tanggal && kNama && r.status && r.status !== "hadir") {
        missGlobalMap.set(`${r.tanggal}|${kNama}`, r.status);
      }
    }
    const missesGlobal = [...missGlobalMap.values()];
    const absGlobalIzin = missesGlobal.filter((s) => s === "izin").length;
    const absGlobalSakit = missesGlobal.filter((s) => s === "sakit").length;
    const absGlobalAlpha = missesGlobal.filter((s) => s === "alpha").length;
    const absGlobalRosterCount = activeRoster.length || absNamesSet.size;
    const absGlobalSlot = totalHari * Math.max(absGlobalRosterCount, 1);
    const absGlobalHadir = Math.max(0, absGlobalSlot - missesGlobal.length);
    const absGlobalPct =
      totalHari > 0 && absGlobalRosterCount > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((absGlobalHadir / absGlobalSlot) * 100)),
          )
        : 100;

    // -------------------------------------------------------------------------
    // 5. PROKER (Sekbid Saya & Global)
    // -------------------------------------------------------------------------
    const nameList = [...names].filter((n) => n.length >= 3);
    const isPjSaya = (pj: string | null | undefined) => {
      const pNorm = normNama(pj);
      if (!pNorm) return false;
      return nameList.some((n) => pNorm.includes(n));
    };
    const sidSaya = akses?.sekbid_id || null;
    const namaSekbidSaya = sidSaya
      ? sekbidMap[String(sidSaya)] || akses?.sekbid_nama || ""
      : "";
    const allProg = data?.program || [];
    const progPj = allProg.filter((p) => isPjSaya(p.pj));
    const progSekbid = sidSaya
      ? allProg.filter((p) => Number(p.sekbid_id) === Number(sidSaya))
      : [];
    const seenProg = new Set<number>();
    const sekbidProgList = [...progPj, ...progSekbid].filter((p) => {
      if (seenProg.has(p.id)) return false;
      seenProg.add(p.id);
      return true;
    });

    const statusOrder: Record<string, number> = {
      berjalan: 0,
      rencana: 1,
      selesai: 2,
      batal: 3,
    };
    const buildProkerStats = (list: typeof allProg) => {
      const sorted = [...list].sort(
        (a, b) =>
          (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9) ||
          (Number(b.progress) || 0) - (Number(a.progress) || 0),
      );
      const aktif = list.filter((p) => p.status !== "batal");
      const avgProgress =
        aktif.length > 0
          ? Math.round(
              aktif.reduce(
                (acc, p) =>
                  acc +
                  Math.min(100, Math.max(0, Number(p.progress) || 0)),
                0,
              ) / aktif.length,
            )
          : 0;
      return {
        total: list.length,
        berjalan: list.filter((p) => p.status === "berjalan").length,
        selesai: list.filter((p) => p.status === "selesai").length,
        rencana: list.filter((p) => p.status === "rencana").length,
        avgProgress,
        items: sorted.slice(0, 6).map((p) => ({
          ...p,
          isPj: isPjSaya(p.pj),
          sekbidNama: p.sekbid_id
            ? sekbidMap[String(p.sekbid_id)] || "Sekbid"
            : "OSIS",
        })),
      };
    };

    return {
      tabungan: { pribadi: tabPribadi, global: tabGlobal },
      uangKas: {
        hasConfig: Boolean(cfgKas),
        pribadi: {
          totalSetor: kasProgPribadi
            ? kasProgPribadi.totalSetor
            : kasTotalSetorRaw,
          nSetor: setoranMine.length,
          bulanIni: kasBulanIniMine,
          prog: kasProgPribadi,
          inRoster: inRosterKas,
        },
        global: {
          hasKasRingkas: Boolean(kasRingkas),
          saldoOsis: kasSaldoOsis,
          masukOsis: kasMasukOsis,
          keluarOsis: kasKeluarOsis,
          nTransaksi: kasTransOsis,
          rasioSisaPct: kasRasioSisaPct,
          totalIuran: kasTotalGlobal,
        },
      },
      agenda: {
        pribadi: {
          total: agendaPribadiTotal,
          bulanIni: agendaPribadiBulan,
          ag30: ag30SayaRows.length,
          hariAktif30: hariAktif30Saya,
          hariAktifTotal: hariAktifTotalSaya,
          targetHari30: targetHari30Saya,
          rajinPct: agendaRajinSayaPct,
          rataPerHari: agendaRataSaya,
        },
        global: {
          total: agendaGlobalTotal,
          bulanIni: agendaGlobalBulan,
          ag30: ag30GlobalDates.length,
          hariAktif30: hariAktif30Global,
          rajinPct: agendaRajinGlobalPct,
          rataPerHari: agendaRataGlobal,
          nSekbid: agendaGlobalSekbid,
          nOrang: agendaGlobalOrang,
        },
      },
      absensi: {
        totalHari,
        pribadi: {
          nHadir: absPribadiHadir,
          nIzin: absPribadiIzin,
          nSakit: absPribadiSakit,
          nAlpha: absPribadiAlpha,
          pct: absPribadiPct,
        },
        global: {
          rosterCount: absGlobalRosterCount,
          nHadir: absGlobalHadir,
          nIzin: absGlobalIzin,
          nSakit: absGlobalSakit,
          nAlpha: absGlobalAlpha,
          pct: absGlobalPct,
        },
      },
      proker: {
        namaSekbidSaya,
        hasSekbid: Boolean(sidSaya),
        sekbid: buildProkerStats(sekbidProgList),
        global: buildProkerStats(allProg),
      },
    };
  }, [
    data,
    user?.nama,
    user?.jabatan,
    akses?.sekbid_id,
    akses?.sekbid_nama,
    angkatanAktifObj?.tahun,
    sekbidMap,
    today,
  ]);

  const infoTerbaru = React.useMemo(() => {
    const batasMs = 7 * 24 * 60 * 60 * 1000;
    const nowMs = now.getTime();
    return (data?.informasi || [])
      .filter((inf) => {
        if (!inf.created_at) return false;
        const ts = new Date(inf.created_at).getTime();
        if (Number.isNaN(ts)) return false;
        return nowMs - ts <= batasMs;
      })
      .slice(0, 3);
  }, [data?.informasi, now]);

  const activeQuotes = React.useMemo(() => {
    const custom = (data?.santaiQuotes || []).filter(Boolean);
    return custom.length > 0 ? custom : SANTAI_QUOTES;
  }, [data?.santaiQuotes]);

  const firstToday = kalenderBanner.hariIni[0];
  const besokFirst = kalenderBanner.mendatang.find(
    (it) => diffDays(it.mulai, today) === 1,
  );
  const santaiQuote = React.useMemo(
    () => activeQuotes[greetingSeed % activeQuotes.length] || SANTAI_QUOTES[0],
    [activeQuotes, greetingSeed],
  );

  const saveQuotesMutation = useMutation({
    mutationFn: (quotes: string[]) =>
      saveDashboardQuotes({ userId: user!.id, quotes }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "ubah_quotes_dashboard",
        "Dashboard",
        `${saved.length} quotes santai`,
        user,
      );
      setQuotesSheetOpen(false);
      toast.success(
        saved.length > 0
          ? `${saved.length} quotes santai disimpan untuk semua pengurus!`
          : "Quotes custom dikosongkan — kembali pakai quotes bawaan.",
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan quotes.",
      );
    },
  });

  function openQuotesSheet() {
    setDraftQuotes([...activeQuotes]);
    setNewQuoteInput("");
    setQuotesSheetOpen(true);
  }

  function handleAddDraftQuote() {
    const clean = newQuoteInput.replace(/[\r\n]+/g, " ").trim();
    if (!clean) return;
    setDraftQuotes((prev) => [clean, ...prev]);
    setNewQuoteInput("");
  }

  function handleUpdateDraftQuote(idx: number, val: string) {
    setDraftQuotes((prev) => prev.map((q, i) => (i === idx ? val : q)));
  }

  function handleRemoveDraftQuote(idx: number) {
    setDraftQuotes((prev) => prev.filter((_, i) => i !== idx));
  }

  const draftCleaned = React.useMemo(
    () =>
      draftQuotes
        .map((q) => q.replace(/[\r\n]+/g, " ").trim())
        .filter(Boolean),
    [draftQuotes],
  );
  const draftCharCount = draftCleaned.join("\n").length;
  const draftOverLimit = draftCharCount > DASH_QUOTES_MAX_CHARS;

  function handleSaveQuotes() {
    if (!user?.id || saveQuotesMutation.isPending) return;
    if (draftOverLimit) {
      toast.error(
        `Total karakter terlalu panjang (maks ${DASH_QUOTES_MAX_CHARS.toLocaleString("id-ID")} karakter).`,
      );
      return;
    }
    saveQuotesMutation.mutate(draftCleaned);
  }

  return (
    <div className="w-full max-w-full min-w-0 space-y-9 sm:space-y-11 pb-4">
      {/* =====================================================================
          1. MINIMALIS CLEAN HUB — Sapaan lega + Kartu Menu Favorit Besar
          ===================================================================== */}
      <section className="w-full min-w-0 pt-4 sm:pt-8 space-y-7 sm:space-y-9">
        {/* Header Sapaan Tengah yang Lega */}
        <div className="mx-auto flex w-full max-w-[740px] min-w-0 flex-col items-center text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/profil"
              onMouseEnter={() => preloadRoute("/profil")}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] py-1 pl-1.5 pr-3 text-[11.5px] font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
            >
              <Avatar className="h-5 w-5 shrink-0 border-[1.5px] border-[var(--bd)]">
                {user?.foto && (
                  <AvatarImage src={getFoto(user.foto)} alt={user.nama} />
                )}
                <AvatarFallback className="text-[9px] font-black">
                  {initialsName(user?.nama)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate max-w-[160px]">
                {user?.jabatan || "Pengurus OSIS"}
              </span>
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-1 text-[11.5px] font-extrabold text-[var(--ink)]">
              <Clock className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
              <span className="tabular font-black">{jakartaTime} WIB</span>
              <span className="text-[var(--gray)]">· {jakartaDateShort}</span>
            </span>

            {angkatanAktifObj?.nama && (
              <span className="inline-flex items-center rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-1 text-[11px] font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                {angkatanAktifObj.nama}
              </span>
            )}
          </div>

          <h1 className="mt-5 text-[clamp(2.4rem,9.2vw,3.5rem)] font-black leading-[1.04] tracking-[-0.03em] text-[var(--ink)] break-words [overflow-wrap:anywhere]">
            <bdi
              onClick={() => setGreetingSeed((s) => s + 1)}
              title={`Bahasa ${sapaan.lang} · klik buat ganti`}
              className="cursor-pointer select-none"
            >
              {sapaan.text}
            </bdi>
            , <span className="text-[var(--red)]">{namaDepan}</span>.
          </h1>

          <p className="mt-3 max-w-[52ch] text-[13.5px] sm:text-[15px] font-semibold leading-relaxed text-[var(--gray)]">
            {firstToday ? (
              <>
                Hari ini ada{" "}
                <a
                  href="#fokus-hari-ini"
                  className="font-extrabold text-[var(--ink)] underline decoration-[var(--red)] decoration-2 underline-offset-4 hover:text-[var(--red)]"
                >
                  {kalenderBanner.hariIniTotal} agenda
                </a>{" "}
                — mulai dari{" "}
                <span className="font-extrabold text-[var(--ink)]">
                  {firstToday.judul}
                </span>
                .
              </>
            ) : besokFirst ? (
              <>
                Besok ada{" "}
                <a
                  href="#fokus-hari-ini"
                  className="font-extrabold text-[var(--ink)] underline decoration-[var(--red)] decoration-2 underline-offset-4 hover:text-[var(--red)]"
                >
                  {besokFirst.judul}
                </a>{" "}
                — siap-siap dari sekarang ya.
              </>
            ) : (
              santaiQuote
            )}
            {canEditQuotes && (
              <button
                type="button"
                onClick={openQuotesSheet}
                title="Edit quotes santai (Global)"
                aria-label="Edit quotes santai"
                className="ml-1.5 inline-flex h-6 w-6 align-middle items-center justify-center rounded-[8px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
              >
                <Pencil className="h-3 w-3" strokeWidth={2.5} />
              </button>
            )}
          </p>
        </div>

        {/* Kartu Menu Favorit (lebih gede & sinkron dengan pin Sidebar) */}
        <div className="mx-auto w-full max-w-[1060px] min-w-0 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
                <Pin className="h-3.5 w-3.5" strokeWidth={2.6} />
              </span>
              <span className="truncate text-xs sm:text-[13px] font-black uppercase tracking-[0.08em] text-[var(--ink)]">
                Menu Favorit
              </span>
              <span className="tabular rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-black text-[var(--gray)]">
                {favoriteModules.length}/{MAX_PINS}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFavSheetOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] hover:shadow-[3.5px_3.5px_0_var(--sh)] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Atur Favorit</span>
            </button>
          </div>

          {favoriteModules.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 bg-[var(--surface)] px-6 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)] shadow-[2.5px_2.5px_0_var(--sh)]">
                <Pin className="h-5 w-5" />
              </span>
              <div>
                <div className="text-base font-black">
                  Belum ada menu favorit dipilih
                </div>
                <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                  Pilih sampai {MAX_PINS} halaman yang paling sering kamu buka
                  biar langsung tampil di sini.
                </p>
              </div>
              <Button variant="yellow" onClick={() => setFavSheetOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Pilih Menu Favorit</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 min-w-0">
              {favoriteModules.map((mod) => {
                const Icon = mod.icon;
                const canManage = mod.superOnly
                  ? isSuper
                  : mod.permission
                    ? isSuper ||
                      bisa(mod.permission) ||
                      ((mod.permission === "agenda" ||
                        mod.permission === "kalender" ||
                        mod.permission === "program") &&
                        Boolean(akses?.sekbid_id))
                    : false;

                return (
                  <Link
                    key={mod.id}
                    to={mod.path}
                    onMouseEnter={() => preloadRoute(mod.path)}
                    onFocus={() => preloadRoute(mod.path)}
                    className="group flex min-h-[146px] sm:min-h-[168px] min-w-0 flex-col justify-between gap-4 rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] nb-interactive"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-[15px] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                          iconToneForModule(mod),
                        )}
                      >
                        <Icon
                          className="h-6 w-6 sm:h-7 sm:w-7"
                          strokeWidth={2.4}
                        />
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canManage && !isSuper && (
                          <span
                            title="Kamu bisa mengelola modul ini"
                            className="h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-[var(--green)]"
                          />
                        )}
                        <ArrowUpRight className="h-5 w-5 text-[var(--gray)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h2 className="truncate text-base sm:text-[1.15rem] font-black leading-tight tracking-[-0.02em] text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                        {mod.label}
                      </h2>
                      <p className="mt-1.5 line-clamp-2 text-xs sm:text-[13px] font-semibold leading-snug text-[var(--gray)]">
                        {mod.description}
                      </p>
                    </div>
                  </Link>
                );
              })}

              {/* Slot Tambah Favorit otomatis kalau belum penuh 6 */}
              {favoriteModules.length < MAX_PINS && (
                <button
                  type="button"
                  onClick={() => setFavSheetOpen(true)}
                  className="group flex min-h-[146px] sm:min-h-[168px] min-w-0 flex-col items-center justify-center gap-2.5 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 bg-[var(--paper)] p-4 sm:p-6 text-center transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-[var(--bd)] hover:bg-[var(--surface)] hover:shadow-[4px_4px_0_var(--sh)] cursor-pointer"
                >
                  <span className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-[15px] border-2 border-dashed border-[var(--bd)]/65 bg-[var(--surface)] text-[var(--gray)] transition-colors group-hover:border-solid group-hover:bg-[var(--yellow)] group-hover:text-[var(--on-yellow)]">
                    <Plus className="h-6 w-6" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-black text-[var(--ink)]">
                      Tambah Favorit
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-semibold text-[var(--gray)]">
                      Sisa {MAX_PINS - favoriteModules.length} slot kosong
                    </div>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          2. FOKUS HARI INI — JADWAL & PENGUMUMAN TERBARU (minimalis & lega)
          ===================================================================== */}
      <section id="fokus-hari-ini" className="min-w-0 scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
              Fokus Hari Ini
            </div>
            <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-[-0.025em] leading-none">
              Jadwal &amp; <span className="text-[var(--red)]">Informasi</span>
            </h2>
          </div>
          <OsisGoPill to="/kalender">Kalender Lengkap →</OsisGoPill>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
          {/* Kiri: Jadwal Hari Ini & 7 Hari ke Depan */}
          <div className="min-w-0 w-full rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                  <CalendarCheck className="h-4 w-4" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-black uppercase tracking-[0.03em]">
                    Agenda Terdekat
                  </h3>
                  <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                    Hari ini &amp; 7 hari ke depan
                  </p>
                </div>
              </div>
              {kalenderBanner.hariIniTotal + kalenderBanner.mendatang7Total >
                0 && (
                <Badge variant="secondary" className="shrink-0">
                  {kalenderBanner.hariIniTotal + kalenderBanner.mendatang7Total}{" "}
                  jadwal
                </Badge>
              )}
            </div>

            {isLoading ? (
              <ListRowsSkeleton rows={2} compact />
            ) : kalenderBanner.hariIni.length === 0 &&
              kalenderBanner.mendatang.length === 0 ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-5">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                    <Sun className="h-5 w-5" strokeWidth={2.4} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-black">
                      Hari ini lengang &amp; santai
                    </div>
                    <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                      Belum ada rapat atau jadwal mendesak dalam 7 hari ke depan.
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  <OsisGoPill to="/kalender">Atur Jadwal →</OsisGoPill>
                </div>
              </div>
            ) : (
              <div className="space-y-4 min-w-0">
                {kalenderBanner.hariIni.length > 0 && (
                  <div className="min-w-0 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)]/55 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--red)]">
                        <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
                        Berlangsung Hari Ini
                      </span>
                      <Badge variant="default">
                        {kalenderBanner.hariIniTotal}
                      </Badge>
                    </div>
                    <div className="space-y-2 min-w-0">
                      {kalenderBanner.hariIni.map((it) => (
                        <Link
                          key={it.id}
                          to={it.to}
                          className="flex min-w-0 items-center justify-between gap-3 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-black">
                              {it.judul}
                            </div>
                            <div className="truncate text-[11.5px] font-semibold text-[var(--gray)]">
                              {it.sekbid}
                              {it.lokasi ? ` · ${it.lokasi}` : ""}
                            </div>
                          </div>
                          <Badge variant="yellow" className="shrink-0">
                            {it.jam || "Hari ini"}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {kalenderBanner.mendatang.length > 0 && (
                  <div className="space-y-2 min-w-0">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                      Berikutnya di Minggu Ini
                    </div>
                    <div className="space-y-2 min-w-0">
                      {kalenderBanner.mendatang.map((it) => {
                        const d = diffDays(it.mulai, today);
                        return (
                          <Link
                            key={it.id}
                            to={it.to}
                            className="flex min-w-0 items-center justify-between gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3.5 py-2.5 shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs sm:text-sm font-black">
                                {it.judul}
                              </div>
                              <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                                {it.sekbid}
                                {it.lokasi ? ` · ${it.lokasi}` : ""}
                              </div>
                            </div>
                            <Badge
                              variant={d === 1 ? "default" : "outline"}
                              className="shrink-0"
                            >
                              {d === 1 ? "Besok" : `H-${d}`}
                            </Badge>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Kanan: Pengumuman Internal Terbaru (maks 3 item lega) */}
          <div className="osis-panel-amber min-w-0 w-full rounded-[22px] border-[3px] border-[var(--bd)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)]">
                  <Megaphone className="h-4 w-4" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-black uppercase tracking-[0.03em]">
                    Info Terbaru
                  </h3>
                  <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                    Pengumuman 7 hari terakhir
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <OsisGoPill to="/informasi">Semua →</OsisGoPill>
              </div>
            </div>

            {isLoading ? (
              <ListRowsSkeleton rows={2} compact />
            ) : infoTerbaru.length === 0 ? (
              <div className="rounded-[15px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)]/80 p-5 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada pengumuman baru dalam 7 hari terakhir.
              </div>
            ) : (
              <div className="space-y-2.5 min-w-0">
                {infoTerbaru.map((inf) => (
                  <Link
                    key={inf.id}
                    to={`/informasi?id=${inf.id}`}
                    onMouseEnter={() => preloadRoute("/informasi")}
                    className="block min-w-0 max-w-full overflow-hidden rounded-[15px] border-2 border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-black">
                      <span className="truncate uppercase tracking-wider text-[var(--red)]">
                        {inf.tanggal ? "Berjadwal" : "Pengumuman"}
                      </span>
                      <span className="shrink-0 text-[var(--gray)]">
                        {fmtShortDate(inf.created_at)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-black text-[var(--ink)]">
                      {inf.judul}
                    </div>
                    {(inf.tanggal || inf.tempat) && (
                      <div className="mt-1 truncate text-[11px] font-bold text-[var(--gray)]">
                        {[inf.tanggal, inf.tempat].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. PREFERENSI SAYA / GLOBAL (4 kartu inti kaya visual + pil tab)
          ===================================================================== */}
      {(() => {
        const isGlobal = prefScope === "global";
        const tabView = isGlobal
          ? dashboardStats.tabungan.global
          : dashboardStats.tabungan.pribadi;
        const kasCfg = dashboardStats.uangKas;
        const kasP = kasCfg.pribadi;
        const kasG = kasCfg.global;
        const kasNunggak = isGlobal
          ? kasG.saldoOsis < 0
          : Boolean(kasP.prog && kasP.prog.tunggakanRp > 0);
        const kasAman = isGlobal
          ? kasG.saldoOsis > 0
          : Boolean(
              kasP.prog && kasP.prog.tunggakanRp === 0 && kasP.prog.aktifKini > 0,
            );
        const kasProgressPct = isGlobal
          ? kasG.rasioSisaPct
          : kasP.prog
            ? kasP.prog.persen
            : kasP.totalSetor > 0
              ? 100
              : 0;

        const agP = dashboardStats.agenda.pribadi;
        const agG = dashboardStats.agenda.global;
        const fmtDec = (n: number) =>
          n.toLocaleString("id-ID", {
            minimumFractionDigits: n % 1 === 0 ? 0 : 1,
            maximumFractionDigits: 1,
          });
        const agendaRajinLabel = isGlobal
          ? agG.rajinPct >= 75
            ? "Sangat Aktif"
            : agG.rajinPct >= 50
              ? "Aktif"
              : agG.hariAktif30 > 0
                ? "Berjalan"
                : "Kosong"
          : agP.rajinPct >= 75
            ? "Sangat Rajin"
            : agP.rajinPct >= 50
              ? "Rajin"
              : agP.rajinPct >= 25
                ? "Cukup Rutin"
                : agP.hariAktif30 > 0
                  ? "Mulai Aktif"
                  : "Belum Isi";

        const absAll = dashboardStats.absensi;
        const absView = isGlobal ? absAll.global : absAll.pribadi;
        const absColor = (() => {
          if (absAll.totalHari === 0) {
            return {
              topBar: "bg-[var(--tone-blue-fg)]",
              icon: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
              badge: "bg-[var(--paper-2)] text-[var(--gray)]",
              value: "text-[var(--ink)]",
              bar: "bg-[var(--tone-blue-fg)]",
              label: "Belum Sesi",
            };
          }
          if (absView.pct >= 90) {
            return {
              topBar: "bg-[var(--tone-blue-fg)]",
              icon: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
              badge: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
              value: "text-[var(--tone-blue-fg)]",
              bar: "bg-[var(--tone-blue-fg)]",
              label:
                !isGlobal &&
                absView.nIzin + absView.nSakit + absView.nAlpha === 0
                  ? "Nihil Absen ✓"
                  : "Sangat Baik ✓",
            };
          }
          if (absView.pct >= 70) {
            return {
              topBar: "bg-[var(--green)]",
              icon: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
              badge: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
              value: "text-[var(--green)]",
              bar: "bg-[var(--green)]",
              label: "Baik",
            };
          }
          if (absView.pct >= 50) {
            return {
              topBar: "bg-[var(--yellow)]",
              icon: "bg-[var(--yellow)] text-[var(--on-yellow)]",
              badge: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
              value: "text-[var(--tone-amber-fg)]",
              bar: "bg-[var(--yellow)]",
              label: "Cukup",
            };
          }
          return {
            topBar: "bg-[var(--red)]",
            icon: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
            badge: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
            value: "text-[var(--red)]",
            bar: "bg-[var(--red)]",
            label: "Perlu Naik",
          };
        })();

        return (
          <section className="min-w-0 border-t-2 border-dashed border-[var(--line)] pt-8 space-y-5">
            {/* Header + Pill Tab Pribadi / Global */}
            <div className="flex flex-wrap items-end justify-between gap-3.5">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
                  {isGlobal ? (
                    <Globe className="h-3.5 w-3.5" strokeWidth={2.6} />
                  ) : (
                    <User className="h-3.5 w-3.5" strokeWidth={2.6} />
                  )}
                  <span>
                    {isGlobal ? "Preferensi Global" : "Preferensi Pribadi"}
                  </span>
                </div>
                <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-[-0.025em] leading-none">
                  Preferensi{" "}
                  <span className="text-[var(--red)]">
                    {isGlobal ? "Global" : "Saya"}
                  </span>
                </h2>
                <p className="mt-1.5 text-xs font-semibold text-[var(--gray)]">
                  {isGlobal
                    ? `Ringkasan tabungan, uang kas, agenda, dan absensi rutin seluruh pengurus${angkatanAktifObj?.nama ? ` · ${angkatanAktifObj.nama}` : ""}.`
                    : `Tabungan, uang kas, agenda, dan absensi rutin khusus akunmu${angkatanAktifObj?.nama ? ` · ${angkatanAktifObj.nama}` : ""}.`}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Mode Preferensi"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1 shadow-[3px_3px_0_var(--sh)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isGlobal}
                  onClick={() => setPrefScope("pribadi")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer",
                    !isGlobal
                      ? "border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "border-2 border-transparent text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <User className="h-3.5 w-3.5" strokeWidth={2.6} />
                  <span>Pribadi</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isGlobal}
                  onClick={() => setPrefScope("global")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer",
                    isGlobal
                      ? "border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "border-2 border-transparent text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <Globe className="h-3.5 w-3.5" strokeWidth={2.6} />
                  <span>Global</span>
                </button>
              </div>
            </div>

            {/* 4 Bento Feature Cards: Tabungan, Uang Kas, Agenda, Absensi Rutin */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 min-w-0">
              {/* 1. TABUNGAN */}
              <Link
                to="/tabungan"
                onMouseEnter={() => preloadRoute("/tabungan")}
                className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] nb-interactive"
              >
                <div className="h-2 w-full border-b-2 border-[var(--bd)] bg-[var(--yellow)]" />
                <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3">
                        <PiggyBank className="h-5 w-5" strokeWidth={2.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                          {isGlobal ? "Kas Tabungan OSIS" : "Simpanan Pribadi"}
                        </div>
                        <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                          {isGlobal ? "Tabungan OSIS" : "Tabungan Saya"}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--tone-amber-fg)]">
                        {isGlobal
                          ? `${tabView.penabungCount} Penabung`
                          : tabView.bulanMasuk > 0
                            ? `+${formatRupiah(tabView.bulanMasuk)}`
                            : tabView.saldo > 0
                              ? "Aktif"
                              : "Kosong"}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em] text-[var(--ink)] break-words">
                      {formatRupiah(tabView.saldo)}
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
                      {tabView.bulanMasuk > 0
                        ? `Masuk ${formatRupiah(tabView.bulanMasuk)} di bulan ini`
                        : tabView.totalRows > 0
                          ? isGlobal
                            ? `Akumulasi dari ${tabView.totalRows} transaksi`
                            : `${tabView.nSetor}x setoran tercatat di angkatan ini`
                          : "Belum ada transaksi tabungan tercatat"}
                    </p>
                  </div>

                  <div className="space-y-2.5 min-w-0">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-[var(--gray)]">
                          Verifikasi Bendahara
                        </span>
                        <span className="tabular font-black text-[var(--ink)]">
                          {tabView.totalRows > 0
                            ? `${tabView.tercekPct}%`
                            : "—"}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                        <div
                          className="h-full bg-[var(--yellow)] transition-all"
                          style={{
                            width: `${tabView.totalRows > 0 ? tabView.tercekPct : 0}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 min-w-0">
                      <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                          Setoran
                        </div>
                        <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                          {tabView.nSetor}x
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                          {isGlobal ? "Penarikan" : "Tarik"}
                        </div>
                        <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                          {tabView.nTarik}x
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-amber-bg)]/55 px-2.5 py-2">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-amber-fg)] truncate">
                          Blm Cek
                        </div>
                        <div className="tabular mt-0.5 text-sm font-black text-[var(--tone-amber-fg)] truncate">
                          {tabView.belumCek}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>

              {/* 2. UANG KAS (Pribadi = total saldo uang kas dia; Global = Saldo Kas OSIS keseluruhan) */}
              <Link
                to={isGlobal ? "/keuangan" : "/uang-kas"}
                onMouseEnter={() =>
                  preloadRoute(isGlobal ? "/keuangan" : "/uang-kas")
                }
                className={cn(
                  "group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] shadow-[5px_5px_0_var(--sh)] nb-interactive",
                  kasAman ? "osis-stat-mint" : "bg-[var(--surface)]",
                )}
              >
                <div
                  className={cn(
                    "h-2 w-full border-b-2 border-[var(--bd)]",
                    kasNunggak
                      ? "bg-[var(--red)]"
                      : kasAman
                        ? "bg-[var(--green)]"
                        : "bg-[var(--tone-blue-fg)]",
                  )}
                />
                <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                          kasNunggak
                            ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                            : kasAman
                              ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                              : "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
                        )}
                      >
                        <Wallet className="h-5 w-5" strokeWidth={2.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                          {isGlobal ? "Saldo Keuangan OSIS" : "Saldo Uang Kasmu"}
                        </div>
                        <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                          {isGlobal ? "Saldo Kas OSIS" : "Uang Kas Saya"}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          "rounded-full border-2 border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black",
                          kasNunggak
                            ? "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                            : kasAman
                              ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                              : "bg-[var(--paper-2)] text-[var(--gray)]",
                        )}
                      >
                        {isGlobal
                          ? `${kasG.nTransaksi} Transaksi`
                          : !kasCfg.hasConfig
                            ? "Belum Diatur"
                            : !kasP.prog
                              ? kasP.nSetor > 0
                                ? `${kasP.nSetor}x Setor`
                                : "Non-Roster"
                              : kasP.prog.tunggakanRp > 0
                                ? `Kurang ${formatRupiah(kasP.prog.tunggakanRp)}`
                                : kasP.prog.statusRingkas === "dimuka"
                                  ? "Lebih Bayar ✓"
                                  : "Lunas ✓"}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div
                      className={cn(
                        "tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em] break-words",
                        kasNunggak
                          ? "text-[var(--red)]"
                          : kasAman
                            ? "text-[var(--green)]"
                            : "text-[var(--ink)]",
                      )}
                    >
                      {formatRupiah(
                        isGlobal ? kasG.saldoOsis : kasP.totalSetor,
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
                      {isGlobal
                        ? kasG.hasKasRingkas
                          ? `Saldo akhir kas OSIS dari seluruh pemasukan & pengeluaran`
                          : `Total akumulasi seluruh setoran uang kas OSIS`
                        : kasP.nSetor > 0
                          ? `Total seluruh saldo uang kasmu dari ${kasP.nSetor}x setoran`
                          : "Belum ada setoran uang kas tercatat"}
                    </p>
                  </div>

                  <div className="space-y-2.5 min-w-0">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-[var(--gray)]">
                          {isGlobal
                            ? "Rasio Sisa Saldo vs Pemasukan"
                            : "Progres Kelunasan Kas"}
                        </span>
                        <span className="tabular font-black text-[var(--ink)]">
                          {isGlobal || kasCfg.hasConfig
                            ? `${kasProgressPct}%`
                            : "—"}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                        <div
                          className={cn(
                            "h-full transition-all",
                            kasNunggak ? "bg-[var(--red)]" : "bg-[var(--green)]",
                          )}
                          style={{ width: `${kasProgressPct}%` }}
                        />
                      </div>
                    </div>

                    {isGlobal ? (
                      <div className="grid grid-cols-3 gap-2 min-w-0">
                        <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-green-bg)]/55 px-2.5 py-2">
                          <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-green-fg)] truncate">
                            Masuk
                          </div>
                          <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--tone-green-fg)] truncate">
                            {formatRupiah(kasG.masukOsis)}
                          </div>
                        </div>
                        <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-red-bg)]/55 px-2.5 py-2">
                          <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-red-fg)] truncate">
                            Keluar
                          </div>
                          <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--tone-red-fg)] truncate">
                            {formatRupiah(kasG.keluarOsis)}
                          </div>
                        </div>
                        <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                          <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                            Iuran Kas
                          </div>
                          <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--ink)] truncate">
                            {formatRupiah(kasG.totalIuran)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 min-w-0">
                        <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                          <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                            Setoran
                          </div>
                          <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                            {kasP.nSetor}x
                          </div>
                        </div>
                        <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                          <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                            Bulan Ini
                          </div>
                          <div className="tabular mt-0.5 text-xs sm:text-sm font-black text-[var(--ink)] truncate">
                            {formatRupiah(kasP.bulanIni)}
                          </div>
                        </div>
                        <div
                          className={cn(
                            "min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] px-2.5 py-2",
                            kasNunggak
                              ? "bg-[var(--tone-red-bg)]/60"
                              : "bg-[var(--tone-green-bg)]/55",
                          )}
                        >
                          <div
                            className={cn(
                              "text-[9.5px] font-black uppercase tracking-wider truncate",
                              kasNunggak
                                ? "text-[var(--tone-red-fg)]"
                                : "text-[var(--tone-green-fg)]",
                            )}
                          >
                            {kasNunggak
                              ? "Kurang"
                              : kasP.prog && kasP.prog.saldoLebih > 0
                                ? "Lebih"
                                : "Tunggakan"}
                          </div>
                          <div
                            className={cn(
                              "tabular mt-0.5 text-xs sm:text-sm font-black truncate",
                              kasNunggak
                                ? "text-[var(--tone-red-fg)]"
                                : "text-[var(--tone-green-fg)]",
                            )}
                          >
                            {kasNunggak
                              ? formatRupiah(kasP.prog?.tunggakanRp || 0)
                              : kasP.prog && kasP.prog.saldoLebih > 0
                                ? `+${formatRupiah(kasP.prog.saldoLebih)}`
                                : "Rp 0"}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Link>

              {/* 3. AGENDA (Kerajinan Harian — tema Ungu, bukan merah) */}
              <Link
                to="/agenda"
                onMouseEnter={() => preloadRoute("/agenda")}
                className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] nb-interactive"
              >
                <div className="h-2 w-full border-b-2 border-[var(--bd)] bg-[var(--tone-purple-fg)]" />
                <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3">
                        <CalendarDays className="h-5 w-5" strokeWidth={2.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                          {isGlobal ? "Keaktifan Harian OSIS" : "Kerajinan Harianmu"}
                        </div>
                        <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--tone-purple-fg)] transition-colors">
                          {isGlobal ? "Agenda OSIS" : "Agenda Saya"}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded-full border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--tone-purple-fg)]">
                        {agendaRajinLabel}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--tone-purple-fg)]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em] text-[var(--ink)]">
                      {(isGlobal ? agG.total : agP.total).toLocaleString("id-ID")}{" "}
                      <span className="text-base sm:text-lg font-extrabold text-[var(--gray)]">
                        Agenda
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
                      {isGlobal
                        ? `${agG.hariAktif30} dari 30 hari terakhir aktif · ${agG.nOrang} pengurus rutin unggah`
                        : agP.hariAktif30 > 0
                          ? `Aktif isi agenda di ${agP.hariAktif30} hari (30 hari terakhir) · total ${agP.hariAktifTotal} hari`
                          : agP.total > 0
                            ? `Total ${agP.hariAktifTotal} hari aktif · belum ada unggahan 30 hari terakhir`
                            : "Belum ada dokumentasi agenda yang kamu unggah"}
                    </p>
                  </div>

                  <div className="space-y-2.5 min-w-0">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-[var(--gray)]">
                          {isGlobal
                            ? `Kerajinan 30 Hari (${agG.hariAktif30}/30 hari)`
                            : `Kerajinan 30 Hari (${agP.hariAktif30}/${agP.targetHari30} hari aktif)`}
                        </span>
                        <span className="tabular font-black text-[var(--tone-purple-fg)]">
                          {isGlobal ? agG.rajinPct : agP.rajinPct}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                        <div
                          className="h-full bg-[var(--tone-purple-fg)] transition-all"
                          style={{
                            width: `${isGlobal ? agG.rajinPct : agP.rajinPct}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 min-w-0">
                      <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--tone-purple-bg)]/60 px-2.5 py-2">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--tone-purple-fg)] truncate">
                          Rata/Hari
                        </div>
                        <div className="tabular mt-0.5 text-sm font-black text-[var(--tone-purple-fg)] truncate">
                          {fmtDec(isGlobal ? agG.rataPerHari : agP.rataPerHari)}/hr
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                          Hari (30h)
                        </div>
                        <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                          {isGlobal
                            ? `${agG.hariAktif30}/30 hr`
                            : `${agP.hariAktif30} hr`}
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)] truncate">
                          Bulan Ini
                        </div>
                        <div className="tabular mt-0.5 text-sm font-black text-[var(--ink)] truncate">
                          {isGlobal ? agG.bulanIni : agP.bulanIni}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>

              {/* 4. ABSENSI RUTIN (90%+ biru, 70%+ hijau, 50%+ kuning, <50% merah) */}
              <Link
                to="/absensi"
                onMouseEnter={() => preloadRoute("/absensi")}
                className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] nb-interactive"
              >
                <div
                  className={cn(
                    "h-2 w-full border-b-2 border-[var(--bd)]",
                    absColor.topBar,
                  )}
                />
                <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5 min-w-0">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                          absColor.icon,
                        )}
                      >
                        <ClipboardCheck className="h-5 w-5" strokeWidth={2.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                          {isGlobal ? "Presensi Rapat OSIS" : "Kehadiran Rapatmu"}
                        </div>
                        <h3 className="truncate text-base font-black leading-tight text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                          {isGlobal ? "Absensi Rutin OSIS" : "Absensi Rutin"}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          "rounded-full border-2 border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black",
                          absColor.badge,
                        )}
                      >
                        {isGlobal && absAll.totalHari > 0
                          ? `${absColor.label} · ${absAll.totalHari} Sesi`
                          : absColor.label}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div
                      className={cn(
                        "tabular text-2xl sm:text-[1.85rem] font-black leading-none tracking-[-0.025em]",
                        absColor.value,
                      )}
                    >
                      {absView.pct}%{" "}
                      <span className="text-base sm:text-lg font-extrabold text-[var(--gray)]">
                        Hadir
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold text-[var(--gray)]">
                      {absAll.totalHari === 0
                        ? "Belum ada sesi rapat rutin yang dicatat"
                        : isGlobal
                          ? `Rata-rata dari ${absAll.global.rosterCount} pengurus dalam ${absAll.totalHari} sesi rapat`
                          : `Hadir ${absAll.pribadi.nHadir} dari ${absAll.totalHari} sesi rapat rutin`}
                    </p>
                  </div>

                  <div className="space-y-2.5 min-w-0">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-[var(--gray)]">
                          Tingkat Kehadiran
                        </span>
                        <span className={cn("tabular font-black", absColor.value)}>
                          {absView.pct}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                        <div
                          className={cn("h-full transition-all", absColor.bar)}
                          style={{ width: `${absView.pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 min-w-0">
                      <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-green-bg)]/60 px-1.5 py-1.5 text-center">
                        <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-green-fg)] leading-tight">
                          {absView.nHadir}
                        </div>
                        <div className="text-[9px] font-black uppercase text-[var(--tone-green-fg)] truncate">
                          Hadir
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-amber-bg)]/65 px-1.5 py-1.5 text-center">
                        <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-amber-fg)] leading-tight">
                          {absView.nIzin}
                        </div>
                        <div className="text-[9px] font-black uppercase text-[var(--tone-amber-fg)] truncate">
                          Izin
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-blue-bg)]/65 px-1.5 py-1.5 text-center">
                        <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-blue-fg)] leading-tight">
                          {absView.nSakit}
                        </div>
                        <div className="text-[9px] font-black uppercase text-[var(--tone-blue-fg)] truncate">
                          Sakit
                        </div>
                      </div>
                      <div className="min-w-0 rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--tone-red-bg)]/65 px-1.5 py-1.5 text-center">
                        <div className="tabular text-xs sm:text-sm font-black text-[var(--tone-red-fg)] leading-tight">
                          {absView.nAlpha}
                        </div>
                        <div className="text-[9px] font-black uppercase text-[var(--tone-red-fg)] truncate">
                          Alpha
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </section>
        );
      })()}

      {/* =====================================================================
          4. PROKER SEKBID / PROKER GLOBAL (tampilan rame + pil tab sendiri)
          ===================================================================== */}
      {(() => {
        const isGlobalProker = prokerScope === "global";
        const pk = dashboardStats.proker;
        const pkView = isGlobalProker ? pk.global : pk.sekbid;

        const statusMeta = (st: string) => {
          if (st === "selesai") {
            return {
              label: "Selesai",
              badge: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
              bar: "bg-[var(--green)]",
            };
          }
          if (st === "berjalan") {
            return {
              label: "Berjalan",
              badge: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
              bar: "bg-[var(--yellow)]",
            };
          }
          if (st === "batal") {
            return {
              label: "Batal",
              badge: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
              bar: "bg-[var(--red)]",
            };
          }
          return {
            label: "Rencana",
            badge: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
            bar: "bg-[var(--tone-blue-fg)]",
          };
        };

        return (
          <section className="min-w-0 border-t-2 border-dashed border-[var(--line)] pt-8 space-y-5">
            {/* Header Proker + Pill Tab Sekbid / Global */}
            <div className="flex flex-wrap items-end justify-between gap-3.5">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[var(--red)]">
                  <Rocket className="h-3.5 w-3.5" strokeWidth={2.6} />
                  <span>
                    {isGlobalProker ? "Proker Global" : "Proker Sekbid"}
                  </span>
                </div>
                <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-[-0.025em] leading-none">
                  Proker{" "}
                  <span className="text-[var(--red)]">
                    {isGlobalProker
                      ? "Global"
                      : pk.namaSekbidSaya || "Saya"}
                  </span>
                </h2>
                <p className="mt-1.5 text-xs font-semibold text-[var(--gray)]">
                  {isGlobalProker
                    ? "Pantauan progres seluruh program kerja lintas sekbid angkatan aktif."
                    : pk.hasSekbid
                      ? `Program kerja ${pk.namaSekbidSaya || "sekbidmu"} dan proker yang kamu pegang sebagai PJ.`
                      : "Program kerja dengan kamu sebagai penanggung jawab (PJ)."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div
                  role="tablist"
                  aria-label="Mode Proker"
                  className="inline-flex items-center gap-1 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1 shadow-[3px_3px_0_var(--sh)]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isGlobalProker}
                    onClick={() => {
                      prokerTouchedRef.current = true;
                      setProkerScope("sekbid");
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer",
                      !isGlobalProker
                        ? "border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                        : "border-2 border-transparent text-[var(--gray)] hover:text-[var(--ink)]",
                    )}
                  >
                    <Users className="h-3.5 w-3.5" strokeWidth={2.6} />
                    <span>Sekbid Saya</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isGlobalProker}
                    onClick={() => {
                      prokerTouchedRef.current = true;
                      setProkerScope("global");
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-all cursor-pointer",
                      isGlobalProker
                        ? "border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                        : "border-2 border-transparent text-[var(--gray)] hover:text-[var(--ink)]",
                    )}
                  >
                    <Globe className="h-3.5 w-3.5" strokeWidth={2.6} />
                    <span>Global</span>
                  </button>
                </div>

                <OsisGoPill to="/program-bulanan">Semua →</OsisGoPill>
              </div>
            </div>

            {/* Panel Proker Utama */}
            <div className="min-w-0 overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
              <div className="osis-stripe" aria-hidden="true" />

              {/* Ringkasan Rata-rata Progres + 4 Kotak Status Warna */}
              <div className="grid grid-cols-1 gap-4 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-4 sm:p-5 lg:grid-cols-12 lg:items-center min-w-0">
                <div className="space-y-2 lg:col-span-5 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                      Rata-rata Progres
                    </span>
                    <span className="tabular text-2xl sm:text-[1.75rem] font-black leading-none text-[var(--ink)]">
                      {pkView.avgProgress}%
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[inset_0_1px_0_rgba(0,0,0,0.06)]">
                    <div
                      className={cn(
                        "h-full transition-all duration-300",
                        pkView.avgProgress >= 80
                          ? "bg-[var(--green)]"
                          : pkView.avgProgress >= 40
                            ? "bg-[var(--yellow)]"
                            : "bg-[var(--red)]",
                      )}
                      style={{ width: `${pkView.avgProgress}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-[var(--gray)]">
                    {pkView.total > 0
                      ? `${pkView.selesai} selesai · ${pkView.berjalan} sedang jalan · ${pkView.rencana} rencana`
                      : "Belum ada proker di cakupan ini"}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:gap-2.5 lg:col-span-7 min-w-0">
                  <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
                    <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--ink)]">
                      {pkView.total}
                    </b>
                    <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--gray)]">
                      Total
                    </span>
                  </div>
                  <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
                    <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--tone-amber-fg)]">
                      {pkView.berjalan}
                    </b>
                    <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--tone-amber-fg)]">
                      Jalan
                    </span>
                  </div>
                  <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
                    <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--tone-green-fg)]">
                      {pkView.selesai}
                    </b>
                    <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--tone-green-fg)]">
                      Selesai
                    </span>
                  </div>
                  <div className="min-w-0 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2 py-2.5 text-center shadow-[2.5px_2.5px_0_var(--sh)]">
                    <b className="tabular block text-lg sm:text-xl font-black leading-none text-[var(--tone-blue-fg)]">
                      {pkView.rencana}
                    </b>
                    <span className="mt-1 block truncate text-[9.5px] font-black uppercase text-[var(--tone-blue-fg)]">
                      Rencana
                    </span>
                  </div>
                </div>
              </div>

              {/* Mission Cards Proker */}
              <div className="p-4 sm:p-5 min-w-0">
                {pkView.items.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 min-w-0">
                    {pkView.items.map((p) => {
                      const st = statusMeta(p.status);
                      const pctVal = Math.min(
                        100,
                        Math.max(0, Number(p.progress || 0)),
                      );
                      const targetPath =
                        p.tipe === "tahunan"
                          ? "/program-tahunan"
                          : "/program-bulanan";

                      return (
                        <Link
                          key={p.id}
                          to={targetPath}
                          onMouseEnter={() => preloadRoute(targetPath)}
                          className="group flex min-w-0 flex-col justify-between gap-3 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 sm:p-4 shadow-[3px_3px_0_var(--sh)] nb-interactive-sm"
                        >
                          <div className="space-y-2 min-w-0">
                            {/* Badges baris atas */}
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span
                                  className={cn(
                                    "rounded-full border-[1.5px] border-[var(--bd)] px-2 py-0.5 text-[10px] font-black uppercase leading-none",
                                    st.badge,
                                  )}
                                >
                                  {st.label}
                                </span>
                                <span className="rounded-full border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-extrabold uppercase leading-none text-[var(--gray)]">
                                  {p.tipe === "tahunan" ? "Tahunan" : "Bulanan"}
                                </span>
                                {isGlobalProker && (
                                  <span className="max-w-[140px] truncate rounded-full border-[1.5px] border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-extrabold leading-none text-[var(--ink)]">
                                    {p.sekbidNama}
                                  </span>
                                )}
                                {p.isPj && (
                                  <span className="rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10px] font-black uppercase leading-none text-[var(--on-yellow)]">
                                    PJ Kamu
                                  </span>
                                )}
                              </div>
                              <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--gray)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                            </div>

                            {/* Nama Proker */}
                            <div className="truncate text-sm sm:text-[15px] font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                              {p.nama}
                            </div>

                            {/* Metadata PJ, Tanggal, Lokasi */}
                            {(p.pj || p.tgl_mulai || p.lokasi) && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-[var(--gray)] min-w-0">
                                {p.pj && (
                                  <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                                    <User className="h-3 w-3 shrink-0 text-[var(--red)]" />
                                    <span className="truncate">{p.pj}</span>
                                  </span>
                                )}
                                {p.tgl_mulai && (
                                  <span className="inline-flex shrink-0 items-center gap-1">
                                    <CalendarDays className="h-3 w-3 shrink-0 text-[var(--red)]" />
                                    <span>{fmtShortDate(p.tgl_mulai)}</span>
                                  </span>
                                )}
                                {p.lokasi && (
                                  <span className="inline-flex min-w-0 max-w-[160px] items-center gap-1">
                                    <MapPin className="h-3 w-3 shrink-0 text-[var(--red)]" />
                                    <span className="truncate">{p.lokasi}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Progress Bar */}
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center justify-between text-[11px] font-extrabold">
                              <span className="text-[var(--gray)]">Progres</span>
                              <span className="tabular font-black text-[var(--ink)]">
                                {pctVal}%
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                              <div
                                className={cn("h-full transition-all", st.bar)}
                                style={{ width: `${pctVal}%` }}
                              />
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-5 text-center sm:text-left">
                    <div className="flex flex-col sm:flex-row items-center gap-3 min-w-0">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] border-2 border-[var(--bd)] bg-[var(--tone-orange-bg)] text-[var(--tone-orange-fg)] shadow-[2px_2px_0_var(--sh)]">
                        <Rocket className="h-5 w-5" strokeWidth={2.4} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-black">
                          {isGlobalProker
                            ? "Belum ada program kerja di angkatan ini"
                            : "Belum ada proker di sekbid / PJ kamu"}
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[var(--gray)]">
                          {isGlobalProker
                            ? "Tambahkan program bulanan atau tahunan untuk mulai memantau progres."
                            : "Kamu bisa pindah ke tab Global untuk melihat semua proker lintas sekbid OSIS."}
                        </p>
                      </div>
                    </div>
                    {!isGlobalProker && pk.global.total > 0 && (
                      <Button
                        type="button"
                        variant="yellow"
                        onClick={() => {
                          prokerTouchedRef.current = true;
                          setProkerScope("global");
                        }}
                        className="shrink-0"
                      >
                        <Globe className="h-4 w-4" />
                        <span>Lihat Proker Global ({pk.global.total})</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* =====================================================================
          SHEET: ATUR MENU FAVORIT (sinkron live dengan Sidebar)
          ===================================================================== */}
      <OsisSheet
        open={favSheetOpen}
        onOpenChange={setFavSheetOpen}
        title="Atur Menu Favorit"
        subtitle={`Pilih hingga ${MAX_PINS} menu yang paling sering kamu buka. Sinkron otomatis dengan Sidebar.`}
        icon={Pin}
        iconTone="yellow"
        badge={`${favoriteModules.length}/${MAX_PINS}`}
        badgeTone="info"
        hint="Tap menu untuk pin atau lepas dari favorit"
        footer={
          <>
            <Button variant="outline" onClick={handleResetFav}>
              <RotateCcw className="h-4 w-4" />
              <span>Reset Default</span>
            </Button>
            <Button onClick={() => setFavSheetOpen(false)}>
              <Check className="h-4 w-4" />
              <span>Selesai</span>
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {MENU_GROUPS.map((group) => {
            if (group.name === "Super Admin" && !isSuper) return null;
            const items = availableModules.filter(
              (m) => m.group === group.name,
            );
            if (items.length === 0) return null;
            const GroupIcon = group.icon;

            return (
              <div key={group.name} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider",
                      group.badgeClass,
                    )}
                  >
                    <GroupIcon className="h-3 w-3" />
                    {group.name}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {items.map((mod) => {
                    const Icon = mod.icon;
                    const selected = pins.includes(mod.id);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => handleToggleFav(mod.id)}
                        className={cn(
                          "flex min-w-0 items-center justify-between gap-3 rounded-[14px] border-2 px-3 py-2.5 text-left transition-all cursor-pointer",
                          selected
                            ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)]",
                              selected
                                ? "bg-[var(--surface)] text-[var(--red)]"
                                : iconToneForModule(mod),
                            )}
                          >
                            <Icon className="h-4 w-4" strokeWidth={2.5} />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs sm:text-sm font-black">
                              {mod.label}
                            </div>
                            <div
                              className={cn(
                                "truncate text-[11px] font-semibold",
                                selected
                                  ? "text-[var(--on-yellow)]/75"
                                  : "text-[var(--gray)]",
                              )}
                            >
                              {mod.description}
                            </div>
                          </div>
                        </div>

                        <span
                          className={cn(
                            "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[var(--bd)]",
                            selected
                              ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                              : "bg-[var(--paper-2)] text-transparent",
                          )}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </OsisSheet>

      {/* =====================================================================
          SHEET: EDIT QUOTES SANTAI GLOBAL (site_content · Super Admin / hak site)
          ===================================================================== */}
      {canEditQuotes && (
        <OsisSheet
          open={quotesSheetOpen}
          onOpenChange={setQuotesSheetOpen}
          title="Edit Quotes Santai"
          subtitle="Tampil acak di bawah sapaan Dashboard semua pengurus saat tidak ada agenda hari ini / besok."
          icon={Sparkles}
          iconTone="yellow"
          badge={`${draftCleaned.length} Quotes`}
          badgeTone="info"
          onSubmitShortcut={handleSaveQuotes}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDraftQuotes([...SANTAI_QUOTES])}
                disabled={saveQuotesMutation.isPending}
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset Bawaan</span>
              </Button>
              <Button
                type="button"
                onClick={handleSaveQuotes}
                disabled={saveQuotesMutation.isPending || draftOverLimit}
              >
                {saveQuotesMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Simpan Quotes</span>
                  </>
                )}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {/* Tambah quote baru */}
            <div className="flex items-center gap-2">
              <Input
                value={newQuoteInput}
                onChange={(e) => setNewQuoteInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddDraftQuote();
                  }
                }}
                placeholder="Tulis quote santai baru lalu tekan Enter..."
                maxLength={220}
              />
              <Button
                type="button"
                variant="yellow"
                onClick={handleAddDraftQuote}
                disabled={!newQuoteInput.trim()}
                className="shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah</span>
              </Button>
            </div>

            {/* Meteran karakter batas DB */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
              <span className="text-[var(--gray)]">
                Kosongkan semua &amp; simpan untuk kembali ke quotes bawaan.
              </span>
              <span
                className={cn(
                  "tabular font-black",
                  draftOverLimit ? "text-[var(--red)]" : "text-[var(--gray)]",
                )}
              >
                {draftCharCount.toLocaleString("id-ID")} /{" "}
                {DASH_QUOTES_MAX_CHARS.toLocaleString("id-ID")} karakter
              </span>
            </div>

            {/* List quotes */}
            {draftQuotes.length === 0 ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] px-4 py-6 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada quote di daftar. Tambah di atas atau klik &ldquo;Reset
                Bawaan&rdquo;.
              </div>
            ) : (
              <div className="space-y-2">
                {draftQuotes.map((q, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="tabular w-6 shrink-0 text-center text-[11px] font-black text-[var(--gray)]">
                      {idx + 1}
                    </span>
                    <Input
                      value={q}
                      onChange={(e) =>
                        handleUpdateDraftQuote(idx, e.target.value)
                      }
                      maxLength={220}
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveDraftQuote(idx)}
                      title="Hapus quote"
                      aria-label="Hapus quote"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </OsisSheet>
      )}
    </div>
  );
}
