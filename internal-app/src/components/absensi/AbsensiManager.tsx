import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Award,
  BarChart3,
  Calendar,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Database,
  FileText,
  GraduationCap,
  Globe,
  Loader2,
  MailOpen,
  Megaphone,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCheck,
  UserPen,
  Users,
  UserX,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAnggotaList, type AnggotaRow } from "@/api/anggota";
import {
  cocokQuery,
  createAbsensi,
  deleteAbsensi,
  ekstrakKodeDb,
  fetchAbsensiConfig,
  fetchAbsensiList,
  fetchPeriodeList,
  fmtBulan,
  fmtTanggalPanjang,
  fmtTanggalPendek,
  fmtTanggalRail,
  hariIniIso,
  labelAbsensiStatus,
  normText,
  pesanDbAbsensi,
  saveAbsensiConfig,
  updateAbsensi,
  type AbsensiMode,
  type AbsensiRow,
  type AbsensiTidakHadirStatus,
} from "@/api/absensi";
import {
  AbsensiQrBanner,
  AbsensiQrPanel,
  type QrRosterCandidate,
  type QrTabId,
} from "@/components/absensi/AbsensiQrPanel";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import {
  OsisGoPill,
  OsisHero,
  OsisPanel,
  OsisStatCard,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RosterPerson {
  nama: string;
  tahun: number | null;
  kelas: string;
  jabatan: string;
  angkatan_id: number | null;
}

interface DraftTidakHadirRow {
  key: string;
  id: number | null;
  nama: string;
  status: AbsensiTidakHadirStatus;
  alasan: string;
}

interface SettingDraft {
  tahunList: number[];
  tahunAktif: number[];
  tahunDefault: number | null;
  periodeAktif: number[];
  addedYears: number[];
  showArsip: boolean;
}

function grupByTahun<T extends { tahun: number | null }>(
  list: T[],
): Array<[number | "?", T[]]> {
  const m = new Map<number | "?", T[]>();
  for (const item of list) {
    const k: number | "?" = item.tahun != null ? item.tahun : "?";
    const bucket = m.get(k);
    if (bucket) bucket.push(item);
    else m.set(k, [item]);
  }
  return [...m.entries()].sort(
    (a, b) =>
      (a[0] === "?" ? 9999 : a[0]) - (b[0] === "?" ? 9999 : b[0]),
  );
}

function labelTahun(t: number | "?"): string {
  return t === "?" ? "Tanpa tahun" : `Periode ${t}`;
}

function statusBadgeVariant(
  status: string,
): "green" | "yellow" | "secondary" | "default" {
  if (status === "hadir") return "green";
  if (status === "izin") return "yellow";
  if (status === "sakit") return "secondary";
  return "default";
}

export interface AbsensiManagerProps {
  mode: AbsensiMode;
}

export function AbsensiManager({ mode }: AbsensiManagerProps) {
  const queryClient = useQueryClient();
  const { user, angkatanAktif, angkatanAktifObj, angkatanList, bisa, butuh } =
    useAuth();

  const canManage = bisa("absensi");
  const isKegiatan = mode === "kegiatan";
  const pageTitle = isKegiatan ? "Absensi Kegiatan" : "Absensi Pengurus";
  const pageSub = isKegiatan
    ? "Pantau kehadiran kegiatan OSIS, izin, sakit, alpha, hingga Absen QR dinamis dengan draft terjadwal."
    : "Pantau kehadiran rapat, izin, sakit, alpha, hingga Absen QR dinamis dengan draft terjadwal.";
  const focusStorageKey = `${isKegiatan ? "absensi_kegiatan_tahun_fokus" : "absensi_tahun_fokus"}${angkatanAktif ? `_ang_${angkatanAktif}` : ""}`;
  const logAction = isKegiatan ? "simpan_absensi_kegiatan" : "simpan_absensi";

  // ================= QUERIES =================
  const {
    data: absensiRes,
    isLoading: loadingAbsensi,
    error: absensiError,
  } = useQuery({
    queryKey: ["absensi", mode],
    queryFn: () => fetchAbsensiList(mode, null),
  });

  const { data: anggotaAll = [], isFetched: rosterSiap } = useQuery({
    queryKey: ["anggota", "all"],
    queryFn: () => fetchAnggotaList(null),
  });

  const { data: periodeSemua = [] } = useQuery({
    queryKey: ["periode"],
    queryFn: fetchPeriodeList,
  });

  const { data: absConfig = null } = useQuery({
    queryKey: ["absensi-config", angkatanAktif ?? 0],
    queryFn: () => fetchAbsensiConfig(angkatanAktif),
  });

  const allRows = React.useMemo(
    () => absensiRes?.rows || [],
    [absensiRes?.rows],
  );
  const belumMigrasi = Boolean(absensiRes?.belumMigrasi);

  // ================= FILTER & TAB STATE =================
  const [viewTab, setViewTab] = React.useState<"tidak" | "hadir" | "rekap">(
    "tidak",
  );
  const [q, setQ] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState<string>("");
  const [filterTanggal, setFilterTanggal] = React.useState<string>("");
  const [rekapSort, setRekapSort] = React.useState<
    "nama" | "hadir-desc" | "tidak-desc"
  >("tidak-desc");
  const [selectedTahunFokus, setSelectedTahunFokus] = React.useState<
    number | null
  >(() => {
    try {
      const saved = parseInt(localStorage.getItem(focusStorageKey) || "", 10);
      return Number.isFinite(saved) ? saved : null;
    } catch {
      return null;
    }
  });

  // Reset stored focus when angkatan or mode changes
  React.useEffect(() => {
    try {
      const saved = parseInt(localStorage.getItem(focusStorageKey) || "", 10);
      setSelectedTahunFokus(Number.isFinite(saved) ? saved : null);
    } catch {
      setSelectedTahunFokus(null);
    }
  }, [focusStorageKey]);

  // ================= QR MODAL STATE =================
  const [qrOpen, setQrOpen] = React.useState(false);
  const [qrTab, setQrTab] = React.useState<QrTabId>("kelola");
  const [qrSesiId, setQrSesiId] = React.useState<number | null>(null);

  // ================= FORM KETIDAKHADIRAN MODAL STATE =================
  const [formOpen, setFormOpen] = React.useState(false);
  const [editTanggal, setEditTanggal] = React.useState<string | null>(null);
  const [tanggalDimuat, setTanggalDimuat] = React.useState<string | null>(null);
  const [formTanggal, setFormTanggal] = React.useState(() => hariIniIso());
  const [formKegiatan, setFormKegiatan] = React.useState("");
  const [formSearch, setFormSearch] = React.useState("");
  const [formRows, setFormRows] = React.useState<DraftTidakHadirRow[]>([]);
  const [savingForm, setSavingForm] = React.useState(false);
  const [confirmKosongkan, setConfirmKosongkan] = React.useState(false);

  // ================= SINGLE ROW EDIT & DELETE STATE =================
  const [singleEditRow, setSingleEditRow] = React.useState<AbsensiRow | null>(
    null,
  );
  const [singleEditState, setSingleEditState] = React.useState({
    tanggal: "",
    kegiatan: "",
    status: "izin" as AbsensiTidakHadirStatus,
    alasan: "",
  });
  const [savingSingle, setSavingSingle] = React.useState(false);
  const [deleteRowTarget, setDeleteRowTarget] =
    React.useState<AbsensiRow | null>(null);
  const [deleteDayTarget, setDeleteDayTarget] = React.useState<string | null>(
    null,
  );
  const [deletingBusy, setDeletingBusy] = React.useState(false);

  // ================= ABSEN LANGSUNG MODAL STATE =================
  const [langsungOpen, setLangsungOpen] = React.useState(false);
  const [langsungTanggal, setLangsungTanggal] = React.useState(() =>
    hariIniIso(),
  );
  const [langsungKegiatan, setLangsungKegiatan] = React.useState("");
  const [langsungSearch, setLangsungSearch] = React.useState("");
  const [langsungActiveIdx, setLangsungActiveIdx] = React.useState(0);
  const [langsungBusy, setLangsungBusy] = React.useState(false);
  const [confirmSelesaiLangsung, setConfirmSelesaiLangsung] =
    React.useState(false);
  const [selesaiProgress, setSelesaiProgress] = React.useState<string>("");

  // ================= SETTING TAHUN AKTIF MODAL STATE =================
  const [settingOpen, setSettingOpen] = React.useState(false);
  const [settingDraft, setSettingDraft] = React.useState<SettingDraft | null>(
    null,
  );
  const [settingAddInput, setSettingAddInput] = React.useState("");
  const [savingSetting, setSavingSetting] = React.useState(false);

  // ================= ROSTER & TAHUN AKTIF COMPUTATION =================
  const globalAktifYears = React.useMemo(
    () =>
      periodeSemua
        .filter((p) => p.aktif)
        .map((p) => p.tahun)
        .filter(Number.isFinite)
        .sort((a, b) => a - b),
    [periodeSemua],
  );

  const angkatanYears = React.useMemo(() => {
    const filtered = angkatanAktif
      ? anggotaAll.filter(
          (a) => !a.angkatan_id || Number(a.angkatan_id) === angkatanAktif,
        )
      : anggotaAll;
    const src = filtered.length > 0 ? filtered : anggotaAll;
    return [
      ...new Set(src.map((a) => Number(a.tahun)).filter(Number.isFinite)),
    ].sort((a, b) => a - b);
  }, [anggotaAll, angkatanAktif]);

  const tahunAngkatanIni = React.useMemo(() => {
    const t =
      angkatanAktifObj?.tahun != null ? Number(angkatanAktifObj.tahun) : NaN;
    return Number.isFinite(t) ? t : null;
  }, [angkatanAktifObj?.tahun]);

  const tahunAktifList = React.useMemo(() => {
    const cfgAktif = (absConfig?.tahun_aktif || []).filter(Number.isFinite);
    if (cfgAktif.length > 0) {
      return [...new Set(cfgAktif)].sort((a, b) => a - b);
    }
    if (angkatanYears.length > 0) {
      const cocok = angkatanYears.filter((y) => globalAktifYears.includes(y));
      return cocok.length > 0 ? cocok : angkatanYears;
    }
    if (tahunAngkatanIni != null) return [tahunAngkatanIni];
    return globalAktifYears;
  }, [absConfig?.tahun_aktif, angkatanYears, globalAktifYears, tahunAngkatanIni]);

  const tahunUtamaNonRoster = React.useMemo(() => {
    if (tahunAktifList.length === 0) return null;
    if (
      absConfig?.tahun_default != null &&
      tahunAktifList.includes(absConfig.tahun_default)
    ) {
      return absConfig.tahun_default;
    }
    if (
      tahunAngkatanIni != null &&
      tahunAktifList.includes(tahunAngkatanIni)
    ) {
      return tahunAngkatanIni;
    }
    return tahunAktifList[0];
  }, [tahunAktifList, absConfig?.tahun_default, tahunAngkatanIni]);

  const tahunFokus = React.useMemo(() => {
    if (tahunAktifList.length === 0) return null;
    if (
      selectedTahunFokus != null &&
      tahunAktifList.includes(selectedTahunFokus)
    ) {
      return selectedTahunFokus;
    }
    if (
      absConfig?.tahun_default != null &&
      tahunAktifList.includes(absConfig.tahun_default)
    ) {
      return absConfig.tahun_default;
    }
    if (
      tahunAngkatanIni != null &&
      tahunAktifList.includes(tahunAngkatanIni)
    ) {
      return tahunAngkatanIni;
    }
    return tahunAktifList[0];
  }, [
    tahunAktifList,
    selectedTahunFokus,
    absConfig?.tahun_default,
    tahunAngkatanIni,
  ]);

  function handleSelectTahunFokus(tahun: number) {
    setSelectedTahunFokus(tahun);
    try {
      localStorage.setItem(focusStorageKey, String(tahun));
    } catch {
      // Abaikan storage error
    }
  }

  // Roster bersih untuk tahun-tahun aktif
  const rosterAktifSemua = React.useMemo<RosterPerson[]>(() => {
    const bersih = anggotaAll.filter((a) => Boolean(String(a.nama || "").trim()));
    let pakai: AnggotaRow[];
    if (tahunAktifList.length > 0) {
      pakai = bersih.filter((a) => tahunAktifList.includes(Number(a.tahun)));
    } else {
      const thns = [
        ...new Set(bersih.map((a) => Number(a.tahun)).filter(Number.isFinite)),
      ].sort((a, b) => b - a);
      const top = thns[0] ?? null;
      pakai = top != null ? bersih.filter((a) => Number(a.tahun) === top) : bersih;
    }
    const seen = new Set<string>();
    const out: RosterPerson[] = [];
    for (const a of pakai) {
      const nama = String(a.nama).trim();
      const t = Number(a.tahun);
      const tahun = Number.isFinite(t) ? t : null;
      const key = `${tahun ?? "?"}|${normText(nama)}`;
      if (!nama || seen.has(key)) continue;
      seen.add(key);
      out.push({
        nama,
        tahun,
        kelas: String(a.kelas || "").trim(),
        jabatan: String(a.jabatan || "").trim(),
        angkatan_id: a.angkatan_id ?? null,
      });
    }
    out.sort(
      (x, y) =>
        (x.tahun ?? 9999) - (y.tahun ?? 9999) ||
        x.nama.localeCompare(y.nama, "id"),
    );
    return out;
  }, [anggotaAll, tahunAktifList]);

  const rosterCountPerTahun = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const p of rosterAktifSemua) {
      if (p.tahun != null) {
        map.set(p.tahun, (map.get(p.tahun) || 0) + 1);
      }
    }
    return map;
  }, [rosterAktifSemua]);

  const rosterFokus = React.useMemo(() => {
    if (tahunFokus == null) return rosterAktifSemua;
    return rosterAktifSemua.filter((p) => p.tahun === tahunFokus);
  }, [rosterAktifSemua, tahunFokus]);

  const petaTahun = React.useMemo(() => {
    const m = new Map<string, Set<number>>();
    for (const a of anggotaAll) {
      const k = normText(a.nama);
      if (!k) continue;
      const t = Number(a.tahun);
      if (!m.has(k)) m.set(k, new Set());
      if (Number.isFinite(t)) m.get(k)?.add(t);
    }
    return m;
  }, [anggotaAll]);

  const cocokFokus = React.useCallback(
    (nama: string, isHadirRow = false): boolean => {
      if (tahunFokus == null || !rosterSiap) return true;
      const set = petaTahun.get(normText(nama));
      if (set && set.size > 0) return set.has(tahunFokus);
      if (isHadirRow) return true;
      return tahunAktifList.length <= 1 || tahunFokus === tahunUtamaNonRoster;
    },
    [tahunFokus, rosterSiap, petaTahun, tahunAktifList.length, tahunUtamaNonRoster],
  );

  // Filter baris milik angkatan aktif atau angkatan yg tahunnya di tahunAktifList
  const cacheAktif = React.useMemo(() => {
    return allRows.filter((r) => {
      if (!r.angkatan_id || angkatanList.length === 0) return true;
      if (angkatanAktif && Number(r.angkatan_id) === Number(angkatanAktif)) {
        return true;
      }
      const ang = angkatanList.find(
        (a) => Number(a.id) === Number(r.angkatan_id),
      );
      if (!ang) return true;
      return ang.tahun != null && tahunAktifList.includes(Number(ang.tahun));
    });
  }, [allRows, angkatanList, angkatanAktif, tahunAktifList]);

  const angkatanIdUntukFokus = React.useMemo(() => {
    if (tahunFokus != null && angkatanList.length > 0) {
      const match = angkatanList.find((a) => Number(a.tahun) === tahunFokus);
      if (match?.id) return Number(match.id);
    }
    return angkatanAktif;
  }, [tahunFokus, angkatanList, angkatanAktif]);

  const angkatanIdUntuk = React.useCallback(
    (nama: string): number | null => {
      const k = normText(nama);
      if (k && anggotaAll.length > 0) {
        const exact =
          tahunFokus != null
            ? anggotaAll.find(
                (a) =>
                  normText(a.nama) === k &&
                  Number(a.tahun) === tahunFokus &&
                  a.angkatan_id,
              )
            : null;
        if (exact?.angkatan_id) return Number(exact.angkatan_id);
        const any = anggotaAll.find(
          (a) => normText(a.nama) === k && a.angkatan_id,
        );
        if (any?.angkatan_id) return Number(any.angkatan_id);
      }
      return angkatanIdUntukFokus;
    },
    [anggotaAll, tahunFokus, angkatanIdUntukFokus],
  );

  // Helper hadirTanggal (exact match absensi.js)
  const hadirTanggal = React.useCallback(
    (t: string): { daftar: string[]; otomatis: boolean } => {
      const hari = cacheAktif.filter((r) => String(r.tanggal) === String(t));
      const tersimpan = hari
        .filter((r) => r.status === "hadir")
        .map((r) => String(r.nama || "").trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "id"));
      if (tersimpan.length > 0) {
        return { daftar: tersimpan, otomatis: false };
      }
      const unik = new Set<string>();
      const rosterNames: string[] = [];
      for (const r of rosterFokus) {
        const k = normText(r.nama);
        if (!r.nama || unik.has(k)) continue;
        unik.add(k);
        rosterNames.push(r.nama);
      }
      const catat = new Set(hari.map((r) => normText(r.nama)));
      return {
        daftar: rosterNames.filter((n) => !catat.has(normText(n))),
        otomatis: true,
      };
    },
    [cacheAktif, rosterFokus],
  );

  // ================= DERIVED VIEW DATA =================

  // 1. Date Rail items
  const dateRail = React.useMemo(() => {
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
    const byMonth = new Map<string, Array<{ tanggal: string; rows: AbsensiRow[] }>>();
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

  const statsTidakHadir = React.useMemo(() => {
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
  const hadirGroups = React.useMemo(() => {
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

    const items: Array<{
      tanggal: string;
      daftar: string[];
      otomatis: boolean;
      keg: string;
      tkCount: number;
    }> = [];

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
    const byMonth = new Map<string, typeof hadirGroups>();
    for (const g of hadirGroups) {
      const ym = g.tanggal.slice(0, 7);
      const list = byMonth.get(ym) || [];
      list.push(g);
      byMonth.set(ym, list);
    }
    return [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [hadirGroups]);

  const statsHadir = React.useMemo(() => {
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
  const topList = React.useMemo(() => {
    if (viewTab === "tidak") {
      const rekap = new Map<
        string,
        { nama: string; izin: number; sakit: number; alpha: number; total: number }
      >();
      for (const r of allTidakHadir) {
        const nama = String(r.nama || "").trim();
        const k = normText(nama);
        if (!k) continue;
        const cur = rekap.get(k) || { nama, izin: 0, sakit: 0, alpha: 0, total: 0 };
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
  const memberStats = React.useMemo(() => {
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

    // Seed dari rosterFokus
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

    // Hitung tidak hadir & hadir per tanggal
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
    const list = [...map.values()]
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
        return b.pct - a.pct || b.hadir - a.hadir || a.nama.localeCompare(b.nama, "id");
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
  }, [cacheAktif, cocokFokus, filterTanggal, rosterFokus, hadirTanggal, q, rekapSort]);

  // ================= FORM KETIDAKHADIRAN LOGIC =================
  const preloadTanggalIntoForm = React.useCallback(
    (tgl: string) => {
      const tglRows = cacheAktif.filter((r) => String(r.tanggal) === tgl);
      const kegAda =
        tglRows
          .filter((r) => cocokFokus(r.nama, r.status === "hadir"))
          .map((r) => String(r.kegiatan || "").trim())
          .find(Boolean) ||
        tglRows.map((r) => String(r.kegiatan || "").trim()).find(Boolean) ||
        "";
      const rows = tglRows
        .filter((r) => r.status !== "hadir" && cocokFokus(r.nama))
        .slice()
        .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

      setFormKegiatan(kegAda);
      if (rows.length > 0) {
        setTanggalDimuat(tgl);
        setFormRows(
          rows.map((r) => ({
            key: `existing-${r.id}`,
            id: r.id,
            nama: r.nama,
            status: (r.status === "izin" ||
            r.status === "sakit" ||
            r.status === "alpha"
              ? r.status
              : "izin") as AbsensiTidakHadirStatus,
            alasan: r.alasan || "",
          })),
        );
      } else {
        setTanggalDimuat(null);
        setFormRows([]);
      }
    },
    [cacheAktif, cocokFokus],
  );

  function openCreateForm() {
    if (!butuh("absensi")) return;
    const tDef = filterTanggal || hariIniIso();
    setEditTanggal(null);
    setFormTanggal(tDef);
    setFormSearch("");
    preloadTanggalIntoForm(tDef);
    setFormOpen(true);
  }

  function openEditHari(tgl: string) {
    if (!butuh("absensi")) return;
    const rows = cacheAktif
      .filter(
        (r) =>
          String(r.tanggal) === tgl &&
          r.status !== "hadir" &&
          cocokFokus(r.nama),
      )
      .slice()
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
    if (rows.length === 0) return;

    setEditTanggal(tgl);
    setTanggalDimuat(null);
    setFormTanggal(tgl);
    setFormKegiatan(
      rows.map((r) => String(r.kegiatan || "").trim()).find(Boolean) || "",
    );
    setFormSearch("");
    setFormRows(
      rows.map((r) => ({
        key: `existing-${r.id}`,
        id: r.id,
        nama: r.nama,
        status: (r.status === "izin" ||
        r.status === "sakit" ||
        r.status === "alpha"
          ? r.status
          : "izin") as AbsensiTidakHadirStatus,
        alasan: r.alasan || "",
      })),
    );
    setFormOpen(true);
  }

  const formPickerData = React.useMemo(() => {
    const dipilihSet = new Set(formRows.map((r) => normText(r.nama)));
    const basis = editTanggal || tanggalDimuat;
    const milikEdit =
      basis && String(formTanggal) === String(basis)
        ? new Set(
            cacheAktif
              .filter(
                (r) =>
                  String(r.tanggal) === String(basis) &&
                  r.status !== "hadir" &&
                  cocokFokus(r.nama),
              )
              .map((r) => String(r.id)),
          )
        : null;

    const blokir = new Map<string, string>();
    for (const r of cacheAktif) {
      if (String(r.tanggal) !== String(formTanggal)) continue;
      if (milikEdit && milikEdit.has(String(r.id))) continue;
      blokir.set(normText(r.nama), r.status);
    }

    const tersedia: RosterPerson[] = [];
    const diblokir: Array<RosterPerson & { status: string }> = [];
    for (const p of rosterFokus) {
      const k = normText(p.nama);
      if (dipilihSet.has(k)) continue;
      if (!cocokQuery(p.nama, formSearch)) continue;
      const st = blokir.get(k);
      if (st) diblokir.push({ ...p, status: st });
      else tersedia.push(p);
    }
    return { tersedia, diblokir };
  }, [
    formRows,
    editTanggal,
    tanggalDimuat,
    formTanggal,
    cacheAktif,
    cocokFokus,
    rosterFokus,
    formSearch,
  ]);

  function addFormPerson(nama: string) {
    const clean = nama.trim();
    if (!clean) return;
    if (formRows.some((r) => normText(r.nama) === normText(clean))) {
      toast.info(`${clean} sudah dipilih.`);
      return;
    }
    setFormRows((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        id: null,
        nama: clean,
        status: "izin",
        alasan: "",
      },
    ]);
  }

  async function executeSaveForm() {
    if (!user || !butuh("absensi") || savingForm) return;
    if (!formTanggal) {
      toast.error("Tanggal wajib diisi.");
      return;
    }
    const kegiatanClean = formKegiatan.trim().slice(0, 120);
    const basisTanggal = editTanggal || tanggalDimuat;

    const originalIds = basisTanggal
      ? cacheAktif
          .filter(
            (r) =>
              String(r.tanggal) === String(basisTanggal) &&
              r.status !== "hadir" &&
              cocokFokus(r.nama),
          )
          .map((r) => r.id)
      : [];
    const originalIdSet = new Set(originalIds);
    const lainnya = cacheAktif.filter((r) => !originalIdSet.has(r.id));

    const seen = new Set<string>();
    for (const row of formRows) {
      const nama = row.nama.trim();
      const alasan = row.alasan.trim();
      if (!nama) {
        toast.error("Ada baris yang namanya masih kosong.");
        return;
      }
      if (!alasan && row.status !== "alpha") {
        toast.error(`Alasan wajib diisi untuk izin/sakit (${nama}).`);
        return;
      }
      const key = `${formTanggal}|${normText(nama)}`;
      if (seen.has(key)) {
        toast.error("Ada pengurus yang dobel di form ini.");
        return;
      }
      seen.add(key);
      const conflict = lainnya.find(
        (r) =>
          String(r.tanggal) === formTanggal && normText(r.nama) === normText(nama),
      );
      if (conflict) {
        toast.error(`${nama} sudah tercatat pada tanggal ini.`);
        return;
      }
    }

    setSavingForm(true);
    try {
      const keptIds = new Set(
        formRows.map((r) => r.id).filter((id): id is number => id != null),
      );
      const hapusIds = originalIds.filter((id) => !keptIds.has(id));
      const BATCH = 6;

      for (let i = 0; i < hapusIds.length; i += BATCH) {
        await Promise.all(
          hapusIds
            .slice(i, i + BATCH)
            .map((id) => deleteAbsensi(mode, { userId: user.id, id })),
        );
      }

      for (let i = 0; i < formRows.length; i += BATCH) {
        await Promise.all(
          formRows.slice(i, i + BATCH).map((r) => {
            if (r.id != null) {
              return updateAbsensi(mode, {
                userId: user.id,
                id: r.id,
                tanggal: formTanggal,
                nama: r.nama,
                status: r.status,
                alasan: r.alasan,
                kegiatan: kegiatanClean,
              });
            }
            return createAbsensi(mode, {
              userId: user.id,
              tanggal: formTanggal,
              nama: r.nama,
              status: r.status,
              alasan: r.alasan,
              kegiatan: kegiatanClean,
              angkatanId: angkatanIdUntuk(r.nama),
            });
          }),
        );
      }

      toast.success("Absensi tersimpan!");
      void aktivitasCatat(
        logAction,
        pageTitle,
        `${formTanggal} (${formRows.length} orang)`,
        user,
      );
      setConfirmKosongkan(false);
      setFormOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } catch (err) {
      toast.error("Gagal simpan: " + pesanDbAbsensi(err));
      void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } finally {
      setSavingForm(false);
    }
  }

  function handleClickSaveForm() {
    if (!formTanggal) {
      toast.error("Tanggal wajib diisi.");
      return;
    }
    const basisTanggal = editTanggal || tanggalDimuat;
    if (formRows.length === 0 && !basisTanggal) {
      toast.error("Pilih minimal 1 pengurus.");
      return;
    }
    if (formRows.length === 0 && basisTanggal) {
      setConfirmKosongkan(true);
      return;
    }
    void executeSaveForm();
  }

  // ================= SINGLE ROW EDIT & DELETE =================
  function openSingleEdit(row: AbsensiRow) {
    if (!butuh("absensi")) return;
    setSingleEditRow(row);
    setSingleEditState({
      tanggal: row.tanggal,
      kegiatan: row.kegiatan || "",
      status: (row.status === "izin" ||
      row.status === "sakit" ||
      row.status === "alpha"
        ? row.status
        : "izin") as AbsensiTidakHadirStatus,
      alasan: row.alasan || "",
    });
  }

  async function handleSaveSingleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !singleEditRow || !butuh("absensi") || savingSingle) return;
    if (!singleEditState.tanggal) {
      toast.error("Tanggal wajib diisi.");
      return;
    }
    if (!singleEditState.alasan.trim() && singleEditState.status !== "alpha") {
      toast.error("Alasan wajib diisi untuk izin/sakit.");
      return;
    }

    setSavingSingle(true);
    try {
      await updateAbsensi(mode, {
        userId: user.id,
        id: singleEditRow.id,
        tanggal: singleEditState.tanggal,
        nama: singleEditRow.nama,
        status: singleEditState.status,
        alasan: singleEditState.alasan,
        kegiatan: singleEditState.kegiatan,
      });
      toast.success("Catatan absensi diperbarui.");
      void aktivitasCatat(logAction, pageTitle, singleEditRow.nama, user);
      setSingleEditRow(null);
      void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } catch (err) {
      toast.error("Gagal memperbarui: " + pesanDbAbsensi(err));
    } finally {
      setSavingSingle(false);
    }
  }

  async function handleConfirmDeleteRow() {
    if (!user || !deleteRowTarget || !butuh("absensi")) return;
    setDeletingBusy(true);
    try {
      await deleteAbsensi(mode, { userId: user.id, id: deleteRowTarget.id });
      toast.success(`Catatan ${deleteRowTarget.nama} dihapus.`);
      setDeleteRowTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } catch (err) {
      toast.error("Gagal hapus: " + pesanDbAbsensi(err));
    } finally {
      setDeletingBusy(false);
    }
  }

  async function handleConfirmDeleteDay() {
    if (!user || !deleteDayTarget || !butuh("absensi")) return;
    const rows = cacheAktif.filter(
      (r) =>
        String(r.tanggal) === deleteDayTarget &&
        cocokFokus(r.nama, r.status === "hadir"),
    );
    if (rows.length === 0) {
      setDeleteDayTarget(null);
      return;
    }

    setDeletingBusy(true);
    try {
      const BATCH = 6;
      let gagal = 0;
      for (let i = 0; i < rows.length; i += BATCH) {
        const res = await Promise.allSettled(
          rows
            .slice(i, i + BATCH)
            .map((r) => deleteAbsensi(mode, { userId: user.id, id: r.id })),
        );
        for (const h of res) {
          if (h.status === "rejected") gagal += 1;
        }
      }
      if (gagal > 0) toast.error(`Terhapus sebagian, ${gagal} gagal.`);
      else toast.success("Data sehari dihapus.");
      setDeleteDayTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } catch (err) {
      toast.error("Gagal hapus: " + pesanDbAbsensi(err));
    } finally {
      setDeletingBusy(false);
    }
  }

  // ================= ABSEN LANGSUNG LOGIC =================
  function openLangsung(tglOpsional?: string) {
    if (!butuh("absensi")) return;
    const tDef = tglOpsional || filterTanggal || hariIniIso();
    const tglRows = cacheAktif.filter(
      (r) => String(r.tanggal) === tDef && String(r.kegiatan || "").trim(),
    );
    const ada = tglRows.filter((r) =>
      cocokFokus(r.nama, r.status === "hadir"),
    );
    setLangsungTanggal(tDef);
    setLangsungKegiatan(
      ada[0]?.kegiatan || tglRows[0]?.kegiatan || "",
    );
    setLangsungSearch("");
    setLangsungActiveIdx(0);
    setLangsungOpen(true);
  }

  const langsungData = React.useMemo(() => {
    const kNorm = normText(langsungKegiatan);
    const hariRows = cacheAktif.filter(
      (r) => String(r.tanggal) === String(langsungTanggal),
    );
    const cocokKeg = (r: AbsensiRow) =>
      !kNorm ||
      !String(r.kegiatan || "").trim() ||
      normText(r.kegiatan) === kNorm;
    const hadirSet = new Set(
      hariRows
        .filter((r) => r.status === "hadir" && cocokKeg(r))
        .map((r) => normText(r.nama)),
    );
    const blokirMap = new Map<string, string>();
    for (const r of hariRows) {
      if (r.status !== "hadir") blokirMap.set(normText(r.nama), r.status);
    }

    const saring = langsungSearch.trim() !== "";
    const belum: RosterPerson[] = [];
    const belumSemua: RosterPerson[] = [];
    const sudah: RosterPerson[] = [];
    const blokir: Array<RosterPerson & { status: string }> = [];
    let hadirCount = 0;

    for (const p of rosterFokus) {
      const k = normText(p.nama);
      if (hadirSet.has(k)) {
        hadirCount += 1;
        if (!saring || cocokQuery(p.nama, langsungSearch)) sudah.push(p);
        continue;
      }
      const st = blokirMap.get(k);
      if (st) {
        if (!saring || cocokQuery(p.nama, langsungSearch)) {
          blokir.push({ ...p, status: st });
        }
        continue;
      }
      belumSemua.push(p);
      if (cocokQuery(p.nama, langsungSearch)) belum.push(p);
    }

    return {
      belum,
      belumSemua,
      sudah,
      blokir,
      total: rosterFokus.length,
      hadirCount,
    };
  }, [cacheAktif, langsungTanggal, langsungKegiatan, langsungSearch, rosterFokus]);

  async function handleTandaiHadir(nama: string) {
    if (!user || !butuh("absensi") || langsungBusy) return;
    if (!langsungTanggal) {
      toast.error("Tanggal wajib diisi.");
      return;
    }
    const clean = nama.trim();
    const k = normText(clean);
    const conflict = cacheAktif.find(
      (r) => String(r.tanggal) === langsungTanggal && normText(r.nama) === k,
    );
    if (conflict) {
      if (conflict.status === "hadir") toast.info(`${clean} sudah hadir.`);
      else {
        toast.error(
          `${clean} sudah tercatat ${labelAbsensiStatus(conflict.status)}.`,
        );
      }
      return;
    }

    setLangsungBusy(true);
    try {
      await createAbsensi(mode, {
        userId: user.id,
        tanggal: langsungTanggal,
        nama: clean,
        status: "hadir",
        alasan: "",
        kegiatan: langsungKegiatan.trim().slice(0, 120),
        angkatanId: angkatanIdUntuk(clean),
      });
      setLangsungSearch("");
      setLangsungActiveIdx(0);
      await queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } catch (err) {
      const kode = ekstrakKodeDb(err);
      if (kode === "-4" || kode === "ERR_STATUS") {
        toast.error(
          "DB belum mendukung status 'hadir' — cek fungsi buat_absensi di database.",
        );
      } else {
        toast.error("Gagal absen: " + pesanDbAbsensi(err));
      }
    } finally {
      setLangsungBusy(false);
    }
  }

  async function handleBatalHadir(nama: string) {
    if (!user || !butuh("absensi") || langsungBusy) return;
    const clean = nama.trim();
    const k = normText(clean);
    const kNorm = normText(langsungKegiatan);
    const row = cacheAktif.find(
      (r) =>
        String(r.tanggal) === langsungTanggal &&
        r.status === "hadir" &&
        normText(r.nama) === k &&
        (!kNorm ||
          !String(r.kegiatan || "").trim() ||
          normText(r.kegiatan) === kNorm),
    );
    if (!row) {
      toast.info(`${clean} tidak tercatat hadir di sesi ini.`);
      return;
    }
    setLangsungBusy(true);
    try {
      await deleteAbsensi(mode, { userId: user.id, id: row.id });
      toast.success(`${clean} dibatalkan hadirnya.`);
      await queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } catch (err) {
      toast.error("Gagal batalkan: " + pesanDbAbsensi(err));
    } finally {
      setLangsungBusy(false);
    }
  }

  async function handleConfirmSelesaiLangsung() {
    if (!user || !butuh("absensi") || langsungBusy) return;
    if (!langsungTanggal) {
      toast.error("Tanggal wajib diisi.");
      return;
    }
    const existingSet = new Set(
      cacheAktif
        .filter((r) => String(r.tanggal) === langsungTanggal)
        .map((r) => normText(r.nama)),
    );
    const antre = langsungData.belumSemua
      .map((p) => p.nama.trim())
      .filter((n) => n && !existingSet.has(normText(n)));

    if (antre.length === 0) {
      toast.success("Semua pengurus sudah tercatat.");
      setConfirmSelesaiLangsung(false);
      setLangsungOpen(false);
      return;
    }

    setLangsungBusy(true);
    let ok = 0;
    let gagal = 0;
    const BATCH = 6;
    try {
      for (let i = 0; i < antre.length; i += BATCH) {
        const chunk = antre.slice(i, i + BATCH);
        setSelesaiProgress(`${Math.min(i + BATCH, antre.length)}/${antre.length}`);
        const hasil = await Promise.allSettled(
          chunk.map((nama) =>
            createAbsensi(mode, {
              userId: user.id,
              tanggal: langsungTanggal,
              nama,
              status: "alpha",
              alasan: "",
              kegiatan: langsungKegiatan.trim().slice(0, 120),
              angkatanId: angkatanIdUntuk(nama),
            }),
          ),
        );
        for (const h of hasil) {
          if (h.status === "fulfilled") ok += 1;
          else gagal += 1;
        }
      }
      setConfirmSelesaiLangsung(false);
      setLangsungOpen(false);
      const msg = `Selesai! ${langsungData.hadirCount} hadir, ${ok} alpha tanpa keterangan.${gagal ? ` ${gagal} gagal.` : ""}`;
      if (gagal > 0) toast.error(msg);
      else toast.success(msg);
      void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
    } finally {
      setLangsungBusy(false);
      setSelesaiProgress("");
    }
  }

  // ================= SETTING TAHUN AKTIF LOGIC =================
  function openSettingModal() {
    if (!butuh("absensi")) return;
    const cfgAktif =
      absConfig?.tahun_aktif && absConfig.tahun_aktif.length > 0
        ? [...absConfig.tahun_aktif]
        : [...tahunAktifList];
    const cfgDef =
      absConfig?.tahun_default != null
        ? absConfig.tahun_default
        : tahunAngkatanIni != null && cfgAktif.includes(tahunAngkatanIni)
          ? tahunAngkatanIni
          : (cfgAktif[0] ?? null);
    const tahunList = [
      ...new Set(
        [
          ...angkatanYears,
          ...cfgAktif,
          ...globalAktifYears,
          ...(tahunAngkatanIni != null ? [tahunAngkatanIni] : []),
          ...(cfgDef != null ? [cfgDef] : []),
        ].filter(Number.isFinite),
      ),
    ].sort((a, b) => a - b);

    setSettingDraft({
      tahunList,
      tahunAktif: cfgAktif,
      tahunDefault: cfgDef,
      periodeAktif: [...globalAktifYears],
      addedYears: [],
      showArsip: false,
    });
    setSettingAddInput("");
    setSettingOpen(true);
  }

  function handleAddSettingYear() {
    if (!settingDraft) return;
    const y = parseInt(settingAddInput.trim(), 10);
    if (!Number.isFinite(y) || y < 2000 || y > 2100) {
      toast.error("Masukkan tahun antara 2000 – 2100.");
      return;
    }
    setSettingDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tahunList: [...new Set([...prev.tahunList, y])].sort((a, b) => a - b),
        tahunAktif: [...new Set([...prev.tahunAktif, y])].sort((a, b) => a - b),
        addedYears: [...new Set([...prev.addedYears, y])].sort((a, b) => a - b),
        tahunDefault: prev.tahunDefault ?? y,
      };
    });
    setSettingAddInput("");
  }

  async function handleSaveSetting() {
    if (!user || !settingDraft || !butuh("absensi") || savingSetting) return;
    if (settingDraft.tahunAktif.length === 0) {
      toast.error("Pilih minimal 1 tahun aktif untuk angkatan ini.");
      return;
    }
    const defVal =
      settingDraft.tahunDefault != null &&
      settingDraft.tahunAktif.includes(settingDraft.tahunDefault)
        ? settingDraft.tahunDefault
        : null;

    setSavingSetting(true);
    try {
      await saveAbsensiConfig({
        userId: user.id,
        angkatanId: angkatanAktif,
        tahunAktif: [...settingDraft.tahunAktif].sort((a, b) => a - b),
        tahunDefault: defVal,
        periodeAktif: [...settingDraft.periodeAktif].sort((a, b) => a - b),
        tambahTahun: [...settingDraft.addedYears].sort((a, b) => a - b),
      });
      toast.success("Pengaturan tahun aktif tersimpan!");
      void aktivitasCatat(
        "simpan_absensi_config",
        pageTitle,
        settingDraft.tahunAktif.join(", ") +
          (defVal ? ` (default ${defVal})` : ""),
        user,
      );
      if (tahunFokus == null || !settingDraft.tahunAktif.includes(tahunFokus)) {
        handleSelectTahunFokus(defVal ?? settingDraft.tahunAktif[0]);
      }
      setSettingOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["absensi-config"] }),
        queryClient.invalidateQueries({ queryKey: ["periode"] }),
      ]);
    } catch (err) {
      toast.error("Gagal simpan setting: " + pesanDbAbsensi(err));
    } finally {
      setSavingSetting(false);
    }
  }

  // ================= QR PROPS =================
  const qrRoster = React.useMemo<QrRosterCandidate[]>(
    () =>
      rosterFokus.map((r) => ({
        nama: r.nama,
        tahun: r.tahun,
        panitiaId: null,
        info: r.tahun ? String(r.tahun) : "",
      })),
    [rosterFokus],
  );

  const handleOpenQr = React.useCallback(
    (initialTab: QrTabId, sesiId?: number | null) => {
      setQrTab(initialTab);
      setQrSesiId(sesiId ?? null);
      setQrOpen(true);
    },
    [],
  );

  const handleQrPublished = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["absensi", mode] });
  }, [queryClient, mode]);

  const hasFilters = Boolean(
    q.trim() || filterTanggal || (viewTab === "tidak" && filterStatus),
  );

  function resetFilters() {
    setQ("");
    setFilterTanggal("");
    setFilterStatus("");
  }

  // Day delete info
  const deleteDayRowsCount = React.useMemo(() => {
    if (!deleteDayTarget) return { total: 0, hadir: 0 };
    const rows = cacheAktif.filter(
      (r) =>
        String(r.tanggal) === deleteDayTarget &&
        cocokFokus(r.nama, r.status === "hadir"),
    );
    return {
      total: rows.length,
      hadir: rows.filter((r) => r.status === "hadir").length,
    };
  }, [deleteDayTarget, cacheAktif, cocokFokus]);

  const rosterCountMapAll = React.useMemo(() => {
    const m = new Map<number, number>();
    for (const a of anggotaAll) {
      const t = Number(a.tahun);
      if (Number.isFinite(t)) m.set(t, (m.get(t) || 0) + 1);
    }
    return m;
  }, [anggotaAll]);

  return (
    <div className="space-y-5">
      {/* Top Hero & Action Bar */}
      <OsisHero
        icon={ClipboardCheck}
        iconTone="yellow"
        kicker="SEKRETARIS OSIS"
        title={pageTitle}
        subtitle={pageSub}
        meta={
          <>
            <Badge variant="yellow">
              <GraduationCap className="h-3 w-3" />
              <span>
                {tahunFokus ? `Periode ${tahunFokus}` : "Semua Periode"}
              </span>
            </Badge>
            <Badge variant="outline" className="tabular">
              <CalendarDays className="h-3 w-3" />
              <span>{dateRail.length} Hari / Sesi</span>
            </Badge>
            <Badge variant="secondary" className="tabular">
              <Users className="h-3 w-3" />
              <span>{rosterFokus.length} Pengurus</span>
            </Badge>
          </>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-[0.06em] text-[var(--gray)]">
              Modul Absensi Lainnya
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {isKegiatan ? (
                <OsisGoPill to="/absensi">
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>Absen Rutin</span>
                </OsisGoPill>
              ) : (
                <OsisGoPill to="/absensi-kegiatan">
                  <CalendarCheck className="h-3.5 w-3.5" />
                  <span>Absen Kegiatan</span>
                </OsisGoPill>
              )}
              <OsisGoPill to="/absensi-panitia">
                <Users className="h-3.5 w-3.5" />
                <span>Absen Panitia</span>
              </OsisGoPill>
            </div>
          </div>
        }
      />

      {/* Migration Missing Banner */}
      <OsisFab
        actions={[
          {
            id: "abs-catat",
            label: "Catat Ketidakhadiran",
            icon: Plus,
            primary: true,
            hidden: !canManage,
            onClick: openCreateForm,
          },
          {
            id: "abs-langsung",
            label: "Absen Langsung",
            icon: Zap,
            hidden: !canManage,
            onClick: () => openLangsung(),
          },
          {
            id: "abs-qr",
            label: canManage ? "QR Operator" : "Scan QR",
            icon: QrCode,
            onClick: () => handleOpenQr(canManage ? "kelola" : "scan"),
          },
          {
            id: "abs-setting",
            label: "Tahun Aktif",
            icon: SlidersHorizontal,
            hidden: !canManage,
            onClick: openSettingModal,
          },
        ]}
      />

      {belumMigrasi && (
        <div className="flex items-start gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)]/25 p-4 shadow-[4px_4px_0_var(--sh)]">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-[var(--red)]" />
          <div className="text-xs sm:text-sm">
            <div className="font-black">
              Tabel {isKegiatan ? "Absensi Kegiatan" : "Absensi"} belum dipasang
              di Supabase
            </div>
            <p className="mt-0.5 font-semibold text-[var(--gray)]">
              Jalankan file{" "}
              <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs text-[var(--ink)]">
                {isKegiatan
                  ? "database/migrations/migrasi-absensi-kegiatan.sql"
                  : "database/migrations/migrasi-absensi-tahun-aktif.sql"}
              </code>{" "}
              di Supabase SQL Editor agar fitur penyimpanan aktif.
            </p>
          </div>
        </div>
      )}

      {/* Workspace 2-Kolom 70% Kiri (Daftar Absensi) / 30% Kanan (Stat, Periode & Riwayat Tanggal) */}
      <div className="osis-cols">
        {/* KANAN 30% (HP: paling atas): KPI, Periode, Riwayat Tanggal, Top Stats */}
        <aside className="osis-side">
          {viewTab === "tidak" ? (
            <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Tingkat Hadir"
            value={`${statsHadir.pct}%`}
            sub={`${statsHadir.nHadir} hadir · ${statsTidakHadir.totalSesi} tidak hadir (${statsHadir.tglSub})`}
            icon={UserCheck}
            tone="green"
            surface="mint"
            valueClassName="text-[var(--green)]"
          />

          <OsisStatCard
            label="Izin"
            value={statsTidakHadir.izin}
            sub={statsTidakHadir.tglSub}
            icon={MailOpen}
            tone="yellow"
            surface="amber"
            valueClassName="text-[var(--tone-amber-fg)]"
            active={filterStatus === "izin"}
            onClick={() =>
              setFilterStatus((cur) => (cur === "izin" ? "" : "izin"))
            }
          />

          <OsisStatCard
            label="Sakit"
            value={statsTidakHadir.sakit}
            sub={statsTidakHadir.tglSub}
            icon={Stethoscope}
            tone="blue"
            valueClassName="text-[var(--tone-blue-fg)]"
            active={filterStatus === "sakit"}
            onClick={() =>
              setFilterStatus((cur) => (cur === "sakit" ? "" : "sakit"))
            }
          />

          <OsisStatCard
            label="Alpha"
            value={statsTidakHadir.alpha}
            sub={`${statsTidakHadir.totalCatatan} catatan · ${statsTidakHadir.hariUnik} hari`}
            icon={UserX}
            tone="red"
            valueClassName="text-[var(--red)]"
            active={filterStatus === "alpha"}
            onClick={() =>
              setFilterStatus((cur) => (cur === "alpha" ? "" : "alpha"))
            }
          />
        </div>
          ) : (
            <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Tingkat Hadir"
            value={`${statsHadir.pct}%`}
            sub={`${statsHadir.nTk} tidak hadir di sesi ini`}
            icon={Award}
            tone="green"
            surface="mint"
            valueClassName="text-[var(--green)]"
          />

          <OsisStatCard
            label="Hadir Sesi Ini"
            value={statsHadir.nHadir}
            sub={statsHadir.tglSub}
            icon={UserCheck}
            tone="green"
            valueClassName="text-[var(--green)]"
          />

          <OsisStatCard
            label="Sesi Tercatat"
            value={statsHadir.totalHari}
            sub={`${statsHadir.manualDays} sesi langsung`}
            icon={CalendarDays}
            tone="blue"
            valueClassName="text-[var(--tone-blue-fg)]"
          />

          <OsisStatCard
            label="Roster Aktif"
            value={statsHadir.rosterLen}
            sub={statsHadir.tahunLbl}
            icon={Users}
            tone="yellow"
            surface="amber"
            valueClassName="text-[var(--tone-amber-fg)]"
          />
        </div>
          )}

          {/* Periode Roster */}
          {(tahunAktifList.length > 0 || canManage) && (
            <OsisPanel
              title="Periode Roster"
              icon={GraduationCap}
              iconTone="yellow"
              contentClassName="p-3.5 sm:p-4"
              action={
                canManage ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={openSettingModal}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Atur</span>
                  </Button>
                ) : undefined
              }
            >
              {tahunAktifList.length === 0 ? (
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Belum ada tahun aktif dipilih. Klik <b>Atur</b> untuk memilih.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {tahunAktifList.map((t) => {
                    const active = tahunFokus === t;
                    const cnt = rosterCountPerTahun.get(t) || 0;
                    return (
                      <Button
                        key={t}
                        type="button"
                        variant={active ? "dark" : "outline"}
                        size="sm"
                        onClick={() => handleSelectTahunFokus(t)}
                        className="h-8 text-xs tabular"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        <span>{t}</span>
                        {cnt > 0 && (
                          <span className="rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.2 text-[10px] font-black text-[var(--on-yellow)] tabular">
                            {cnt}
                          </span>
                        )}
                      </Button>
                    );
                  })}
                </div>
              )}
            </OsisPanel>
          )}

          {/* Riwayat Tanggal Rail */}
          <OsisPanel
            title="Riwayat Tanggal"
            icon={CalendarDays}
            iconTone="blue"
            contentClassName="p-3.5 sm:p-4"
            action={
              <Badge variant="dark" className="tabular">
                {dateRail.length}
              </Badge>
            }
          >
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => setFilterTanggal("")}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                  !filterTanggal
                    ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)]",
                )}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold">Semua Tanggal</div>
                  <div className="text-[11px] font-semibold opacity-75">
                    Tampilkan seluruh riwayat
                  </div>
                </div>
                <Badge
                  variant={!filterTanggal ? "yellow" : "outline"}
                  className="tabular shrink-0"
                >
                  {dateRail.length} hari
                </Badge>
              </button>

              {dateRail.map((item) => {
                const active = filterTanggal === item.tanggal;
                return (
                  <button
                    key={item.tanggal}
                    type="button"
                    onClick={() =>
                      setFilterTanggal(active ? "" : item.tanggal)
                    }
                    title={fmtTanggalPanjang(item.tanggal)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                      active
                        ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold">
                        {fmtTanggalRail(item.tanggal)}
                      </div>
                      <div className="truncate text-[11px] font-semibold opacity-75">
                        {item.keg || "Tanpa nama kegiatan"}
                      </div>
                    </div>
                    <Badge
                      variant={active ? "dark" : "secondary"}
                      className="shrink-0 tabular"
                    >
                      {item.badge}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </OsisPanel>

          {/* Top Ketidakhadiran / Kehadiran Teraktif */}
          <OsisPanel
            title={
              viewTab === "tidak"
                ? "Top Ketidakhadiran"
                : "Kehadiran Teraktif"
            }
            icon={viewTab === "tidak" ? BarChart3 : Award}
            iconTone={viewTab === "tidak" ? "red" : "green"}
            contentClassName="p-3.5 sm:p-4"
          >
            {topList.length === 0 ? (
              <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                {viewTab === "tidak"
                  ? "Belum ada catatan ketidakhadiran."
                  : "Belum ada data hadir."}
              </div>
            ) : (
              <div className="space-y-1.5">
                {topList.map((o, i) => {
                  const isFiltered = normText(q) === normText(o.nama);
                  return (
                    <button
                      key={o.nama}
                      type="button"
                      onClick={() => setQ(isFiltered ? "" : o.nama)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[12px] border-2 px-2.5 py-2 text-left transition-all cursor-pointer",
                        isFiltered
                          ? "border-[var(--bd)] bg-[var(--yellow)]/35 shadow-[2px_2px_0_var(--sh)]"
                          : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] text-[11px] font-black tabular shadow-[1.5px_1.5px_0_var(--sh)]",
                          i === 0
                            ? "bg-[var(--red)] text-white"
                            : i === 1
                              ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                              : "bg-[var(--paper-2)] text-[var(--ink)]",
                        )}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-extrabold">
                          {o.nama}
                        </div>
                        <div className="truncate text-[11px] font-semibold text-[var(--gray)] tabular">
                          {o.sub}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0 tabular">
                        {o.badge}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            )}
          </OsisPanel>
        </aside>

        {/* KIRI 70%: QR Banner, Tabs & Data Absensi */}
        <section className="osis-main">
          {/* Inline Active QR Draft Banner */}
          <AbsensiQrBanner
            target={mode}
            angkatanId={angkatanIdUntukFokus}
            onOpenQr={handleOpenQr}
            onPublished={handleQrPublished}
          />
          {/* View Tabs + Filter Panel */}
          <OsisPanel
            title={
              viewTab === "tidak"
                ? "Catatan Ketidakhadiran"
                : viewTab === "hadir"
                  ? "Daftar Kehadiran"
                  : "Rekap Kehadiran Pengurus"
            }
            subtitle={
              tahunFokus
                ? `Periode ${tahunFokus} · ${dateRail.length} sesi tercatat`
                : `${dateRail.length} sesi tercatat`
            }
            icon={
              viewTab === "tidak"
                ? UserX
                : viewTab === "hadir"
                  ? UserCheck
                  : BarChart3
            }
            iconTone={
              viewTab === "tidak"
                ? "red"
                : viewTab === "hadir"
                  ? "green"
                  : "yellow"
            }
            contentClassName="p-4 space-y-3"
          >
            {/* Bold Neo-Brutalist Segmented Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1.5 shadow-[2.5px_2.5px_0_var(--sh)]">
              <button
                type="button"
                onClick={() => setViewTab("tidak")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[11px] px-2.5 py-2 text-xs font-black tracking-wide transition-all cursor-pointer",
                  viewTab === "tidak"
                    ? "border-[2.5px] border-[var(--bd)] bg-[var(--red)] text-white shadow-[2.5px_2.5px_0_var(--sh)]"
                    : "border-[2.5px] border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
                )}
              >
                <UserX className="h-4 w-4 shrink-0" />
                <span className="truncate">Tidak Hadir</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewTab("hadir");
                  setFilterStatus("");
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[11px] px-2.5 py-2 text-xs font-black tracking-wide transition-all cursor-pointer",
                  viewTab === "hadir"
                    ? "border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2.5px_2.5px_0_var(--sh)]"
                    : "border-[2.5px] border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
                )}
              >
                <UserCheck className="h-4 w-4 shrink-0" />
                <span className="truncate">Hadir</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewTab("rekap");
                  setFilterStatus("");
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[11px] px-2.5 py-2 text-xs font-black tracking-wide transition-all cursor-pointer",
                  viewTab === "rekap"
                    ? "border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
                    : "border-[2.5px] border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
                )}
              >
                <BarChart3 className="h-4 w-4 shrink-0" />
                <span className="truncate">Rekap Pengurus</span>
              </button>
            </div>

            {/* Top-Nav Integrated Search & Filter Drawer */}
            <OsisSearchBar
              value={q}
              onChange={setQ}
              placeholder="Cari nama pengurus atau kegiatan..."
              filterTitle="Filter Kehadiran"
              activeFilterCount={
                (filterTanggal ? 1 : 0) +
                (viewTab === "tidak" && filterStatus ? 1 : 0)
              }
              showReset={hasFilters}
              onReset={resetFilters}
            >
              <div className="osis-sb-field grow">
                <label htmlFor="absFilterTgl">Tanggal</label>
                <input
                  id="absFilterTgl"
                  type="date"
                  className="osis-sb-date"
                  value={filterTanggal}
                  onChange={(e) => setFilterTanggal(e.target.value)}
                />
              </div>
              {viewTab === "tidak" && (
                <div className="osis-sb-field grow">
                  <label htmlFor="absFilterStatus">Status</label>
                  <OsisDropdown
                    id="absFilterStatus"
                    size="sm"
                    value={filterStatus}
                    onChange={setFilterStatus}
                    options={[
                      { value: "", label: "Semua Status" },
                      { value: "izin", label: "Izin" },
                      { value: "sakit", label: "Sakit" },
                      { value: "alpha", label: "Alpha" },
                    ]}
                  />
                </div>
              )}
            </OsisSearchBar>

            {/* Active Filter Chips */}
            {hasFilters && (
              <div className="flex flex-wrap items-center gap-1.5">
                {q.trim() && (
                  <button
                    type="button"
                    onClick={() => setQ("")}
                    className="cursor-pointer"
                  >
                    <Badge variant="yellow">
                      Cari: &ldquo;{q.trim()}&rdquo; <X className="h-3 w-3" />
                    </Badge>
                  </button>
                )}
                {filterTanggal && (
                  <button
                    type="button"
                    onClick={() => setFilterTanggal("")}
                    className="cursor-pointer"
                  >
                    <Badge variant="yellow">
                      Tanggal: {fmtTanggalPendek(filterTanggal)}{" "}
                      <X className="h-3 w-3" />
                    </Badge>
                  </button>
                )}
                {viewTab === "tidak" && filterStatus && (
                  <button
                    type="button"
                    onClick={() => setFilterStatus("")}
                    className="cursor-pointer"
                  >
                    <Badge variant="yellow">
                      Status: {labelAbsensiStatus(filterStatus)}{" "}
                      <X className="h-3 w-3" />
                    </Badge>
                  </button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-6 px-2 text-xs text-[var(--red)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </Button>
              </div>
            )}
          </OsisPanel>

          {/* Content Area */}
          {loadingAbsensi ? (
            <ListRowsSkeleton rows={6} />
          ) : absensiError ? (
            <Card>
              <CardContent className="p-8 text-center text-sm font-bold text-[var(--red)]">
                Gagal memuat absensi. Cek koneksi internet.
              </CardContent>
            </Card>
          ) : viewTab === "tidak" ? (
            /* =================== TAB TIDAK HADIR =================== */
            allTidakHadir.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center space-y-2.5">
                  <ClipboardList className="mx-auto h-10 w-10 text-[var(--red)] opacity-80" />
                  <div className="text-base font-black">
                    {isKegiatan
                      ? "Belum ada data absensi kegiatan"
                      : "Belum ada data ketidakhadiran"}
                  </div>
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    {isKegiatan
                      ? "Catat kehadiran dan ketidakhadiran pengurus pada kegiatan OSIS."
                      : "Catat pengurus yang izin, sakit, atau alpha pada periode ini."}
                  </p>
                  {canManage && (
                    <Button size="sm" onClick={openCreateForm}>
                      <Plus className="h-4 w-4" />
                      <span>Tambah Data</span>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : filteredTidakHadir.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center space-y-2.5">
                  {filterTanggal && !q.trim() && !filterStatus ? (
                    <>
                      <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--green)]" />
                      <div className="text-base font-black">
                        Semua pengurus hadir!
                      </div>
                      <p className="text-xs font-semibold text-[var(--gray)]">
                        Tidak ada catatan izin, sakit, atau alpha pada tanggal
                        ini.
                      </p>
                    </>
                  ) : (
                    <>
                      <Search className="mx-auto h-9 w-9 text-[var(--red)]" />
                      <div className="text-base font-black">
                        Tidak ada yang cocok dengan filter
                      </div>
                      <p className="text-xs font-semibold text-[var(--gray)]">
                        Coba ubah kata kunci, status, atau pilih tanggal lain.
                      </p>
                    </>
                  )}
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Filter</span>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-5">
                {tidakHadirByMonth.map(([ym, days]) => {
                  const totalBulan = days.reduce(
                    (acc, d) => acc + d.rows.length,
                    0,
                  );
                  return (
                    <div key={ym} className="space-y-3">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider">
                          <Calendar className="h-4 w-4 text-[var(--red)]" />
                          <span>{fmtBulan(ym)}</span>
                        </div>
                        <Badge variant="dark">{totalBulan} tidak hadir</Badge>
                      </div>

                      {days.map(({ tanggal, rows }) => {
                        const keg =
                          rows
                            .map((r) => String(r.kegiatan || "").trim())
                            .find(Boolean) || "";
                        const pencatat = [
                          ...new Set(
                            rows
                              .map((r) => String(r.pengunggah || "").trim())
                              .filter(Boolean),
                          ),
                        ].join(", ");
                        const cIzin = rows.filter(
                          (r) => r.status === "izin",
                        ).length;
                        const cSakit = rows.filter(
                          (r) => r.status === "sakit",
                        ).length;
                        const cAlpha = rows.filter(
                          (r) => r.status === "alpha",
                        ).length;
                        const nHadirRaw = cacheAktif.filter(
                          (r) =>
                            String(r.tanggal) === tanggal &&
                            r.status === "hadir" &&
                            cocokFokus(r.nama, true),
                        ).length;
                        const sumSeg = cIzin + cSakit + cAlpha;

                        return (
                          <Card key={tanggal} className="overflow-hidden">
                            <CardContent className="p-0">
                              <div className="space-y-2.5 border-b-2 border-[var(--line)] p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h3 className="inline-flex items-center gap-2 text-sm sm:text-base font-black">
                                    <CalendarDays className="h-4 w-4 text-[var(--red)] shrink-0" />
                                    <span>{fmtTanggalPanjang(tanggal)}</span>
                                  </h3>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {nHadirRaw > 0 && (
                                      <Badge variant="green">
                                        {nHadirRaw} Hadir
                                      </Badge>
                                    )}
                                    {cIzin > 0 && (
                                      <Badge variant="yellow">
                                        {cIzin} Izin
                                      </Badge>
                                    )}
                                    {cSakit > 0 && (
                                      <Badge variant="secondary">
                                        {cSakit} Sakit
                                      </Badge>
                                    )}
                                    {cAlpha > 0 && (
                                      <Badge variant="default">
                                        {cAlpha} Alpha
                                      </Badge>
                                    )}
                                    <Badge variant="outline">
                                      {rows.length} tidak hadir
                                    </Badge>
                                  </div>
                                </div>

                                {(keg || pencatat) && (
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--gray)]">
                                    {keg && (
                                      <span className="inline-flex items-center gap-1.5">
                                        <Megaphone className="h-3.5 w-3.5 text-[var(--red)]" />
                                        <b className="text-[var(--ink)]">
                                          {keg}
                                        </b>
                                      </span>
                                    )}
                                    {pencatat && (
                                      <span className="inline-flex items-center gap-1.5">
                                        <UserPen className="h-3.5 w-3.5" />
                                        Dicatat oleh {pencatat}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {sumSeg > 0 && (
                                  <div className="flex h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                                    {cIzin > 0 && (
                                      <div
                                        className="bg-[var(--yellow)]"
                                        style={{
                                          width: `${(cIzin / sumSeg) * 100}%`,
                                        }}
                                      />
                                    )}
                                    {cSakit > 0 && (
                                      <div
                                        className="bg-[var(--tone-blue-fg)]"
                                        style={{
                                          width: `${(cSakit / sumSeg) * 100}%`,
                                        }}
                                      />
                                    )}
                                    {cAlpha > 0 && (
                                      <div
                                        className="bg-[var(--red)]"
                                        style={{
                                          width: `${(cAlpha / sumSeg) * 100}%`,
                                        }}
                                      />
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                  <thead className="border-b-2 border-[var(--line)] bg-[var(--paper-2)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                                    <tr>
                                      <th className="w-10 px-4 py-2.5">No</th>
                                      <th className="px-4 py-2.5">Nama</th>
                                      <th className="w-24 px-4 py-2.5">
                                        Status
                                      </th>
                                      <th className="px-4 py-2.5">Alasan</th>
                                      {canManage && (
                                        <th className="w-20 px-4 py-2.5 text-right">
                                          Aksi
                                        </th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[var(--line)]">
                                    {rows.map((r, idx) => (
                                      <tr
                                        key={r.id}
                                        className="hover:bg-[var(--paper-2)]/50"
                                      >
                                        <td className="px-4 py-2.5 font-bold text-[var(--gray)]">
                                          {idx + 1}
                                        </td>
                                        <td className="px-4 py-2.5 font-extrabold">
                                          {r.nama}
                                        </td>
                                        <td className="px-4 py-2.5">
                                          <Badge
                                            variant={statusBadgeVariant(
                                              r.status,
                                            )}
                                          >
                                            {labelAbsensiStatus(r.status)}
                                          </Badge>
                                        </td>
                                        <td className="px-4 py-2.5 font-medium">
                                          {r.alasan ? (
                                            r.alasan
                                          ) : (
                                            <span className="italic text-[var(--gray)]">
                                              Tanpa keterangan
                                            </span>
                                          )}
                                        </td>
                                        {canManage && (
                                          <td className="px-4 py-2.5 text-right">
                                            <div className="inline-flex items-center gap-0.5">
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                onClick={() =>
                                                  openSingleEdit(r)
                                                }
                                                title="Edit baris ini"
                                              >
                                                <Pencil className="h-3.5 w-3.5" />
                                              </Button>
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                onClick={() =>
                                                  setDeleteRowTarget(r)
                                                }
                                                title="Hapus baris ini"
                                                className="text-[var(--red)] hover:text-[var(--red)]"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </Button>
                                            </div>
                                          </td>
                                        )}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              {canManage && (
                                <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-[var(--line)] bg-[var(--paper-2)]/60 px-4 py-2.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openEditHari(tanggal)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>Edit Hari</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openLangsung(tanggal)}
                                  >
                                    <Zap className="h-3.5 w-3.5" />
                                    <span>Absen Langsung</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setDeleteDayTarget(tanggal)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Hapus Hari</span>
                                  </Button>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )
          ) : viewTab === "hadir" ? (
            /* =================== TAB HADIR =================== */
            hadirGroups.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center space-y-2.5">
                  <UserCheck className="mx-auto h-10 w-10 text-[var(--green)]" />
                  <div className="text-base font-black">
                    {filterTanggal || q.trim()
                      ? "Tidak ada data hadir yang cocok"
                      : "Belum ada data kehadiran"}
                  </div>
                  <p className="text-xs font-semibold text-[var(--gray)]">
                    {filterTanggal || q.trim()
                      ? "Coba ubah pencarian atau pilih tanggal lain."
                      : "Tandai kehadiran pengurus lewat Absen Langsung atau Absen QR."}
                  </p>
                  {filterTanggal || q.trim() ? (
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Filter</span>
                    </Button>
                  ) : (
                    canManage && (
                      <Button size="sm" onClick={() => openLangsung()}>
                        <Zap className="h-4 w-4" />
                        <span>Absen Langsung</span>
                      </Button>
                    )
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-5">
                {hadirByMonth.map(([ym, days]) => {
                  const totalHadirBulan = days.reduce(
                    (acc, d) => acc + d.daftar.length,
                    0,
                  );
                  return (
                    <div key={ym} className="space-y-3">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider">
                          <Calendar className="h-4 w-4 text-[var(--green)]" />
                          <span>{fmtBulan(ym)}</span>
                        </div>
                        <Badge variant="green">{totalHadirBulan} hadir</Badge>
                      </div>

                      {days.map((g) => {
                        const denom = g.daftar.length + g.tkCount;
                        const pct =
                          denom > 0
                            ? Math.round((g.daftar.length / denom) * 100)
                            : 0;
                        const qLow = q.trim().toLowerCase();

                        return (
                          <Card key={g.tanggal} className="overflow-hidden">
                            <CardContent className="p-0">
                              <div className="space-y-2 border-b-2 border-[var(--line)] p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h3 className="inline-flex items-center gap-2 text-sm sm:text-base font-black">
                                    <CalendarDays className="h-4 w-4 text-[var(--green)] shrink-0" />
                                    <span>{fmtTanggalPanjang(g.tanggal)}</span>
                                  </h3>
                                  <div className="flex items-center gap-1.5">
                                    {denom > 0 && (
                                      <Badge variant="outline">
                                        {pct}% hadir
                                      </Badge>
                                    )}
                                    <Badge variant="green">
                                      {g.daftar.length} hadir
                                    </Badge>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--gray)]">
                                  {g.keg && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Megaphone className="h-3.5 w-3.5 text-[var(--red)]" />
                                      <b className="text-[var(--ink)]">
                                        {g.keg}
                                      </b>
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1.5">
                                    {g.otomatis ? (
                                      <Sparkles className="h-3.5 w-3.5" />
                                    ) : (
                                      <Zap className="h-3.5 w-3.5 text-[var(--green)]" />
                                    )}
                                    {g.otomatis
                                      ? "Otomatis: roster − tidak hadir"
                                      : "Tercatat langsung"}
                                  </span>
                                </div>
                              </div>

                              <div className="p-4">
                                {g.daftar.length === 0 ? (
                                  <p className="text-center text-xs font-semibold text-[var(--gray)]">
                                    Tidak ada — daftar anggota belum termuat.
                                  </p>
                                ) : (
                                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                                    {g.daftar.map((nama, i) => {
                                      const hit =
                                        qLow &&
                                        nama.toLowerCase().includes(qLow);
                                      return (
                                        <div
                                          key={`${g.tanggal}-${nama}`}
                                          className={cn(
                                            "flex items-center gap-2 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-bold",
                                            hit
                                              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                                              : "border-[var(--line)] bg-[var(--paper)]",
                                          )}
                                        >
                                          <span className="w-5 text-center font-mono text-[10px] font-black opacity-60">
                                            {i + 1}
                                          </span>
                                          <span className="truncate">
                                            {nama}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              {canManage && (
                                <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-[var(--line)] bg-[var(--paper-2)]/60 px-4 py-2.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openLangsung(g.tanggal)}
                                  >
                                    <Zap className="h-3.5 w-3.5" />
                                    <span>Absen Langsung</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setDeleteDayTarget(g.tanggal)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Hapus</span>
                                  </Button>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* =================== TAB REKAP PER PENGURUS =================== */
            <OsisPanel
              title="Rekap Kehadiran Per Pengurus"
              subtitle={`Total ${memberStats.totalSesi} sesi tercatat${tahunFokus ? ` · Periode ${tahunFokus}` : ""}`}
              icon={BarChart3}
              iconTone="yellow"
              contentClassName="p-0"
              action={
                <div className="w-48">
                  <Select
                    value={rekapSort}
                    onValueChange={(v) =>
                      setRekapSort(
                        v as "nama" | "hadir-desc" | "tidak-desc",
                      )
                    }
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tidak-desc">
                        Terbanyak Tidak Hadir
                      </SelectItem>
                      <SelectItem value="hadir-desc">
                        Kehadiran Tertinggi
                      </SelectItem>
                      <SelectItem value="nama">Nama A–Z</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              }
            >
              {memberStats.list.length === 0 ? (
                <div className="p-10 text-center text-xs font-semibold text-[var(--gray)]">
                  Belum ada data roster / kehadiran pada filter ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b-2 border-[var(--bd)] bg-[var(--paper-2)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                      <tr>
                        <th className="w-10 px-4 py-2.5">No</th>
                        <th className="px-4 py-2.5">Pengurus</th>
                        <th className="px-3 py-2.5 text-center">Hadir</th>
                        <th className="px-3 py-2.5 text-center">Izin</th>
                        <th className="px-3 py-2.5 text-center">Sakit</th>
                        <th className="px-3 py-2.5 text-center">Alpha</th>
                        <th className="w-36 px-4 py-2.5">Kehadiran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {memberStats.list.map((m, i) => (
                        <tr
                          key={m.nama}
                          className="hover:bg-[var(--paper-2)]/50"
                        >
                          <td className="px-4 py-2.5 font-bold text-[var(--gray)] tabular">
                            {i + 1}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-extrabold">{m.nama}</div>
                            {(m.jabatan || m.kelas) && (
                              <div className="text-[11px] font-semibold text-[var(--gray)]">
                                {[m.jabatan, m.kelas].filter(Boolean).join(" · ")}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center font-black text-[var(--green)] tabular">
                            {m.hadir}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-[var(--tone-amber-fg)] tabular">
                            {m.izin}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-[var(--tone-blue-fg)] tabular">
                            {m.sakit}
                          </td>
                          <td className="px-3 py-2.5 text-center font-black text-[var(--red)] tabular">
                            {m.alpha}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                                <div
                                  className={cn(
                                    "h-full",
                                    m.pct >= 80
                                      ? "bg-[var(--green)]"
                                      : m.pct >= 50
                                        ? "bg-[var(--yellow)]"
                                        : "bg-[var(--red)]",
                                  )}
                                  style={{ width: `${m.pct}%` }}
                                />
                              </div>
                              <span className="w-10 text-right text-xs font-black tabular">
                                {m.pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </OsisPanel>
          )}
        </section>
      </div>

      {/* =================== SHEET 1: TAMBAH / EDIT KETIDAKHADIRAN =================== */}
      <OsisSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        size="wide"
        title={
          editTanggal
            ? `Edit — ${fmtTanggalPanjang(editTanggal)}`
            : "Tambah Ketidakhadiran"
        }
        subtitle="Pilih pengurus di kiri lalu lengkapi status izin, sakit, atau alpha di kanan."
        icon={ClipboardCheck}
        iconTone="yellow"
        onSubmitShortcut={handleClickSaveForm}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={savingForm}
              onClick={() => setFormOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={savingForm}
              onClick={handleClickSaveForm}
            >
              {savingForm && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </Button>
          </>
        }
      >

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Left: Tanggal, Kegiatan, Roster Picker */}
            <div className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                <div className="space-y-1">
                  <Label htmlFor="abs-form-tgl">Tanggal</Label>
                  <Input
                    id="abs-form-tgl"
                    type="date"
                    value={formTanggal}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFormTanggal(next);
                      if (!editTanggal && formRows.length === 0 && next) {
                        preloadTanggalIntoForm(next);
                      }
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="abs-form-keg">Nama Kegiatan</Label>
                  <Input
                    id="abs-form-keg"
                    value={formKegiatan}
                    onChange={(e) => setFormKegiatan(e.target.value)}
                    placeholder={
                      isKegiatan
                        ? "cth: LDKS / Classmeeting"
                        : "cth: Kumpulan rutin"
                    }
                    maxLength={120}
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                  <span>Pilih Pengurus</span>
                  <Badge variant="outline">
                    {formPickerData.tersedia.length} tersedia
                  </Badge>
                </div>
                <Input
                  value={formSearch}
                  onChange={(e) => setFormSearch(e.target.value)}
                  placeholder="Ketik nama... (ketuk buat pilih)"
                  className="h-9"
                />
                <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                  {formPickerData.tersedia.length === 0 ? (
                    <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                      {rosterFokus.length > 0
                        ? "Semua anggota tersaring / sudah dipilih."
                        : "Memuat anggota..."}
                    </div>
                  ) : (
                    grupByTahun(formPickerData.tersedia).map(([th, items]) => (
                      <div key={String(th)} className="space-y-1">
                        <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-black uppercase text-[var(--gray)]">
                          <span>{labelTahun(th)}</span>
                          <span>{items.length}</span>
                        </div>
                        {items.map((p) => (
                          <button
                            key={`${p.nama}-${p.tahun ?? "x"}`}
                            type="button"
                            onClick={() => addFormPerson(p.nama)}
                            className="flex w-full items-center justify-between rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                              <span className="truncate">{p.nama}</span>
                            </span>
                            {p.kelas && (
                              <span className="ml-2 text-[10px] font-semibold text-[var(--gray)]">
                                {p.kelas}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ))
                  )}

                  {formPickerData.diblokir.length > 0 && (
                    <div className="space-y-1 pt-2">
                      <div className="px-1 text-[11px] font-black uppercase text-[var(--gray)]">
                        Sudah Tercatat Pada Tanggal Ini (
                        {formPickerData.diblokir.length})
                      </div>
                      {formPickerData.diblokir.map((p) => (
                        <div
                          key={`blk-${p.nama}-${p.tahun ?? "x"}`}
                          className="flex items-center justify-between rounded-[10px] border border-dashed border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs font-semibold text-[var(--gray)] opacity-75"
                        >
                          <span className="truncate">{p.nama}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {labelAbsensiStatus(p.status)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Selected Tidak Hadir Rows */}
            <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3">
              <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                <span>Tidak Hadir</span>
                <Badge variant="default">{formRows.length} dipilih</Badge>
              </div>
              <p className="text-[11px] font-semibold text-[var(--gray)]">
                Isi status dan alasan singkat untuk tiap pengurus yang dipilih
                (wajib diisi untuk Izin &amp; Sakit).
              </p>

              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {formRows.length === 0 ? (
                  <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-8 text-center text-xs font-semibold text-[var(--gray)]">
                    Belum ada pengurus dipilih. Ketuk nama di kolom sebelah
                    kiri.
                  </div>
                ) : (
                  formRows.map((row) => (
                    <div
                      key={row.key}
                      className="space-y-2 rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-black">
                          {row.nama}
                        </span>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-sm"
                          className="h-7 w-7"
                          onClick={() =>
                            setFormRows((prev) =>
                              prev.filter((x) => x.key !== row.key),
                            )
                          }
                          title="Hapus baris"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Select
                          value={row.status}
                          onValueChange={(v) =>
                            setFormRows((prev) =>
                              prev.map((x) =>
                                x.key === row.key
                                  ? {
                                      ...x,
                                      status: v as AbsensiTidakHadirStatus,
                                    }
                                  : x,
                              ),
                            )
                          }
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="izin">Izin</SelectItem>
                            <SelectItem value="sakit">Sakit</SelectItem>
                            <SelectItem value="alpha">Alpha</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          value={row.alasan}
                          onChange={(e) =>
                            setFormRows((prev) =>
                              prev.map((x) =>
                                x.key === row.key
                                  ? { ...x, alasan: e.target.value }
                                  : x,
                              ),
                            )
                          }
                          placeholder={
                            row.status === "alpha"
                              ? "Alasan (opsional)"
                              : "Alasan wajib diisi..."
                          }
                          maxLength={500}
                          className="h-9"
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

      </OsisSheet>

      {/* =================== SHEET 2: ABSEN LANGSUNG =================== */}
      <OsisSheet
        open={langsungOpen}
        onOpenChange={setLangsungOpen}
        size="wide"
        title="Absen Langsung"
        subtitle="Ketik nama lalu tekan Enter atau klik untuk menandai hadir secara kilat."
        icon={Zap}
        iconTone="yellow"
        badge="Kilat"
        badgeTone="edit"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={langsungBusy}
              onClick={() => setLangsungOpen(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              disabled={langsungBusy}
              onClick={() => {
                if (langsungData.belumSemua.length === 0) {
                  toast.success("Semua pengurus sudah tercatat.");
                  setLangsungOpen(false);
                } else {
                  setConfirmSelesaiLangsung(true);
                }
              }}
            >
              {langsungBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <Check className="h-4 w-4" />
              <span>
                {selesaiProgress
                  ? `Menyimpan ${selesaiProgress}...`
                  : `Selesai (${langsungData.belumSemua.length} sisa → Alpha)`}
              </span>
            </Button>
          </>
        }
      >

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Left: Progress + Controls + Belum Hadir */}
            <div className="space-y-3">
              <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] p-4 text-[var(--inv-fg)] shadow-[3px_3px_0_var(--sh)]">
                <div className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--yellow)]">
                  {langsungKegiatan.trim() || "(tanpa kegiatan)"}
                </div>
                <div className="text-xs font-semibold opacity-80">
                  {fmtTanggalPanjang(langsungTanggal)}
                </div>
                <div className="mt-2 text-xl font-black">
                  {langsungData.hadirCount} / {langsungData.total} HADIR
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-white/25 bg-white/15">
                  <div
                    className="h-full bg-[var(--yellow)] transition-[width] duration-300"
                    style={{
                      width: `${langsungData.total > 0 ? Math.round((langsungData.hadirCount / langsungData.total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="lgs-tgl">Tanggal</Label>
                    <Input
                      id="lgs-tgl"
                      type="date"
                      value={langsungTanggal}
                      onChange={(e) => setLangsungTanggal(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="lgs-keg">Nama Kegiatan</Label>
                    <Input
                      id="lgs-keg"
                      value={langsungKegiatan}
                      onChange={(e) => setLangsungKegiatan(e.target.value)}
                      placeholder={
                        isKegiatan
                          ? "cth: LDKS / Classmeeting"
                          : "cth: Kumpulan rutin"
                      }
                      maxLength={120}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="lgs-search">
                    Cari pengurus (↑↓ + Enter)
                  </Label>
                  <Input
                    id="lgs-search"
                    value={langsungSearch}
                    onChange={(e) => {
                      setLangsungSearch(e.target.value);
                      setLangsungActiveIdx(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setLangsungActiveIdx((i) =>
                          langsungData.belum.length > 0
                            ? (i + 1) % langsungData.belum.length
                            : 0,
                        );
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setLangsungActiveIdx((i) =>
                          langsungData.belum.length > 0
                            ? (i - 1 + langsungData.belum.length) %
                              langsungData.belum.length
                            : 0,
                        );
                      } else if (e.key === "Enter") {
                        e.preventDefault();
                        if (langsungData.belum.length === 0) return;
                        const pick =
                          langsungData.belum.length === 1
                            ? langsungData.belum[0]
                            : langsungData.belum[langsungActiveIdx] ||
                              langsungData.belum[0];
                        if (pick) void handleTandaiHadir(pick.nama);
                      }
                    }}
                    placeholder="Ketik nama lalu Enter..."
                  />
                </div>

                <div className="flex items-center justify-between pt-1 text-xs font-black uppercase text-[var(--gray)]">
                  <span>Belum Hadir</span>
                  <Badge variant="outline">{langsungData.belum.length}</Badge>
                </div>

                <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                  {langsungData.belum.length === 0 ? (
                    <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                      {rosterFokus.length > 0
                        ? "Semua anggota tersaring / sudah tercatat."
                        : "Memuat anggota..."}
                    </div>
                  ) : (
                    langsungData.belum.map((p, i) => {
                      const active = i === langsungActiveIdx;
                      return (
                        <button
                          key={`${p.nama}-${p.tahun ?? "x"}`}
                          type="button"
                          disabled={langsungBusy}
                          onClick={() => void handleTandaiHadir(p.nama)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-[10px] border-2 px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer disabled:opacity-50",
                            active
                              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                              : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                          )}
                        >
                          <span className="truncate">{p.nama}</span>
                          <span className="ml-2 shrink-0 text-[10px] font-black uppercase">
                            Hadir
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Right: Sudah Hadir + Izin/Sakit/Alpha */}
            <div className="space-y-3">
              <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3">
                <div className="flex items-center justify-between text-xs font-black uppercase">
                  <span className="inline-flex items-center gap-1.5 text-[var(--green)]">
                    <CheckCircle2 className="h-4 w-4" />
                    Sudah Hadir
                  </span>
                  <Badge variant="green">
                    {langsungData.sudah.length} orang
                  </Badge>
                </div>
                <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
                  {langsungData.sudah.length === 0 ? (
                    <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                      Belum ada yang hadir.
                    </div>
                  ) : (
                    langsungData.sudah.map((p) => (
                      <div
                        key={`done-${p.nama}-${p.tahun ?? "x"}`}
                        className="flex items-center justify-between gap-2 rounded-[10px] border-2 border-[var(--green)]/40 bg-[var(--green-bg)] px-3 py-1.5 text-xs font-bold"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate text-[var(--green)]">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{p.nama}</span>
                        </span>
                        <button
                          type="button"
                          disabled={langsungBusy}
                          onClick={() => void handleBatalHadir(p.nama)}
                          title="Batalkan (salah pencet)"
                          className="rounded p-1 text-[var(--gray)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3">
                <div className="flex items-center justify-between text-xs font-black uppercase">
                  <span className="inline-flex items-center gap-1.5">
                    <UserX className="h-4 w-4 text-[var(--red)]" />
                    Izin / Sakit / Alpha
                  </span>
                  <Badge variant="secondary">
                    {langsungData.blokir.length} orang
                  </Badge>
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                  {langsungData.blokir.length === 0 ? (
                    <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                      Tidak ada.
                    </div>
                  ) : (
                    langsungData.blokir.map((p) => (
                      <div
                        key={`blk-lgs-${p.nama}-${p.tahun ?? "x"}`}
                        className="flex items-center justify-between rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold"
                      >
                        <span className="truncate">{p.nama}</span>
                        <Badge variant={statusBadgeVariant(p.status)}>
                          {labelAbsensiStatus(p.status)}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

      </OsisSheet>

      {/* =================== SHEET 3: PENGATURAN TAHUN AKTIF =================== */}
      <OsisSheet
        open={settingOpen}
        onOpenChange={setSettingOpen}
        size="wide"
        title="Tahun Aktif Absensi"
        subtitle={`Atur tahun roster yang aktif untuk absensi angkatan ini (${angkatanAktifObj?.kode || angkatanAktifObj?.nama || "Angkatan"}).`}
        icon={SlidersHorizontal}
        iconTone="amber"
        badge="Atur"
        badgeTone="edit"
        onSubmitShortcut={() => void handleSaveSetting()}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={savingSetting}
              onClick={() => setSettingOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={savingSetting}
              onClick={() => void handleSaveSetting()}
            >
              {savingSetting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan Pengaturan</span>
            </Button>
          </>
        }
      >

          {settingDraft && (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Left: Angkatan Config */}
              <div className="space-y-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase">
                  <GraduationCap className="h-4 w-4 text-[var(--red)]" />
                  <span>Tahun Aktif Angkatan Ini</span>
                </div>
                <p className="text-[11px] font-semibold text-[var(--gray)]">
                  Pilih tahun roster yang tampil di tab periode, Absen Langsung,
                  dan Tambah Data.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {settingDraft.tahunList.map((y) => {
                    const checked = settingDraft.tahunAktif.includes(y);
                    const cnt = rosterCountMapAll.get(y) || 0;
                    return (
                      <button
                        key={y}
                        type="button"
                        onClick={() => {
                          setSettingDraft((prev) => {
                            if (!prev) return prev;
                            const nextAktif = checked
                              ? prev.tahunAktif.filter((x) => x !== y)
                              : [...prev.tahunAktif, y].sort((a, b) => a - b);
                            let nextDef = prev.tahunDefault;
                            if (!checked && nextDef == null) nextDef = y;
                            if (nextDef != null && !nextAktif.includes(nextDef)) {
                              nextDef = nextAktif[0] ?? null;
                            }
                            return {
                              ...prev,
                              tahunAktif: nextAktif,
                              tahunDefault: nextDef,
                            };
                          });
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer",
                          checked
                            ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
                        )}
                      >
                        <span>{y}</span>
                        {cnt > 0 && (
                          <span className="text-[10px] opacity-80">
                            ({cnt})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={2000}
                    max={2100}
                    value={settingAddInput}
                    onChange={(e) => setSettingAddInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSettingYear();
                      }
                    }}
                    placeholder="Tambah tahun (mis. 2028)"
                    className="h-9"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddSettingYear}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah</span>
                  </Button>
                </div>

                <div className="space-y-1">
                  <Label>Tahun Default Saat Halaman Dibuka</Label>
                  <Select
                    value={
                      settingDraft.tahunDefault != null
                        ? String(settingDraft.tahunDefault)
                        : "__auto__"
                    }
                    onValueChange={(v) => {
                      const val = v === "__auto__" ? null : parseInt(v, 10);
                      setSettingDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              tahunDefault: val,
                              tahunAktif:
                                val != null && !prev.tahunAktif.includes(val)
                                  ? [...prev.tahunAktif, val].sort(
                                      (a, b) => a - b,
                                    )
                                  : prev.tahunAktif,
                            }
                          : prev,
                      );
                    }}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__auto__">
                        Otomatis (mengikuti urutan)
                      </SelectItem>
                      {settingDraft.tahunAktif.map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                          {rosterCountMapAll.get(y)
                            ? ` (${rosterCountMapAll.get(y)} org)`
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Right: Global Periode Master */}
              <div className="space-y-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--surface)] p-3.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase">
                  <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>Periode Aktif Global (Master DB)</span>
                </div>
                <p className="text-[11px] font-semibold text-[var(--gray)]">
                  Menentukan status aktif bawaan di tabel periode apabila
                  angkatan belum memiliki pengaturan khusus.
                </p>

                {(() => {
                  const allGlobal = [
                    ...new Set([
                      ...periodeSemua.map((p) => p.tahun),
                      ...settingDraft.tahunList,
                    ]),
                  ].sort((a, b) => a - b);
                  const visible = allGlobal.filter(
                    (y) =>
                      settingDraft.showArsip ||
                      y >= 2024 ||
                      settingDraft.periodeAktif.includes(y) ||
                      settingDraft.addedYears.includes(y) ||
                      angkatanYears.includes(y),
                  );
                  const hiddenCnt = allGlobal.length - visible.length;
                  return (
                    <div className="flex flex-wrap gap-1.5">
                      {visible.map((y) => {
                        const checked = settingDraft.periodeAktif.includes(y);
                        return (
                          <button
                            key={y}
                            type="button"
                            onClick={() => {
                              setSettingDraft((prev) => {
                                if (!prev) return prev;
                                const next = checked
                                  ? prev.periodeAktif.filter((x) => x !== y)
                                  : [...prev.periodeAktif, y].sort(
                                      (a, b) => a - b,
                                    );
                                return { ...prev, periodeAktif: next };
                              });
                            }}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer",
                              checked
                                ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                                : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]",
                            )}
                          >
                            <span>{y}</span>
                          </button>
                        );
                      })}

                      {(hiddenCnt > 0 || settingDraft.showArsip) && (
                        <button
                          type="button"
                          onClick={() =>
                            setSettingDraft((prev) =>
                              prev
                                ? { ...prev, showArsip: !prev.showArsip }
                                : prev,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--gray)] hover:border-[var(--bd)] cursor-pointer"
                        >
                          {settingDraft.showArsip ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              <span>Sembunyikan arsip</span>
                            </>
                          ) : (
                            <>
                              <Archive className="h-3.5 w-3.5" />
                              <span>{hiddenCnt} arsip lama</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

      </OsisSheet>

      {/* =================== SHEET 4: EDIT SATU BARIS =================== */}
      <OsisSheet
        open={Boolean(singleEditRow)}
        onOpenChange={(o) => {
          if (!o) setSingleEditRow(null);
        }}
        size="compact"
        title={`Edit Catatan — ${singleEditRow?.nama || ""}`}
        subtitle="Perbarui status, alasan, tanggal, atau nama kegiatan untuk baris ini."
        icon={FileText}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={savingSingle}
              onClick={() => setSingleEditRow(null)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="abs-single-edit-form"
              disabled={savingSingle}
            >
              {savingSingle && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </Button>
          </>
        }
      >
          <form
            id="abs-single-edit-form"
            onSubmit={(e) => void handleSaveSingleEdit(e)}
            className="space-y-3"
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Tanggal</Label>
                <Input
                  type="date"
                  value={singleEditState.tanggal}
                  onChange={(e) =>
                    setSingleEditState((s) => ({
                      ...s,
                      tanggal: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select
                  value={singleEditState.status}
                  onValueChange={(v) =>
                    setSingleEditState((s) => ({
                      ...s,
                      status: v as AbsensiTidakHadirStatus,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="izin">Izin</SelectItem>
                    <SelectItem value="sakit">Sakit</SelectItem>
                    <SelectItem value="alpha">Alpha</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Nama Kegiatan</Label>
              <Input
                value={singleEditState.kegiatan}
                onChange={(e) =>
                  setSingleEditState((s) => ({
                    ...s,
                    kegiatan: e.target.value,
                  }))
                }
                maxLength={120}
              />
            </div>
            <div className="space-y-1">
              <Label>Alasan</Label>
              <Input
                value={singleEditState.alasan}
                onChange={(e) =>
                  setSingleEditState((s) => ({ ...s, alasan: e.target.value }))
                }
                placeholder={
                  singleEditState.status === "alpha"
                    ? "Opsional"
                    : "Wajib diisi untuk izin/sakit"
                }
                maxLength={500}
              />
            </div>

          </form>
      </OsisSheet>

      {/* =================== MODAL 5: ABSEN QR PANEL =================== */}
      <AbsensiQrPanel
        open={qrOpen}
        onOpenChange={setQrOpen}
        initialTab={qrTab}
        initialSesiId={qrSesiId}
        target={mode}
        contextLabel={
          tahunFokus
            ? `${pageTitle} · Periode ${tahunFokus}`
            : pageTitle
        }
        angkatanId={angkatanIdUntukFokus}
        tahunRoster={tahunFokus}
        tahunOptions={tahunAktifList}
        tanggalDefault={filterTanggal || hariIniIso()}
        roster={qrRoster}
        onPublished={handleQrPublished}
      />

      {/* =================== CONFIRM DIALOGS =================== */}
      <ConfirmDialog
        open={confirmKosongkan}
        onOpenChange={setConfirmKosongkan}
        title="Kosongkan Data Ketidakhadiran?"
        description={`Kosongkan data ketidakhadiran ${fmtTanggalPanjang(editTanggal || tanggalDimuat)}? Baris izin/sakit/alpha hari itu akan dihapus (data hadir tidak ikut).`}
        confirmLabel="Ya, Kosongkan"
        variant="destructive"
        loading={savingForm}
        onConfirm={executeSaveForm}
      />

      <ConfirmDialog
        open={Boolean(deleteRowTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteRowTarget(null);
        }}
        title="Hapus Catatan Absensi?"
        description={
          deleteRowTarget
            ? `Hapus catatan ${labelAbsensiStatus(deleteRowTarget.status)} untuk ${deleteRowTarget.nama} pada ${fmtTanggalPendek(deleteRowTarget.tanggal)}?`
            : ""
        }
        confirmLabel="Hapus"
        variant="destructive"
        loading={deletingBusy}
        onConfirm={handleConfirmDeleteRow}
      />

      <ConfirmDialog
        open={Boolean(deleteDayTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteDayTarget(null);
        }}
        title="Hapus Semua Data Hari Ini?"
        description={
          deleteDayTarget
            ? `Hapus semua data absensi${tahunFokus ? ` periode ${tahunFokus}` : ""} (${fmtTanggalPanjang(deleteDayTarget)})?\n\n${deleteDayRowsCount.total} baris${deleteDayRowsCount.hadir ? ` (termasuk ${deleteDayRowsCount.hadir} hadir)` : ""} akan dihapus dari semua tab.`
            : ""
        }
        confirmLabel="Hapus Hari Ini"
        variant="destructive"
        loading={deletingBusy}
        onConfirm={handleConfirmDeleteDay}
      />

      <ConfirmDialog
        open={confirmSelesaiLangsung}
        onOpenChange={setConfirmSelesaiLangsung}
        title="Selesaikan Absen Langsung?"
        description={`Selesaikan absensi "${langsungKegiatan.trim() || "(tanpa kegiatan)"}" (${fmtTanggalPanjang(langsungTanggal)})?\n\n${langsungData.belumSemua.length} pengurus yang belum hadir akan dicatat Alpha tanpa keterangan.`}
        confirmLabel="Selesaikan & Tandai Alpha"
        variant="default"
        loading={langsungBusy}
        onConfirm={handleConfirmSelesaiLangsung}
      />
    </div>
  );
}
