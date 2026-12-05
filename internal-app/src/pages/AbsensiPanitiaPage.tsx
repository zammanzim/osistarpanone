import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Database,
  Hourglass,
  Info,
  List,
  Loader2,
  MapPin,
  MessageSquareText,
  Network,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPen,
  UserPlus,
  Users,
  UserX,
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
  fmtTanggalPanjang,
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
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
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
import { Switch } from "@/components/ui/switch";

interface RosterCandidate {
  nama: string;
  tahun: number | null;
  jabatan: string;
  kelas: string;
  angkatan_id: number | null;
}

const VALID_PANITIA_STATUS: ReadonlySet<string> = new Set([
  "belum",
  "hadir",
  "izin",
  "sakit",
  "alpha",
]);

function parseNamaBebas(raw: string): string[] {
  const parts = String(raw || "").split(/[,;\r\n]+/);
  const seen = new Set<string>();
  const hasil: string[] = [];
  for (const p of parts) {
    let s = p.trim();
    if (!s) continue;
    const stripped = s.replace(/^(?:[-•*]|\d+[.)])\s+/, "").trim();
    if (stripped) s = stripped;
    s = s.slice(0, 80).trim();
    if (!s) continue;
    const k = normText(s);
    if (seen.has(k)) continue;
    seen.add(k);
    hasil.push(s);
  }
  return hasil;
}

function panitiaStatusBadgeVariant(
  st: PanitiaStatus,
): "green" | "yellow" | "secondary" | "default" | "outline" {
  if (st === "hadir") return "green";
  if (st === "izin") return "yellow";
  if (st === "sakit") return "secondary";
  if (st === "alpha") return "default";
  return "outline";
}

function hitungRekapAcara(rows: AbsensiPanitiaRow[]) {
  let hadir = 0;
  let izin = 0;
  let sakit = 0;
  let alpha = 0;
  let belum = 0;
  for (const r of rows) {
    if (r.status === "hadir") hadir += 1;
    else if (r.status === "izin") izin += 1;
    else if (r.status === "sakit") sakit += 1;
    else if (r.status === "alpha") alpha += 1;
    else belum += 1;
  }
  return {
    rows,
    total: rows.length,
    hadir,
    izin,
    sakit,
    alpha,
    tidak: izin + sakit + alpha,
    belum,
  };
}

export function AbsensiPanitiaPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { user, angkatanAktif, angkatanAktifObj, bisa, butuh } = useAuth();
  const canManage = bisa("absensi");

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

  // ================= FILTER & VIEW STATE =================
  const [selectedAcaraId, setSelectedAcaraId] = React.useState<number | null>(
    () => {
      const qId = Number(searchParams.get("acara") || 0);
      if (qId > 0) return qId;
      try {
        const saved = Number(sessionStorage.getItem(sessionKey) || 0);
        return saved > 0 ? saved : null;
      } catch {
        return null;
      }
    },
  );
  const [q, setQ] = React.useState("");
  const [filterTanggal, setFilterTanggal] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState("");
  const [subtab, setSubtab] = React.useState<
    "semua" | "belum" | "hadir" | "tidak"
  >("semua");
  const [filterSie, setFilterSie] = React.useState("");
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [editMode, setEditMode] = React.useState(false);
  const [busyIds, setBusyIds] = React.useState<Set<number>>(() => new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);

  // ================= QR MODAL STATE =================
  const [qrOpen, setQrOpen] = React.useState(false);
  const [qrTab, setQrTab] = React.useState<QrTabId>("kelola");
  const [qrSesiId, setQrSesiId] = React.useState<number | null>(null);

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

  // Filter rail acara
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

  // Active acara resolution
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

  // Rekap per Sie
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

  // Roster pengurus untuk form picker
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
  }, [absConfig?.tahun_aktif, rosterSemua, angkatanAktif, periodeSemua, angkatanAktifObj?.tahun]);

  // Filtered panitia rows in active event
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
      if (subtab === "tidak" && !["izin", "sakit", "alpha"].includes(r.status)) {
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
  async function handleTapStatus(row: AbsensiPanitiaRow, klikStatus: PanitiaStatus) {
    if (!user || !butuh("absensi")) return;
    if (busyIds.has(row.id) || bulkBusy) return;

    const prevStatus = row.status;
    const prevAlasan = row.alasan || "";
    const nextStatus: PanitiaStatus =
      prevStatus === klikStatus ? "belum" : klikStatus;
    const nextAlasan = nextStatus === "belum" ? "" : prevAlasan;

    setBusyIds((prev) => new Set(prev).add(row.id));

    // Optimistic update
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
      // Rollback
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

  // ================= QR INTEGRATION =================
  const qrRoster = React.useMemo<QrRosterCandidate[]>(
    () =>
      activeRekap.rows.map((p) => ({
        nama: p.nama,
        tahun: p.tahun,
        panitiaId: p.id,
        info: p.sie || "",
      })),
    [activeRekap.rows],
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

  // Group formTersedia by tahun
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

  function renderPanitiaRow(p: AbsensiPanitiaRow, idx: number, editable: boolean) {
    const st: PanitiaStatus = VALID_PANITIA_STATUS.has(p.status)
      ? p.status
      : "belum";
    const rowBusy = busyIds.has(p.id) || bulkBusy;

    if (!editable) {
      return (
        <div
          key={p.id}
          className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2.5"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--line)] bg-[var(--paper-2)] text-[11px] font-black text-[var(--gray)]">
              {idx + 1}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-extrabold">
                  {p.nama}
                </span>
                {p.sie && <Badge variant="secondary">{p.sie}</Badge>}
              </div>
              {p.alasan && (
                <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--gray)]">
                  <MessageSquareText className="h-3 w-3 shrink-0" />
                  <span>{p.alasan}</span>
                </div>
              )}
            </div>
          </div>
          <Badge variant={panitiaStatusBadgeVariant(st)} className="shrink-0">
            {labelAbsensiStatus(st)}
          </Badge>
        </div>
      );
    }

    return (
      <div
        key={p.id}
        className={cn(
          "flex flex-col gap-2.5 rounded-[14px] border-2 p-3 sm:flex-row sm:items-center sm:justify-between",
          st === "hadir"
            ? "border-[var(--green)]/60 bg-[var(--green-bg)]/50"
            : st === "alpha"
              ? "border-[var(--red)]/50 bg-[var(--red)]/5"
              : st === "izin"
                ? "border-[var(--yellow)] bg-[var(--yellow)]/10"
                : "border-[var(--line)] bg-[var(--surface)]",
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[11px] font-black">
            {idx + 1}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-extrabold">{p.nama}</span>
              {p.sie && <Badge variant="secondary">{p.sie}</Badge>}
              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                {p.tahun ? String(p.tahun) : "Bebas"}
              </Badge>
            </div>
            {p.alasan && (
              <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--gray)]">
                <MessageSquareText className="h-3 w-3 shrink-0" />
                <span>{p.alasan}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Button
            type="button"
            size="sm"
            variant={st === "hadir" ? "dark" : "outline"}
            disabled={rowBusy}
            onClick={() => void handleTapStatus(p, "hadir")}
            className={cn(
              "h-8 px-2.5 text-xs",
              st === "hadir" &&
                "bg-[var(--green)] text-white border-[var(--bd)]",
            )}
          >
            <Check className="h-3.5 w-3.5" />
            <span>Hadir</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={st === "izin" ? "yellow" : "outline"}
            disabled={rowBusy}
            onClick={() => void handleTapStatus(p, "izin")}
            className="h-8 px-2.5 text-xs"
          >
            Izin
          </Button>
          <Button
            type="button"
            size="sm"
            variant={st === "sakit" ? "dark" : "outline"}
            disabled={rowBusy}
            onClick={() => void handleTapStatus(p, "sakit")}
            className="h-8 px-2.5 text-xs"
          >
            Sakit
          </Button>
          <Button
            type="button"
            size="sm"
            variant={st === "alpha" ? "default" : "outline"}
            disabled={rowBusy}
            onClick={() => void handleTapStatus(p, "alpha")}
            className="h-8 px-2.5 text-xs"
          >
            Alpha
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={p.alasan ? "yellow" : "outline"}
            disabled={rowBusy}
            onClick={() => openAlasanModal(p)}
            title={
              p.alasan ? "Ubah keterangan" : "Tambah keterangan / alasan"
            }
          >
            <MessageSquareText className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Hero & Action Bar */}
      <OsisHero
        icon={UserCheck}
        iconTone="yellow"
        kicker="SEKRETARIS · KEPANITIAAN"
        title="Absen Khusus Panitia"
        subtitle="Tetapkan siapa saja pengurus yang bertugas jadi panitia di hari acara, lalu cek cepat kehadirannya di lapangan."
        meta={
          activeAcara ? (
            <>
              <Badge variant="yellow">
                <CalendarDays className="h-3 w-3" />
                <span className="max-w-[220px] truncate">
                  {activeAcara.nama_acara}
                </span>
              </Badge>
              <Badge variant="outline">
                <Calendar className="h-3 w-3" />
                <span>{fmtTanggalPendek(activeAcara.tanggal)}</span>
              </Badge>
              <Badge variant="green" className="tabular">
                <CheckCircle2 className="h-3 w-3" />
                <span>
                  {activeRekap.hadir}/{activeRekap.total} Hadir ({pctHadir}%)
                </span>
              </Badge>
            </>
          ) : (
            <Badge variant="secondary" className="tabular">
              <CalendarDays className="h-3 w-3" />
              <span>{acaraList.length} Acara Tersimpan</span>
            </Badge>
          )
        }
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
            </div>
          </div>
        }
      />

      {/* Migration Missing Banner */}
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

      {/* Workspace 2-Kolom 70% Kiri (Ceklis Panitia) / 30% Kanan (KPI, Rail Acara & Rekap Sie) */}
      <div className="osis-cols">
        {/* KANAN 30% (HP: paling atas): KPI + Acara Rail + Rekap per Sie */}
        <aside className="osis-side">
          <div className="osis-side-stats grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Panitia Ditetapkan"
          value={activeRekap.total}
          sub={
            <span className="block truncate">
              {activeAcara?.nama_acara || "belum ada acara"}
            </span>
          }
          icon={Users}
          tone="blue"
          valueClassName="text-[var(--tone-blue-fg)]"
        />

        <OsisStatCard
          label="Ada / Hadir"
          value={activeRekap.hadir}
          sub={`${pctHadir}% dari panitia`}
          icon={CheckCircle2}
          tone="green"
          surface="mint"
          valueClassName="text-[var(--green)]"
        />

        <OsisStatCard
          label="Izin / Sakit / Alpha"
          value={activeRekap.tidak}
          sub={`${activeRekap.izin} Izin · ${activeRekap.sakit} Sakit · ${activeRekap.alpha} Alpha`}
          icon={UserX}
          tone="red"
          valueClassName="text-[var(--red)]"
        />

        <OsisStatCard
          label="Belum Dicek"
          value={activeRekap.belum}
          sub={
            activeRekap.belum === 0 && activeRekap.total > 0
              ? "semua sudah dicek"
              : "menunggu absen"
          }
          icon={Hourglass}
          tone="yellow"
          surface="amber"
          valueClassName="text-[var(--tone-amber-fg)]"
        />
      </div>

          <OsisPanel
            title="Acara Kepanitiaan"
            icon={CalendarDays}
            iconTone="yellow"
            contentClassName="p-3.5 sm:p-4"
            action={
              <Badge variant="dark" className="tabular">
                {railList.length}
              </Badge>
            }
          >
            {loadingAcara ? (
              <ListRowsSkeleton rows={3} compact />
            ) : railList.length === 0 ? (
              <div className="py-6 text-center text-xs font-semibold text-[var(--gray)]">
                {acaraList.length > 0
                  ? "Tidak ada acara sesuai filter."
                  : "Belum ada acara kepanitiaan."}
              </div>
            ) : (
              <div className="space-y-1.5">
                {railList.map((a) => {
                  const st = hitungRekapAcara(panitiaByAcara(a.id));
                  const isAktif = activeAcara?.id === a.id;
                  const done = st.total > 0 && st.belum === 0;
                  const sub =
                    fmtTanggalPendek(a.tanggal) +
                    (a.lokasi ? ` · ${a.lokasi}` : "");
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => selectAcara(a.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2.5 text-left transition-all cursor-pointer",
                        isAktif
                          ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                          : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black">
                          {a.nama_acara}
                        </div>
                        <div className="truncate text-[11px] font-semibold opacity-75">
                          {sub}
                        </div>
                      </div>
                      <Badge
                        variant={done ? "green" : isAktif ? "dark" : "outline"}
                        className="shrink-0 tabular"
                      >
                        {st.hadir}/{st.total} Ada
                      </Badge>
                    </button>
                  );
                })}
              </div>
            )}
          </OsisPanel>

          {sieList.length > 0 && (
            <OsisPanel
              title="Rekap per Sie / Tugas"
              icon={Network}
              iconTone="purple"
              contentClassName="p-3.5 sm:p-4"
              action={
                <Badge variant="outline" className="tabular">
                  {sieList.length}
                </Badge>
              }
            >
              <div className="space-y-1.5">
                {sieList.map(([lbl, inf]) => {
                  const on = filterSie === lbl;
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setFilterSie(on ? "" : lbl)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-[10px] border-2 px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer",
                        on
                          ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                          : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)]",
                      )}
                    >
                      <span className="truncate">{lbl}</span>
                      <Badge
                        variant={on ? "yellow" : "secondary"}
                        className="shrink-0 tabular"
                      >
                        {inf.hadir}/{inf.total} Ada
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </OsisPanel>
          )}
        </aside>

        {/* KIRI 70%: QR Banner, Filter Chips & Ceklis Panitia Acara Aktif */}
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
          {/* Top-Nav Integrated Search & Filter Drawer */}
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

          {/* Event Content */}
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
            <OsisPanel
              title={activeAcara.nama_acara}
              subtitle={fmtTanggalPanjang(activeAcara.tanggal)}
              icon={ClipboardCheck}
              iconTone="yellow"
              contentClassName="p-4 sm:p-5 space-y-4"
              action={
                canManage ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditAcaraForm(activeAcara)}
                    >
                      <UserPen className="h-3.5 w-3.5" />
                      <span>Edit Panitia</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmDeleteAcara(activeAcara)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </Button>
                  </div>
                ) : undefined
              }
            >
              {/* Event Meta Pills */}
              {(activeAcara.lokasi || activeAcara.pengunggah) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-[var(--gray)]">
                  {activeAcara.lokasi && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[var(--red)]" />
                      <span className="text-[var(--ink)] font-bold">
                        {activeAcara.lokasi}
                      </span>
                    </span>
                  )}
                  {activeAcara.pengunggah && (
                    <span className="inline-flex items-center gap-1.5">
                      <UserPen className="h-3.5 w-3.5" />
                      Dibuat oleh {activeAcara.pengunggah}
                    </span>
                  )}
                </div>
              )}

              {/* Event Note */}
              {activeAcara.catatan && (
                <div className="flex items-start gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-2.5 text-xs font-semibold shadow-[2px_2px_0_var(--sh)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--red)]" />
                  <span>{activeAcara.catatan}</span>
                </div>
              )}

              {/* Progress Bar */}
              <div className="space-y-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-3.5 shadow-[3px_3px_0_var(--sh)]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold">
                    Progres:{" "}
                    <b className="font-black text-[var(--ink)] tabular">
                      {activeRekap.hadir} / {activeRekap.total} Hadir (
                      {pctHadir}%)
                    </b>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {filterSie && (
                      <button
                        type="button"
                        onClick={() => setFilterSie("")}
                        className="cursor-pointer"
                      >
                        <Badge variant="yellow">
                          {filterSie} <X className="h-3 w-3" />
                        </Badge>
                      </button>
                    )}
                    <Badge variant="outline" className="tabular">
                      {activeRekap.belum} Belum
                    </Badge>
                    {activeRekap.izin > 0 && (
                      <Badge variant="yellow" className="tabular">
                        {activeRekap.izin} Izin
                      </Badge>
                    )}
                    {activeRekap.sakit > 0 && (
                      <Badge variant="secondary" className="tabular">
                        {activeRekap.sakit} Sakit
                      </Badge>
                    )}
                    {activeRekap.alpha > 0 && (
                      <Badge variant="default" className="tabular">
                        {activeRekap.alpha} Alpha
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex h-3 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]">
                  {activeRekap.total > 0 && (
                    <>
                      {activeRekap.hadir > 0 && (
                        <div
                          className="bg-[var(--green)] transition-[width] duration-300"
                          style={{
                            width: `${(activeRekap.hadir / activeRekap.total) * 100}%`,
                          }}
                        />
                      )}
                      {activeRekap.izin > 0 && (
                        <div
                          className="bg-[var(--yellow)] transition-[width] duration-300"
                          style={{
                            width: `${(activeRekap.izin / activeRekap.total) * 100}%`,
                          }}
                        />
                      )}
                      {activeRekap.sakit > 0 && (
                        <div
                          className="bg-[var(--tone-blue-fg)] transition-[width] duration-300"
                          style={{
                            width: `${(activeRekap.sakit / activeRekap.total) * 100}%`,
                          }}
                        />
                      )}
                      {activeRekap.alpha > 0 && (
                        <div
                          className="bg-[var(--red)] transition-[width] duration-300"
                          style={{
                            width: `${(activeRekap.alpha / activeRekap.total) * 100}%`,
                          }}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Summary Mode vs Detail/Edit Mode */}
              {!showDetail ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider">
                      <UserX className="h-4 w-4 text-[var(--red)]" />
                      <span>Ringkasan Tidak Hadir</span>
                      <Badge variant="secondary" className="tabular">
                        {tidakHadirRows.length}
                      </Badge>
                    </div>

                    {canManage && (
                      <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                        <Switch
                          checked={editMode}
                          onCheckedChange={(checked) => {
                            setEditMode(checked);
                            if (checked) setDetailOpen(true);
                          }}
                        />
                        <span>Mode Edit</span>
                      </label>
                    )}
                  </div>

                  {tidakHadirRows.length > 0 ? (
                    <div className="space-y-2">
                      {tidakHadirRows.map((p, idx) =>
                        renderPanitiaRow(p, idx, false),
                      )}
                      {activeRekap.belum > 0 && (
                        <div className="flex items-center gap-2 rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 text-xs font-semibold text-[var(--gray)]">
                          <Hourglass className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Masih ada <b>{activeRekap.belum} panitia</b> belum
                            dicek kehadirannya.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : activeRekap.total === 0 ? (
                    <div className="py-6 text-center text-xs font-semibold text-[var(--gray)]">
                      Belum ada panitia yang ditetapkan di acara ini.
                    </div>
                  ) : activeRekap.belum === 0 ? (
                    <div className="flex items-center justify-center gap-2 rounded-[14px] border-2 border-[var(--green)] bg-[var(--green-bg)] p-4 text-sm font-black text-[var(--green)]">
                      <CheckCircle2 className="h-5 w-5" />
                      <span>
                        Semua panitia ({activeRekap.hadir} orang) hadir!
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-5 text-center text-xs font-semibold text-[var(--gray)]">
                      Belum ada yang tidak hadir ({activeRekap.hadir} hadir ·{" "}
                      {activeRekap.belum} belum dicek).
                    </div>
                  )}

                  {activeRekap.total > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => setDetailOpen(true)}
                    >
                      <List className="h-4 w-4" />
                      <span>
                        Lihat Lebih Detail ({activeRekap.total} Panitia)
                      </span>
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {!forceDetail ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDetailOpen(false);
                          setEditMode(false);
                        }}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Ringkasan</span>
                      </Button>
                    ) : (
                      <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)] tabular">
                        Detail Panitia ({tampilRows.length}/{activeRekap.total})
                      </div>
                    )}

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-3">
                        {isEdit && activeRekap.belum > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={bulkBusy}
                            onClick={() => setConfirmSisaAlpha(true)}
                          >
                            <UserX className="h-3.5 w-3.5 text-[var(--red)]" />
                            <span>Sisa = Alpha ({activeRekap.belum})</span>
                          </Button>
                        )}
                        <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                          <Switch
                            checked={editMode}
                            onCheckedChange={(checked) => {
                              setEditMode(checked);
                              if (checked) setDetailOpen(true);
                            }}
                          />
                          <span>Mode Edit</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Bold Neo-Brutalist Sub-tabs */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-1.5 shadow-[2.5px_2.5px_0_var(--sh)] sm:grid-cols-4">
                    {(
                      [
                        { id: "semua", lbl: "Semua", cnt: activeRekap.total },
                        { id: "belum", lbl: "Belum", cnt: activeRekap.belum },
                        { id: "hadir", lbl: "Hadir", cnt: activeRekap.hadir },
                        {
                          id: "tidak",
                          lbl: "Tidak Hadir",
                          cnt: activeRekap.tidak,
                        },
                      ] as const
                    ).map((t) => {
                      const active = subtab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSubtab(t.id)}
                          className={cn(
                            "flex items-center justify-center gap-1 rounded-[10px] px-2.5 py-1.5 text-xs font-black transition-all cursor-pointer tabular",
                            active
                              ? "border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]"
                              : "border-[2.5px] border-transparent text-[var(--ink)] hover:bg-[var(--surface)]",
                          )}
                        >
                          <span>{t.lbl}</span>
                          <span className="opacity-75">({t.cnt})</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Panitia List */}
                  {tampilRows.length === 0 ? (
                    <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-6 text-center text-xs font-semibold text-[var(--gray)]">
                      Tidak ada panitia yang cocok dengan filter tab/pencarian
                      ini.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {tampilRows.map((p, idx) =>
                        renderPanitiaRow(p, idx, isEdit),
                      )}
                    </div>
                  )}
                </div>
              )}
            </OsisPanel>
          )}
        </section>
      </div>

      {/* =================== SHEET 1: BUAT / EDIT ACARA & PANITIA =================== */}
      <OsisSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        size="wide"
        title={
          formEditId
            ? "Edit Acara & Daftar Panitia"
            : "Buat Acara Panitia"
        }
        subtitle="Isi detail hari acara dan tetapkan panitia (dari data anggota OSIS atau nama bebas siapa saja)."
        icon={UserCheck}
        iconTone="yellow"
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
              type="submit"
              form="ap-acara-form"
              disabled={savingForm}
            >
              {savingForm && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan Acara &amp; Panitia</span>
            </Button>
          </>
        }
      >
          <form
            id="ap-acara-form"
            onSubmit={(e) => void handleSaveAcara(e)}
            className="space-y-4"
          >
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Left Column: Detail Acara + Roster Picker */}
              <div className="space-y-3">
                <div className="space-y-2.5 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3.5">
                  <div className="text-xs font-black uppercase tracking-wider">
                    Detail Acara
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="ap-nama">Nama Acara</Label>
                      <Input
                        id="ap-nama"
                        value={formNama}
                        onChange={(e) => setFormNama(e.target.value)}
                        placeholder="cth: Classmeeting Hari 1 / MPLS"
                        maxLength={120}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ap-tgl">Tanggal Acara</Label>
                      <OsisDatePicker
                        id="ap-tgl"
                        type="date"
                        value={formTanggal}
                        onChange={setFormTanggal}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="ap-lokasi">
                        Lokasi / Titik Kumpul (opsional)
                      </Label>
                      <Input
                        id="ap-lokasi"
                        value={formLokasi}
                        onChange={(e) => setFormLokasi(e.target.value)}
                        placeholder="cth: Lapangan Utama / Aula"
                        maxLength={100}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ap-catatan">
                        Catatan Singkat (opsional)
                      </Label>
                      <Input
                        id="ap-catatan"
                        value={formCatatan}
                        onChange={(e) => setFormCatatan(e.target.value)}
                        placeholder="cth: Kumpul jam 06.30 pakai PDH"
                        maxLength={240}
                      />
                    </div>
                  </div>
                </div>

                {/* Picker Box */}
                <div className="space-y-2.5 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                      <UserPlus className="h-4 w-4 text-[var(--red)]" />
                      Pilih / Tambah Panitia ({formTersedia.length} anggota)
                    </span>
                  </div>

                  {/* Copy from another event */}
                  {salinCandidates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="flex-1 min-w-[160px]">
                        <Select
                          value={formSalinId || "__none__"}
                          onValueChange={(v) =>
                            setFormSalinId(v === "__none__" ? "" : v)
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Salin dari acara lain..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">
                              — Pilih acara sebelumnya —
                            </SelectItem>
                            {salinCandidates.map((a) => (
                              <SelectItem key={a.id} value={String(a.id)}>
                                {a.nama_acara} ({panitiaByAcara(a.id).length}{" "}
                                org)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={salinDariAcaraLain}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin Panitia</span>
                      </Button>
                    </div>
                  )}

                  {/* Tahun filter pills */}
                  {tahunAktifRoster.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={formTahunFokus === 0 ? "dark" : "outline"}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setFormTahunFokus(0)}
                      >
                        Semua ({tahunAktifRoster.join("/")})
                      </Button>
                      {tahunAktifRoster.map((y) => (
                        <Button
                          key={y}
                          type="button"
                          size="sm"
                          variant={formTahunFokus === y ? "dark" : "outline"}
                          className="h-7 px-2.5 text-xs"
                          onClick={() => setFormTahunFokus(y)}
                        >
                          Periode {y}
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* Search + Custom Names + Pilih Semua */}
                  <div className="flex gap-1.5">
                    <Input
                      value={formSearch}
                      onChange={(e) => setFormSearch(e.target.value)}
                      onPaste={(e) => {
                        const txt = e.clipboardData.getData("text");
                        if (!txt || !/[\r\n]/.test(txt)) return;
                        e.preventDefault();
                        const clean = txt
                          .split(/\r?\n/)
                          .map((l) => l.trim())
                          .filter(Boolean)
                          .join(", ");
                        setFormSearch((prev) =>
                          (prev ? `${prev}, ${clean}` : clean).slice(0, 2000),
                        );
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter" &&
                          !e.ctrlKey &&
                          !e.metaKey &&
                          !e.shiftKey
                        ) {
                          e.preventDefault();
                          const parsed = parseNamaBebas(formSearch);
                          if (parsed.length > 1) {
                            addCustomNamesToForm();
                            return;
                          }
                          if (formTersedia.length > 0) {
                            addPanitiaToForm(
                              formTersedia[0].nama,
                              formTersedia[0].tahun,
                            );
                          } else {
                            addCustomNamesToForm();
                          }
                        }
                      }}
                      placeholder="Cari anggota atau ketik nama bebas (pisah koma/paste)..."
                      maxLength={2000}
                      className="h-9"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={pilihSemuaFormTersedia}
                      className="shrink-0 h-9"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Pilih Semua</span>
                    </Button>
                  </div>

                  {/* Roster List + Quick Custom Button */}
                  <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    {formCustomCandidates.length > 0 && (
                      <button
                        type="button"
                        onClick={addCustomNamesToForm}
                        className="flex w-full items-center justify-between gap-2 rounded-[10px] border-2 border-dashed border-[var(--red)] bg-[var(--red)]/10 px-3 py-2 text-left text-xs font-extrabold text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <UserPlus className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {formCustomCandidates.length > 1
                              ? `Tambah ${formCustomCandidates.length} nama bebas: ${formCustomCandidates.slice(0, 3).join(", ")}${formCustomCandidates.length > 3 ? ", ..." : ""}`
                              : `Tambah "${formCustomCandidates[0]}" sebagai nama bebas`}
                          </span>
                        </span>
                        <Badge variant="default" className="shrink-0">
                          {formCustomCandidates.length > 1 ? "Multi" : "Bebas"}
                        </Badge>
                      </button>
                    )}

                    {formTersedia.length === 0 ? (
                      <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
                        {rosterSiap
                          ? formSearch.trim()
                            ? formCustomCandidates.length > 0
                              ? "Tidak ada di data anggota OSIS. Klik tombol di atas atau tekan Enter."
                              : "Nama tersebut sudah ada di daftar panitia."
                            : "Semua anggota pada filter ini sudah masuk daftar panitia. Ketik nama siapa saja di kolom atas untuk tambah bebas."
                          : "Memuat daftar pengurus..."}
                      </div>
                    ) : (
                      formTersediaGrouped.map(([th, items]) => (
                        <div key={String(th)} className="space-y-1">
                          <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-black uppercase text-[var(--gray)]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {th === "?" ? "Tanpa Tahun" : `Periode ${th}`}
                            </span>
                            <span>{items.length}</span>
                          </div>
                          {items.map((a) => (
                            <button
                              key={`${a.nama}-${a.tahun ?? "x"}`}
                              type="button"
                              onClick={() => addPanitiaToForm(a.nama, a.tahun)}
                              className="flex w-full items-center justify-between gap-2 rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                                <span className="truncate">{a.nama}</span>
                              </span>
                              {(a.jabatan || a.kelas) && (
                                <span className="ml-2 shrink-0 text-[10px] font-semibold text-[var(--gray)]">
                                  {[a.jabatan, a.kelas]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Selected Panitia List */}
              <div className="space-y-2.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                    <ClipboardCheck className="h-4 w-4 text-[var(--red)]" />
                    Panitia Ditetapkan ({formDipilih.length} orang)
                  </span>
                  {formDipilih.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-[var(--red)]"
                      onClick={() => setFormDipilih([])}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Kosongkan</span>
                    </Button>
                  )}
                </div>

                <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                  {formDipilih.length === 0 ? (
                    <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-8 text-center text-xs font-semibold text-[var(--gray)]">
                      Belum ada panitia dipilih. Pilih dari data anggota atau
                      ketik nama bebas di kolom kiri.
                    </div>
                  ) : (
                    formDipilih.map((item, idx) => (
                      <div
                        key={`${normText(item.nama)}-${idx}`}
                        className="flex flex-col gap-1.5 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] p-2.5 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-5 text-center font-mono text-[11px] font-black text-[var(--gray)]">
                            {idx + 1}
                          </span>
                          <span className="truncate text-xs font-extrabold">
                            {item.nama}
                          </span>
                          <Badge
                            variant={item.tahun ? "outline" : "yellow"}
                            className="shrink-0 px-1.5 py-0 text-[10px]"
                          >
                            {item.tahun ? String(item.tahun) : "Bebas"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={item.sie}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormDipilih((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, sie: val } : x,
                                ),
                              );
                            }}
                            placeholder="Sie / tugas (opsional)"
                            maxLength={60}
                            className="h-8 text-xs sm:w-44"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              setFormDipilih((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            title="Hapus dari panitia"
                            className="h-8 w-8 text-[var(--red)] hover:text-[var(--red)]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

          </form>
      </OsisSheet>

      {/* =================== SHEET 2: KETERANGAN / ALASAN PER PANITIA =================== */}
      <OsisSheet
        open={Boolean(alasanTarget)}
        onOpenChange={(o) => {
          if (!o) setAlasanTarget(null);
        }}
        size="compact"
        title={alasanTarget?.nama || "Keterangan Panitia"}
        subtitle="Pilih status & tambahkan catatan opsional untuk panitia ini."
        icon={UserPen}
        iconTone="yellow"
        badge="Edit"
        badgeTone="edit"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={savingAlasan}
              onClick={() => setAlasanTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="ap-alasan-form"
              disabled={savingAlasan}
            >
              {savingAlasan && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan</span>
            </Button>
          </>
        }
      >
          <form
            id="ap-alasan-form"
            onSubmit={(e) => void handleSaveAlasan(e)}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Status Kehadiran</Label>
              <Select
                value={alasanStatus}
                onValueChange={(v) => setAlasanStatus(v as PanitiaStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hadir">Ada (Hadir)</SelectItem>
                  <SelectItem value="izin">Izin</SelectItem>
                  <SelectItem value="sakit">Sakit</SelectItem>
                  <SelectItem value="alpha">Alpha (Tidak Ada)</SelectItem>
                  <SelectItem value="belum">Belum Dicek</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ap-alasan-inp">
                Keterangan / Alasan (opsional)
              </Label>
              <Input
                id="ap-alasan-inp"
                value={alasanInput}
                onChange={(e) => setAlasanInput(e.target.value)}
                placeholder="cth: Izin ikut lomba / Jaga pos depan / Telat 15 menit"
                maxLength={200}
              />
            </div>

          </form>
      </OsisSheet>

      {/* =================== MODAL 3: ABSEN QR PANEL (PANITIA) =================== */}
      <AbsensiQrPanel
        open={qrOpen}
        onOpenChange={setQrOpen}
        initialTab={qrTab}
        initialSesiId={qrSesiId}
        target="panitia"
        contextLabel={activeAcara?.nama_acara || "Absen Panitia"}
        angkatanId={activeAcara?.angkatan_id || angkatanAktif}
        tanggalDefault={activeAcara?.tanggal || hariIniIso()}
        kegiatanDefault={activeAcara?.nama_acara || ""}
        acara={
          activeAcara
            ? {
                id: activeAcara.id,
                nama_acara: activeAcara.nama_acara,
                tanggal: activeAcara.tanggal,
              }
            : null
        }
        roster={qrRoster}
        onPublished={handleQrPublished}
      />

      {/* =================== CONFIRM DIALOGS =================== */}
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
