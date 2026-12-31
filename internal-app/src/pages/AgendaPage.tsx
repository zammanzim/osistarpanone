import * as React from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { CalendarDays, Camera, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  deleteAgendaWithFotos,
  fetchAgendaList,
  fetchAgendaQuickData,
  fetchAgendaRingkas,
  fetchNamaPengurusList,
  normalizeAgendaFotos,
  saveAgendaWithFotos,
  type AgendaFoto,
  type AgendaRow,
} from "@/api/agenda";
import { fetchSekbidList, tautkanKalenderAgenda } from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { useViewModePref } from "@/contexts/PreferencesContext";
import { useAutoLoadMore } from "@/hooks/useAutoLoadMore";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  AGENDA_PAGE_SIZE,
  VIEW_STORAGE_KEY,
  groupAgendaByDay,
  groupNamaByAngkatan,
  localTodayYmd,
  type AgendaFormState,
  type AgendaViewMode,
  type PendingFotoFile,
} from "@/components/agenda/agenda-helpers";
import { AgendaDetailDialog } from "@/components/agenda/AgendaDetailDialog";
import { AgendaFormSheet } from "@/components/agenda/AgendaFormSheet";
import type { AgendaQuickPreset } from "@/components/agenda/agenda-presets";
import { AgendaSidebarSummary } from "@/components/agenda/AgendaSidebarSummary";
import { AgendaTimelinePanel } from "@/components/agenda/AgendaTimelinePanel";

export function AgendaPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, akses, angkatanAktif, isSuper, bisa } = useAuth();

  const bisaGlobal = isSuper || bisa("agenda");
  const sekbidSaya = akses?.sekbid_id || null;
  const bolehTambah = bisaGlobal || Boolean(sekbidSaya);

  const [filterSekbid, setFilterSekbid] = React.useState<number | null>(() =>
    sekbidSaya ? Number(sekbidSaya) : null,
  );
  const manualSekbidRef = React.useRef(false);
  const prevSekbidSayaRef = React.useRef<number | null>(
    sekbidSaya ? Number(sekbidSaya) : null,
  );

  React.useEffect(() => {
    const nextDefault = sekbidSaya ? Number(sekbidSaya) : null;
    if (prevSekbidSayaRef.current !== nextDefault) {
      prevSekbidSayaRef.current = nextDefault;
      manualSekbidRef.current = false;
      setFilterSekbid(nextDefault);
    } else if (!manualSekbidRef.current && nextDefault && filterSekbid === null) {
      setFilterSekbid(nextDefault);
    }
  }, [sekbidSaya, filterSekbid]);

  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterNama, setFilterNama] = React.useState<string>("");
  const [filterQ, setFilterQ] = React.useState("");
  const [filterFoto, setFilterFoto] = React.useState(false);
  const [viewMode, handleChangeView] = useViewModePref<AgendaViewMode>(
    "agendaView",
    ["grid", "list"],
    "grid",
    VIEW_STORAGE_KEY,
  );
  const [openKebabId, setOpenKebabId] = React.useState<number | null>(null);

  const [detailItem, setDetailItem] = React.useState<AgendaRow | null>(null);
  const [detailFotoIdx, setDetailFotoIdx] = React.useState(0);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<AgendaRow | null>(null);
  const [fromKalenderId, setFromKalenderId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState<AgendaFormState>({
    sekbid_id: "",
    judul: "",
    tanggal: localTodayYmd(),
    lokasi: "",
    deskripsi: "",
  });
  const [existingFotos, setExistingFotos] = React.useState<AgendaFoto[]>([]);
  const [removedPaths, setRemovedPaths] = React.useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = React.useState<PendingFotoFile[]>([]);
  const [uploadStatus, setUploadStatus] = React.useState<string>("");
  const [deleteTarget, setDeleteTarget] = React.useState<AgendaRow | null>(null);
  const [activePresetId, setActivePresetId] = React.useState<string | null>(
    null,
  );

  // Tutup kebab menu saat klik di luar atau tekan Esc
  React.useEffect(() => {
    if (openKebabId === null) return;
    const onDocClick = () => setOpenKebabId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenKebabId(null);
    };
    document.addEventListener("click", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [openKebabId]);

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const namaQuery = useQuery({
    queryKey: ["agenda", "nama-pengurus", angkatanAktif],
    queryFn: () => fetchNamaPengurusList(angkatanAktif),
  });

  const agendaQuery = useInfiniteQuery({
    queryKey: ["agenda", "list", angkatanAktif, filterSekbid, filterNama],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      fetchAgendaList({
        sekbidId: filterSekbid,
        nama: filterNama || null,
        angkatanId: angkatanAktif,
        limit: AGENDA_PAGE_SIZE,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < AGENDA_PAGE_SIZE) return undefined;
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
  });

  const ringkasQuery = useQuery({
    queryKey: [
      "agenda",
      "ringkas",
      user?.id,
      angkatanAktif,
      filterSekbid,
      filterNama,
    ],
    queryFn: () =>
      fetchAgendaRingkas({
        userId: user!.id,
        sekbidId: filterSekbid,
        nama: filterNama || null,
        angkatanId: angkatanAktif,
      }),
    enabled: Boolean(user?.id),
  });

  const quickDataQuery = useQuery({
    queryKey: ["agenda", "quick-data", angkatanAktif],
    queryFn: () => fetchAgendaQuickData(angkatanAktif),
    enabled: formOpen && !editingItem && Boolean(user?.id),
    staleTime: 2 * 60_000,
  });

  const sekbidList = sekbidQuery.data || [];
  const namaList = namaQuery.data || [];
  const rows = React.useMemo(() => {
    const pages = agendaQuery.data?.pages;
    if (!pages || pages.length === 0) return [];
    const seen = new Set<number>();
    const out: AgendaRow[] = [];
    for (const page of pages) {
      for (const item of page) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item);
      }
    }
    return out;
  }, [agendaQuery.data]);
  const ringkas = ringkasQuery.data || null;

  const namaGroups = React.useMemo(
    () => groupNamaByAngkatan(namaList),
    [namaList],
  );

  const namaSekbid = React.useCallback(
    (id: number | null | undefined) => {
      if (!id) return "-";
      const hit = sekbidList.find((s) => Number(s.id) === Number(id));
      return hit ? hit.nama : `Sekbid #${id}`;
    },
    [sekbidList],
  );

  const bisaKendali = React.useCallback(
    (sekbidId: number | null | undefined) => {
      if (bisaGlobal) return true;
      if (!sekbidSaya || !sekbidId) return false;
      return Number(sekbidSaya) === Number(sekbidId);
    },
    [bisaGlobal, sekbidSaya],
  );

  // Cleanup pending object URLs on unmount
  React.useEffect(() => {
    return () => {
      pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [pendingFiles]);

  // Cek prefill dari Kalender (via router state, atau fallback query lama ?from_kalender=<id>)
  const stateFromKal = (location.state as { fromKalenderId?: number } | null)
    ?.fromKalenderId;
  const legacyFromKal = searchParams.get("from_kalender");
  const fromKalTrigger = stateFromKal
    ? String(stateFromKal)
    : legacyFromKal || "";
  React.useEffect(() => {
    if (!fromKalTrigger) return;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem("osis_agenda_from_kalender");
      if (raw) sessionStorage.removeItem("osis_agenda_from_kalender");
    } catch {
      raw = null;
    }
    if (legacyFromKal || stateFromKal) {
      navigate("/agenda", { replace: true, state: null });
    }
    if (!raw || !bolehTambah) return;
    try {
      const pf = JSON.parse(raw) as {
        kalender_id?: number;
        sekbid_id?: number | null;
        judul?: string;
        tanggal?: string;
        lokasi?: string;
        deskripsi?: string;
      };
      setEditingItem(null);
      setFromKalenderId(pf.kalender_id || null);
      setExistingFotos([]);
      setRemovedPaths([]);
      setPendingFiles([]);
      setForm({
        sekbid_id: pf.sekbid_id
          ? String(pf.sekbid_id)
          : sekbidSaya
            ? String(sekbidSaya)
            : "",
        judul: String(pf.judul || "").slice(0, 80),
        tanggal: pf.tanggal || localTodayYmd(),
        lokasi: String(pf.lokasi || "").slice(0, 80),
        deskripsi: String(pf.deskripsi || "").slice(0, 500),
      });
      setFormOpen(true);
      toast.info(
        "Data jadwal kalender terisi otomatis — tinggal tambahkan foto dokumentasi.",
      );
    } catch {
      // Abaikan payload rusak
    }
  }, [fromKalTrigger, legacyFromKal, stateFromKal, bolehTambah, sekbidSaya, navigate]);

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const added: PendingFotoFile[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) {
        toast.error(`"${f.name}" bukan file gambar.`);
        continue;
      }
      added.push({ file: f, previewUrl: URL.createObjectURL(f) });
    }
    if (added.length > 0) {
      setPendingFiles((prev) => [...prev, ...added]);
    }
  }

  function handleRemoveExistingFoto(idx: number, path: string) {
    setRemovedPaths((p) => [...p, path]);
    setExistingFotos((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleRemovePendingFile(idx: number, previewUrl: string) {
    URL.revokeObjectURL(previewUrl);
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  const agendaFiles = React.useMemo(
    () => pendingFiles.map((p) => p.file),
    [pendingFiles],
  );
  const agendaDraftData = React.useMemo(
    () => ({ form, removedPaths }),
    [form, removedPaths],
  );
  const agendaDraft = useFormDraft<{
    form: AgendaFormState;
    removedPaths: string[];
  }>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "agenda",
          editingItem
            ? `edit:${editingItem.id}`
            : fromKalenderId
              ? `kalender:${fromKalenderId}`
              : "create",
        )
      : null,
    active: formOpen,
    data: agendaDraftData,
    files: agendaFiles,
    isDirty: (d, fs) => {
      if (fs.length > 0 || d.removedPaths.length > 0) return true;
      if (editingItem) {
        return (
          d.form.sekbid_id !== String(editingItem.sekbid_id) ||
          d.form.judul !== (editingItem.judul || "") ||
          d.form.tanggal !== (editingItem.tanggal ? editingItem.tanggal.slice(0, 10) : "") ||
          d.form.lokasi !== (editingItem.lokasi || "") ||
          d.form.deskripsi !== (editingItem.deskripsi || "")
        );
      }
      return Boolean(
        d.form.judul.trim() ||
          d.form.lokasi.trim() ||
          d.form.deskripsi.trim(),
      );
    },
    onRestoreData: (saved) => {
      if (saved?.form) setForm(saved.form);
      if (editingItem && Array.isArray(saved?.removedPaths) && saved.removedPaths.length > 0) {
        setRemovedPaths(saved.removedPaths);
        const remSet = new Set(saved.removedPaths);
        setExistingFotos(
          normalizeAgendaFotos(editingItem.fotos).filter((f) => !remSet.has(f.path)),
        );
      }
    },
    onRestoreFiles: (savedFiles) => {
      const restored = savedFiles.map((f) => ({
        file: f,
        previewUrl: URL.createObjectURL(f),
      }));
      setPendingFiles((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return restored;
      });
    },
  });

  function discardAgendaDraft() {
    agendaDraft.clearDraft();
    setActivePresetId(null);
    pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingFiles([]);
    setRemovedPaths([]);
    if (editingItem) {
      setExistingFotos(normalizeAgendaFotos(editingItem.fotos));
      setForm({
        sekbid_id: String(editingItem.sekbid_id),
        judul: editingItem.judul || "",
        tanggal: editingItem.tanggal ? editingItem.tanggal.slice(0, 10) : "",
        lokasi: editingItem.lokasi || "",
        deskripsi: editingItem.deskripsi || "",
      });
    } else {
      const defaultSb = bisaGlobal
        ? filterSekbid || sekbidSaya || sekbidList[0]?.id || ""
        : sekbidSaya || "";
      setExistingFotos([]);
      setForm({
        sekbid_id: defaultSb ? String(defaultSb) : "",
        judul: "",
        tanggal: localTodayYmd(),
        lokasi: "",
        deskripsi: "",
      });
    }
    toast.info("Draft agenda dibuang.");
  }

  function closeForm() {
    pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingFiles([]);
    setExistingFotos([]);
    setRemovedPaths([]);
    setEditingItem(null);
    setFromKalenderId(null);
    setActivePresetId(null);
    setUploadStatus("");
    setFormOpen(false);
  }

  function handleApplyPreset(preset: AgendaQuickPreset) {
    setForm((prev) => ({
      ...prev,
      sekbid_id:
        bisaGlobal && !prev.sekbid_id && preset.sekbidId
          ? String(preset.sekbidId)
          : prev.sekbid_id,
      judul: preset.judul.slice(0, 80),
      tanggal: preset.tanggal || localTodayYmd(),
      lokasi: preset.lokasi.slice(0, 80),
      deskripsi: preset.deskripsi.slice(0, 500),
    }));
    if (preset.kalenderId) {
      setFromKalenderId(preset.kalenderId);
    } else {
      setFromKalenderId(null);
    }
    setActivePresetId(preset.id);
  }

  function openCreate() {
    if (!bolehTambah) {
      toast.error("Kamu tidak punya hak menambah agenda.");
      return;
    }
    setEditingItem(null);
    setFromKalenderId(null);
    setActivePresetId(null);
    setExistingFotos([]);
    setRemovedPaths([]);
    setPendingFiles([]);
    const defaultSb = bisaGlobal
      ? filterSekbid || sekbidSaya || sekbidList[0]?.id || ""
      : sekbidSaya || "";
    setForm({
      sekbid_id: defaultSb ? String(defaultSb) : "",
      judul: "",
      tanggal: localTodayYmd(),
      lokasi: "",
      deskripsi: "",
    });
    setFormOpen(true);
  }

  function openEdit(item: AgendaRow) {
    setOpenKebabId(null);
    if (!bisaKendali(item.sekbid_id)) {
      toast.error("Kamu tidak punya kendali atas sekbid ini.");
      return;
    }
    setEditingItem(item);
    setFromKalenderId(null);
    setExistingFotos(normalizeAgendaFotos(item.fotos));
    setRemovedPaths([]);
    setPendingFiles([]);
    setForm({
      sekbid_id: String(item.sekbid_id),
      judul: item.judul || "",
      tanggal: item.tanggal ? item.tanggal.slice(0, 10) : "",
      lokasi: item.lokasi || "",
      deskripsi: item.deskripsi || "",
    });
    setDetailItem(null);
    setFormOpen(true);
  }

  function openDetail(item: AgendaRow, fotoIdx = 0) {
    setOpenKebabId(null);
    const fotos = normalizeAgendaFotos(item.fotos);
    setDetailItem(item);
    setDetailFotoIdx(
      Math.max(0, Math.min(fotoIdx, Math.max(0, fotos.length - 1))),
    );
  }

  function handleSelectSekbid(sid: number | null) {
    manualSekbidRef.current = true;
    setFilterSekbid(sid);
    if (sid && filterNama) {
      const hit = namaList.find((x) => x.nama === filterNama);
      if (hit?.sekbid_id && hit.sekbid_id !== sid) {
        setFilterNama("");
      }
    }
  }

  function handleSelectNama(nama: string) {
    setFilterNama(nama);
    if (!nama) {
      return;
    }
    const hit = namaList.find((x) => x.nama === nama);
    if (hit?.sekbid_id) {
      manualSekbidRef.current = true;
      setFilterSekbid(hit.sekbid_id);
    }
  }

  function resetAllFilters() {
    manualSekbidRef.current = true;
    setFilterSekbid(null);
    setFilterNama("");
    setFilterQ("");
    setFilterFoto(false);
  }

  function resetLocalFilters() {
    setFilterQ("");
    setFilterFoto(false);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!form.judul.trim()) throw new Error("Judul agenda wajib diisi.");
      const sekbidId = bisaGlobal
        ? Number(form.sekbid_id || editingItem?.sekbid_id || 0)
        : editingItem
          ? Number(editingItem.sekbid_id)
          : Number(sekbidSaya || 0);
      if (!sekbidId) {
        throw new Error(
          "Sekbid belum dipilih / jabatanmu tidak cocok sekbid mana pun.",
        );
      }
      if (!bisaKendali(sekbidId)) {
        throw new Error("Kamu tidak punya kendali atas sekbid ini.");
      }

      const savedId = await saveAgendaWithFotos({
        userId: user.id,
        id: editingItem?.id ?? null,
        sekbidId,
        angkatanId: angkatanAktif,
        judul: form.judul,
        deskripsi: form.deskripsi,
        tanggal: form.tanggal || null,
        lokasi: form.lokasi,
        existingFotos,
        removedPaths,
        newFiles: pendingFiles.map((p) => p.file),
        onUploadProgress: (cur, tot, pct) => {
          setUploadStatus(`Upload foto ${cur}/${tot} (${pct}%)...`);
        },
      });

      if (!editingItem && fromKalenderId && savedId > 0) {
        await tautkanKalenderAgenda({
          userId: user.id,
          id: fromKalenderId,
          agendaId: savedId,
        }).catch(() => {});
      }
      return savedId;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["agenda"] });
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      void aktivitasCatat(
        editingItem ? "update_agenda" : "buat_agenda",
        "Agenda",
        form.judul,
        user,
      );
      toast.success(
        editingItem ? "Agenda diperbarui!" : "Agenda dokumentasi ditambahkan!",
      );
      agendaDraft.clearDraft();
      closeForm();
    },
    onError: (err) => {
      setUploadStatus("");
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: AgendaRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteAgendaWithFotos({ userId: user.id, agenda: item });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["agenda"] });
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      void aktivitasCatat("hapus_agenda", "Agenda", item.judul, user);
      toast.success("Agenda dan fotonya dihapus.");
      setDeleteTarget(null);
      if (detailItem?.id === item.id) setDetailItem(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  // Filter lokal (Ada Foto & pencarian teks) + sembunyikan kartu yg sedang diedit
  const qNorm = filterQ.trim().toLowerCase();
  const isEditingOpen = Boolean(editingItem && formOpen);

  const visibleRows = React.useMemo(() => {
    const filtered = rows.filter((a) => {
      if (isEditingOpen && editingItem && a.id === editingItem.id) return false;
      if (filterFoto && normalizeAgendaFotos(a.fotos).length === 0) {
        return false;
      }
      if (!qNorm) return true;
      return [
        a.judul,
        a.deskripsi,
        a.lokasi,
        a.pengunggah,
        namaSekbid(a.sekbid_id),
      ].some((v) => String(v || "").toLowerCase().includes(qNorm));
    });

    return filtered.sort((a, b) => {
      const ta = a.tanggal ? new Date(a.tanggal).getTime() : 0;
      const tb = b.tanggal ? new Date(b.tanggal).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return (
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
      );
    });
  }, [rows, isEditingOpen, editingItem, filterFoto, qNorm, namaSekbid]);

  const dayGroups = React.useMemo(
    () => groupAgendaByDay(visibleRows, sekbidList),
    [visibleRows, sekbidList],
  );

  const activePanelFilterCount =
    (filterSekbid ? 1 : 0) + (filterNama ? 1 : 0) + (filterFoto ? 1 : 0);
  const adaFilterAktif = activePanelFilterCount > 0 || Boolean(qNorm);
  const hasLocalFilter = Boolean(qNorm || filterFoto);
  const habis = !agendaQuery.hasNextPage;

  const loadMoreSentinelRef = useAutoLoadMore({
    enabled:
      Boolean(agendaQuery.hasNextPage) &&
      !agendaQuery.isPending &&
      !agendaQuery.isFetchingNextPage &&
      !agendaQuery.isFetchNextPageError &&
      visibleRows.length > 0,
    requireScrolled: hasLocalFilter,
    onLoadMore: () => {
      if (agendaQuery.hasNextPage && !agendaQuery.isFetchingNextPage) {
        void agendaQuery.fetchNextPage();
      }
    },
  });

  const blnLbl = React.useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
    [],
  );

  return (
    <div className="space-y-4">
      {/* Top-Nav Integrated Search & Filter Drawer (portal ke Header) */}
      <OsisSearchBar
        value={filterQ}
        onChange={setFilterQ}
        placeholder="Cari judul, lokasi, deskripsi, atau pengunggah..."
        filterTitle="Filter Agenda"
        activeFilterCount={activePanelFilterCount}
        showReset={adaFilterAktif}
        onReset={resetAllFilters}
      >
        <div className="osis-sb-field grow">
          <label htmlFor="agendaFilterSekbid">Sekbid / Divisi</label>
          <OsisDropdown
            id="agendaFilterSekbid"
            size="sm"
            value={filterSekbid ? String(filterSekbid) : ""}
            onChange={(val) => handleSelectSekbid(val ? Number(val) : null)}
            options={[
              { value: "", label: "Semua sekbid" },
              ...sekbidList.map((s) => ({
                value: String(s.id),
                label: `${s.nama} (${s.kategori || "Sekbid"})`,
              })),
            ]}
          />
        </div>

        <div className="osis-sb-field grow">
          <label htmlFor="agendaFilterNama">Pengunggah</label>
          <OsisDropdown
            id="agendaFilterNama"
            size="sm"
            value={filterNama}
            onChange={handleSelectNama}
            options={[
              { value: "", label: "Semua nama" },
              ...namaGroups.flatMap((g) =>
                g.names.map((n) => ({
                  value: n,
                  label: n,
                  group: g.label,
                })),
              ),
            ]}
          />
        </div>

        <div className="osis-sb-field">
          <label>Dokumentasi</label>
          <button
            type="button"
            className={cn("osis-sb-pill", filterFoto && "on")}
            aria-pressed={filterFoto}
            title="Tampilkan hanya agenda yang ada foto dokumentasinya"
            onClick={() => setFilterFoto((v) => !v)}
          >
            <Camera className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span>Ada Foto</span>
          </button>
        </div>
      </OsisSearchBar>

      {/* Hero Full-Width 1:1 (tanpa tombol di dalam hero — Tambah lewat FAB) */}
      <OsisHero
        icon={CalendarDays}
        iconTone="yellow"
        title="AGENDA"
        subtitle="Catatan kegiatan yang telah dilaksanakan, disusun berdasarkan hari dan dilengkapi dengan informasi lokasi, nama pengunggah, serta dokumentasi kegiatan."
      />

      {/* Smart FAB melayang kanan bawah */}
      <OsisFab
        actions={
          bolehTambah
            ? [
                {
                  id: "add-agenda",
                  label: "Tambah Agenda",
                  icon: Plus,
                  primary: true,
                  onClick: openCreate,
                },
              ]
            : []
        }
      />

      {/* Workspace 2-Kolom 70% Kiri (Data) / 30% Kanan (Stat + Rail Sekbid) */}
      <OsisWorkspace
        mainLabel="Timeline"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        {/* SIDEBAR KANAN (di mobile muncul paling atas) */}
        <AgendaSidebarSummary
          ringkas={ringkas}
          filterSekbid={filterSekbid}
          filterNama={filterNama}
          blnLbl={blnLbl}
          sekbidList={sekbidList}
          onSelectSekbid={handleSelectSekbid}
          onSwitchToMain={() => setMobileTab("main")}
        />

        {/* AREA UTAMA KIRI 70% */}
        <AgendaTimelinePanel
          sekbidList={sekbidList}
          onSelectSekbid={handleSelectSekbid}
          viewMode={viewMode}
          onChangeView={handleChangeView}
          rowsCount={rows.length}
          visibleCount={visibleRows.length}
          ringkas={ringkas}
          dayGroups={dayGroups}
          filterSekbid={filterSekbid}
          filterNama={filterNama}
          filterFoto={filterFoto}
          filterQ={filterQ}
          qNorm={qNorm}
          adaFilterAktif={adaFilterAktif}
          hasLocalFilter={hasLocalFilter}
          isEditingOpen={isEditingOpen}
          isPending={agendaQuery.isPending}
          isError={agendaQuery.isError}
          isFetchingNextPage={agendaQuery.isFetchingNextPage}
          isFetchNextPageError={agendaQuery.isFetchNextPageError}
          habis={habis}
          openKebabId={openKebabId}
          loadMoreSentinelRef={loadMoreSentinelRef}
          namaSekbid={namaSekbid}
          bisaKendali={bisaKendali}
          onClearSekbid={() => handleSelectSekbid(null)}
          onClearNama={() => setFilterNama("")}
          onClearFoto={() => setFilterFoto(false)}
          onClearQ={() => setFilterQ("")}
          onResetLocalFilters={resetLocalFilters}
          onResetAllFilters={resetAllFilters}
          onRefetch={() => void agendaQuery.refetch()}
          onFetchNextPage={() => void agendaQuery.fetchNextPage()}
          onToggleKebab={(id) =>
            setOpenKebabId((cur) => (cur === id ? null : id))
          }
          onCloseKebab={() => setOpenKebabId(null)}
          onOpenDetail={openDetail}
          onEdit={openEdit}
          onRequestDelete={setDeleteTarget}
        />
      </OsisWorkspace>

      {/* Modal Detail Agenda (Universal OsisDetailDialog) */}
      <AgendaDetailDialog
        detailItem={detailItem}
        fotoIdx={detailFotoIdx}
        onFotoIdxChange={setDetailFotoIdx}
        sekbidNama={detailItem ? namaSekbid(detailItem.sekbid_id) : "-"}
        canControl={Boolean(detailItem && bisaKendali(detailItem.sekbid_id))}
        onClose={() => setDetailItem(null)}
        onEdit={openEdit}
        onRequestDelete={setDeleteTarget}
      />

      {/* Form Bottom Sheet 1:1 (2-Kolom .osis-fcols + .osis-fsec) */}
      <AgendaFormSheet
        open={formOpen}
        isEditing={Boolean(editingItem)}
        bisaGlobal={bisaGlobal}
        sekbidList={sekbidList}
        form={form}
        onChangeForm={setForm}
        existingFotos={existingFotos}
        pendingFiles={pendingFiles}
        isSaving={saveMutation.isPending}
        uploadStatus={uploadStatus}
        onClose={closeForm}
        onSave={() => saveMutation.mutate()}
        onAddFiles={addFiles}
        onRemoveExistingFoto={handleRemoveExistingFoto}
        onRemovePendingFile={handleRemovePendingFile}
        draftRestored={agendaDraft.restored}
        draftSavedAt={agendaDraft.savedAt}
        draftFileCount={agendaDraft.restoredFileCount}
        onDiscardDraft={discardAgendaDraft}
        quickData={quickDataQuery.data}
        quickLoading={quickDataQuery.isLoading}
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus agenda ini?"
        description={`Agenda "${deleteTarget?.judul || ""}" beserta seluruh foto dokumentasinya akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
