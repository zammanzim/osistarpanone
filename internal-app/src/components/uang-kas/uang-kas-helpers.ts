import { parseRupiahInput } from "@/api/keuangan";
import {
  fmtBulanTahun,
  hariIniYmd,
  hitungProgres,
  normNama,
  seninDari,
  tambahHari,
  type StatusRingkas,
  type UangKasConfig,
  type UangKasMemberSummary,
  type UangKasProgres,
  type UangKasSetoranRow,
  type UangKasWeekItem,
} from "@/api/uang-kas";
import { formatRupiah } from "@/lib/utils";

export type StatusFilter = "semua" | StatusRingkas;
export type SortMode = "nama" | "tunggak" | "setor";
export type TarifScope = "minggu_ini" | "semua";

export interface UangKasStats {
  totalRp: number;
  mingguAktifKini: number;
  mingguLiburKini: number;
  lunasTotal: number;
  nunggakTotal: number;
  totalTunggakRp: number;
  pctLunas: number;
  counts: Record<StatusFilter, number>;
}

export interface SetorFormState {
  nama: string;
  tanggal: string;
  nominalRaw: string;
  catatan: string;
}

export type WeekWithKumKurang = UangKasWeekItem & { _kumKurang: number };

export interface QuickNominalChip {
  label: string;
  val: number;
  highlight?: boolean;
}

export interface FifoAutoPreview {
  nama: string;
  nom: number;
  baruLunas: UangKasWeekItem[];
  cicilBaru: UangKasWeekItem | null;
  sesudah: UangKasProgres;
}

export interface SkipMulaiOption {
  senin: string;
  nomor: number | string;
}

export interface SkipMulaiOptions {
  mIni: string;
  opsi: SkipMulaiOption[];
}

export function computeUangKasStats(
  setoran: UangKasSetoranRow[],
  cfg: UangKasConfig,
  membersAll: UangKasMemberSummary[],
): UangKasStats {
  const totalRp = setoran.reduce(
    (s, r) => s + (parseInt(String(r.nominal), 10) || 0),
    0,
  );
  const refWeeks = hitungProgres("__ref__", cfg, []).weeks;
  const mingguAktifKini = refWeeks.filter(
    (w) => w.status !== "libur" && !w.masaDepan,
  ).length;
  const mingguLiburKini = refWeeks.filter(
    (w) => w.status === "libur" && !w.masaDepan,
  ).length;

  const lunasTotal = membersAll.filter((o) => o.prog.tunggakanRp === 0).length;
  const nunggakTotal = membersAll.length - lunasTotal;
  const totalTunggakRp = membersAll.reduce(
    (s, o) => s + o.prog.tunggakanRp,
    0,
  );
  const pctLunas = membersAll.length
    ? Math.round((lunasTotal / membersAll.length) * 100)
    : 0;

  const counts: Record<StatusFilter, number> = {
    semua: membersAll.length,
    lunas: membersAll.filter((o) => o.prog.statusRingkas === "lunas").length,
    dimuka: membersAll.filter((o) => o.prog.statusRingkas === "dimuka").length,
    cicil: membersAll.filter((o) => o.prog.statusRingkas === "cicil").length,
    nunggak: membersAll.filter((o) => o.prog.statusRingkas === "nunggak")
      .length,
  };

  return {
    totalRp,
    mingguAktifKini,
    mingguLiburKini,
    lunasTotal,
    nunggakTotal,
    totalTunggakRp,
    pctLunas,
    counts,
  };
}

export interface UangKasRingkasBulan {
  ym: string;
  total: number;
  n: number;
  penyetor: number;
}

export interface UangKasMonthGroup {
  bulan: string;
  weeks: WeekWithKumKurang[];
  hasUnpaid: boolean;
  lunasCount: number;
  aktifCount: number;
}

/**
 * Warna progress bar 0–100%: merah -> orange -> kuning -> hijau -> biru.
 */
export function progressBarColorClass(persen: number): string {
  const p = Math.max(0, Math.min(100, Math.round(persen || 0)));
  if (p >= 100) return "bg-sky-500";
  if (p >= 75) return "bg-emerald-500";
  if (p >= 50) return "bg-amber-400";
  if (p >= 25) return "bg-orange-500";
  return "bg-red-500";
}

export function progressAvatarToneClass(persen: number): string {
  const p = Math.max(0, Math.min(100, Math.round(persen || 0)));
  if (p >= 100) return "bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200";
  if (p >= 75) return "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]";
  if (p >= 50) return "bg-[var(--yellow)] text-[var(--on-yellow)]";
  if (p >= 25) return "bg-orange-100 text-orange-900 dark:bg-orange-950/70 dark:text-orange-200";
  return "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]";
}

export function computeUangKasPerBulan(
  setoran: UangKasSetoranRow[],
): UangKasRingkasBulan[] {
  const map = new Map<
    string,
    { ym: string; total: number; n: number; penyetor: Set<string> }
  >();

  for (const r of setoran || []) {
    const ym = String(r.tanggal || "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) continue;
    let entry = map.get(ym);
    if (!entry) {
      entry = { ym, total: 0, n: 0, penyetor: new Set<string>() };
      map.set(ym, entry);
    }
    entry.total += parseInt(String(r.nominal), 10) || 0;
    entry.n += 1;
    const nm = normNama(r.nama);
    if (nm) entry.penyetor.add(nm);
  }

  return [...map.values()]
    .map((b) => ({
      ym: b.ym,
      total: b.total,
      n: b.n,
      penyetor: b.penyetor.size,
    }))
    .sort((a, b) => b.ym.localeCompare(a.ym))
    .slice(0, 6);
}

export function groupWeeksByMonth(
  prog: UangKasProgres | null,
): UangKasMonthGroup[] {
  if (!prog) return [];
  // Hitung kumulatif kurang secara kronologis (FIFO terlama -> terbaru) terlebih dulu
  let kumKurang = 0;
  const enriched: WeekWithKumKurang[] = prog.weeks.map((w) => {
    if (w.status !== "libur" && w.status !== "skip" && w.kurang > 0) {
      kumKurang += w.kurang;
    }
    return { ...w, _kumKurang: kumKurang };
  });

  // Kelompokkan per bulan (terbaru di atas, minggu terbaru di dalam bulan juga di atas)
  const map = new Map<string, WeekWithKumKurang[]>();
  for (const w of enriched) {
    const key = fmtBulanTahun(w.senin);
    let arr = map.get(key);
    if (!arr) {
      arr = [];
      map.set(key, arr);
    }
    arr.push(w);
  }

  return [...map.entries()]
    .reverse()
    .map(([bulan, list]) => {
      const weeks = [...list].reverse();
      const aktif = weeks.filter(
        (w) => w.status !== "libur" && w.status !== "skip",
      );
      const lunasCount = aktif.filter(
        (w) => w.status === "lunas" || w.status === "dimuka",
      ).length;
      const hasUnpaid = weeks.some(
        (w) => w.status === "belum" || w.status === "cicil",
      );
      return {
        bulan,
        weeks,
        hasUnpaid,
        lunasCount,
        aktifCount: aktif.length,
      };
    });
}

export function buildSkipMulaiOptions(
  cfg: UangKasConfig,
  draftSkipMulai: string,
): SkipMulaiOptions {
  const refWeeks = hitungProgres("__ref__", cfg, []).weeks.filter(
    (w) => w.status !== "libur",
  );
  const mIni = seninDari(hariIniYmd());
  const mingguDepan = tambahHari(mIni, 7);
  const list: SkipMulaiOption[] = refWeeks.map((w) => ({
    senin: w.senin,
    nomor: w.nomor ?? "?",
  }));
  if (!list.some((x) => x.senin === mingguDepan)) {
    list.push({ senin: mingguDepan, nomor: list.length + 1 });
  }
  if (draftSkipMulai && !list.some((x) => x.senin === draftSkipMulai)) {
    list.push({ senin: draftSkipMulai, nomor: "?" });
    list.sort((a, b) => a.senin.localeCompare(b.senin));
  }
  return { mIni, opsi: list.slice(1) };
}

export function buildQuickNominalChips(
  cfg: UangKasConfig,
  nama: string,
  baseSetoran: UangKasSetoranRow[],
): QuickNominalChip[] {
  const tarif = cfg.nominal_mingguan || 2000;
  const chips: QuickNominalChip[] = [
    { label: `1 mgg (${formatRupiah(tarif)})`, val: tarif },
    { label: `2 mgg (${formatRupiah(tarif * 2)})`, val: tarif * 2 },
    { label: `4 mgg (${formatRupiah(tarif * 4)})`, val: tarif * 4 },
  ];
  if (nama.trim()) {
    const prog = hitungProgres(nama, cfg, baseSetoran);
    if (
      prog.tunggakanRp > 0 &&
      !chips.some((c) => c.val === prog.tunggakanRp)
    ) {
      chips.push({
        label: `Lunasi semua (${formatRupiah(prog.tunggakanRp)})`,
        val: prog.tunggakanRp,
        highlight: true,
      });
    }
  }
  return chips;
}

export function computeFifoAutoPreview(
  namaRaw: string,
  nominalRaw: string,
  tanggal: string,
  cfg: UangKasConfig,
  baseSetoran: UangKasSetoranRow[],
): FifoAutoPreview | null {
  const nama = namaRaw.trim();
  const nom = parseRupiahInput(nominalRaw);
  if (!nama || nom <= 0) return null;

  const sebelum = hitungProgres(nama, cfg, baseSetoran);
  const fakeRow: UangKasSetoranRow = {
    id: -1,
    nama,
    tanggal: tanggal || hariIniYmd(),
    nominal: nom,
    catatan: null,
    created_by: null,
    pengunggah: null,
    created_at: "",
    updated_at: null,
  };
  const sesudah = hitungProgres(nama, cfg, [...baseSetoran, fakeRow]);

  const prevMap = new Map(sebelum.weeks.map((w) => [w.senin, w]));
  const baruLunas = sesudah.weeks.filter((w) => {
    if (w.status !== "lunas" && w.status !== "dimuka") return false;
    const p = prevMap.get(w.senin);
    return !p || (p.status !== "lunas" && p.status !== "dimuka");
  });
  const cicilBaru = sesudah.weeks.find((w) => w.status === "cicil") || null;

  return { nama, nom, baruLunas, cicilBaru, sesudah };
}

export function buildLiburGridWeeks(
  settingMulai: string,
  cfgTanggalMulai: string,
  draftLibur: string[],
): string[] {
  const mulai =
    seninDari(settingMulai) ||
    seninDari(cfgTanggalMulai) ||
    seninDari(hariIniYmd());
  const batas = tambahHari(seninDari(hariIniYmd()), 42);
  const set = new Set<string>();
  let cur = mulai;
  let guard = 0;
  while (guard < 120 && cur <= batas) {
    guard++;
    set.add(cur);
    cur = tambahHari(cur, 7);
  }
  for (const s of draftLibur) {
    if (s) set.add(s);
  }
  return [...set].sort();
}
