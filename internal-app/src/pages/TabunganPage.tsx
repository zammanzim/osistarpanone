import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  Layers,
  Loader2,
  Minus,
  Pencil,
  PiggyBank,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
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
  nilaiTabungan,
  toggleTabunganCek,
  updateTabungan,
  type TabunganJenis,
  type TabunganPersonGroup,
  type TabunganRow,
  type TabunganRowWithTotal,
} from "@/api/tabungan";
import { fetchNamaSayaIdentities, normNama } from "@/api/uang-kas";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type StatusFilter = "" | "belum" | "lunas";
type SortMode = "nama" | "saldo" | "belum";

const DEFAULT_HARI_LIMIT = 3;

function hariIni(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtTanggalPendek(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  const d = new Date(ymd.slice(0, 10) + "T00:00:00");
  if (Number.isNaN(d.getTime())) return ymd;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function fmtTanggalHari(ymd: string): string {
  if (!ymd || ymd === "tanpa-tanggal") return "Tanpa tanggal";
  const d = new Date(ymd.slice(0, 10) + "T00:00:00");
  if (Number.isNaN(d.getTime())) return ymd;
  try {
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return fmtTanggalPendek(ymd);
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

export function TabunganPage() {
  const queryClient = useQueryClient();
  const { user, angkatanAktif, bisa, butuh } = useAuth();

  const canManage = bisa("tabungan");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Non-manager default: hanya milik sendiri; pemegang hak: lihat semua
  const [hanyaSaya, setHanyaSaya] = React.useState<boolean>(() => !canManage);
  const prevCanManageRef = React.useRef(canManage);
  React.useEffect(() => {
    if (prevCanManageRef.current !== canManage) {
      prevCanManageRef.current = canManage;
      setHanyaSaya(!canManage);
    }
  }, [canManage]);

  // Filters
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("");
  const [sortBy, setSortBy] = React.useState<SortMode>("nama");
  const [orangFilter, setOrangFilter] = React.useState("");

  // Accordion & per-card day expansion state
  const [openGrups, setOpenGrups] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [expandedHariGrups, setExpandedHariGrups] = React.useState<Set<string>>(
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
  const [form, setForm] = React.useState({
    jenis: "masuk" as TabunganJenis,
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
    queryKey: ["tabungan", "nama-saya", user?.id, angkatanAktif],
    queryFn: () =>
      fetchNamaSayaIdentities({
        userId: user!.id,
        userNama: user?.nama,
        angkatanId: angkatanAktif,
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
  const stats = React.useMemo(() => {
    const orangSet = new Set(
      rowsLingkup.map((r) => normNama(r.nama)).filter(Boolean),
    );
    const penabung = orangSet.size;
    const totalSaldo = rowsLingkup.reduce((a, r) => a + nilaiTabungan(r), 0);
    const totalMasuk = rowsLingkup.reduce(
      (a, r) => a + (!isTabunganKeluar(r) ? Number(r.nominal) || 0 : 0),
      0,
    );
    const totalKeluar = rowsLingkup.reduce(
      (a, r) => a + (isTabunganKeluar(r) ? Number(r.nominal) || 0 : 0),
      0,
    );
    const sudah = rowsLingkup.filter((r) => Boolean(r.cek)).length;
    const belum = rowsLingkup.length - sudah;
    const pctCek = rowsLingkup.length
      ? Math.round((sudah / rowsLingkup.length) * 100)
      : 0;

    // Period breakdown: hari ini, minggu ini (Senin–Minggu), bulan ini
    const now = new Date();
    const p2 = (x: number) => String(x).padStart(2, "0");
    const keStr = (d: Date) =>
      `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    const mundur = (now.getDay() + 6) % 7;
    const senin = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - mundur,
    );
    const minggu = new Date(
      senin.getFullYear(),
      senin.getMonth(),
      senin.getDate() + 6,
    );
    const strSenin = keStr(senin);
    const strMinggu = keStr(minggu);
    const strHariIni = keStr(now);
    const blnIni = strHariIni.slice(0, 7);

    let totalBulan = 0;
    let totalMinggu = 0;
    let totalHarian = 0;
    for (const r of rowsLingkup) {
      const t = String(r.tanggal || "").slice(0, 10);
      const val = nilaiTabungan(r);
      if (t.slice(0, 7) === blnIni) totalBulan += val;
      if (t >= strSenin && t <= strMinggu) totalMinggu += val;
      if (t === strHariIni) totalHarian += val;
    }

    return {
      penabung,
      totalSaldo,
      totalMasuk,
      totalKeluar,
      sudah,
      belum,
      pctCek,
      totalBulan,
      totalMinggu,
      totalHarian,
      rataRata: penabung > 0 ? Math.round(totalSaldo / penabung) : 0,
    };
  }, [rowsLingkup]);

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
      list.sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"));
    } else if (sortBy === "belum") {
      list.sort((a, b) => b.belum - a.belum || a.nama.localeCompare(b.nama, "id"));
    } else {
      list.sort(
        (a, b) =>
          (milikSaya(b.nama) ? 1 : 0) - (milikSaya(a.nama) ? 1 : 0) ||
          a.nama.localeCompare(b.nama, "id"),
      );
    }

    return list;
  }, [rowsLingkup, q, orangFilter, statusFilter, sortBy, milikSaya]);

  const hasFilters = Boolean(
    q.trim() || statusFilter || orangFilter || sortBy !== "nama",
  );

  // Member picker roster (active periode years, fallback latest year, grouped by year)
  const pickerRosterByYear = React.useMemo(() => {
    const raw = (anggotaQuery.data || []).filter((a) =>
      Boolean(String(a.nama || "").trim()),
    );
    const aktifTahuns = (periodeQuery.data || [])
      .filter((p) => p.aktif)
      .map((p) => parseInt(String(p.tahun), 10))
      .filter(Number.isFinite);

    let scoped = raw;
    if (aktifTahuns.length > 0) {
      const cocok = raw.filter((a) =>
        aktifTahuns.includes(parseInt(String(a.tahun), 10)),
      );
      if (cocok.length > 0) scoped = cocok;
    } else {
      const thns = [
        ...new Set(
          raw.map((a) => parseInt(String(a.tahun), 10)).filter(Number.isFinite),
        ),
      ].sort((a, b) => b - a);
      if (thns.length > 0) {
        scoped = raw.filter((a) => parseInt(String(a.tahun), 10) === thns[0]);
      }
    }

    const seen = new Set<string>();
    const items: Array<{ nama: string; tahun: number | null }> = [];
    for (const a of scoped) {
      const nama = String(a.nama).trim();
      const t = parseInt(String(a.tahun), 10);
      const key = `${Number.isFinite(t) ? t : "?"}|${nama.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ nama, tahun: Number.isFinite(t) ? t : null });
    }

    const toks = normNama(namaSearch).split(/\s+/).filter(Boolean);
    const matched = items.filter((o) => {
      if (!toks.length) return true;
      const lower = normNama(o.nama);
      return toks.every((k) => lower.includes(k));
    });

    const map = new Map<string, string[]>();
    for (const o of matched) {
      const key = o.tahun != null ? String(o.tahun) : "Tanpa tahun";
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(o.nama);
    }

    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([tahun, names]) => ({
        tahun,
        names: names.sort((a, b) => a.localeCompare(b, "id")),
      }));
  }, [anggotaQuery.data, periodeQuery.data, namaSearch]);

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

  function toggleHariExpand(kunci: string) {
    setExpandedHariGrups((prev) => {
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

  const formSaldoInfo = React.useMemo(() => {
    const targetKey = normNama(form.nama);
    const nominal = parseRupiahInput(form.nominalRaw);
    let saldoTanpaEdit = 0;
    if (targetKey) {
      for (const r of rowsAll) {
        if (editingRow && r.id === editingRow.id) continue;
        if (normNama(r.nama) === targetKey) {
          saldoTanpaEdit += nilaiTabungan(r);
        }
      }
    }
    const delta = form.jenis === "keluar" ? -nominal : nominal;
    const saldoSetelah = saldoTanpaEdit + delta;

    let saldoAsalSetelah = 0;
    const asalKey = editingRow ? normNama(editingRow.nama) : "";
    if (editingRow && asalKey && asalKey !== targetKey) {
      for (const r of rowsAll) {
        if (r.id === editingRow.id) continue;
        if (normNama(r.nama) === asalKey) {
          saldoAsalSetelah += nilaiTabungan(r);
        }
      }
    }

    const saldoKurang =
      Boolean(targetKey) && (saldoSetelah < 0 || saldoAsalSetelah < 0);

    return {
      nominal,
      saldoTanpaEdit,
      saldoSetelah,
      saldoAsalSetelah,
      saldoKurang,
    };
  }, [rowsAll, form.nama, form.nominalRaw, form.jenis, editingRow]);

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

  const saldoCard = (
    <div className="osis-saldo-dark p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white/80">
            <PiggyBank className="h-3.5 w-3.5 text-[var(--yellow)]" />
            Total Saldo {hanyaSaya ? "Tabunganku" : "Tabungan"}
          </span>
          <span
            className={cn(
              "tabular rounded-full border-2 border-white px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
              stats.belum === 0 && rowsLingkup.length > 0
                ? "bg-[#7ee2a0] text-[#0b3b18]"
                : "bg-[var(--yellow)] text-[var(--on-yellow)]",
            )}
          >
            {stats.pctCek}% Ceklis
          </span>
        </div>

        <div className="tabular text-[clamp(1.7rem,2.6vw,2.3rem)] font-black leading-[1.08] tracking-tight text-[var(--yellow)] break-words pt-1">
          {formatRupiah(stats.totalSaldo)}
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white/35 bg-white/15">
            <div
              className="h-full bg-[#4cd97b] transition-all duration-300"
              style={{ width: `${stats.pctCek}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white/80 tabular">
            <span>
              {stats.sudah} / {rowsLingkup.length} terverifikasi
            </span>
            <span>{stats.belum} belum ceklis</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 border-t-[1.5px] border-dashed border-white/25 pt-2.5 text-xs font-bold">
          <span className="tabular font-black text-[#7ee2a0]">
            + {formatRupiah(stats.totalMasuk)}
          </span>
          <span className="tabular font-black text-[#ff9d9d]">
            − {formatRupiah(stats.totalKeluar)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #tabungan-print-area,
          #tabungan-print-area * { visibility: visible !important; }
          #tabungan-print-area {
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
        icon={PiggyBank}
        iconTone="yellow"
        kicker="BENDAHARA OSIS"
        title="Tabungan Pengurus"
        subtitle="Setoran & penarikan tabungan per pengurus, saldo jalan otomatis, dan verifikasi ceklis."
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
        <aside className="osis-side">
          {saldoCard}

        <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Jumlah Penabung"
            icon={Users}
            tone="blue"
            value={
              <>
                {stats.penabung}{" "}
                <span className="text-xs font-bold text-[var(--gray)]">
                  orang
                </span>
              </>
            }
            sub={
              stats.penabung > 0 ? (
                <span className="tabular">
                  Rata-rata {formatRupiah(stats.rataRata)}
                </span>
              ) : (
                "Pengurus aktif"
              )
            }
          />

          <OsisStatCard
            label="Belum Verifikasi"
            icon={Clock}
            tone="red"
            active={statusFilter === "belum"}
            onClick={() => {
              setStatusFilter((prev) => (prev === "belum" ? "" : "belum"));
              setMobileTab("main");
            }}
            value={
              <>
                {stats.belum}{" "}
                <span className="text-xs font-bold text-[var(--gray)]">
                  baris
                </span>
              </>
            }
            valueClassName="text-[var(--red)]"
            sub={
              stats.belum > 0
                ? `${100 - stats.pctCek}% menunggu ceklis`
                : "Semua sudah terverifikasi"
            }
          />

          <OsisStatCard
            label="Total Transaksi"
            icon={Layers}
            tone="yellow"
            value={rowsLingkup.length}
            sub={
              <span className="tabular">
                {stats.sudah} sudah ceklis · {stats.pctCek}%
              </span>
            }
          />

          <OsisStatCard
            label="Bulan Ini"
            icon={CheckCircle2}
            tone="green"
            surface="mint"
            active={statusFilter === "lunas"}
            onClick={() => {
              setStatusFilter((prev) => (prev === "lunas" ? "" : "lunas"));
              setMobileTab("main");
            }}
            value={formatRupiah(stats.totalBulan)}
            valueClassName="text-[var(--green)] text-lg sm:text-xl"
            sub={
              <span className="tabular">
                Mgg: {formatRupiah(stats.totalMinggu)} · Hari:{" "}
                {formatRupiah(stats.totalHarian)}
              </span>
            }
          />
        </div>
          <OsisPanel
            title="Daftar Penabung"
            subtitle="Ketuk nama untuk fokus riwayat"
            icon={PiggyBank}
            iconTone="yellow"
            action={
              <Badge variant="secondary" className="tabular">
                {rosterGrups.length}
              </Badge>
            }
            contentClassName="space-y-1.5"
          >
            {rosterGrups.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
                Belum ada penabung.
              </p>
            ) : (
              rosterGrups.map((g) => {
                const active = orangFilter === g.kunci;
                const lunas = g.belum === 0;
                return (
                  <button
                    key={g.kunci}
                    type="button"
                    onClick={() => {
                      const next = active ? "" : g.kunci;
                      setOrangFilter(next);
                      if (next) {
                        setOpenGrups((prev) => new Set(prev).add(next));
                      }
                      setMobileTab("main");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                      active
                        ? "border-[var(--bd)] bg-[var(--yellow)]/30 shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]/70",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-black">
                        {g.nama}
                        {milikSaya(g.nama) ? " · Saya" : ""}
                      </div>
                      <div className="tabular text-[11px] font-semibold text-[var(--gray)]">
                        {g.rows.length} transaksi
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="tabular text-xs font-black">
                        {formatRupiah(g.total)}
                      </div>
                      <div
                        className={cn(
                          "tabular text-[10px] font-extrabold",
                          lunas ? "text-[var(--green)]" : "text-[var(--red)]",
                        )}
                      >
                        {lunas ? "Lunas ✓" : `${g.belum} blm`}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </OsisPanel>
        </aside>

        {/* Kiri 70%: Buku Tabungan Pengurus */}
        <section className="osis-main">
          <div className="min-[960px]:hidden">{saldoCard}</div>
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
                    className={cn("osis-sb-pill", statusFilter === st.key && "on")}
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
          <OsisPanel
            title="Buku Tabungan Pengurus"
            subtitle="Ketuk kartu pengurus untuk rincian transaksi per hari & ceklis"
            icon={PiggyBank}
            iconTone="yellow"
            action={
              canManage ? (
                <Button
                  size="sm"
                  variant="yellow"
                  onClick={() => openCreateForm()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Catat
                </Button>
              ) : undefined
            }
            contentClassName="space-y-3"
          >
            {tabunganQuery.isLoading ? (
              <ListRowsSkeleton rows={6} />
            ) : tabunganQuery.error ? (
              <div className="p-8 text-center text-sm font-bold text-[var(--red)]">
                Gagal memuat tabungan. Cek koneksi internet.
              </div>
            ) : rowsAll.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <PiggyBank className="mx-auto h-10 w-10 text-[var(--red)] opacity-80" />
                <div className="text-base font-extrabold">
                  Belum ada data tabungan
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Catat setoran tabungan per pengurus OSIS.
                </p>
                {canManage && (
                  <Button size="sm" onClick={() => openCreateForm()}>
                    <Plus className="h-3.5 w-3.5" />
                    Catat Tabungan
                  </Button>
                )}
              </div>
            ) : filteredGrups.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <PiggyBank className="mx-auto h-9 w-9 text-[var(--gray)] opacity-60" />
                <div className="text-base font-extrabold">
                  {hanyaSaya && !hasFilters
                    ? "Belum ada tabungan atas namamu"
                    : "Tidak ada data yang cocok dengan filter"}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {hasFilters && (
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Filter
                    </Button>
                  )}
                  {showLingkupToggle && hanyaSaya && (
                    <Button variant="yellow" size="sm" onClick={toggleLingkup}>
                      <Users className="h-3.5 w-3.5" />
                      Lihat Tabungan Semua Pengurus
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {filteredGrups.map((g) => {
                  const isOpen = openGrups.has(g.kunci);
                  const isHariExpanded = expandedHariGrups.has(g.kunci);
                  const sudahSemua = g.rows.length > 0 && g.belum === 0;
                  const isMine = milikSaya(g.nama);
                  const canCollapseDays = g.hariGroups.length > DEFAULT_HARI_LIMIT;
                  const visibleHari =
                    !canCollapseDays || isHariExpanded
                      ? g.hariGroups
                      : g.hariGroups.slice(0, DEFAULT_HARI_LIMIT);

                  return (
                    <div
                      key={g.kunci}
                      className={cn(
                        "overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] shadow-[3px_3px_0_var(--sh)]",
                        isMine && "ring-2 ring-[var(--green)]/70",
                      )}
                    >
                      {/* Accordion Header */}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-expanded={isOpen}
                        onClick={() => toggleCardOpen(g.kunci)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleCardOpen(g.kunci);
                          }
                        }}
                        className="flex items-center justify-between gap-3 p-3.5 sm:p-4 cursor-pointer transition-colors hover:bg-[var(--paper-2)]/60"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]",
                              sudahSemua
                                ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                : "bg-[var(--yellow)] text-[var(--on-yellow)]",
                            )}
                          >
                            <PiggyBank className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="truncate text-sm font-black">
                                {g.nama}
                              </h3>
                              {isMine && (
                                <Badge
                                  variant="green"
                                  className="px-1.5 py-0 text-[9px]"
                                >
                                  Saya
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--gray)]">
                              <span className="tabular">
                                {g.rows.length} transaksi ·{" "}
                                {g.hariGroups.length} hari
                              </span>
                              <span
                                className={cn(
                                  "tabular font-extrabold",
                                  sudahSemua
                                    ? "text-[var(--green)]"
                                    : "text-[var(--red)]",
                                )}
                              >
                                {sudahSemua
                                  ? "Lunas ceklis ✓"
                                  : `${g.belum} blm ceklis`}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Badge
                            variant={g.total >= 0 ? "yellow" : "default"}
                            className="tabular text-xs font-black px-3 py-1"
                          >
                            {formatRupiah(g.total)}
                            {sudahSemua ? " ✓" : ""}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title={`Cetak / PDF tabungan ${g.nama}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePrintGroup(g);
                            }}
                          >
                            <Printer className="h-4 w-4" />
                          </Button>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-[var(--gray)]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[var(--gray)]" />
                          )}
                        </div>
                      </div>

                      {/* Accordion Body */}
                      {isOpen && (
                        <div className="border-t-2 border-[var(--line)] bg-[var(--paper-2)]/40 p-3.5 sm:p-4 space-y-3">
                          {/* Submeta */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="tabular text-[10px]"
                            >
                              {g.rows.length} transaksi
                            </Badge>
                            <Badge
                              variant="outline"
                              className="tabular text-[10px]"
                            >
                              {g.hariGroups.length} hari
                            </Badge>
                            <Badge
                              variant={sudahSemua ? "green" : "default"}
                              className="tabular text-[10px]"
                            >
                              {sudahSemua
                                ? "Semua sudah ceklis"
                                : `${g.belum} belum ceklis`}
                            </Badge>
                            {canCollapseDays && !isHariExpanded && (
                              <Badge
                                variant="secondary"
                                className="tabular text-[10px]"
                              >
                                Menampilkan {visibleHari.length} hari terbaru
                              </Badge>
                            )}
                          </div>

                          {/* Grouped by Date */}
                          <div className="space-y-2.5">
                            {visibleHari.map((h) => {
                              const netPos = h.net >= 0;
                              return (
                                <section
                                  key={h.tanggal}
                                  className="overflow-hidden rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]"
                                >
                                  <header className="flex items-center justify-between gap-2 border-b-2 border-[var(--line)] bg-[var(--paper-2)]/70 px-3 py-2 text-xs font-black">
                                    <span className="inline-flex items-center gap-1.5 truncate">
                                      <CalendarDays className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                                      <span className="truncate">
                                        {fmtTanggalHari(h.tanggal)}
                                      </span>
                                    </span>
                                    <span className="flex items-center gap-2 shrink-0">
                                      <span
                                        className={cn(
                                          "tabular",
                                          netPos
                                            ? "text-[var(--green)]"
                                            : "text-[var(--red)]",
                                        )}
                                      >
                                        {netPos ? "+" : "−"}{" "}
                                        {formatRupiah(Math.abs(h.net))}
                                      </span>
                                      <Badge
                                        variant="outline"
                                        className="tabular px-1.5 py-0 text-[10px]"
                                      >
                                        {h.items.length}×
                                      </Badge>
                                    </span>
                                  </header>

                                  <div className="divide-y divide-[var(--line)]">
                                    {h.items.map((r) => {
                                      const keluar = isTabunganKeluar(r);
                                      const canToggle =
                                        canManage || milikSaya(r.nama);
                                      const isToggling = pendingCekIds.has(r.id);

                                      return (
                                        <div
                                          key={r.id}
                                          role="button"
                                          tabIndex={0}
                                          onClick={() => setDetailRow(r)}
                                          {...bindContextMenu(() => ({
                                            title: r.nama,
                                            subtitle: `${keluar ? "−" : "+"} ${formatRupiah(r.nominal)} · ${fmtTanggalPendek(r.tanggal)}`,
                                            badge: keluar ? "Tarik" : "Setor",
                                            items: [
                                              {
                                                label: "Lihat Detail",
                                                icon: Eye,
                                                tone: "blue",
                                                onSelect: () => setDetailRow(r),
                                              },
                                              {
                                                label: r.cek
                                                  ? "Batal Ceklis"
                                                  : "Tandai Ceklis",
                                                icon: Check,
                                                tone: "green",
                                                hidden: !canToggle,
                                                disabled: isToggling,
                                                onSelect: () => handleToggleCek(r),
                                              },
                                              {
                                                label: "Salin Ringkasan",
                                                icon: Copy,
                                                onSelect: () =>
                                                  copyToClipboard(
                                                    `${r.nama} — ${keluar ? "-" : "+"}${formatRupiah(r.nominal)} (${fmtTanggalPendek(r.tanggal)})`,
                                                    "Ringkasan tabungan disalin!",
                                                  ),
                                              },
                                              { type: "separator" },
                                              {
                                                label: "Edit Transaksi",
                                                icon: Pencil,
                                                tone: "yellow",
                                                hidden: !canManage,
                                                onSelect: () => openEditForm(r),
                                              },
                                              {
                                                label: "Hapus Transaksi",
                                                icon: Trash2,
                                                danger: true,
                                                hidden: !canManage,
                                                onSelect: () => setDeleteTarget(r),
                                              },
                                            ],
                                          }))}
                                          onKeyDown={(e) => {
                                            if (
                                              e.key === "Enter" ||
                                              e.key === " "
                                            ) {
                                              e.preventDefault();
                                              setDetailRow(r);
                                            }
                                          }}
                                          className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-[var(--paper-2)]/50 cursor-pointer"
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <button
                                              type="button"
                                              disabled={
                                                !canToggle || isToggling
                                              }
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleToggleCek(r);
                                              }}
                                              title={
                                                canToggle
                                                  ? r.cek
                                                    ? "Sudah diceklis — klik untuk batalkan"
                                                    : "Belum diceklis — klik untuk tandai"
                                                  : r.cek
                                                    ? "Sudah diceklis"
                                                    : "Belum diceklis"
                                              }
                                              className={cn(
                                                "flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 transition-all",
                                                r.cek
                                                  ? "border-[var(--green)] bg-[var(--green)] text-white"
                                                  : "border-[var(--bd)] bg-[var(--surface)] text-[var(--gray)]",
                                                canToggle
                                                  ? "cursor-pointer hover:scale-105"
                                                  : "cursor-default opacity-75",
                                              )}
                                            >
                                              {isToggling ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                              ) : r.cek ? (
                                                <Check className="h-4 w-4" />
                                              ) : (
                                                <Minus className="h-3.5 w-3.5" />
                                              )}
                                            </button>

                                            <div className="min-w-0">
                                              <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                  className={cn(
                                                    "tabular text-sm font-black",
                                                    keluar
                                                      ? "text-[var(--red)]"
                                                      : "text-[var(--green)]",
                                                  )}
                                                >
                                                  {keluar ? "−" : "+"}{" "}
                                                  {formatRupiah(r.nominal)}
                                                </span>
                                                <span className="text-xs font-semibold text-[var(--gray)]">
                                                  Saldo:{" "}
                                                  <b className="tabular text-[var(--ink)]">
                                                    {formatRupiah(r._total)}
                                                  </b>
                                                </span>
                                              </div>
                                              {r.pengunggah && (
                                                <div className="text-[11px] font-semibold text-[var(--gray)]">
                                                  oleh {r.pengunggah}
                                                </div>
                                              )}
                                            </div>
                                          </div>

                                          {canManage && (
                                            <div
                                              className="flex items-center gap-1 shrink-0"
                                              onClick={(e) =>
                                                e.stopPropagation()
                                              }
                                            >
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                title="Edit"
                                                onClick={() => openEditForm(r)}
                                              >
                                                <Pencil className="h-3.5 w-3.5" />
                                              </Button>
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                title="Hapus"
                                                className="text-[var(--red)] hover:text-[var(--red)]"
                                                onClick={() =>
                                                  setDeleteTarget(r)
                                                }
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </Button>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </section>
                              );
                            })}
                          </div>

                          {/* Card Footer Actions */}
                          {(canManage || isMine || canCollapseDays) && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {canManage && (
                                  <Button
                                    type="button"
                                    variant="yellow"
                                    size="sm"
                                    onClick={() => openCreateForm(g.nama)}
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Setor
                                  </Button>
                                )}
                                {canCollapseDays && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => toggleHariExpand(g.kunci)}
                                  >
                                    {isHariExpanded
                                      ? `Ringkas (${DEFAULT_HARI_LIMIT} hari)`
                                      : `Lihat semua (${g.hariGroups.length} hari)`}
                                  </Button>
                                )}
                              </div>

                              {isMine && (
                                <Badge variant="green">
                                  <UserCheck className="h-3 w-3" />
                                  Milik sendiri
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {showLingkupToggle && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={toggleLingkup}
                    >
                      {hanyaSaya ? (
                        <>
                          <Users className="h-4 w-4" />
                          <span>Lihat tabungan semua pengurus</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-4 w-4" />
                          <span>Kembali ke tabunganku</span>
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </>
            )}
          </OsisPanel>
        </section>
      </OsisWorkspace>

      {/* Transaction Detail Modal */}
      <OsisDetailDialog
        open={Boolean(detailRow)}
        onOpenChange={(o) => !o && setDetailRow(null)}
        title="Detail Tabungan"
        subtitle={
          detailRow
            ? `${detailRow.nama} · ${fmtTanggalPendek(detailRow.tanggal)}`
            : undefined
        }
        icon={PiggyBank}
        iconTone={
          detailRow && isTabunganKeluar(detailRow) ? "red" : "green"
        }
        size="sm"
        footer={
          detailRow
            ? (() => {
                const canToggle = canManage || milikSaya(detailRow.nama);
                return (
                  <>
                    {canToggle && (
                      <Button
                        size="sm"
                        variant={detailRow.cek ? "outline" : "yellow"}
                        disabled={pendingCekIds.has(detailRow.id)}
                        onClick={() => handleToggleCek(detailRow)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {detailRow.cek ? "Batal Ceklis" : "Ceklis"}
                      </Button>
                    )}
                    {canManage && (
                      <>
                        <Button
                          size="sm"
                          variant="yellow"
                          onClick={() => openEditForm(detailRow)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeleteTarget(detailRow)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </Button>
                      </>
                    )}
                  </>
                );
              })()
            : undefined
        }
      >
        {detailRow && (() => {
          const keluar = isTabunganKeluar(detailRow);
          return (
            <>
              <OsisDetailHero
                tone={keluar ? "keluar" : "masuk"}
                chips={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={keluar ? "default" : "green"}>
                      {keluar ? "Penarikan" : "Setoran"}
                    </Badge>
                    <Badge variant={detailRow.cek ? "green" : "yellow"}>
                      {detailRow.cek ? "Sudah diceklis ✓" : "Belum diceklis"}
                    </Badge>
                  </div>
                }
                title={detailRow.nama}
                subtitle={fmtTanggalPendek(detailRow.tanggal)}
              >
                  <div
                    className={cn(
                      "tabular text-2xl font-black tracking-tight pt-0.5",
                      keluar
                        ? "text-[var(--tone-red-fg)]"
                        : "text-[var(--tone-green-fg)]",
                    )}
                  >
                    {keluar ? "−" : "+"} {formatRupiah(detailRow.nominal)}
                  </div>
                </OsisDetailHero>

                <div className="grid grid-cols-2 gap-2.5">
                  <OsisKvTile
                    icon={CalendarDays}
                    tone="blue"
                    label="Tanggal"
                    value={fmtTanggalPendek(detailRow.tanggal)}
                  />
                  <OsisKvTile
                    icon={PiggyBank}
                    tone="yellow"
                    label="Saldo Jalan"
                    value={
                      <span className="tabular">
                        {formatRupiah(detailRow._total)}
                      </span>
                    }
                  />
                  <OsisKvTile
                    icon={Clock}
                    tone="green"
                    label="Dibuat"
                    value={fmtTanggalWaktu(detailRow.created_at)}
                  />
                  <OsisKvTile
                    icon={UserCheck}
                    tone="purple"
                    label="Diupload Oleh"
                    value={detailRow.pengunggah || "-"}
                  />
                </div>
              </>
            );
          })()}
      </OsisDetailDialog>

      {/* Add / Edit Form Bottom Sheet */}
      <OsisSheet
        open={formOpen}
        onOpenChange={(o) => {
          if (!o) {
            setFormOpen(false);
            setEditingRow(null);
          }
        }}
        title={editingRow ? "Edit Transaksi Tabungan" : "Tambah Transaksi Tabungan"}
        subtitle="Pilih jenis setoran atau penarikan dan nama pengurus dari daftar anggota."
        icon={PiggyBank}
        iconTone={form.jenis === "keluar" ? "red" : "green"}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFormOpen(false);
                setEditingRow(null);
              }}
              disabled={saveMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="tabungan-form"
              disabled={saveMutation.isPending || formSaldoInfo.saldoKurang}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {editingRow
                  ? "Simpan Perubahan"
                  : form.jenis === "keluar"
                    ? "Simpan Penarikan"
                    : "Simpan Setoran"}
              </span>
            </Button>
          </>
        }
      >
        <form
          id="tabungan-form"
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
              onClick={() => setForm((p) => ({ ...p, jenis: "masuk" }))}
              className={cn(
                "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
                form.jenis === "masuk"
                  ? "border-[var(--bd)] bg-[var(--green)] text-white shadow-[3px_3px_0_var(--sh)]"
                  : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
              )}
            >
              <ArrowDownLeft className="h-4 w-4" />
              Setoran (+)
            </button>
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, jenis: "keluar" }))}
              className={cn(
                "flex items-center justify-center gap-2 rounded-[14px] border-[2.5px] py-2.5 text-sm font-black transition-all cursor-pointer",
                form.jenis === "keluar"
                  ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[3px_3px_0_var(--sh)]"
                  : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
              )}
            >
              <ArrowUpRight className="h-4 w-4" />
              Penarikan (−)
            </button>
          </div>

          {/* Searchable Member Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Nama Penabung *</Label>
              {namaLocked && !editingRow && (
                <button
                  type="button"
                  onClick={() => setNamaLocked(false)}
                  className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
                >
                  Ganti penabung
                </button>
              )}
            </div>

            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded-[14px] border-2 px-3 py-2 text-xs font-extrabold",
                form.nama
                  ? "border-[var(--bd)] bg-[var(--yellow)]/25"
                  : "border-dashed border-[var(--bd)] bg-[var(--paper-2)]/60 text-[var(--gray)]",
              )}
            >
              <span className="truncate">
                {form.nama || "Belum dipilih — ketuk nama di bawah"}
              </span>
              {form.nama && (
                <Badge variant="dark" className="text-[10px]">
                  Terpilih
                </Badge>
              )}
            </div>

            {!namaLocked && (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
                  <Input
                    value={namaSearch}
                    onChange={(e) => setNamaSearch(e.target.value)}
                    placeholder="Cari nama dari daftar anggota..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>

                <div className="max-h-44 overflow-y-auto rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                  {anggotaQuery.isLoading ? (
                    <div className="p-4 text-center text-xs font-semibold text-[var(--gray)]">
                      Memuat daftar anggota...
                    </div>
                  ) : pickerRosterByYear.length === 0 ? (
                    <div className="p-4 text-center text-xs font-semibold text-[var(--gray)]">
                      Tidak ada nama yang cocok.
                    </div>
                  ) : (
                    pickerRosterByYear.map((group) => (
                      <div key={group.tahun}>
                        <div className="sticky top-0 flex items-center justify-between border-y border-[var(--line)] bg-[var(--paper-2)] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--gray)] first:border-t-0">
                          <span>Periode {group.tahun}</span>
                          <span>{group.names.length}</span>
                        </div>
                        <div className="divide-y divide-[var(--line)]">
                          {group.names.map((n) => {
                            const selected =
                              normNama(n) === normNama(form.nama);
                            return (
                              <button
                                key={`${group.tahun}-${n}`}
                                type="button"
                                onClick={() =>
                                  setForm((p) => ({ ...p, nama: n }))
                                }
                                className={cn(
                                  "flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer",
                                  selected
                                    ? "bg-[var(--yellow)]/35 font-black"
                                    : "hover:bg-[var(--paper-2)]/70",
                                )}
                              >
                                <span
                                  className={cn(
                                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--bd)]",
                                    selected
                                      ? "bg-[var(--ink)] text-[var(--paper)]"
                                      : "bg-transparent",
                                  )}
                                >
                                  {selected && (
                                    <Check className="h-2.5 w-2.5" />
                                  )}
                                </span>
                                <span className="truncate">{n}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Tanggal & Nominal */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tabTanggal">Tanggal *</Label>
              <OsisDatePicker
                id="tabTanggal"
                type="date"
                required
                value={form.tanggal}
                onChange={(v) =>
                  setForm((p) => ({ ...p, tanggal: v }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tabNominal">Nominal (Rp) *</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                  Rp
                </span>
                <Input
                  id="tabNominal"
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

          {form.nama.trim() && (
            <div
              className={cn(
                "rounded-[14px] border-2 px-3 py-2.5 text-xs font-bold space-y-1",
                formSaldoInfo.saldoKurang
                  ? "border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]"
                  : "border-dashed border-[var(--bd)] bg-[var(--paper-2)]/70 text-[var(--ink)]",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Saldo tersedia {form.nama.trim()}:{" "}
                  <b className="tabular">
                    {formatRupiah(formSaldoInfo.saldoTanpaEdit)}
                  </b>
                </span>
                {formSaldoInfo.nominal > 0 && (
                  <span className="tabular font-black">
                    Sesudah: {formatRupiah(formSaldoInfo.saldoSetelah)}
                  </span>
                )}
              </div>
              {formSaldoInfo.saldoSetelah < 0 && (
                <p className="text-[11px] font-extrabold">
                  Penarikan melebihi saldo tersedia — saldo tabungan tidak boleh
                  minus.
                </p>
              )}
              {formSaldoInfo.saldoAsalSetelah < 0 && (
                <p className="text-[11px] font-extrabold">
                  Memindahkan setoran ini membuat saldo {editingRow?.nama}{" "}
                  menjadi minus ({formatRupiah(formSaldoInfo.saldoAsalSetelah)}
                  ).
                </p>
              )}
            </div>
          )}
        </form>
      </OsisSheet>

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
      <div id="tabungan-print-area" className="hidden">
        {printGroup && (() => {
          const masukRows = printGroup.rows.filter((r) => !isTabunganKeluar(r));
          const keluarRows = printGroup.rows.filter((r) => isTabunganKeluar(r));
          const masukSum = masukRows.reduce(
            (a, r) => a + (Number(r.nominal) || 0),
            0,
          );
          const keluarSum = keluarRows.reduce(
            (a, r) => a + (Number(r.nominal) || 0),
            0,
          );
          return (
            <div
              style={{
                fontFamily: "Arial, Helvetica, sans-serif",
                color: "#111",
                maxWidth: "700px",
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
                  TABUNGAN PENGURUS OSIS
                </div>
                <div style={{ fontSize: "12px" }}>
                  SMK Taruna Harapan 1 Cipatat — {printGroup.nama}
                </div>
              </div>
              <table
                style={{
                  fontSize: "13px",
                  marginBottom: "12px",
                  width: "100%",
                }}
              >
                <tbody>
                  <tr>
                    <td>Total Setoran ({masukRows.length})</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatRupiah(masukSum)}
                    </td>
                  </tr>
                  <tr>
                    <td>Total Penarikan ({keluarRows.length})</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatRupiah(keluarSum)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 900 }}>Saldo Akhir</td>
                    <td style={{ textAlign: "right", fontWeight: 900 }}>
                      {formatRupiah(printGroup.total)}
                    </td>
                  </tr>
                  <tr>
                    <td>Verifikasi Ceklis</td>
                    <td style={{ textAlign: "right" }}>
                      {printGroup.sudah}/{printGroup.rows.length} sudah diceklis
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
                    <th style={{ border: "1px solid #333", padding: "6px" }}>
                      No
                    </th>
                    <th style={{ border: "1px solid #333", padding: "6px" }}>
                      Ceklis
                    </th>
                    <th style={{ border: "1px solid #333", padding: "6px" }}>
                      Tanggal
                    </th>
                    <th style={{ border: "1px solid #333", padding: "6px", textAlign: "right" }}>
                      Setoran
                    </th>
                    <th style={{ border: "1px solid #333", padding: "6px", textAlign: "right" }}>
                      Penarikan
                    </th>
                    <th style={{ border: "1px solid #333", padding: "6px", textAlign: "right" }}>
                      Saldo Jalan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {printGroup.rows.map((r, i) => (
                    <tr key={r.id}>
                      <td style={{ border: "1px solid #333", padding: "6px" }}>
                        {i + 1}
                      </td>
                      <td style={{ border: "1px solid #333", padding: "6px" }}>
                        {r.cek ? "Sudah" : "Belum"}
                      </td>
                      <td style={{ border: "1px solid #333", padding: "6px" }}>
                        {fmtTanggalPendek(r.tanggal)}
                      </td>
                      <td
                        style={{
                          border: "1px solid #333",
                          padding: "6px",
                          textAlign: "right",
                        }}
                      >
                        {isTabunganKeluar(r) ? "-" : formatRupiah(r.nominal)}
                      </td>
                      <td
                        style={{
                          border: "1px solid #333",
                          padding: "6px",
                          textAlign: "right",
                        }}
                      >
                        {isTabunganKeluar(r) ? formatRupiah(r.nominal) : "-"}
                      </td>
                      <td
                        style={{
                          border: "1px solid #333",
                          padding: "6px",
                          textAlign: "right",
                        }}
                      >
                        {formatRupiah(r._total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: "11px", color: "#555", marginTop: "12px" }}>
                Dicetak {new Date().toLocaleString("id-ID")} dari Portal
                Internal OSIS Tarpan One.
              </p>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
