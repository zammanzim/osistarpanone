import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Printer, RotateCcw, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { fetchSekbidList } from "@/api/kalender";
import {
  KAT_KELUAR,
  KAT_MASUK,
  deleteKasWithBukti,
  fetchKasRingkas,
  fetchSemuaKas,
  formatKasError,
  formatRupiahInput,
  gabungBlokUangKas,
  isKasUkGroup,
  parseRupiahInput,
  saveKasWithBukti,
  seninDariKas,
  type KasDisplayItem,
  type KasJenis,
  type KasRow,
  type KasScope,
} from "@/api/keuangan";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { getFoto } from "@/lib/r2";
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
import { KeuanganDetailDialog } from "@/components/keuangan/KeuanganDetailDialog";
import { KeuanganFormSheet } from "@/components/keuangan/KeuanganFormSheet";
import { KeuanganLedgerPanel } from "@/components/keuangan/KeuanganLedgerPanel";
import { KeuanganPrintReport } from "@/components/keuangan/KeuanganPrintReport";
import {
  KeuanganSaldoCard,
  KeuanganSidebarSummary,
} from "@/components/keuangan/KeuanganSidebarSummary";
import {
  hariIni,
  type KasFormState,
  type KategoriSummaryItem,
  type KeuanganKpi,
  type SortMode,
} from "@/components/keuangan/keuangan-helpers";

export function KeuanganPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, angkatanAktif, angkatanAktifObj, bisa, butuh } = useAuth();

  const canManage = bisa("keuangan");

  // Filters
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [jenisFilter, setJenisFilter] = React.useState<"" | KasJenis>("");
  const [kategoriFilter, setKategoriFilter] = React.useState("");
  const [divisiFilter, setDivisiFilter] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [periodeFilter, setPeriodeFilter] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortMode>("baru");

  // Modals
  const [detailItem, setDetailItem] = React.useState<KasDisplayItem | null>(
    null,
  );
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<KasRow | null>(null);
  const [form, setForm] = React.useState<KasFormState>({
    jenis: "keluar",
    tanggal: hariIni(),
    nominalRaw: "",
    keterangan: "",
    kategori: KAT_KELUAR[0],
    divisi: "",
    pic: "",
    catatan: "",
  });
  const [existingBukti, setExistingBukti] = React.useState("");
  const [removeBukti, setRemoveBukti] = React.useState(false);
  const [stagedFile, setStagedFile] = React.useState<File | null>(null);
  const [stagedPreview, setStagedPreview] = React.useState<string | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<KasRow | null>(null);

  // Debounce search
  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Cleanup staged object URL
  React.useEffect(() => {
    return () => {
      if (stagedPreview) URL.revokeObjectURL(stagedPreview);
    };
  }, [stagedPreview]);

  const scope = React.useMemo<KasScope>(
    () => ({
      tahun: periodeFilter || undefined,
      jenis: jenisFilter || undefined,
      kategori: kategoriFilter || undefined,
      divisi: divisiFilter || undefined,
      q: debouncedQ || undefined,
      angkatanId: angkatanAktif,
    }),
    [
      periodeFilter,
      jenisFilter,
      kategoriFilter,
      divisiFilter,
      debouncedQ,
      angkatanAktif,
    ],
  );

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const kasQuery = useQuery({
    queryKey: ["kas", "list", scope],
    queryFn: () => fetchSemuaKas(scope),
  });

  const ringkasQuery = useQuery({
    queryKey: ["kas", "ringkas", user?.id, scope],
    queryFn: () => fetchKasRingkas({ userId: user!.id, scope }),
    enabled: Boolean(user?.id),
  });

  const divisiOptions = React.useMemo(() => {
    const sekbidNames = [
      ...new Set(
        (sekbidQuery.data || [])
          .map((s) => String(s.nama || "").trim())
          .filter(Boolean),
      ),
    ];
    return ["BPH", "Umum", ...sekbidNames];
  }, [sekbidQuery.data]);

  const rows = kasQuery.data || [];
  const ringkas = ringkasQuery.data || null;

  const groupedDisplay = React.useMemo(() => {
    const items = gabungBlokUangKas(rows);
    const list = [...items];
    if (sortBy === "lama") {
      list.sort((a, b) =>
        String(a.tanggal || "").localeCompare(String(b.tanggal || "")),
      );
    } else if (sortBy === "terbesar") {
      list.sort((a, b) => (Number(b.nominal) || 0) - (Number(a.nominal) || 0));
    } else if (sortBy === "terkecil") {
      list.sort((a, b) => (Number(a.nominal) || 0) - (Number(b.nominal) || 0));
    } else {
      list.sort((a, b) =>
        String(b.tanggal || "").localeCompare(String(a.tanggal || "")),
      );
    }
    return list;
  }, [rows, sortBy]);

  const tahunOptions = React.useMemo(() => {
    if (ringkas?.tahuns && ringkas.tahuns.length > 0) return ringkas.tahuns;
    const set = new Set<string>();
    for (const r of rows) {
      const y = String(r.tanggal || "").slice(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    }
    return [...set].sort().reverse();
  }, [ringkas, rows]);

  const kategoriOptions = React.useMemo(() => {
    const set = new Set<string>([
      ...KAT_MASUK,
      ...KAT_KELUAR,
      ...(ringkas?.kategoris || []),
    ]);
    for (const r of rows) {
      if (r.kategori) set.add(r.kategori);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "id"));
  }, [ringkas, rows]);

  const kpi = React.useMemo<KeuanganKpi>(() => {
    const localMasuk = groupedDisplay
      .filter((t) => t.jenis === "masuk")
      .reduce((acc, t) => acc + (Number(t.nominal) || 0), 0);
    const localKeluar = groupedDisplay
      .filter((t) => t.jenis === "keluar")
      .reduce((acc, t) => acc + (Number(t.nominal) || 0), 0);

    const masuk = ringkas ? ringkas.masuk : localMasuk;
    const keluar = ringkas ? ringkas.keluar : localKeluar;
    const saldo = masuk - keluar;
    const totalTrans = ringkas ? ringkas.n : groupedDisplay.length;
    const nBlokKas = groupedDisplay.filter((t) => isKasUkGroup(t)).length;
    const nNota = rows.filter((t) => Boolean(t.bukti_path)).length;
    const totalFlow = masuk + keluar;
    const pctIn = totalFlow > 0 ? Math.round((masuk / totalFlow) * 100) : 50;
    const pctOut = totalFlow > 0 ? 100 - pctIn : 50;
    const rasioKeluar =
      masuk > 0 ? Math.round((keluar / masuk) * 100) : keluar > 0 ? 100 : 0;

    return {
      masuk,
      keluar,
      saldo,
      totalTrans,
      nBlokKas,
      nNota,
      totalFlow,
      pctIn,
      pctOut,
      rasioKeluar,
    };
  }, [ringkas, groupedDisplay, rows]);

  const perBulan = React.useMemo(() => {
    if (ringkas?.per_bulan && ringkas.per_bulan.length > 0) {
      return ringkas.per_bulan;
    }
    const map = new Map<
      string,
      {
        ym: string;
        masuk: number;
        keluar: number;
        nManual: number;
        ukWeeks: Set<string>;
      }
    >();
    for (const r of rows) {
      const ym = String(r.tanggal || "").slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) continue;
      let b = map.get(ym);
      if (!b) {
        b = { ym, masuk: 0, keluar: 0, nManual: 0, ukWeeks: new Set() };
        map.set(ym, b);
      }
      if (r.uang_kas_setoran_id) {
        const wk = seninDariKas(r.tanggal) || String(r.tanggal || "");
        if (wk) b.ukWeeks.add(wk);
      } else {
        b.nManual += 1;
      }
      if (r.jenis === "masuk") b.masuk += Number(r.nominal) || 0;
      else b.keluar += Number(r.nominal) || 0;
    }
    return [...map.values()]
      .map((b) => ({
        ym: b.ym,
        masuk: b.masuk,
        keluar: b.keluar,
        n: b.nManual + b.ukWeeks.size,
      }))
      .sort((a, b) => b.ym.localeCompare(a.ym))
      .slice(0, 6);
  }, [ringkas, rows]);

  const kategoriBreakdown = React.useMemo<KategoriSummaryItem[]>(() => {
    const map = new Map<
      string,
      { name: string; masuk: number; keluar: number; n: number }
    >();
    for (const t of groupedDisplay) {
      const k = t.kategori || "Lainnya";
      let entry = map.get(k);
      if (!entry) {
        entry = { name: k, masuk: 0, keluar: 0, n: 0 };
        map.set(k, entry);
      }
      entry.n += 1;
      if (t.jenis === "masuk") entry.masuk += Number(t.nominal) || 0;
      else entry.keluar += Number(t.nominal) || 0;
    }
    return [...map.values()]
      .map((x) => ({
        ...x,
        total: x.masuk + x.keluar,
        dom: (x.masuk >= x.keluar ? "masuk" : "keluar") as KasJenis,
      }))
      .sort((a, b) => b.total - a.total);
  }, [groupedDisplay]);

  const maxKatTotal = Math.max(...kategoriBreakdown.map((k) => k.total), 1);
  const maxBulanVal = Math.max(
    ...perBulan.map((b) => Math.max(b.masuk, b.keluar)),
    1,
  );

  const hasFilters = Boolean(
    searchInput.trim() ||
      jenisFilter ||
      kategoriFilter ||
      divisiFilter ||
      periodeFilter ||
      sortBy !== "baru",
  );

  function resetFilters() {
    setSearchInput("");
    setDebouncedQ("");
    setJenisFilter("");
    setKategoriFilter("");
    setDivisiFilter("");
    setPeriodeFilter("");
    setSortBy("baru");
  }

  function handleSelectFile(file: File | null | undefined) {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      toast.error("Bukti harus berupa file gambar (JPG/PNG/WebP).");
      return;
    }
    if (stagedPreview) URL.revokeObjectURL(stagedPreview);
    setStagedFile(file);
    setStagedPreview(URL.createObjectURL(file));
    setRemoveBukti(false);
  }

  const kasFiles = React.useMemo(
    () => (stagedFile ? [stagedFile] : []),
    [stagedFile],
  );
  const kasDraftData = React.useMemo(
    () => ({ form, removeBukti }),
    [form, removeBukti],
  );
  const kasDraft = useFormDraft<{
    form: KasFormState;
    removeBukti: boolean;
  }>({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "keuangan",
          editingItem ? `edit:${editingItem.id}` : "create",
        )
      : null,
    active: formOpen,
    data: kasDraftData,
    files: kasFiles,
    isDirty: (d, fs) => {
      if (fs.length > 0 || d.removeBukti) return true;
      if (editingItem) {
        const origJenis: KasJenis = editingItem.jenis === "masuk" ? "masuk" : "keluar";
        return (
          d.form.jenis !== origJenis ||
          d.form.tanggal !== (editingItem.tanggal ? editingItem.tanggal.slice(0, 10) : hariIni()) ||
          d.form.nominalRaw !== formatRupiahInput(editingItem.nominal) ||
          d.form.keterangan !== (editingItem.keterangan || "") ||
          d.form.kategori !== (editingItem.kategori || "Lainnya") ||
          d.form.divisi !== (editingItem.divisi || "") ||
          d.form.pic !== (editingItem.pic || "") ||
          d.form.catatan !== (editingItem.catatan || "")
        );
      }
      return Boolean(
        d.form.nominalRaw.trim() ||
          d.form.keterangan.trim() ||
          d.form.divisi.trim() ||
          d.form.pic.trim() ||
          d.form.catatan.trim(),
      );
    },
    onRestoreData: (saved) => {
      if (saved?.form) setForm(saved.form);
      if (typeof saved?.removeBukti === "boolean") {
        setRemoveBukti(saved.removeBukti);
      }
    },
    onRestoreFiles: (savedFiles) => {
      if (savedFiles[0]) handleSelectFile(savedFiles[0]);
    },
  });

  function discardKasDraft() {
    kasDraft.clearDraft();
    if (stagedPreview) URL.revokeObjectURL(stagedPreview);
    setStagedFile(null);
    setStagedPreview(null);
    setRemoveBukti(false);
    if (editingItem) {
      const jenis: KasJenis = editingItem.jenis === "masuk" ? "masuk" : "keluar";
      setExistingBukti(editingItem.bukti_path || "");
      setForm({
        jenis,
        tanggal: editingItem.tanggal ? editingItem.tanggal.slice(0, 10) : hariIni(),
        nominalRaw: formatRupiahInput(editingItem.nominal),
        keterangan: editingItem.keterangan || "",
        kategori: editingItem.kategori || "Lainnya",
        divisi: editingItem.divisi || "",
        pic: editingItem.pic || "",
        catatan: editingItem.catatan || "",
      });
    } else {
      setExistingBukti("");
      setForm({
        jenis: "keluar",
        tanggal: hariIni(),
        nominalRaw: "",
        keterangan: "",
        kategori: KAT_KELUAR[0],
        divisi: "",
        pic: "",
        catatan: "",
      });
    }
    toast.info("Draft transaksi dibuang.");
  }

  function closeForm() {
    if (stagedPreview) URL.revokeObjectURL(stagedPreview);
    setStagedFile(null);
    setStagedPreview(null);
    setExistingBukti("");
    setRemoveBukti(false);
    setEditingItem(null);
    setUploadPct(null);
    setDragOver(false);
    setFormOpen(false);
  }

  function openCreateForm() {
    if (!butuh("keuangan")) return;
    setEditingItem(null);
    setExistingBukti("");
    setRemoveBukti(false);
    if (stagedPreview) URL.revokeObjectURL(stagedPreview);
    setStagedFile(null);
    setStagedPreview(null);
    setUploadPct(null);
    setForm({
      jenis: "keluar",
      tanggal: hariIni(),
      nominalRaw: "",
      keterangan: "",
      kategori: KAT_KELUAR[0],
      divisi: "",
      pic: "",
      catatan: "",
    });
    setFormOpen(true);
  }

  function openEditForm(item: KasRow) {
    if (!butuh("keuangan")) return;
    if (item.uang_kas_setoran_id) {
      toast.info(
        "Transaksi ini disinkron dari Uang Kas — edit lewat halaman Uang Kas.",
      );
      return;
    }
    const jenis: KasJenis = item.jenis === "masuk" ? "masuk" : "keluar";
    setEditingItem(item);
    setExistingBukti(item.bukti_path || "");
    setRemoveBukti(false);
    if (stagedPreview) URL.revokeObjectURL(stagedPreview);
    setStagedFile(null);
    setStagedPreview(null);
    setUploadPct(null);
    setForm({
      jenis,
      tanggal: item.tanggal ? item.tanggal.slice(0, 10) : hariIni(),
      nominalRaw: formatRupiahInput(item.nominal),
      keterangan: item.keterangan || "",
      kategori: item.kategori || "Lainnya",
      divisi: item.divisi || "",
      pic: item.pic || "",
      catatan: item.catatan || "",
    });
    setDetailItem(null);
    setFormOpen(true);
  }

  function handleJenisChange(next: KasJenis) {
    const list: readonly string[] = next === "masuk" ? KAT_MASUK : KAT_KELUAR;
    setForm((prev) => ({
      ...prev,
      jenis: next,
      kategori: list.includes(prev.kategori) ? prev.kategori : list[0],
    }));
  }

  const formKategoriList = React.useMemo(() => {
    const base: string[] =
      form.jenis === "masuk" ? [...KAT_MASUK] : [...KAT_KELUAR];
    if (form.kategori && !base.includes(form.kategori)) {
      base.push(form.kategori);
    }
    return base;
  }, [form.jenis, form.kategori]);

  const formDivisiList = React.useMemo(() => {
    const base = [...divisiOptions];
    if (form.divisi && !base.includes(form.divisi)) {
      base.push(form.divisi);
    }
    return base;
  }, [divisiOptions, form.divisi]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("keuangan")) throw new Error("Tidak punya akses.");

      const nominal = parseRupiahInput(form.nominalRaw);
      if (!form.tanggal) throw new Error("Tanggal wajib diisi.");
      if (!form.keterangan.trim()) throw new Error("Keterangan wajib diisi.");
      if (nominal <= 0) throw new Error("Nominal harus lebih dari 0.");

      return await saveKasWithBukti({
        userId: user.id,
        id: editingItem?.id ?? null,
        angkatanId: angkatanAktif,
        form: {
          jenis: form.jenis,
          tanggal: form.tanggal,
          keterangan: form.keterangan.trim(),
          kategori: form.kategori || "Lainnya",
          nominal,
          divisi: form.divisi,
          pic: form.pic,
          proker_id: editingItem?.proker_id ?? null,
          agenda_id: editingItem?.agenda_id ?? null,
          catatan: form.catatan,
        },
        existingBukti,
        removeBukti,
        newFile: stagedFile,
        onUploadProgress: (pct) => setUploadPct(pct),
      });
    },
    onSuccess: () => {
      const nom = parseRupiahInput(form.nominalRaw);
      void queryClient.invalidateQueries({ queryKey: ["kas"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "simpan_keuangan",
        "Keuangan",
        editingItem
          ? `edit ${form.keterangan.slice(0, 60)}`
          : `${form.keterangan.slice(0, 60)} ${formatRupiah(nom)}`,
        user,
      );
      toast.success(
        editingItem
          ? "Transaksi diperbarui! Saldo otomatis update."
          : "Transaksi tersimpan! Saldo otomatis update.",
      );
      kasDraft.clearDraft();
      closeForm();
    },
    onError: (err) => {
      setUploadPct(null);
      toast.error(formatKasError(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: KasRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteKasWithBukti({ userId: user.id, item });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["kas"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "hapus_keuangan",
        "Keuangan",
        String(item.keterangan || "").slice(0, 60),
        user,
      );
      toast.success("Transaksi dihapus, saldo diperbarui.");
      setDeleteTarget(null);
      if (
        detailItem &&
        !isKasUkGroup(detailItem) &&
        detailItem.id === item.id
      ) {
        setDetailItem(null);
      }
    },
    onError: (err) => {
      toast.error(formatKasError(err));
    },
  });

  function handlePrintReport() {
    const oldTitle = document.title;
    document.title = `Laporan-Keuangan-${periodeFilter || "semua"}`;
    window.print();
    window.setTimeout(() => {
      document.title = oldTitle;
    }, 500);
  }

  function handleDownloadBukti(item: KasRow) {
    if (!item.bukti_path) return;
    const a = document.createElement("a");
    a.href = getFoto(item.bukti_path);
    a.download = `bukti-${String(item.keterangan || "transaksi").slice(0, 40)}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const previewBuktiSrc = stagedPreview
    ? stagedPreview
    : !removeBukti && existingBukti
      ? getFoto(existingBukti)
      : "";

  return (
    <div className="space-y-5">
      <OsisHero
        icon={Wallet}
        iconTone="yellow"
        kicker="BENDAHARA OSIS"
        title="KAS & KEUANGAN OSIS"
        subtitle="Catatan seluruh pemasukan dan pengeluaran kas OSIS, dilengkapi dengan bukti transaksi serta terhubung secara otomatis dengan data uang kas mingguan."
      />

      <OsisFab
        actions={[
          {
            id: "add-kas",
            label: "Tambah Transaksi",
            icon: Plus,
            primary: true,
            hidden: !canManage,
            onClick: openCreateForm,
          },
          {
            id: "print-kas",
            label: "Cetak Laporan",
            icon: Printer,
            disabled: kasQuery.isLoading,
            onClick: handlePrintReport,
          },
        ]}
      />

      <OsisWorkspace
        mainLabel="Buku Kas"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <KeuanganSidebarSummary
          kpi={kpi}
          periodeFilter={periodeFilter}
          jenisFilter={jenisFilter}
          kategoriFilter={kategoriFilter}
          groupedDisplayCount={groupedDisplay.length}
          totalRowsCount={rows.length}
          kategoriBreakdown={kategoriBreakdown}
          maxKatTotal={maxKatTotal}
          perBulan={perBulan}
          maxBulanVal={maxBulanVal}
          onToggleJenis={(jenis) => {
            setJenisFilter((prev) => (prev === jenis ? "" : jenis));
            setMobileTab("main");
          }}
          onToggleKategori={(kat) => {
            setKategoriFilter((prev) => (prev === kat ? "" : kat));
            setMobileTab("main");
          }}
        />

        <section className="osis-main">
          <div className="min-[960px]:hidden">
            <KeuanganSaldoCard kpi={kpi} periodeFilter={periodeFilter} />
          </div>

          <OsisSearchBar
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Cari keterangan, kategori, PIC, atau catatan..."
            filterTitle="Filter & Urutkan"
            activeFilterCount={
              (jenisFilter ? 1 : 0) +
              (kategoriFilter ? 1 : 0) +
              (divisiFilter ? 1 : 0) +
              (periodeFilter ? 1 : 0) +
              (sortBy !== "baru" ? 1 : 0)
            }
            showReset={hasFilters}
            onReset={resetFilters}
          >
            <div className="osis-sb-field full-row">
              <label>Jenis</label>
              <div className="osis-sb-pills">
                {(
                  [
                    { key: "", label: "Semua" },
                    { key: "masuk", label: "Pemasukan" },
                    { key: "keluar", label: "Pengeluaran" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key || "all"}
                    type="button"
                    className={cn(
                      "osis-sb-pill",
                      jenisFilter === p.key && "on",
                    )}
                    aria-pressed={jenisFilter === p.key}
                    onClick={() => setJenisFilter(p.key)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="osis-sb-field grow">
              <label htmlFor="keuFilterKat">Kategori</label>
              <OsisDropdown
                id="keuFilterKat"
                size="sm"
                value={kategoriFilter}
                onChange={setKategoriFilter}
                options={[
                  { value: "", label: "Semua Kategori" },
                  ...kategoriOptions.map((k) => ({ value: k, label: k })),
                ]}
              />
            </div>

            <div className="osis-sb-field grow">
              <label htmlFor="keuFilterDiv">Divisi</label>
              <OsisDropdown
                id="keuFilterDiv"
                size="sm"
                value={divisiFilter}
                onChange={setDivisiFilter}
                options={[
                  { value: "", label: "Semua Divisi" },
                  ...divisiOptions.map((d) => ({ value: d, label: d })),
                ]}
              />
            </div>

            <div className="osis-sb-field grow">
              <label htmlFor="keuFilterPer">Periode</label>
              <OsisDropdown
                id="keuFilterPer"
                size="sm"
                value={periodeFilter}
                onChange={setPeriodeFilter}
                options={[
                  { value: "", label: "Semua Tahun" },
                  ...tahunOptions.map((y) => ({
                    value: y,
                    label: `Tahun ${y}`,
                  })),
                ]}
              />
            </div>

            <div className="osis-sb-field grow">
              <label htmlFor="keuFilterSort">Urutkan</label>
              <OsisDropdown
                id="keuFilterSort"
                size="sm"
                value={sortBy}
                onChange={(val) => setSortBy(val as SortMode)}
                options={[
                  { value: "baru", label: "Terbaru" },
                  { value: "lama", label: "Terlama" },
                  { value: "terbesar", label: "Nominal Terbesar" },
                  { value: "terkecil", label: "Nominal Terkecil" },
                ]}
              />
            </div>
          </OsisSearchBar>

          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <span className="tabular text-xs font-extrabold text-[var(--gray)]">
              Menampilkan{" "}
              <b className="text-[var(--ink)]">{groupedDisplay.length}</b>{" "}
              transaksi
            </span>

            {hasFilters && (
              <div className="flex flex-wrap items-center gap-1.5">
                {debouncedQ && (
                  <Badge
                    variant="yellow"
                    className="cursor-pointer"
                    onClick={() => setSearchInput("")}
                  >
                    Cari: &ldquo;{debouncedQ}&rdquo; <X className="h-3 w-3" />
                  </Badge>
                )}
                {jenisFilter && (
                  <Badge
                    variant={jenisFilter === "masuk" ? "green" : "default"}
                    className="cursor-pointer"
                    onClick={() => setJenisFilter("")}
                  >
                    {jenisFilter === "masuk" ? "Pemasukan" : "Pengeluaran"}{" "}
                    <X className="h-3 w-3" />
                  </Badge>
                )}
                {kategoriFilter && (
                  <Badge
                    variant="yellow"
                    className="cursor-pointer"
                    onClick={() => setKategoriFilter("")}
                  >
                    Kategori: {kategoriFilter} <X className="h-3 w-3" />
                  </Badge>
                )}
                {divisiFilter && (
                  <Badge
                    variant="secondary"
                    className="cursor-pointer"
                    onClick={() => setDivisiFilter("")}
                  >
                    Divisi: {divisiFilter} <X className="h-3 w-3" />
                  </Badge>
                )}
                {periodeFilter && (
                  <Badge
                    variant="outline"
                    className="cursor-pointer"
                    onClick={() => setPeriodeFilter("")}
                  >
                    Tahun: {periodeFilter} <X className="h-3 w-3" />
                  </Badge>
                )}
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
              </div>
            )}
          </div>

          <KeuanganLedgerPanel
            isLoading={kasQuery.isLoading}
            hasError={Boolean(kasQuery.error)}
            items={groupedDisplay}
            useDayGrouping={sortBy === "baru" || sortBy === "lama"}
            hasFilters={hasFilters}
            canManage={canManage}
            onResetFilters={resetFilters}
            onCreate={openCreateForm}
            onSelectDetail={setDetailItem}
            onEdit={openEditForm}
            onDelete={setDeleteTarget}
            onNavigateUangKas={() => navigate("/uang-kas")}
          />
        </section>
      </OsisWorkspace>

      <KeuanganDetailDialog
        detailItem={detailItem}
        lightboxUrl={lightboxUrl}
        canManage={canManage}
        onCloseDetail={() => setDetailItem(null)}
        onOpenLightbox={setLightboxUrl}
        onCloseLightbox={() => setLightboxUrl(null)}
        onNavigateUangKas={() => navigate("/uang-kas")}
        onEdit={openEditForm}
        onDelete={setDeleteTarget}
        onDownloadBukti={handleDownloadBukti}
      />

      <KeuanganFormSheet
        open={formOpen}
        isEditing={Boolean(editingItem)}
        form={form}
        setForm={setForm}
        formKategoriList={formKategoriList}
        formDivisiList={formDivisiList}
        previewBuktiSrc={previewBuktiSrc}
        dragOver={dragOver}
        setDragOver={setDragOver}
        isSaving={saveMutation.isPending}
        uploadPct={uploadPct}
        onClose={closeForm}
        onSubmit={() => saveMutation.mutate()}
        onJenisChange={handleJenisChange}
        onSelectFile={handleSelectFile}
        onRemoveBukti={() => {
          if (stagedPreview) URL.revokeObjectURL(stagedPreview);
          setStagedFile(null);
          setStagedPreview(null);
          setRemoveBukti(true);
        }}
        draftRestored={kasDraft.restored}
        draftSavedAt={kasDraft.savedAt}
        draftFileCount={kasDraft.restoredFileCount}
        onDiscardDraft={discardKasDraft}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Transaksi?"
        description={
          deleteTarget
            ? `Hapus "${deleteTarget.keterangan}" (${formatRupiah(deleteTarget.nominal)})? Saldo akhir ikut berubah dan foto nota di R2 akan dihapus.`
            : ""
        }
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />

      <KeuanganPrintReport
        periodeFilter={periodeFilter}
        angkatanNama={angkatanAktifObj?.nama}
        kpi={kpi}
        items={groupedDisplay}
      />
    </div>
  );
}
