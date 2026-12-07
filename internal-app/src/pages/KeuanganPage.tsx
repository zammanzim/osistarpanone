import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Clock,
  Coins,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Tag,
  Trash2,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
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
import { aktivitasCatat } from "@/lib/aktivitas";
import { getFoto, getThumb } from "@/lib/r2";
import { cn, formatRupiah } from "@/lib/utils";
import {
  OsisDetailHero,
  OsisHero,
  OsisKvTile,
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { bindContextMenu, copyToClipboard } from "@/components/osis/OsisContextMenu";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type SortMode = "baru" | "lama" | "terbesar" | "terkecil";

function hariIni(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtTanggal(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  try {
    const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return ymd;
  }
}

function fmtTanggalWaktu(ts: string | null | undefined): string {
  if (!ts) return "-";
  try {
    return new Date(ts).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

function fmtNamaBulan(ym: string): string {
  try {
    const [y, m] = ym.split("-").map(Number);
    if (!y || !m) return ym;
    return new Date(y, m - 1, 1, 12, 0, 0).toLocaleDateString("id-ID", {
      month: "short",
      year: "numeric",
    });
  } catch {
    return ym;
  }
}

interface KasFormState {
  jenis: KasJenis;
  tanggal: string;
  nominalRaw: string;
  keterangan: string;
  kategori: string;
  divisi: string;
  pic: string;
  catatan: string;
}

export function KeuanganPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, angkatanAktif, angkatanAktifObj, bisa, butuh } = useAuth();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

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

  // KPI metrics (from RPC ringkas with safe fallback)
  const kpi = React.useMemo(() => {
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

  // Monthly recap (cash-basis per tanggal setor — paritas RPC osis_kas_ringkas)
  const perBulan = React.useMemo(() => {
    if (ringkas?.per_bulan && ringkas.per_bulan.length > 0) {
      return ringkas.per_bulan;
    }
    const map = new Map<
      string,
      { ym: string; masuk: number; keluar: number; nManual: number; ukWeeks: Set<string> }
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

  // Category breakdown (clickable filter)
  const kategoriBreakdown = React.useMemo(() => {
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

  const maxKatTotal = Math.max(
    ...kategoriBreakdown.map((k) => k.total),
    1,
  );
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

  const saldoStatus =
    kpi.saldo > 0 ? "Surplus" : kpi.saldo < 0 ? "Defisit" : "Seimbang";

  const previewBuktiSrc = stagedPreview
    ? stagedPreview
    : !removeBukti && existingBukti
      ? getFoto(existingBukti)
      : "";

  const saldoCard = (
    <div className="osis-saldo-dark p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white/80">
            <Wallet className="h-3.5 w-3.5 text-[var(--yellow)]" />
            Saldo Akhir{" "}
            {periodeFilter ? `· ${periodeFilter}` : "· Semua Periode"}
          </span>
          <span
            className={cn(
              "rounded-full border-2 border-white px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
              kpi.saldo > 0
                ? "bg-[#7ee2a0] text-[#0b3b18]"
                : kpi.saldo < 0
                  ? "bg-[#ff9d9d] text-[#5c0c13]"
                  : "bg-[var(--yellow)] text-[var(--on-yellow)]",
            )}
          >
            {saldoStatus}
          </span>
        </div>

        <div className="tabular text-[clamp(1.7rem,2.6vw,2.3rem)] font-black leading-[1.08] tracking-tight text-[var(--yellow)] break-words pt-1">
          {kpi.saldo < 0 ? "− " : ""}
          {formatRupiah(Math.abs(kpi.saldo))}
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white/35 bg-white/15">
            <div
              className="h-full bg-[#4cd97b] transition-all duration-300"
              style={{ width: `${kpi.pctIn}%` }}
            />
            <div
              className="h-full bg-[#ff6b78] transition-all duration-300"
              style={{ width: `${kpi.pctOut}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white/80 tabular">
            <span>
              {kpi.totalFlow > 0
                ? `Masuk ${kpi.pctIn}% · Keluar ${kpi.pctOut}%`
                : "Belum ada arus kas"}
            </span>
            <span>
              {kpi.masuk > 0
                ? `Serapan ${kpi.rasioKeluar}%`
                : `${kpi.nNota} nota`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 border-t-[1.5px] border-dashed border-white/25 pt-2.5 text-xs font-bold">
          <span className="tabular font-black text-[#7ee2a0]">
            + {formatRupiah(kpi.masuk)}
          </span>
          <span className="tabular font-black text-[#ff9d9d]">
            − {formatRupiah(kpi.keluar)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Scoped print CSS so window.print() outputs only the clean report */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #keuangan-print-area,
          #keuangan-print-area * { visibility: visible !important; }
          #keuangan-print-area {
            display: block !important;
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #111111 !important;
            padding: 18px !important;
          }
        }
      `}</style>

      {/* Hero Banner */}
      <OsisHero
        icon={Wallet}
        iconTone="yellow"
        kicker="BENDAHARA OSIS"
        title="Kas & Keuangan OSIS"
        subtitle="Pencatatan arus kas masuk & keluar, bukti nota R2, dan sinkron otomatis blok Uang Kas mingguan."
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

      {/* Workspace 2-Kolom 70% Kiri (Buku Kas) / 30% Kanan (Saldo, Stat & Ringkasan) */}
      <OsisWorkspace
        mainLabel="Buku Kas"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <aside className="osis-side">
          {saldoCard}

        <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Total Masuk"
            icon={ArrowDownLeft}
            tone="green"
            surface="mint"
            active={jenisFilter === "masuk"}
            onClick={() => {
              setJenisFilter((prev) => (prev === "masuk" ? "" : "masuk"));
              setMobileTab("main");
            }}
            value={formatRupiah(kpi.masuk)}
            valueClassName="text-[var(--green)] text-lg sm:text-xl"
            sub={
              kpi.totalFlow > 0
                ? `${kpi.pctIn}% dari perputaran`
                : "Arus kas masuk"
            }
          />

          <OsisStatCard
            label="Total Keluar"
            icon={ArrowUpRight}
            tone="red"
            active={jenisFilter === "keluar"}
            onClick={() => {
              setJenisFilter((prev) => (prev === "keluar" ? "" : "keluar"));
              setMobileTab("main");
            }}
            value={formatRupiah(kpi.keluar)}
            valueClassName="text-[var(--red)] text-lg sm:text-xl"
            sub={
              kpi.masuk > 0
                ? `${kpi.rasioKeluar}% dari pemasukan`
                : "Arus kas keluar"
            }
          />

          <OsisStatCard
            label="Total Transaksi"
            icon={Receipt}
            tone="blue"
            value={kpi.totalTrans}
            sub={
              kpi.nBlokKas > 0
                ? `Termasuk ${kpi.nBlokKas} blok uang kas`
                : `${groupedDisplay.length} riwayat tercatat`
            }
          />

          <OsisStatCard
            label="Bukti Nota"
            icon={ImageIcon}
            tone="yellow"
            value={kpi.nNota}
            sub={
              rows.length > 0
                ? `${Math.round((kpi.nNota / rows.length) * 100)}% dilengkapi nota R2`
                : "Belum ada nota"
            }
          />
        </div>
          <OsisPanel
            title="Ringkasan Kategori"
            subtitle="Ketuk kategori untuk filter buku kas"
            icon={Tag}
            iconTone="yellow"
            action={
              <Badge variant="secondary" className="tabular">
                {kategoriBreakdown.length}
              </Badge>
            }
            contentClassName="space-y-2"
          >
            {kategoriBreakdown.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)] py-4 text-center">
                Belum ada data kategori.
              </p>
            ) : (
              kategoriBreakdown.slice(0, 8).map((k) => {
                const active = kategoriFilter === k.name;
                const pct = Math.max(
                  6,
                  Math.round((k.total / maxKatTotal) * 100),
                );
                return (
                  <button
                    key={k.name}
                    type="button"
                    onClick={() => {
                      setKategoriFilter((prev) =>
                        prev === k.name ? "" : k.name,
                      );
                      setMobileTab("main");
                    }}
                    className={cn(
                      "w-full rounded-[14px] border-2 p-2.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-[var(--bd)] bg-[var(--yellow)]/25 shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]/70",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-black">
                      <span className="truncate">{k.name}</span>
                      <span
                        className={cn(
                          "tabular shrink-0",
                          k.dom === "masuk"
                            ? "text-[var(--green)]"
                            : "text-[var(--red)]",
                        )}
                      >
                        {formatRupiah(k.total)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-[var(--gray)]">
                      <span className="tabular">{k.n} transaksi</span>
                      <span>
                        {k.dom === "masuk"
                          ? "Dominan masuk"
                          : "Dominan keluar"}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          k.dom === "masuk"
                            ? "bg-[var(--green)]"
                            : "bg-[var(--red)]",
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </OsisPanel>

          <OsisPanel
            title={
              periodeFilter
                ? `Rekap Periode ${periodeFilter}`
                : "Rekap Per Bulan"
            }
            subtitle="Perbandingan arus kas bulanan"
            icon={BarChart3}
            iconTone="yellow"
            action={
              <Badge variant="outline" className="tabular">
                {perBulan.length} bln
              </Badge>
            }
            contentClassName="space-y-3"
          >
            {perBulan.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)] py-4 text-center">
                Belum ada data bulanan.
              </p>
            ) : (
              perBulan.map((b) => {
                const net = b.masuk - b.keluar;
                const pctM = Math.round((b.masuk / maxBulanVal) * 100);
                const pctK = Math.round((b.keluar / maxBulanVal) * 100);
                return (
                  <div
                    key={b.ym}
                    className="space-y-1 border-b-2 border-dashed border-[var(--line)] pb-2.5 last:border-none last:pb-0"
                  >
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>{fmtNamaBulan(b.ym)}</span>
                      <span
                        className={cn(
                          "tabular",
                          net >= 0
                            ? "text-[var(--green)]"
                            : "text-[var(--red)]",
                        )}
                      >
                        {net >= 0 ? "+" : "−"}
                        {formatRupiah(Math.abs(net))}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold tabular">
                      <span className="text-[var(--green)]">
                        +{formatRupiah(b.masuk)}
                      </span>
                      <span className="text-[var(--red)]">
                        −{formatRupiah(b.keluar)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                        <div
                          className="h-full rounded-full bg-[var(--green)]"
                          style={{ width: `${pctM}%` }}
                        />
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                        <div
                          className="h-full rounded-full bg-[var(--red)]"
                          style={{ width: `${pctK}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </OsisPanel>
        </aside>

        {/* Kiri 70%: Buku Kas & Riwayat Transaksi */}
        <section className="osis-main">
          <div className="min-[960px]:hidden">{saldoCard}</div>
          {/* Top-Nav Integrated Search & Filter Drawer */}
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
                    className={cn("osis-sb-pill", jenisFilter === p.key && "on")}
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
                  ...tahunOptions.map((y) => ({ value: y, label: `Tahun ${y}` })),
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

          {/* Ringkasan Hasil & Chip Filter Aktif */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <span className="tabular text-xs font-extrabold text-[var(--gray)]">
              Menampilkan <b className="text-[var(--ink)]">{groupedDisplay.length}</b> transaksi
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

          {/* Transactions Ledger */}
          <OsisPanel
            title="Buku Kas & Riwayat Transaksi"
            subtitle="Ketuk baris transaksi untuk melihat detail & bukti nota"
            icon={Receipt}
            iconTone="yellow"
            action={
              canManage ? (
                <Button size="sm" variant="yellow" onClick={openCreateForm}>
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </Button>
              ) : undefined
            }
            contentClassName="p-0 sm:p-0"
          >
            {kasQuery.isLoading ? (
              <ListRowsSkeleton rows={6} className="p-4" />
            ) : kasQuery.error ? (
              <div className="p-8 text-center text-sm font-bold text-[var(--red)]">
                Gagal memuat transaksi keuangan. Cek koneksi internet.
              </div>
            ) : groupedDisplay.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <Wallet className="mx-auto h-10 w-10 text-[var(--red)] opacity-75" />
                <div className="text-base font-extrabold">
                  Belum ada transaksi
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  {hasFilters
                    ? "Tidak ada transaksi yang cocok dengan filter saat ini."
                    : "Tambahkan transaksi pertama untuk mulai mencatat keuangan OSIS."}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {hasFilters && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={resetFilters}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Filter
                    </Button>
                  )}
                  {canManage && (
                    <Button size="sm" onClick={openCreateForm}>
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Transaksi
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="divide-y-2 divide-[var(--line)]">
                  {groupedDisplay.map((item) => {
                    if (isKasUkGroup(item)) {
                      const infoSetor =
                        item.nSetor !== item.nOrang
                          ? `${item.nOrang} anggota (${item.nSetor} setoran)`
                          : `${item.nOrang} anggota menyetor`;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setDetailItem(item)}
                          {...bindContextMenu(() => ({
                            title: item.keterangan,
                            subtitle: `+ ${formatRupiah(item.nominal)} · ${infoSetor}`,
                            badge: "Uang Kas",
                            items: [
                              {
                                label: "Lihat Rincian Blok",
                                icon: Eye,
                                tone: "blue",
                                onSelect: () => setDetailItem(item),
                              },
                              {
                                label: "Buka Halaman Uang Kas",
                                icon: ExternalLink,
                                tone: "yellow",
                                onSelect: () => navigate("/uang-kas"),
                              },
                              {
                                label: "Salin Nominal",
                                icon: Copy,
                                onSelect: () =>
                                  copyToClipboard(
                                    `${item.keterangan} (${formatRupiah(item.nominal)})`,
                                    "Ringkasan disalin!",
                                  ),
                              },
                            ],
                          }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setDetailItem(item);
                            }
                          }}
                          className="flex flex-col gap-2 p-4 transition-colors hover:bg-[var(--yellow)]/10 cursor-pointer sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                              <Coins className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline" className="text-[10px]">
                                  {fmtTanggal(item.tanggal)}
                                </Badge>
                                <Badge variant="yellow" className="text-[10px]">
                                  Blok Mingguan
                                </Badge>
                                <Badge variant="secondary" className="text-[10px]">
                                  {item.kategori}
                                </Badge>
                                {item.bulanBreakdown.length > 1 && (
                                  <Badge variant="outline" className="text-[10px]">
                                    Lintas Bulan
                                  </Badge>
                                )}
                              </div>
                              <h3 className="text-sm font-black leading-snug">
                                {item.keterangan}
                              </h3>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--gray)]">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="h-3.5 w-3.5" />
                                  {infoSetor}
                                </span>
                                <span>· Ketuk untuk daftar nama</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end shrink-0 pl-13 sm:pl-0">
                            <span className="tabular text-base font-black text-[var(--green)]">
                              + {formatRupiah(item.nominal)}
                            </span>
                            <Badge variant="green" className="text-[10px]">
                              Pemasukan
                            </Badge>
                          </div>
                        </div>
                      );
                    }

                    const masuk = item.jenis === "masuk";
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setDetailItem(item)}
                        {...bindContextMenu(() => ({
                          title: item.keterangan || "Transaksi Kas",
                          subtitle: `${masuk ? "+" : "−"} ${formatRupiah(item.nominal)} · ${fmtTanggal(item.tanggal)}`,
                          badge: masuk ? "Masuk" : "Keluar",
                          items: [
                            {
                              label: "Lihat Detail",
                              icon: Eye,
                              tone: "blue",
                              onSelect: () => setDetailItem(item),
                            },
                            {
                              label: "Salin Ringkasan",
                              icon: Copy,
                              onSelect: () =>
                                copyToClipboard(
                                  `${item.keterangan || "Transaksi"} — ${masuk ? "+" : "-"}${formatRupiah(item.nominal)} (${fmtTanggal(item.tanggal)})`,
                                  "Ringkasan transaksi disalin!",
                                ),
                            },
                            { type: "separator" },
                            {
                              label: "Buka di Uang Kas",
                              icon: ExternalLink,
                              tone: "yellow",
                              hidden: !item.uang_kas_setoran_id,
                              onSelect: () => navigate("/uang-kas"),
                            },
                            {
                              label: "Edit Transaksi",
                              icon: Pencil,
                              tone: "yellow",
                              hidden: !canManage || Boolean(item.uang_kas_setoran_id),
                              onSelect: () => openEditForm(item),
                            },
                            {
                              label: "Hapus Transaksi",
                              icon: Trash2,
                              danger: true,
                              hidden: !canManage || Boolean(item.uang_kas_setoran_id),
                              onSelect: () => setDeleteTarget(item),
                            },
                          ],
                        }))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setDetailItem(item);
                          }
                        }}
                        className="flex flex-col gap-2 p-4 transition-colors hover:bg-[var(--paper-2)]/60 cursor-pointer sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]",
                              masuk
                                ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                            )}
                          >
                            {masuk ? (
                              <ArrowDownLeft className="h-5 w-5" />
                            ) : (
                              <ArrowUpRight className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className="text-[10px]">
                                {fmtTanggal(item.tanggal)}
                              </Badge>
                              {item.kategori && (
                                <Badge variant="secondary" className="text-[10px]">
                                  {item.kategori}
                                </Badge>
                              )}
                              {item.divisi && (
                                <Badge variant="outline" className="text-[10px]">
                                  {item.divisi}
                                </Badge>
                              )}
                              {item.bukti_path && (
                                <Badge variant="yellow" className="text-[10px]">
                                  <ImageIcon className="h-2.5 w-2.5" />
                                  Nota
                                </Badge>
                              )}
                            </div>
                            <h3 className="text-sm font-black leading-snug break-words">
                              {item.keterangan || "Tanpa keterangan"}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--gray)]">
                              {item.pic && (
                                <span className="inline-flex items-center gap-1">
                                  <User className="h-3 w-3" />
                                  {item.pic}
                                </span>
                              )}
                              {item.pengunggah && (
                                <span>oleh {item.pengunggah}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end shrink-0 pl-13 sm:pl-0">
                          <span
                            className={cn(
                              "tabular text-base font-black",
                              masuk ? "text-[var(--green)]" : "text-[var(--red)]",
                            )}
                          >
                            {masuk ? "+" : "−"} {formatRupiah(item.nominal)}
                          </span>
                          <Badge
                            variant={masuk ? "green" : "default"}
                            className="text-[10px]"
                          >
                            {masuk ? "Pemasukan" : "Pengeluaran"}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </OsisPanel>
        </section>
      </OsisWorkspace>

      {/* Detail Modal (Regular KasRow OR Grouped Uang Kas Weekly Block) */}
      <OsisDetailDialog
        open={Boolean(detailItem)}
        onOpenChange={(o) => !o && setDetailItem(null)}
        title={
          detailItem && isKasUkGroup(detailItem)
            ? "Blok Mingguan Uang Kas"
            : "Detail Transaksi Kas"
        }
        subtitle={
          detailItem
            ? isKasUkGroup(detailItem)
              ? detailItem.rentangLabel
              : detailItem.keterangan || "Tanpa keterangan"
            : undefined
        }
        icon={detailItem && isKasUkGroup(detailItem) ? Coins : Wallet}
        iconTone={
          detailItem && isKasUkGroup(detailItem)
            ? "green"
            : detailItem && detailItem.jenis === "masuk"
              ? "green"
              : "red"
        }
        size="md"
        footer={
          detailItem ? (
            isKasUkGroup(detailItem) ? (
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  setDetailItem(null);
                  navigate("/uang-kas");
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Uang Kas
              </Button>
            ) : detailItem.uang_kas_setoran_id ? (
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  setDetailItem(null);
                  navigate("/uang-kas");
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Uang Kas
              </Button>
            ) : (
              canManage && (
                <>
                  <Button
                    variant="yellow"
                    size="sm"
                    onClick={() => openEditForm(detailItem)}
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
              )
            )
          ) : undefined
        }
      >
        {detailItem && isKasUkGroup(detailItem) ? (
          <>
            <OsisDetailHero
              tone="masuk"
              chips={
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="green">Pemasukan</Badge>
                  <Badge variant="yellow">{detailItem.kategori}</Badge>
                  <Badge variant="outline">Blok Mingguan</Badge>
                </div>
              }
              title={detailItem.keterangan}
              subtitle={detailItem.rentangLabel}
            >
                <div className="tabular text-2xl font-black tracking-tight text-[var(--tone-green-fg)] pt-0.5">
                  + {formatRupiah(detailItem.nominal)}
                </div>
              </OsisDetailHero>

              <div className="grid grid-cols-2 gap-2.5">
                <OsisKvTile
                  icon={CalendarDays}
                  tone="yellow"
                  label="Rentang Minggu"
                  value={detailItem.rentangLabel}
                />
                <OsisKvTile
                  icon={Users}
                  tone="green"
                  label="Jumlah Penyetor"
                  value={
                    <span className="tabular">
                      {detailItem.nOrang} orang ({detailItem.nSetor} setoran)
                    </span>
                  }
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                  Daftar Anggota Menyetor
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-[var(--line)] rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                  {(() => {
                    const mapOrang = new Map<
                      string,
                      {
                        nama: string;
                        nominal: number;
                        n: number;
                        tanggalList: string[];
                      }
                    >();
                    for (const it of detailItem.items) {
                      const key = it.nama.toLowerCase();
                      let row = mapOrang.get(key);
                      if (!row) {
                        row = {
                          nama: it.nama,
                          nominal: 0,
                          n: 0,
                          tanggalList: [],
                        };
                        mapOrang.set(key, row);
                      }
                      row.nominal += it.nominal;
                      row.n += 1;
                      if (it.tanggal && !row.tanggalList.includes(it.tanggal)) {
                        row.tanggalList.push(it.tanggal);
                      }
                    }
                    return [...mapOrang.values()]
                      .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
                      .map((m, idx) => (
                        <div
                          key={m.nama}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--paper-2)] text-[10px] font-black">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-extrabold">
                                {m.nama}
                              </div>
                              <div className="text-[11px] font-medium text-[var(--gray)]">
                                {m.tanggalList.map(fmtTanggal).join(", ")}
                                {m.n > 1 ? ` (${m.n}x setor)` : ""}
                              </div>
                            </div>
                          </div>
                          <span className="tabular font-black text-[var(--green)] shrink-0">
                            + {formatRupiah(m.nominal)}
                          </span>
                        </div>
                      ));
                  })()}
                </div>
              </div>

              {detailItem.bulanBreakdown.length > 1 && (
                <div className="rounded-[14px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)]/70 p-3 text-xs space-y-1.5">
                  <div className="font-black uppercase tracking-wider text-[10.5px] text-[var(--gray)]">
                    Rincian Lintas Bulan (masuk Rekap Bulanan sesuai tgl setor)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detailItem.bulanBreakdown.map((b) => (
                      <Badge key={b.ym} variant="outline" className="tabular text-[11px]">
                        {fmtNamaBulan(b.ym)}: +{formatRupiah(b.nominal)} ({b.nSetor})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 text-xs font-semibold">
                Blok ini adalah gabungan mingguan dari setoran <b>Uang Kas</b>.
                Tambah, edit, atau hapus setoran per orang lewat halaman Uang
                Kas.
              </div>
            </>
          ) : detailItem ? (
            (() => {
              const isMasuk = detailItem.jenis === "masuk";
              return (
                <>
                  <OsisDetailHero
                    tone={isMasuk ? "masuk" : "keluar"}
                    chips={
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={isMasuk ? "green" : "default"}>
                          {isMasuk ? "Pemasukan" : "Pengeluaran"}
                        </Badge>
                        {detailItem.kategori && (
                          <Badge variant="yellow">{detailItem.kategori}</Badge>
                        )}
                        {detailItem.divisi && (
                          <Badge variant="outline">{detailItem.divisi}</Badge>
                        )}
                        {detailItem.uang_kas_setoran_id && (
                          <Badge variant="secondary">Dari Uang Kas</Badge>
                        )}
                      </div>
                    }
                    title={detailItem.keterangan || "Tanpa keterangan"}
                    subtitle={fmtTanggal(detailItem.tanggal)}
                  >
                    <div
                      className={cn(
                        "tabular text-2xl font-black tracking-tight pt-0.5",
                        isMasuk
                          ? "text-[var(--tone-green-fg)]"
                          : "text-[var(--tone-red-fg)]",
                      )}
                    >
                      {isMasuk ? "+" : "−"} {formatRupiah(detailItem.nominal)}
                    </div>
                  </OsisDetailHero>

                  <div className="grid grid-cols-2 gap-2.5">
                    <OsisKvTile
                      icon={CalendarDays}
                      tone="blue"
                      label="Tanggal"
                      value={fmtTanggal(detailItem.tanggal)}
                    />
                    <OsisKvTile
                      icon={User}
                      tone="yellow"
                      label="PIC"
                      value={detailItem.pic || "-"}
                    />
                    <OsisKvTile
                      icon={Upload}
                      tone="purple"
                      label="Diupload Oleh"
                      value={detailItem.pengunggah || "-"}
                    />
                    <OsisKvTile
                      icon={Clock}
                      tone="green"
                      label="Dibuat"
                      value={fmtTanggalWaktu(detailItem.created_at)}
                    />
                  </div>

              {detailItem.catatan && (
                <div className="space-y-1">
                  <div className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                    Catatan
                  </div>
                  <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)]/50 p-3 text-sm font-medium whitespace-pre-line">
                    {detailItem.catatan}
                  </div>
                </div>
              )}

              {detailItem.uang_kas_setoran_id && (
                <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 text-xs font-semibold">
                  Transaksi ini otomatis tercatat dari setoran <b>Uang Kas</b>.
                  Edit atau hapus lewat halaman Uang Kas.
                </div>
              )}

              {detailItem.bukti_path && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                      Bukti Nota
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadBukti(detailItem)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh
                    </Button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxUrl(getFoto(detailItem.bukti_path))
                    }
                    className="block w-full overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] cursor-zoom-in"
                  >
                    <img
                      src={getThumb(detailItem.bukti_path)}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fb) {
                          img.dataset.fb = "1";
                          img.src = getFoto(detailItem.bukti_path);
                        }
                      }}
                      alt="Bukti transaksi"
                      className="max-h-72 w-full object-contain"
                    />
                  </button>
                </div>
              )}
                </>
              );
            })()
          ) : null}
      </OsisDetailDialog>

      {/* Lightbox Full-Size Photo Viewer */}
      <Dialog
        open={Boolean(lightboxUrl)}
        onOpenChange={(o) => !o && setLightboxUrl(null)}
      >
        <DialogContent className="max-w-3xl p-3">
          <DialogHeader className="sr-only">
            <DialogTitle>Preview Bukti Nota</DialogTitle>
            <DialogDescription>Tampilan penuh foto bukti nota</DialogDescription>
          </DialogHeader>
          {lightboxUrl && (
            <img
              src={lightboxUrl}
              alt="Bukti transaksi ukuran penuh"
              className="max-h-[82vh] w-full rounded-[14px] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Form Bottom Sheet */}
      <OsisSheet
        open={formOpen}
        onOpenChange={(o) => !o && closeForm()}
        title={editingItem ? "Edit Transaksi" : "Tambah Transaksi"}
        subtitle="Catat arus kas OSIS. Saldo akhir otomatis diperbarui."
        icon={Wallet}
        iconTone={form.jenis === "keluar" ? "red" : "green"}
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
              type="submit"
              form="keuangan-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {saveMutation.isPending
                  ? uploadPct !== null
                    ? `Upload (${uploadPct}%)...`
                    : "Menyimpan..."
                  : editingItem
                    ? "Simpan Perubahan"
                    : "Simpan Transaksi"}
              </span>
            </Button>
          </>
        }
      >
        <form
          id="keuangan-form"
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
            {/* Jenis Toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleJenisChange("masuk")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
                  form.jenis === "masuk"
                    ? "border-[var(--bd)] bg-[var(--green)] text-white shadow-[3px_3px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
                )}
              >
                <ArrowDownLeft className="h-4 w-4" />
                Pemasukan
              </button>
              <button
                type="button"
                onClick={() => handleJenisChange("keluar")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
                  form.jenis === "keluar"
                    ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[3px_3px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
                )}
              >
                <ArrowUpRight className="h-4 w-4" />
                Pengeluaran
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="kasTanggal">Tanggal *</Label>
                <OsisDatePicker
                  id="kasTanggal"
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(v) =>
                    setForm((p) => ({ ...p, tanggal: v }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kasNominal">Nominal (Rp) *</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                    Rp
                  </span>
                  <Input
                    id="kasNominal"
                    inputMode="numeric"
                    required
                    placeholder="0"
                    value={form.nominalRaw}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        nominalRaw: formatRupiahInput(e.target.value),
                      }))
                    }
                    className="pl-9 font-black tabular"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kasKeterangan">Keterangan *</Label>
              <Input
                id="kasKeterangan"
                required
                maxLength={200}
                placeholder="Contoh: Beli air mineral rapat bulanan"
                value={form.keterangan}
                onChange={(e) =>
                  setForm((p) => ({ ...p, keterangan: e.target.value }))
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  value={form.kategori}
                  onValueChange={(v) => setForm((p) => ({ ...p, kategori: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formKategoriList.map((k) => (
                      <SelectItem key={k} value={k}>
                        {k}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Divisi</Label>
                <Select
                  value={form.divisi || "__none__"}
                  onValueChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      divisi: v === "__none__" ? "" : v,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="- Pilih -" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">- Tidak ada -</SelectItem>
                    {formDivisiList.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kasPic">PIC / Penanggung Jawab</Label>
              <Input
                id="kasPic"
                maxLength={120}
                placeholder="Nama pengurus yang bertanggung jawab"
                value={form.pic}
                onChange={(e) => setForm((p) => ({ ...p, pic: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kasCatatan">Catatan (opsional)</Label>
              <Textarea
                id="kasCatatan"
                maxLength={1000}
                placeholder="Detail tambahan, nomor nota, dll."
                value={form.catatan}
                onChange={(e) =>
                  setForm((p) => ({ ...p, catatan: e.target.value }))
                }
              />
            </div>

            {/* Drag-and-drop R2 Photo Upload */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Bukti Nota / Foto (R2)</Label>
                {previewBuktiSrc && (
                  <button
                    type="button"
                    onClick={() => {
                      if (stagedPreview) URL.revokeObjectURL(stagedPreview);
                      setStagedFile(null);
                      setStagedPreview(null);
                      setRemoveBukti(true);
                    }}
                    className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
                  >
                    Hapus foto
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleSelectFile(e.target.files?.[0]);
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
                onDragLeave={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleSelectFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex flex-col items-center justify-center rounded-[16px] border-[2.5px] border-dashed p-4 text-center transition-colors cursor-pointer",
                  dragOver
                    ? "border-[var(--red)] bg-[var(--red)]/10"
                    : "border-[var(--bd)] bg-[var(--paper-2)]/50 hover:bg-[var(--paper-2)]",
                )}
              >
                {previewBuktiSrc ? (
                  <div className="space-y-2 w-full">
                    <img
                      src={previewBuktiSrc}
                      alt="Preview bukti"
                      className="mx-auto max-h-48 rounded-[12px] border-2 border-[var(--bd)] object-contain"
                    />
                    <p className="text-[11px] font-bold text-[var(--gray)]">
                      Ketuk atau jatuhkan gambar lain untuk mengganti bukti
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1 py-3">
                    <Upload className="mx-auto h-7 w-7 text-[var(--gray)]" />
                    <div className="text-xs font-extrabold">
                      Tarik foto nota ke sini atau ketuk untuk pilih
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--gray)]">
                      Format JPG / PNG / WebP — otomatis dikompres &amp; upload
                      ke R2
                    </div>
                  </div>
                )}
              </div>
            </div>

        </form>
      </OsisSheet>

      {/* Delete Confirmation */}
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

      {/* Hidden Printable Official Report */}
      <div id="keuangan-print-area" className="hidden">
        <div
          style={{
            fontFamily: "Arial, Helvetica, sans-serif",
            color: "#111",
            maxWidth: "740px",
            margin: "0 auto",
          }}
        >
          <div
            style={{
              textAlign: "center",
              borderBottom: "3px solid #111",
              paddingBottom: "10px",
              marginBottom: "14px",
            }}
          >
            <div style={{ fontSize: "18px", fontWeight: 900 }}>
              LAPORAN KEUANGAN OSIS
            </div>
            <div style={{ fontSize: "12px" }}>
              SMK Taruna Harapan 1 Cipatat —{" "}
              {periodeFilter ? `Periode ${periodeFilter}` : "Semua Periode"}
              {angkatanAktifObj?.nama ? ` (${angkatanAktifObj.nama})` : ""}
            </div>
          </div>

          <table style={{ fontSize: "13px", marginBottom: "14px", width: "100%" }}>
            <tbody>
              <tr>
                <td>
                  Total Pemasukan (
                  {groupedDisplay.filter((t) => t.jenis === "masuk").length})
                </td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {formatRupiah(kpi.masuk)}
                </td>
              </tr>
              <tr>
                <td>
                  Total Pengeluaran (
                  {groupedDisplay.filter((t) => t.jenis === "keluar").length})
                </td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {formatRupiah(kpi.keluar)}
                </td>
              </tr>
              <tr>
                <td style={{ fontWeight: 900 }}>Saldo Akhir</td>
                <td style={{ textAlign: "right", fontWeight: 900 }}>
                  {formatRupiah(kpi.saldo)}
                </td>
              </tr>
            </tbody>
          </table>

          <table
            style={{
              width: "100%",
              fontSize: "12px",
              borderCollapse: "collapse",
            }}
          >
            <thead>
              <tr>
                <th style={{ border: "1px solid #333", padding: "6px", textAlign: "left" }}>
                  Tanggal
                </th>
                <th style={{ border: "1px solid #333", padding: "6px", textAlign: "left" }}>
                  Keterangan
                </th>
                <th style={{ border: "1px solid #333", padding: "6px", textAlign: "left" }}>
                  Jenis
                </th>
                <th style={{ border: "1px solid #333", padding: "6px", textAlign: "left" }}>
                  Kategori
                </th>
                <th style={{ border: "1px solid #333", padding: "6px", textAlign: "right" }}>
                  Nominal
                </th>
              </tr>
            </thead>
            <tbody>
              {groupedDisplay.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      border: "1px solid #333",
                      padding: "8px",
                      textAlign: "center",
                    }}
                  >
                    Tidak ada transaksi.
                  </td>
                </tr>
              ) : (
                groupedDisplay.map((t) => (
                  <tr key={String(t.id)}>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {fmtTanggal(t.tanggal)}
                    </td>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {t.keterangan || "-"}
                    </td>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {t.jenis === "masuk" ? "Masuk" : "Keluar"}
                    </td>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {t.kategori || "-"}
                    </td>
                    <td
                      style={{
                        border: "1px solid #333",
                        padding: "6px",
                        textAlign: "right",
                      }}
                    >
                      {t.jenis === "masuk" ? "+" : "-"}
                      {formatRupiah(t.nominal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <p style={{ fontSize: "11px", color: "#555", marginTop: "12px" }}>
            Dicetak {new Date().toLocaleString("id-ID")} dari Portal Internal
            OSIS Tarpan One.
          </p>
        </div>
      </div>
    </div>
  );
}
