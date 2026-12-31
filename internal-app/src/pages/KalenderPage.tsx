import * as React from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar as CalendarIcon, Plus } from "lucide-react";
import { toast } from "sonner";
import { fetchAgendaRange } from "@/api/agenda";
import {
  createKalender,
  deleteKalender,
  fetchKalenderList,
  fetchProgramList,
  fetchSekbidList,
  setKalenderSelesai,
  updateKalender,
  type KalenderFormPayload,
  type KalenderRow,
} from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { useViewModePref } from "@/contexts/PreferencesContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { NotFoundPage } from "./NotFoundPage";
import { makeDraftKey } from "@/lib/form-draft";
import { kirimPushManual } from "@/lib/push-api";
import { KalenderDetailDialog } from "@/components/kalender/KalenderDetailDialog";
import { KalenderFormSheet } from "@/components/kalender/KalenderFormSheet";
import { KalenderListView } from "@/components/kalender/KalenderListView";
import { KalenderMonthGrid } from "@/components/kalender/KalenderMonthGrid";
import { KalenderScopeBar } from "@/components/kalender/KalenderScopeBar";
import { KalenderSelectedDayPanel } from "@/components/kalender/KalenderSelectedDayPanel";
import {
  buildMonthCells,
  buildUnifiedEntries,
  fmtJam,
  fmtTanggalPendek,
  fromYmd,
  KATEGORI_LIST,
  toYmd,
  type UnifiedEntry,
} from "@/components/kalender/kalender-helpers";
import { OsisHero } from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { CalendarGridSkeleton } from "@/components/osis/OsisSkeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const EMPTY_KALENDER_ENTRIES: UnifiedEntry[] = [];

export function KalenderPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id?: string; tgl?: string }>();
  const [searchParams] = useSearchParams();
  const { user, akses, angkatanAktif, isSuper, isLintasAngkatan, bisa } =
    useAuth();

  const cleanPathname = location.pathname.replace(/\/+$/, "");
  const invalidRouteParam = Boolean(
    (params.id && !/^\d+$/.test(params.id)) ||
      (params.tgl && !/^\d{4}-\d{2}-\d{2}$/.test(params.tgl)),
  );

  const today = React.useMemo(() => toYmd(new Date()), []);
  const todayMs = React.useMemo(() => fromYmd(today).getTime(), [today]);

  const routeTgl =
    params.tgl && /^\d{4}-\d{2}-\d{2}$/.test(params.tgl) ? params.tgl : null;
  const legacyTgl = searchParams.get("tgl");
  const initialDate = React.useMemo(() => {
    const pTgl = routeTgl || legacyTgl;
    if (pTgl && /^\d{4}-\d{2}-\d{2}$/.test(pTgl)) return fromYmd(pTgl);
    return new Date();
  }, [routeTgl, legacyTgl]);

  const [tahunAktif, setTahunAktif] = React.useState(initialDate.getFullYear());
  const [bulanAktif, setBulanAktif] = React.useState(initialDate.getMonth());
  const [tglPilih, setTglPilih] = React.useState(toYmd(initialDate));
  const [viewMode, setViewMode] = useViewModePref<"month" | "list">(
    "kalenderView",
    ["month", "list"],
    "month",
  );
  const [sumberFilter, setSumberFilter] = React.useState<string>("");
  const [kategoriFilter, setKategoriFilter] = React.useState<string>("");
  const [q, setQ] = React.useState("");

  const [modeManual, setModeManual] = React.useState<"global" | "sekbid" | null>(
    () => {
      const m =
        cleanPathname === "/kalender/global"
          ? "global"
          : cleanPathname === "/kalender/sekbid"
            ? "sekbid"
            : searchParams.get("mode");
      return m === "global" || m === "sekbid" ? m : null;
    },
  );

  // Sync tanggal dari clean path /kalender/tanggal/:tgl atau query lama ?tgl=
  React.useEffect(() => {
    const pTgl = routeTgl || legacyTgl;
    if (!pTgl || !/^\d{4}-\d{2}-\d{2}$/.test(pTgl)) return;
    const d = fromYmd(pTgl);
    setTahunAktif(d.getFullYear());
    setBulanAktif(d.getMonth());
    setTglPilih(pTgl);
    if (legacyTgl) {
      navigate(`/kalender/tanggal/${pTgl}`, { replace: true });
    }
  }, [routeTgl, legacyTgl, navigate]);

  // Backward-compat ?mode=sekbid|global
  const legacyMode = searchParams.get("mode");
  React.useEffect(() => {
    if (legacyMode === "global" || legacyMode === "sekbid") {
      setModeManual(legacyMode);
      navigate(`/kalender/${legacyMode}`, { replace: true });
    }
  }, [legacyMode, navigate]);
  const [sekbidPickId, setSekbidPickId] = React.useState<number | null>(null);

  const [detailUid, setDetailUid] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingKal, setEditingKal] = React.useState<KalenderRow | null>(null);
  const [form, setForm] = React.useState<KalenderFormPayload>({
    sekbid_id: null,
    program_id: null,
    judul: "",
    kategori: "rapat",
    deskripsi: "",
    tanggal: today,
    tgl_selesai: null,
    jam_mulai: "",
    jam_selesai: "",
    lokasi: "",
    pengingat: "hari_h",
  });
  const [deleteTarget, setDeleteTarget] = React.useState<KalenderRow | null>(
    null,
  );
  const [pushConfirmTarget, setPushConfirmTarget] =
    React.useState<KalenderRow | null>(null);
  const [pushing, setPushing] = React.useState(false);

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const kalenderQuery = useQuery({
    queryKey: ["kalender", angkatanAktif],
    queryFn: () => fetchKalenderList(angkatanAktif),
  });

  const programQuery = useQuery({
    queryKey: ["program", angkatanAktif],
    queryFn: () => fetchProgramList(angkatanAktif),
  });

  // Build 3 bulan bersebelahan (kiri | tengah | kanan) agar swipe live carousel langsung penuh isi & agenda
  const prevMonthDate = React.useMemo(
    () => new Date(tahunAktif, bulanAktif - 1, 1, 12, 0, 0),
    [tahunAktif, bulanAktif],
  );
  const nextMonthDate = React.useMemo(
    () => new Date(tahunAktif, bulanAktif + 1, 1, 12, 0, 0),
    [tahunAktif, bulanAktif],
  );
  const prevMonthCells = React.useMemo(
    () => buildMonthCells(prevMonthDate.getFullYear(), prevMonthDate.getMonth()),
    [prevMonthDate],
  );
  const monthCells = React.useMemo(
    () => buildMonthCells(tahunAktif, bulanAktif),
    [tahunAktif, bulanAktif],
  );
  const nextMonthCells = React.useMemo(
    () => buildMonthCells(nextMonthDate.getFullYear(), nextMonthDate.getMonth()),
    [nextMonthDate],
  );

  const agendaStart = prevMonthCells[0]?.ymd || monthCells[0]?.ymd || "";
  const agendaEnd =
    nextMonthCells[nextMonthCells.length - 1]?.ymd ||
    monthCells[monthCells.length - 1]?.ymd ||
    "";

  const agendaQuery = useQuery({
    queryKey: [
      "agenda",
      "kalender-feed",
      angkatanAktif,
      agendaStart,
      agendaEnd,
    ],
    queryFn: () =>
      fetchAgendaRange({
        angkatanId: angkatanAktif,
        tglMulai: agendaStart,
        tglSelesai: agendaEnd,
      }),
    enabled: Boolean(agendaStart && agendaEnd),
    placeholderData: (prev) => prev,
  });

  const sekbidList = sekbidQuery.data || [];
  const jadwalList = kalenderQuery.data || [];
  const programList = programQuery.data || [];
  const agendaList = agendaQuery.data || [];

  const sekbidSaya = akses?.sekbid_id || null;
  const bisaGlobal = bisa("kalender");

  const isBphAtauSuper = React.useMemo(() => {
    if (isSuper || isLintasAngkatan || bisaGlobal) return true;
    if (sekbidSaya) {
      const sb = sekbidList.find((s) => Number(s.id) === Number(sekbidSaya));
      if (sb && String(sb.kategori || "").toUpperCase() === "BPH") return true;
    }
    const labelJab = String(user?.jabatan || akses?.sekbid_nama || "").trim();
    return /^(ketua|wakil|sekretaris|bendahara|humas|pembina)\b/i.test(
      labelJab,
    );
  }, [isSuper, isLintasAngkatan, bisaGlobal, sekbidSaya, sekbidList, user, akses]);

  const modeLingkup: "global" | "sekbid" = React.useMemo(() => {
    if (modeManual) return modeManual;
    if (isBphAtauSuper || !sekbidSaya) return "global";
    return "sekbid";
  }, [modeManual, isBphAtauSuper, sekbidSaya]);

  const activeSekbidTarget = React.useMemo(() => {
    if (isBphAtauSuper) {
      return sekbidPickId || sekbidSaya || sekbidList[0]?.id || null;
    }
    return sekbidSaya;
  }, [isBphAtauSuper, sekbidPickId, sekbidSaya, sekbidList]);

  const bisaKendali = React.useCallback(
    (sekbidId: number | null | undefined) => {
      if (bisaGlobal) return true;
      if (!sekbidSaya || !sekbidId) return false;
      return Number(sekbidSaya) === Number(sekbidId);
    },
    [bisaGlobal, sekbidSaya],
  );

  const bolehTambah = bisaGlobal || Boolean(sekbidSaya);

  const namaSekbid = React.useCallback(
    (sekbidId: number | null | undefined) => {
      if (!sekbidId) return "Umum (Seluruh OSIS)";
      const hit = sekbidList.find((s) => Number(s.id) === Number(sekbidId));
      return hit ? hit.nama : `Sekbid #${sekbidId}`;
    },
    [sekbidList],
  );

  // Auto-open dari /kalender/jadwal/:id (atau fallback query lama ?id=)
  const autoOpenId =
    params.id && /^\d+$/.test(params.id)
      ? params.id
      : searchParams.get("id");
  React.useEffect(() => {
    if (!autoOpenId || !/^\d+$/.test(autoOpenId) || jadwalList.length === 0) {
      return;
    }
    const hit = jadwalList.find((x) => Number(x.id) === Number(autoOpenId));
    if (!hit) return;
    const d = fromYmd(hit.tanggal);
    setTahunAktif(d.getFullYear());
    setBulanAktif(d.getMonth());
    setTglPilih(String(hit.tanggal).slice(0, 10));
    setDetailUid(`kal-${hit.id}`);
    navigate("/kalender", { replace: true });
  }, [autoOpenId, jadwalList, navigate]);

  // Gabungkan 3 sumber
  const allEntries = React.useMemo<UnifiedEntry[]>(
    () => buildUnifiedEntries(jadwalList, programList, agendaList),
    [jadwalList, programList, agendaList],
  );

  const filteredEntries = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    return allEntries.filter((it) => {
      if (modeLingkup === "sekbid" && activeSekbidTarget) {
        if (it.sekbidId && Number(it.sekbidId) !== Number(activeSekbidTarget)) {
          return false;
        }
      }
      if (sumberFilter && it.sumber !== sumberFilter) return false;
      if (kategoriFilter && it.kategori !== kategoriFilter) return false;
      if (
        query &&
        ![it.judul, it.lokasi, it.deskripsi, it.pengunggah, namaSekbid(it.sekbidId)].some(
          (v) => String(v || "").toLowerCase().includes(query),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [
    allEntries,
    modeLingkup,
    activeSekbidTarget,
    sumberFilter,
    kategoriFilter,
    q,
    namaSekbid,
  ]);

  const entriesByDateMap = React.useMemo(() => {
    const map = new Map<string, UnifiedEntry[]>();
    if (!agendaStart || !agendaEnd) return map;
    for (const it of filteredEntries) {
      if (it.selesaiTgl < agendaStart || it.mulai > agendaEnd) continue;
      const startYmd = it.mulai > agendaStart ? it.mulai : agendaStart;
      const endYmd = it.selesaiTgl < agendaEnd ? it.selesaiTgl : agendaEnd;
      const cur = fromYmd(startYmd);
      const endMs = fromYmd(endYmd).getTime();
      while (cur.getTime() <= endMs) {
        const key = toYmd(cur);
        const arr = map.get(key);
        if (arr) arr.push(it);
        else map.set(key, [it]);
        cur.setDate(cur.getDate() + 1);
      }
    }
    for (const arr of map.values()) {
      arr.sort((a, b) =>
        (a.jamMulai || "99:99").localeCompare(b.jamMulai || "99:99"),
      );
    }
    return map;
  }, [filteredEntries, agendaStart, agendaEnd]);

  const entriesForDate = React.useCallback(
    (ymd: string) => {
      const hit = entriesByDateMap.get(ymd);
      if (hit) return hit;
      if (agendaStart && agendaEnd && ymd >= agendaStart && ymd <= agendaEnd) {
        return EMPTY_KALENDER_ENTRIES;
      }
      return filteredEntries
        .filter((it) => ymd >= it.mulai && ymd <= it.selesaiTgl)
        .sort((a, b) =>
          (a.jamMulai || "99:99").localeCompare(b.jamMulai || "99:99"),
        );
    },
    [entriesByDateMap, agendaStart, agendaEnd, filteredEntries],
  );

  const selectedDayEntries = React.useMemo(
    () => entriesForDate(tglPilih),
    [entriesForDate, tglPilih],
  );

  // Jumlah entri khusus per sekbid (bulan aktif saat mode bulan, atau total saat mode daftar)
  const sekbidCountMap = React.useMemo(() => {
    const map = new Map<number, number>();
    const lastDay = new Date(tahunAktif, bulanAktif + 1, 0).getDate();
    const ym = `${tahunAktif}-${String(bulanAktif + 1).padStart(2, "0")}`;
    const mStart = `${ym}-01`;
    const mEnd = `${ym}-${String(lastDay).padStart(2, "0")}`;

    for (const it of allEntries) {
      if (!it.sekbidId) continue;
      if (sumberFilter && it.sumber !== sumberFilter) continue;
      if (kategoriFilter && it.kategori !== kategoriFilter) continue;
      if (viewMode === "month" && (it.mulai > mEnd || it.selesaiTgl < mStart)) {
        continue;
      }
      const sid = Number(it.sekbidId);
      map.set(sid, (map.get(sid) || 0) + 1);
    }
    return map;
  }, [allEntries, tahunAktif, bulanAktif, viewMode, sumberFilter, kategoriFilter]);

  const prevMonthLabel = React.useMemo(
    () =>
      prevMonthDate.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
    [prevMonthDate],
  );

  const monthLabel = React.useMemo(
    () =>
      new Date(tahunAktif, bulanAktif, 1, 12, 0, 0).toLocaleDateString(
        "id-ID",
        { month: "long", year: "numeric" },
      ),
    [tahunAktif, bulanAktif],
  );

  const nextMonthLabel = React.useMemo(
    () =>
      nextMonthDate.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
    [nextMonthDate],
  );

  const detailEntry = React.useMemo(
    () => allEntries.find((x) => x.uid === detailUid) || null,
    [allEntries, detailUid],
  );

  const kalenderDraft = useFormDraft<KalenderFormPayload>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "kalender",
          editingKal ? `edit:${editingKal.id}` : "create",
        )
      : null,
    active: formOpen,
    data: form,
    isDirty: (d) => {
      if (editingKal) {
        return (
          d.judul !== (editingKal.judul || "") ||
          d.deskripsi !== (editingKal.deskripsi || "") ||
          d.lokasi !== (editingKal.lokasi || "") ||
          d.kategori !== (editingKal.kategori || "rapat") ||
          d.tanggal !== String(editingKal.tanggal || today).slice(0, 10) ||
          (d.tgl_selesai || null) !==
            (editingKal.tgl_selesai
              ? String(editingKal.tgl_selesai).slice(0, 10)
              : null) ||
          d.jam_mulai !== (editingKal.jam_mulai || "") ||
          d.jam_selesai !== (editingKal.jam_selesai || "") ||
          d.pengingat !== (editingKal.pengingat || "hari_h") ||
          d.sekbid_id !== editingKal.sekbid_id ||
          d.program_id !== editingKal.program_id
        );
      }
      return Boolean(
        d.judul.trim() ||
          d.deskripsi.trim() ||
          d.lokasi.trim() ||
          d.jam_mulai ||
          d.jam_selesai ||
          d.tgl_selesai ||
          d.program_id,
      );
    },
    onRestoreData: (saved) => setForm(saved),
  });

  function discardKalenderDraft() {
    kalenderDraft.clearDraft();
    if (editingKal) {
      setForm({
        sekbid_id: editingKal.sekbid_id,
        program_id: editingKal.program_id,
        judul: editingKal.judul || "",
        kategori: editingKal.kategori || "rapat",
        deskripsi: editingKal.deskripsi || "",
        tanggal: String(editingKal.tanggal || today).slice(0, 10),
        tgl_selesai: editingKal.tgl_selesai
          ? String(editingKal.tgl_selesai).slice(0, 10)
          : null,
        jam_mulai: editingKal.jam_mulai || "",
        jam_selesai: editingKal.jam_selesai || "",
        lokasi: editingKal.lokasi || "",
        pengingat: editingKal.pengingat || "hari_h",
      });
    } else {
      const defaultSekbid =
        !bisaGlobal && sekbidSaya
          ? sekbidSaya
          : modeLingkup === "sekbid"
            ? activeSekbidTarget
            : null;
      setForm({
        sekbid_id: defaultSekbid,
        program_id: null,
        judul: "",
        kategori: "rapat",
        deskripsi: "",
        tanggal: tglPilih || today,
        tgl_selesai: null,
        jam_mulai: "",
        jam_selesai: "",
        lokasi: "",
        pengingat: "hari_h",
      });
    }
    toast.info("Draft jadwal dibuang.");
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (editingKal) {
        await updateKalender({ userId: user.id, id: editingKal.id, form });
      } else {
        await createKalender({
          userId: user.id,
          angkatanId: angkatanAktif,
          form,
        });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      void aktivitasCatat(
        editingKal ? "update_kalender" : "buat_kalender",
        "Kalender",
        form.judul,
        user,
      );
      toast.success(
        editingKal ? "Jadwal diperbarui!" : "Jadwal ditambahkan ke kalender!",
      );
      kalenderDraft.clearDraft();
      setFormOpen(false);
      setEditingKal(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const toggleSelesaiMutation = useMutation({
    mutationFn: async (entry: UnifiedEntry) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await setKalenderSelesai({
        userId: user.id,
        id: entry.rawId,
        selesai: !entry.selesai,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      toast.success("Status jadwal diperbarui.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal ubah status.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: KalenderRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteKalender({ userId: user.id, id: item.id });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      void aktivitasCatat("hapus_kalender", "Kalender", item.judul, user);
      toast.success("Jadwal dihapus.");
      setDeleteTarget(null);
      setDetailUid(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  function openCreateForm(preset?: Partial<KalenderFormPayload>) {
    if (!bolehTambah) {
      toast.error("Kamu tidak punya hak menambah jadwal kalender.");
      return;
    }
    setEditingKal(null);
    const defaultSekbid = bisaGlobal
      ? modeLingkup === "sekbid"
        ? activeSekbidTarget
        : null
      : sekbidSaya;
    setForm({
      sekbid_id: preset?.sekbid_id !== undefined ? preset.sekbid_id : defaultSekbid,
      program_id: preset?.program_id ?? null,
      judul: preset?.judul || "",
      kategori: preset?.kategori || "rapat",
      deskripsi: preset?.deskripsi || "",
      tanggal: preset?.tanggal || tglPilih || today,
      tgl_selesai: preset?.tgl_selesai ?? null,
      jam_mulai: preset?.jam_mulai || "",
      jam_selesai: preset?.jam_selesai || "",
      lokasi: preset?.lokasi || "",
      pengingat: preset?.pengingat || "hari_h",
    });
    setFormOpen(true);
  }

  function openEditForm(item: KalenderRow) {
    if (!bisaKendali(item.sekbid_id)) {
      toast.error("Hanya bisa mengubah jadwal milik sekbid sendiri.");
      return;
    }
    setEditingKal(item);
    setForm({
      sekbid_id: item.sekbid_id,
      program_id: item.program_id,
      judul: item.judul || "",
      kategori: item.kategori || "rapat",
      deskripsi: item.deskripsi || "",
      tanggal: String(item.tanggal || today).slice(0, 10),
      tgl_selesai: item.tgl_selesai ? String(item.tgl_selesai).slice(0, 10) : null,
      jam_mulai: item.jam_mulai || "",
      jam_selesai: item.jam_selesai || "",
      lokasi: item.lokasi || "",
      pengingat: item.pengingat || "hari_h",
    });
    setDetailUid(null);
    setFormOpen(true);
  }

  async function handleConfirmPush() {
    if (!pushConfirmTarget) return;
    setPushing(true);
    try {
      const jam = fmtJam(
        pushConfirmTarget.jam_mulai,
        pushConfirmTarget.jam_selesai,
      );
      const tglStr = fmtTanggalPendek(
        String(pushConfirmTarget.tanggal || "").slice(0, 10),
      );
      const judulPush = `⏰ ${pushConfirmTarget.judul}`.slice(0, 80);
      const isiPush =
        `${tglStr} · ${jam}${pushConfirmTarget.lokasi ? ` · 📍 ${pushConfirmTarget.lokasi}` : ""}`.slice(
          0,
          180,
        );
      const r = await kirimPushManual({
        judul: judulPush,
        isi: isiPush,
        url: `/kalender/jadwal/${pushConfirmTarget.id}`,
        audience: "osis",
        modul: "kalender",
        kalender_id: pushConfirmTarget.id,
      });
      const tot = Number(r.total || 0);
      toast.success(
        tot
          ? `Pengingat terkirim ke ${r.terkirim || 0} dari ${tot} perangkat!`
          : "Belum ada perangkat target yang mengaktifkan notifikasi.",
      );
      void aktivitasCatat("push_kalender", "Kalender", pushConfirmTarget.judul, user);
      setPushConfirmTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal kirim push.");
    } finally {
      setPushing(false);
    }
  }

  function handleToAgenda(entry: UnifiedEntry) {
    try {
      sessionStorage.setItem(
        "osis_agenda_from_kalender",
        JSON.stringify({
          kalender_id: entry.rawId,
          sekbid_id: entry.sekbidId || sekbidSaya || null,
          judul: entry.judul,
          tanggal: entry.mulai,
          lokasi: entry.lokasi,
          deskripsi: entry.deskripsi,
        }),
      );
    } catch {
      // Abaikan error storage
    }
    setDetailUid(null);
    navigate("/agenda", { state: { fromKalenderId: entry.rawId } });
  }

  const selectedDayPanelRef = React.useRef<HTMLElement>(null);
  const [dayHighlight, setDayHighlight] = React.useState(false);

  function handleSelectDate(ymd: string, scrollToPanel = true) {
    setTglPilih(ymd);
    if (params.tgl) {
      navigate("/kalender", { replace: true });
    }
    setDayHighlight(true);
    window.setTimeout(() => setDayHighlight(false), 550);

    if (!scrollToPanel) return;
    requestAnimationFrame(() => {
      const el = selectedDayPanelRef.current;
      if (!el) return;
      if (window.innerWidth < 960) {
        const nav = document.querySelector("header[data-osis-header]");
        const navH = nav ? nav.getBoundingClientRect().height : 64;
        const top =
          window.scrollY + el.getBoundingClientRect().top - (navH + 14);
        window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      } else {
        el.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  function shiftMonth(delta: number) {
    const next = new Date(tahunAktif, bulanAktif + delta, 1, 12, 0, 0);
    setTahunAktif(next.getFullYear());
    setBulanAktif(next.getMonth());
  }

  function goToday() {
    const now = new Date();
    setTahunAktif(now.getFullYear());
    setBulanAktif(now.getMonth());
    handleSelectDate(toYmd(now), false);
  }

  const isLoading = kalenderQuery.isLoading || sekbidQuery.isLoading;

  if (invalidRouteParam) {
    return <NotFoundPage embedded />;
  }

  return (
    <div className="space-y-5">
      {/* OSIS Signature Hero */}
      <OsisHero
        icon={CalendarIcon}
        iconTone="yellow"
        kicker="JADWAL & PENGINGAT"
        title="KALENDER INTERNAL OSIS"
        subtitle="Kumpulan jadwal dan pengingat internal program kerja bulanan maupun tahunan serta dokumentasi kegiatan setiap sekbid."
      />

      <OsisFab
        actions={
          bolehTambah
            ? [
                {
                  id: "add-jadwal",
                  label: "Tambah Jadwal",
                  icon: Plus,
                  primary: true,
                  onClick: () => openCreateForm(),
                },
              ]
            : []
        }
      />

      {/* Top-Nav Integrated Search & Filter Drawer */}
      <OsisSearchBar
        value={q}
        onChange={setQ}
        placeholder="Cari jadwal, pengingat, program, lokasi, atau sekbid..."
        filterTitle="Filter Kalender"
        activeFilterCount={(sumberFilter ? 1 : 0) + (kategoriFilter ? 1 : 0)}
        showReset={Boolean(q.trim() || sumberFilter || kategoriFilter)}
        onReset={() => {
          setQ("");
          setSumberFilter("");
          setKategoriFilter("");
        }}
      >
        <div className="osis-sb-field grow">
          <label htmlFor="kalFilterSumber">Sumber Jadwal</label>
          <OsisDropdown
            id="kalFilterSumber"
            size="sm"
            value={sumberFilter}
            onChange={setSumberFilter}
            options={[
              { value: "", label: "Semua sumber" },
              { value: "kalender", label: "Jadwal & Pengingat" },
              { value: "bulanan", label: "Program Bulanan" },
              { value: "tahunan", label: "Program Tahunan" },
              { value: "agenda", label: "Agenda Dokumentasi" },
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label htmlFor="kalFilterKategori">Kategori Jadwal</label>
          <OsisDropdown
            id="kalFilterKategori"
            size="sm"
            value={kategoriFilter}
            onChange={setKategoriFilter}
            options={[
              { value: "", label: "Semua kategori" },
              ...KATEGORI_LIST.map((k) => ({ value: k.key, label: k.label })),
            ]}
          />
        </div>
      </OsisSearchBar>

      {/* Workspace 2-Kolom 70% Kiri (Papan Kalender/Daftar) / 30% Kanan (Panel Tanggal Terpilih) */}
      <div className="osis-cols osis-mobile-main-first">
        <section className="osis-main">
          {/* Lingkup Global vs Sekbid Bar (Baris 1 dikunci) + Strip Chip Sekbid (Baris 2) */}
          <KalenderScopeBar
            modeLingkup={modeLingkup}
            isBphAtauSuper={isBphAtauSuper}
            sekbidSaya={sekbidSaya}
            sekbidList={sekbidList}
            activeSekbidTarget={activeSekbidTarget}
            sekbidCountMap={sekbidCountMap}
            viewMode={viewMode}
            namaSekbid={namaSekbid}
            onChangeMode={setModeManual}
            onChangeViewMode={setViewMode}
            onPickSekbid={setSekbidPickId}
          />

          {isLoading ? (
            <CalendarGridSkeleton />
          ) : viewMode === "month" ? (
            <KalenderMonthGrid
              prevMonthLabel={prevMonthLabel}
              monthLabel={monthLabel}
              nextMonthLabel={nextMonthLabel}
              prevMonthCells={prevMonthCells}
              monthCells={monthCells}
              nextMonthCells={nextMonthCells}
              today={today}
              todayMs={todayMs}
              tglPilih={tglPilih}
              entriesForDate={entriesForDate}
              onShiftMonth={shiftMonth}
              onGoToday={goToday}
              onSelectDate={(ymd) => handleSelectDate(ymd)}
            />
          ) : (
            <KalenderListView
              entries={filteredEntries}
              jadwalList={jadwalList}
              bisaKendali={bisaKendali}
              namaSekbid={namaSekbid}
              togglePending={toggleSelesaiMutation.isPending}
              onSelectEntry={setDetailUid}
              onToggleSelesai={(entry) => toggleSelesaiMutation.mutate(entry)}
              onEditKalender={openEditForm}
              onDeleteKalender={setDeleteTarget}
            />
          )}
        </section>

        {/* Kanan 30%: Panel Jadwal Tanggal Terpilih (di bawah kalender pada mobile) */}
        <KalenderSelectedDayPanel
          panelRef={selectedDayPanelRef}
          tglPilih={tglPilih}
          dayHighlight={dayHighlight}
          bolehTambah={bolehTambah}
          entries={selectedDayEntries}
          jadwalList={jadwalList}
          bisaKendali={bisaKendali}
          namaSekbid={namaSekbid}
          togglePending={toggleSelesaiMutation.isPending}
          onAddForDate={(ymd) => openCreateForm({ tanggal: ymd })}
          onSelectEntry={setDetailUid}
          onToggleSelesai={(entry) => toggleSelesaiMutation.mutate(entry)}
          onEditKalender={openEditForm}
          onDeleteKalender={setDeleteTarget}
        />
      </div>

      {/* Detail Modal (Universal OsisDetailDialog) */}
      <KalenderDetailDialog
        detailEntry={detailEntry}
        jadwalList={jadwalList}
        bisaKendali={bisaKendali}
        namaSekbid={namaSekbid}
        togglePending={toggleSelesaiMutation.isPending}
        onClose={() => setDetailUid(null)}
        onToggleSelesai={(entry) => toggleSelesaiMutation.mutate(entry)}
        onEditKalender={openEditForm}
        onDeleteKalender={setDeleteTarget}
        onCreateReminderFromProgram={(entry) => {
          setDetailUid(null);
          openCreateForm({
            tanggal: entry.mulai,
            sekbid_id: entry.sekbidId,
            program_id: entry.rawId,
            lokasi: entry.lokasi,
            kategori: "rapat",
            judul: `Persiapan: ${entry.judul}`,
          });
        }}
        onRequestPush={setPushConfirmTarget}
        onToAgenda={handleToAgenda}
      />

      {/* Create / Edit Kalender Form Bottom Sheet */}
      <KalenderFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        isEditing={Boolean(editingKal)}
        form={form}
        onChangeForm={setForm}
        bisaGlobal={bisaGlobal}
        sekbidList={sekbidList}
        programList={programList}
        isPending={saveMutation.isPending}
        onSubmit={() => saveMutation.mutate()}
        draftRestored={kalenderDraft.restored}
        draftSavedAt={kalenderDraft.savedAt}
        onDiscardDraft={discardKalenderDraft}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Jadwal?"
        description={`Hapus "${deleteTarget?.judul || ""}" dari kalender?`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />

      <ConfirmDialog
        open={Boolean(pushConfirmTarget)}
        onOpenChange={(o) => !o && setPushConfirmTarget(null)}
        title="Kirim Pengingat Push?"
        description={`Kirim notifikasi Web Push sekarang ke HP ${
          pushConfirmTarget?.sekbid_id
            ? `anggota ${namaSekbid(pushConfirmTarget.sekbid_id)} + BPH`
            : "seluruh pengurus OSIS"
        }?\n\n⏰ ${pushConfirmTarget?.judul || ""}`}
        confirmLabel="Kirim Sekarang"
        variant="yellow"
        loading={pushing}
        onConfirm={handleConfirmPush}
      />
    </div>
  );
}
