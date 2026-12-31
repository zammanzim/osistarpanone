import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlus,
  CheckCircle2,
  Copy,
  Eye,
  LayoutGrid,
  Link2,
  Link2Off,
  List,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createAnggota,
  deleteAnggota,
  fetchAnggotaList,
  updateAnggota,
  type AnggotaRow,
} from "@/api/anggota";
import { useAuth } from "@/contexts/AuthContext";
import { useViewModePref } from "@/contexts/PreferencesContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { cn, initialsName } from "@/lib/utils";
import {
  OsisDetailHero,
  OsisHero,
  OsisKvTile,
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
import { CardGridSkeleton, ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function tingkatDariKelas(kelas: string | null | undefined): string {
  const s = String(kelas || "").trim();
  if (!s) return "";
  if (/^(XII|12)(?=$|[\s\-_/.])/i.test(s)) return "XII";
  if (/^(XI|11)(?=$|[\s\-_/.])/i.test(s)) return "XI";
  if (/^(X|10)(?=$|[\s\-_/.])/i.test(s)) return "X";
  return "";
}

export function AnggotaPage() {
  const queryClient = useQueryClient();
  const {
    user,
    angkatanAktif,
    angkatanAktifObj,
    angkatanList,
    isLintasAngkatan,
    bisa,
    butuh,
  } = useAuth();

  const canManage = bisa("anggota");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["anggota", "all"],
    queryFn: () => fetchAnggotaList(null),
  });

  const [extraYears, setExtraYears] = React.useState<number[]>([]);
  const [selectedTahun, setSelectedTahun] = React.useState<number | null>(null);
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "semua" | "tertaut" | "belum"
  >("semua");
  const [kelasFilter, setKelasFilter] = React.useState("");
  const [jabatanFilter, setJabatanFilter] = React.useState("");
  const [sortBy, setSortBy] = React.useState<
    "nama" | "nama-desc" | "kelas" | "jabatan"
  >("nama");
  const [viewMode, setViewMode] = useViewModePref<"card" | "table">(
    "anggotaView",
    ["card", "table"],
    "card",
  );

  const [detailItem, setDetailItem] = React.useState<AnggotaRow | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<AnggotaRow | null>(null);
  const [formState, setFormState] = React.useState({
    nama: "",
    kelas: "",
    jabatan: "",
    username: "",
  });

  const [periodeDialogOpen, setPeriodeDialogOpen] = React.useState(false);
  const [periodeInput, setPeriodeInput] = React.useState(
    String(new Date().getFullYear()),
  );

  const [deleteTarget, setDeleteTarget] = React.useState<AnggotaRow | null>(
    null,
  );

  const tahunList = React.useMemo(() => {
    const set = new Set<number>(extraYears);
    for (const r of rows) {
      const t = Number(r.tahun);
      if (Number.isFinite(t) && t > 0) set.add(t);
    }
    const sorted = [...set].sort((a, b) => b - a);
    if (sorted.length === 0) {
      return [angkatanAktifObj?.tahun || new Date().getFullYear()];
    }
    return sorted;
  }, [rows, extraYears, angkatanAktifObj?.tahun]);

  const activeTahun = React.useMemo(() => {
    if (selectedTahun && tahunList.includes(selectedTahun)) {
      return selectedTahun;
    }
    if (angkatanAktifObj?.tahun && tahunList.includes(angkatanAktifObj.tahun)) {
      return angkatanAktifObj.tahun;
    }
    return tahunList[0];
  }, [selectedTahun, tahunList, angkatanAktifObj?.tahun]);

  const rowsPeriode = React.useMemo(
    () => rows.filter((r) => Number(r.tahun) === activeTahun),
    [rows, activeTahun],
  );

  const kelasCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rowsPeriode) {
      const k = String(r.kelas || "").trim();
      if (!k) continue;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "id"));
  }, [rowsPeriode]);

  const jabatanCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rowsPeriode) {
      const j = String(r.jabatan || "").trim();
      if (!j) continue;
      map.set(j, (map.get(j) || 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "id"));
  }, [rowsPeriode]);

  const stats = React.useMemo(() => {
    const total = rowsPeriode.length;
    const tertaut = rowsPeriode.filter((r) =>
      Boolean(String(r.username || "").trim()),
    ).length;
    return { total, tertaut, belum: total - tertaut };
  }, [rowsPeriode]);

  const filteredRows = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    const isTingkat = kelasFilter.startsWith("tingkat:");
    const tingkatTarget = isTingkat ? kelasFilter.slice(8) : "";

    const list = rowsPeriode.filter((a) => {
      if (
        query &&
        ![a.nama, a.jabatan, a.kelas, a.username].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(query),
        )
      ) {
        return false;
      }
      const linked = Boolean(String(a.username || "").trim());
      if (statusFilter === "tertaut" && !linked) return false;
      if (statusFilter === "belum" && linked) return false;
      if (kelasFilter) {
        const k = String(a.kelas || "").trim();
        if (isTingkat) {
          if (tingkatDariKelas(k) !== tingkatTarget) return false;
        } else if (k !== kelasFilter) {
          return false;
        }
      }
      if (jabatanFilter && String(a.jabatan || "").trim() !== jabatanFilter) {
        return false;
      }
      return true;
    });

    const byNama = (x: AnggotaRow, y: AnggotaRow) =>
      String(x.nama || "").localeCompare(String(y.nama || ""), "id");

    list.sort((a, b) => {
      if (sortBy === "nama-desc") return byNama(b, a);
      if (sortBy === "kelas") {
        const cmp = String(a.kelas || "zzz").localeCompare(
          String(b.kelas || "zzz"),
          "id",
        );
        return cmp !== 0 ? cmp : byNama(a, b);
      }
      if (sortBy === "jabatan") {
        const cmp = String(a.jabatan || "zzz").localeCompare(
          String(b.jabatan || "zzz"),
          "id",
        );
        return cmp !== 0 ? cmp : byNama(a, b);
      }
      return byNama(a, b);
    });

    return list;
  }, [rowsPeriode, q, statusFilter, kelasFilter, jabatanFilter, sortBy]);

  const canEditRow = React.useCallback(
    (item: AnggotaRow) => {
      if (!canManage) return false;
      if (isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  function resolveAngkatanIdForTahun(tahun: number): number | null {
    if (isLintasAngkatan) {
      const match =
        angkatanList.find((a) => Number(a.tahun) === tahun) ||
        (tahun <= 2024
          ? angkatanList.find((a) =>
              String(a.kode || "")
                .toUpperCase()
                .includes("ARSIP"),
            )
          : null);
      if (match?.id) return Number(match.id);
    }
    return angkatanAktif;
  }

  const anggotaDraft = useFormDraft({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "anggota",
          editingItem ? `edit:${editingItem.id}` : `create:${activeTahun}`,
        )
      : null,
    active: formOpen,
    data: formState,
    isDirty: (d) => {
      if (editingItem) {
        return (
          d.nama !== (editingItem.nama || "") ||
          d.kelas !== (editingItem.kelas || "") ||
          d.jabatan !== (editingItem.jabatan || "") ||
          d.username !== (editingItem.username || "")
        );
      }
      return Boolean(
        d.nama.trim() ||
          d.kelas.trim() ||
          d.jabatan.trim() ||
          d.username.trim(),
      );
    },
    onRestoreData: (saved) => setFormState(saved),
  });

  function discardAnggotaDraft() {
    anggotaDraft.clearDraft();
    if (editingItem) {
      setFormState({
        nama: editingItem.nama || "",
        kelas: editingItem.kelas || "",
        jabatan: editingItem.jabatan || "",
        username: editingItem.username || "",
      });
    } else {
      setFormState({ nama: "", kelas: "", jabatan: "", username: "" });
    }
    toast.info("Draft anggota dibuang.");
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (editingItem) {
        await updateAnggota({
          userId: user.id,
          id: editingItem.id,
          nama: formState.nama,
          jabatan: formState.jabatan,
          kelas: formState.kelas,
          username: formState.username,
        });
      } else {
        await createAnggota({
          userId: user.id,
          tahun: activeTahun,
          nama: formState.nama,
          jabatan: formState.jabatan,
          kelas: formState.kelas,
          username: formState.username,
          angkatanId: resolveAngkatanIdForTahun(activeTahun),
        });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["anggota"] });
      void aktivitasCatat("simpan_anggota", "Anggota", formState.nama, user);
      toast.success(
        editingItem ? "Anggota diperbarui!" : "Anggota ditambahkan!",
      );
      anggotaDraft.clearDraft();
      setFormOpen(false);
      setEditingItem(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: AnggotaRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteAnggota({ userId: user.id, id: item.id });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["anggota"] });
      void aktivitasCatat("hapus_anggota", "Anggota", item.nama, user);
      toast.success("Anggota dihapus.");
      setDeleteTarget(null);
      if (detailItem?.id === item.id) setDetailItem(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  function openCreateForm() {
    if (!butuh("anggota")) return;
    if (!isLintasAngkatan && angkatanAktif) {
      const target =
        angkatanList.find((a) => Number(a.tahun) === activeTahun) || null;
      if (target && Number(target.id) !== Number(angkatanAktif)) {
        toast.info(
          `Periode ${activeTahun} milik ${target.nama} (mode hanya lihat).`,
        );
        return;
      }
    }
    setEditingItem(null);
    setFormState({ nama: "", kelas: "", jabatan: "", username: "" });
    setFormOpen(true);
  }

  function openEditForm(item: AnggotaRow) {
    if (!butuh("anggota")) return;
    if (!canEditRow(item)) {
      toast.info("Data anggota ini milik angkatan lain (hanya lihat).");
      return;
    }
    setEditingItem(item);
    setFormState({
      nama: item.nama || "",
      kelas: item.kelas || "",
      jabatan: item.jabatan || "",
      username: item.username || "",
    });
    setFormOpen(true);
  }

  function handleAddPeriode(e: React.FormEvent) {
    e.preventDefault();
    const thn = parseInt(periodeInput.trim(), 10);
    if (!Number.isFinite(thn) || thn < 2000 || thn > 2100) {
      toast.error("Tahun harus antara 2000–2100.");
      return;
    }
    setExtraYears((prev) => (prev.includes(thn) ? prev : [...prev, thn]));
    setSelectedTahun(thn);
    setPeriodeDialogOpen(false);
    toast.info(`Periode ${thn} siap — tambahkan anggota sekarang.`);
  }

  function resetFilters() {
    setQ("");
    setStatusFilter("semua");
    setKelasFilter("");
    setJabatanFilter("");
    setSortBy("nama");
  }

  const hasFilters = Boolean(
    q.trim() ||
      statusFilter !== "semua" ||
      kelasFilter ||
      jabatanFilter ||
      sortBy !== "nama",
  );

  const activePanelFilterCount =
    (statusFilter !== "semua" ? 1 : 0) +
    (kelasFilter ? 1 : 0) +
    (jabatanFilter ? 1 : 0) +
    (sortBy !== "nama" ? 1 : 0);

  const periodeSwitcher = (
    <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2">
      <div className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
        Periode Roster
      </div>
      <Select
        value={String(activeTahun)}
        onValueChange={(v) => setSelectedTahun(Number(v))}
      >
        <SelectTrigger className="h-9 bg-[var(--yellow)] text-[var(--on-yellow)] text-xs font-black">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {tahunList.map((t) => (
            <SelectItem key={t} value={String(t)}>
              Periode {t}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Top-Nav Integrated Search & Filter Drawer */}
      <OsisSearchBar
        value={q}
        onChange={setQ}
        placeholder="Cari nama, jabatan, kelas, atau username..."
        filterTitle="Filter & Urutkan"
        activeFilterCount={activePanelFilterCount}
        showReset={hasFilters}
        onReset={resetFilters}
      >
        <div className="osis-sb-field full-row">
          <label>Status Akun</label>
          <div className="osis-sb-pills">
            {(
              [
                ["semua", "Semua"],
                ["tertaut", "Tertaut Akun"],
                ["belum", "Belum Tertaut"],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={cn("osis-sb-pill", statusFilter === val && "on")}
                aria-pressed={statusFilter === val}
                onClick={() => setStatusFilter(val)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <div className="osis-sb-field grow">
          <label htmlFor="anggFilterKelas">Kelas / Tingkat</label>
          <OsisDropdown
            id="anggFilterKelas"
            size="sm"
            value={kelasFilter}
            onChange={setKelasFilter}
            options={[
              { value: "", label: "Semua kelas" },
              ...["XII", "XI", "X"].map((t) => ({
                value: `tingkat:${t}`,
                label: `Semua Kelas ${t}`,
                group: "Per Tingkat",
              })),
              ...kelasCounts.map((k) => ({
                value: k.name,
                label: `${k.name} (${k.count})`,
                group: "Per Kelas",
              })),
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label htmlFor="anggFilterSort">Urutkan</label>
          <OsisDropdown
            id="anggFilterSort"
            size="sm"
            value={sortBy}
            onChange={(val) =>
              setSortBy(val as "nama" | "nama-desc" | "kelas" | "jabatan")
            }
            options={[
              { value: "nama", label: "Nama A–Z" },
              { value: "nama-desc", label: "Nama Z–A" },
              { value: "kelas", label: "Kelas A–Z" },
              { value: "jabatan", label: "Jabatan A–Z" },
            ]}
          />
        </div>
      </OsisSearchBar>

      {/* OSIS Signature Hero */}
      <OsisHero
        icon={Users}
        iconTone="yellow"
        kicker="DATA PENGURUS"
        title="ROSTER ANGGOTA OSIS"
        subtitle="Daftar anggota dan pengurus OSIS yang disusun berdasarkan kelas dan sekbid, untuk memudahkan pendataan serta mengetahui tanggung jawab anggota dalam setiap bidang."
      />

      <OsisFab
        actions={
          canManage
            ? [
                {
                  id: "add-anggota",
                  label: "Tambah Anggota",
                  icon: Plus,
                  primary: true,
                  onClick: openCreateForm,
                },
                {
                  id: "add-periode",
                  label: "Periode Baru",
                  icon: CalendarPlus,
                  onClick: () => setPeriodeDialogOpen(true),
                },
              ]
            : []
        }
      />

      {/* Workspace 2-Kolom 70% Kiri (Daftar Anggota) / 30% Kanan (Periode, Stat & Filter Cepat) */}
      <OsisWorkspace
        mainLabel="Daftar Anggota"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <aside className="osis-side">
          {/* Periode Switcher (Desktop di sidebar kanan; Mobile dipindah ke tab Daftar Anggota) */}
          <div className="hidden min-[960px]:block">{periodeSwitcher}</div>

          {/* KPI Cards */}
          <div className="osis-side-stats grid grid-cols-3 gap-2.5">
            <OsisStatCard
              label="Total Roster"
              value={stats.total}
              sub={`Periode ${activeTahun}`}
              icon={Users}
              tone="blue"
              className="min-[960px]:col-span-2"
              active={statusFilter === "semua"}
              onClick={() => {
                setStatusFilter("semua");
                setMobileTab("main");
              }}
            />
            <OsisStatCard
              label="Akun Tertaut"
              value={stats.tertaut}
              sub="Punya username"
              icon={Link2}
              tone="green"
              surface="mint"
              valueClassName="text-[var(--green)]"
              active={statusFilter === "tertaut"}
              onClick={() => {
                setStatusFilter((s) => (s === "tertaut" ? "semua" : "tertaut"));
                setMobileTab("main");
              }}
            />
            <OsisStatCard
              label="Belum Tertaut"
              value={stats.belum}
              sub="Perlu penautan"
              icon={Link2Off}
              tone="red"
              valueClassName="text-[var(--red)]"
              active={statusFilter === "belum"}
              onClick={() => {
                setStatusFilter((s) => (s === "belum" ? "semua" : "belum"));
                setMobileTab("main");
              }}
            />
          </div>

          {/* Filter Cepat Tingkat & Jabatan */}
          <div className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] pb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                Filter Cepat
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] cursor-pointer hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {["X", "XI", "XII"].map((t) => {
                const active = kelasFilter === `tingkat:${t}`;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setKelasFilter(active ? "" : `tingkat:${t}`);
                      setMobileTab("main");
                    }}
                    className="cursor-pointer"
                  >
                    <Badge variant={active ? "yellow" : "outline"}>
                      Kelas {t}
                    </Badge>
                  </button>
                );
              })}
              {jabatanCounts.slice(0, 8).map((j) => {
                const active = jabatanFilter === j.name;
                return (
                  <button
                    key={j.name}
                    type="button"
                    onClick={() => {
                      setJabatanFilter(active ? "" : j.name);
                      setMobileTab("main");
                    }}
                    className="cursor-pointer"
                  >
                    <Badge variant={active ? "default" : "secondary"}>
                      {j.name} ({j.count})
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="osis-main">
          {/* Periode Switcher khusus mobile di tab pertama (Daftar Anggota) */}
          <div className="min-[960px]:hidden">{periodeSwitcher}</div>

          {/* Toolbar Ringkas: Counter + Mode Tampilan */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--gray)]">
              Menampilkan{" "}
              <b className="font-black text-[var(--ink)]">{filteredRows.length}</b>{" "}
              anggota
            </span>

            <div className="agenda-view-toggle" role="group" aria-label="Mode tampilan">
              <button
                type="button"
                className={cn("agenda-view-btn", viewMode === "card" && "active")}
                onClick={() => setViewMode("card")}
                title="Tampilan Kartu"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={cn("agenda-view-btn", viewMode === "table" && "active")}
                onClick={() => setViewMode("table")}
                title="Tampilan Tabel"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

      {/* Main Content */}
      {isLoading ? (
        viewMode === "card" ? (
          <CardGridSkeleton count={6} cols={3} mediaAspect="none" />
        ) : (
          <ListRowsSkeleton rows={6} />
        )
      ) : error ? (
        <Card>
          <CardContent className="p-8 text-center text-sm font-bold text-[var(--red)]">
            Gagal memuat daftar anggota. Cek koneksi internet.
          </CardContent>
        </Card>
      ) : filteredRows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <Users className="mx-auto h-10 w-10 text-[var(--gray)] opacity-60" />
            <div className="text-base font-extrabold">
              Tidak ada anggota ditemukan
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {hasFilters
                ? "Coba ubah atau reset filter pencarian."
                : `Belum ada anggota di periode ${activeTahun}.`}
            </p>
          </CardContent>
        </Card>
      ) : viewMode === "card" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRows.map((a) => {
            const linked = Boolean(String(a.username || "").trim());
            const isMe =
              linked &&
              String(user?.username || "").toLowerCase() ===
                String(a.username || "").toLowerCase();
            const editable = canEditRow(a);

            return (
              <Card
                key={a.id}
                interactive
                onClick={() => setDetailItem(a)}
                {...bindContextMenu(() => ({
                  title: a.nama,
                  subtitle: [a.jabatan, a.kelas].filter(Boolean).join(" · ") || "Pengurus OSIS",
                  badge: linked ? `@${a.username}` : "Anggota",
                  items: [
                    {
                      label: "Lihat Detail",
                      icon: Eye,
                      tone: "blue",
                      onSelect: () => setDetailItem(a),
                    },
                    {
                      label: "Salin Nama",
                      icon: Copy,
                      onSelect: () => copyToClipboard(a.nama, "Nama disalin!"),
                    },
                    {
                      label: "Salin Username",
                      icon: Link2,
                      tone: "green",
                      hidden: !linked,
                      onSelect: () =>
                        copyToClipboard(`@${a.username}`, "Username disalin!"),
                    },
                    { type: "separator" },
                    {
                      label: "Edit Anggota",
                      icon: Pencil,
                      tone: "yellow",
                      hidden: !editable,
                      onSelect: () => openEditForm(a),
                    },
                    {
                      label: "Hapus Anggota",
                      icon: Trash2,
                      danger: true,
                      hidden: !editable,
                      onSelect: () => setDeleteTarget(a),
                    },
                  ],
                }))}
                className="overflow-hidden"
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border-2 border-[var(--bd)] text-sm font-black shadow-[2px_2px_0_var(--sh)]",
                        linked
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "bg-[var(--paper-2)] text-[var(--gray)]",
                      )}
                    >
                      {initialsName(a.nama)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-black">
                          {a.nama}
                        </h3>
                        {isMe && (
                          <Badge variant="dark" className="px-1.5 py-0 text-[9px]">
                            Saya
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs font-bold text-[var(--gray)]">
                        {a.jabatan || "Tanpa jabatan"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--line)] pt-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {a.kelas && (
                        <Badge variant="outline">{a.kelas}</Badge>
                      )}
                      {linked ? (
                        <Badge variant="green">@{a.username}</Badge>
                      ) : (
                        <Badge variant="secondary">Belum tertaut</Badge>
                      )}
                    </div>

                    {editable && (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditForm(a)}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(a)}
                          title="Hapus"
                          className="text-[var(--red)] hover:text-[var(--red)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                <tr>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Jabatan</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Username</th>
                  {canManage && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[var(--line)]">
                {filteredRows.map((a) => {
                  const linked = Boolean(String(a.username || "").trim());
                  const editable = canEditRow(a);
                  return (
                    <tr
                      key={a.id}
                      onClick={() => setDetailItem(a)}
                      {...bindContextMenu(() => ({
                        title: a.nama,
                        subtitle: [a.jabatan, a.kelas].filter(Boolean).join(" · ") || "Pengurus OSIS",
                        badge: linked ? `@${a.username}` : "Anggota",
                        items: [
                          {
                            label: "Lihat Detail",
                            icon: Eye,
                            tone: "blue",
                            onSelect: () => setDetailItem(a),
                          },
                          {
                            label: "Salin Nama",
                            icon: Copy,
                            onSelect: () => copyToClipboard(a.nama, "Nama disalin!"),
                          },
                          {
                            label: "Salin Username",
                            icon: Link2,
                            tone: "green",
                            hidden: !linked,
                            onSelect: () =>
                              copyToClipboard(`@${a.username}`, "Username disalin!"),
                          },
                          { type: "separator" },
                          {
                            label: "Edit Anggota",
                            icon: Pencil,
                            tone: "yellow",
                            hidden: !editable,
                            onSelect: () => openEditForm(a),
                          },
                          {
                            label: "Hapus Anggota",
                            icon: Trash2,
                            danger: true,
                            hidden: !editable,
                            onSelect: () => setDeleteTarget(a),
                          },
                        ],
                      }))}
                      className="cursor-pointer transition-colors hover:bg-[var(--paper-2)]/60"
                    >
                      <td className="px-4 py-3 font-extrabold">{a.nama}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--gray)]">
                        {a.jabatan || "-"}
                      </td>
                      <td className="px-4 py-3 font-bold">{a.kelas || "-"}</td>
                      <td className="px-4 py-3">
                        {linked ? (
                          <Badge variant="green">@{a.username}</Badge>
                        ) : (
                          <Badge variant="secondary">Belum</Badge>
                        )}
                      </td>
                      {canManage && (
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {editable && (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => openEditForm(a)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-[var(--red)]"
                                onClick={() => setDeleteTarget(a)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
        </section>
      </OsisWorkspace>

      {/* Detail Dialog (Universal OsisDetailDialog) */}
      <OsisDetailDialog
        open={Boolean(detailItem)}
        onOpenChange={(o) => !o && setDetailItem(null)}
        title="Detail Anggota"
        subtitle={detailItem?.nama || undefined}
        icon={UserCheck}
        iconTone={detailItem?.username ? "green" : "yellow"}
        size="md"
        footer={
          detailItem && canEditRow(detailItem) ? (
            <>
              <Button
                variant="yellow"
                size="sm"
                onClick={() => {
                  const target = detailItem;
                  setDetailItem(null);
                  openEditForm(target);
                }}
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
            <OsisDetailHero
                tone={detailItem.username ? "masuk" : "yellow"}
                chips={
                  <>
                    <Badge variant="yellow">Periode {detailItem.tahun}</Badge>
                    <Badge variant={detailItem.username ? "green" : "default"}>
                      {detailItem.username ? "Akun Tertaut" : "Belum Tertaut"}
                    </Badge>
                  </>
                }
                title={detailItem.nama}
                subtitle={`${detailItem.jabatan || "Pengurus OSIS"}${detailItem.kelas ? ` · ${detailItem.kelas}` : ""}`}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <OsisKvTile
                  label="Jabatan"
                  value={detailItem.jabatan || "-"}
                  icon={UserCheck}
                  tone="blue"
                />
                <OsisKvTile
                  label="Kelas"
                  value={`${detailItem.kelas || "-"}${tingkatDariKelas(detailItem.kelas) ? ` (${tingkatDariKelas(detailItem.kelas)})` : ""}`}
                  icon={Users}
                  tone="yellow"
                />
                <OsisKvTile
                  label="Username Akun"
                  value={
                    detailItem.username
                      ? `@${detailItem.username}`
                      : "Belum ditautkan"
                  }
                  icon={detailItem.username ? Link2 : Link2Off}
                  tone={detailItem.username ? "green" : "red"}
                />
                <OsisKvTile
                  label="Periode Roster"
                  value={`Periode ${detailItem.tahun}`}
                  icon={CalendarPlus}
                  tone="ink"
                />
              </div>

              <div
                className={cn(
                  "flex items-start gap-2.5 rounded-[14px] border-2 p-3 text-xs font-bold",
                  detailItem.username
                    ? "border-[var(--green)] bg-[var(--green-bg)] text-[var(--green)]"
                    : "border-[var(--bd)] bg-[var(--yellow)]/25 text-[var(--ink)]",
                )}
              >
                {detailItem.username ? (
                  <>
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Tertaut ke akun @{detailItem.username} untuk pengenalan
                      profil &amp; absensi.
                    </span>
                  </>
                ) : (
                  <>
                    <UserCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Belum ditautkan. Isi kolom username pada form Edit sesuai
                      username login agar terhubung.
                    </span>
                  </>
                )}
              </div>
          </>
        )}
      </OsisDetailDialog>

      {/* Add / Edit Bottom Sheet */}
      <OsisSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingItem ? "Edit Anggota" : "Tambah Anggota Baru"}
        subtitle={`Data roster pengurus periode ${editingItem?.tahun || activeTahun}.`}
        icon={Users}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="anggota-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {editingItem ? "Simpan Perubahan" : "Tambah Anggota"}
              </span>
            </Button>
          </>
        }
      >
        <form
          id="anggota-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!formState.nama.trim()) {
              toast.error("Nama wajib diisi.");
              return;
            }
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <FormDraftBanner
            visible={anggotaDraft.restored}
            savedAt={anggotaDraft.savedAt}
            onDiscard={discardAnggotaDraft}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ang-nama">Nama Lengkap *</Label>
              <Input
                id="ang-nama"
                maxLength={80}
                value={formState.nama}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, nama: e.target.value }))
                }
                placeholder="cth. Asep Muhammad"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ang-kelas">Kelas</Label>
              <Input
                id="ang-kelas"
                maxLength={40}
                value={formState.kelas}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, kelas: e.target.value }))
                }
                placeholder="cth. XII RPL 1"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ang-jabatan">Jabatan</Label>
              <Input
                id="ang-jabatan"
                maxLength={80}
                value={formState.jabatan}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, jabatan: e.target.value }))
                }
                placeholder="cth. Ketua Sekbid 1"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ang-username">Username Akun</Label>
              <Input
                id="ang-username"
                maxLength={60}
                value={formState.username}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, username: e.target.value }))
                }
                placeholder="Samakan dengan username login"
              />
            </div>
          </div>
        </form>
      </OsisSheet>

      {/* Tambah Periode Bottom Sheet */}
      <OsisSheet
        open={periodeDialogOpen}
        onOpenChange={setPeriodeDialogOpen}
        size="compact"
        title="Periode Baru"
        subtitle="Buka tab tahun periode baru untuk menambahkan roster pengurus."
        icon={CalendarPlus}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPeriodeDialogOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" form="periode-form">
              Buat Periode
            </Button>
          </>
        }
      >
        <form id="periode-form" onSubmit={handleAddPeriode} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="periode-tahun">Tahun Periode</Label>
            <Input
              id="periode-tahun"
              type="number"
              min={2000}
              max={2100}
              value={periodeInput}
              onChange={(e) => setPeriodeInput(e.target.value)}
              placeholder="2026"
            />
          </div>
        </form>
      </OsisSheet>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Anggota?"
        description={`Yakin hapus ${deleteTarget?.nama || "anggota ini"} dari roster periode ${deleteTarget?.tahun || activeTahun}?`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
