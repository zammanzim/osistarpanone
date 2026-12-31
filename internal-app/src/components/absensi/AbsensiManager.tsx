import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  Database,
  Plus,
  QrCode,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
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
  fmtTanggalPanjang,
  fmtTanggalPendek,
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
  type QrTabId,
} from "@/components/absensi/AbsensiQrBanner";
import {
  buildAbsensiQrNavState,
  buildAbsensiQrUrl,
} from "@/components/absensi/AbsensiQrShared";
import { AbsensiLangsungSheet } from "@/components/absensi/manager/AbsensiLangsungSheet";
import { AbsensiSettingSheet } from "@/components/absensi/manager/AbsensiSettingSheet";
import { AbsensiSidebar } from "@/components/absensi/manager/AbsensiSidebar";
import { AbsensiTabHadir } from "@/components/absensi/manager/AbsensiTabHadir";
import { AbsensiTabRekap } from "@/components/absensi/manager/AbsensiTabRekap";
import { AbsensiTabTidakHadir } from "@/components/absensi/manager/AbsensiTabTidakHadir";
import {
  AbsensiTidakHadirSheet,
  type AbsensiFormMode,
} from "@/components/absensi/manager/AbsensiTidakHadirSheet";
import { useAbsensiDerived } from "@/components/absensi/manager/useAbsensiDerived";
import type {
  DraftTidakHadirRow,
  RosterPerson,
  SettingDraft,
} from "@/components/absensi/manager/absensi-manager-helpers";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import {
  OsisGoPill,
  OsisHero,
  OsisPanel,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export interface AbsensiManagerProps {
  mode: AbsensiMode;
}

export function AbsensiManager({ mode }: AbsensiManagerProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, angkatanAktif, angkatanAktifObj, angkatanList, bisa, butuh } =
    useAuth();

  const canManage = bisa("absensi");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const isKegiatan = mode === "kegiatan";
  const pageTitle = isKegiatan ? "Absensi Kegiatan" : "Absensi Pengurus";
  const pageSub = isKegiatan
    ? "Catatan kehadiran anggota OSIS dalam setiap kegiatan, termasuk keterangan izin, sakit dan tanpa keterangan melalui sistem absensi QR yang dapat dijadwalkan."
    : "Catatan kehadiran pengurus dalam setiap kumpulan rutin, termasuk keterangan izin, sakit dan tanpa keterangan melalui sistem absensi QR yang dapat dijadwalkan.";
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

  // ================= FORM KETIDAKHADIRAN & EDIT KEGIATAN STATE =================
  const [formOpen, setFormOpen] = React.useState(false);
  const [formMode, setFormMode] = React.useState<AbsensiFormMode>("create");
  const [editTanggal, setEditTanggal] = React.useState<string | null>(null);
  const [tanggalDimuat, setTanggalDimuat] = React.useState<string | null>(null);
  const [formTanggal, setFormTanggal] = React.useState(() => hariIniIso());
  const [formKegiatan, setFormKegiatan] = React.useState("");
  const [formSearch, setFormSearch] = React.useState("");
  const [formRows, setFormRows] = React.useState<DraftTidakHadirRow[]>([]);
  const [savingForm, setSavingForm] = React.useState(false);
  const [confirmKosongkan, setConfirmKosongkan] = React.useState(false);

  // ================= DELETE DAY STATE =================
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
  const {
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
  } = useAbsensiDerived({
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
  });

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
    setFormMode("create");
    setEditTanggal(null);
    setFormTanggal(tDef);
    setFormSearch("");
    preloadTanggalIntoForm(tDef);
    setFormOpen(true);
  }

  function findKegiatanForDate(tgl: string): string {
    const tglRows = cacheAktif.filter((r) => String(r.tanggal) === tgl);
    return (
      tglRows
        .filter((r) => cocokFokus(r.nama, r.status === "hadir"))
        .map((r) => String(r.kegiatan || "").trim())
        .find(Boolean) ||
      tglRows.map((r) => String(r.kegiatan || "").trim()).find(Boolean) ||
      ""
    );
  }

  function openEditKegiatan(tgl: string) {
    if (!butuh("absensi")) return;
    setFormMode("kegiatan");
    setEditTanggal(tgl);
    setTanggalDimuat(null);
    setFormTanggal(tgl);
    setFormKegiatan(findKegiatanForDate(tgl));
    setFormOpen(true);
  }

  function openEditPengurus(tgl: string) {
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

    setFormMode("pengurus");
    setEditTanggal(tgl);
    setTanggalDimuat(null);
    setFormTanggal(tgl);
    setFormKegiatan(findKegiatanForDate(tgl));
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

  const absensiDraftKey = React.useMemo(
    () =>
      makeDraftKey(
        user?.id,
        `absensi-${mode}`,
        `${formMode}:${editTanggal || "create"}`,
      ),
    [user?.id, mode, formMode, editTanggal],
  );

  const absensiDraftData = React.useMemo(
    () => ({
      formTanggal,
      formKegiatan,
      formRows,
      tanggalDimuat,
    }),
    [formTanggal, formKegiatan, formRows, tanggalDimuat],
  );

  const {
    restored: absensiDraftRestored,
    savedAt: absensiDraftSavedAt,
    clearDraft: clearAbsensiDraft,
  } = useFormDraft({
    draftKey: absensiDraftKey,
    active: formOpen,
    data: absensiDraftData,
    isDirty: (d) =>
      formMode !== "create" ||
      Boolean(
        d.formKegiatan.trim() ||
          d.formRows.length > 0 ||
          (d.formTanggal && d.formTanggal !== (filterTanggal || hariIniIso())),
      ),
    onRestoreData: (saved) => {
      if (typeof saved.formTanggal === "string") {
        setFormTanggal(saved.formTanggal);
      }
      if (typeof saved.formKegiatan === "string") {
        setFormKegiatan(saved.formKegiatan);
      }
      if (formMode !== "kegiatan" && Array.isArray(saved.formRows)) {
        setFormRows(saved.formRows);
      }
      if (
        formMode === "create" &&
        (saved.tanggalDimuat === null || typeof saved.tanggalDimuat === "string")
      ) {
        setTanggalDimuat(saved.tanggalDimuat);
      }
    },
  });

  function handleDiscardAbsensiDraft() {
    clearAbsensiDraft();
    if (formMode === "kegiatan" && editTanggal) {
      setFormTanggal(editTanggal);
      setFormKegiatan(findKegiatanForDate(editTanggal));
    } else if (formMode === "pengurus" && editTanggal) {
      const rows = cacheAktif
        .filter(
          (r) =>
            String(r.tanggal) === editTanggal &&
            r.status !== "hadir" &&
            cocokFokus(r.nama),
        )
        .slice()
        .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
      setFormTanggal(editTanggal);
      setFormKegiatan(findKegiatanForDate(editTanggal));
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
    } else {
      const tDef = filterTanggal || hariIniIso();
      setFormTanggal(tDef);
      setFormSearch("");
      preloadTanggalIntoForm(tDef);
    }
    toast.info("Draft absensi dibuang.");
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
      clearAbsensiDraft();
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

  async function executeSaveKegiatan() {
    if (!user || !butuh("absensi") || savingForm || !editTanggal) return;
    if (!formTanggal) {
      toast.error("Tanggal wajib diisi.");
      return;
    }
    const kegiatanClean = formKegiatan.trim().slice(0, 120);
    const targetRows = cacheAktif.filter(
      (r) =>
        String(r.tanggal) === editTanggal &&
        cocokFokus(r.nama, r.status === "hadir"),
    );
    if (targetRows.length === 0) {
      toast.error("Tidak ada data pada tanggal ini.");
      return;
    }

    if (formTanggal !== editTanggal) {
      const targetIdSet = new Set(targetRows.map((r) => r.id));
      const existingOnDest = new Set(
        cacheAktif
          .filter(
            (r) =>
              String(r.tanggal) === formTanggal && !targetIdSet.has(r.id),
          )
          .map((r) => normText(r.nama)),
      );
      const conflict = targetRows.find((r) =>
        existingOnDest.has(normText(r.nama)),
      );
      if (conflict) {
        toast.error(
          `${conflict.nama} sudah tercatat pada ${fmtTanggalPendek(formTanggal)}.`,
        );
        return;
      }
    }

    setSavingForm(true);
    try {
      const BATCH = 6;
      for (let i = 0; i < targetRows.length; i += BATCH) {
        await Promise.all(
          targetRows.slice(i, i + BATCH).map((r) =>
            updateAbsensi(mode, {
              userId: user.id,
              id: r.id,
              tanggal: formTanggal,
              nama: r.nama,
              status: r.status,
              alasan: r.alasan,
              kegiatan: kegiatanClean,
            }),
          ),
        );
      }

      if (filterTanggal === editTanggal && formTanggal !== editTanggal) {
        setFilterTanggal(formTanggal);
      }
      toast.success("Detail kegiatan diperbarui!");
      void aktivitasCatat(
        logAction,
        pageTitle,
        `Edit kegiatan ${formTanggal}${kegiatanClean ? ` · ${kegiatanClean}` : ""}`,
        user,
      );
      clearAbsensiDraft();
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
    if (formMode === "kegiatan") {
      void executeSaveKegiatan();
      return;
    }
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

  // ================= DELETE DAY =================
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

  // ================= QR NAVIGATION =================
  const handleOpenQr = React.useCallback(
    (initialTab: QrTabId, sesiId?: number | null) => {
      navigate(
        buildAbsensiQrUrl({
          tab: initialTab,
          sesiId,
        }),
        {
          state: buildAbsensiQrNavState({
            target: mode,
            tahun: tahunFokus,
            tanggal: filterTanggal || hariIniIso(),
          }),
        },
      );
    },
    [navigate, mode, tahunFokus, filterTanggal],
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
        title={isKegiatan ? "ABSENSI KEGIATAN" : "ABSENSI PENGURUS"}
        subtitle={pageSub}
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
              <OsisGoPill
                to={buildAbsensiQrUrl({
                  tab: canManage ? "kelola" : "scan",
                })}
                state={buildAbsensiQrNavState({
                  target: mode,
                  tahun: tahunFokus,
                  tanggal: filterTanggal || hariIniIso(),
                })}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Absen QR</span>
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
      <OsisWorkspace
        mainLabel="Daftar Absen"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <AbsensiSidebar
          viewTab={viewTab}
          statsHadir={statsHadir}
          statsTidakHadir={statsTidakHadir}
          filterStatus={filterStatus}
          filterTanggal={filterTanggal}
          q={q}
          canManage={canManage}
          tahunAktifList={tahunAktifList}
          tahunFokus={tahunFokus}
          rosterCountPerTahun={rosterCountPerTahun}
          dateRail={dateRail}
          topList={topList}
          onToggleFilterStatus={(st) => {
            setFilterStatus((cur) => (cur === st ? "" : st));
            setMobileTab("main");
          }}
          onOpenSetting={openSettingModal}
          onSelectTahunFokus={handleSelectTahunFokus}
          onSelectTanggal={(tgl) => {
            setFilterTanggal(tgl);
            setMobileTab("main");
          }}
          onToggleTopPerson={(nama) => {
            setQ(nama);
            setMobileTab("main");
          }}
        />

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
                <OsisDatePicker
                  id="absFilterTgl"
                  size="sm"
                  type="date"
                  value={filterTanggal}
                  onChange={setFilterTanggal}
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
            <AbsensiTabTidakHadir
              isKegiatan={isKegiatan}
              canManage={canManage}
              allTidakHadirCount={allTidakHadir.length}
              filteredTidakHadirCount={filteredTidakHadir.length}
              filterTanggal={filterTanggal}
              q={q}
              filterStatus={filterStatus}
              tidakHadirByMonth={tidakHadirByMonth}
              cacheAktif={cacheAktif}
              cocokFokus={cocokFokus}
              onCreateForm={openCreateForm}
              onResetFilters={resetFilters}
              onEditKegiatan={openEditKegiatan}
              onEditPengurus={openEditPengurus}
              onOpenLangsung={openLangsung}
              onDeleteDay={setDeleteDayTarget}
            />
          ) : viewTab === "hadir" ? (
            <AbsensiTabHadir
              canManage={canManage}
              filterTanggal={filterTanggal}
              q={q}
              hadirGroupsCount={hadirGroups.length}
              hadirByMonth={hadirByMonth}
              onResetFilters={resetFilters}
              onEditKegiatan={openEditKegiatan}
              onEditPengurus={openEditPengurus}
              onOpenLangsung={openLangsung}
              onDeleteDay={setDeleteDayTarget}
            />
          ) : (
            <AbsensiTabRekap
              totalSesi={memberStats.totalSesi}
              tahunFokus={tahunFokus}
              rekapSort={rekapSort}
              onRekapSortChange={setRekapSort}
              list={memberStats.list}
            />
          )}
        </section>
      </OsisWorkspace>

      <AbsensiTidakHadirSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        formMode={formMode}
        isKegiatan={isKegiatan}
        editTanggal={editTanggal}
        savingForm={savingForm}
        formTanggal={formTanggal}
        onFormTanggalChange={(next) => {
          setFormTanggal(next);
          if (formMode === "create" && !editTanggal && formRows.length === 0 && next) {
            preloadTanggalIntoForm(next);
          }
        }}
        formKegiatan={formKegiatan}
        setFormKegiatan={setFormKegiatan}
        formSearch={formSearch}
        setFormSearch={setFormSearch}
        formPickerData={formPickerData}
        rosterFokusCount={rosterFokus.length}
        formRows={formRows}
        setFormRows={setFormRows}
        onAddPerson={addFormPerson}
        onSave={handleClickSaveForm}
        draftBanner={
          <FormDraftBanner
            visible={absensiDraftRestored}
            savedAt={absensiDraftSavedAt}
            onDiscard={handleDiscardAbsensiDraft}
          />
        }
      />

      <AbsensiLangsungSheet
        open={langsungOpen}
        onOpenChange={setLangsungOpen}
        isKegiatan={isKegiatan}
        langsungBusy={langsungBusy}
        selesaiProgress={selesaiProgress}
        langsungTanggal={langsungTanggal}
        setLangsungTanggal={setLangsungTanggal}
        langsungKegiatan={langsungKegiatan}
        setLangsungKegiatan={setLangsungKegiatan}
        langsungSearch={langsungSearch}
        setLangsungSearch={setLangsungSearch}
        langsungActiveIdx={langsungActiveIdx}
        setLangsungActiveIdx={setLangsungActiveIdx}
        langsungData={langsungData}
        rosterFokusCount={rosterFokus.length}
        onTandaiHadir={(nama) => void handleTandaiHadir(nama)}
        onBatalHadir={(nama) => void handleBatalHadir(nama)}
        onRequestSelesai={() => {
          if (langsungData.belumSemua.length === 0) {
            toast.success("Semua pengurus sudah tercatat.");
            setLangsungOpen(false);
          } else {
            setConfirmSelesaiLangsung(true);
          }
        }}
      />

      <AbsensiSettingSheet
        open={settingOpen}
        onOpenChange={setSettingOpen}
        angkatanLabel={
          angkatanAktifObj?.kode || angkatanAktifObj?.nama || "Angkatan"
        }
        savingSetting={savingSetting}
        settingDraft={settingDraft}
        setSettingDraft={setSettingDraft}
        settingAddInput={settingAddInput}
        setSettingAddInput={setSettingAddInput}
        rosterCountMapAll={rosterCountMapAll}
        periodeSemua={periodeSemua}
        angkatanYears={angkatanYears}
        onAddSettingYear={handleAddSettingYear}
        onSaveSetting={() => void handleSaveSetting()}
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
