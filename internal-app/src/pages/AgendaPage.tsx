import * as React from "react";
import { useSearchParams } from "react-router-dom";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  AlignLeft,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Clock,
  CloudUpload,
  Copy,
  Crown,
  Eraser,
  Eye,
  FileSignature,
  FilterX,
  Flag,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  Images,
  Landmark,
  Languages,
  Laptop,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Megaphone,
  MoreVertical,
  Network,
  Palette,
  PenLine,
  Pencil,
  Plus,
  Save,
  Shield,
  Sparkles,
  Store,
  Trash2,
  Trophy,
  User,
  UserCheck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteAgendaWithFotos,
  fetchAgendaList,
  fetchAgendaRingkas,
  fetchNamaPengurusList,
  normalizeAgendaFotos,
  saveAgendaWithFotos,
  type AgendaFoto,
  type AgendaRow,
} from "@/api/agenda";
import { fetchSekbidList, tautkanKalenderAgenda } from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { useAutoLoadMore } from "@/hooks/useAutoLoadMore";
import { aktivitasCatat } from "@/lib/aktivitas";
import { getFoto, getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisDetailHero,
  OsisHero,
  OsisKvTile,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { bindContextMenu, copyToClipboard } from "@/components/osis/OsisContextMenu";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const VIEW_STORAGE_KEY = "agenda_view_mode";
const AGENDA_PAGE_SIZE = 24;

function localTodayYmd(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

function kunciTanggal(a: AgendaRow): string {
  const t = String(a.tanggal || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : "";
}

function labelTanggalHari(key: string): string {
  if (!key) return "Tanpa tanggal";
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtTanggalPendek(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function fmtTanggalLengkap(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  return labelTanggalHari(ymd.slice(0, 10));
}

/** Pemetaan ikon per sekbid (paritas AgendaAdmin.sekbidIcon di agenda.js) */
function getSekbidIcon(nama: string): LucideIcon {
  const n = String(nama || "").toLowerCase();
  if (/wakil/.test(n)) return UserCheck;
  if (/ketua/.test(n)) return Crown;
  if (/sekretaris/.test(n)) return FileSignature;
  if (/bendahara/.test(n)) return Wallet;
  if (/humas/.test(n)) return Megaphone;
  if (/rohani/.test(n)) return Sparkles;
  if (/budi|pekerti/.test(n)) return Heart;
  if (/politik/.test(n)) return Landmark;
  if (/olahraga/.test(n)) return Trophy;
  if (/berbangsa|bernegara/.test(n)) return Flag;
  if (/bela/.test(n)) return Shield;
  if (/seni/.test(n)) return Palette;
  if (/bahasa/.test(n)) return Languages;
  if (/wirausaha/.test(n)) return Store;
  if (/\bit\b|teknologi|media/.test(n)) return Laptop;
  return FolderOpen;
}

function getSekbidTone(sid: number | null | undefined): string {
  const n = Number(sid);
  return `sb-t${Number.isFinite(n) ? Math.abs(n) % 6 : 0}`;
}

export function AgendaPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, akses, angkatanAktif, isSuper, bisa } = useAuth();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const bisaGlobal = isSuper || bisa("agenda");
  const sekbidSaya = akses?.sekbid_id || null;
  const bolehTambah = bisaGlobal || Boolean(sekbidSaya);

  const [filterSekbid, setFilterSekbid] = React.useState<number | null>(null);
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterNama, setFilterNama] = React.useState<string>("");
  const [filterQ, setFilterQ] = React.useState("");
  const [filterFoto, setFilterFoto] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"grid" | "list">(() => {
    try {
      return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });
  const [openKebabId, setOpenKebabId] = React.useState<number | null>(null);

  const [detailItem, setDetailItem] = React.useState<AgendaRow | null>(null);
  const [detailFotoIdx, setDetailFotoIdx] = React.useState(0);
  const [detailImgLoaded, setDetailImgLoaded] = React.useState(false);
  const [detailImgError, setDetailImgError] = React.useState(false);
  const detailTouchXRef = React.useRef<number | null>(null);
  const detailThumbsRef = React.useRef<HTMLDivElement | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<AgendaRow | null>(null);
  const [fromKalenderId, setFromKalenderId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState({
    sekbid_id: "" as string,
    judul: "",
    tanggal: localTodayYmd(),
    lokasi: "",
    deskripsi: "",
  });
  const [existingFotos, setExistingFotos] = React.useState<AgendaFoto[]>([]);
  const [removedPaths, setRemovedPaths] = React.useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = React.useState<
    Array<{ file: File; previewUrl: string }>
  >([]);
  const [dragOver, setDragOver] = React.useState(false);
  const [uploadStatus, setUploadStatus] = React.useState<string>("");
  const [deleteTarget, setDeleteTarget] = React.useState<AgendaRow | null>(null);

  // Simpan preferensi viewMode (paritas localStorage "agenda_view_mode")
  function handleChangeView(mode: "grid" | "list") {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, mode);
    } catch {
      // Abaikan
    }
  }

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

  // Grup daftar pengunggah per angkatan, urut angkatan terbaru di atas (paritas agenda.js)
  const namaGroups = React.useMemo(() => {
    const grup: Record<string, string[]> = {};
    for (const x of namaList) {
      const g = String(x.angkatan || "").trim() || "Lainnya";
      (grup[g] = grup[g] || []).push(x.nama);
    }
    const keys = Object.keys(grup).sort((a, b) => {
      const na = /(\d+)\s*$/.exec(a);
      const nb = /(\d+)\s*$/.exec(b);
      if (na && nb) return parseInt(nb[1], 10) - parseInt(na[1], 10);
      if (na) return -1;
      if (nb) return 1;
      return a.localeCompare(b);
    });
    return keys.map((label) => ({ label, names: grup[label] }));
  }, [namaList]);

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

  // Cek prefill dari Kalender (?from_kalender=<id>)
  const fromKalParam = searchParams.get("from_kalender");
  React.useEffect(() => {
    if (!fromKalParam) return;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem("osis_agenda_from_kalender");
      if (raw) sessionStorage.removeItem("osis_agenda_from_kalender");
    } catch {
      raw = null;
    }
    setSearchParams({}, { replace: true });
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
  }, [fromKalParam, bolehTambah, sekbidSaya, setSearchParams]);

  // Keyboard lightbox navigation di modal detail
  React.useEffect(() => {
    if (!detailItem) return;
    const fotos = normalizeAgendaFotos(detailItem.fotos);
    if (fotos.length <= 1) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setDetailImgLoaded(false);
        setDetailImgError(false);
        setDetailFotoIdx((i) => (i + 1) % fotos.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setDetailImgLoaded(false);
        setDetailImgError(false);
        setDetailFotoIdx((i) => (i - 1 + fotos.length) % fotos.length);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailItem]);

  // Auto-scroll thumbnail aktif agar selalu terlihat saat ganti foto
  React.useEffect(() => {
    if (!detailItem) return;
    const wrap = detailThumbsRef.current;
    if (!wrap) return;
    const activeBtn = wrap.querySelector<HTMLElement>("[data-thumb-active='1']");
    activeBtn?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [detailItem, detailFotoIdx]);

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const added: Array<{ file: File; previewUrl: string }> = [];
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

  function closeForm() {
    pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingFiles([]);
    setExistingFotos([]);
    setRemovedPaths([]);
    setEditingItem(null);
    setFromKalenderId(null);
    setUploadStatus("");
    setFormOpen(false);
  }

  function openCreate() {
    if (!bolehTambah) {
      toast.error("Kamu tidak punya hak menambah agenda.");
      return;
    }
    setEditingItem(null);
    setFromKalenderId(null);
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
    setDetailFotoIdx(Math.max(0, Math.min(fotoIdx, Math.max(0, fotos.length - 1))));
    setDetailImgLoaded(false);
    setDetailImgError(false);
  }

  function stepDetailFoto(delta: number) {
    if (detailFotos.length <= 1) return;
    setDetailImgLoaded(false);
    setDetailImgError(false);
    setDetailFotoIdx((i) => (i + delta + detailFotos.length) % detailFotos.length);
  }

  function pickDetailFoto(idx: number) {
    if (idx === detailFotoIdx) return;
    setDetailImgLoaded(false);
    setDetailImgError(false);
    setDetailFotoIdx(idx);
  }

  function handleSelectSekbid(sid: number | null) {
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
      setFilterSekbid(hit.sekbid_id);
    }
  }

  function resetAllFilters() {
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
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }, [rows, isEditingOpen, editingItem, filterFoto, qNorm, namaSekbid]);

  // Kelompokkan per hari (newest -> oldest), kartu di tiap hari urut master sekbid
  const dayGroups = React.useMemo(() => {
    const orderSekbid: Record<number, number> = {};
    sekbidList.forEach((s, idx) => {
      orderSekbid[Number(s.id)] = idx;
    });

    const map: Record<string, AgendaRow[]> = {};
    for (const a of visibleRows) {
      const key = kunciTanggal(a);
      (map[key] = map[key] || []).push(a);
    }

    const keys = Object.keys(map).sort((x, y) => {
      if (x === "" && y !== "") return 1;
      if (y === "" && x !== "") return -1;
      return y.localeCompare(x);
    });

    return keys.map((key) => {
      const items = [...map[key]].sort((a, b) => {
        const ox = orderSekbid[Number(a.sekbid_id)];
        const oy = orderSekbid[Number(b.sekbid_id)];
        if (ox != null && oy != null && ox !== oy) return ox - oy;
        if (ox == null && oy != null) return 1;
        if (oy == null && ox != null) return -1;
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      });
      const nSekbidHari = new Set(items.map((a) => Number(a.sekbid_id))).size;
      return {
        key,
        label: labelTanggalHari(key),
        items,
        nSekbidHari,
      };
    });
  }, [visibleRows, sekbidList]);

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

  const fmtStat = (v: number | undefined) =>
    ringkas ? (Number(v) || 0).toLocaleString("id-ID") : "…";

  const detailFotos = detailItem ? normalizeAgendaFotos(detailItem.fotos) : [];
  const safeDetailIdx =
    detailFotos.length > 0
      ? Math.max(0, Math.min(detailFotoIdx, detailFotos.length - 1))
      : 0;
  const activeDetailFoto = detailFotos[safeDetailIdx] || null;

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
        title="AGENDA OSIS"
        subtitle="Rekam jejak kegiatan yang sudah dilaksanakan — dikelompokkan per hari, lengkap dengan lokasi, pengunggah, dan dokumentasi."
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
        <aside className="osis-side">
          {/* 4 Stat Card dari RPC sekbid_agenda_ringkas */}
          <div className="agenda-stat-grid">
            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico blue">
                  <CalendarCheck className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Total Agenda</span>
              </div>
              <b>{fmtStat(ringkas?.total)}</b>
              <small>
                {filterSekbid || filterNama
                  ? "sesuai filter aktif"
                  : "semua catatan agenda"}
              </small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico yellow">
                  <Clock className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Bulan Ini</span>
              </div>
              <b>{fmtStat(ringkas?.bulan_ini)}</b>
              <small>{blnLbl}</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico red">
                  <Layers className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Sekbid Terlibat</span>
              </div>
              <b>{fmtStat(ringkas?.n_sekbid)}</b>
              <small>divisi aktif</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico green">
                  <Users className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Pengunggah</span>
              </div>
              <b>{fmtStat(ringkas?.n_orang)}</b>
              <small>pengurus tercatat</small>
            </div>
          </div>

          {/* Panel Pilih Sekbid (Desktop: vertical rail card; Mobile: horizontal pill strip) */}
          <div className="sekbid-panel">
            <div className="sekbid-panel-head">
              <span className="inline-flex items-center gap-1.5">
                <Network className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
                <span>Pilih Sekbid</span>
              </span>
              <span className="sekbid-total-pill">{sekbidList.length || 0}</span>
            </div>

            <div className="sekbid-rail">
              <button
                type="button"
                onClick={() => {
                  handleSelectSekbid(null);
                  setMobileTab("main");
                }}
                className={cn("sekbid-rail-btn", filterSekbid === null && "active")}
              >
                <span className="sekbid-rail-ico">
                  <Layers className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <span className="sekbid-rail-txt">
                  <b>Semua Sekbid</b>
                  <small>Gabungan semua divisi</small>
                </span>
                <span className="sekbid-rail-dot" aria-hidden="true" />
              </button>

              {sekbidList.map((s) => {
                const Icon = getSekbidIcon(s.nama);
                const active = filterSekbid === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    title={s.nama}
                    onClick={() => {
                      handleSelectSekbid(active ? null : s.id);
                      setMobileTab("main");
                    }}
                    className={cn("sekbid-rail-btn", active && "active")}
                  >
                    <span className="sekbid-rail-ico">
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
                    </span>
                    <span className="sekbid-rail-txt">
                      <b>{s.nama}</b>
                      <small>{s.kategori || "Sekbid"}</small>
                    </span>
                    <span className="sekbid-rail-dot" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* AREA UTAMA KIRI 70% */}
        <section className="osis-main">
          {/* Toolbar: info hasil + chip filter aktif + toggle Grid/List */}
          <div className="agenda-toolbar-row">
            {(adaFilterAktif || rows.length > 0) && (
              <div className="agenda-bar">
                <span className="agenda-bar-count">
                  Menampilkan <b>{visibleRows.length}</b> agenda
                  {ringkas && !qNorm && !filterFoto && !habis ? (
                    <>
                      {" "}
                      dari <b>{(Number(ringkas.total) || 0).toLocaleString("id-ID")}</b> total
                    </>
                  ) : (qNorm || filterFoto) && rows.length !== visibleRows.length ? (
                    <> (disaring dari {rows.length} dimuat)</>
                  ) : null}
                </span>

                {adaFilterAktif && (
                  <div className="agenda-chips">
                    {filterSekbid && (
                      <button
                        type="button"
                        className="agenda-chip"
                        onClick={() => handleSelectSekbid(null)}
                      >
                        <span>Sekbid: {namaSekbid(filterSekbid)}</span>
                        <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                      </button>
                    )}
                    {filterNama && (
                      <button
                        type="button"
                        className="agenda-chip"
                        onClick={() => setFilterNama("")}
                      >
                        <span>Oleh: {filterNama}</span>
                        <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                      </button>
                    )}
                    {filterFoto && (
                      <button
                        type="button"
                        className="agenda-chip"
                        onClick={() => setFilterFoto(false)}
                      >
                        <span>Ada Foto</span>
                        <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                      </button>
                    )}
                    {qNorm && (
                      <button
                        type="button"
                        className="agenda-chip"
                        onClick={() => setFilterQ("")}
                      >
                        <span>Cari: &ldquo;{filterQ.trim()}&rdquo;</span>
                        <X className="h-3 w-3 text-[var(--red)]" strokeWidth={2.8} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div
              className="agenda-view-toggle"
              role="group"
              aria-label="Mode tampilan agenda"
            >
              <button
                type="button"
                className={cn("agenda-view-btn", viewMode === "grid" && "active")}
                onClick={() => handleChangeView("grid")}
                title="Tampilan Grid Bento"
                aria-label="Tampilan Grid Bento"
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                className={cn("agenda-view-btn", viewMode === "list" && "active")}
                onClick={() => handleChangeView("list")}
                title="Tampilan List Padat"
                aria-label="Tampilan List Padat"
              >
                <List className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
          </div>

          {/* Daftar Agenda Dikelompokkan Per Hari */}
          <div
            className={cn(
              "agenda-list-wrap",
              viewMode === "list" ? "agenda-list-compact" : "agenda-list-grid",
            )}
          >
            {agendaQuery.isPending ? (
              <div className="space-y-4">
                {[0, 1].map((g) => (
                  <div key={g} className="agenda-hari">
                    <div className="agenda-hari-head">
                      <Skel className="h-4 w-48 opacity-40" />
                      <Skel className="ml-auto h-5 w-20 rounded-full opacity-40" />
                    </div>
                    <div className="agenda-grid">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="agenda-card pointer-events-none">
                          <Skel className="h-5 w-28 rounded-full" />
                          <Skel className="h-4 w-3/4" />
                          <Skel className="h-10 w-full" />
                          <div className="grid grid-cols-2 gap-1.5">
                            <Skel className="h-[88px] w-full rounded-[10px]" />
                            <Skel className="h-[88px] w-full rounded-[10px]" />
                          </div>
                          <div className="agenda-card-foot">
                            <Skel className="h-3.5 w-24" />
                            <Skel className="h-5 w-20 rounded-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : agendaQuery.isError && rows.length === 0 ? (
              <div className="agenda-empty-card">
                <CalendarX className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
                <b className="text-[0.95rem] font-black">Gagal memuat agenda</b>
                <p className="max-w-[420px] text-[0.8rem] font-semibold text-[var(--gray)]">
                  Cek koneksi internetmu lalu coba muat ulang.
                </p>
                <div className="mt-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void agendaQuery.refetch()}
                  >
                    Coba Lagi
                  </Button>
                </div>
              </div>
            ) : dayGroups.length === 0 ? (
              isEditingOpen ? (
                <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] px-4 py-6 text-center text-xs font-bold text-[var(--gray)]">
                  <Pencil className="mr-1.5 inline h-3.5 w-3.5" />
                  Sedang mengedit — lihat form yang terbuka.
                </div>
              ) : (qNorm || filterFoto) && rows.length > 0 ? (
                <div className="agenda-empty-card">
                  <FilterX className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
                  <b className="text-[0.95rem] font-black">
                    Belum ada yang cocok di {rows.length} agenda termuat
                  </b>
                  <p className="max-w-[420px] text-[0.8rem] font-semibold text-[var(--gray)]">
                    Pencarian &amp; filter foto menyaring data yang sudah dimuat. Coba
                    muat batch berikutnya atau bersihkan filter.
                  </p>
                  <div className="mt-1.5 flex flex-wrap justify-center gap-2">
                    <Button variant="outline" size="sm" onClick={resetLocalFilters}>
                      <Eraser className="h-3.5 w-3.5" />
                      Bersihkan Filter Lokal
                    </Button>
                  </div>
                </div>
              ) : filterSekbid || filterNama ? (
                <div className="agenda-empty-card">
                  <CalendarX className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
                  <b className="text-[0.95rem] font-black">
                    Belum ada agenda untuk filter ini
                  </b>
                  <p className="max-w-[420px] text-[0.8rem] font-semibold text-[var(--gray)]">
                    Coba tampilkan semua sekbid atau semua pengunggah untuk melihat
                    agenda lainnya.
                  </p>
                  <div className="mt-1.5 flex flex-wrap justify-center gap-2">
                    <Button variant="yellow" size="sm" onClick={resetAllFilters}>
                      <Layers className="h-3.5 w-3.5" />
                      Lihat Semua Agenda
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="agenda-empty-card">
                  <Calendar className="h-7 w-7 text-[var(--red)]" strokeWidth={2.3} />
                  <b className="text-[0.95rem] font-black">Belum ada agenda.</b>
                </div>
              )
            ) : (
              dayGroups.map((group) => {
                const gridMod =
                  group.items.length === 1
                    ? "satu-item"
                    : group.items.length === 2
                      ? "dua-item"
                      : "";

                return (
                  <div key={group.key || "__nodate__"} className="agenda-hari">
                    {/* Dark Header Per Hari */}
                    <div className="agenda-hari-head">
                      <span className="agenda-hari-date">
                        <CalendarDays
                          className="h-4 w-4 text-[var(--yellow)]"
                          strokeWidth={2.5}
                        />
                        <span>{group.label}</span>
                      </span>
                      <div className="agenda-hari-badges">
                        {group.nSekbidHari > 1 && (
                          <span className="agenda-grup-subpill">
                            {group.nSekbidHari} sekbid
                          </span>
                        )}
                        <span className="agenda-grup-count">
                          {group.items.length} agenda
                        </span>
                      </div>
                    </div>

                    {/* Grid / List Kartu Agenda */}
                    <div className={cn("agenda-grid", gridMod)}>
                      {group.items.map((a) => {
                        const fotos = normalizeAgendaFotos(a.fotos);
                        const thumbs = fotos.slice(0, 3);
                        const sisaFoto = fotos.length - 3;
                        const stripCls =
                          thumbs.length === 1
                            ? "n1"
                            : thumbs.length === 2
                              ? "n2"
                              : "n3";
                        const kendali = bisaKendali(a.sekbid_id);
                        const sbNama = namaSekbid(a.sekbid_id);
                        const SbIcon = getSekbidIcon(sbNama);
                        const tone = getSekbidTone(a.sekbid_id);
                        const pel = String(a.pengunggah || "").trim();
                        const lok = String(a.lokasi || "").trim();
                        const kebabOpen = openKebabId === a.id;

                        return (
                          <article
                            key={a.id}
                            onClick={() => openDetail(a, 0)}
                            {...bindContextMenu(() => ({
                              title: a.judul || "Agenda OSIS",
                              subtitle: `${sbNama}${lok ? ` · ${lok}` : ""}`,
                              badge: "Agenda",
                              items: [
                                {
                                  label: "Lihat Detail",
                                  icon: Eye,
                                  tone: "blue",
                                  onSelect: () => openDetail(a, 0),
                                },
                                {
                                  label: "Salin Judul",
                                  icon: Copy,
                                  onSelect: () =>
                                    copyToClipboard(a.judul || "", "Judul agenda disalin!"),
                                },
                                { type: "separator" },
                                {
                                  label: "Edit Agenda",
                                  icon: Pencil,
                                  tone: "yellow",
                                  hidden: !kendali,
                                  onSelect: () => openEdit(a),
                                },
                                {
                                  label: "Hapus Agenda",
                                  icon: Trash2,
                                  danger: true,
                                  hidden: !kendali,
                                  onSelect: () => setDeleteTarget(a),
                                },
                              ],
                            }))}
                            title="Klik untuk lihat detail"
                            className={cn(
                              "agenda-card",
                              fotos.length > 0 && "punya-foto",
                              kendali && "punya-kendali",
                              kebabOpen && "kebab-open",
                            )}
                          >
                            <div className="agenda-card-top">
                              <span className={cn("agenda-sekbid-tag", tone)}>
                                <SbIcon className="h-3 w-3 shrink-0" strokeWidth={2.5} />
                                <span className="truncate">{sbNama}</span>
                              </span>
                            </div>

                            <h4>{a.judul}</h4>

                            {a.deskripsi && (
                              <p className="agenda-desk">{a.deskripsi}</p>
                            )}

                            {thumbs.length > 0 && (
                              <div className={cn("agenda-media-strip", stripCls)}>
                                {thumbs.map((f, fi) => (
                                  <span
                                    key={`${a.id}-f-${fi}`}
                                    className="agenda-media-thumb"
                                    title="Klik untuk lihat foto"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openDetail(a, fi);
                                    }}
                                  >
                                    <img
                                      src={getThumb(f.path)}
                                      onError={(e) => {
                                        const img = e.currentTarget;
                                        if (!img.dataset.fb) {
                                          img.dataset.fb = "1";
                                          img.src = getFoto(f.path);
                                        }
                                      }}
                                      alt={a.judul || "Foto agenda"}
                                      loading="lazy"
                                    />
                                    {fi === 2 && sisaFoto > 0 && (
                                      <span className="agenda-media-more">
                                        +{sisaFoto}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="agenda-card-foot">
                              <div
                                className="agenda-oleh"
                                title={`Diunggah oleh ${pel || "Tanpa pengunggah"}`}
                              >
                                <User
                                  className="h-3.5 w-3.5 shrink-0 text-[var(--red)]"
                                  strokeWidth={2.6}
                                />
                                <span>{pel || "Tanpa pengunggah"}</span>
                              </div>

                              <div className="agenda-meta">
                                {lok ? (
                                  <span className="a-chip lok" title={lok}>
                                    <MapPin
                                      className="h-3 w-3 shrink-0 text-[var(--green)]"
                                      strokeWidth={2.5}
                                    />
                                    <span>{lok}</span>
                                  </span>
                                ) : (
                                  <span className="a-chip">
                                    <Calendar
                                      className="h-3 w-3 shrink-0 text-[var(--red)]"
                                      strokeWidth={2.5}
                                    />
                                    <span>{fmtTanggalPendek(a.tanggal)}</span>
                                  </span>
                                )}
                                {fotos.length > 0 && (
                                  <span className="a-chip foto-badge">
                                    <Images
                                      className="h-3 w-3 shrink-0"
                                      strokeWidth={2.5}
                                    />
                                    <span>{fotos.length}</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Kebab Menu Animasi 90deg + Cascade Stagger */}
                            {kendali && (
                              <div
                                className={cn("agenda-kebab", kebabOpen && "buka")}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  className="kb-btn"
                                  title="Aksi"
                                  aria-label="Aksi"
                                  aria-expanded={kebabOpen}
                                  onClick={() =>
                                    setOpenKebabId((cur) => (cur === a.id ? null : a.id))
                                  }
                                >
                                  <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.6} />
                                </button>
                                <div className="kb-menu" role="menu">
                                  <button
                                    type="button"
                                    className="kb-item"
                                    role="menuitem"
                                    onClick={() => openEdit(a)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="kb-item hapus"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenKebabId(null);
                                      setDeleteTarget(a);
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}

            {/* Footer Paging + Auto-Load Sentinel */}
            {!agendaQuery.isPending &&
              (visibleRows.length > 0 ||
                (hasLocalFilter && !habis && rows.length > 0)) && (
                <div
                  ref={loadMoreSentinelRef}
                  className="flex flex-col items-center gap-2 pt-3 pb-2"
                >
                  {agendaQuery.isFetchingNextPage ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
                      <span>Memuat agenda berikutnya...</span>
                    </div>
                  ) : agendaQuery.isFetchNextPageError ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <small className="text-xs font-bold text-[var(--red)]">
                        Gagal memuat batch berikutnya.
                      </small>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void agendaQuery.fetchNextPage()}
                      >
                        <ChevronsDown className="h-3.5 w-3.5" />
                        Coba muat lagi
                      </Button>
                    </div>
                  ) : habis ? (
                    <small className="text-xs font-bold text-[var(--gray)]">
                      — Semua agenda sudah dimuat —
                    </small>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void agendaQuery.fetchNextPage()}
                    >
                      <ChevronsDown className="h-3.5 w-3.5" />
                      Muat lagi
                    </Button>
                  )}
                </div>
              )}
          </div>
        </section>
      </OsisWorkspace>

      {/* Modal Detail Agenda (Universal OsisDetailDialog) */}
      <OsisDetailDialog
        open={Boolean(detailItem)}
        onOpenChange={(o) => !o && setDetailItem(null)}
        title="Detail Agenda"
        subtitle={detailItem?.judul || undefined}
        icon={Calendar}
        iconTone="red"
        size="md"
        footer={
          detailItem && bisaKendali(detailItem.sekbid_id) ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => openEdit(detailItem)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDeleteTarget(detailItem)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </Button>
            </>
          ) : undefined
        }
      >
        {detailItem && (
          <>
            {/* Detail Hero */}
            <OsisDetailHero
                  chips={
                    <>
                      {(() => {
                        const sbNama = namaSekbid(detailItem.sekbid_id);
                        const SbIcon = getSekbidIcon(sbNama);
                        return (
                          <span
                            className={cn(
                              "agenda-sekbid-tag !max-w-full",
                              getSekbidTone(detailItem.sekbid_id),
                            )}
                          >
                            <SbIcon className="h-3 w-3 shrink-0" strokeWidth={2.5} />
                            <span className="truncate">{sbNama}</span>
                          </span>
                        );
                      })()}
                      {detailFotos.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] px-2.5 py-0.5 text-[11px] font-black text-[var(--tone-blue-fg)]">
                          <Images className="h-3 w-3" strokeWidth={2.5} />
                          <span>{detailFotos.length} foto</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-black text-[var(--gray)]">
                          <ImageIcon className="h-3 w-3" strokeWidth={2.4} />
                          <span>Tanpa foto</span>
                        </span>
                      )}
                    </>
                  }
                  title={detailItem.judul || "Tanpa judul"}
                />

                {/* KV Grid: Tanggal (wide), Tempat, Diunggah oleh */}
                <div className="grid grid-cols-2 gap-2.5">
                  <OsisKvTile
                    label="Tanggal"
                    value={fmtTanggalLengkap(detailItem.tanggal)}
                    icon={CalendarDays}
                    tone="blue"
                    wide
                  />
                  <OsisKvTile
                    label="Tempat"
                    value={detailItem.lokasi || "-"}
                    icon={MapPin}
                    tone="green"
                  />
                  <OsisKvTile
                    label="Diunggah oleh"
                    value={
                      String(detailItem.pengunggah || "").trim() ||
                      "Tidak diketahui"
                    }
                    icon={CloudUpload}
                    tone="yellow"
                  />
                </div>

                {/* Deskripsi Agenda */}
                {detailItem.deskripsi && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.07em] text-[var(--gray)]">
                      <AlignLeft
                        className="h-3.5 w-3.5 text-[var(--red)]"
                        strokeWidth={2.5}
                      />
                      <span>Deskripsi Agenda</span>
                    </div>
                    <div className="whitespace-pre-wrap break-words rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 text-sm font-semibold leading-relaxed text-[var(--ink)] shadow-[2px_2px_0_rgba(15,10,11,0.1)]">
                      {detailItem.deskripsi}
                    </div>
                  </div>
                )}

                {/* Dokumentasi Foto Stage + Thumbs */}
                {activeDetailFoto && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-[0.07em] text-[var(--gray)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Images
                          className="h-3.5 w-3.5 text-[var(--red)]"
                          strokeWidth={2.5}
                        />
                        <span>Dokumentasi Foto</span>
                      </span>
                      <span>{detailFotos.length} foto</span>
                    </div>

                    <div
                      className="agenda-detail-stage"
                      onTouchStart={(e) => {
                        if (detailFotos.length <= 1) return;
                        detailTouchXRef.current = e.touches[0]?.clientX ?? null;
                      }}
                      onTouchEnd={(e) => {
                        const startX = detailTouchXRef.current;
                        detailTouchXRef.current = null;
                        if (startX === null || detailFotos.length <= 1) return;
                        const endX = e.changedTouches[0]?.clientX ?? startX;
                        const dx = endX - startX;
                        if (Math.abs(dx) >= 44) {
                          stepDetailFoto(dx < 0 ? 1 : -1);
                        }
                      }}
                    >
                      {!detailImgLoaded && !detailImgError && (
                        <div className="absolute inset-0 z-10 grid place-items-center bg-[#111]/70">
                          <Loader2 className="h-6 w-6 animate-spin text-[var(--yellow)]" />
                        </div>
                      )}
                      {detailImgError ? (
                        <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 px-4 text-center text-white/75">
                          <ImageIcon className="h-8 w-8 text-[var(--yellow)]" />
                          <span className="text-xs font-bold">
                            Foto tidak dapat dimuat
                          </span>
                        </div>
                      ) : (
                        <img
                          key={`${activeDetailFoto.path}-${safeDetailIdx}`}
                          ref={(el) => {
                            if (el && el.complete && el.naturalWidth > 0) {
                              setDetailImgLoaded((prev) => (prev ? prev : true));
                            }
                          }}
                          src={getFoto(activeDetailFoto.path)}
                          onLoad={() => setDetailImgLoaded(true)}
                          onError={() => {
                            setDetailImgLoaded(true);
                            setDetailImgError(true);
                          }}
                          alt={detailItem.judul || "Foto agenda"}
                          className={cn(
                            "transition-opacity duration-200",
                            detailImgLoaded ? "opacity-100" : "opacity-0",
                          )}
                        />
                      )}
                      {detailFotos.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="agenda-detail-nav prev"
                            title="Sebelumnya"
                            aria-label="Foto sebelumnya"
                            onClick={() => stepDetailFoto(-1)}
                          >
                            <ChevronLeft className="h-4 w-4" strokeWidth={2.6} />
                          </button>
                          <button
                            type="button"
                            className="agenda-detail-nav next"
                            title="Berikutnya"
                            aria-label="Foto berikutnya"
                            onClick={() => stepDetailFoto(1)}
                          >
                            <ChevronRight className="h-4 w-4" strokeWidth={2.6} />
                          </button>
                          <span className="agenda-detail-count">
                            {safeDetailIdx + 1} / {detailFotos.length}
                          </span>
                        </>
                      )}
                    </div>

                    {detailFotos.length > 1 && (
                      <div
                        ref={detailThumbsRef}
                        className="agenda-detail-thumbs"
                      >
                        {detailFotos.map((f, idx) => (
                          <button
                            key={`${f.path}-${idx}`}
                            type="button"
                            data-thumb-active={idx === safeDetailIdx ? "1" : "0"}
                            onClick={() => pickDetailFoto(idx)}
                            title={`Foto ${idx + 1}`}
                          >
                            <img
                              src={getThumb(f.path)}
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (!img.dataset.fb) {
                                  img.dataset.fb = "1";
                                  img.src = getFoto(f.path);
                                }
                              }}
                              alt=""
                              loading="lazy"
                              className={cn(idx === safeDetailIdx && "aktif")}
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
          </>
        )}
      </OsisDetailDialog>

      {/* Form Bottom Sheet 1:1 (2-Kolom .osis-fcols + .osis-fsec) */}
      <OsisSheet
        open={formOpen}
        onOpenChange={(o) => !o && !saveMutation.isPending && closeForm()}
        title={editingItem ? "Edit Agenda" : "Tambah Agenda"}
        subtitle="Isi detail kegiatan sekbid beserta dokumentasi fotonya."
        icon={Calendar}
        iconTone="red"
        size="wide"
        onSubmitShortcut={() => {
          if (!saveMutation.isPending && form.judul.trim()) {
            saveMutation.mutate();
          }
        }}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={closeForm}
              disabled={saveMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.judul.trim()}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {uploadStatus || "Simpan"}
            </Button>
          </>
        }
      >
        <div className="osis-fcols">
          {/* Kolom Kiri: Detail Agenda (Utama) */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <PenLine className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
                <span>Detail Agenda</span>
              </span>
              <span className="osis-fsec-tag">Utama</span>
            </div>

            {bisaGlobal && (
              <div className="space-y-1.5">
                <Label htmlFor="agendaSekbid">Sekbid</Label>
                <OsisDropdown
                  id="agendaSekbid"
                  value={form.sekbid_id}
                  placeholder="-- Pilih sekbid --"
                  onChange={(val) =>
                    setForm((f) => ({ ...f, sekbid_id: val }))
                  }
                  options={[
                    { value: "", label: "-- Pilih sekbid --" },
                    ...sekbidList.map((s) => ({
                      value: String(s.id),
                      label: `${s.nama} (${s.kategori || "Sekbid"})`,
                    })),
                  ]}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="agendaJudul">Judul</Label>
              <Input
                id="agendaJudul"
                value={form.judul}
                onChange={(e) =>
                  setForm((f) => ({ ...f, judul: e.target.value }))
                }
                placeholder="Judul agenda"
                maxLength={80}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agendaDeskripsi">Deskripsi</Label>
              <Textarea
                id="agendaDeskripsi"
                value={form.deskripsi}
                onChange={(e) =>
                  setForm((f) => ({ ...f, deskripsi: e.target.value }))
                }
                placeholder="Deskripsi singkat"
                maxLength={500}
                rows={3}
              />
            </div>

            <div className="osis-fgrid-2">
              <div className="space-y-1.5">
                <Label htmlFor="agendaTanggal">Tanggal</Label>
                <OsisDatePicker
                  id="agendaTanggal"
                  type="date"
                  value={form.tanggal}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, tanggal: v }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="agendaLokasi">Lokasi</Label>
                <Input
                  id="agendaLokasi"
                  value={form.lokasi}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, lokasi: e.target.value }))
                  }
                  placeholder="Aula / Lapangan"
                  maxLength={80}
                />
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Dokumentasi Foto (Opsional) */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <Images className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
                <span>Dokumentasi Foto</span>
              </span>
              <span className="osis-fsec-tag">Opsional</span>
            </div>

            <div className="space-y-1.5">
              <Label>Foto kegiatan (bisa banyak sekaligus)</Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  addFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn("agenda-drop", dragOver && "dragover")}
              >
                <div className="flex flex-col items-center gap-1.5 px-4 text-center text-[var(--gray)]">
                  <CloudUpload
                    className="h-7 w-7 text-[var(--red)]"
                    strokeWidth={2.3}
                  />
                  <span className="text-[0.82rem] font-bold text-[var(--ink)]">
                    Klik atau drag &amp; drop foto ke sini
                  </span>
                  <small className="text-[0.68rem] font-semibold opacity-80">
                    JPG/PNG/WEBP, bisa banyak sekaligus — otomatis kompres &lt;1MB
                  </small>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {(existingFotos.length > 0 || pendingFiles.length > 0) && (
              <div className="agenda-fotos">
                {existingFotos.map((ef, idx) => (
                  <div key={`${ef.path}-${idx}`} className="agenda-preview-item">
                    <img src={getThumb(ef.path)} alt="Foto tersimpan" />
                    <button
                      type="button"
                      title="Hapus foto"
                      aria-label="Hapus foto"
                      className="agenda-preview-del"
                      onClick={() => {
                        setRemovedPaths((p) => [...p, ef.path]);
                        setExistingFotos((prev) =>
                          prev.filter((_, i) => i !== idx),
                        );
                      }}
                    >
                      <X className="h-3 w-3" strokeWidth={2.8} />
                    </button>
                  </div>
                ))}
                {pendingFiles.map((pf, idx) => (
                  <div key={`${pf.previewUrl}-${idx}`} className="agenda-preview-item">
                    <img src={pf.previewUrl} alt="Foto baru" />
                    <button
                      type="button"
                      title="Batalkan foto"
                      aria-label="Batalkan foto"
                      className="agenda-preview-del"
                      onClick={() => {
                        URL.revokeObjectURL(pf.previewUrl);
                        setPendingFiles((prev) =>
                          prev.filter((_, i) => i !== idx),
                        );
                      }}
                    >
                      <X className="h-3 w-3" strokeWidth={2.8} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </OsisSheet>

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
