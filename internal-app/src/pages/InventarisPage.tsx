import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeftRight,
  Package,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  createInventaris,
  deleteInventaris,
  deletePinjamInventaris,
  fetchInventarisList,
  fetchInventarisPinjamList,
  formatInventarisError,
  hapusFotoInventarisBestEffort,
  kembalikanInventaris,
  pinjamInventaris,
  updateInventaris,
  uploadFotoInventaris,
  type InventarisBarangPayload,
  type InventarisKembaliPayload,
  type InventarisKondisi,
  type InventarisPinjamPayload,
} from "@/api/inventaris";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InventarisBarangSheet } from "@/components/inventaris/InventarisBarangSheet";
import {
  InventarisCatalogPanel,
  type InventarisTab,
  type PinjamFilterStatus,
  type StokFilter,
} from "@/components/inventaris/InventarisCatalogPanel";
import { InventarisDetailDialog } from "@/components/inventaris/InventarisDetailDialog";
import { InventarisKembaliSheet } from "@/components/inventaris/InventarisKembaliSheet";
import { InventarisPinjamSheet } from "@/components/inventaris/InventarisPinjamSheet";
import { InventarisSidebarSummary } from "@/components/inventaris/InventarisSidebarSummary";
import {
  canManageInventaris,
  computeInventarisStats,
  enrichInventarisData,
  type InventarisItemView,
  type InventarisPinjamView,
} from "@/components/inventaris/inventaris-helpers";

export function InventarisPage() {
  const queryClient = useQueryClient();
  const { user, userAsli, isSuper, isLintasAngkatan, isSimulasi, bisa } =
    useAuth();

  const canManage = canManageInventaris({
    isSuper,
    isLintasAngkatan,
    bisa,
  });

  const [tab, setTab] = React.useState<InventarisTab>("katalog");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Filters
  const [q, setQ] = React.useState("");
  const [kategoriFilter, setKategoriFilter] = React.useState("semua");
  const [kondisiFilter, setKondisiFilter] = React.useState<
    InventarisKondisi | "semua"
  >("semua");
  const [stokFilter, setStokFilter] = React.useState<StokFilter>("semua");
  const [pinjamFilter, setPinjamFilter] =
    React.useState<PinjamFilterStatus>("semua");

  // Overlays
  const [detailId, setDetailId] = React.useState<number | null>(null);
  const [barangSheetOpen, setBarangSheetOpen] = React.useState(false);
  const [editingBarang, setEditingBarang] =
    React.useState<InventarisItemView | null>(null);

  const [pinjamSheetOpen, setPinjamSheetOpen] = React.useState(false);
  const [initialPinjamBarangId, setInitialPinjamBarangId] = React.useState<
    number | null
  >(null);

  const [kembaliTarget, setKembaliTarget] =
    React.useState<InventarisPinjamView | null>(null);

  const [deleteBarangTarget, setDeleteBarangTarget] =
    React.useState<InventarisItemView | null>(null);
  const [deletePinjamTarget, setDeletePinjamTarget] =
    React.useState<InventarisPinjamView | null>(null);

  // Queries (global lintas angkatan)
  const barangQuery = useQuery({
    queryKey: ["inventaris", "barang"],
    queryFn: fetchInventarisList,
    staleTime: 60_000,
  });

  const pinjamQuery = useQuery({
    queryKey: ["inventaris", "pinjam"],
    queryFn: fetchInventarisPinjamList,
    staleTime: 60_000,
  });

  const belumMigrasi = Boolean(
    barangQuery.data?.belumMigrasi || pinjamQuery.data?.belumMigrasi,
  );
  const isLoading = barangQuery.isLoading || pinjamQuery.isLoading;

  const { barangViews, pinjamViews } = React.useMemo(
    () =>
      enrichInventarisData(
        barangQuery.data?.rows || [],
        pinjamQuery.data?.rows || [],
      ),
    [barangQuery.data?.rows, pinjamQuery.data?.rows],
  );

  const stats = React.useMemo(
    () => computeInventarisStats(barangViews, pinjamViews),
    [barangViews, pinjamViews],
  );

  const availableBarang = React.useMemo(
    () => barangViews.filter((b) => b.bisaDipinjam),
    [barangViews],
  );

  const filteredBarang = React.useMemo(() => {
    const kw = q.trim().toLowerCase();
    return barangViews.filter((b) => {
      if (kategoriFilter !== "semua" && b.kategori !== kategoriFilter) {
        return false;
      }
      if (kondisiFilter !== "semua" && b.kondisi !== kondisiFilter) {
        return false;
      }
      if (stokFilter === "tersedia" && !b.bisaDipinjam) return false;
      if (stokFilter === "habis" && b.tersedia > 0) return false;
      if (kw) {
        const hay =
          `${b.nama} ${b.kode} ${b.kategori} ${b.lokasi} ${b.catatan}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [barangViews, q, kategoriFilter, kondisiFilter, stokFilter]);

  const filteredPinjam = React.useMemo(() => {
    const kw = q.trim().toLowerCase();
    return pinjamViews.filter((pv) => {
      if (pinjamFilter === "dipinjam" && pv.status !== "dipinjam") return false;
      if (pinjamFilter === "terlambat" && !pv.isTerlambat) return false;
      if (pinjamFilter === "dikembalikan" && pv.status !== "dikembalikan") {
        return false;
      }
      if (kw) {
        const hay =
          `${pv.barangNama} ${pv.barangKode} ${pv.peminjam_nama} ${pv.peminjam_unit} ${pv.peminjam_kontak} ${pv.keperluan}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [pinjamViews, q, pinjamFilter]);

  const detailItem = React.useMemo(
    () =>
      detailId ? barangViews.find((b) => b.id === detailId) || null : null,
    [detailId, barangViews],
  );

  const hasFilters = Boolean(
    q.trim() ||
      (tab === "katalog"
        ? kategoriFilter !== "semua" ||
          kondisiFilter !== "semua" ||
          stokFilter !== "semua"
        : pinjamFilter !== "semua"),
  );

  const resetFilters = React.useCallback(() => {
    setQ("");
    setKategoriFilter("semua");
    setKondisiFilter("semua");
    setStokFilter("semua");
    setPinjamFilter("semua");
  }, []);

  const invalidateAll = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["inventaris"] });
  }, [queryClient]);

  // Mutations
  const saveBarangMutation = useMutation({
    mutationFn: async (vars: {
      payload: InventarisBarangPayload;
      file: File | null;
      editing: InventarisItemView | null;
    }) => {
      if (!userAsli?.id) throw new Error("Sesi tidak valid.");
      let fotoPath = vars.payload.foto_path;
      if (vars.file) {
        fotoPath = await uploadFotoInventaris(vars.file, "barang");
      }
      const finalPayload: InventarisBarangPayload = {
        ...vars.payload,
        foto_path: fotoPath,
      };
      if (vars.editing) {
        await updateInventaris({
          userId: userAsli.id,
          id: vars.editing.id,
          payload: finalPayload,
        });
        if (
          vars.editing.foto_path &&
          vars.editing.foto_path !== fotoPath
        ) {
          void hapusFotoInventarisBestEffort(vars.editing.foto_path);
        }
        return { mode: "edit" as const, nama: finalPayload.nama };
      }
      await createInventaris({
        userId: userAsli.id,
        payload: finalPayload,
      });
      return { mode: "create" as const, nama: finalPayload.nama };
    },
    onSuccess: (res) => {
      toast.success(
        res.mode === "edit"
          ? `Barang "${res.nama}" diperbarui.`
          : `Barang "${res.nama}" ditambahkan.`,
      );
      setBarangSheetOpen(false);
      setEditingBarang(null);
      invalidateAll();
      if (!isSimulasi) {
        void aktivitasCatat(
          res.mode === "edit" ? "edit_inventaris" : "tambah_inventaris",
          "Inventaris",
          res.nama,
          userAsli,
        );
      }
    },
    onError: (err) => toast.error(formatInventarisError(err)),
  });

  const deleteBarangMutation = useMutation({
    mutationFn: async (item: InventarisItemView) => {
      if (!userAsli?.id) throw new Error("Sesi tidak valid.");
      await deleteInventaris({ userId: userAsli.id, id: item.id });
      if (item.foto_path) {
        void hapusFotoInventarisBestEffort(item.foto_path);
      }
      return item;
    },
    onSuccess: (item) => {
      toast.success(`Barang "${item.nama}" dihapus.`);
      setDeleteBarangTarget(null);
      invalidateAll();
      if (!isSimulasi) {
        void aktivitasCatat(
          "hapus_inventaris",
          "Inventaris",
          item.nama,
          userAsli,
        );
      }
    },
    onError: (err) => toast.error(formatInventarisError(err)),
  });

  const pinjamMutation = useMutation({
    mutationFn: async (vars: {
      payload: InventarisPinjamPayload;
      file: File | null;
    }) => {
      if (!userAsli?.id) throw new Error("Sesi tidak valid.");
      let fotoPath = "";
      if (vars.file) {
        fotoPath = await uploadFotoInventaris(vars.file, "pinjam");
      }
      await pinjamInventaris({
        userId: userAsli.id,
        payload: { ...vars.payload, foto_pinjam_path: fotoPath },
      });
      return vars.payload;
    },
    onSuccess: (payload) => {
      toast.success(`Peminjaman oleh ${payload.peminjam_nama} dicatat.`);
      setPinjamSheetOpen(false);
      setInitialPinjamBarangId(null);
      setTab("peminjaman");
      invalidateAll();
      if (!isSimulasi) {
        void aktivitasCatat(
          "pinjam_inventaris",
          "Inventaris",
          `${payload.peminjam_nama} (${payload.jumlah} unit)`,
          userAsli,
        );
      }
    },
    onError: (err) => toast.error(formatInventarisError(err)),
  });

  const kembaliMutation = useMutation({
    mutationFn: async (vars: {
      payload: InventarisKembaliPayload;
      file: File | null;
      pv: InventarisPinjamView;
    }) => {
      if (!userAsli?.id) throw new Error("Sesi tidak valid.");
      let fotoPath = "";
      if (vars.file) {
        fotoPath = await uploadFotoInventaris(vars.file, "kembali");
      }
      await kembalikanInventaris({
        userId: userAsli.id,
        payload: { ...vars.payload, foto_kembali_path: fotoPath },
      });
      return vars.pv;
    },
    onSuccess: (pv) => {
      toast.success(`${pv.barangNama} dari ${pv.peminjam_nama} dikembalikan.`);
      setKembaliTarget(null);
      invalidateAll();
      if (!isSimulasi) {
        void aktivitasCatat(
          "kembali_inventaris",
          "Inventaris",
          `${pv.barangNama} (${pv.peminjam_nama})`,
          userAsli,
        );
      }
    },
    onError: (err) => toast.error(formatInventarisError(err)),
  });

  const deletePinjamMutation = useMutation({
    mutationFn: async (pv: InventarisPinjamView) => {
      if (!userAsli?.id) throw new Error("Sesi tidak valid.");
      await deletePinjamInventaris({ userId: userAsli.id, id: pv.id });
      if (pv.foto_pinjam_path) {
        void hapusFotoInventarisBestEffort(pv.foto_pinjam_path);
      }
      if (pv.foto_kembali_path) {
        void hapusFotoInventarisBestEffort(pv.foto_kembali_path);
      }
      return pv;
    },
    onSuccess: (pv) => {
      toast.success(`Riwayat peminjaman ${pv.peminjam_nama} dihapus.`);
      setDeletePinjamTarget(null);
      invalidateAll();
    },
    onError: (err) => toast.error(formatInventarisError(err)),
  });

  return (
    <div className="space-y-4">
      <OsisHero
        icon={Package}
        iconTone="yellow"
        kicker="Aset & Logistik"
        title="Inventaris OSIS"
        subtitle="Katalog barang milik OSIS lintas angkatan dan pencatatan peminjaman–pengembalian."
      />

      {belumMigrasi && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] p-4 text-xs sm:text-[13px] font-bold text-[var(--tone-amber-fg)] shadow-[4px_4px_0_var(--sh)]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <div className="font-black">Tabel Inventaris Belum Terpasang</div>
            <p className="font-semibold">
              Jalankan migrasi SQL{" "}
              <code>database/migrations/migrasi-inventaris.sql</code> di
              Supabase SQL Editor agar katalog barang dan log peminjaman aktif.
            </p>
          </div>
        </div>
      )}

      <OsisWorkspace
        mainLabel={tab === "katalog" ? "Katalog Barang" : "Peminjaman"}
        sideLabel="Ringkasan"
        mainBadge={
          tab === "katalog" ? filteredBarang.length : stats.pinjamAktifCount
        }
        sideBadge={stats.terlambatCount > 0 ? stats.terlambatCount : undefined}
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <InventarisCatalogPanel
          isLoading={isLoading}
          canManage={canManage}
          tab={tab}
          onTabChange={setTab}
          barangCount={barangViews.length}
          pinjamAktifCount={stats.pinjamAktifCount}
          filteredBarang={filteredBarang}
          filteredPinjam={filteredPinjam}
          q={q}
          onChangeQ={setQ}
          kategoriFilter={kategoriFilter}
          onChangeKategoriFilter={setKategoriFilter}
          kondisiFilter={kondisiFilter}
          onChangeKondisiFilter={setKondisiFilter}
          stokFilter={stokFilter}
          onChangeStokFilter={setStokFilter}
          pinjamFilter={pinjamFilter}
          onChangePinjamFilter={setPinjamFilter}
          hasFilters={hasFilters}
          onResetFilters={resetFilters}
          onOpenDetail={(item) => setDetailId(item.id)}
          onOpenPinjam={(item) => {
            setInitialPinjamBarangId(item?.id ?? null);
            setPinjamSheetOpen(true);
          }}
          onOpenKembali={(pv) => setKembaliTarget(pv)}
          onDeletePinjam={(pv) => setDeletePinjamTarget(pv)}
        />

        <InventarisSidebarSummary
          stats={stats}
          canManage={canManage}
          onJumpToPeminjaman={(filter) => {
            setPinjamFilter(filter);
            setTab("peminjaman");
            setMobileTab("main");
          }}
          onFilterKondisi={(k) => {
            setKondisiFilter((prev) => (prev === k ? "semua" : k));
            setTab("katalog");
            setMobileTab("main");
          }}
          onQuickReturn={(pv) => setKembaliTarget(pv)}
        />
      </OsisWorkspace>

      <InventarisDetailDialog
        item={detailItem}
        canManage={canManage}
        onClose={() => setDetailId(null)}
        onEdit={(item) => {
          setEditingBarang(item);
          setBarangSheetOpen(true);
        }}
        onDelete={(item) => setDeleteBarangTarget(item)}
        onPinjam={(item) => {
          setInitialPinjamBarangId(item.id);
          setPinjamSheetOpen(true);
        }}
        onKembali={(pv) => setKembaliTarget(pv)}
      />

      {canManage && !belumMigrasi && (
        <>
          <InventarisBarangSheet
            open={barangSheetOpen}
            onOpenChange={(open) => {
              setBarangSheetOpen(open);
              if (!open) setEditingBarang(null);
            }}
            userId={user?.id}
            editing={editingBarang}
            saving={saveBarangMutation.isPending}
            onSubmit={(payload, file) =>
              saveBarangMutation.mutate({
                payload,
                file,
                editing: editingBarang,
              })
            }
          />

          <InventarisPinjamSheet
            open={pinjamSheetOpen}
            onOpenChange={(open) => {
              setPinjamSheetOpen(open);
              if (!open) setInitialPinjamBarangId(null);
            }}
            userId={user?.id}
            availableBarang={availableBarang}
            initialBarangId={initialPinjamBarangId}
            saving={pinjamMutation.isPending}
            onSubmit={(payload, file) =>
              pinjamMutation.mutate({ payload, file })
            }
          />

          <InventarisKembaliSheet
            open={Boolean(kembaliTarget)}
            onOpenChange={(open) => {
              if (!open) setKembaliTarget(null);
            }}
            pinjam={kembaliTarget}
            saving={kembaliMutation.isPending}
            onSubmit={(payload, file) => {
              if (!kembaliTarget) return;
              kembaliMutation.mutate({ payload, file, pv: kembaliTarget });
            }}
          />

          <ConfirmDialog
            open={Boolean(deleteBarangTarget)}
            onOpenChange={(open) => {
              if (!open) setDeleteBarangTarget(null);
            }}
            title="Hapus Barang Inventaris?"
            description={
              deleteBarangTarget
                ? `Barang "${deleteBarangTarget.nama}" beserta riwayat peminjaman lamanya akan dihapus permanen.`
                : ""
            }
            confirmLabel="Ya, Hapus"
            loading={deleteBarangMutation.isPending}
            onConfirm={() => {
              if (deleteBarangTarget) {
                deleteBarangMutation.mutate(deleteBarangTarget);
              }
            }}
          />

          <ConfirmDialog
            open={Boolean(deletePinjamTarget)}
            onOpenChange={(open) => {
              if (!open) setDeletePinjamTarget(null);
            }}
            title="Hapus Riwayat Peminjaman?"
            description={
              deletePinjamTarget
                ? `Catatan peminjaman "${deletePinjamTarget.barangNama}" oleh ${deletePinjamTarget.peminjam_nama} akan dihapus permanen.`
                : ""
            }
            confirmLabel="Ya, Hapus"
            loading={deletePinjamMutation.isPending}
            onConfirm={() => {
              if (deletePinjamTarget) {
                deletePinjamMutation.mutate(deletePinjamTarget);
              }
            }}
          />

          <OsisFab
            actions={[
              {
                id: "pinjam",
                label: "Catat Peminjaman",
                icon: ArrowLeftRight,
                primary: true,
                disabled: availableBarang.length === 0,
                onClick: () => {
                  setInitialPinjamBarangId(null);
                  setPinjamSheetOpen(true);
                },
              },
              {
                id: "barang",
                label: "Tambah Barang",
                icon: Plus,
                onClick: () => {
                  setEditingBarang(null);
                  setBarangSheetOpen(true);
                },
              },
            ]}
          />
        </>
      )}
    </div>
  );
}

export default InventarisPage;
