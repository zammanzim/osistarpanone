import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  Camera,
  ClipboardCheck,
  CreditCard,
  Database,
  History,
  Layers,
  Loader2,
  Maximize2,
  Play,
  Plus,
  QrCode,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAnggotaList, type AnggotaRow } from "@/api/anggota";
import {
  fetchAbsensiAcara,
  fetchAbsensiConfig,
  fetchAbsensiPanitia,
  fetchPeriodeList,
  fmtJam,
  fmtTanggalPendek,
  hariIniIso,
  labelAbsensiStatus,
  normText,
  pesanQr,
  qrAbsenDraftHapus,
  qrAbsenDraftSet,
  qrAbsenScanKartu,
  qrAbsenScanSesi,
  qrAbsenSesiBatal,
  qrAbsenSesiBuat,
  qrAbsenSesiPublikAtur,
  qrAbsenSesiPublish,
  qrAbsenSesiUbah,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
  type QrTarget,
} from "@/api/absensi";
import {
  fetchQrSesiOverview,
  generateRandomPin,
  sesiTitle,
  targetLabel,
  toLocalDateTimeVal,
  type QrAcaraInfo,
  type QrRosterCandidate,
  type QrTabId,
} from "@/components/absensi/AbsensiQrShared";
import { playBeep, type ScanFeedback } from "@/components/absensi/qr/qr-runtime";
import { QrActiveSessionView } from "@/components/absensi/qr/QrActiveSessionView";
import { QrCreateSesiSheet } from "@/components/absensi/qr/QrCreateSesiSheet";
import { QrEditJadwalSheet } from "@/components/absensi/qr/QrEditJadwalSheet";
import { QrKartuTab } from "@/components/absensi/qr/QrKartuTab";
import { QrScanTab } from "@/components/absensi/qr/QrScanTab";
import { useQrTokens } from "@/components/absensi/qr/useQrTokens";
import { OsisFab, type OsisFabAction } from "@/components/osis/OsisFab";
import {
  OsisGoPill,
  OsisHero,
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";

function parseTarget(raw: string | null): QrTarget {
  if (raw === "kegiatan" || raw === "panitia" || raw === "rutin") return raw;
  return "rutin";
}

function parseTab(raw: string | null, canManage: boolean): QrTabId {
  if (raw === "scan" || raw === "kartu") return raw;
  if (raw === "kelola" && canManage) return "kelola";
  return canManage ? "kelola" : "scan";
}

export function AbsensiQrPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const {
    user,
    angkatanAktif,
    angkatanAktifObj,
    angkatanList,
    isSimulasi,
    simulasi,
    bisa,
    butuh,
  } = useAuth();

  const canManage = bisa("absensi");
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");

  const initTarget = parseTarget(searchParams.get("target"));
  const initTab = parseTab(searchParams.get("tab"), canManage);
  const initSesiParam = Number(searchParams.get("sesi") || 0);
  const initAcaraParam = Number(searchParams.get("acara") || 0);
  const initTahunParam = Number(searchParams.get("tahun") || 0);
  const initTglParam = searchParams.get("tgl") || "";
  const initKegParam = searchParams.get("keg") || "";

  const [tab, setTab] = React.useState<QrTabId>(initTab);
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [sesiAktifId, setSesiAktifId] = React.useState<number | null>(
    initSesiParam > 0 ? initSesiParam : null,
  );
  const [opMode, setOpMode] = React.useState<"tampil" | "scan">("tampil");
  const [bigQr, setBigQr] = React.useState(false);

  // Create session sheet state
  const [createOpen, setCreateOpen] = React.useState(false);
  const [formTarget, setFormTarget] = React.useState<QrTarget>(initTarget);
  const [selectedAcaraId, setSelectedAcaraId] = React.useState<number | null>(
    initAcaraParam > 0 ? initAcaraParam : null,
  );
  const [formTanggal, setFormTanggal] = React.useState(
    () => initTglParam || hariIniIso(),
  );
  const [formKegiatan, setFormKegiatan] = React.useState(initKegParam);
  const [formTahun, setFormTahun] = React.useState<string>(
    initTahunParam > 0 ? String(initTahunParam) : "__all__",
  );
  const [formTahunTouched, setFormTahunTouched] = React.useState(
    initTahunParam > 0,
  );
  const [formPublish, setFormPublish] = React.useState(() =>
    toLocalDateTimeVal(new Date(Date.now() + 30 * 60_000)),
  );
  const [formPreset, setFormPreset] = React.useState<number | null>(30);
  const [formAutoAlpha, setFormAutoAlpha] = React.useState(false);
  const [formAllowPublik, setFormAllowPublik] = React.useState(false);
  const [formUsePin, setFormUsePin] = React.useState(false);
  const [formPinPublik, setFormPinPublik] = React.useState("");
  const [creatingSesi, setCreatingSesi] = React.useState(false);
  const [savingPublik, setSavingPublik] = React.useState(false);

  // Manual draft picker
  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualStatus, setManualStatus] =
    React.useState<AbsensiStatus>("hadir");
  const [manualAlasan, setManualAlasan] = React.useState("");
  const [manualQ, setManualQ] = React.useState("");
  const [manualBusy, setManualBusy] = React.useState(false);

  // Edit jadwal sheet
  const [editJadwalOpen, setEditJadwalOpen] = React.useState(false);
  const [editPublish, setEditPublish] = React.useState("");
  const [editAutoAlpha, setEditAutoAlpha] = React.useState(false);
  const [savingJadwal, setSavingJadwal] = React.useState(false);

  // Confirm dialogs
  const [confirmPublish, setConfirmPublish] = React.useState(false);
  const [confirmBatal, setConfirmBatal] = React.useState(false);
  const [actionBusy, setActionBusy] = React.useState(false);

  // Scan feedback
  const [userFeedback, setUserFeedback] = React.useState<ScanFeedback | null>(
    null,
  );
  const [opFeedback, setOpFeedback] = React.useState<ScanFeedback | null>(null);

  const clockOffsetRef = React.useRef(0);
  const autoPubLockRef = React.useRef(false);

  // Sync bila URL query berubah dari link eksternal (mis. klik banner/FAB)
  const spString = searchParams.toString();
  React.useEffect(() => {
    const sp = new URLSearchParams(spString);
    const t = sp.get("target");
    const tb = sp.get("tab");
    const ss = Number(sp.get("sesi") || 0);
    const ac = Number(sp.get("acara") || 0);
    if (t === "rutin" || t === "kegiatan" || t === "panitia") setFormTarget(t);
    if (tb) setTab(parseTab(tb, canManage));
    if (ss > 0) setSesiAktifId(ss);
    if (ac > 0) setSelectedAcaraId(ac);
  }, [spString, canManage]);

  // Pastikan non-operator tidak nyangkut di tab kelola
  React.useEffect(() => {
    if (!canManage && tab === "kelola") {
      setTab("scan");
      setBigQr(false);
    }
  }, [canManage, tab]);

  // ================= UNIFIED QR OVERVIEW QUERY =================
  const {
    data: overviewData,
    isLoading: loadingOverview,
    isFetching: fetchingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["qr-sesi-overview", user?.id ?? 0, angkatanAktif ?? 0],
    enabled: Boolean(user?.id),
    queryFn: () => fetchQrSesiOverview(user!.id, angkatanAktif),
    refetchInterval: tab === "kelola" ? 5000 : 10000,
  });

  const handlePublished = React.useCallback(() => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["qr-sesi-overview"] }),
      queryClient.invalidateQueries({ queryKey: ["qr-sesi-list"] }),
      queryClient.invalidateQueries({ queryKey: ["absensi"] }),
      queryClient.invalidateQueries({ queryKey: ["absensi-panitia"] }),
      queryClient.invalidateQueries({ queryKey: ["absensi-acara"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  }, [queryClient]);

  const belumMigrasi = Boolean(overviewData?.belumMigrasi);
  const allActiveDrafts = React.useMemo(
    () => overviewData?.drafts || [],
    [overviewData?.drafts],
  );
  const publishedList = React.useMemo(
    () => overviewData?.published || [],
    [overviewData?.published],
  );

  // Sesi aktif: pilih yang cocok ID, atau otomatis buka sesi aktif pertama
  const sesiAktif = React.useMemo(() => {
    if (allActiveDrafts.length === 0) return null;
    if (sesiAktifId != null) {
      const exact = allActiveDrafts.find(
        (s) => Number(s.id) === Number(sesiAktifId),
      );
      if (exact) return exact;
    }
    return allActiveDrafts[0];
  }, [allActiveDrafts, sesiAktifId]);

  // ================= OPERATOR REFERENCE QUERIES =================
  const { data: anggotaAll = [] } = useQuery({
    queryKey: ["anggota", "all"],
    enabled: canManage,
    queryFn: () => fetchAnggotaList(null),
  });

  const { data: periodeSemua = [] } = useQuery({
    queryKey: ["periode"],
    enabled: canManage,
    queryFn: fetchPeriodeList,
  });

  const { data: absConfig = null } = useQuery({
    queryKey: ["absensi-config", angkatanAktif ?? 0],
    enabled: canManage,
    queryFn: () => fetchAbsensiConfig(angkatanAktif),
  });

  const { data: acaraRes } = useQuery({
    queryKey: ["absensi-acara", angkatanAktif ?? 0],
    enabled:
      canManage && (createOpen || sesiAktif?.target === "panitia" || formTarget === "panitia"),
    queryFn: () => fetchAbsensiAcara(angkatanAktif),
  });

  const acaraList = React.useMemo(
    () => acaraRes?.rows || [],
    [acaraRes?.rows],
  );

  const activeAcara = React.useMemo(() => {
    if (acaraList.length === 0) return null;
    if (selectedAcaraId) {
      const found = acaraList.find((a) => a.id === selectedAcaraId);
      if (found) return found;
    }
    return acaraList[0];
  }, [acaraList, selectedAcaraId]);

  const acaraInfo: QrAcaraInfo | null = React.useMemo(
    () =>
      activeAcara
        ? {
            id: activeAcara.id,
            nama_acara: activeAcara.nama_acara,
            tanggal: activeAcara.tanggal,
          }
        : null,
    [activeAcara],
  );

  // Tahun aktif & default periode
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
    if (cfgAktif.length > 0) return [...new Set(cfgAktif)].sort((a, b) => a - b);
    if (angkatanYears.length > 0) {
      const cocok = angkatanYears.filter((y) => globalAktifYears.includes(y));
      return cocok.length > 0 ? cocok : angkatanYears;
    }
    if (tahunAngkatanIni != null) return [tahunAngkatanIni];
    return globalAktifYears;
  }, [absConfig?.tahun_aktif, angkatanYears, globalAktifYears, tahunAngkatanIni]);

  const defaultTahun = React.useMemo(() => {
    if (initTahunParam > 0 && tahunAktifList.includes(initTahunParam)) {
      return initTahunParam;
    }
    if (
      absConfig?.tahun_default != null &&
      tahunAktifList.includes(absConfig.tahun_default)
    ) {
      return absConfig.tahun_default;
    }
    if (tahunAngkatanIni != null && tahunAktifList.includes(tahunAngkatanIni)) {
      return tahunAngkatanIni;
    }
    return tahunAktifList[0] ?? null;
  }, [initTahunParam, absConfig?.tahun_default, tahunAktifList, tahunAngkatanIni]);

  React.useEffect(() => {
    if (!formTahunTouched && defaultTahun != null) {
      setFormTahun(String(defaultTahun));
    }
  }, [defaultTahun, formTahunTouched]);

  // Panitia roster untuk sesi aktif atau sheet buat sesi
  const panitiaAcaraId =
    sesiAktif?.target === "panitia"
      ? (sesiAktif.acara_id ?? null)
      : formTarget === "panitia"
        ? (activeAcara?.id ?? null)
        : null;

  const { data: panitiaRes } = useQuery({
    queryKey: ["absensi-panitia-qr", angkatanAktif ?? 0, panitiaAcaraId ?? 0],
    enabled: Boolean(canManage && panitiaAcaraId),
    queryFn: () => fetchAbsensiPanitia(angkatanAktif, panitiaAcaraId),
  });

  // Roster kandidat untuk Tambah Manual di Control Room
  const qrRoster = React.useMemo<QrRosterCandidate[]>(() => {
    if (sesiAktif?.target === "panitia") {
      return (panitiaRes?.rows || []).map((p) => ({
        nama: p.nama,
        tahun: p.tahun,
        panitiaId: p.id,
        info: p.sie || "",
      }));
    }

    const bersih = anggotaAll.filter((a) => Boolean(String(a.nama || "").trim()));
    const filterTahun = sesiAktif?.tahun_roster ?? null;

    let pakai: AnggotaRow[];
    if (filterTahun != null) {
      pakai = bersih.filter((a) => Number(a.tahun) === filterTahun);
    } else if (tahunAktifList.length > 0) {
      pakai = bersih.filter((a) => tahunAktifList.includes(Number(a.tahun)));
    } else {
      pakai = bersih;
    }

    const seen = new Set<string>();
    const out: QrRosterCandidate[] = [];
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
        panitiaId: null,
        info: [a.kelas, tahun ? String(tahun) : ""].filter(Boolean).join(" · "),
      });
    }
    out.sort((x, y) => x.nama.localeCompare(y.nama, "id"));
    return out;
  }, [sesiAktif?.target, sesiAktif?.tahun_roster, panitiaRes?.rows, anggotaAll, tahunAktifList]);

  // Sync clock offset & auto-published toast
  React.useEffect(() => {
    if (overviewData?.serverNow) {
      const ms = new Date(overviewData.serverNow).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
    if (Number(overviewData?.autoPublished || 0) > 0) {
      toast.success("Waktu sesi tiba! Draft QR otomatis masuk ke list absen.");
      handlePublished();
    }
  }, [overviewData?.serverNow, overviewData?.autoPublished, handlePublished]);

  const {
    nowMs,
    sisaDetik,
    rotPct,
    sesiQrState,
    kartuQrState,
    resetSesiQr,
  } = useQrTokens({
    open: true,
    tab,
    opMode,
    sesiAktif,
    user,
    isSimulasiUser,
    bigQr,
    belumMigrasi,
    clockOffsetRef,
    onPublished: handlePublished,
    refetchSesi: async () => {
      await refetchOverview();
    },
  });

  // Trigger instan saat countdown menyentuh 00:00
  React.useEffect(() => {
    if (allActiveDrafts.length === 0) return;
    const due = allActiveDrafts.some(
      (s) => new Date(s.publish_at).getTime() <= nowMs,
    );
    if (due && !autoPubLockRef.current) {
      autoPubLockRef.current = true;
      void refetchOverview().finally(() => {
        window.setTimeout(() => {
          autoPubLockRef.current = false;
        }, 4000);
      });
    }
  }, [nowMs, allActiveDrafts, refetchOverview]);

  // ============ NAVIGATION & SHEET HELPERS ============
  const syncUrl = React.useCallback(
    (next: { tab?: QrTabId; sesiId?: number | null }) => {
      const sp = new URLSearchParams();
      const nextTab = next.tab ?? tab;
      const nextSesi = next.sesiId !== undefined ? next.sesiId : sesiAktifId;
      sp.set("tab", nextTab);
      if (nextSesi && nextSesi > 0) sp.set("sesi", String(nextSesi));
      setSearchParams(sp, { replace: true });
    },
    [tab, sesiAktifId, setSearchParams],
  );

  function handleSelectTab(nextTab: QrTabId) {
    setTab(nextTab);
    setMobileTab("main");
    setBigQr(false);
    setUserFeedback(null);
    setOpFeedback(null);
    syncUrl({ tab: nextTab });
  }

  function handleSelectSession(s: QrSesiItem) {
    setSesiAktifId(s.id);
    setOpMode("tampil");
    setBigQr(false);
    setManualOpen(false);
    setOpFeedback(null);
    resetSesiQr();
    syncUrl({ tab: "kelola", sesiId: s.id });
  }

  function openCreateSheet() {
    if (!butuh("absensi")) return;
    setFormPublish(
      toLocalDateTimeVal(
        new Date(Date.now() + clockOffsetRef.current + 30 * 60_000),
      ),
    );
    setFormPreset(30);
    setCreateOpen(true);
  }

  function openEditJadwalSheet() {
    if (!sesiAktif) return;
    setEditPublish(toLocalDateTimeVal(new Date(sesiAktif.publish_at)));
    setEditAutoAlpha(sesiAktif.auto_alpha);
    setEditJadwalOpen(true);
  }

  const createQrDraftKey = React.useMemo(
    () => makeDraftKey(user?.id, "absensi-qr-create", "create"),
    [user?.id],
  );

  const createQrDraftData = React.useMemo(
    () => ({
      formTarget,
      selectedAcaraId,
      formTanggal,
      formKegiatan,
      formTahun,
      formTahunTouched,
      formPublish,
      formPreset,
      formAutoAlpha,
      formAllowPublik,
      formUsePin,
      formPinPublik,
    }),
    [
      formTarget,
      selectedAcaraId,
      formTanggal,
      formKegiatan,
      formTahun,
      formTahunTouched,
      formPublish,
      formPreset,
      formAutoAlpha,
      formAllowPublik,
      formUsePin,
      formPinPublik,
    ],
  );

  const {
    restored: createQrDraftRestored,
    savedAt: createQrDraftSavedAt,
    clearDraft: clearCreateQrDraft,
  } = useFormDraft({
    draftKey: createQrDraftKey,
    active: createOpen,
    data: createQrDraftData,
    isDirty: (d) =>
      Boolean(
        d.formKegiatan.trim() ||
          d.formAutoAlpha ||
          d.formAllowPublik ||
          d.formUsePin ||
          d.formPinPublik.trim() ||
          d.formTarget !== initTarget ||
          d.formTanggal !== (initTglParam || hariIniIso()),
      ),
    onRestoreData: (saved) => {
      if (
        saved.formTarget === "rutin" ||
        saved.formTarget === "kegiatan" ||
        saved.formTarget === "panitia"
      ) {
        setFormTarget(saved.formTarget);
      }
      if (
        saved.selectedAcaraId === null ||
        typeof saved.selectedAcaraId === "number"
      ) {
        setSelectedAcaraId(saved.selectedAcaraId);
      }
      if (typeof saved.formTanggal === "string")
        setFormTanggal(saved.formTanggal);
      if (typeof saved.formKegiatan === "string")
        setFormKegiatan(saved.formKegiatan);
      if (typeof saved.formTahun === "string") setFormTahun(saved.formTahun);
      if (typeof saved.formTahunTouched === "boolean")
        setFormTahunTouched(saved.formTahunTouched);
      if (typeof saved.formPublish === "string")
        setFormPublish(saved.formPublish);
      if (saved.formPreset === null || typeof saved.formPreset === "number")
        setFormPreset(saved.formPreset);
      if (typeof saved.formAutoAlpha === "boolean")
        setFormAutoAlpha(saved.formAutoAlpha);
      if (typeof saved.formAllowPublik === "boolean")
        setFormAllowPublik(saved.formAllowPublik);
      if (typeof saved.formUsePin === "boolean")
        setFormUsePin(saved.formUsePin);
      if (typeof saved.formPinPublik === "string")
        setFormPinPublik(saved.formPinPublik);
    },
  });

  function handleDiscardCreateQrDraft() {
    clearCreateQrDraft();
    setFormTarget(initTarget);
    setSelectedAcaraId(initAcaraParam > 0 ? initAcaraParam : null);
    setFormTanggal(initTglParam || hariIniIso());
    setFormKegiatan(initKegParam);
    setFormTahun(defaultTahun != null ? String(defaultTahun) : "__all__");
    setFormTahunTouched(false);
    setFormPublish(
      toLocalDateTimeVal(
        new Date(Date.now() + clockOffsetRef.current + 30 * 60_000),
      ),
    );
    setFormPreset(30);
    setFormAutoAlpha(false);
    setFormAllowPublik(false);
    setFormUsePin(false);
    setFormPinPublik("");
    toast.info("Draft sesi QR dibuang.");
  }

  const editJadwalDraftKey = React.useMemo(
    () =>
      sesiAktif
        ? makeDraftKey(user?.id, "absensi-qr-jadwal", `sesi:${sesiAktif.id}`)
        : null,
    [user?.id, sesiAktif],
  );

  const editJadwalDraftData = React.useMemo(
    () => ({ editPublish, editAutoAlpha }),
    [editPublish, editAutoAlpha],
  );

  const {
    restored: editJadwalDraftRestored,
    savedAt: editJadwalDraftSavedAt,
    clearDraft: clearEditJadwalDraft,
  } = useFormDraft({
    draftKey: editJadwalDraftKey,
    active: editJadwalOpen && Boolean(sesiAktif),
    data: editJadwalDraftData,
    onRestoreData: (saved) => {
      if (typeof saved.editPublish === "string")
        setEditPublish(saved.editPublish);
      if (typeof saved.editAutoAlpha === "boolean")
        setEditAutoAlpha(saved.editAutoAlpha);
    },
  });

  function handleDiscardEditJadwalDraft() {
    clearEditJadwalDraft();
    if (sesiAktif) {
      setEditPublish(toLocalDateTimeVal(new Date(sesiAktif.publish_at)));
      setEditAutoAlpha(sesiAktif.auto_alpha);
    }
    toast.info("Draft jadwal QR dibuang.");
  }

  function applyPreset(minutes: number, isEdit: boolean) {
    const val = toLocalDateTimeVal(
      new Date(Date.now() + clockOffsetRef.current + minutes * 60_000),
    );
    if (isEdit) {
      setEditPublish(val);
    } else {
      setFormPublish(val);
      setFormPreset(minutes);
    }
  }

  // ============ MUTATION HANDLERS ============
  async function handleBuatSesi(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !butuh("absensi") || creatingSesi) return;

    const isRosterTarget = formTarget === "rutin" || formTarget === "kegiatan";
    if (isRosterTarget && !formTanggal) {
      toast.error("Tanggal absen wajib diisi.");
      return;
    }
    if (formTarget === "panitia" && !acaraInfo?.id) {
      toast.error("Pilih acara panitia dulu.");
      return;
    }
    const pubDate = formPublish ? new Date(formPublish) : null;
    if (!pubDate || Number.isNaN(pubDate.getTime())) {
      toast.error("Waktu publish wajib diisi dengan benar.");
      return;
    }

    const cleanPin = formPinPublik.trim().toUpperCase();
    if (formAllowPublik && formUsePin && cleanPin.length < 4) {
      toast.error("PIN rapat minimal 4 huruf/angka ya.");
      return;
    }

    const parsedTahun =
      isRosterTarget && formTahun !== "__all__"
        ? parseInt(formTahun, 10)
        : null;
    let targetAngkatanId = angkatanAktif;
    if (formTarget === "panitia") {
      targetAngkatanId = activeAcara?.angkatan_id || angkatanAktif;
    } else if (parsedTahun != null && Number.isFinite(parsedTahun)) {
      const match = angkatanList.find((a) => Number(a.tahun) === parsedTahun);
      if (match?.id) targetAngkatanId = Number(match.id);
    }

    setCreatingSesi(true);
    try {
      const r = await qrAbsenSesiBuat({
        userId: user.id,
        target: formTarget,
        tanggal: isRosterTarget
          ? formTanggal
          : acaraInfo?.tanggal || hariIniIso(),
        kegiatan: isRosterTarget
          ? formKegiatan.slice(0, 120)
          : acaraInfo?.nama_acara || "",
        publishAt: pubDate.toISOString(),
        autoAlpha: formAutoAlpha,
        tahunRoster: Number.isFinite(parsedTahun) ? parsedTahun : null,
        acaraId: formTarget === "panitia" ? (acaraInfo?.id ?? null) : null,
        angkatanId: targetAngkatanId,
        allowPublik: formAllowPublik,
        pinPublik: formAllowPublik && formUsePin ? cleanPin : null,
      });

      if (r.status !== "OK" || !r.sesi_id) {
        toast.error(pesanQr(r.status));
        return;
      }
      if (r.server_now) {
        const ms = new Date(r.server_now).getTime();
        if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
      }
      toast.success("Sesi Draft QR dimulai!");
      void aktivitasCatat(
        "mulai_sesi_qr",
        "Absensi QR",
        `${formTarget}: ${formKegiatan || acaraInfo?.nama_acara || formTanggal}`,
        user,
      );
      clearCreateQrDraft();
      resetSesiQr();
      const newId = Number(r.sesi_id);
      setCreateOpen(false);
      setTab("kelola");
      setMobileTab("main");
      setSesiAktifId(newId);
      setOpMode("tampil");
      syncUrl({ tab: "kelola", sesiId: newId });
      await refetchOverview();
    } catch (err) {
      toast.error(
        "Gagal membuat sesi QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setCreatingSesi(false);
    }
  }

  async function handleAturPublik(params: {
    allowPublik: boolean;
    pinPublik: string | null;
  }) {
    if (!user || !sesiAktif || !butuh("absensi") || savingPublik) return;
    const cleanPin = (params.pinPublik || "").trim().toUpperCase();
    if (params.allowPublik && cleanPin && cleanPin.length < 4) {
      toast.error("PIN rapat minimal 4 huruf/angka ya.");
      return;
    }

    setSavingPublik(true);
    try {
      const r = await qrAbsenSesiPublikAtur({
        userId: user.id,
        sesiId: sesiAktif.id,
        allowPublik: params.allowPublik,
        pinPublik: params.allowPublik ? cleanPin || null : null,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success(
        params.allowPublik
          ? cleanPin
            ? `Mode Google Meet aktif (PIN: ${cleanPin}).`
            : "Mode Google Meet aktif (tanpa PIN)."
          : "Mode Google Meet dimatikan.",
      );
      await refetchOverview();
    } catch (err) {
      toast.error(
        "Gagal ubah pengaturan Meet: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setSavingPublik(false);
    }
  }

  async function handleSimpanJadwal() {
    if (!user || !sesiAktif || !butuh("absensi") || savingJadwal) return;
    const pubDate = editPublish ? new Date(editPublish) : null;
    if (!pubDate || Number.isNaN(pubDate.getTime())) {
      toast.error("Format waktu publish tidak valid.");
      return;
    }

    setSavingJadwal(true);
    try {
      const r = await qrAbsenSesiUbah({
        userId: user.id,
        sesiId: sesiAktif.id,
        publishAt: pubDate.toISOString(),
        autoAlpha: editAutoAlpha,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Jadwal publish diperbarui.");
      clearEditJadwalDraft();
      setEditJadwalOpen(false);
      await refetchOverview();
    } catch (err) {
      toast.error(
        "Gagal ubah jadwal: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setSavingJadwal(false);
    }
  }

  async function handleTambahManual(item: QrRosterCandidate) {
    if (!user || !sesiAktif || !butuh("absensi") || manualBusy) return;
    setManualBusy(true);
    try {
      const r = await qrAbsenDraftSet({
        userId: user.id,
        sesiId: sesiAktif.id,
        nama: item.nama,
        status: manualStatus,
        alasan: manualAlasan.slice(0, 200),
        panitiaId: item.panitiaId,
        tahun: item.tahun,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success(`${item.nama} masuk draft (${manualStatus}).`);
      await refetchOverview();
    } catch (err) {
      toast.error(
        "Gagal tambah ke draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setManualBusy(false);
    }
  }

  async function handleCycleDraftStatus(row: QrDraftItem) {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    const order: AbsensiStatus[] = ["hadir", "izin", "sakit", "alpha"];
    const next = order[(order.indexOf(row.status) + 1) % order.length];
    try {
      const r = await qrAbsenDraftSet({
        userId: user.id,
        sesiId: sesiAktif.id,
        nama: row.nama,
        status: next,
        alasan: next === "hadir" ? "" : row.alasan || "",
        panitiaId: row.panitia_id,
        tahun: row.tahun,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.info(`${row.nama} diubah ke ${labelAbsensiStatus(next)}.`);
      await refetchOverview();
    } catch (err) {
      toast.error(
        "Gagal ubah status: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    }
  }

  async function handleHapusDraft(draftId: number) {
    if (!user || !butuh("absensi")) return;
    try {
      const r = await qrAbsenDraftHapus({ userId: user.id, draftId });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Dihapus dari draft.");
      await refetchOverview();
    } catch (err) {
      toast.error(
        "Gagal hapus draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    }
  }

  async function handlePublishSekarang() {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    setActionBusy(true);
    try {
      const r = await qrAbsenSesiPublish({
        userId: user.id,
        sesiId: sesiAktif.id,
      });
      if (r.status !== "OK" && r.status !== "OK_SUDAH") {
        toast.error(pesanQr(r.status));
        return;
      }
      const rk = r.ringkasan || {};
      toast.success(
        `Berhasil dipublish! ${rk.hadir || 0} hadir` +
          (rk.alpha ? `, ${rk.alpha} alpha` : "") +
          (rk.izin ? `, ${rk.izin} izin` : "") +
          (rk.sakit ? `, ${rk.sakit} sakit` : "") +
          ".",
      );
      void aktivitasCatat(
        "publish_sesi_qr",
        "Absensi QR",
        sesiTitle(sesiAktif),
        user,
      );
      setConfirmPublish(false);
      setBigQr(false);
      setSesiAktifId(null);
      syncUrl({ sesiId: null });
      handlePublished();
    } catch (err) {
      toast.error(
        "Gagal publish draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleBatalkanDraft() {
    if (!user || !sesiAktif || !butuh("absensi")) return;
    setActionBusy(true);
    try {
      const r = await qrAbsenSesiBatal({
        userId: user.id,
        sesiId: sesiAktif.id,
      });
      if (r.status !== "OK") {
        toast.error(pesanQr(r.status));
        return;
      }
      toast.success("Draft QR dibatalkan.");
      setConfirmBatal(false);
      setBigQr(false);
      setSesiAktifId(null);
      syncUrl({ sesiId: null });
      handlePublished();
    } catch (err) {
      toast.error(
        "Gagal batalkan draft: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleScanSesiUser(raw: string): Promise<boolean> {
    const meetMatch = raw
      .trim()
      .match(/(?:^|\/)absen\/([A-Za-z0-9-]{4,24})(?:[/?#]|$)/i);
    if (meetMatch?.[1]) {
      playBeep(true);
      try {
        navigator.vibrate?.(70);
      } catch {
        // ignore
      }
      const kode = meetMatch[1].toUpperCase();
      toast.success(`Membuka absen rapat (${kode})...`);
      navigate(`/absen/${encodeURIComponent(kode)}`);
      return true;
    }

    if (!raw.startsWith("QR1|S|")) {
      const msg = raw.startsWith("QR1|U|")
        ? pesanQr("ERR_BUKAN_QR_SESI")
        : pesanQr("ERR_TOKEN");
      playBeep(false);
      setUserFeedback({ kind: "err", title: "QR tidak sesuai", desc: msg });
      return false;
    }

    try {
      const r = await qrAbsenScanSesi(raw);
      if (r.status === "OK" || r.status === "OK_SUDAH") {
        playBeep(true);
        try {
          navigator.vibrate?.(70);
        } catch {
          // ignore
        }
        const keg = r.kegiatan || "Sesi Absen";
        const pubJam = fmtJam(r.publish_at);
        const title =
          r.status === "OK"
            ? `Masuk draft! (${r.nama || "-"})`
            : `Kamu sudah di draft (${r.nama || "-"})`;
        setUserFeedback({
          kind: r.status === "OK" ? "ok" : "info",
          title,
          desc: `${keg} · Masuk ke list absen otomatis jam ${pubJam}.`,
        });
        if (r.status === "OK") toast.success(title);
        else toast.info(title);
        void aktivitasCatat(
          "absen_qr_scan_sesi",
          "Absensi QR",
          String(r.nama || ""),
          user,
        );
        void refetchOverview();
        return true;
      }

      playBeep(false);
      const msg = pesanQr(r.status, r);
      setUserFeedback({ kind: "err", title: "Gagal absen", desc: msg });
      toast.error(msg);
      return false;
    } catch (err) {
      toast.error(
        "Gagal memproses QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
      return false;
    }
  }

  async function handleScanKartuOp(raw: string): Promise<boolean> {
    if (!user || !sesiAktif) return false;
    if (!raw.startsWith("QR1|U|")) {
      const msg = raw.startsWith("QR1|S|")
        ? pesanQr("ERR_BUKAN_KARTU")
        : pesanQr("ERR_TOKEN");
      playBeep(false);
      setOpFeedback({ kind: "err", title: "QR tidak sesuai", desc: msg });
      return false;
    }

    try {
      const r = await qrAbsenScanKartu({
        userId: user.id,
        sesiId: sesiAktif.id,
        token: raw,
      });
      if (r.status === "OK" || r.status === "OK_SUDAH") {
        playBeep(true);
        try {
          navigator.vibrate?.(60);
        } catch {
          // ignore
        }
        const title =
          (r.status === "OK" ? "Masuk draft: " : "Sudah di draft: ") +
          (r.nama || "-");
        setOpFeedback({
          kind: r.status === "OK" ? "ok" : "info",
          title,
          desc: r.kelas ? `Kelas ${r.kelas}` : "Tersimpan di draft sesi ini.",
        });
        if (r.status === "OK") toast.success(title);
        else toast.info(title);
        void aktivitasCatat(
          "absen_qr_scan_kartu",
          "Absensi QR",
          String(r.nama || ""),
          user,
        );
        void refetchOverview();
        return false;
      }

      playBeep(false);
      const msg = pesanQr(r.status, r);
      setOpFeedback({
        kind: "err",
        title: r.nama || "Gagal scan kartu",
        desc: msg,
      });
      toast.error(msg);
      return false;
    } catch (err) {
      toast.error(
        "Gagal memproses QR: " +
          (err instanceof Error ? err.message : "cek koneksi"),
      );
      return false;
    }
  }

  const sudahDraftSaya = React.useMemo(
    () =>
      isSimulasiUser
        ? []
        : allActiveDrafts.filter((s) => Boolean(s.saya_status)),
    [allActiveDrafts, isSimulasiUser],
  );

  // Smart FAB khusus Operator (Ctrl+Enter + angka 1-4 di Speed-Dial)
  const fabActions = React.useMemo<OsisFabAction[]>(() => {
    if (!canManage || belumMigrasi) return [];
    if (tab === "kelola" && sesiAktif) {
      return [
        {
          id: "qr-publish",
          label: "Publish Sekarang",
          icon: Send,
          primary: true,
          onClick: () => setConfirmPublish(true),
        },
        {
          id: "qr-manual",
          label: "Tambah Manual",
          icon: UserPlus,
          onClick: () => {
            setManualOpen(true);
            setMobileTab("side");
          },
        },
        {
          id: "qr-proyektor",
          label: "Mode Proyektor",
          icon: Maximize2,
          hidden: opMode !== "tampil",
          onClick: () => setBigQr(true),
        },
        {
          id: "qr-buat",
          label: "Buat Sesi Baru",
          icon: Plus,
          onClick: openCreateSheet,
        },
      ];
    }
    return [
      {
        id: "qr-mulai",
        label: "Mulai Sesi QR",
        icon: Plus,
        primary: true,
        onClick: openCreateSheet,
      },
    ];
  }, [canManage, belumMigrasi, tab, sesiAktif, opMode]);

  return (
    <div className="space-y-5">
      <OsisHero
        icon={QrCode}
        iconTone="yellow"
        kicker="SEKRETARIS OSIS · QR DINAMIS"
        title="Absensi QR"
        subtitle="Scan QR sesi, tunjukkan Kartu ID dinamis, atau kelola sesi absensi anti-screenshot."
        rightSlot={
          /* 1 Sleek Segmented Mode Switcher menyatu di Hero (nol kotak bertumpuk) */
          <div
            role="tablist"
            aria-label="Mode Absensi QR"
            className="inline-flex w-full sm:w-auto items-center gap-1 rounded-[15px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1 shadow-[2.5px_2.5px_0_var(--sh)]"
          >
            {canManage && (
              <button
                type="button"
                role="tab"
                aria-selected={tab === "kelola"}
                onClick={() => handleSelectTab("kelola")}
                className={cn(
                  "flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[10px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
                  tab === "kelola"
                    ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]"
                    : "border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
                )}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>Operator</span>
                {allActiveDrafts.length > 0 && (
                  <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-1 text-[10px] font-black leading-none text-[var(--on-yellow)]">
                    {allActiveDrafts.length}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={tab === "scan"}
              onClick={() => handleSelectTab("scan")}
              className={cn(
                "flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[10px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
                tab === "scan"
                  ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                  : "border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
              )}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span>Scan QR</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "kartu"}
              onClick={() => handleSelectTab("kartu")}
              className={cn(
                "flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[10px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
                tab === "kartu"
                  ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                  : "border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
              )}
            >
              <CreditCard className="h-3.5 w-3.5 shrink-0" />
              <span>Kartu ID</span>
            </button>
          </div>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-[0.06em] text-[var(--gray)]">
              Modul Absensi Lainnya
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <OsisGoPill to="/absensi">
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Absen Rutin</span>
              </OsisGoPill>
              <OsisGoPill to="/absensi-kegiatan">
                <CalendarCheck className="h-3.5 w-3.5" />
                <span>Absen Kegiatan</span>
              </OsisGoPill>
              <OsisGoPill to="/absensi-panitia">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Absen Panitia</span>
              </OsisGoPill>
            </div>
          </div>
        }
      />

      <OsisFab actions={fabActions} />

      {belumMigrasi ? (
        <OsisPanel
          title="Migrasi Database Diperlukan"
          icon={Database}
          iconTone="red"
          contentClassName="p-6 text-center space-y-2"
        >
          <div className="text-sm font-black">
            Tabel Absen QR v2 belum dipasang di Supabase
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Jalankan file{" "}
            <code className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink)]">
              database/migrations/migrasi-absensi-qr-v2.sql
            </code>{" "}
            di Supabase SQL Editor dulu agar fitur Absen QR aktif.
          </p>
        </OsisPanel>
      ) : tab === "kelola" && canManage ? (
        sesiAktif ? (
          <QrActiveSessionView
            sesiAktif={sesiAktif}
            allActiveDrafts={allActiveDrafts}
            nowMs={nowMs}
            sisaDetik={sisaDetik}
            rotPct={rotPct}
            opMode={opMode}
            bigQr={bigQr}
            sesiQrState={sesiQrState}
            opFeedback={opFeedback}
            roster={qrRoster}
            manualOpen={manualOpen}
            manualStatus={manualStatus}
            manualAlasan={manualAlasan}
            manualQ={manualQ}
            manualBusy={manualBusy}
            savingPublik={savingPublik}
            refreshingDraft={fetchingOverview}
            mobileTab={mobileTab}
            onMobileTabChange={setMobileTab}
            onSelectSession={handleSelectSession}
            onRefresh={() => {
              void refetchOverview().then(() => {
                toast.success("Daftar peserta masuk sudah disinkronkan.");
              });
            }}
            onSelectOpMode={(mode) => {
              setOpMode(mode);
              if (mode === "scan") setBigQr(false);
              setOpFeedback(null);
            }}
            onToggleBigQr={() => setBigQr((v) => !v)}
            onCloseBigQr={() => setBigQr(false)}
            onScanKartuOp={handleScanKartuOp}
            onToggleManual={() => {
              setManualOpen((v) => !v);
              setManualQ("");
            }}
            onManualStatusChange={setManualStatus}
            onManualAlasanChange={setManualAlasan}
            onManualQChange={setManualQ}
            onTambahManual={handleTambahManual}
            onCycleDraftStatus={handleCycleDraftStatus}
            onHapusDraft={handleHapusDraft}
            onAturPublik={handleAturPublik}
            onOpenEditJadwal={openEditJadwalSheet}
            onOpenConfirmBatal={() => setConfirmBatal(true)}
            onOpenConfirmPublish={() => setConfirmPublish(true)}
          />
        ) : (
          /* Operator Idle Workspace (70/30 — bersih tanpa form panjang di halaman) */
          <OsisWorkspace
            mainLabel="Sesi QR"
            sideLabel="Ringkasan"
            mainIcon={QrCode}
            sideIcon={Zap}
            tab={mobileTab}
            onTabChange={setMobileTab}
          >
            <aside className="osis-side">
              <div className="osis-side-stats">
                <OsisStatCard
                  label="Sesi Aktif"
                  value={allActiveDrafts.length}
                  sub="Draft berjalan"
                  icon={Zap}
                  tone="yellow"
                />
                <OsisStatCard
                  label="Dipublish"
                  value={publishedList.length}
                  sub="14 hari terakhir"
                  icon={History}
                  tone="green"
                  surface="mint"
                />
              </div>

              <OsisPanel
                title="Alur Absen QR"
                icon={ShieldCheck}
                iconTone="ink"
                variant="amber"
                contentClassName="p-4 space-y-2.5 text-xs font-semibold text-[var(--gray)]"
              >
                <div className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] text-[10px] font-black text-[var(--on-yellow)]">
                    1
                  </span>
                  <span>
                    Klik <b className="text-[var(--ink)]">Mulai Sesi QR</b>{" "}
                    (atau tekan <kbd className="font-mono font-black">Ctrl+Enter</kbd>),
                    pilih Rutin / Kegiatan / Panitia.
                  </span>
                </div>
                <div className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] text-[10px] font-black text-[var(--on-yellow)]">
                    2
                  </span>
                  <span>
                    Tampilkan QR dinamis 20 dtk di layar/proyektor, atau scan
                    Kartu ID pengurus.
                  </span>
                </div>
                <div className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] text-[10px] font-black text-[var(--on-yellow)]">
                    3
                  </span>
                  <span>
                    Hasil scan masuk draft dulu lalu otomatis publish saat
                    waktunya tiba (atau klik Publish Sekarang).
                  </span>
                </div>
              </OsisPanel>
            </aside>

            <section className="osis-main">
              <OsisPanel
                title="Control Room Absen QR"
                subtitle="Kelola sesi presensi QR Rutin, Kegiatan, maupun Panitia dari satu tempat"
                icon={QrCode}
                iconTone="yellow"
                contentClassName="p-6 sm:p-8"
              >
                {loadingOverview ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-10 text-xs font-bold text-[var(--gray)]">
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--red)]" />
                    <span>Memeriksa sesi QR aktif...</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center py-4 sm:py-6 space-y-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[4px_4px_0_var(--sh)]">
                      <QrCode className="h-8 w-8" strokeWidth={2.4} />
                    </div>
                    <div className="max-w-md space-y-1.5">
                      <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink)]">
                        Belum ada sesi QR berjalan
                      </h3>
                      <p className="text-xs sm:text-[13px] font-semibold leading-relaxed text-[var(--gray)]">
                        Buka sesi baru buat nampilin QR dinamis 20 detik, pantau
                        pengurus yang masuk secara live, lalu auto-publish ke
                        daftar absensi.
                      </p>
                    </div>
                    <Button type="button" onClick={openCreateSheet}>
                      <Play className="h-4 w-4" />
                      <span>Mulai Sesi QR Sekarang</span>
                    </Button>
                  </div>
                )}
              </OsisPanel>

              {publishedList.length > 0 && (
                <OsisPanel
                  title="Riwayat Sesi Terakhir"
                  subtitle="Sesi QR yang baru dipublish dalam 14 hari terakhir"
                  icon={History}
                  iconTone="blue"
                  contentClassName="p-4 space-y-2"
                >
                  {publishedList.map((s) => {
                    const rk = s.ringkasan || {};
                    const ring = `${rk.hadir || 0}H · ${rk.izin || 0}I · ${rk.sakit || 0}S · ${rk.alpha || 0}A`;
                    return (
                      <div
                        key={`${s.target}-${s.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                              {sesiTitle(s)}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {targetLabel(s.target)}
                            </Badge>
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold text-[var(--gray)]">
                            {fmtTanggalPendek(s.tanggal)} · Masuk list jam{" "}
                            {fmtJam(s.published_at)}
                            {s.pengunggah ? ` · ${s.pengunggah}` : ""}
                          </div>
                        </div>
                        <Badge variant="green" className="shrink-0 font-mono">
                          {ring}
                        </Badge>
                      </div>
                    );
                  })}
                </OsisPanel>
              )}
            </section>
          </OsisWorkspace>
        )
      ) : tab === "kartu" ? (
        <QrKartuTab
          kartuQrState={kartuQrState}
          fallbackNama={user?.nama}
          jabatan={user?.jabatan}
          activeDrafts={allActiveDrafts}
          sudahDraftSaya={sudahDraftSaya}
          nowMs={nowMs}
          sisaDetik={sisaDetik}
          rotPct={rotPct}
          mobileTab={mobileTab}
          onMobileTabChange={setMobileTab}
          onSwitchToScan={() => handleSelectTab("scan")}
        />
      ) : (
        <QrScanTab
          activeDrafts={allActiveDrafts}
          nowMs={nowMs}
          isSimulasiUser={isSimulasiUser}
          mobileTab={mobileTab}
          onMobileTabChange={setMobileTab}
          onScanSesiUser={handleScanSesiUser}
          onSwitchToKartu={() => handleSelectTab("kartu")}
          feedback={userFeedback}
        />
      )}

      {/* OsisSheet: Mulai Sesi QR Baru */}
      <QrCreateSesiSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        target={formTarget}
        onTargetChange={setFormTarget}
        acaraList={acaraList}
        activeAcara={acaraInfo}
        onSelectAcaraId={setSelectedAcaraId}
        panitiaCount={panitiaRes?.rows?.length || 0}
        tahunOptions={tahunAktifList}
        formTanggal={formTanggal}
        formKegiatan={formKegiatan}
        formTahun={formTahun}
        formPublish={formPublish}
        formPreset={formPreset}
        formAutoAlpha={formAutoAlpha}
        formAllowPublik={formAllowPublik}
        formUsePin={formUsePin}
        formPinPublik={formPinPublik}
        creatingSesi={creatingSesi}
        onFormTanggalChange={setFormTanggal}
        onFormKegiatanChange={setFormKegiatan}
        onFormTahunChange={(v) => {
          setFormTahun(v);
          setFormTahunTouched(true);
        }}
        onFormPublishChange={(v) => {
          setFormPublish(v);
          setFormPreset(null);
        }}
        onApplyFormPreset={(minutes) => applyPreset(minutes, false)}
        onFormAutoAlphaChange={setFormAutoAlpha}
        onFormAllowPublikChange={(checked) => {
          setFormAllowPublik(checked);
          if (checked) {
            setFormTahun("__all__");
            setFormTahunTouched(true);
          } else if (defaultTahun != null) {
            setFormTahun(String(defaultTahun));
          }
        }}
        onFormUsePinChange={(checked) => {
          setFormUsePin(checked);
          if (checked && !formPinPublik.trim()) {
            setFormPinPublik(generateRandomPin(4));
          }
        }}
        onFormPinPublikChange={setFormPinPublik}
        onRandomPin={() => setFormPinPublik(generateRandomPin(4))}
        onSubmit={handleBuatSesi}
        draftBanner={
          <FormDraftBanner
            visible={createQrDraftRestored}
            savedAt={createQrDraftSavedAt}
            onDiscard={handleDiscardCreateQrDraft}
          />
        }
      />

      {/* OsisSheet: Atur Jadwal & Auto-Alpha */}
      <QrEditJadwalSheet
        open={editJadwalOpen}
        onOpenChange={setEditJadwalOpen}
        editPublish={editPublish}
        editAutoAlpha={editAutoAlpha}
        savingJadwal={savingJadwal}
        onEditPublishChange={setEditPublish}
        onEditAutoAlphaChange={setEditAutoAlpha}
        onApplyPreset={(minutes) => applyPreset(minutes, true)}
        onSimpanJadwal={handleSimpanJadwal}
        draftBanner={
          <FormDraftBanner
            visible={editJadwalDraftRestored}
            savedAt={editJadwalDraftSavedAt}
            onDiscard={handleDiscardEditJadwalDraft}
          />
        }
      />

      {/* Confirm Publish */}
      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish Draft QR Sekarang?"
        description={
          sesiAktif
            ? `Masukkan ${sesiAktif.jumlah} orang di draft "${sesiTitle(sesiAktif)}" ke list absen sekarang?\n\n${
                sesiAktif.auto_alpha
                  ? "Auto-Alpha AKTIF: semua yang belum ada di draft akan otomatis dicatat Alpha."
                  : "Hanya daftar yang ada di draft yang akan masuk ke list absen."
              }`
            : ""
        }
        confirmLabel="Publish Sekarang"
        variant="default"
        loading={actionBusy}
        onConfirm={handlePublishSekarang}
      />

      {/* Confirm Batal */}
      <ConfirmDialog
        open={confirmBatal}
        onOpenChange={setConfirmBatal}
        title="Batalkan Draft QR?"
        description={
          sesiAktif
            ? `Batalkan sesi draft "${sesiTitle(sesiAktif)}" beserta ${sesiAktif.jumlah} entri draft-nya? Data tidak akan dimasukkan ke list absen.`
            : ""
        }
        confirmLabel="Ya, Batalkan"
        variant="destructive"
        loading={actionBusy}
        onConfirm={handleBatalkanDraft}
      />
    </div>
  );
}
