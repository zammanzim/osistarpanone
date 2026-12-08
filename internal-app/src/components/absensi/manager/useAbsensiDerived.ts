import * as React from "react";
import {
  cocokQuery,
  fmtTanggalPendek,
  normText,
  type AbsensiRow,
} from "@/api/absensi";
import type {
  AbsensiViewTab,
  DateRailItem,
  HadirGroupItem,
  MemberStatItem,
  RekapSortMode,
  RosterPerson,
  StatsHadir,
  StatsTidakHadir,
  TopPersonItem,
} from "./absensi-manager-helpers";

export interface UseAbsensiDerivedParams {
  cacheAktif: AbsensiRow[];
  rosterFokus: RosterPerson[];
  tahunFokus: number | null;
  viewTab: AbsensiViewTab;
  q: string;
  filterTanggal: string;
  filterStatus: string;
  rekapSort: RekapSortMode;
  cocokFokus: (nama: string, strict?: boolean) => boolean;
  hadirTanggal: (tanggal: string) => { daftar: string[]; otomatis: boolean };
}

export function useAbsensiDerived({
  cacheAktif,
  rosterFokus,
  tahunFokus,
  viewTab,
  q,
  filterTanggal,
  filterStatus,
  rekapSort,
  cocokFokus,
  hadirTanggal,
}: UseAbsensiDerivedParams) {
  // 1. Date Rail items
  const dateRail = React.useMemo<DateRailItem[]>(() => {
    const perTgl = new Map<
      string,
      { keg: string; tk: number; hTersimpan: number }
    >();
    for (const r of cacheAktif) {
      if (!r.tanggal) continue;
      const isH = r.status === "hadir";
      if (!cocokFokus(r.nama, isH)) continue;
      const t = String(r.tanggal);
      const info = perTgl.get(t) || { keg: "", tk: 0, hTersimpan: 0 };
      if (!info.keg && String(r.kegiatan || "").trim()) {
        info.keg = String(r.kegiatan).trim();
      }
      if (isH) info.hTersimpan += 1;
      else info.tk += 1;
      perTgl.set(t, info);
    }
    return [...perTgl.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([tanggal, info]) => {
        let badge = "";
        if (viewTab === "hadir") {
          const h = hadirTanggal(tanggal);
          const jmlH = h.daftar.filter((n) =>
            cocokFokus(n, !h.otomatis),
          ).length;
          badge = `${jmlH} H`;
        } else {
          badge = info.tk > 0 ? `${info.tk} TK` : `${info.hTersimpan} H`;
        }
        return { tanggal, keg: info.keg, badge };
      });
  }, [cacheAktif, cocokFokus, viewTab, hadirTanggal]);

  // 2. Tidak Hadir filtered data & stats
  const allTidakHadir = React.useMemo(
    () => cacheAktif.filter((r) => r.status !== "hadir" && cocokFokus(r.nama)),
    [cacheAktif, cocokFokus],
  );

  const filteredTidakHadir = React.useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return allTidakHadir.filter((r) => {
      if (filterStatus && r.status !== filterStatus) return false;
      if (filterTanggal && String(r.tanggal) !== String(filterTanggal)) {
        return false;
      }
      if (
        qLow &&
        !(
          String(r.nama || "")
            .toLowerCase()
            .includes(qLow) ||
          String(r.kegiatan || "")
            .toLowerCase()
            .includes(qLow)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [allTidakHadir, filterStatus, filterTanggal, q]);

  const tidakHadirByMonth = React.useMemo(() => {
    const byDate = new Map<string, AbsensiRow[]>();
    for (const r of filteredTidakHadir) {
      const list = byDate.get(r.tanggal) || [];
      list.push(r);
      byDate.set(r.tanggal, list);
    }
    const dates = [...byDate.keys()].sort((a, b) => b.localeCompare(a));
    const byMonth = new Map<
      string,
      Array<{ tanggal: string; rows: AbsensiRow[] }>
    >();
    for (const t of dates) {
      const ym = t.slice(0, 7);
      const sortedRows = (byDate.get(t) || [])
        .slice()
        .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
      const list = byMonth.get(ym) || [];
      list.push({ tanggal: t, rows: sortedRows });
      byMonth.set(ym, list);
    }
    return [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredTidakHadir]);

  const statsTidakHadir = React.useMemo<StatsTidakHadir>(() => {
    let tTarget = filterTanggal;
    if (!tTarget && allTidakHadir.length > 0) {
      tTarget =
        allTidakHadir
          .map((r) => String(r.tanggal || ""))
          .filter(Boolean)
          .sort()
          .reverse()[0] || "";
    }
    const rowsTarget = tTarget
      ? allTidakHadir.filter((r) => String(r.tanggal) === tTarget)
      : [];
    const izin = rowsTarget.filter((r) => r.status === "izin").length;
    const sakit = rowsTarget.filter((r) => r.status === "sakit").length;
    const alpha = rowsTarget.filter((r) => r.status === "alpha").length;
    const hariUnik = new Set(
      allTidakHadir.map((r) => r.tanggal).filter(Boolean),
    ).size;
    return {
      izin,
      sakit,
      alpha,
      totalSesi: rowsTarget.length,
      totalCatatan: allTidakHadir.length,
      hariUnik,
      tglSub: tTarget ? fmtTanggalPendek(tTarget) : "belum ada sesi",
    };
  }, [allTidakHadir, filterTanggal]);

  // 3. Hadir data & stats
  const hadirGroups = React.useMemo<HadirGroupItem[]>(() => {
    const qLow = q.trim().toLowerCase();
    const tglSet = new Set<string>();
    for (const r of cacheAktif) {
      if (!r.tanggal) continue;
      if (!cocokFokus(r.nama, r.status === "hadir")) continue;
      if (filterTanggal && String(r.tanggal) !== String(filterTanggal)) {
        continue;
      }
      tglSet.add(String(r.tanggal));
    }

    const items: HadirGroupItem[] = [];

    for (const t of [...tglSet].sort((a, b) => b.localeCompare(a))) {
      const h = hadirTanggal(t);
      const hariRows = cacheAktif.filter((r) => String(r.tanggal) === t);
      const keg =
        hariRows.map((r) => String(r.kegiatan || "").trim()).find(Boolean) ||
        "";
      const tkCount = hariRows.filter(
        (r) => r.status !== "hadir" && cocokFokus(r.nama),
      ).length;
      const daftar = h.daftar.filter((n) => cocokFokus(n, !h.otomatis));
      if (
        qLow &&
        !(
          daftar.some((n) => n.toLowerCase().includes(qLow)) ||
          keg.toLowerCase().includes(qLow)
        )
      ) {
        continue;
      }
      items.push({ tanggal: t, daftar, otomatis: h.otomatis, keg, tkCount });
    }
    return items;
  }, [cacheAktif, cocokFokus, filterTanggal, hadirTanggal, q]);

  const hadirByMonth = React.useMemo(() => {
    const byMonth = new Map<string, HadirGroupItem[]>();
    for (const g of hadirGroups) {
      const ym = g.tanggal.slice(0, 7);
      const list = byMonth.get(ym) || [];
      list.push(g);
      byMonth.set(ym, list);
    }
    return [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [hadirGroups]);

  const statsHadir = React.useMemo<StatsHadir>(() => {
    const target = filterTanggal
      ? hadirGroups.find((g) => g.tanggal === filterTanggal) || null
      : hadirGroups[0] || null;
    const nHadir = target ? target.daftar.length : 0;
    const nTk = target ? target.tkCount : 0;
    const denom = nHadir + nTk;
    const pct = denom > 0 ? Math.round((nHadir / denom) * 100) : 0;
    const manualDays = hadirGroups.filter((g) => !g.otomatis).length;
    return {
      nHadir,
      nTk,
      pct,
      tglSub: target ? fmtTanggalPendek(target.tanggal) : "belum ada sesi",
      totalHari: hadirGroups.length,
      manualDays,
      rosterLen: rosterFokus.length,
      tahunLbl: tahunFokus ? `Periode ${tahunFokus}` : "periode aktif",
    };
  }, [hadirGroups, filterTanggal, rosterFokus.length, tahunFokus]);

  // 4. Top panel (ketidakhadiran or kehadiran teraktif)
  const topList = React.useMemo<TopPersonItem[]>(() => {
    if (viewTab === "tidak") {
      const rekap = new Map<
        string,
        {
          nama: string;
          izin: number;
          sakit: number;
          alpha: number;
          total: number;
        }
      >();
      for (const r of allTidakHadir) {
        const nama = String(r.nama || "").trim();
        const k = normText(nama);
        if (!k) continue;
        const cur = rekap.get(k) || {
          nama,
          izin: 0,
          sakit: 0,
          alpha: 0,
          total: 0,
        };
        if (r.status === "izin") cur.izin += 1;
        else if (r.status === "sakit") cur.sakit += 1;
        else if (r.status === "alpha") cur.alpha += 1;
        cur.total += 1;
        rekap.set(k, cur);
      }
      return [...rekap.values()]
        .sort(
          (a, b) =>
            b.total - a.total ||
            b.alpha - a.alpha ||
            a.nama.localeCompare(b.nama, "id"),
        )
        .slice(0, 6)
        .map((o) => ({
          nama: o.nama,
          sub:
            [
              o.alpha ? `${o.alpha}A` : "",
              o.izin ? `${o.izin}I` : "",
              o.sakit ? `${o.sakit}S` : "",
            ]
              .filter(Boolean)
              .join(" · ") || "-",
          badge: `${o.total}x`,
        }));
    }

    const tglSet = new Set<string>();
    for (const r of cacheAktif) {
      if (!r.tanggal) continue;
      if (!cocokFokus(r.nama, r.status === "hadir")) continue;
      tglSet.add(String(r.tanggal));
    }
    const hitung = new Map<string, { nama: string; total: number }>();
    for (const t of tglSet) {
      const h = hadirTanggal(t);
      const daftar = h.daftar.filter((n) => cocokFokus(n, !h.otomatis));
      const unikHari = new Set<string>();
      for (const n of daftar) {
        const k = normText(n);
        if (!k || unikHari.has(k)) continue;
        unikHari.add(k);
        const cur = hitung.get(k) || { nama: n, total: 0 };
        cur.total += 1;
        hitung.set(k, cur);
      }
    }
    return [...hitung.values()]
      .sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"))
      .slice(0, 6)
      .map((o) => ({
        nama: o.nama,
        sub: "tercatat hadir",
        badge: `${o.total} sesi`,
      }));
  }, [viewTab, allTidakHadir, cacheAktif, cocokFokus, hadirTanggal]);

  // 5. Rekap Per Member (tab "rekap")
  const memberStats = React.useMemo<{
    list: MemberStatItem[];
    totalSesi: number;
  }>(() => {
    const tglSet = new Set<string>();
    for (const r of cacheAktif) {
      if (!r.tanggal) continue;
      if (!cocokFokus(r.nama, r.status === "hadir")) continue;
      if (filterTanggal && String(r.tanggal) !== filterTanggal) continue;
      tglSet.add(String(r.tanggal));
    }
    const totalSesi = tglSet.size;

    const map = new Map<
      string,
      {
        nama: string;
        kelas: string;
        jabatan: string;
        hadir: number;
        izin: number;
        sakit: number;
        alpha: number;
      }
    >();

    for (const p of rosterFokus) {
      const k = normText(p.nama);
      if (!k || map.has(k)) continue;
      map.set(k, {
        nama: p.nama,
        kelas: p.kelas,
        jabatan: p.jabatan,
        hadir: 0,
        izin: 0,
        sakit: 0,
        alpha: 0,
      });
    }

    for (const t of tglSet) {
      const hariRows = cacheAktif.filter((r) => String(r.tanggal) === t);
      const tkByNama = new Set<string>();
      for (const r of hariRows) {
        if (r.status === "hadir") continue;
        if (!cocokFokus(r.nama, false)) continue;
        const k = normText(r.nama);
        if (!k) continue;
        tkByNama.add(k);
        const cur = map.get(k) || {
          nama: r.nama,
          kelas: "",
          jabatan: "",
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
        };
        if (r.status === "izin") cur.izin += 1;
        else if (r.status === "sakit") cur.sakit += 1;
        else if (r.status === "alpha") cur.alpha += 1;
        map.set(k, cur);
      }

      const h = hadirTanggal(t);
      const daftarHadir = h.daftar.filter((n) => cocokFokus(n, !h.otomatis));
      const seenH = new Set<string>();
      for (const n of daftarHadir) {
        const k = normText(n);
        if (!k || seenH.has(k) || tkByNama.has(k)) continue;
        seenH.add(k);
        const cur = map.get(k) || {
          nama: n,
          kelas: "",
          jabatan: "",
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpha: 0,
        };
        cur.hadir += 1;
        map.set(k, cur);
      }
    }

    const qTrim = q.trim();
    const list: MemberStatItem[] = [...map.values()]
      .filter((m) =>
        qTrim ? cocokQuery(`${m.nama} ${m.kelas} ${m.jabatan}`, qTrim) : true,
      )
      .map((m) => {
        const tidak = m.izin + m.sakit + m.alpha;
        const denom = Math.max(totalSesi, m.hadir + tidak);
        const pct = denom > 0 ? Math.round((m.hadir / denom) * 100) : 0;
        return { ...m, tidak, totalSesi: denom, pct };
      });

    list.sort((a, b) => {
      if (rekapSort === "hadir-desc") {
        return (
          b.pct - a.pct ||
          b.hadir - a.hadir ||
          a.nama.localeCompare(b.nama, "id")
        );
      }
      if (rekapSort === "tidak-desc") {
        return (
          b.tidak - a.tidak ||
          b.alpha - a.alpha ||
          a.nama.localeCompare(b.nama, "id")
        );
      }
      return a.nama.localeCompare(b.nama, "id");
    });

    return { list, totalSesi };
  }, [
    cacheAktif,
    cocokFokus,
    filterTanggal,
    rosterFokus,
    hadirTanggal,
    q,
    rekapSort,
  ]);

  return {
    dateRail,
    allTidakHadir,
    filteredTidakHadir,
    tidakHadirByMonth,
    statsTidakHadir,
    hadirGroups,
    hadirByMonth,
    statsHadir,
    topList,
    memberStats,
  };
}
