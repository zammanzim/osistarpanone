import type { DashboardBundle } from "@/api/dashboard";
import type { ProgramRow } from "@/api/kalender";
import { hitungProgres, normNama, type UangKasProgres } from "@/api/uang-kas";
import type { OsisAkses } from "@/types/auth";
import { shiftYmd } from "./dashboard-helpers";

export interface KalenderBannerItem {
  id: string;
  to: string;
  judul: string;
  mulai: string;
  akhir: string;
  jam: string;
  sekbid: string;
  lokasi: string;
}

export interface KalenderBannerData {
  hariIni: KalenderBannerItem[];
  mendatang: KalenderBannerItem[];
  hariIniTotal: number;
  mendatang7Total: number;
}

export interface TabunganStats {
  saldo: number;
  nSetor: number;
  nTarik: number;
  sudahCek: number;
  belumCek: number;
  tercekPct: number;
  bulanMasuk: number;
  penabungCount: number;
  totalRows: number;
}

export interface UangKasPribadiStats {
  totalSetor: number;
  nSetor: number;
  bulanIni: number;
  prog: UangKasProgres | null;
  inRoster: boolean;
}

export interface UangKasGlobalStats {
  hasKasRingkas: boolean;
  saldoOsis: number;
  masukOsis: number;
  keluarOsis: number;
  nTransaksi: number;
  rasioSisaPct: number;
  totalIuran: number;
}

export interface AgendaPribadiStats {
  total: number;
  bulanIni: number;
  ag30: number;
  hariAktif30: number;
  hariAktifTotal: number;
  targetHari30: number;
  rajinPct: number;
  rataPerHari: number;
  counts30: Record<string, number>;
}

export interface AgendaGlobalStats {
  total: number;
  bulanIni: number;
  ag30: number;
  hariAktif30: number;
  rajinPct: number;
  rataPerHari: number;
  nSekbid: number;
  nOrang: number;
  counts30: Record<string, number>;
}

export interface AbsensiPribadiStats {
  nHadir: number;
  nIzin: number;
  nSakit: number;
  nAlpha: number;
  pct: number;
}

export interface AbsensiGlobalStats {
  rosterCount: number;
  nHadir: number;
  nIzin: number;
  nSakit: number;
  nAlpha: number;
  pct: number;
}

export interface ProkerItemView extends ProgramRow {
  isPj: boolean;
  sekbidNama: string;
}

export interface ProkerStats {
  total: number;
  berjalan: number;
  selesai: number;
  rencana: number;
  avgProgress: number;
  items: ProkerItemView[];
}

export interface DashboardStats {
  tabungan: {
    pribadi: TabunganStats;
    global: TabunganStats;
  };
  uangKas: {
    hasConfig: boolean;
    pribadi: UangKasPribadiStats;
    global: UangKasGlobalStats;
  };
  agenda: {
    pribadi: AgendaPribadiStats;
    global: AgendaGlobalStats;
  };
  absensi: {
    totalHari: number;
    pribadi: AbsensiPribadiStats;
    global: AbsensiGlobalStats;
  };
  proker: {
    namaSekbidSaya: string;
    hasSekbid: boolean;
    sekbid: ProkerStats;
    global: ProkerStats;
  };
}

export function computeKalenderBanner(params: {
  data: DashboardBundle | undefined;
  akses: OsisAkses | null;
  isSuper: boolean;
  isLintasAngkatan: boolean;
  bisa: (halaman: string) => boolean;
  userJabatan: string | null | undefined;
  sekbidMap: Record<string, string>;
  today: string;
  besok: string;
  batas7: string;
}): KalenderBannerData {
  const {
    data,
    akses,
    isSuper,
    isLintasAngkatan,
    bisa,
    userJabatan,
    sekbidMap,
    today,
    besok,
    batas7,
  } = params;

  const sidSaya = akses?.sekbid_id || null;
  const isBph =
    isSuper ||
    isLintasAngkatan ||
    bisa("kalender") ||
    /^(ketua|wakil|sekretaris|bendahara|humas|pembina)\b/i.test(
      String(userJabatan || ""),
    );

  const relevant = (sbId: number | null) => {
    if (isBph || !sidSaya || !sbId) return true;
    return Number(sbId) === Number(sidSaya);
  };

  const items: KalenderBannerItem[] = [];

  for (const k of data?.kalender || []) {
    if (k.selesai || !relevant(k.sekbid_id)) continue;
    const m = String(k.tanggal || "").slice(0, 10);
    if (!m) continue;
    const sRaw = k.tgl_selesai ? String(k.tgl_selesai).slice(0, 10) : "";
    items.push({
      id: `k-${k.id}`,
      to: `/kalender/jadwal/${k.id}`,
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
      to: `/kalender/tanggal/${m}`,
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
}

export function computeDashboardStats(params: {
  data: DashboardBundle | undefined;
  userNama: string | null | undefined;
  sekbidId: number | null | undefined;
  sekbidNama: string | null | undefined;
  angkatanTahun: number | null | undefined;
  sekbidMap: Record<string, string>;
  today: string;
}): DashboardStats {
  const {
    data,
    userNama,
    sekbidId,
    sekbidNama,
    angkatanTahun,
    sekbidMap,
    today,
  } = params;

  const names = new Set<string>();
  for (const idn of data?.namaSayaIdentities || []) {
    const k = normNama(idn);
    if (k) names.add(k);
  }
  const selfNorm = normNama(userNama);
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
    angkatanTahun && rosterYears.includes(angkatanTahun)
      ? angkatanTahun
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
  const calcTab = (rows: typeof tabAll): TabunganStats => {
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

  let kasProgPribadi: UangKasProgres | null = null;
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
      userNama ||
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

  const ag30SayaCounts: Record<string, number> = {};
  for (const r of ag30SayaRows) {
    const ymd = String(r.tanggal || r.created_at || "").slice(0, 10);
    if (ymd) ag30SayaCounts[ymd] = (ag30SayaCounts[ymd] || 0) + 1;
  }

  const ag30GlobalDates = data?.agendaGlobal30Dates || [];
  const ag30GlobalCounts: Record<string, number> = {};
  for (const ymd of ag30GlobalDates) {
    if (ymd) ag30GlobalCounts[ymd] = (ag30GlobalCounts[ymd] || 0) + 1;
  }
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
  const sidSaya = sekbidId || null;
  const namaSekbidSaya = sidSaya
    ? sekbidMap[String(sidSaya)] || sekbidNama || ""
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
  const buildProkerStats = (list: typeof allProg): ProkerStats => {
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
                acc + Math.min(100, Math.max(0, Number(p.progress) || 0)),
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
        counts30: ag30SayaCounts,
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
        counts30: ag30GlobalCounts,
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
}
