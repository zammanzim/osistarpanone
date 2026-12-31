import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CalendarRange,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  createProgram,
  deleteProgram,
  fetchProgramList,
  fetchSekbidList,
  PROGRAM_STATUS_OPTIONS,
  updateProgram,
  type ProgramRow,
  type ProgramStatus,
  type ProgramTipe,
} from "@/api/program";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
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
import { ProgramDetailDialog } from "./ProgramDetailDialog";
import { ProgramFormSheet } from "./ProgramFormSheet";
import { ProgramListSection } from "./ProgramListSection";
import { ProgramSidebarSummary } from "./ProgramSidebarSummary";
import {
  clampProg,
  normalizeStatus,
  todayYmd,
  type ProgramFormState,
  type SortKey,
} from "./program-helpers";

interface ProgramBoardProps {
  tipe: ProgramTipe;
}

export function ProgramBoard({ tipe }: ProgramBoardProps) {
  const queryClient = useQueryClient();
  const { user, akses, angkatanAktif, isSuper, isLintasAngkatan, bisa } =
    useAuth();

  const isBulanan = tipe === "bulanan";
  const defaultSort: SortKey = isBulanan ? "tgl_desc" : "tgl_asc";
  const judulHalaman = isBulanan ? "Program Bulanan" : "Program Tahunan";
  const deskripsiHalaman = isBulanan
    ? "Rangkaian kegiatan OSIS yang disusun setiap bulan, dilengkapi dengan pantauan perkembangan program kerja dari masing-masing sekbid."
    : "Rangkaian rencana dan kegiatan utama OSIS yang akan dilaksanakan selama satu periode kepengurusan.";

  // RBAC: global jika super atau punya hak "program"; selain itu hanya sekbid sendiri
  const bisaGlobal = isSuper || bisa("program");
  const sekbidSaya = akses?.sekbid_id ? Number(akses.sekbid_id) : null;
  const bolehTambah = bisaGlobal || Boolean(sekbidSaya);

  const [filterSekbid, setFilterSekbid] = React.useState<number | null>(null);
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterStatus, setFilterStatus] = React.useState<"" | ProgramStatus>(
    "",
  );
  const [filterQ, setFilterQ] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortKey>(defaultSort);

  // Sync default sort bila berpindah antara bulanan & tahunan
  React.useEffect(() => {
    setSortBy(tipe === "bulanan" ? "tgl_desc" : "tgl_asc");
  }, [tipe]);

  const [detailItem, setDetailItem] = React.useState<ProgramRow | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<ProgramRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProgramRow | null>(
    null,
  );

  const [form, setForm] = React.useState<ProgramFormState>({
    sekbid_id: "",
    nama: "",
    deskripsi: "",
    pj: "",
    tgl_mulai: todayYmd(),
    tgl_selesai: "",
    lokasi: "",
    target_peserta: "",
    status: "rencana",
    progress: 0,
    catatan: "",
  });

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const programQuery = useQuery({
    queryKey: ["program", angkatanAktif],
    queryFn: () => fetchProgramList(angkatanAktif),
  });

  const sekbidList = sekbidQuery.data || [];
  const allRows = programQuery.data || [];

  const namaSekbid = React.useCallback(
    (id: number | null | undefined) => {
      if (!id) return "-";
      const hit = sekbidList.find((s) => Number(s.id) === Number(id));
      return hit ? hit.nama : `Sekbid #${id}`;
    },
    [sekbidList],
  );

  const bisaKendali = React.useCallback(
    (
      sekbidId: number | null | undefined,
      itemAngkatanId?: number | null,
    ): boolean => {
      if (
        !isLintasAngkatan &&
        itemAngkatanId &&
        angkatanAktif &&
        Number(itemAngkatanId) !== Number(angkatanAktif)
      ) {
        return false;
      }
      if (bisaGlobal) return true;
      if (!sekbidSaya || !sekbidId) return false;
      return Number(sekbidSaya) === Number(sekbidId);
    },
    [bisaGlobal, sekbidSaya, isLintasAngkatan, angkatanAktif],
  );

  // Semua program sesuai tipe halaman (bulanan / tahunan)
  const semuaTipe = React.useMemo(
    () => allRows.filter((p) => (p.tipe || "tahunan") === tipe),
    [allRows, tipe],
  );

  // KPI ringkasan
  const stats = React.useMemo(() => {
    const total = semuaTipe.length;
    const berjalan = semuaTipe.filter((p) => p.status === "berjalan").length;
    const selesai = semuaTipe.filter((p) => p.status === "selesai").length;
    const rencana = semuaTipe.filter((p) => p.status === "rencana").length;
    const batal = semuaTipe.filter((p) => p.status === "batal").length;

    const aktif = semuaTipe.filter((p) => p.status !== "batal");
    const basis = aktif.length > 0 ? aktif : semuaTipe;
    const avgProgress =
      basis.length > 0
        ? Math.round(
            basis.reduce((acc, p) => acc + clampProg(p.progress), 0) /
              basis.length,
          )
        : 0;

    return { total, berjalan, selesai, rencana, batal, avgProgress };
  }, [semuaTipe]);

  // Jumlah program per sekbid untuk badge di rail
  const countBySekbid = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const p of semuaTipe) {
      if (!p.sekbid_id) continue;
      const id = Number(p.sekbid_id);
      map.set(id, (map.get(id) || 0) + 1);
    }
    return map;
  }, [semuaTipe]);

  // Jumlah program per status (menghormati filter sekbid aktif)
  const countByStatus = React.useMemo(() => {
    const base = filterSekbid
      ? semuaTipe.filter((p) => Number(p.sekbid_id) === Number(filterSekbid))
      : semuaTipe;
    return {
      semua: base.length,
      rencana: base.filter((p) => p.status === "rencana").length,
      berjalan: base.filter((p) => p.status === "berjalan").length,
      selesai: base.filter((p) => p.status === "selesai").length,
      batal: base.filter((p) => p.status === "batal").length,
    };
  }, [semuaTipe, filterSekbid]);

  // Filter & sort list
  const visibleRows = React.useMemo(() => {
    const q = filterQ.trim().toLowerCase();
    const filtered = semuaTipe.filter((p) => {
      if (filterSekbid && Number(p.sekbid_id) !== Number(filterSekbid)) {
        return false;
      }
      if (filterStatus && (p.status || "rencana") !== filterStatus) {
        return false;
      }
      if (q) {
        const hay = [
          p.nama,
          p.deskripsi,
          p.pj,
          p.lokasi,
          p.target_peserta,
          p.pengunggah,
          namaSekbid(p.sekbid_id),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === "tgl_asc") {
        if (!a.tgl_mulai && !b.tgl_mulai) return a.nama.localeCompare(b.nama);
        if (!a.tgl_mulai) return 1;
        if (!b.tgl_mulai) return -1;
        return String(a.tgl_mulai).localeCompare(String(b.tgl_mulai));
      }
      if (sortBy === "tgl_desc") {
        if (!a.tgl_mulai && !b.tgl_mulai) {
          return String(b.created_at || "").localeCompare(
            String(a.created_at || ""),
          );
        }
        if (!a.tgl_mulai) return 1;
        if (!b.tgl_mulai) return -1;
        return String(b.tgl_mulai).localeCompare(String(a.tgl_mulai));
      }
      if (sortBy === "progress_desc") {
        const diff = clampProg(b.progress) - clampProg(a.progress);
        return diff !== 0 ? diff : a.nama.localeCompare(b.nama);
      }
      if (sortBy === "progress_asc") {
        const diff = clampProg(a.progress) - clampProg(b.progress);
        return diff !== 0 ? diff : a.nama.localeCompare(b.nama);
      }
      return String(a.nama || "").localeCompare(String(b.nama || ""), "id");
    });

    return sorted;
  }, [semuaTipe, filterSekbid, filterStatus, filterQ, sortBy, namaSekbid]);

  // Pengelompokan per bulan (Program Bulanan) / per tahun (Program Tahunan) saat urut tanggal
  const useDateGrouping = sortBy === "tgl_desc" || sortBy === "tgl_asc";

  const groupedByDate = React.useMemo(() => {
    if (!useDateGrouping) return [];
    const map = new Map<string, ProgramRow[]>();
    for (const p of visibleRows) {
      const rawDate = p.tgl_mulai || p.tgl_selesai || "";
      const key = rawDate
        ? String(rawDate).slice(0, isBulanan ? 7 : 4)
        : "";
      const list = map.get(key) || [];
      list.push(p);
      map.set(key, list);
    }
    const keys = Array.from(map.keys()).sort((a, b) => {
      if (!a) return 1;
      if (!b) return -1;
      return sortBy === "tgl_asc" ? a.localeCompare(b) : b.localeCompare(a);
    });
    return keys.map((k) => ({ key: k, items: map.get(k) || [] }));
  }, [useDateGrouping, visibleRows, sortBy, isBulanan]);

  const hasFilters = Boolean(
    filterSekbid || filterStatus || filterQ.trim() || sortBy !== defaultSort,
  );

  function resetFilters() {
    setFilterSekbid(null);
    setFilterStatus("");
    setFilterQ("");
    setSortBy(defaultSort);
  }

  const programDraft = useFormDraft<ProgramFormState>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          `program-${tipe}`,
          editingItem ? `edit:${editingItem.id}` : "create",
        )
      : null,
    active: formOpen,
    data: form,
    isDirty: (d) => {
      if (editingItem) {
        return (
          d.sekbid_id !== (editingItem.sekbid_id ? String(editingItem.sekbid_id) : "") ||
          d.nama !== (editingItem.nama || "") ||
          d.deskripsi !== (editingItem.deskripsi || "") ||
          d.pj !== (editingItem.pj || "") ||
          d.tgl_mulai !== (editingItem.tgl_mulai ? String(editingItem.tgl_mulai).slice(0, 10) : "") ||
          d.tgl_selesai !== (editingItem.tgl_selesai ? String(editingItem.tgl_selesai).slice(0, 10) : "") ||
          d.lokasi !== (editingItem.lokasi || "") ||
          d.target_peserta !== (editingItem.target_peserta || "") ||
          d.status !== normalizeStatus(editingItem.status) ||
          d.progress !== clampProg(editingItem.progress) ||
          d.catatan !== (editingItem.catatan || "")
        );
      }
      return Boolean(
        d.nama.trim() ||
          d.deskripsi.trim() ||
          d.pj.trim() ||
          d.lokasi.trim() ||
          d.target_peserta.trim() ||
          d.catatan.trim() ||
          d.tgl_selesai ||
          d.progress > 0,
      );
    },
    onRestoreData: (saved) => setForm(saved),
  });

  function discardProgramDraft() {
    programDraft.clearDraft();
    if (editingItem) {
      setForm({
        sekbid_id: editingItem.sekbid_id ? String(editingItem.sekbid_id) : "",
        nama: editingItem.nama || "",
        deskripsi: editingItem.deskripsi || "",
        pj: editingItem.pj || "",
        tgl_mulai: editingItem.tgl_mulai
          ? String(editingItem.tgl_mulai).slice(0, 10)
          : "",
        tgl_selesai: editingItem.tgl_selesai
          ? String(editingItem.tgl_selesai).slice(0, 10)
          : "",
        lokasi: editingItem.lokasi || "",
        target_peserta: editingItem.target_peserta || "",
        status: normalizeStatus(editingItem.status),
        progress: clampProg(editingItem.progress),
        catatan: editingItem.catatan || "",
      });
    } else {
      const defaultSb = bisaGlobal
        ? filterSekbid || sekbidSaya || sekbidList[0]?.id || ""
        : sekbidSaya || "";
      setForm({
        sekbid_id: defaultSb ? String(defaultSb) : "",
        nama: "",
        deskripsi: "",
        pj: "",
        tgl_mulai: todayYmd(),
        tgl_selesai: "",
        lokasi: "",
        target_peserta: "",
        status: "rencana",
        progress: 0,
        catatan: "",
      });
    }
    toast.info("Draft program dibuang.");
  }

  function closeForm() {
    setEditingItem(null);
    setFormOpen(false);
  }

  function openCreate() {
    if (!bolehTambah) {
      toast.error("Kamu tidak memiliki akses ke sekbid mana pun.");
      return;
    }
    setEditingItem(null);
    const defaultSb = bisaGlobal
      ? filterSekbid || sekbidSaya || sekbidList[0]?.id || ""
      : sekbidSaya || "";
    setForm({
      sekbid_id: defaultSb ? String(defaultSb) : "",
      nama: "",
      deskripsi: "",
      pj: "",
      tgl_mulai: todayYmd(),
      tgl_selesai: "",
      lokasi: "",
      target_peserta: "",
      status: "rencana",
      progress: 0,
      catatan: "",
    });
    setFormOpen(true);
  }

  function openEdit(item: ProgramRow) {
    if (!bisaKendali(item.sekbid_id, item.angkatan_id)) {
      toast.error("Kamu hanya bisa mengedit program dari sekbidmu sendiri.");
      return;
    }
    setEditingItem(item);
    setForm({
      sekbid_id: item.sekbid_id ? String(item.sekbid_id) : "",
      nama: item.nama || "",
      deskripsi: item.deskripsi || "",
      pj: item.pj || "",
      tgl_mulai: item.tgl_mulai ? String(item.tgl_mulai).slice(0, 10) : "",
      tgl_selesai: item.tgl_selesai
        ? String(item.tgl_selesai).slice(0, 10)
        : "",
      lokasi: item.lokasi || "",
      target_peserta: item.target_peserta || "",
      status: normalizeStatus(item.status),
      progress: clampProg(item.progress),
      catatan: item.catatan || "",
    });
    setDetailItem(null);
    setFormOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");

      const sekbidId = bisaGlobal
        ? Number(form.sekbid_id || editingItem?.sekbid_id || 0)
        : editingItem
          ? Number(editingItem.sekbid_id || sekbidSaya || 0)
          : Number(sekbidSaya || 0);

      if (!form.nama.trim()) {
        throw new Error("Nama program wajib diisi.");
      }
      if (!sekbidId) {
        throw new Error("Sekbid wajib dipilih.");
      }
      if (!bisaKendali(sekbidId, editingItem?.angkatan_id)) {
        throw new Error("Kamu tidak punya kendali atas sekbid ini.");
      }
      if (!form.pj.trim()) {
        throw new Error("Penanggung jawab (PIC) wajib diisi.");
      }
      if (!form.tgl_mulai) {
        throw new Error("Tanggal mulai wajib diisi.");
      }
      if (form.tgl_selesai && form.tgl_selesai < form.tgl_mulai) {
        throw new Error("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      }

      const payload = {
        sekbid_id: sekbidId,
        tipe,
        nama: form.nama,
        deskripsi: form.deskripsi,
        pj: form.pj,
        tgl_mulai: form.tgl_mulai || null,
        tgl_selesai: form.tgl_selesai || null,
        lokasi: form.lokasi,
        target_peserta: form.target_peserta,
        status: form.status,
        progress: clampProg(form.progress),
        catatan: form.catatan,
      };

      if (editingItem) {
        await updateProgram({
          userId: user.id,
          id: editingItem.id,
          form: payload,
        });
        return { isEdit: true, nama: form.nama.trim() };
      }

      await createProgram({
        userId: user.id,
        angkatanId: angkatanAktif,
        form: payload,
      });
      return { isEdit: false, nama: form.nama.trim() };
    },
    onSuccess: ({ isEdit, nama }) => {
      void queryClient.invalidateQueries({ queryKey: ["program"] });
      void aktivitasCatat(
        isEdit ? "update_program" : "buat_program",
        judulHalaman,
        nama,
        user,
      );
      toast.success(
        isEdit ? "Program berhasil diperbarui!" : "Program berhasil ditambahkan!",
      );
      programDraft.clearDraft();
      closeForm();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: ProgramRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!bisaKendali(item.sekbid_id, item.angkatan_id)) {
        throw new Error("Kamu hanya bisa menghapus program dari sekbidmu.");
      }
      await deleteProgram({ userId: user.id, id: item.id });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["program"] });
      void aktivitasCatat("hapus_program", judulHalaman, item.nama, user);
      toast.success("Program dihapus.");
      setDeleteTarget(null);
      if (detailItem?.id === item.id) setDetailItem(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <OsisHero
        icon={isBulanan ? CalendarRange : Calendar}
        iconTone="yellow"
        kicker="PROKER & MEDIA"
        title={isBulanan ? "PROGRAM BULANAN" : "PROGRAM TAHUNAN"}
        subtitle={deskripsiHalaman}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-[0.06em] text-[var(--gray)]">
              Navigasi Program &amp; Jadwal
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <OsisGoPill
                to={isBulanan ? "/program-tahunan" : "/program-bulanan"}
              >
                <span>
                  {isBulanan ? "Program Tahunan" : "Program Bulanan"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </OsisGoPill>
              <OsisGoPill to="/kalender">
                <CalendarCheck className="h-3.5 w-3.5" />
                <span>Kalender</span>
              </OsisGoPill>
            </div>
          </div>
        }
      />

      {/* KPI Summary Cards */}
      <OsisFab
        actions={
          bolehTambah
            ? [
                {
                  id: "add-program",
                  label: "Tambah Program",
                  icon: Plus,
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
        placeholder="Cari nama program, PIC, atau sekbid..."
        filterTitle="Filter Program"
        activeFilterCount={
          (filterSekbid ? 1 : 0) +
          (filterStatus ? 1 : 0) +
          (sortBy !== "tgl_desc" ? 1 : 0)
        }
        showReset={hasFilters}
        onReset={resetFilters}
      >
        <div className="osis-sb-field grow">
          <label htmlFor="progFilterSekbid">Sekbid</label>
          <OsisDropdown
            id="progFilterSekbid"
            size="sm"
            value={filterSekbid ? String(filterSekbid) : ""}
            onChange={(val) => setFilterSekbid(val ? Number(val) : null)}
            options={[
              { value: "", label: "Semua sekbid" },
              ...sekbidList.map((sb) => ({
                value: String(sb.id),
                label: sb.nama,
              })),
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label htmlFor="progFilterStatus">Status</label>
          <OsisDropdown
            id="progFilterStatus"
            size="sm"
            value={filterStatus}
            onChange={(val) => setFilterStatus(val as "" | ProgramStatus)}
            options={[
              { value: "", label: "Semua status" },
              ...PROGRAM_STATUS_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
              })),
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label htmlFor="progFilterSort">Urutkan</label>
          <OsisDropdown
            id="progFilterSort"
            size="sm"
            value={sortBy}
            onChange={(val) => setSortBy(val as SortKey)}
            options={[
              { value: "tgl_desc", label: "Tanggal Terbaru" },
              { value: "tgl_asc", label: "Tanggal Terdekat" },
              { value: "progress_desc", label: "Progress Tertinggi" },
              { value: "progress_asc", label: "Progress Terendah" },
              { value: "nama_asc", label: "Nama A–Z" },
            ]}
          />
        </div>
      </OsisSearchBar>

      {/* Workspace 2-Kolom 70% Kiri (Daftar Program) / 30% Kanan (Stat, Sekbid & Status) */}
      <OsisWorkspace
        mainLabel="Daftar Program"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <ProgramSidebarSummary
          stats={stats}
          sekbidList={sekbidList}
          countBySekbid={countBySekbid}
          countByStatus={countByStatus}
          visibleCount={visibleRows.length}
          totalCount={semuaTipe.length}
          filterSekbid={filterSekbid}
          filterStatus={filterStatus}
          hasFilters={hasFilters}
          onChangeSekbid={setFilterSekbid}
          onChangeStatus={setFilterStatus}
          onSwitchToMain={() => setMobileTab("main")}
          onResetFilters={resetFilters}
        />

        {/* Kiri 70%: Daftar Program */}
        <ProgramListSection
          isLoading={programQuery.isLoading}
          isError={programQuery.isError}
          onRetry={() => void programQuery.refetch()}
          isBulanan={isBulanan}
          judulHalaman={judulHalaman}
          hasFilters={hasFilters}
          bolehTambah={bolehTambah}
          useDateGrouping={useDateGrouping}
          visibleRows={visibleRows}
          groupedByDate={groupedByDate}
          namaSekbid={namaSekbid}
          bisaKendali={bisaKendali}
          onCreate={openCreate}
          onSelect={setDetailItem}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />
      </OsisWorkspace>

      {/* Detail Modal (Universal OsisDetailDialog) */}
      <ProgramDetailDialog
        item={detailItem}
        isBulanan={isBulanan}
        judulHalaman={judulHalaman}
        namaSekbid={namaSekbid}
        canEdit={
          detailItem
            ? bisaKendali(detailItem.sekbid_id, detailItem.angkatan_id)
            : false
        }
        onClose={() => setDetailItem(null)}
        onEdit={openEdit}
        onDelete={setDeleteTarget}
      />

      {/* Add / Edit Form Bottom Sheet */}
      <ProgramFormSheet
        open={formOpen}
        isEdit={Boolean(editingItem)}
        isBulanan={isBulanan}
        judulHalaman={judulHalaman}
        isPending={saveMutation.isPending}
        bisaGlobal={bisaGlobal}
        sekbidList={sekbidList}
        lockedSekbidLabel={akses?.sekbid_nama || namaSekbid(sekbidSaya)}
        form={form}
        setForm={setForm}
        onClose={closeForm}
        onSubmit={() => saveMutation.mutate()}
        draftRestored={programDraft.restored}
        draftSavedAt={programDraft.savedAt}
        onDiscardDraft={discardProgramDraft}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Program?"
        description={`Yakin hapus program "${deleteTarget?.nama || ""}"? Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
