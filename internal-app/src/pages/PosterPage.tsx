import * as React from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Newspaper,
  Pencil,
  Plus,
  RotateCcw,
  Rows3,
  Sparkles,
  Trash2,
  Upload,
  User,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import {
  createPosterWithFoto,
  deletePosterWithFoto,
  fetchPosterList,
  updatePosterWithFoto,
  type PosterRow,
} from "@/api/poster";
import { useAuth } from "@/contexts/AuthContext";
import { useAutoLoadMore } from "@/hooks/useAutoLoadMore";
import { aktivitasCatat } from "@/lib/aktivitas";
import { getFoto, getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import {
  OsisGoPill,
  OsisHero,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { bindContextMenu, copyToClipboard } from "@/components/osis/OsisContextMenu";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MAX_POSTER_BYTES = 10 * 1024 * 1024;
const POSTER_PAGE_SIZE = 36;

function getMasonryColCount(): number {
  if (typeof window === "undefined") return 3;
  if (window.innerWidth >= 1024) return 3;
  if (window.innerWidth >= 640) return 2;
  return 1;
}

type SortKey = "baru" | "lama" | "judul";

function fmtTanggal(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function fmtTanggalLengkap(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

function safeDownloadName(item: PosterRow): string {
  const base = String(item.judul || `poster-${item.id}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const ext = (item.foto.split(".").pop() || "jpg")
    .split(/[?#]/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return `${base || `poster-${item.id}`}.${ext || "jpg"}`;
}

export function PosterPage() {
  const queryClient = useQueryClient();
  const { user, angkatanAktif, isSuper, isLintasAngkatan, bisa, butuh } =
    useAuth();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const canManage = isSuper || bisa("poster");

  const [filterQ, setFilterQ] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterTahun, setFilterTahun] = React.useState<string>("");
  const [sortBy, setSortBy] = React.useState<SortKey>("baru");
  const [layoutMode, setLayoutMode] = React.useState<"masonry" | "grid">(
    "masonry",
  );
  const [masonryCols, setMasonryCols] = React.useState<number>(getMasonryColCount);

  React.useEffect(() => {
    const syncCols = () => setMasonryCols(getMasonryColCount());
    const mqSm = window.matchMedia("(min-width: 640px)");
    const mqLg = window.matchMedia("(min-width: 1024px)");
    mqSm.addEventListener("change", syncCols);
    mqLg.addEventListener("change", syncCols);
    return () => {
      mqSm.removeEventListener("change", syncCols);
      mqLg.removeEventListener("change", syncCols);
    };
  }, []);

  const [lightboxId, setLightboxId] = React.useState<number | null>(null);
  const [downloading, setDownloading] = React.useState(false);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<PosterRow | null>(null);
  const [form, setForm] = React.useState({
    judul: "",
    caption: "",
  });
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string>("");
  const [dragOver, setDragOver] = React.useState(false);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<PosterRow | null>(
    null,
  );

  const posterQuery = useInfiniteQuery({
    queryKey: ["poster", "list", angkatanAktif],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      fetchPosterList({
        angkatanId: angkatanAktif,
        limit: POSTER_PAGE_SIZE,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < POSTER_PAGE_SIZE) return undefined;
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
  });

  const rows = React.useMemo(() => {
    const pages = posterQuery.data?.pages;
    if (!pages || pages.length === 0) return [];
    const seen = new Set<number>();
    const out: PosterRow[] = [];
    for (const page of pages) {
      for (const item of page) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item);
      }
    }
    return out;
  }, [posterQuery.data]);

  const canManageItem = React.useCallback(
    (item: PosterRow | null | undefined): boolean => {
      if (!canManage) return false;
      if (!item || isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  // Cleanup preview object URL
  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Tahun tersedia & KPI stats
  const { tahunList, stats } = React.useMemo(() => {
    const now = new Date();
    const curYear = String(now.getFullYear());
    const curMonth = `${curYear}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const years = new Set<string>();
    let tahunIni = 0;
    let bulanIni = 0;

    for (const p of rows) {
      const iso = String(p.created_at || "");
      const yr = iso.slice(0, 4);
      if (/^\d{4}$/.test(yr)) years.add(yr);
      if (iso.startsWith(curYear)) tahunIni += 1;
      if (iso.startsWith(curMonth)) bulanIni += 1;
    }

    return {
      tahunList: Array.from(years).sort((a, b) => b.localeCompare(a)),
      stats: { total: rows.length, tahunIni, bulanIni },
    };
  }, [rows]);

  // Filtered & sorted rows
  const visibleRows = React.useMemo(() => {
    const q = filterQ.trim().toLowerCase();
    const filtered = rows.filter((p) => {
      if (filterTahun && !String(p.created_at || "").startsWith(filterTahun)) {
        return false;
      }
      if (q) {
        const hay = `${p.judul || ""} ${p.caption || ""} ${p.pengunggah || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === "lama") {
        return String(a.created_at || "").localeCompare(
          String(b.created_at || ""),
        );
      }
      if (sortBy === "judul") {
        return String(a.judul || a.caption || "").localeCompare(
          String(b.judul || b.caption || ""),
          "id",
        );
      }
      return String(b.created_at || "").localeCompare(
        String(a.created_at || ""),
      );
    });
    return sorted;
  }, [rows, filterQ, filterTahun, sortBy]);

  const hasLocalPosterFilter = Boolean(filterQ.trim() || filterTahun);

  const loadMoreSentinelRef = useAutoLoadMore({
    enabled:
      Boolean(posterQuery.hasNextPage) &&
      !posterQuery.isPending &&
      !posterQuery.isFetchingNextPage &&
      !posterQuery.isFetchNextPageError &&
      visibleRows.length > 0,
    requireScrolled: hasLocalPosterFilter,
    onLoadMore: () => {
      if (posterQuery.hasNextPage && !posterQuery.isFetchingNextPage) {
        void posterQuery.fetchNextPage();
      }
    },
  });

  const lightboxIndex = React.useMemo(() => {
    if (lightboxId === null) return -1;
    return visibleRows.findIndex((p) => p.id === lightboxId);
  }, [lightboxId, visibleRows]);

  const lightboxItem =
    lightboxIndex >= 0
      ? visibleRows[lightboxIndex]
      : lightboxId !== null
        ? rows.find((p) => p.id === lightboxId) || null
        : null;

  // Keyboard navigation in lightbox
  React.useEffect(() => {
    if (lightboxId === null || visibleRows.length <= 1) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        setLightboxId((cur) => {
          const idx = visibleRows.findIndex((p) => p.id === cur);
          if (idx < 0) return cur;
          return visibleRows[(idx + 1) % visibleRows.length].id;
        });
      } else if (e.key === "ArrowLeft") {
        setLightboxId((cur) => {
          const idx = visibleRows.findIndex((p) => p.id === cur);
          if (idx < 0) return cur;
          return visibleRows[(idx - 1 + visibleRows.length) % visibleRows.length]
            .id;
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxId, visibleRows]);

  const hasFilters = Boolean(
    filterQ.trim() || filterTahun || sortBy !== "baru",
  );

  function clearPickedFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setPendingFile(null);
  }

  function handlePickedFile(file: File | null | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (JPG, PNG, WebP).");
      return;
    }
    if (file.size > MAX_POSTER_BYTES) {
      toast.error("Ukuran gambar maksimal 10 MB.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function closeForm() {
    clearPickedFile();
    setEditingItem(null);
    setUploadPct(null);
    setFormOpen(false);
  }

  function openCreate() {
    if (!butuh("poster", "Kamu tidak punya kendali atas halaman Poster.")) {
      return;
    }
    clearPickedFile();
    setEditingItem(null);
    setUploadPct(null);
    setForm({ judul: "", caption: "" });
    setFormOpen(true);
  }

  function openEdit(item: PosterRow) {
    if (!butuh("poster", "Kamu tidak punya kendali atas halaman Poster.")) {
      return;
    }
    if (!canManageItem(item)) {
      toast.info("Poster ini milik angkatan lain (hanya lihat).");
      return;
    }
    clearPickedFile();
    setEditingItem(item);
    setUploadPct(null);
    setForm({
      judul: item.judul || "",
      caption: item.caption || "",
    });
    setLightboxId(null);
    setFormOpen(true);
  }

  async function handleDownload(item: PosterRow) {
    const url = getFoto(item.foto);
    if (!url) return;
    setDownloading(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("fetch_failed");
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = safeDownloadName(item);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!canManage) {
        throw new Error("Kamu tidak punya kendali atas halaman Poster.");
      }

      const judul = form.judul.trim();
      const caption = form.caption.trim();
      if (!judul && !caption) {
        throw new Error("Judul atau caption wajib diisi minimal salah satu.");
      }

      if (editingItem) {
        await updatePosterWithFoto({
          userId: user.id,
          id: editingItem.id,
          judul,
          caption,
          existingFoto: editingItem.foto,
          newFile: pendingFile,
          onUploadProgress: (pct) => setUploadPct(pct),
        });
        return { isEdit: true, label: judul || caption.slice(0, 60) };
      }

      if (!pendingFile) {
        throw new Error("Pilih gambar poster terlebih dahulu.");
      }

      await createPosterWithFoto({
        userId: user.id,
        angkatanId: angkatanAktif,
        judul,
        caption,
        file: pendingFile,
        onUploadProgress: (pct) => setUploadPct(pct),
      });
      return { isEdit: false, label: judul || caption.slice(0, 60) };
    },
    onSuccess: ({ isEdit, label }) => {
      void queryClient.invalidateQueries({ queryKey: ["poster"] });
      void aktivitasCatat(
        isEdit ? "update_poster" : "buat_poster",
        "Poster",
        label,
        user,
      );
      toast.success(
        isEdit ? "Poster diperbarui!" : "Poster berhasil diunggah!",
      );
      closeForm();
    },
    onError: (err) => {
      setUploadPct(null);
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: PosterRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!canManageItem(item)) {
        throw new Error("Kamu tidak punya kendali atas poster ini.");
      }
      await deletePosterWithFoto({ userId: user.id, poster: item });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["poster"] });
      void aktivitasCatat(
        "hapus_poster",
        "Poster",
        item.judul || item.caption || `Poster #${item.id}`,
        user,
      );
      toast.success("Poster dan fotonya dihapus.");
      setDeleteTarget(null);
      if (lightboxId === item.id) setLightboxId(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  const activePreviewSrc =
    previewUrl || (editingItem?.foto ? getFoto(editingItem.foto) : "");

  return (
    <div className="space-y-5">
      {/* Header */}
      <OsisHero
        icon={Newspaper}
        iconTone="yellow"
        kicker="PROKER & MEDIA"
        title="Galeri Poster OSIS"
        subtitle="Poster peringatan, publikasi acara, dan arsip visual internal OSIS."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-[0.06em] text-[var(--gray)]">
              Arsip &amp; Publikasi Terkait
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <OsisGoPill to="/agenda">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Agenda</span>
              </OsisGoPill>
              <OsisGoPill to="/dokumen">
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Dokumen</span>
              </OsisGoPill>
            </div>
          </div>
        }
      />

      {/* KPI Summary Cards */}
      <OsisFab
        actions={
          canManage
            ? [
                {
                  id: "upload-poster",
                  label: "Upload Poster",
                  icon: Upload,
                  primary: true,
                  onClick: openCreate,
                },
              ]
            : []
        }
      />

      {/* Top-Nav Integrated Search & Filter Drawer */}
      <OsisSearchBar
        value={filterQ}
        onChange={setFilterQ}
        placeholder="Cari judul poster, caption, atau pengunggah..."
        filterTitle="Filter & Urutkan Poster"
        activeFilterCount={(filterTahun ? 1 : 0) + (sortBy !== "baru" ? 1 : 0)}
        showReset={hasFilters}
        onReset={() => {
          setFilterQ("");
          setFilterTahun("");
          setSortBy("baru");
        }}
      >
        {tahunList.length > 1 && (
          <div className="osis-sb-field grow">
            <label htmlFor="posterFilterTahun">Tahun</label>
            <OsisDropdown
              id="posterFilterTahun"
              size="sm"
              value={filterTahun}
              onChange={setFilterTahun}
              options={[
                { value: "", label: "Semua Tahun" },
                ...tahunList.map((yr) => ({ value: yr, label: `Tahun ${yr}` })),
              ]}
            />
          </div>
        )}
        <div className="osis-sb-field grow">
          <label htmlFor="posterFilterSort">Urutkan</label>
          <OsisDropdown
            id="posterFilterSort"
            size="sm"
            value={sortBy}
            onChange={(val) => setSortBy(val as SortKey)}
            options={[
              { value: "baru", label: "Terbaru" },
              { value: "lama", label: "Terlama" },
              { value: "judul", label: "Judul A–Z" },
            ]}
          />
        </div>
      </OsisSearchBar>

      {/* Workspace 2-Kolom 70% Kiri (Feed Poster) / 30% Kanan (Stat & Filter Tahun) */}
      <OsisWorkspace
        mainLabel="Galeri Poster"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <aside className="osis-side">
          <div className="osis-side-stats grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <OsisStatCard
              label="Total Poster"
              value={stats.total}
              sub="Tersimpan di arsip"
              icon={ImageIcon}
              tone="red"
            />

            <OsisStatCard
              label="Tahun Ini"
              value={stats.tahunIni}
              sub={`Tahun ${new Date().getFullYear()}`}
              icon={CalendarCheck}
              tone="yellow"
              surface="amber"
              valueClassName="text-[var(--tone-amber-fg)]"
            />

            <OsisStatCard
              label="Bulan Ini"
              value={stats.bulanIni}
              sub="Publikasi terbaru"
              icon={Sparkles}
              tone="green"
              surface="mint"
              valueClassName="text-[var(--green)]"
              className="col-span-2 sm:col-span-1 min-[960px]:col-span-2"
            />
          </div>

          {tahunList.length > 1 && (
            <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] pb-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  Arsip Tahun
                </span>
                {hasFilters && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] cursor-pointer hover:underline"
                    onClick={() => {
                      setFilterQ("");
                      setFilterTahun("");
                      setSortBy("baru");
                    }}
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFilterTahun("");
                    setMobileTab("main");
                  }}
                  className="cursor-pointer"
                >
                  <Badge variant={filterTahun === "" ? "default" : "outline"}>
                    Semua Tahun
                  </Badge>
                </button>
                {tahunList.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setFilterTahun((cur) => (cur === yr ? "" : yr));
                      setMobileTab("main");
                    }}
                    className="cursor-pointer"
                  >
                    <Badge
                      variant={filterTahun === yr ? "yellow" : "outline"}
                      className="tabular"
                    >
                      {yr}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Kiri 70%: Toolbar Layout & Feed Poster */}
        <section className="osis-main">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="dark" className="tabular">
                {visibleRows.length} poster
              </Badge>
              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-[var(--red)]"
                  onClick={() => {
                    setFilterQ("");
                    setFilterTahun("");
                    setSortBy("baru");
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </Button>
              )}
            </div>

            <div className="agenda-view-toggle" role="group" aria-label="Mode tata letak poster">
          <button
            type="button"
            onClick={() => setLayoutMode("masonry")}
            title="Tampilan Masonry"
            className={cn("agenda-view-btn", layoutMode === "masonry" && "active")}
          >
            <Rows3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode("grid")}
            title="Tampilan Grid Seragam"
            className={cn("agenda-view-btn", layoutMode === "grid" && "active")}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Poster Feed */}
      {posterQuery.isPending ? (
        <CardGridSkeleton count={6} cols={3} mediaAspect="poster" />
      ) : posterQuery.isError && rows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <div className="text-base font-extrabold text-[var(--red)]">
              Gagal memuat poster
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Cek koneksi internetmu lalu coba lagi.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void posterQuery.refetch()}
            >
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      ) : visibleRows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <Newspaper className="mx-auto h-10 w-10 text-[var(--gray)] opacity-60" />
            <div className="text-base font-extrabold">
              {hasFilters
                ? "Tidak ada poster yang cocok"
                : "Belum ada poster tersimpan"}
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {hasFilters
                ? "Coba ubah kata kunci pencarian atau filter tahun."
                : "Unggah poster peringatan atau publikasi acara OSIS pertama."}
            </p>
            {!hasFilters && canManage && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                <span>Tambah Poster</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : layoutMode === "masonry" ? (
        <div
          className={cn(
            "grid items-start gap-4",
            masonryCols === 3
              ? "grid-cols-3"
              : masonryCols === 2
                ? "grid-cols-2"
                : "grid-cols-1",
          )}
        >
          {Array.from({ length: masonryCols }, (_, colIdx) => (
            <div key={colIdx} className="flex min-w-0 flex-col gap-4">
              {visibleRows
                .filter((_, idx) => idx % masonryCols === colIdx)
                .map((item) => {
                  const editable = canManageItem(item);
                  const tgl = fmtTanggal(item.created_at);

                  return (
                    <Card
                      key={item.id}
                      interactive
                      onClick={() => setLightboxId(item.id)}
                      {...bindContextMenu(() => ({
                        title: item.judul || "Poster OSIS",
                        subtitle: tgl || item.pengunggah || "Galeri poster",
                        badge: "Poster",
                        items: [
                          {
                            label: "Lihat Poster Penuh",
                            icon: Eye,
                            tone: "blue",
                            onSelect: () => setLightboxId(item.id),
                          },
                          {
                            label: "Unduh Poster",
                            icon: Download,
                            tone: "green",
                            onSelect: () => void handleDownload(item),
                          },
                          {
                            label: "Salin Link Foto",
                            icon: Copy,
                            onSelect: () =>
                              copyToClipboard(getFoto(item.foto), "URL poster disalin!"),
                          },
                          { type: "separator" },
                          {
                            label: "Edit Poster",
                            icon: Pencil,
                            tone: "yellow",
                            hidden: !editable,
                            onSelect: () => openEdit(item),
                          },
                          {
                            label: "Hapus Poster",
                            icon: Trash2,
                            danger: true,
                            hidden: !editable,
                            onSelect: () => setDeleteTarget(item),
                          },
                        ],
                      }))}
                      className="overflow-hidden flex flex-col rounded-[18px] border-[2.5px] border-[var(--bd)] shadow-[4px_4px_0_var(--sh)]"
                    >
                      {/* Card Top Strip */}
                      <div className="flex items-center justify-between gap-2 border-b-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]/70 px-3.5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
                            <Newspaper className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black leading-tight">
                              osis_tarpanone
                            </div>
                            {tgl && (
                              <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                                {tgl}
                              </div>
                            )}
                          </div>
                        </div>

                        {editable && (
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEdit(item)}
                              title="Edit poster"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="text-[var(--red)]"
                              onClick={() => setDeleteTarget(item)}
                              title="Hapus poster"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Poster Image */}
                      <div className="group relative w-full overflow-hidden border-b-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                        <img
                          src={getThumb(item.foto)}
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fb) {
                              img.dataset.fb = "1";
                              img.src = getFoto(item.foto);
                            }
                          }}
                          alt={item.judul || "Poster OSIS"}
                          loading="lazy"
                          className="h-auto max-h-[460px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                          <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 px-2.5 py-1 text-xs font-extrabold text-[var(--ink)] opacity-0 shadow-[2px_2px_0_var(--sh)] transition-opacity group-hover:opacity-100">
                            <ZoomIn className="h-3.5 w-3.5" />
                            <span>Lihat Penuh</span>
                          </span>
                        </div>
                      </div>

                      {/* Caption & Meta */}
                      <CardContent className="p-3.5 space-y-1.5">
                        {item.judul && (
                          <h3 className="line-clamp-2 text-sm font-black leading-snug">
                            {item.judul}
                          </h3>
                        )}
                        {item.caption && (
                          <p className="line-clamp-3 text-xs font-medium leading-relaxed text-[var(--gray)] whitespace-pre-line">
                            {item.caption}
                          </p>
                        )}
                        {item.pengunggah && (
                          <div className="flex items-center gap-1 pt-1 text-[11px] font-bold text-[var(--gray)]">
                            <User className="h-3 w-3" />
                            <span className="truncate">{item.pengunggah}</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleRows.map((item) => {
            const editable = canManageItem(item);
            const tgl = fmtTanggal(item.created_at);

            return (
              <Card
                key={item.id}
                interactive
                onClick={() => setLightboxId(item.id)}
                {...bindContextMenu(() => ({
                  title: item.judul || "Poster OSIS",
                  subtitle: tgl || item.pengunggah || "Galeri poster",
                  badge: "Poster",
                  items: [
                    {
                      label: "Lihat Poster Penuh",
                      icon: Eye,
                      tone: "blue",
                      onSelect: () => setLightboxId(item.id),
                    },
                    {
                      label: "Unduh Poster",
                      icon: Download,
                      tone: "green",
                      onSelect: () => void handleDownload(item),
                    },
                    {
                      label: "Salin Link Foto",
                      icon: Copy,
                      onSelect: () =>
                        copyToClipboard(getFoto(item.foto), "URL poster disalin!"),
                    },
                    { type: "separator" },
                    {
                      label: "Edit Poster",
                      icon: Pencil,
                      tone: "yellow",
                      hidden: !editable,
                      onSelect: () => openEdit(item),
                    },
                    {
                      label: "Hapus Poster",
                      icon: Trash2,
                      danger: true,
                      hidden: !editable,
                      onSelect: () => setDeleteTarget(item),
                    },
                  ],
                }))}
                className="overflow-hidden flex flex-col rounded-[18px] border-[2.5px] border-[var(--bd)] shadow-[4px_4px_0_var(--sh)]"
              >
                {/* Card Top Strip */}
                <div className="flex items-center justify-between gap-2 border-b-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]/70 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
                      <Newspaper className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black leading-tight">
                        osis_tarpanone
                      </div>
                      {tgl && (
                        <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                          {tgl}
                        </div>
                      )}
                    </div>
                  </div>

                  {editable && (
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(item)}
                        title="Edit poster"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-[var(--red)]"
                        onClick={() => setDeleteTarget(item)}
                        title="Hapus poster"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Poster Image */}
                <div className="group relative aspect-[4/5] w-full overflow-hidden border-b-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                  <img
                    src={getThumb(item.foto)}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fb) {
                        img.dataset.fb = "1";
                        img.src = getFoto(item.foto);
                      }
                    }}
                    alt={item.judul || "Poster OSIS"}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                    <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 px-2.5 py-1 text-xs font-extrabold text-[var(--ink)] opacity-0 shadow-[2px_2px_0_var(--sh)] transition-opacity group-hover:opacity-100">
                      <ZoomIn className="h-3.5 w-3.5" />
                      <span>Lihat Penuh</span>
                    </span>
                  </div>
                </div>

                {/* Caption & Meta */}
                <CardContent className="p-3.5 space-y-1.5">
                  {item.judul && (
                    <h3 className="line-clamp-2 text-sm font-black leading-snug">
                      {item.judul}
                    </h3>
                  )}
                  {item.caption && (
                    <p className="line-clamp-3 text-xs font-medium leading-relaxed text-[var(--gray)] whitespace-pre-line">
                      {item.caption}
                    </p>
                  )}
                  {item.pengunggah && (
                    <div className="flex items-center gap-1 pt-1 text-[11px] font-bold text-[var(--gray)]">
                      <User className="h-3 w-3" />
                      <span className="truncate">{item.pengunggah}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Footer Paging + Auto-Load Sentinel */}
      {!posterQuery.isPending &&
        (visibleRows.length > 0 ||
          (hasLocalPosterFilter && posterQuery.hasNextPage && rows.length > 0)) && (
          <div
            ref={loadMoreSentinelRef}
            className="flex flex-col items-center gap-2 pt-3 pb-2"
          >
            {posterQuery.isFetchingNextPage ? (
              <div
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
                <span>Memuat poster berikutnya...</span>
              </div>
            ) : posterQuery.isFetchNextPageError ? (
              <div className="flex flex-col items-center gap-1.5">
                <small className="text-xs font-bold text-[var(--red)]">
                  Gagal memuat batch poster berikutnya.
                </small>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void posterQuery.fetchNextPage()}
                >
                  <ChevronsDown className="h-3.5 w-3.5" />
                  <span>Coba muat lagi</span>
                </Button>
              </div>
            ) : !posterQuery.hasNextPage ? (
              <small className="text-xs font-bold text-[var(--gray)]">
                — Semua poster sudah dimuat —
              </small>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void posterQuery.fetchNextPage()}
              >
                <ChevronsDown className="h-3.5 w-3.5" />
                <span>Muat lagi</span>
              </Button>
            )}
          </div>
        )}
        </section>
      </OsisWorkspace>

      {/* Lightbox Detail Modal (Universal OsisDetailDialog) */}
      <OsisDetailDialog
        open={Boolean(lightboxItem)}
        onOpenChange={(o) => !o && setLightboxId(null)}
        title={lightboxItem?.judul || "Detail Poster"}
        subtitle={
          lightboxItem ? (
            <span>
              {fmtTanggalLengkap(lightboxItem.created_at)}
              {lightboxItem.pengunggah ? ` · oleh ${lightboxItem.pengunggah}` : ""}
            </span>
          ) : undefined
        }
        icon={Newspaper}
        iconTone="yellow"
        badge={<Badge variant="yellow">Poster OSIS</Badge>}
        size="xl"
        footer={
          lightboxItem ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloading}
                onClick={() => void handleDownload(lightboxItem)}
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Unduh</span>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a
                  href={getFoto(lightboxItem.foto)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Asli</span>
                </a>
              </Button>
              {canManageItem(lightboxItem) && (
                <>
                  <Button
                    variant="yellow"
                    size="sm"
                    onClick={() => openEdit(lightboxItem)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setDeleteTarget(lightboxItem)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </Button>
                </>
              )}
            </>
          ) : undefined
        }
      >
        {lightboxItem && (
          <>
            {/* Full-res Image Viewer */}
            <div className="relative overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[#0f0e11] shadow-[4px_4px_0_var(--sh)]">
                <img
                  src={getFoto(lightboxItem.foto)}
                  alt={lightboxItem.judul || "Poster OSIS"}
                  className="mx-auto max-h-[60vh] w-full object-contain"
                />

                {visibleRows.length > 1 && lightboxIndex >= 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxId(
                          visibleRows[
                            (lightboxIndex - 1 + visibleRows.length) %
                              visibleRows.length
                          ].id,
                        )
                      }
                      aria-label="Poster sebelumnya"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-colors cursor-pointer hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxId(
                          visibleRows[(lightboxIndex + 1) % visibleRows.length]
                            .id,
                        )
                      }
                      aria-label="Poster berikutnya"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-[11px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-colors cursor-pointer hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <div className="absolute bottom-2.5 right-2.5 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-0.5 text-xs font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)] tabular">
                      {lightboxIndex + 1} / {visibleRows.length}
                    </div>
                  </>
                )}
              </div>

              {lightboxItem.caption && (
                <div className="rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-3.5 text-sm font-medium leading-relaxed shadow-[3px_3px_0_var(--sh)] whitespace-pre-line">
                  {lightboxItem.caption}
                </div>
              )}
          </>
        )}
      </OsisDetailDialog>

      {/* Add / Edit Poster Bottom Sheet */}
      <OsisSheet
        open={formOpen}
        onOpenChange={(o) => !o && closeForm()}
        title={editingItem ? "Edit Poster" : "Tambah Poster Baru"}
        subtitle="Gambar dikompres otomatis di browser dan diunggah langsung ke Cloudflare R2."
        icon={Newspaper}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={closeForm}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="poster-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {saveMutation.isPending ? "Menyimpan..." : "Simpan Poster"}
              </span>
            </Button>
          </>
        }
      >
          <form
            id="poster-form"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            {/* Single Image Dropzone */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  Gambar Poster {editingItem ? "(opsional ganti)" : "*"}
                </Label>
                {pendingFile && (
                  <button
                    type="button"
                    onClick={clearPickedFile}
                    className="text-xs font-extrabold text-[var(--red)] hover:underline cursor-pointer"
                  >
                    {editingItem ? "Batalkan ganti foto" : "Hapus pilihan"}
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handlePickedFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />

              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handlePickedFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "relative overflow-hidden rounded-[16px] border-[2.5px] border-dashed transition-colors cursor-pointer",
                  dragOver
                    ? "border-[var(--red)] bg-[var(--red)]/10"
                    : "border-[var(--bd)] bg-[var(--paper)] hover:bg-[var(--paper-2)]",
                )}
              >
                {activePreviewSrc ? (
                  <div className="relative flex flex-col items-center bg-black/85">
                    <img
                      src={activePreviewSrc}
                      alt="Pratinjau poster"
                      className="max-h-72 w-full object-contain"
                    />
                    <div className="absolute bottom-2.5 right-2.5">
                      <Badge variant="dark">
                        <Upload className="h-3 w-3" />
                        <span>Klik atau seret untuk ganti</span>
                      </Badge>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1.5 p-7 text-center">
                    <Upload className="h-6 w-6 text-[var(--red)]" />
                    <div className="text-sm font-extrabold">
                      Klik atau seret desain poster ke sini
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--gray)]">
                      JPG, PNG, WebP — maks. 10 MB (otomatis kompres &lt;1 MB +
                      thumbnail)
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Judul */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="poster-judul">Judul Poster</Label>
                <span className="text-[11px] font-bold text-[var(--gray)]">
                  {form.judul.length}/80
                </span>
              </div>
              <Input
                id="poster-judul"
                maxLength={80}
                value={form.judul}
                onChange={(e) =>
                  setForm((s) => ({ ...s, judul: e.target.value }))
                }
                placeholder="cth. Maulid Nabi 1447 H"
              />
            </div>

            {/* Caption */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="poster-caption">Caption</Label>
                <span className="text-[11px] font-bold text-[var(--gray)]">
                  {form.caption.length}/500
                </span>
              </div>
              <Textarea
                id="poster-caption"
                rows={4}
                maxLength={500}
                value={form.caption}
                onChange={(e) =>
                  setForm((s) => ({ ...s, caption: e.target.value }))
                }
                placeholder="Tulis keterangan atau ucapan untuk poster ini..."
              />
            </div>

            {uploadPct !== null && (
              <div className="space-y-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)]/25 p-3">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--red)]" />
                    <span>Mengunggah gambar ke Cloudflare R2...</span>
                  </span>
                  <span>{uploadPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--surface)]">
                  <div
                    className="h-full bg-[var(--red)] transition-all"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            )}

          </form>
      </OsisSheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Poster?"
        description={`Yakin hapus poster "${deleteTarget?.judul || deleteTarget?.caption?.slice(0, 40) || "ini"}"? File gambar di Cloudflare R2 juga akan ikut terhapus.`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
