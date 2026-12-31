import * as React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  ClipboardList,
  Database,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  UserCheck,
  UserPen,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAnggotaList } from "@/api/anggota";
import {
  cocokQuery,
  createAbsensiAcara,
  deleteAbsensiAcara,
  fetchAbsensiAcara,
  fetchAbsensiConfig,
  fetchAbsensiPanitia,
  fetchPeriodeList,
  fmtTanggalPendek,
  hariIniIso,
  labelAbsensiStatus,
  normText,
  pesanDbPanitia,
  setSemuaAbsensiPanitia,
  setStatusAbsensiPanitia,
  updateAbsensiAcara,
  type AbsensiAcaraRow,
  type AbsensiPanitiaRow,
  type PanitiaInputItem,
  type PanitiaStatus,
} from "@/api/absensi";
import {
  AbsensiQrBanner,
  type QrTabId,
} from "@/components/absensi/AbsensiQrBanner";
import {
  buildAbsensiQrNavState,
  buildAbsensiQrUrl,
} from "@/components/absensi/AbsensiQrShared";
import { PanitiaAcaraSheet } from "@/components/absensi/panitia/PanitiaAcaraSheet";
import { PanitiaAlasanSheet } from "@/components/absensi/panitia/PanitiaAlasanSheet";
import {
  PanitiaEventPanel,
  type PanitiaSubtab,
} from "@/components/absensi/panitia/PanitiaEventPanel";
import { PanitiaSidebar } from "@/components/absensi/panitia/PanitiaSidebar";
import {
  hitungRekapAcara,
  parseNamaBebas,
  type RosterCandidate,
} from "@/components/absensi/panitia/panitia-helpers";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import {
  OsisGoPill,
  OsisHero,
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
import { NotFoundPage } from "./NotFoundPage";

export function AbsensiPanitiaPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { acaraId: paramAcaraId } = useParams<{ acaraId?: string }>();
  const [searchParams] = useSearchParams();
  const { user, angkatanAktif, angkatanAktifObj, bisa, butuh } = useAuth();
  const canManage = bisa("absensi");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  const sessionKey = `ap_acara_aktif${angkatanAktif ? `_ang_${angkatanAktif}` : ""}`;

  // ================= QUERIES =================
  const acaraQueryKey = React.useMemo(
    () => ["absensi-acara", angkatanAktif ?? 0],
    [angkatanAktif],
  );
  const panitiaQueryKey = React.useMemo(
    () => ["absensi-panitia", angkatanAktif ?? 0],
    [angkatanAktif],
  );

  const {
    data: acaraRes,
    isLoading: loadingAcara,
    error: acaraError,
  } = useQuery({
    queryKey: acaraQueryKey,
    queryFn: () => fetchAbsensiAcara(angkatanAktif),
  });

  const { data: panitiaRes, isLoading: loadingPanitia } = useQuery({
    queryKey: panitiaQueryKey,
    queryFn: () => fetchAbsensiPanitia(angkatanAktif),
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

  const acaraList = React.useMemo(
    () => acaraRes?.rows || [],
    [acaraRes?.rows],
  );
  const panitiaList = React.useMemo(
    () => panitiaRes?.rows || [],
    [panitiaRes?.rows],
  );
  const belumMigrasi = Boolean(
    acaraRes?.belumMigrasi || panitiaRes?.belumMigrasi,
  );

  const legacyAcaraParam = searchParams.get("acara");
  const invalidRouteParam = Boolean(
    paramAcaraId && !/^\d+$/.test(paramAcaraId),
  );
  React.useEffect(() => {
    if (!paramAcaraId && legacyAcaraParam && /^\d+$/.test(legacyAcaraParam)) {
      navigate(`/absensi-panitia/${legacyAcaraParam}`, { replace: true });
    }
  }, [paramAcaraId, legacyAcaraParam, navigate]);

  // ================= FILTER & VIEW STATE =================
  const [selectedAcaraId, setSelectedAcaraId] = React.useState<number | null>(
    () => {
      const qId = Number(paramAcaraId || legacyAcaraParam || 0);
      if (qId > 0) return qId;
      try {
        const saved = Number(sessionStorage.getItem(sessionKey) || 0);
        return saved > 0 ? saved : null;
      } catch {
        return null;
      }
    },
  );

  React.useEffect(() => {
    const qId = Number(paramAcaraId || 0);
    if (qId > 0) setSelectedAcaraId(qId);
  }, [paramAcaraId]);
  const [q, setQ] = React.useState("");
  const [filterTanggal, setFilterTanggal] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState("");
  const [subtab, setSubtab] = React.useState<PanitiaSubtab>("semua");
  const [filterSie, setFilterSie] = React.useState("");
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [editMode, setEditMode] = React.useState(false);
  const [busyIds, setBusyIds] = React.useState<Set<number>>(() => new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);

  // ================= ACARA FORM MODAL STATE =================
  const [formOpen, setFormOpen] = React.useState(false);
  const [formEditId, setFormEditId] = React.useState<number | null>(null);
  const [formNama, setFormNama] = React.useState("");
  const [formTanggal, setFormTanggal] = React.useState(() => hariIniIso());
  const [formLokasi, setFormLokasi] = React.useState("");
  const [formCatatan, setFormCatatan] = React.useState("");
  const [formTahunFokus, setFormTahunFokus] = React.useState<number>(0);
  const [formSearch, setFormSearch] = React.useState("");
  const [formSalinId, setFormSalinId] = React.useState<string>("");
  const [formDipilih, setFormDipilih] = React.useState<PanitiaInputItem[]>([]);
  const [savingForm, setSavingForm] = React.useState(false);

  // ================= ALASAN MODAL & CONFIRMS =================
  const [alasanTarget, setAlasanTarget] =
    React.useState<AbsensiPanitiaRow | null>(null);
  const [alasanStatus, setAlasanStatus] =
    React.useState<PanitiaStatus>("izin");
  const [alasanInput, setAlasanInput] = React.useState("");
  const [savingAlasan, setSavingAlasan] = React.useState(false);

  const [confirmDeleteAcara, setConfirmDeleteAcara] =
    React.useState<AbsensiAcaraRow | null>(null);
  const [deletingAcara, setDeletingAcara] = React.useState(false);
  const [confirmSisaAlpha, setConfirmSisaAlpha] = React.useState(false);

  // ================= HELPER COMPUTATIONS =================
  const panitiaByAcaraMap = React.useMemo(() => {
    const m = new Map<number, AbsensiPanitiaRow[]>();
    for (const p of panitiaList) {
      const list = m.get(p.acara_id) || [];
      list.push(p);
      m.set(p.acara_id, list);
    }
    return m;
  }, [panitiaList]);

  const panitiaByAcara = React.useCallback(
    (acaraId: number) => panitiaByAcaraMap.get(acaraId) || [],
    [panitiaByAcaraMap],
  );

  const railList = React.useMemo(() => {
    const qTrim = q.trim();
    return acaraList.filter((a) => {
      if (filterTanggal && String(a.tanggal) !== filterTanggal) return false;
      if (!qTrim) return true;
      if (cocokQuery(`${a.nama_acara} ${a.lokasi}`, qTrim)) return true;
      const rows = panitiaByAcara(a.id);
      return rows.some((p) => cocokQuery(`${p.nama} ${p.sie}`, qTrim));
    });
  }, [acaraList, filterTanggal, q, panitiaByAcara]);

  const activeAcara = React.useMemo(() => {
    if (railList.length === 0) return null;
    if (selectedAcaraId != null) {
      const found = railList.find((a) => a.id === selectedAcaraId);
      if (found) return found;
    }
    const today = hariIniIso();
    return railList.find((a) => a.tanggal === today) || railList[0];
  }, [railList, selectedAcaraId]);

  const selectAcara = React.useCallback(
    (id: number | null) => {
      setSelectedAcaraId(id);
      setFilterSie("");
      setSubtab("semua");
      setDetailOpen(false);
      setEditMode(false);
      try {
        if (id) sessionStorage.setItem(sessionKey, String(id));
        else sessionStorage.removeItem(sessionKey);
      } catch {
        // ignore storage error
      }
    },
    [sessionKey],
  );

  const activeRekap = React.useMemo(
    () => hitungRekapAcara(activeAcara ? panitiaByAcara(activeAcara.id) : []),
    [activeAcara, panitiaByAcara],
  );

  const sieList = React.useMemo(() => {
    const map = new Map<string, { hadir: number; total: number }>();
    let adaSie = false;
    for (const r of activeRekap.rows) {
      const rawSie = String(r.sie || "").trim();
      if (rawSie) adaSie = true;
      const label = rawSie || "Tanpa Sie";
      const cur = map.get(label) || { hadir: 0, total: 0 };
      cur.total += 1;
      if (r.status === "hadir") cur.hadir += 1;
      map.set(label, cur);
    }
    if (!adaSie) return [];
    return [...map.entries()].sort((a, b) => {
      if (a[0] === "Tanpa Sie") return 1;
      if (b[0] === "Tanpa Sie") return -1;
      return a[0].localeCompare(b[0], "id");
    });
  }, [activeRekap.rows]);

  const rosterSemua = React.useMemo<RosterCandidate[]>(() => {
    const seen = new Set<string>();
    const out: RosterCandidate[] = [];
    for (const a of anggotaAll) {
      const nama = String(a.nama || "").trim();
      if (!nama) continue;
      const th = Number(a.tahun);
      const tahun = Number.isFinite(th) ? th : null;
      const key = `${tahun ?? "?"}|${normText(nama)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        nama,
        tahun,
        jabatan: String(a.jabatan || "").trim(),
        kelas: String(a.kelas || "").trim(),
        angkatan_id: a.angkatan_id ?? null,
      });
    }
    out.sort(
      (x, y) =>
        (x.tahun ?? 9999) - (y.tahun ?? 9999) ||
        x.nama.localeCompare(y.nama, "id"),
    );
    return out;
  }, [anggotaAll]);

  const tahunAktifRoster = React.useMemo(() => {
    if (absConfig?.tahun_aktif && absConfig.tahun_aktif.length > 0) {
      return [...new Set(absConfig.tahun_aktif)].sort((a, b) => a - b);
    }
    const dariAngkatan = [
      ...new Set(
        rosterSemua
          .filter(
            (a) =>
              !angkatanAktif ||
              !a.angkatan_id ||
              Number(a.angkatan_id) === Number(angkatanAktif),
          )
          .map((a) => a.tahun)
          .filter((t): t is number => t != null),
      ),
    ].sort((a, b) => a - b);
    const globalAktif = periodeSemua
      .filter((p) => p.aktif)
      .map((p) => p.tahun)
      .sort((a, b) => a - b);
    if (dariAngkatan.length > 0) {
      const cocok = dariAngkatan.filter((y) => globalAktif.includes(y));
      return cocok.length > 0 ? cocok : dariAngkatan;
    }
    if (angkatanAktifObj?.tahun != null) return [angkatanAktifObj.tahun];
    return globalAktif;
  }, [
    absConfig?.tahun_aktif,
    rosterSemua,
    angkatanAktif,
    periodeSemua,
    angkatanAktifObj?.tahun,
  ]);

  const qTrim = q.trim();
  const qCocokAcaraSaja = React.useMemo(() => {
    if (!qTrim || !activeAcara) return false;
    return (
      cocokQuery(`${activeAcara.nama_acara} ${activeAcara.lokasi}`, qTrim) &&
      !activeRekap.rows.some((r) =>
        cocokQuery(`${r.nama} ${r.sie} ${r.alasan}`, qTrim),
      )
    );
  }, [qTrim, activeAcara, activeRekap.rows]);

  const tampilRows = React.useMemo(() => {
    return activeRekap.rows.filter((r) => {
      if (filterStatus && r.status !== filterStatus) return false;
      if (subtab === "belum" && r.status !== "belum") return false;
      if (subtab === "hadir" && r.status !== "hadir") return false;
      if (
        subtab === "tidak" &&
        !["izin", "sakit", "alpha"].includes(r.status)
      ) {
        return false;
      }
      if (filterSie) {
        const lbl = String(r.sie || "").trim() || "Tanpa Sie";
        if (lbl !== filterSie) return false;
      }
      if (qTrim && !qCocokAcaraSaja) {
        if (!cocokQuery(`${r.nama} ${r.sie} ${r.alasan}`, qTrim)) return false;
      }
      return true;
    });
  }, [
    activeRekap.rows,
    filterStatus,
    subtab,
    filterSie,
    qTrim,
    qCocokAcaraSaja,
  ]);

  const tidakHadirRows = React.useMemo(
    () =>
      activeRekap.rows.filter((r) =>
        ["izin", "sakit", "alpha"].includes(r.status),
      ),
    [activeRekap.rows],
  );

  // ================= ACTIONS: CHECK-IN / STATUS =================
  async function handleTapStatus(
    row: AbsensiPanitiaRow,
    klikStatus: PanitiaStatus,
  ) {
    if (!user || !butuh("absensi")) return;
    if (busyIds.has(row.id) || bulkBusy) return;

    const prevStatus = row.status;
    const prevAlasan = row.alasan || "";
    const nextStatus: PanitiaStatus =
      prevStatus === klikStatus ? "belum" : klikStatus;
    const nextAlasan = nextStatus === "belum" ? "" : prevAlasan;

    setBusyIds((prev) => new Set(prev).add(row.id));

    queryClient.setQueryData<{
      rows: AbsensiPanitiaRow[];
      belumMigrasi: boolean;
    }>(panitiaQueryKey, (old) => {
      if (!old) return old;
      return {
        ...old,
        rows: old.rows.map((item) =>
          item.id === row.id
            ? { ...item, status: nextStatus, alasan: nextAlasan }
            : item,
        ),
      };
    });

    try {
      await setStatusAbsensiPanitia({
        userId: user.id,
        panitiaId: row.id,
        status: nextStatus,
        alasan: nextAlasan,
      });
    } catch (err) {
      queryClient.setQueryData<{
        rows: AbsensiPanitiaRow[];
        belumMigrasi: boolean;
      }>(panitiaQueryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          rows: old.rows.map((item) =>
            item.id === row.id
              ? { ...item, status: prevStatus, alasan: prevAlasan }
              : item,
          ),
        };
      });
      toast.error("Gagal simpan status: " + pesanDbPanitia(err));
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
    }
  }

  function openAlasanModal(row: AbsensiPanitiaRow) {
    if (!butuh("absensi")) return;
    setAlasanTarget(row);
    setAlasanStatus(row.status === "belum" ? "izin" : row.status);
    setAlasanInput(row.alasan || "");
  }

  async function handleSaveAlasan(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !alasanTarget || !butuh("absensi") || savingAlasan) return;
    const alasanClean =
      alasanStatus === "belum" ? "" : alasanInput.trim().slice(0, 200);

    setSavingAlasan(true);
    try {
      await setStatusAbsensiPanitia({
        userId: user.id,
        panitiaId: alasanTarget.id,
        status: alasanStatus,
        alasan: alasanClean,
      });
      queryClient.setQueryData<{
        rows: AbsensiPanitiaRow[];
        belumMigrasi: boolean;
      }>(panitiaQueryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          rows: old.rows.map((item) =>
            item.id === alasanTarget.id
              ? { ...item, status: alasanStatus, alasan: alasanClean }
              : item,
          ),
        };
      });
      toast.success("Status & keterangan disimpan.");
      clearAlasanDraft();
      setAlasanTarget(null);
    } catch (err) {
      toast.error("Gagal simpan: " + pesanDbPanitia(err));
    } finally {
      setSavingAlasan(false);
    }
  }

  async function handleConfirmSisaAlpha() {
    if (!user || !activeAcara || !butuh("absensi") || bulkBusy) return;
    setBulkBusy(true);
    try {
      await setSemuaAbsensiPanitia({
        userId: user.id,
        acaraId: activeAcara.id,
        mode: "sisa_belum",
        status: "alpha",
      });
      toast.success("Panitia yang belum dicek ditandai Alpha.");
      setConfirmSisaAlpha(false);
      await queryClient.invalidateQueries({ queryKey: panitiaQueryKey });
    } catch (err) {
      toast.error("Gagal memperbarui: " + pesanDbPanitia(err));
    } finally {
      setBulkBusy(false);
    }
  }

  // ================= ACTIONS: ACARA FORM =================
  function openCreateAcaraForm() {
    if (!butuh("absensi")) return;
    setFormEditId(null);
    setFormNama("");
    setFormTanggal(filterTanggal || hariIniIso());
    setFormLokasi("");
    setFormCatatan("");
    setFormTahunFokus(0);
    setFormSearch("");
    setFormSalinId("");
    setFormDipilih([]);
    setFormOpen(true);
  }

  function openEditAcaraForm(acara: AbsensiAcaraRow) {
    if (!butuh("absensi")) return;
    setFormEditId(acara.id);
    setFormNama(acara.nama_acara || "");
    setFormTanggal(acara.tanggal || hariIniIso());
    setFormLokasi(acara.lokasi || "");
    setFormCatatan(acara.catatan || "");
    setFormTahunFokus(0);
    setFormSearch("");
    setFormSalinId("");
    setFormDipilih(
      panitiaByAcara(acara.id).map((p) => ({
        nama: p.nama,
        tahun: p.tahun,
        sie: p.sie || "",
      })),
    );
    setFormOpen(true);
  }

  const acaraDraftKey = React.useMemo(
    () =>
      makeDraftKey(
        user?.id,
        "absensi-panitia-acara",
        formEditId ? `edit:${formEditId}` : "create",
      ),
    [user?.id, formEditId],
  );

  const acaraDraftData = React.useMemo(
    () => ({
      formNama,
      formTanggal,
      formLokasi,
      formCatatan,
      formTahunFokus,
      formDipilih,
    }),
    [
      formNama,
      formTanggal,
      formLokasi,
      formCatatan,
      formTahunFokus,
      formDipilih,
    ],
  );

  const {
    restored: acaraDraftRestored,
    savedAt: acaraDraftSavedAt,
    clearDraft: clearAcaraDraft,
  } = useFormDraft({
    draftKey: acaraDraftKey,
    active: formOpen,
    data: acaraDraftData,
    isDirty: (d) =>
      Boolean(
        formEditId ||
          d.formNama.trim() ||
          d.formLokasi.trim() ||
          d.formCatatan.trim() ||
          d.formDipilih.length > 0,
      ),
    onRestoreData: (saved) => {
      if (typeof saved.formNama === "string") setFormNama(saved.formNama);
      if (typeof saved.formTanggal === "string")
        setFormTanggal(saved.formTanggal);
      if (typeof saved.formLokasi === "string") setFormLokasi(saved.formLokasi);
      if (typeof saved.formCatatan === "string")
        setFormCatatan(saved.formCatatan);
      if (typeof saved.formTahunFokus === "number")
        setFormTahunFokus(saved.formTahunFokus);
      if (Array.isArray(saved.formDipilih)) setFormDipilih(saved.formDipilih);
    },
  });

  function handleDiscardAcaraDraft() {
    clearAcaraDraft();
    const editingAcara = formEditId
      ? acaraList.find((a) => a.id === formEditId)
      : null;
    if (editingAcara) {
      setFormNama(editingAcara.nama_acara || "");
      setFormTanggal(editingAcara.tanggal || hariIniIso());
      setFormLokasi(editingAcara.lokasi || "");
      setFormCatatan(editingAcara.catatan || "");
      setFormTahunFokus(0);
      setFormSearch("");
      setFormSalinId("");
      setFormDipilih(
        panitiaByAcara(editingAcara.id).map((p) => ({
          nama: p.nama,
          tahun: p.tahun,
          sie: p.sie || "",
        })),
      );
    } else {
      setFormNama("");
      setFormTanggal(filterTanggal || hariIniIso());
      setFormLokasi("");
      setFormCatatan("");
      setFormTahunFokus(0);
      setFormSearch("");
      setFormSalinId("");
      setFormDipilih([]);
    }
    toast.info("Draft acara panitia dibuang.");
  }

  const alasanDraftKey = React.useMemo(
    () =>
      alasanTarget
        ? makeDraftKey(
            user?.id,
            "absensi-panitia-alasan",
            `panitia:${alasanTarget.id}`,
          )
        : null,
    [user?.id, alasanTarget],
  );

  const alasanDraftData = React.useMemo(
    () => ({ alasanStatus, alasanInput }),
    [alasanStatus, alasanInput],
  );

  const {
    restored: alasanDraftRestored,
    savedAt: alasanDraftSavedAt,
    clearDraft: clearAlasanDraft,
  } = useFormDraft({
    draftKey: alasanDraftKey,
    active: Boolean(alasanTarget),
    data: alasanDraftData,
    onRestoreData: (saved) => {
      if (saved.alasanStatus) setAlasanStatus(saved.alasanStatus);
      if (typeof saved.alasanInput === "string")
        setAlasanInput(saved.alasanInput);
    },
  });

  function handleDiscardAlasanDraft() {
    clearAlasanDraft();
    if (alasanTarget) {
      setAlasanStatus(
        alasanTarget.status === "belum" ? "izin" : alasanTarget.status,
      );
      setAlasanInput(alasanTarget.alasan || "");
    }
    toast.info("Draft keterangan panitia dibuang.");
  }

  const formTersedia = React.useMemo(() => {
    const sudah = new Set(formDipilih.map((x) => normText(x.nama)));
    return rosterSemua.filter((a) => {
      if (sudah.has(normText(a.nama))) return false;
      if (
        tahunAktifRoster.length > 0 &&
        a.tahun != null &&
        !tahunAktifRoster.includes(a.tahun)
      ) {
        return false;
      }
      if (formTahunFokus > 0 && a.tahun !== formTahunFokus) return false;
      if (
        formSearch.trim() &&
        !cocokQuery(`${a.nama} ${a.jabatan} ${a.kelas}`, formSearch)
      ) {
        return false;
      }
      return true;
    });
  }, [rosterSemua, formDipilih, tahunAktifRoster, formTahunFokus, formSearch]);

  const formCustomCandidates = React.useMemo(() => {
    const parsed = parseNamaBebas(formSearch);
    const sudah = new Set(formDipilih.map((x) => normText(x.nama)));
    const kandidat = parsed.filter((n) => !sudah.has(normText(n)));
    const exactMatch =
      kandidat.length === 1 &&
      formTersedia.some((a) => normText(a.nama) === normText(kandidat[0]));
    return exactMatch ? [] : kandidat;
  }, [formSearch, formDipilih, formTersedia]);

  function addPanitiaToForm(nama: string, tahun: number | null, sie = "") {
    const clean = nama.trim().slice(0, 80);
    if (!clean) return;
    if (formDipilih.some((x) => normText(x.nama) === normText(clean))) {
      toast.info(`${clean} sudah ada di daftar panitia.`);
      return;
    }
    setFormDipilih((prev) => [
      ...prev,
      { nama: clean, tahun, sie: sie.trim().slice(0, 60) },
    ]);
  }

  function addCustomNamesToForm() {
    const parsed = parseNamaBebas(formSearch);
    if (parsed.length === 0) {
      toast.error("Ketik nama dulu untuk tambah bebas.");
      return;
    }
    const sudah = new Set(formDipilih.map((x) => normText(x.nama)));
    const added: string[] = [];
    let skip = 0;
    for (const nama of parsed) {
      const k = normText(nama);
      if (sudah.has(k)) {
        skip += 1;
        continue;
      }
      sudah.add(k);
      added.push(nama);
    }
    if (added.length > 0) {
      setFormDipilih((prev) => [
        ...prev,
        ...added.map((nama) => ({ nama, tahun: null, sie: "" })),
      ]);
      toast.success(
        added.length === 1
          ? `${added[0]} ditambahkan sebagai nama bebas.${skip ? ` (${skip} sudah ada)` : ""}`
          : `${added.length} nama bebas ditambahkan.${skip ? ` (${skip} sudah ada)` : ""}`,
      );
    } else {
      toast.info("Nama tersebut sudah ada di daftar panitia.");
    }
    setFormSearch("");
  }

  function pilihSemuaFormTersedia() {
    if (formTersedia.length === 0) {
      toast.info("Tidak ada anggota tersedia untuk ditambahkan.");
      return;
    }
    setFormDipilih((prev) => [
      ...prev,
      ...formTersedia.map((a) => ({ nama: a.nama, tahun: a.tahun, sie: "" })),
    ]);
    toast.success(`${formTersedia.length} anggota ditambahkan ke panitia.`);
  }

  function salinDariAcaraLain() {
    const srcId = Number(formSalinId || 0);
    if (!srcId) {
      toast.error("Pilih acara sumber yang mau disalin dulu.");
      return;
    }
    const rows = panitiaByAcara(srcId);
    if (rows.length === 0) {
      toast.error("Acara tersebut belum punya daftar panitia.");
      return;
    }
    const sudah = new Set(formDipilih.map((x) => normText(x.nama)));
    const tambahan: PanitiaInputItem[] = [];
    for (const r of rows) {
      const k = normText(r.nama);
      if (!k || sudah.has(k)) continue;
      sudah.add(k);
      tambahan.push({ nama: r.nama, tahun: r.tahun, sie: r.sie || "" });
    }
    if (tambahan.length > 0) {
      setFormDipilih((prev) => [...prev, ...tambahan]);
      toast.success(`${tambahan.length} panitia berhasil disalin.`);
    } else {
      toast.info("Semua panitia dari acara itu sudah terpilih.");
    }
  }

  async function handleSaveAcara(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !butuh("absensi") || savingForm) return;
    const namaClean = formNama.trim();
    if (!namaClean) {
      toast.error("Nama acara wajib diisi.");
      return;
    }
    if (!formTanggal) {
      toast.error("Tanggal acara wajib diisi.");
      return;
    }
    if (formDipilih.length === 0) {
      toast.error(
        "Tambahkan minimal 1 orang panitia (dari data anggota atau nama bebas).",
      );
      return;
    }

    const panitiaPayload = formDipilih.map((x) => ({
      nama: x.nama.trim(),
      tahun: x.tahun,
      sie: x.sie.trim(),
    }));

    setSavingForm(true);
    try {
      if (formEditId) {
        await updateAbsensiAcara({
          userId: user.id,
          id: formEditId,
          namaAcara: namaClean,
          tanggal: formTanggal,
          lokasi: formLokasi,
          catatan: formCatatan,
          panitia: panitiaPayload,
        });
        selectAcara(formEditId);
        toast.success("Acara & daftar panitia diperbarui!");
        void aktivitasCatat(
          "update_absensi_acara",
          "Absen Panitia",
          `${namaClean} (${panitiaPayload.length} panitia)`,
          user,
        );
      } else {
        const newId = await createAbsensiAcara({
          userId: user.id,
          namaAcara: namaClean,
          tanggal: formTanggal,
          lokasi: formLokasi,
          catatan: formCatatan,
          panitia: panitiaPayload,
          angkatanId: angkatanAktif,
        });
        selectAcara(newId);
        toast.success("Acara panitia dibuat! Silakan cek kehadirannya.");
        void aktivitasCatat(
          "buat_absensi_acara",
          "Absen Panitia",
          `${namaClean} (${panitiaPayload.length} panitia)`,
          user,
        );
      }
      clearAcaraDraft();
      setFormOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: acaraQueryKey }),
        queryClient.invalidateQueries({ queryKey: panitiaQueryKey }),
      ]);
    } catch (err) {
      toast.error("Gagal simpan: " + pesanDbPanitia(err));
    } finally {
      setSavingForm(false);
    }
  }

  async function handleConfirmDeleteAcara() {
    if (!user || !confirmDeleteAcara || !butuh("absensi")) return;
    setDeletingAcara(true);
    try {
      await deleteAbsensiAcara({ userId: user.id, id: confirmDeleteAcara.id });
      if (activeAcara?.id === confirmDeleteAcara.id) {
        selectAcara(null);
      }
      void aktivitasCatat(
        "hapus_absensi_acara",
        "Absen Panitia",
        confirmDeleteAcara.nama_acara,
        user,
      );
      toast.success("Acara kepanitiaan dihapus.");
      setConfirmDeleteAcara(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: acaraQueryKey }),
        queryClient.invalidateQueries({ queryKey: panitiaQueryKey }),
      ]);
    } catch (err) {
      toast.error("Gagal hapus: " + pesanDbPanitia(err));
    } finally {
      setDeletingAcara(false);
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
            target: "panitia",
            acaraId: activeAcara?.id ?? null,
          }),
        },
      );
    },
    [navigate, activeAcara?.id],
  );

  const handleQrPublished = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: panitiaQueryKey });
    void queryClient.invalidateQueries({ queryKey: acaraQueryKey });
  }, [queryClient, panitiaQueryKey, acaraQueryKey]);

  const hasFilters = Boolean(
    q.trim() || filterTanggal || filterStatus || filterSie,
  );
  function resetFilters() {
    setQ("");
    setFilterTanggal("");
    setFilterStatus("");
    setFilterSie("");
    setSubtab("semua");
  }

  const isEdit = Boolean(canManage && editMode);
  const forceDetail = Boolean(
    filterStatus || filterSie || (qTrim && !qCocokAcaraSaja),
  );
  const showDetail = Boolean(detailOpen || isEdit || forceDetail);
  const pctHadir =
    activeRekap.total > 0
      ? Math.round((activeRekap.hadir / activeRekap.total) * 100)
      : 0;

  const salinCandidates = React.useMemo(
    () => acaraList.filter((a) => a.id !== formEditId),
    [acaraList, formEditId],
  );

  const formTersediaGrouped = React.useMemo(() => {
    const m = new Map<number | "?", RosterCandidate[]>();
    for (const a of formTersedia) {
      const k: number | "?" = a.tahun != null ? a.tahun : "?";
      const list = m.get(k) || [];
      list.push(a);
      m.set(k, list);
    }
    return [...m.entries()].sort(
      (a, b) =>
        (a[0] === "?" ? 9999 : a[0]) - (b[0] === "?" ? 9999 : b[0]),
    );
  }, [formTersedia]);

  if (invalidRouteParam) {
    return <NotFoundPage embedded />;
  }

  return (
    <div className="space-y-5">
      <OsisHero
        icon={UserCheck}
        iconTone="yellow"
        kicker="SEKRETARIS · KEPANITIAAN"
        title="ABSEN KHUSUS PANITIA"
        subtitle="Tentukan pengurus yang bertugas sebagai panitia dalam setiap kegiatan, lalu catat kehadiran mereka untuk memastikan tugas berjalan dengan baik."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-[0.06em] text-[var(--gray)]">
              Modul Absensi Lainnya
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <OsisGoPill to="/absensi">
                <ClipboardList className="h-3.5 w-3.5" />
                <span>Absen Rutin</span>
              </OsisGoPill>
              <OsisGoPill to="/absensi-kegiatan">
                <CalendarCheck className="h-3.5 w-3.5" />
                <span>Absen Kegiatan</span>
              </OsisGoPill>
              <OsisGoPill
                to={buildAbsensiQrUrl({
                  tab: canManage ? "kelola" : "scan",
                })}
                state={buildAbsensiQrNavState({
                  target: "panitia",
                  acaraId: activeAcara?.id ?? null,
                })}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Absen QR</span>
              </OsisGoPill>
            </div>
          </div>
        }
      />

      <OsisFab
        actions={[
          {
            id: "ap-buat",
            label: "Buat Acara",
            icon: Plus,
            primary: true,
            hidden: !canManage,
            onClick: openCreateAcaraForm,
          },
          {
            id: "ap-edit",
            label: "Edit Acara",
            icon: UserPen,
            hidden: !canManage || !activeAcara,
            onClick: () => {
              if (activeAcara) openEditAcaraForm(activeAcara);
            },
          },
          {
            id: "ap-qr",
            label: "QR Panitia",
            icon: QrCode,
            onClick: () => handleOpenQr(canManage ? "kelola" : "scan"),
          },
        ]}
      />

      {belumMigrasi && (
        <div className="flex items-start gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)]/25 p-4 shadow-[4px_4px_0_var(--sh)]">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-[var(--red)]" />
          <div className="text-xs sm:text-sm">
            <div className="font-black">
              Tabel Absen Panitia belum dipasang di Supabase
            </div>
            <p className="mt-0.5 font-semibold text-[var(--gray)]">
              Jalankan file{" "}
              <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs text-[var(--ink)]">
                database/migrations/migrasi-absensi-panitia.sql
              </code>{" "}
              di Supabase SQL Editor agar fitur penyimpanan aktif.
            </p>
          </div>
        </div>
      )}

      <OsisWorkspace
        mainLabel="Daftar Panitia"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <PanitiaSidebar
          activeAcara={activeAcara}
          activeRekap={activeRekap}
          pctHadir={pctHadir}
          loadingAcara={loadingAcara}
          acaraListCount={acaraList.length}
          railList={railList}
          panitiaByAcara={panitiaByAcara}
          sieList={sieList}
          filterSie={filterSie}
          onSelectAcara={(id) => {
            selectAcara(id);
            setMobileTab("main");
          }}
          onToggleSie={(lbl) => {
            setFilterSie((prev) => (prev === lbl ? "" : lbl));
            setMobileTab("main");
          }}
        />

        <section className="osis-main">
          {activeAcara && (
            <AbsensiQrBanner
              target="panitia"
              angkatanId={activeAcara.angkatan_id || angkatanAktif}
              acaraId={activeAcara.id}
              onOpenQr={handleOpenQr}
              onPublished={handleQrPublished}
            />
          )}

          <OsisSearchBar
            value={q}
            onChange={setQ}
            placeholder="Cari nama panitia, sie/tugas, atau nama acara..."
            filterTitle="Filter Panitia & Acara"
            activeFilterCount={
              (filterTanggal ? 1 : 0) +
              (filterStatus ? 1 : 0) +
              (filterSie ? 1 : 0)
            }
            showReset={hasFilters}
            onReset={resetFilters}
          >
            <div className="osis-sb-field grow">
              <label htmlFor="apFilterTgl">Tanggal Acara</label>
              <OsisDatePicker
                id="apFilterTgl"
                size="sm"
                type="date"
                value={filterTanggal}
                onChange={setFilterTanggal}
              />
            </div>
            <div className="osis-sb-field grow">
              <label htmlFor="apFilterStatus">Status Kehadiran</label>
              <OsisDropdown
                id="apFilterStatus"
                size="sm"
                value={filterStatus}
                onChange={setFilterStatus}
                options={[
                  { value: "", label: "Semua Status" },
                  { value: "belum", label: "Belum Dicek" },
                  { value: "hadir", label: "Ada (Hadir)" },
                  { value: "izin", label: "Izin" },
                  { value: "sakit", label: "Sakit" },
                  { value: "alpha", label: "Alpha (Tidak Ada)" },
                ]}
              />
            </div>
          </OsisSearchBar>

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
              {filterStatus && (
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
              {filterSie && (
                <button
                  type="button"
                  onClick={() => setFilterSie("")}
                  className="cursor-pointer"
                >
                  <Badge variant="yellow">
                    Sie: {filterSie} <X className="h-3 w-3" />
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
                Reset Filter
              </Button>
            </div>
          )}

          {loadingAcara || loadingPanitia ? (
            <ListRowsSkeleton rows={6} />
          ) : acaraError ? (
            <Card>
              <CardContent className="p-8 text-center text-sm font-bold text-[var(--red)]">
                Gagal memuat data absen panitia. Cek koneksi internet.
              </CardContent>
            </Card>
          ) : !activeAcara ? (
            <Card>
              <CardContent className="p-10 text-center space-y-2.5">
                {acaraList.length > 0 ? (
                  <>
                    <Search className="mx-auto h-9 w-9 text-[var(--red)]" />
                    <div className="text-base font-black">
                      Tidak ada acara yang cocok dengan filter
                    </div>
                    <p className="text-xs font-semibold text-[var(--gray)]">
                      Coba reset pencarian atau tanggal acara.
                    </p>
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Filter</span>
                    </Button>
                  </>
                ) : (
                  <>
                    <Users className="mx-auto h-10 w-10 text-[var(--red)]" />
                    <div className="text-base font-black">
                      Belum ada Acara Kepanitiaan
                    </div>
                    <p className="mx-auto max-w-md text-xs font-semibold text-[var(--gray)]">
                      Buat acara baru, tetapkan siapa saja anggota yang jadi
                      panitia di hari itu, lalu ceklis kehadirannya di sini.
                    </p>
                    {canManage && (
                      <Button size="sm" onClick={openCreateAcaraForm}>
                        <Plus className="h-4 w-4" />
                        <span>Buat Acara Panitia Pertama</span>
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          ) : (
            <PanitiaEventPanel
              activeAcara={activeAcara}
              activeRekap={activeRekap}
              pctHadir={pctHadir}
              canManage={canManage}
              filterSie={filterSie}
              onClearSie={() => setFilterSie("")}
              showDetail={showDetail}
              forceDetail={forceDetail}
              editMode={editMode}
              isEdit={isEdit}
              subtab={subtab}
              onSubtabChange={setSubtab}
              onOpenDetail={() => setDetailOpen(true)}
              onCloseDetail={() => {
                setDetailOpen(false);
                setEditMode(false);
              }}
              onToggleEditMode={(checked) => {
                setEditMode(checked);
                if (checked) setDetailOpen(true);
              }}
              tidakHadirRows={tidakHadirRows}
              tampilRows={tampilRows}
              busyIds={busyIds}
              bulkBusy={bulkBusy}
              onEditAcara={openEditAcaraForm}
              onDeleteAcara={setConfirmDeleteAcara}
              onRequestSisaAlpha={() => setConfirmSisaAlpha(true)}
              onTapStatus={(row, st) => void handleTapStatus(row, st)}
              onOpenAlasan={openAlasanModal}
            />
          )}
        </section>
      </OsisWorkspace>

      <PanitiaAcaraSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        formEditId={formEditId}
        savingForm={savingForm}
        formNama={formNama}
        setFormNama={setFormNama}
        formTanggal={formTanggal}
        setFormTanggal={setFormTanggal}
        formLokasi={formLokasi}
        setFormLokasi={setFormLokasi}
        formCatatan={formCatatan}
        setFormCatatan={setFormCatatan}
        formTahunFokus={formTahunFokus}
        setFormTahunFokus={setFormTahunFokus}
        formSearch={formSearch}
        setFormSearch={setFormSearch}
        formSalinId={formSalinId}
        setFormSalinId={setFormSalinId}
        formDipilih={formDipilih}
        setFormDipilih={setFormDipilih}
        salinCandidates={salinCandidates}
        panitiaByAcara={panitiaByAcara}
        tahunAktifRoster={tahunAktifRoster}
        formTersedia={formTersedia}
        formTersediaGrouped={formTersediaGrouped}
        formCustomCandidates={formCustomCandidates}
        rosterSiap={rosterSiap}
        onSubmit={(e) => void handleSaveAcara(e)}
        onSalinDariAcaraLain={salinDariAcaraLain}
        onPilihSemuaTersedia={pilihSemuaFormTersedia}
        onAddPanitia={addPanitiaToForm}
        onAddCustomNames={addCustomNamesToForm}
        draftBanner={
          <FormDraftBanner
            visible={acaraDraftRestored}
            savedAt={acaraDraftSavedAt}
            onDiscard={handleDiscardAcaraDraft}
          />
        }
      />

      <PanitiaAlasanSheet
        target={alasanTarget}
        status={alasanStatus}
        setStatus={setAlasanStatus}
        alasanInput={alasanInput}
        setAlasanInput={setAlasanInput}
        saving={savingAlasan}
        onClose={() => setAlasanTarget(null)}
        onSubmit={(e) => void handleSaveAlasan(e)}
        draftBanner={
          <FormDraftBanner
            visible={alasanDraftRestored}
            savedAt={alasanDraftSavedAt}
            onDiscard={handleDiscardAlasanDraft}
          />
        }
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteAcara)}
        onOpenChange={(o) => {
          if (!o) setConfirmDeleteAcara(null);
        }}
        title="Hapus Acara Kepanitiaan?"
        description={
          confirmDeleteAcara
            ? `Hapus acara kepanitiaan "${confirmDeleteAcara.nama_acara}" (${fmtTanggalPendek(confirmDeleteAcara.tanggal)}) beserta ${panitiaByAcara(confirmDeleteAcara.id).length} data absen panitia?`
            : ""
        }
        confirmLabel="Hapus Acara"
        variant="destructive"
        loading={deletingAcara}
        onConfirm={handleConfirmDeleteAcara}
      />

      <ConfirmDialog
        open={confirmSisaAlpha}
        onOpenChange={setConfirmSisaAlpha}
        title="Tandai Sisa Belum Dicek Jadi Alpha?"
        description={
          activeAcara
            ? `Tandai ${activeRekap.belum} panitia yang belum dicek pada "${activeAcara.nama_acara}" menjadi Alpha?`
            : ""
        }
        confirmLabel="Tandai Alpha"
        variant="default"
        loading={bulkBusy}
        onConfirm={handleConfirmSisaAlpha}
      />
    </div>
  );
}
