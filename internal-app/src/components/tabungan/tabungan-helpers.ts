import type { AnggotaRow } from "@/api/anggota";
import { parseRupiahInput } from "@/api/keuangan";
import {
  isTabunganKeluar,
  nilaiTabungan,
  type PeriodeOption,
  type TabunganJenis,
  type TabunganRow,
} from "@/api/tabungan";
import { normNama } from "@/api/uang-kas";

export type StatusFilter = "" | "belum" | "lunas";
export type SortMode = "nama" | "saldo" | "belum";

export const DEFAULT_HARI_LIMIT = 5;

export interface TabunganRingkasBulan {
  ym: string;
  masuk: number;
  keluar: number;
  n: number;
  penabung: number;
}

export interface TabunganFormState {
  jenis: TabunganJenis;
  nama: string;
  tanggal: string;
  nominalRaw: string;
}

export interface TabunganStats {
  penabung: number;
  totalSaldo: number;
  totalMasuk: number;
  totalKeluar: number;
  sudah: number;
  belum: number;
  pctCek: number;
  totalBulan: number;
  totalMinggu: number;
  totalHarian: number;
  rataRata: number;
}

export interface TabunganFormSaldoInfo {
  nominal: number;
  saldoTanpaEdit: number;
  saldoSetelah: number;
  saldoAsalSetelah: number;
  saldoKurang: boolean;
}

export interface PickerRosterGroup {
  tahun: string;
  names: string[];
}

export function hariIni(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fmtTanggalPendek(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  const d = new Date(ymd.slice(0, 10) + "T00:00:00");
  if (Number.isNaN(d.getTime())) return ymd;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function fmtTanggalHari(ymd: string): string {
  if (!ymd || ymd === "tanpa-tanggal") return "Tanpa tanggal";
  const d = new Date(ymd.slice(0, 10) + "T00:00:00");
  if (Number.isNaN(d.getTime())) return ymd;
  try {
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return fmtTanggalPendek(ymd);
  }
}

export function fmtTanggalWaktu(ts: string | null | undefined): string {
  if (!ts) return "-";
  try {
    return new Date(ts).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

export function computeTabunganStats(rowsLingkup: TabunganRow[]): TabunganStats {
  const orangSet = new Set(
    rowsLingkup.map((r) => normNama(r.nama)).filter(Boolean),
  );
  const penabung = orangSet.size;
  const totalSaldo = rowsLingkup.reduce((a, r) => a + nilaiTabungan(r), 0);
  const totalMasuk = rowsLingkup.reduce(
    (a, r) => a + (!isTabunganKeluar(r) ? Number(r.nominal) || 0 : 0),
    0,
  );
  const totalKeluar = rowsLingkup.reduce(
    (a, r) => a + (isTabunganKeluar(r) ? Number(r.nominal) || 0 : 0),
    0,
  );
  const sudah = rowsLingkup.filter((r) => Boolean(r.cek)).length;
  const belum = rowsLingkup.length - sudah;
  const pctCek = rowsLingkup.length
    ? Math.round((sudah / rowsLingkup.length) * 100)
    : 0;

  // Period breakdown: hari ini, minggu ini (Senin–Minggu), bulan ini
  const now = new Date();
  const p2 = (x: number) => String(x).padStart(2, "0");
  const keStr = (d: Date) =>
    `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const mundur = (now.getDay() + 6) % 7;
  const senin = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - mundur,
  );
  const minggu = new Date(
    senin.getFullYear(),
    senin.getMonth(),
    senin.getDate() + 6,
  );
  const strSenin = keStr(senin);
  const strMinggu = keStr(minggu);
  const strHariIni = keStr(now);
  const blnIni = strHariIni.slice(0, 7);

  let totalBulan = 0;
  let totalMinggu = 0;
  let totalHarian = 0;
  for (const r of rowsLingkup) {
    const t = String(r.tanggal || "").slice(0, 10);
    const val = nilaiTabungan(r);
    if (t.slice(0, 7) === blnIni) totalBulan += val;
    if (t >= strSenin && t <= strMinggu) totalMinggu += val;
    if (t === strHariIni) totalHarian += val;
  }

  return {
    penabung,
    totalSaldo,
    totalMasuk,
    totalKeluar,
    sudah,
    belum,
    pctCek,
    totalBulan,
    totalMinggu,
    totalHarian,
    rataRata: penabung > 0 ? Math.round(totalSaldo / penabung) : 0,
  };
}

export function computeTabunganPerBulan(
  rowsLingkup: TabunganRow[],
): TabunganRingkasBulan[] {
  const map = new Map<
    string,
    { ym: string; masuk: number; keluar: number; n: number; orang: Set<string> }
  >();

  for (const r of rowsLingkup) {
    const ym = String(r.tanggal || "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) continue;
    let b = map.get(ym);
    if (!b) {
      b = { ym, masuk: 0, keluar: 0, n: 0, orang: new Set<string>() };
      map.set(ym, b);
    }
    const nom = Math.abs(Number(r.nominal) || 0);
    if (isTabunganKeluar(r)) b.keluar += nom;
    else b.masuk += nom;
    b.n += 1;
    const nm = normNama(r.nama);
    if (nm) b.orang.add(nm);
  }

  return [...map.values()]
    .map((b) => ({
      ym: b.ym,
      masuk: b.masuk,
      keluar: b.keluar,
      n: b.n,
      penabung: b.orang.size,
    }))
    .sort((a, b) => b.ym.localeCompare(a.ym))
    .slice(0, 6);
}

export function buildPickerRosterByYear(
  anggotaData: AnggotaRow[] | undefined,
  periodeData: PeriodeOption[] | undefined,
  namaSearch: string,
): PickerRosterGroup[] {
  const raw = (anggotaData || []).filter((a) =>
    Boolean(String(a.nama || "").trim()),
  );
  const aktifTahuns = (periodeData || [])
    .filter((p) => p.aktif)
    .map((p) => parseInt(String(p.tahun), 10))
    .filter(Number.isFinite);

  let scoped = raw;
  if (aktifTahuns.length > 0) {
    const cocok = raw.filter((a) =>
      aktifTahuns.includes(parseInt(String(a.tahun), 10)),
    );
    if (cocok.length > 0) scoped = cocok;
  } else {
    const thns = [
      ...new Set(
        raw.map((a) => parseInt(String(a.tahun), 10)).filter(Number.isFinite),
      ),
    ].sort((a, b) => b - a);
    if (thns.length > 0) {
      scoped = raw.filter((a) => parseInt(String(a.tahun), 10) === thns[0]);
    }
  }

  const seen = new Set<string>();
  const items: Array<{ nama: string; tahun: number | null }> = [];
  for (const a of scoped) {
    const nama = String(a.nama).trim();
    const t = parseInt(String(a.tahun), 10);
    const key = `${Number.isFinite(t) ? t : "?"}|${nama.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ nama, tahun: Number.isFinite(t) ? t : null });
  }

  const toks = normNama(namaSearch).split(/\s+/).filter(Boolean);
  const matched = items.filter((o) => {
    if (!toks.length) return true;
    const lower = normNama(o.nama);
    return toks.every((k) => lower.includes(k));
  });

  const map = new Map<string, string[]>();
  for (const o of matched) {
    const key = o.tahun != null ? String(o.tahun) : "Tanpa tahun";
    let arr = map.get(key);
    if (!arr) {
      arr = [];
      map.set(key, arr);
    }
    arr.push(o.nama);
  }

  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([tahun, names]) => ({
      tahun,
      names: names.sort((a, b) => a.localeCompare(b, "id")),
    }));
}

export function computeFormSaldoInfo(
  rowsAll: TabunganRow[],
  form: TabunganFormState,
  editingRow: TabunganRow | null,
): TabunganFormSaldoInfo {
  const targetKey = normNama(form.nama);
  const nominal = parseRupiahInput(form.nominalRaw);
  let saldoTanpaEdit = 0;
  if (targetKey) {
    for (const r of rowsAll) {
      if (editingRow && r.id === editingRow.id) continue;
      if (normNama(r.nama) === targetKey) {
        saldoTanpaEdit += nilaiTabungan(r);
      }
    }
  }
  const delta = form.jenis === "keluar" ? -nominal : nominal;
  const saldoSetelah = saldoTanpaEdit + delta;

  let saldoAsalSetelah = 0;
  const asalKey = editingRow ? normNama(editingRow.nama) : "";
  if (editingRow && asalKey && asalKey !== targetKey) {
    for (const r of rowsAll) {
      if (r.id === editingRow.id) continue;
      if (normNama(r.nama) === asalKey) {
        saldoAsalSetelah += nilaiTabungan(r);
      }
    }
  }

  const saldoKurang =
    Boolean(targetKey) && (saldoSetelah < 0 || saldoAsalSetelah < 0);

  return {
    nominal,
    saldoTanpaEdit,
    saldoSetelah,
    saldoAsalSetelah,
    saldoKurang,
  };
}
