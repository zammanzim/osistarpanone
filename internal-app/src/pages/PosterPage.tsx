import * as React from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  CalendarDays,
  FolderOpen,
  Newspaper,
  Upload,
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
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { getFoto } from "@/lib/r2";
import {
  OsisGoPill,
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  MAX_POSTER_BYTES,
  POSTER_PAGE_SIZE,
  safeDownloadName,
  type PosterFormState,
  type SortKey,
} from "@/components/poster/poster-helpers";
import { PosterDetailDialog } from "@/components/poster/PosterDetailDialog";
import { PosterFormSheet } from "@/components/poster/PosterFormSheet";
import { PosterGalleryPanel } from "@/components/poster/PosterGalleryPanel";
import { PosterSidebarSummary } from "@/components/poster/PosterSidebarSummary";

export function PosterPage() {
  const queryClient = useQueryClient();
  const { user, angkatanAktif, isSuper, isLintasAngkatan, bisa, butuh } =
    useAuth();

  const canManage = isSuper || bisa("poster");

  const [filterQ, setFilterQ] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterTahun, setFilterTahun] = React.useState<string>("");
  const [sortBy, setSortBy] = React.useState<SortKey>("baru");

  const [lightboxId, setLightboxId] = React.useState<number | null>(null);
  const [downloading, setDownloading] = React.useState(false);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<PosterRow | null>(null);
  const [form, setForm] = React.useState<PosterFormState>({
    judul: "",
    caption: "",
  });
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string>("");
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<PosterRow | null>(
    null,
  );

  const posterFiles = React.useMemo(
    () => (pendingFile ? [pendingFile] : []),
    [pendingFile],
  );
  const posterDraft = useFormDraft<PosterFormState>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "poster",
          editingItem ? `edit:${editingItem.id}` : "create",
        )
      : null,
    active: formOpen,
    data: form,
    files: posterFiles,
    isDirty: (d, fs) => {
      if (fs.length > 0) return true;
      if (editingItem) {
        return (
          d.judul !== (editingItem.judul || "") ||
          d.caption !== (editingItem.caption || "")
        );
      }
      return Boolean(d.judul.trim() || d.caption.trim());
    },
    onRestoreData: (saved) => setForm(saved),
    onRestoreFiles: (savedFiles) => {
      if (savedFiles[0]) handlePickedFile(savedFiles[0]);
    },
  });

  function discardPosterDraft() {
    posterDraft.clearDraft();
    clearPickedFile();
    if (editingItem) {
      setForm({
        judul: editingItem.judul || "",
        caption: editingItem.caption || "",
      });
    } else {
      setForm({ judul: "", caption: "" });
    }
    toast.info("Draft poster dibuang.");
  }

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
        const hay =
          `${p.judul || ""} ${p.caption || ""} ${p.pengunggah || ""}`.toLowerCase();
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

  const hasFilters = Boolean(
    filterQ.trim() || filterTahun || sortBy !== "baru",
  );

  function resetFilters() {
    setFilterQ("");
    setFilterTahun("");
    setSortBy("baru");
  }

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
      posterDraft.clearDraft();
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <OsisHero
        icon={Newspaper}
        iconTone="yellow"
        kicker="PROKER & MEDIA"
        title="GALERI POSTER OSIS"
        subtitle="Kumpulan poster informasi, pengumuman kegiatan, serta poster yang menjadi arsip dan sumber informasi bagi seluruh pengurus OSIS."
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
              <OsisGoPill to="/drive">
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Drive</span>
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
        onReset={resetFilters}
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
        <PosterSidebarSummary
          stats={stats}
          tahunList={tahunList}
          filterTahun={filterTahun}
          hasFilters={hasFilters}
          onSelectTahun={(yr) => {
            setFilterTahun(yr);
            setMobileTab("main");
          }}
          onResetFilters={resetFilters}
        />

        <PosterGalleryPanel
          visibleRows={visibleRows}
          totalRowsCount={rows.length}
          hasFilters={hasFilters}
          hasLocalPosterFilter={hasLocalPosterFilter}
          onResetFilters={resetFilters}
          canManage={canManage}
          canManageItem={canManageItem}
          isPending={posterQuery.isPending}
          isError={posterQuery.isError}
          hasNextPage={Boolean(posterQuery.hasNextPage)}
          isFetchingNextPage={posterQuery.isFetchingNextPage}
          isFetchNextPageError={posterQuery.isFetchNextPageError}
          loadMoreSentinelRef={loadMoreSentinelRef}
          onRetry={() => void posterQuery.refetch()}
          onFetchNextPage={() => void posterQuery.fetchNextPage()}
          onOpenCreate={openCreate}
          onOpenLightbox={setLightboxId}
          onDownload={handleDownload}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />
      </OsisWorkspace>

      {/* Lightbox Detail Modal (Universal OsisDetailDialog) */}
      <PosterDetailDialog
        lightboxId={lightboxId}
        lightboxItem={lightboxItem}
        lightboxIndex={lightboxIndex}
        visibleRows={visibleRows}
        downloading={downloading}
        canEdit={Boolean(lightboxItem && canManageItem(lightboxItem))}
        onChangeLightboxId={setLightboxId}
        onDownload={handleDownload}
        onEdit={openEdit}
        onDelete={setDeleteTarget}
      />

      {/* Add / Edit Poster Bottom Sheet */}
      <PosterFormSheet
        open={formOpen}
        editingItem={editingItem}
        form={form}
        setForm={setForm}
        pendingFile={pendingFile}
        previewUrl={previewUrl}
        uploadPct={uploadPct}
        isSaving={saveMutation.isPending}
        onClose={closeForm}
        onSubmit={() => saveMutation.mutate()}
        onPickFile={handlePickedFile}
        onClearPickedFile={clearPickedFile}
        draftRestored={posterDraft.restored}
        draftSavedAt={posterDraft.savedAt}
        draftFileCount={posterDraft.restoredFileCount}
        onDiscardDraft={discardPosterDraft}
      />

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
