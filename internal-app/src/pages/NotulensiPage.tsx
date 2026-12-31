import * as React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Plus } from "lucide-react";
import { toast } from "sonner";
import { fetchSekbidList } from "@/api/kalender";
import {
  createNotulensi,
  deleteNotulensi,
  fetchNotulensiById,
  fetchNotulensiList,
  toggleNotulensiTindakLanjut,
  updateNotulensi,
  type LampiranItem,
  type NotulensiFormPayload,
  type NotulensiRow,
  type NotulensiStatus,
} from "@/api/notulensi";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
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
  blankTl,
  createEmptyForm,
  STATUS_OPTIONS,
  todayYmd,
  type NotulensiStats,
  type PendingFileItem,
  type PendingTaskEntry,
} from "@/components/notulensi/notulensi-helpers";
import { NotulensiFormSheet } from "@/components/notulensi/NotulensiFormSheet";
import { NotulensiListPanel } from "@/components/notulensi/NotulensiListPanel";
import { NotulensiSidebarSummary } from "@/components/notulensi/NotulensiSidebarSummary";
import { NotulensiSingleView } from "@/components/notulensi/NotulensiSingleView";
import { NotFoundPage } from "./NotFoundPage";

export function NotulensiPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { id: paramId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const { user, angkatanAktif, isLintasAngkatan, bisa, butuh } = useAuth();

  const canManage = bisa("notulensi");
  const invalidRouteParam = Boolean(paramId && !/^\d+$/.test(paramId));
  const legacyId = searchParams.get("id");
  React.useEffect(() => {
    if (!paramId && legacyId && /^\d+$/.test(legacyId)) {
      navigate(`/notulensi/${legacyId}`, { replace: true });
    }
  }, [paramId, legacyId, navigate]);

  const singleIdRaw = paramId || legacyId;
  const singleId =
    singleIdRaw && /^\d+$/.test(singleIdRaw) ? Number(singleIdRaw) : null;

  const openSingle = React.useCallback(
    (id: number) => navigate(`/notulensi/${id}`),
    [navigate],
  );
  const closeSingle = React.useCallback(
    () => navigate("/notulensi"),
    [navigate],
  );

  // Filter daftar
  const [q, setQ] = React.useState("");
  const [divisiFilter, setDivisiFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [tanggalFilter, setTanggalFilter] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Sheet Buat / Edit
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<NotulensiRow | null>(
    null,
  );
  const [form, setForm] = React.useState<NotulensiFormPayload>(() =>
    createEmptyForm(user?.nama || ""),
  );
  const [existingLampiran, setExistingLampiran] = React.useState<
    LampiranItem[]
  >([]);
  const [removedLampiranPaths, setRemovedLampiranPaths] = React.useState<
    string[]
  >([]);
  const [pendingFiles, setPendingFiles] = React.useState<PendingFileItem[]>([]);
  const [dragOver, setDragOver] = React.useState(false);

  const notulensiFiles = React.useMemo(
    () => pendingFiles.map((p) => p.file),
    [pendingFiles],
  );
  const notulensiDraftData = React.useMemo(
    () => ({ form, removedLampiranPaths }),
    [form, removedLampiranPaths],
  );
  const notulensiDraft = useFormDraft<{
    form: NotulensiFormPayload;
    removedLampiranPaths: string[];
  }>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "notulensi",
          editingItem ? `edit:${editingItem.id}` : "create",
        )
      : null,
    active: sheetOpen,
    data: notulensiDraftData,
    files: notulensiFiles,
    isDirty: (d, fs) => {
      if (fs.length > 0 || d.removedLampiranPaths.length > 0) return true;
      if (editingItem) {
        return (
          d.form.judul !== editingItem.judul ||
          d.form.tanggal !== (editingItem.tanggal || todayYmd()) ||
          d.form.waktu_mulai !== editingItem.waktu_mulai ||
          d.form.waktu_selesai !== editingItem.waktu_selesai ||
          d.form.lokasi !== editingItem.lokasi ||
          d.form.divisi !== editingItem.divisi ||
          d.form.pimpinan !== editingItem.pimpinan ||
          d.form.notulis !== editingItem.notulis ||
          d.form.peserta !== editingItem.peserta ||
          d.form.agenda_topik !== editingItem.agenda_topik ||
          d.form.isi_pembahasan !== editingItem.isi_pembahasan ||
          d.form.keputusan !== editingItem.keputusan ||
          d.form.status !== ((editingItem.status as NotulensiStatus) || "selesai") ||
          JSON.stringify(d.form.tindak_lanjut) !==
            JSON.stringify(
              editingItem.tindak_lanjut.length > 0
                ? editingItem.tindak_lanjut
                : [blankTl()],
            )
        );
      }
      return Boolean(
        d.form.judul.trim() ||
          d.form.lokasi.trim() ||
          d.form.pimpinan.trim() ||
          d.form.peserta.trim() ||
          d.form.agenda_topik.trim() ||
          d.form.isi_pembahasan.trim() ||
          d.form.keputusan.trim() ||
          d.form.tindak_lanjut.some((t) => t.tugas.trim() || t.pic.trim()),
      );
    },
    onRestoreData: (saved) => {
      if (saved?.form) setForm(saved.form);
      if (
        editingItem &&
        Array.isArray(saved?.removedLampiranPaths) &&
        saved.removedLampiranPaths.length > 0
      ) {
        setRemovedLampiranPaths(saved.removedLampiranPaths);
        const remSet = new Set(saved.removedLampiranPaths);
        setExistingLampiran(
          editingItem.lampiran
            .filter((l) => !remSet.has(l.path))
            .map((l) => ({ ...l })),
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

  // Confirm hapus & state toggle TL
  const [deleteTarget, setDeleteTarget] = React.useState<NotulensiRow | null>(
    null,
  );
  const [togglingTlKey, setTogglingTlKey] = React.useState<string | null>(null);

  // Queries
  const listQuery = useQuery({
    queryKey: ["notulensi", angkatanAktif],
    queryFn: () => fetchNotulensiList(angkatanAktif),
  });

  const singleQuery = useQuery({
    queryKey: ["notulensi", "detail", singleId],
    queryFn: () => fetchNotulensiById(singleId!),
    enabled: Boolean(singleId),
    initialData: () => {
      if (!singleId || !listQuery.data) return undefined;
      return listQuery.data.find((x) => x.id === singleId);
    },
  });

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
    staleTime: 10 * 60_000,
  });

  const list = listQuery.data || [];
  const activeSingle = singleId
    ? singleQuery.data ?? list.find((x) => x.id === singleId) ?? null
    : null;

  // Cleanup object URLs saat unmount
  const pendingRef = React.useRef(pendingFiles);
  pendingRef.current = pendingFiles;
  React.useEffect(() => {
    return () => {
      for (const p of pendingRef.current) {
        URL.revokeObjectURL(p.previewUrl);
      }
    };
  }, []);

  // Opsi Divisi (BPH + Umum + daftar Sekbid + nilai unik yg sudah ada di data)
  const divisiOptions = React.useMemo(() => {
    const names = new Set<string>(["Umum", "BPH"]);
    for (const s of sekbidQuery.data || []) {
      if (s.nama) names.add(s.nama);
    }
    for (const n of list) {
      if (n.divisi) names.add(n.divisi);
    }
    if (form.divisi) names.add(form.divisi);
    return Array.from(names);
  }, [sekbidQuery.data, list, form.divisi]);

  // Cek apakah item boleh dikelola (hak notulensi + scope angkatan)
  const canManageItem = React.useCallback(
    (item: NotulensiRow | null | undefined) => {
      if (!canManage || !item) return false;
      if (isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  // Statistik & agregasi Tindak Lanjut pending
  const stats = React.useMemo<NotulensiStats>(() => {
    let selesai = 0;
    let belumTl = 0;
    let rencana = 0;
    let batal = 0;
    const pendingTasks: PendingTaskEntry[] = [];

    for (const item of list) {
      if (item.status === "selesai") selesai++;
      else if (item.status === "belum_tindaklanjut") belumTl++;
      else if (item.status === "rencana") rencana++;
      else if (item.status === "batal") batal++;

      if (item.status !== "batal") {
        for (const t of item.tindak_lanjut) {
          if (t.status !== "selesai") {
            pendingTasks.push({
              notulensiId: item.id,
              notulensiJudul: item.judul,
              tanggal: item.tanggal,
              task: t,
            });
          }
        }
      }
    }

    return {
      total: list.length,
      selesai,
      belumTl,
      rencana,
      batal,
      pendingTasks,
    };
  }, [list]);

  // Filter daftar notulensi
  const filtered = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    return list.filter((item) => {
      if (divisiFilter && item.divisi !== divisiFilter) return false;
      if (statusFilter && item.status !== statusFilter) return false;
      if (tanggalFilter && item.tanggal !== tanggalFilter) return false;
      if (query) {
        const hay = [
          item.judul,
          item.agenda_topik,
          item.divisi,
          item.lokasi,
          item.pimpinan,
          item.notulis,
          item.peserta,
          item.keputusan,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [list, q, divisiFilter, statusFilter, tanggalFilter]);

  const activeFilterCount =
    (divisiFilter ? 1 : 0) + (statusFilter ? 1 : 0) + (tanggalFilter ? 1 : 0);

  function resetFilters() {
    setQ("");
    setDivisiFilter("");
    setStatusFilter("");
    setTanggalFilter("");
  }

  function clearPendingFiles() {
    for (const p of pendingFiles) URL.revokeObjectURL(p.previewUrl);
    setPendingFiles([]);
  }

  function openCreate() {
    if (!butuh("notulensi")) return;
    clearPendingFiles();
    setEditingItem(null);
    setExistingLampiran([]);
    setRemovedLampiranPaths([]);
    setForm(createEmptyForm(user?.nama || ""));
    setSheetOpen(true);
  }

  function openEdit(item: NotulensiRow) {
    if (!butuh("notulensi")) return;
    if (!canManageItem(item)) {
      toast.info("Notulensi ini milik angkatan lain (hanya lihat).");
      return;
    }
    clearPendingFiles();
    setEditingItem(item);
    setExistingLampiran(item.lampiran.map((l) => ({ ...l })));
    setRemovedLampiranPaths([]);
    setForm({
      judul: item.judul,
      tanggal: item.tanggal || todayYmd(),
      waktu_mulai: item.waktu_mulai,
      waktu_selesai: item.waktu_selesai,
      lokasi: item.lokasi,
      divisi: item.divisi,
      pimpinan: item.pimpinan,
      notulis: item.notulis,
      peserta: item.peserta,
      agenda_topik: item.agenda_topik,
      isi_pembahasan: item.isi_pembahasan,
      keputusan: item.keputusan,
      tindak_lanjut:
        item.tindak_lanjut.length > 0
          ? item.tindak_lanjut.map((t) => ({ ...t }))
          : [blankTl()],
      status: (item.status as NotulensiStatus) || "selesai",
    });
    setSheetOpen(true);
  }

  function closeSheet() {
    if (saveMutation.isPending) return;
    setSheetOpen(false);
    clearPendingFiles();
    setDragOver(false);
  }

  function handleClearDraft() {
    notulensiDraft.clearDraft();
    clearPendingFiles();
    setRemovedLampiranPaths([]);
    if (editingItem) {
      setExistingLampiran(editingItem.lampiran.map((l) => ({ ...l })));
      setForm({
        judul: editingItem.judul,
        tanggal: editingItem.tanggal || todayYmd(),
        waktu_mulai: editingItem.waktu_mulai,
        waktu_selesai: editingItem.waktu_selesai,
        lokasi: editingItem.lokasi,
        divisi: editingItem.divisi,
        pimpinan: editingItem.pimpinan,
        notulis: editingItem.notulis,
        peserta: editingItem.peserta,
        agenda_topik: editingItem.agenda_topik,
        isi_pembahasan: editingItem.isi_pembahasan,
        keputusan: editingItem.keputusan,
        tindak_lanjut:
          editingItem.tindak_lanjut.length > 0
            ? editingItem.tindak_lanjut.map((t) => ({ ...t }))
            : [blankTl()],
        status: (editingItem.status as NotulensiStatus) || "selesai",
      });
    } else {
      setExistingLampiran([]);
      setForm(createEmptyForm(user?.nama || ""));
    }
    toast.info("Draft notulensi dibuang.");
  }

  function handleAddFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const next: PendingFileItem[] = [];
    for (const f of Array.from(fileList)) {
      if (!f.type.startsWith("image/")) {
        toast.error(`"${f.name}" bukan file gambar.`);
        continue;
      }
      next.push({ file: f, previewUrl: URL.createObjectURL(f) });
    }
    if (next.length > 0) {
      setPendingFiles((prev) => [...prev, ...next]);
    }
  }

  function removeExistingLampiran(idx: number) {
    setExistingLampiran((prev) => {
      const target = prev[idx];
      if (target?.path) {
        setRemovedLampiranPaths((rem) => [...rem, target.path]);
      }
      return prev.filter((_, i) => i !== idx);
    });
  }

  function removePendingFile(idx: number) {
    setPendingFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  // Mutations
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!form.judul.trim()) throw new Error("Judul rapat wajib diisi.");
      if (!form.tanggal) throw new Error("Tanggal rapat wajib diisi.");

      if (editingItem) {
        await updateNotulensi({
          userId: user.id,
          id: editingItem.id,
          form,
          existingLampiran,
          pendingFiles: pendingFiles.map((p) => p.file),
          removedPaths: removedLampiranPaths,
        });
        return { mode: "edit" as const, id: editingItem.id };
      }

      const newId = await createNotulensi({
        userId: user.id,
        angkatanId: angkatanAktif,
        form,
        pendingFiles: pendingFiles.map((p) => p.file),
      });
      return { mode: "create" as const, id: newId };
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["notulensi"] });
      void aktivitasCatat(
        res.mode === "edit" ? "update_notulensi" : "buat_notulensi",
        "Notulensi",
        form.judul.trim(),
        user,
      );
      notulensiDraft.clearDraft();
      if (res.mode === "create") {
        toast.success("Notulensi terbit! Link siap dibagikan.");
        openSingle(res.id);
      } else {
        toast.success("Notulensi berhasil diperbarui!");
      }
      setSheetOpen(false);
      clearPendingFiles();
      setEditingItem(null);
      setRemovedLampiranPaths([]);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan notulensi.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: NotulensiRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteNotulensi({
        userId: user.id,
        id: item.id,
        lampiran: item.lampiran,
      });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["notulensi"] });
      void aktivitasCatat("hapus_notulensi", "Notulensi", item.judul, user);
      toast.success("Notulensi dan lampirannya berhasil dihapus.");
      setDeleteTarget(null);
      if (singleId === item.id) {
        closeSingle();
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus notulensi.",
      );
    },
  });

  async function handleQuickToggleTl(item: NotulensiRow, idx: number) {
    if (!user || !canManageItem(item)) return;
    const key = `${item.id}-${idx}`;
    if (togglingTlKey) return;
    setTogglingTlKey(key);
    try {
      const nextTl = item.tindak_lanjut.map((t, i) =>
        i === idx
          ? {
              ...t,
              status:
                t.status === "selesai"
                  ? ("belum" as const)
                  : ("selesai" as const),
            }
          : t,
      );
      await toggleNotulensiTindakLanjut({
        userId: user.id,
        item,
        nextTindakLanjut: nextTl,
      });
      await queryClient.invalidateQueries({ queryKey: ["notulensi"] });
      const nextSt = nextTl[idx]?.status;
      toast.success(
        nextSt === "selesai"
          ? "Tindak lanjut ditandai selesai!"
          : "Tindak lanjut dikembalikan ke belum selesai.",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah status tugas.",
      );
    } finally {
      setTogglingTlKey(null);
    }
  }

  function handlePrint(item: NotulensiRow, asPdf = false) {
    const oldTitle = document.title;
    document.title = `Notulensi - ${item.judul || "Rapat"}`;
    if (asPdf) {
      toast.info("Pilih 'Save as PDF' di dialog cetak browser.");
    }
    window.print();
    window.setTimeout(() => {
      document.title = oldTitle;
    }, 600);
  }

  function handleSaveSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!saveMutation.isPending) saveMutation.mutate();
  }

  if (invalidRouteParam) {
    return <NotFoundPage embedded />;
  }

  return (
    <div className="space-y-5">
      {singleId ? (
        <NotulensiSingleView
          item={activeSingle}
          isPending={singleQuery.isPending}
          canManageItem={canManageItem(activeSingle)}
          togglingTlKey={togglingTlKey}
          onBack={closeSingle}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
          onPrint={handlePrint}
          onQuickToggleTl={(item, idx) => void handleQuickToggleTl(item, idx)}
        />
      ) : (
        <>
          {/* Header Search & Filter Drawer */}
          <OsisSearchBar
            value={q}
            onChange={setQ}
            placeholder="Cari judul, topik, divisi, lokasi, atau peserta..."
            activeFilterCount={activeFilterCount}
            showReset={Boolean(q || activeFilterCount > 0)}
            onReset={resetFilters}
            filterTitle="Filter Notulensi"
          >
            <div className="osis-sb-field grow">
              <label htmlFor="notFilterDivisi">Divisi</label>
              <OsisDropdown
                id="notFilterDivisi"
                size="sm"
                value={divisiFilter}
                onChange={setDivisiFilter}
                options={[
                  { value: "", label: "Semua divisi" },
                  ...divisiOptions.map((d) => ({ value: d, label: d })),
                ]}
              />
            </div>

            <div className="osis-sb-field grow">
              <label htmlFor="notFilterStatus">Status</label>
              <OsisDropdown
                id="notFilterStatus"
                size="sm"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "", label: "Semua status" },
                  ...STATUS_OPTIONS,
                ]}
              />
            </div>

            <div className="osis-sb-field grow">
              <label htmlFor="notFilterTanggal">Tanggal</label>
              <OsisDatePicker
                id="notFilterTanggal"
                size="sm"
                value={tanggalFilter}
                onChange={setTanggalFilter}
                placeholder="Semua tanggal"
              />
            </div>
          </OsisSearchBar>

          {/* Hero Banner */}
          <OsisHero
            icon={ClipboardList}
            iconTone="yellow"
            kicker="SEKRETARIS OSIS"
            title="NOTULENSI RAPAT"
            subtitle="Catatan hasil rapat yang memuat pembahasan, keputusan, dan hal-hal yang perlu dilakukan selanjutnya, lengkap dengan dokumentasi yang dapat dibagikan kepada seluruh anggota kepengurusan."
          />

          {/* Workspace 70/30 Desktop + Sticky Mobile Tabs */}
          <OsisWorkspace
            mainLabel="Arsip Rapat"
            sideLabel="Ringkasan"
            mainIcon={ClipboardList}
            mainBadge={filtered.length}
            sideBadge={
              stats.pendingTasks.length > 0
                ? `${stats.pendingTasks.length} TL`
                : undefined
            }
            tab={mobileTab}
            onTabChange={setMobileTab}
          >
            {/* KIRI 70%: Daftar Arsip Notulensi */}
            <NotulensiListPanel
              list={list}
              filtered={filtered}
              latestItem={list[0] || null}
              isPending={listQuery.isPending}
              isError={listQuery.isError}
              q={q}
              divisiFilter={divisiFilter}
              statusFilter={statusFilter}
              tanggalFilter={tanggalFilter}
              activeFilterCount={activeFilterCount}
              canManage={canManage}
              canManageItem={canManageItem}
              onClearStatusFilter={() => setStatusFilter("")}
              onClearDivisiFilter={() => setDivisiFilter("")}
              onClearTanggalFilter={() => setTanggalFilter("")}
              onResetFilters={resetFilters}
              onRefetch={() => void listQuery.refetch()}
              onOpenItem={openSingle}
              onCreate={openCreate}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
            />

            {/* KANAN 30%: Notulensi Terbaru + KPI + Filter Status Cepat + Tracker TL */}
            <NotulensiSidebarSummary
              latestItem={list[0] || null}
              stats={stats}
              statusFilter={statusFilter}
              onSelectStatus={(next) => {
                setStatusFilter(next);
                setMobileTab("main");
              }}
              onOpenNotulensi={openSingle}
            />
          </OsisWorkspace>

          {/* FAB Tambah Notulensi */}
          {canManage && (
            <OsisFab
              actions={[
                {
                  id: "buat-notulensi",
                  label: "Buat Notulensi",
                  icon: Plus,
                  primary: true,
                  onClick: openCreate,
                },
              ]}
            />
          )}
        </>
      )}

      {/* Sheet Buat / Edit Notulensi */}
      <NotulensiFormSheet
        open={sheetOpen}
        editingItem={editingItem}
        form={form}
        setForm={setForm}
        divisiOptions={divisiOptions}
        existingLampiran={existingLampiran}
        pendingFiles={pendingFiles}
        dragOver={dragOver}
        setDragOver={setDragOver}
        draftRestored={notulensiDraft.restored}
        draftSavedAt={notulensiDraft.savedAt}
        draftFileCount={notulensiDraft.restoredFileCount}
        isSaving={saveMutation.isPending}
        onClose={closeSheet}
        onSubmit={handleSaveSubmit}
        onClearDraft={handleClearDraft}
        onAddFiles={handleAddFiles}
        onRemoveExistingLampiran={removeExistingLampiran}
        onRemovePendingFile={removePendingFile}
      />

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) =>
          !o && !deleteMutation.isPending && setDeleteTarget(null)
        }
        title="Hapus Notulensi Rapat?"
        description={`Notulensi "${deleteTarget?.judul || ""}" beserta seluruh lampiran fotonya akan dihapus permanen.`}
        confirmLabel={deleteMutation.isPending ? "Menghapus..." : "Ya, Hapus"}
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
