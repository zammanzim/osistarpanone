import type { AnggotaRow } from "@/api/anggota";
import {
  DEFAULT_RAPOR_THRESHOLDS,
  type RaporBundle,
  type RaporThresholds,
  type RaporUserLight,
} from "@/api/rapor";
import {
  hariIniYmd,
  hitungProgres,
  normNama,
  type UangKasProgres,
} from "@/api/uang-kas";
import { formatRupiah } from "@/lib/utils";

export type RaporRentang =
  | "semua"
  | "bulan_ini"
  | "30h"
  | "90h"
  | "sem1"
  | "sem2";

export type RaporStatus = "aktif" | "cukup" | "perhatian" | "kosong";

export type RaporSortMode =
  | "nama"
  | "perhatian"
  | "skor_desc"
  | "hadir_asc"
  | "kas_asc";

export const RAPOR_WEIGHTS = {
  rutin: 35,
  kegiatan: 25,
  kas: 25,
  kontribusi: 15,
} as const;

export const RAPOR_RENTANG_OPTIONS: Array<{
  value: RaporRentang;
  label: string;
}> = [
  { value: "semua", label: "Semua Periode" },
  { value: "bulan_ini", label: "Bulan Ini" },
  { value: "30h", label: "30 Hari Terakhir" },
  { value: "90h", label: "90 Hari Terakhir" },
  { value: "sem1", label: "Semester Ganjil (Jul–Des)" },
  { value: "sem2", label: "Semester Genap (Jan–Jun)" },
];

export const RAPOR_SORT_OPTIONS: Array<{
  value: RaporSortMode;
  label: string;
}> = [
  { value: "nama", label: "Nama (A–Z)" },
  { value: "perhatian", label: "Perlu Perhatian Dulu" },
  { value: "skor_desc", label: "Skor Tertinggi" },
  { value: "hadir_asc", label: "Kehadiran Rutin Terendah" },
  { value: "kas_asc", label: "Kepatuhan Kas Terendah" },
];

export interface RaporDateWindow {
  startYmd: string | null;
  endYmd: string | null;
  label: string;
}

export interface RaporAbsenCount {
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  total: number;
  hadirPct: number | null;
  skor: number | null;
}

export interface RaporRiwayatAbsenItem {
  id: string;
  jenis: "rutin" | "kegiatan" | "panitia";
  tanggal: string;
  status: string;
  label: string;
  alasan: string;
}

export interface RaporRiwayatKontribusiItem {
  id: string;
  jenis: "agenda" | "notulensi";
  tanggal: string;
  judul: string;
  peran: string;
}

export interface RaporCatatanItem {
  tone: "green" | "amber" | "red";
  teks: string;
}

export interface RaporMemberSummary {
  key: string;
  nama: string;
  username: string;
  jabatan: string;
  kelas: string;
  tahun: number;
  foto: string | null;
  isSaya: boolean;
  rutin: RaporAbsenCount;
  kegiatan: RaporAbsenCount;
  kasProg: UangKasProgres | null;
  kasSkor: number | null;
  agendaCount: number;
  notulensiCount: number;
  kontribusiTotal: number;
  kontribusiSkor: number | null;
  skor: number | null;
  status: RaporStatus;
  catatan: RaporCatatanItem[];
  riwayatAbsen: RaporRiwayatAbsenItem[];
  riwayatKontribusi: RaporRiwayatKontribusiItem[];
}

export interface RaporGlobalStats {
  total: number;
  dinilai: number;
  aktif: number;
  cukup: number;
  perhatian: number;
  kosong: number;
  avgSkor: number | null;
  avgHadirRutin: number | null;
  avgKasPersen: number | null;
  perluPerhatianList: RaporMemberSummary[];
}

export function canEditRaporThresholds(params: {
  isSuper: boolean;
  isLintasAngkatan: boolean;
  jabatan?: string | null;
}): boolean {
  if (params.isSuper || params.isLintasAngkatan) return true;
  return /\bpembina\b/i.test(String(params.jabatan || ""));
}

export function canViewAllRapor(params: {
  isSuper: boolean;
  isLintasAngkatan: boolean;
  bisaEvaluasi: boolean;
  jabatan?: string | null;
}): boolean {
  if (params.isSuper || params.isLintasAngkatan || params.bisaEvaluasi) {
    return true;
  }
  const norm = String(params.jabatan || "")
    .trim()
    .toLowerCase();
  if (!norm) return false;
  if (/\b(bph|pembina)\b/i.test(norm)) return true;
  if (
    !norm.includes("sekbid") &&
    /\b(ketua|wakil|sekretaris|bendahara)\b/i.test(norm)
  ) {
    return true;
  }
  return false;
}

function shiftYmd(baseYmd: string, deltaDays: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function resolveDateWindow(rentang: RaporRentang): RaporDateWindow {
  const today = hariIniYmd();
  const [yr, mo] = today.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");

  switch (rentang) {
    case "bulan_ini": {
      const start = `${yr}-${pad(mo)}-01`;
      return {
        startYmd: start,
        endYmd: today,
        label: `Bulan Ini (${start.slice(0, 7)})`,
      };
    }
    case "30h":
      return {
        startYmd: shiftYmd(today, -29),
        endYmd: today,
        label: "30 Hari Terakhir",
      };
    case "90h":
      return {
        startYmd: shiftYmd(today, -89),
        endYmd: today,
        label: "90 Hari Terakhir",
      };
    case "sem1": {
      const year = mo >= 7 ? yr : yr - 1;
      return {
        startYmd: `${year}-07-01`,
        endYmd: `${year}-12-31`,
        label: `Semester Ganjil ${year}`,
      };
    }
    case "sem2": {
      return {
        startYmd: `${yr}-01-01`,
        endYmd: `${yr}-06-30`,
        label: `Semester Genap ${yr}`,
      };
    }
    case "semua":
    default:
      return {
        startYmd: null,
        endYmd: null,
        label: "Semua Periode",
      };
  }
}

function inWindow(
  tanggal: string | null | undefined,
  win: RaporDateWindow,
): boolean {
  const t = String(tanggal || "").slice(0, 10);
  if (!win.startYmd && !win.endYmd) return true;
  if (!t || t.length < 10) return false;
  if (win.startYmd && t < win.startYmd) return false;
  if (win.endYmd && t > win.endYmd) return false;
  return true;
}

function calcAbsenCount(items: {
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
}): RaporAbsenCount {
  const total = items.hadir + items.izin + items.sakit + items.alpha;
  if (total === 0) {
    return { ...items, total: 0, hadirPct: null, skor: null };
  }
  const hadirPct = Math.round((items.hadir / total) * 100);
  const skor = Math.round(
    ((items.hadir + 0.5 * (items.izin + items.sakit)) / total) * 100,
  );
  return { ...items, total, hadirPct, skor };
}

function skorKontribusi(count: number): number {
  if (count <= 0) return 40;
  if (count === 1) return 65;
  if (count === 2) return 80;
  if (count === 3) return 90;
  return 100;
}

function matchNameField(
  raw: string | null | undefined,
  aliases: Set<string>,
): boolean {
  const val = normNama(raw);
  if (!val) return false;
  if (aliases.has(val)) return true;
  // Mendukung kolom notulensi yang berisi daftar koma/garis miring (mis. "Budi, Ani")
  if (val.includes(",") || val.includes("/") || val.includes(";")) {
    const parts = val
      .split(/[,/;]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    return parts.some((p) => aliases.has(p));
  }
  return false;
}

export function raporStatusMeta(status: RaporStatus): {
  label: string;
  badgeClass: string;
  barClass: string;
  tone: "green" | "amber" | "red" | "ink";
} {
  switch (status) {
    case "aktif":
      return {
        label: "Aktif",
        badgeClass:
          "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--bd)]",
        barClass: "bg-[var(--green)]",
        tone: "green",
      };
    case "cukup":
      return {
        label: "Cukup",
        badgeClass:
          "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--bd)]",
        barClass: "bg-[#f59e0b]",
        tone: "amber",
      };
    case "perhatian":
      return {
        label: "Perlu Perhatian",
        badgeClass:
          "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] border-[var(--bd)]",
        barClass: "bg-[var(--red)]",
        tone: "red",
      };
    case "kosong":
    default:
      return {
        label: "Belum Ada Data",
        badgeClass:
          "bg-[var(--paper-2)] text-[var(--gray)] border-[var(--bd)]",
        barClass: "bg-[var(--gray)]/40",
        tone: "ink",
      };
  }
}

export function computeRaporList(params: {
  bundle: RaporBundle;
  rentang: RaporRentang;
  tahunFilter: number | null;
  userUsername?: string | null;
  thresholds?: RaporThresholds;
}): {
  list: RaporMemberSummary[];
  window: RaporDateWindow;
  hasAnyKontribusiOrg: boolean;
  tahunOptions: number[];
} {
  const { bundle, rentang, tahunFilter, userUsername } = params;
  const activeThresholds =
    params.thresholds || bundle.thresholds || DEFAULT_RAPOR_THRESHOLDS;
  const win = resolveDateWindow(rentang);

  const tahunSet = new Set<number>();
  for (const a of bundle.anggota) {
    if (a.tahun) tahunSet.add(Number(a.tahun));
  }
  const tahunOptions = Array.from(tahunSet).sort((a, b) => b - a);

  // Deduplikasi roster per nama (pilih tahun terbaru bila ada duplikat)
  const rosterSource = tahunFilter
    ? bundle.anggota.filter((a) => Number(a.tahun) === tahunFilter)
    : bundle.anggota;

  const rosterMap = new Map<string, AnggotaRow>();
  for (const a of rosterSource) {
    const key = normNama(a.nama);
    if (!key) continue;
    const prev = rosterMap.get(key);
    if (!prev || Number(a.tahun || 0) >= Number(prev.tahun || 0)) {
      rosterMap.set(key, a);
    }
  }

  const userByUsername = new Map<string, RaporUserLight>();
  for (const u of bundle.users) {
    const k = normNama(u.username);
    if (k) userByUsername.set(k, u);
  }

  const acaraMap = new Map(bundle.absensiAcara.map((a) => [a.id, a]));
  const myIdSet = new Set(bundle.myIdentities.map((n) => normNama(n)));
  const myUserNorm = normNama(userUsername);

  const rutinInWin = bundle.absensiRutin.filter((r) =>
    inWindow(r.tanggal, win),
  );
  const kegInWin = bundle.absensiKegiatan.filter((r) =>
    inWindow(r.tanggal, win),
  );
  const panInWin = bundle.absensiPanitia.filter((p) => {
    if (p.status === "belum") return false;
    const ac = acaraMap.get(p.acara_id);
    return inWindow(ac?.tanggal || null, win);
  });
  const agendaInWin = bundle.agenda.filter((a) =>
    inWindow(a.tanggal || a.created_at, win),
  );
  const notulensiInWin = bundle.notulensi.filter((n) =>
    inWindow(n.tanggal || n.created_at, win),
  );

  const hasAnyKontribusiOrg =
    agendaInWin.length > 0 || notulensiInWin.length > 0;

  const list: RaporMemberSummary[] = [];

  for (const [key, a] of rosterMap.entries()) {
    const aliases = new Set<string>([key]);
    const uKey = normNama(a.username);
    const matchedUser = uKey ? userByUsername.get(uKey) : undefined;
    if (matchedUser) {
      const uNama = normNama(matchedUser.nama);
      if (uNama) aliases.add(uNama);
    }

    const isSaya =
      Array.from(aliases).some((al) => myIdSet.has(al)) ||
      Boolean(myUserNorm && uKey && myUserNorm === uKey);

    // 1. Kehadiran Rutin
    const rCount = { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
    const riwayatAbsen: RaporRiwayatAbsenItem[] = [];
    for (const r of rutinInWin) {
      if (!aliases.has(normNama(r.nama))) continue;
      if (r.status === "hadir") rCount.hadir++;
      else if (r.status === "izin") rCount.izin++;
      else if (r.status === "sakit") rCount.sakit++;
      else rCount.alpha++;
      riwayatAbsen.push({
        id: `rutin-${r.id}`,
        jenis: "rutin",
        tanggal: String(r.tanggal || "").slice(0, 10),
        status: r.status,
        label: r.kegiatan || "Rapat / Presensi Rutin",
        alasan: r.alasan || "",
      });
    }
    const rutin = calcAbsenCount(rCount);

    // 2. Kegiatan & Panitia
    const kCount = { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
    for (const r of kegInWin) {
      if (!aliases.has(normNama(r.nama))) continue;
      if (r.status === "hadir") kCount.hadir++;
      else if (r.status === "izin") kCount.izin++;
      else if (r.status === "sakit") kCount.sakit++;
      else kCount.alpha++;
      riwayatAbsen.push({
        id: `keg-${r.id}`,
        jenis: "kegiatan",
        tanggal: String(r.tanggal || "").slice(0, 10),
        status: r.status,
        label: r.kegiatan || "Kegiatan OSIS",
        alasan: r.alasan || "",
      });
    }
    for (const p of panInWin) {
      if (!aliases.has(normNama(p.nama))) continue;
      const ac = acaraMap.get(p.acara_id);
      if (p.status === "hadir") kCount.hadir++;
      else if (p.status === "izin") kCount.izin++;
      else if (p.status === "sakit") kCount.sakit++;
      else kCount.alpha++;
      riwayatAbsen.push({
        id: `pan-${p.id}`,
        jenis: "panitia",
        tanggal: String(ac?.tanggal || "").slice(0, 10),
        status: p.status,
        label: ac?.nama_acara
          ? `Panitia: ${ac.nama_acara}`
          : "Kepanitiaan OSIS",
        alasan: p.alasan || "",
      });
    }
    const kegiatan = calcAbsenCount(kCount);

    riwayatAbsen.sort((x, y) => y.tanggal.localeCompare(x.tanggal));

    // 3. Kepatuhan Uang Kas (global FIFO sampai minggu berjalan)
    let kasProg: UangKasProgres | null = null;
    let kasSkor: number | null = null;
    if (bundle.hasUangKas && bundle.uangKasConfig) {
      kasProg = hitungProgres(
        a.nama,
        bundle.uangKasConfig,
        bundle.uangKasSetoran,
      );
      if (kasProg.aktifKini > 0) {
        kasSkor = kasProg.persen;
      }
    }

    // 4. Kontribusi Agenda & Notulensi
    const riwayatKontribusi: RaporRiwayatKontribusiItem[] = [];
    let agendaCount = 0;
    for (const ag of agendaInWin) {
      if (!matchNameField(ag.pengunggah, aliases)) continue;
      agendaCount++;
      riwayatKontribusi.push({
        id: `ag-${ag.id}`,
        jenis: "agenda",
        tanggal: String(ag.tanggal || ag.created_at || "").slice(0, 10),
        judul: ag.judul || "Agenda",
        peran: "Pengunggah",
      });
    }

    let notulensiCount = 0;
    for (const nt of notulensiInWin) {
      const asPengunggah = matchNameField(nt.pengunggah, aliases);
      const asNotulis = matchNameField(nt.notulis, aliases);
      const asPimpinan = matchNameField(nt.pimpinan, aliases);
      if (!asPengunggah && !asNotulis && !asPimpinan) continue;
      notulensiCount++;
      const peranList: string[] = [];
      if (asPimpinan) peranList.push("Pimpinan");
      if (asNotulis) peranList.push("Notulis");
      if (asPengunggah && peranList.length === 0) peranList.push("Pengunggah");
      riwayatKontribusi.push({
        id: `nt-${nt.id}`,
        jenis: "notulensi",
        tanggal: String(nt.tanggal || nt.created_at || "").slice(0, 10),
        judul: nt.judul || "Notulensi Rapat",
        peran: peranList.join(" · "),
      });
    }
    riwayatKontribusi.sort((x, y) => y.tanggal.localeCompare(x.tanggal));

    const kontribusiTotal = agendaCount + notulensiCount;
    const kontribusiSkor = hasAnyKontribusiOrg
      ? skorKontribusi(kontribusiTotal)
      : null;

    // Skor gabungan adaptif (redistribusi bobot otomatis hanya pilar yang ada datanya)
    let weightedSum = 0;
    let totalWeight = 0;
    if (rutin.skor !== null) {
      weightedSum += rutin.skor * RAPOR_WEIGHTS.rutin;
      totalWeight += RAPOR_WEIGHTS.rutin;
    }
    if (kegiatan.skor !== null) {
      weightedSum += kegiatan.skor * RAPOR_WEIGHTS.kegiatan;
      totalWeight += RAPOR_WEIGHTS.kegiatan;
    }
    if (kasSkor !== null) {
      weightedSum += kasSkor * RAPOR_WEIGHTS.kas;
      totalWeight += RAPOR_WEIGHTS.kas;
    }
    if (kontribusiSkor !== null) {
      weightedSum += kontribusiSkor * RAPOR_WEIGHTS.kontribusi;
      totalWeight += RAPOR_WEIGHTS.kontribusi;
    }

    const skor =
      totalWeight > 0 ? Math.round(weightedSum / totalWeight) : null;

    const status: RaporStatus =
      skor === null
        ? "kosong"
        : skor >= activeThresholds.minAktif
          ? "aktif"
          : skor >= activeThresholds.minCukup
            ? "cukup"
            : "perhatian";

    // Catatan pembinaan otomatis
    const catatan: RaporCatatanItem[] = [];
    if (rutin.alpha >= 2) {
      catatan.push({
        tone: "red",
        teks: `Alpha rutin ${rutin.alpha}×`,
      });
    }
    if (kegiatan.alpha >= 2) {
      catatan.push({
        tone: "red",
        teks: `Alpha kegiatan/panitia ${kegiatan.alpha}×`,
      });
    }
    if (kasProg && kasProg.tunggakanMinggu >= 3) {
      catatan.push({
        tone: "amber",
        teks: `Tunggakan kas ${kasProg.tunggakanMinggu} minggu (${formatRupiah(kasProg.tunggakanRp)})`,
      });
    }
    if (rutin.total >= 3 && (rutin.hadirPct ?? 0) >= 90) {
      catatan.push({
        tone: "green",
        teks: `Kehadiran rutin sangat konsisten (${rutin.hadirPct}%)`,
      });
    }
    if (
      kasProg &&
      kasProg.aktifKini > 0 &&
      (kasProg.statusRingkas === "lunas" || kasProg.statusRingkas === "dimuka")
    ) {
      catatan.push({
        tone: "green",
        teks: "Uang kas lancar",
      });
    }
    if (kontribusiTotal >= 3) {
      catatan.push({
        tone: "green",
        teks: `Aktif dokumentasi (${kontribusiTotal} agenda/notulensi)`,
      });
    }

    list.push({
      key,
      nama: a.nama,
      username: a.username || matchedUser?.username || "",
      jabatan: a.jabatan || matchedUser?.jabatan || "Pengurus OSIS",
      kelas: a.kelas || "-",
      tahun: Number(a.tahun || 0),
      foto: matchedUser?.foto || null,
      isSaya,
      rutin,
      kegiatan,
      kasProg,
      kasSkor,
      agendaCount,
      notulensiCount,
      kontribusiTotal,
      kontribusiSkor,
      skor,
      status,
      catatan,
      riwayatAbsen: riwayatAbsen.slice(0, 30),
      riwayatKontribusi: riwayatKontribusi.slice(0, 15),
    });
  }

  list.sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  return { list, window: win, hasAnyKontribusiOrg, tahunOptions };
}

export function sortRaporMembers(
  list: RaporMemberSummary[],
  sortBy: RaporSortMode,
): RaporMemberSummary[] {
  const arr = [...list];
  switch (sortBy) {
    case "perhatian":
      return arr.sort((a, b) => {
        const sA = a.skor ?? 999;
        const sB = b.skor ?? 999;
        if (sA !== sB) return sA - sB;
        const alA = a.rutin.alpha + a.kegiatan.alpha;
        const alB = b.rutin.alpha + b.kegiatan.alpha;
        if (alA !== alB) return alB - alA;
        return a.nama.localeCompare(b.nama, "id");
      });
    case "skor_desc":
      return arr.sort((a, b) => {
        const sA = a.skor ?? -1;
        const sB = b.skor ?? -1;
        if (sA !== sB) return sB - sA;
        return a.nama.localeCompare(b.nama, "id");
      });
    case "hadir_asc":
      return arr.sort((a, b) => {
        const hA = a.rutin.hadirPct ?? 999;
        const hB = b.rutin.hadirPct ?? 999;
        if (hA !== hB) return hA - hB;
        return a.nama.localeCompare(b.nama, "id");
      });
    case "kas_asc":
      return arr.sort((a, b) => {
        const kA = a.kasSkor ?? 999;
        const kB = b.kasSkor ?? 999;
        if (kA !== kB) return kA - kB;
        return a.nama.localeCompare(b.nama, "id");
      });
    case "nama":
    default:
      return arr.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }
}

export function computeRaporGlobalStats(
  list: RaporMemberSummary[],
): RaporGlobalStats {
  const total = list.length;
  let aktif = 0;
  let cukup = 0;
  let perhatian = 0;
  let kosong = 0;

  let skorSum = 0;
  let skorN = 0;
  let hadirSum = 0;
  let hadirN = 0;
  let kasSum = 0;
  let kasN = 0;

  for (const m of list) {
    if (m.status === "aktif") aktif++;
    else if (m.status === "cukup") cukup++;
    else if (m.status === "perhatian") perhatian++;
    else kosong++;

    if (m.skor !== null) {
      skorSum += m.skor;
      skorN++;
    }
    if (m.rutin.hadirPct !== null) {
      hadirSum += m.rutin.hadirPct;
      hadirN++;
    }
    if (m.kasSkor !== null) {
      kasSum += m.kasSkor;
      kasN++;
    }
  }

  const perluPerhatianList = [...list]
    .filter(
      (m) =>
        m.status === "perhatian" ||
        m.rutin.alpha >= 2 ||
        m.kegiatan.alpha >= 2 ||
        (m.kasProg?.tunggakanMinggu ?? 0) >= 3,
    )
    .sort((a, b) => {
      const sA = a.skor ?? 999;
      const sB = b.skor ?? 999;
      if (sA !== sB) return sA - sB;
      return (
        b.rutin.alpha +
        b.kegiatan.alpha -
        (a.rutin.alpha + a.kegiatan.alpha)
      );
    })
    .slice(0, 6);

  return {
    total,
    dinilai: skorN,
    aktif,
    cukup,
    perhatian,
    kosong,
    avgSkor: skorN > 0 ? Math.round(skorSum / skorN) : null,
    avgHadirRutin: hadirN > 0 ? Math.round(hadirSum / hadirN) : null,
    avgKasPersen: kasN > 0 ? Math.round(kasSum / kasN) : null,
    perluPerhatianList,
  };
}
