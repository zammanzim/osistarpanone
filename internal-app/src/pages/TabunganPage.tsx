import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PiggyBank, Plus, RotateCcw, UserCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import { fetchAnggotaList } from "@/api/anggota";
import { formatRupiahInput, parseRupiahInput } from "@/api/keuangan";
import {
  createTabungan,
  deleteTabungan,
  fetchPeriodeList,
  fetchTabunganList,
  formatTabunganError,
  groupTabunganByPerson,
  isTabunganKeluar,
  toggleTabunganCek,
  updateTabungan,
  type TabunganPersonGroup,
  type TabunganRow,
  type TabunganRowWithTotal,
} from "@/api/tabungan";
import { fetchNamaSayaIdentities, normNama } from "@/api/uang-kas";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn, formatRupiah } from "@/lib/utils";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TabunganBookPanel } from "@/components/tabungan/TabunganBookPanel";
import { TabunganDetailDialog } from "@/components/tabungan/TabunganDetailDialog";
import { TabunganFormSheet } from "@/components/tabungan/TabunganFormSheet";
import { TabunganPrintReport } from "@/components/tabungan/TabunganPrintReport";
import {
  TabunganSaldoCard,
  TabunganSidebarSummary,
} from "@/components/tabungan/TabunganSidebarSummary";
import {
  buildPickerRosterByYear,
  computeFormSaldoInfo,
  computeTabunganPerBulan,
  computeTabunganStats,
  fmtTanggalPendek,
  hariIni,
  type SortMode,
  type StatusFilter,
  type TabunganFormState,
} from "@/components/tabungan/tabungan-helpers";

export function TabunganPage() {
  const queryClient = useQueryClient();
  const { user, angkatanAktif, isSimulasi, simulasi, bisa, butuh } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");

  const canManage = bisa("tabungan");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Non-manager default: hanya milik sendiri; pemegang hak: lihat semua
  const [hanyaSaya, setHanyaSaya] = React.useState<boolean>(() => !canManage);
  const prevScopeRef = React.useRef(`${user?.id ?? 0}:${canManage ? 1 : 0}`);
  React.useEffect(() => {
    const nextKey = `${user?.id ?? 0}:${canManage ? 1 : 0}`;
    if (prevScopeRef.current !== nextKey) {
      prevScopeRef.current = nextKey;
      setHanyaSaya(!canManage);
      setOrangFilter("");
    }
  }, [user?.id, canManage]);

  // Filters
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("");
  const [sortBy, setSortBy] = React.useState<SortMode>("nama");
  const [orangFilter, setOrangFilter] = React.useState("");

  // Accordion open state
  const [openGrups, setOpenGrups] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [pendingCekIds, setPendingCekIds] = React.useState<Set<number>>(
    () => new Set(),
  );

  // Modals
  const [detailRow, setDetailRow] = React.useState<TabunganRowWithTotal | null>(
    null,
  );
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingRow, setEditingRow] = React.useState<TabunganRow | null>(null);
  const [namaLocked, setNamaLocked] = React.useState(false);
  const [namaSearch, setNamaSearch] = React.useState("");
  const [form, setForm] = React.useState<TabunganFormState>({
    jenis: "masuk",
    nama: "",
    tanggal: hariIni(),
    nominalRaw: "",
  });
  const [deleteTarget, setDeleteTarget] = React.useState<TabunganRow | null>(
    null,
  );
  const [printGroup, setPrintGroup] =
    React.useState<TabunganPersonGroup | null>(null);

  // Queries
  const tabunganQuery = useQuery({
    queryKey: ["tabungan", "list", angkatanAktif],
    queryFn: () => fetchTabunganList(angkatanAktif),
  });

  const anggotaQuery = useQuery({
    queryKey: ["anggota", "tabungan", angkatanAktif],
    queryFn: () => fetchAnggotaList(angkatanAktif),
  });

  const periodeQuery = useQuery({
    queryKey: ["periode", "list"],
    queryFn: fetchPeriodeList,
  });

  const namaSayaQuery = useQuery({
    queryKey: [
      "tabungan",
      "nama-saya",
      user?.id,
      user?.username,
      isSimulasiUser ? "sim-user" : "real",
      angkatanAktif,
    ],
    queryFn: () =>
      fetchNamaSayaIdentities({
        userId: user!.id,
        userNama: user?.nama,
        userUsername: user?.username,
        angkatanId: angkatanAktif,
        isSimulasi: isSimulasiUser,
      }),
    enabled: Boolean(user?.id),
  });

  const rowsAll = tabunganQuery.data || [];

  const namaSayaSet = React.useMemo(() => {
    const s = new Set<string>(namaSayaQuery.data || []);
    const selfNorm = normNama(user?.nama);
    if (selfNorm) s.add(selfNorm);
    return s;
  }, [namaSayaQuery.data, user?.nama]);

  const milikSaya = React.useCallback(
    (nama: string | null | undefined) => {
      const k = normNama(nama);
      return Boolean(k && namaSayaSet.has(k));
    },
    [namaSayaSet],
  );

  // Active scope (respecting hanyaSaya toggle)
  const rowsLingkup = React.useMemo(() => {
    if (!hanyaSaya) return rowsAll;
    return rowsAll.filter((r) => milikSaya(r.nama));
  }, [rowsAll, hanyaSaya, milikSaya]);

  // Statistics from active scope (matching tabungan.js)
  const stats = React.useMemo(
    () => computeTabunganStats(rowsLingkup),
    [rowsLingkup],
  );

  const perBulan = React.useMemo(
    () => computeTabunganPerBulan(rowsLingkup),
    [rowsLingkup],
  );

  const maxBulanVal = React.useMemo(
    () => Math.max(...perBulan.map((b) => Math.max(b.masuk, b.keluar)), 1),
    [perBulan],
  );

  // All grouped persons in active scope (for left roster rail)
  const rosterGrups = React.useMemo(() => {
    const base = groupTabunganByPerson(rowsLingkup);
    return [...base].sort(
      (a, b) =>
        (milikSaya(b.nama) ? 1 : 0) - (milikSaya(a.nama) ? 1 : 0) ||
        a.nama.localeCompare(b.nama, "id"),
    );
  }, [rowsLingkup, milikSaya]);

  // Filtered + sorted person groups
  const filteredGrups = React.useMemo(() => {
    const query = normNama(q);
    const rowsFiltered = rowsLingkup.filter((r) => {
      const nm = normNama(r.nama);
      if (query && !nm.includes(query)) return false;
      if (orangFilter && nm !== orangFilter) return false;
      return true;
    });

    let list = groupTabunganByPerson(rowsFiltered);
    if (statusFilter === "belum") {
      list = list.filter((g) => g.belum > 0);
    } else if (statusFilter === "lunas") {
      list = list.filter((g) => g.rows.length > 0 && g.belum === 0);
    }

    if (sortBy === "saldo") {
      list.sort(
        (a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"),
      );
    } else if (sortBy === "belum") {
      list.sort(
        (a, b) => b.belum - a.belum || a.nama.localeCompare(b.nama, "id"),
      );
    } else {
      list.sort(
        (a, b) =>
          (milikSaya(b.nama) ? 1 : 0) - (milikSaya(a.nama) ? 1 : 0) ||
          a.nama.localeCompare(b.nama, "id"),
      );
    }

    return list;
  }, [rowsLingkup, q, orangFilter, statusFilter, sortBy, milikSaya]);

  // User biasa cuma lihat tabungan sendiri -> otomatis terbuka langsung tanpa perlu klik
  const autoOpenedScopeRef = React.useRef("");
  React.useEffect(() => {
    if (!hanyaSaya) {
      autoOpenedScopeRef.current = "";
      return;
    }
    if (filteredGrups.length === 0) return;
    const scopeKey = `${user?.id ?? 0}:${angkatanAktif ?? 0}:self`;
    if (autoOpenedScopeRef.current === scopeKey) return;
    autoOpenedScopeRef.current = scopeKey;
    setOpenGrups((prev) => {
      const next = new Set(prev);
      for (const g of filteredGrups) next.add(g.kunci);
      return next;
    });
  }, [hanyaSaya, filteredGrups, user?.id, angkatanAktif]);

  const hasFilters = Boolean(
    q.trim() || statusFilter || orangFilter || sortBy !== "nama",
  );

  // Member picker roster (active periode years, fallback latest year, grouped by year)
  const pickerRosterByYear = React.useMemo(
    () => buildPickerRosterByYear(anggotaQuery.data, periodeQuery.data, namaSearch),
    [anggotaQuery.data, periodeQuery.data, namaSearch],
  );

  function resetFilters() {
    setQ("");
    setStatusFilter("");
    setOrangFilter("");
    setSortBy("nama");
  }

  function toggleCardOpen(kunci: string) {
    setOpenGrups((prev) => {
      const next = new Set(prev);
      if (next.has(kunci)) next.delete(kunci);
      else next.add(kunci);
      return next;
    });
  }

  function toggleLingkup() {
    setHanyaSaya((prev) => !prev);
    setOrangFilter("");
  }

  // ============ FORMS & MUTATIONS ============

  function openCreateForm(prefillNama?: string) {
    if (!butuh("tabungan")) return;
    setEditingRow(null);
    setNamaLocked(Boolean(prefillNama));
    setNamaSearch("");
    setForm({
      jenis: "masuk",
      nama: prefillNama || "",
      tanggal: hariIni(),
      nominalRaw: "",
    });
    setFormOpen(true);
  }

  function openEditForm(row: TabunganRow) {
    if (!butuh("tabungan")) return;
    setEditingRow(row);
    setNamaLocked(false);
    setNamaSearch("");
    setForm({
      jenis: row.jenis === "keluar" ? "keluar" : "masuk",
      nama: row.nama || "",
      tanggal: row.tanggal ? row.tanggal.slice(0, 10) : hariIni(),
      nominalRaw: formatRupiahInput(row.nominal),
    });
    setDetailRow(null);
    setFormOpen(true);
  }

  const tabunganDraft = useFormDraft({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "tabungan",
          editingRow ? `edit:${editingRow.id}` : "create",
        )
      : null,
    active: formOpen,
    data: form,
    isDirty: (d) => {
      if (editingRow) {
        return (
          d.jenis !== (editingRow.jenis === "keluar" ? "keluar" : "masuk") ||
          d.nama !== (editingRow.nama || "") ||
          d.tanggal !== (editingRow.tanggal ? editingRow.tanggal.slice(0, 10) : hariIni()) ||
          d.nominalRaw !== formatRupiahInput(editingRow.nominal)
        );
      }
      return Boolean(d.nama.trim() || d.nominalRaw.trim());
    },
    onRestoreData: (saved) => setForm(saved),
  });

  function discardTabunganDraft() {
    tabunganDraft.clearDraft();
    if (editingRow) {
      setForm({
        jenis: editingRow.jenis === "keluar" ? "keluar" : "masuk",
        nama: editingRow.nama || "",
        tanggal: editingRow.tanggal ? editingRow.tanggal.slice(0, 10) : hariIni(),
        nominalRaw: formatRupiahInput(editingRow.nominal),
      });
    } else {
      setNamaLocked(false);
      setForm({
        jenis: "masuk",
        nama: "",
        tanggal: hariIni(),
        nominalRaw: "",
      });
    }
    toast.info("Draft tabungan dibuang.");
  }

  const formSaldoInfo = React.useMemo(
    () => computeFormSaldoInfo(rowsAll, form, editingRow),
    [rowsAll, form, editingRow],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("tabungan")) throw new Error("Tidak punya akses.");

      const nama = form.nama.trim();
      const nominal = parseRupiahInput(form.nominalRaw);
      if (!nama) throw new Error("Pilih nama penabung dari daftar.");
      if (!form.tanggal) throw new Error("Tanggal wajib diisi.");
      if (nominal <= 0) throw new Error("Nominal harus lebih dari 0.");
      if (formSaldoInfo.saldoSetelah < 0) {
        throw new Error(
          `Saldo ${nama} tidak mencukupi (tersedia ${formatRupiah(Math.max(0, formSaldoInfo.saldoTanpaEdit))}).`,
        );
      }
      if (formSaldoInfo.saldoAsalSetelah < 0) {
        throw new Error(
          `Tidak bisa memindahkan setoran dari ${editingRow?.nama || "penabung asal"} karena saldonya akan menjadi minus.`,
        );
      }

      if (editingRow) {
        await updateTabungan({
          userId: user.id,
          id: editingRow.id,
          nama,
          tanggal: form.tanggal,
          nominal,
          jenis: form.jenis,
        });
        return { isEdit: true, nama, nominal, jenis: form.jenis };
      }

      await createTabungan({
        userId: user.id,
        nama,
        tanggal: form.tanggal,
        nominal,
        jenis: form.jenis,
        angkatanId: angkatanAktif,
      });
      return { isEdit: false, nama, nominal, jenis: form.jenis };
    },
    onSuccess: ({ isEdit, nama, nominal, jenis }) => {
      void queryClient.invalidateQueries({ queryKey: ["tabungan"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "simpan_tabungan",
        "Tabungan",
        `${isEdit ? "edit " : ""}${nama} ${formatRupiah(nominal)}`,
        user,
      );
      toast.success(
        isEdit
          ? "Setoran diperbarui!"
          : jenis === "keluar"
            ? "Penarikan tersimpan!"
            : "Setoran tersimpan!",
      );
      setOpenGrups((prev) => new Set(prev).add(normNama(nama)));
      tabunganDraft.clearDraft();
      setFormOpen(false);
      setEditingRow(null);
    },
    onError: (err) => {
      toast.error(formatTabunganError(err));
    },
  });

  const toggleCekMutation = useMutation({
    mutationFn: async (params: { row: TabunganRow; nextCek: boolean }) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await toggleTabunganCek({
        userId: user.id,
        id: params.row.id,
        cek: params.nextCek,
      });
      return params;
    },
    onMutate: async ({ row, nextCek }) => {
      setPendingCekIds((prev) => new Set(prev).add(row.id));
      const key = ["tabungan", "list", angkatanAktif];
      await queryClient.cancelQueries({ queryKey: key });
      const prevRows = queryClient.getQueryData<TabunganRow[]>(key);
      if (prevRows) {
        queryClient.setQueryData<TabunganRow[]>(
          key,
          prevRows.map((r) => (r.id === row.id ? { ...r, cek: nextCek } : r)),
        );
      }
      setDetailRow((cur) =>
        cur && cur.id === row.id ? { ...cur, cek: nextCek } : cur,
      );
      return { prevRows, key };
    },
    onSuccess: ({ row, nextCek }) => {
      void aktivitasCatat(
        "cek_tabungan",
        "Tabungan",
        `${nextCek ? "✓ " : "batal "}${row.nama}`,
        user,
      );
      toast.success(
        nextCek ? "Ditandai sudah diceklis." : "Ceklis dibatalkan.",
      );
    },
    onError: (err, { row }, ctx) => {
      if (ctx?.prevRows) {
        queryClient.setQueryData(ctx.key, ctx.prevRows);
      }
      setDetailRow((cur) =>
        cur && cur.id === row.id ? { ...cur, cek: row.cek } : cur,
      );
      const msg = formatTabunganError(err);
      toast.error(
        /tidak punya kendali|ERR_NO_AUTH/i.test(msg)
          ? "Kamu cuma bisa ceklis tabungan sendiri."
          : msg,
      );
    },
    onSettled: (_data, _err, { row }) => {
      setPendingCekIds((prev) => {
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["tabungan"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  function handleToggleCek(row: TabunganRow) {
    if (!(canManage || milikSaya(row.nama))) {
      toast.error("Kamu cuma bisa ceklis tabungan sendiri.");
      return;
    }
    if (pendingCekIds.has(row.id)) return;
    toggleCekMutation.mutate({ row, nextCek: !row.cek });
  }

  const deleteMutation = useMutation({
    mutationFn: async (row: TabunganRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteTabungan({ userId: user.id, id: row.id });
      return row;
    },
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: ["tabungan"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "hapus_tabungan",
        "Tabungan",
        `${row.nama} ${formatRupiah(row.nominal)}`,
        user,
      );
      toast.success("Transaksi tabungan dihapus.");
      setDeleteTarget(null);
      if (detailRow?.id === row.id) setDetailRow(null);
    },
    onError: (err) => {
      toast.error(formatTabunganError(err));
    },
  });

  function handlePrintGroup(g: TabunganPersonGroup) {
    setPrintGroup(g);
    const oldTitle = document.title;
    const safeName =
      g.nama
        .replace(/[^\w\- ]+/g, "")
        .trim()
        .replace(/\s+/g, "-") || "tabungan";
    document.title = `Tabungan-${safeName}`;
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.title = oldTitle;
      }, 500);
    }, 60);
  }

  const showLingkupToggle = !canManage && rowsAll.length > 0;

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <OsisHero
        icon={PiggyBank}
        iconTone="yellow"
        kicker="BENDAHARA OSIS"
        title="TABUNGAN PENGURUS"
        subtitle="Data setoran dan penarikan tabungan setiap pengurus, dilengkapi dengan pembaruan saldo secara otomatis serta pengecekan untuk memastikan setiap transaksi tercatat dengan baik."
      />

      <OsisFab
        actions={[
          {
            id: "catat-tabungan",
            label: "Catat Tabungan",
            icon: Plus,
            primary: true,
            hidden: !canManage,
            onClick: () => openCreateForm(),
          },
          {
            id: "toggle-lingkup-tabungan",
            label: hanyaSaya ? "Semua Pengurus" : "Hanya Milik Saya",
            icon: hanyaSaya ? Users : UserCheck,
            hidden: !showLingkupToggle,
            onClick: toggleLingkup,
          },
        ]}
      />

      {/* Workspace 2-Kolom 70% Kiri (Buku Tabungan) / 30% Kanan (Saldo, Stat & Daftar Penabung) */}
      <OsisWorkspace
        mainLabel="Buku Tabungan"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <TabunganSidebarSummary
          stats={stats}
          hanyaSaya={hanyaSaya}
          rowsLingkupCount={rowsLingkup.length}
          statusFilter={statusFilter}
          orangFilter={orangFilter}
          rosterGrups={rosterGrups}
          perBulan={perBulan}
          maxBulanVal={maxBulanVal}
          milikSaya={milikSaya}
          onToggleStatusFilter={(next) => {
            setStatusFilter((prev) => (prev === next ? "" : next));
            setMobileTab("main");
          }}
          onSelectOrang={(kunci) => {
            const next = orangFilter === kunci ? "" : kunci;
            setOrangFilter(next);
            if (next) {
              setOpenGrups((prev) => new Set(prev).add(next));
            }
            setMobileTab("main");
          }}
        />

        {/* Kiri 70%: Buku Tabungan Pengurus */}
        <section className="osis-main">
          <div className="min-[960px]:hidden">
            <TabunganSaldoCard
              stats={stats}
              hanyaSaya={hanyaSaya}
              rowsLingkupCount={rowsLingkup.length}
            />
          </div>

          {/* Top-Nav Integrated Search & Filter Drawer */}
          <OsisSearchBar
            value={q}
            onChange={setQ}
            placeholder="Cari nama penabung..."
            filterTitle="Filter & Urutkan"
            activeFilterCount={
              (statusFilter ? 1 : 0) +
              (orangFilter ? 1 : 0) +
              (sortBy !== "nama" ? 1 : 0)
            }
            showReset={hasFilters}
            onReset={resetFilters}
          >
            <div className="osis-sb-field full-row">
              <label>Status Ceklis</label>
              <div className="osis-sb-pills">
                {(
                  [
                    { key: "", label: "Semua" },
                    { key: "belum", label: "Belum Ceklis" },
                    { key: "lunas", label: "Lunas" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.key || "all"}
                    type="button"
                    className={cn(
                      "osis-sb-pill",
                      statusFilter === st.key && "on",
                    )}
                    aria-pressed={statusFilter === st.key}
                    onClick={() => setStatusFilter(st.key)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="osis-sb-field grow">
              <label htmlFor="tbFilterSort">Urutkan</label>
              <OsisDropdown
                id="tbFilterSort"
                size="sm"
                value={sortBy}
                onChange={(val) => setSortBy(val as SortMode)}
                options={[
                  { value: "nama", label: "Nama A–Z" },
                  { value: "saldo", label: "Saldo Tertinggi" },
                  { value: "belum", label: "Belum Ceklis Terbanyak" },
                ]}
              />
            </div>
          </OsisSearchBar>

          {/* Compact Status Chips + Counter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "", label: "Semua" },
                  { key: "belum", label: "Belum Ceklis" },
                  { key: "lunas", label: "Terverifikasi ✓" },
                ] as const
              ).map((st) => (
                <button
                  key={st.key || "all"}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className="cursor-pointer"
                >
                  <Badge
                    variant={
                      statusFilter === st.key
                        ? st.key === "lunas"
                          ? "green"
                          : st.key === "belum"
                            ? "default"
                            : "dark"
                        : "outline"
                    }
                  >
                    {st.label}
                  </Badge>
                </button>
              ))}

              {orangFilter && (
                <Badge
                  variant="yellow"
                  className="cursor-pointer"
                  onClick={() => setOrangFilter("")}
                >
                  Fokus: {orangFilter} <X className="h-3 w-3" />
                </Badge>
              )}

              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-6 px-2 text-xs text-[var(--red)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </Button>
              )}
            </div>

            <span className="tabular text-xs font-extrabold text-[var(--gray)]">
              {filteredGrups.length} penabung ·{" "}
              {filteredGrups.reduce((a, g) => a + g.rows.length, 0)} setoran
            </span>
          </div>

          {/* Person Cards Panel */}
          <TabunganBookPanel
            isLoading={tabunganQuery.isLoading}
            hasError={Boolean(tabunganQuery.error)}
            rowsAllCount={rowsAll.length}
            filteredGrups={filteredGrups}
            hanyaSaya={hanyaSaya}
            hasFilters={hasFilters}
            showLingkupToggle={showLingkupToggle}
            canManage={canManage}
            openGrups={openGrups}
            pendingCekIds={pendingCekIds}
            milikSaya={milikSaya}
            onResetFilters={resetFilters}
            onToggleLingkup={toggleLingkup}
            onToggleCardOpen={toggleCardOpen}
            onPrintGroup={handlePrintGroup}
            onSelectDetail={setDetailRow}
            onToggleCek={handleToggleCek}
            onOpenCreate={openCreateForm}
            onOpenEdit={openEditForm}
            onRequestDelete={setDeleteTarget}
          />
        </section>
      </OsisWorkspace>

      {/* Transaction Detail Modal */}
      <TabunganDetailDialog
        detailRow={detailRow}
        canManage={canManage}
        pendingCekIds={pendingCekIds}
        milikSaya={milikSaya}
        onClose={() => setDetailRow(null)}
        onToggleCek={handleToggleCek}
        onEdit={openEditForm}
        onRequestDelete={setDeleteTarget}
      />

      {/* Add / Edit Form Bottom Sheet */}
      <TabunganFormSheet
        open={formOpen}
        editingRow={editingRow}
        form={form}
        setForm={setForm}
        namaLocked={namaLocked}
        onUnlockNama={() => setNamaLocked(false)}
        namaSearch={namaSearch}
        onNamaSearchChange={setNamaSearch}
        anggotaLoading={anggotaQuery.isLoading}
        pickerRosterByYear={pickerRosterByYear}
        formSaldoInfo={formSaldoInfo}
        isSaving={saveMutation.isPending}
        onClose={() => {
          setFormOpen(false);
          setEditingRow(null);
        }}
        onSubmit={() => saveMutation.mutate()}
        draftRestored={tabunganDraft.restored}
        draftSavedAt={tabunganDraft.savedAt}
        onDiscardDraft={discardTabunganDraft}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Transaksi Tabungan?"
        description={
          deleteTarget
            ? `Hapus ${isTabunganKeluar(deleteTarget) ? "penarikan" : "setoran"} ${deleteTarget.nama} (${fmtTanggalPendek(deleteTarget.tanggal)}, ${formatRupiah(deleteTarget.nominal)})?`
            : ""
        }
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />

      {/* Hidden Printable Per-Person Statement */}
      <TabunganPrintReport printGroup={printGroup} />
    </div>
  );
}
