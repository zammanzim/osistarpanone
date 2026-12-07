import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Bell,
  CalendarDays,
  ChevronsDown,
  Eye,
  History,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  PlusCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Trash2,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  fetchAktivitasLogs,
  fetchMasterAngkatan,
  fetchVisitorOnline,
  translateAdminError,
  type AktivitasRow,
} from "@/api/superadmin";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import {
  OsisHero,
  OsisPanel,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 100;

const LABEL_AKSI: Record<string, string> = {
  buka_halaman: "Buka halaman",
  upload_feed: "Upload feed",
  like_feed: "Like feed",
  komen_feed: "Komen feed",
  share_feed: "Bagikan feed",
  hapus_feed: "Hapus feed",
  simpan_tabungan: "Catat tabungan",
  cek_tabungan: "Ceklis tabungan",
  hapus_tabungan: "Hapus tabungan",
  simpan_keuangan: "Catat keuangan",
  hapus_keuangan: "Hapus keuangan",
  simpan_absensi: "Catat absensi",
  vote_polling: "Vote polling",
  kirim_lagu: "Request lagu",
  kirim_aspirasi: "Kirim aspirasi",
  simpan_dokumen: "Upload dokumen",
  buat_agenda: "Buat agenda",
  update_agenda: "Update agenda",
  hapus_agenda: "Hapus agenda",
  tambah_akun: "Tambah akun",
  ubah_akun: "Ubah akun",
  hapus_akun: "Hapus akun",
  ubah_akses: "Ubah akses",
  push_broadcast: "Kirim notifikasi",
  login: "Login",
  logout: "Logout",
};

type LogCategory = "semua" | "crud" | "hapus" | "auth" | "buka";

function labelAksi(aksi: string | null | undefined): string {
  const k = String(aksi || "").toLowerCase().trim();
  return LABEL_AKSI[k] || (k ? k.replace(/_/g, " ") : "Aktivitas");
}

function classifyAksi(aksi: string | null | undefined): {
  category: Exclude<LogCategory, "semua">;
  tone: string;
  icoTone: string;
  Icon: LucideIcon;
  isDanger?: boolean;
} {
  const k = String(aksi || "").toLowerCase();
  if (k.includes("hapus") || k.includes("delete")) {
    return {
      category: "hapus",
      tone: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] border-[var(--red)]",
      icoTone: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
      Icon: Trash2,
      isDanger: true,
    };
  }
  if (k === "login" || k.includes("login")) {
    return {
      category: "auth",
      tone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      icoTone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      Icon: LogIn,
    };
  }
  if (k === "logout" || k.includes("logout")) {
    return {
      category: "auth",
      tone: "bg-[var(--paper-2)] text-[var(--gray)]",
      icoTone: "bg-[var(--paper-2)] text-[var(--gray)]",
      Icon: LogOut,
    };
  }
  if (k === "buka_halaman") {
    return {
      category: "buka",
      tone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
      icoTone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
      Icon: Eye,
    };
  }
  if (k.includes("push") || k.includes("notif")) {
    return {
      category: "crud",
      tone: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
      icoTone: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
      Icon: Bell,
    };
  }
  if (
    k.includes("ubah") ||
    k.includes("update") ||
    k.includes("edit") ||
    k.includes("cek")
  ) {
    return {
      category: "crud",
      tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
      icoTone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
      Icon: Pencil,
    };
  }
  if (
    k.includes("tambah") ||
    k.includes("buat") ||
    k.includes("simpan") ||
    k.includes("upload") ||
    k.includes("kirim") ||
    k.includes("catat")
  ) {
    return {
      category: "crud",
      tone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      icoTone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
      Icon: PlusCircle,
    };
  }
  return {
    category: "crud",
    tone: "bg-[var(--paper-2)] text-[var(--ink)]",
    icoTone: "bg-[var(--paper-2)] text-[var(--ink)]",
    Icon: Activity,
  };
}

const wibDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
});
const wibDayLabelFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const wibTimeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function tanggalWib(isoOrMs: string | number): string {
  try {
    return wibDateFmt.format(new Date(isoOrMs));
  } catch {
    return "";
  }
}

function waktuLalu(iso: string): string {
  try {
    const ms = Date.now() - new Date(iso).getTime();
    if (ms < 0 || ms < 30_000) return "baru saja";
    if (ms < 60_000) return `${Math.floor(ms / 1000)} dtk lalu`;
    const mnt = Math.floor(ms / 60_000);
    if (mnt < 60) return `${mnt} mnt lalu`;
    const jam = Math.floor(mnt / 60);
    if (jam < 24) return `${jam} jam lalu`;
    const hari = Math.floor(jam / 24);
    if (hari === 1) return "kemarin";
    return `${hari} hari lalu`;
  } catch {
    return "-";
  }
}

function fmtJamWib(iso: string): string {
  try {
    return `${wibTimeFmt.format(new Date(iso))} WIB`;
  } catch {
    return "-";
  }
}

export function SuperAdminLogsPage() {
  const { angkatanAktif } = useAuth();

  const [filterQ, setFilterQ] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterAksi, setFilterAksi] = React.useState("");
  const [filterCat, setFilterCat] = React.useState<LogCategory>("semua");
  const [filterAng, setFilterAng] = React.useState<string>(() =>
    angkatanAktif ? String(angkatanAktif) : "",
  );
  const [autoRefresh, setAutoRefresh] = React.useState(true);

  const [rows, setRows] = React.useState<AktivitasRow[]>([]);
  const [habis, setHabis] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);

  const angkatanParam = React.useMemo<number | null | undefined>(() => {
    if (filterAng === "-1") return -1;
    if (Number(filterAng) > 0) return Number(filterAng);
    return null;
  }, [filterAng]);

  const angkatanQuery = useQuery({
    queryKey: ["superadmin", "angkatan"],
    queryFn: fetchMasterAngkatan,
  });

  const logsQuery = useQuery({
    queryKey: ["superadmin", "logs", angkatanParam],
    queryFn: () =>
      fetchAktivitasLogs({
        limit: PAGE_SIZE,
        offset: 0,
        angkatanId: angkatanParam,
      }),
    refetchInterval: autoRefresh ? 30_000 : false,
  });

  const onlineQuery = useQuery({
    queryKey: ["superadmin", "visitor-online"],
    queryFn: fetchVisitorOnline,
    refetchInterval: autoRefresh ? 30_000 : false,
  });

  const loadedAngRef = React.useRef<number | null | undefined | "__init__">(
    "__init__",
  );
  const hasLoadedMoreRef = React.useRef(false);

  // Sinkronkan halaman pertama saat query utama refresh/ganti angkatan
  // tanpa menghapus halaman lama yang sudah dimuat lewat "Muat Lebih Banyak"
  React.useEffect(() => {
    const angChanged = loadedAngRef.current !== angkatanParam;
    if (!logsQuery.data) {
      if (angChanged) {
        hasLoadedMoreRef.current = false;
        setRows([]);
        setHabis(false);
      }
      return;
    }
    const fresh = logsQuery.data;
    if (angChanged) {
      loadedAngRef.current = angkatanParam;
      hasLoadedMoreRef.current = false;
      setRows(fresh);
      setHabis(fresh.length < PAGE_SIZE);
      return;
    }
    setRows((prev) => {
      if (prev.length === 0) return fresh;
      const freshIds = new Set(fresh.map((r) => r.id));
      return [...fresh, ...prev.filter((r) => !freshIds.has(r.id))];
    });
    if (!hasLoadedMoreRef.current) {
      setHabis(fresh.length < PAGE_SIZE);
    }
  }, [logsQuery.data, angkatanParam]);

  async function handleLoadMore() {
    if (loadingMore || habis) return;
    setLoadingMore(true);
    try {
      const next = await fetchAktivitasLogs({
        limit: PAGE_SIZE,
        offset: rows.length,
        angkatanId: angkatanParam,
      });
      hasLoadedMoreRef.current = true;
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...next.filter((r) => !seen.has(r.id))];
      });
      if (next.length < PAGE_SIZE) setHabis(true);
    } finally {
      setLoadingMore(false);
    }
  }

  function handleRefresh() {
    void logsQuery.refetch();
    void onlineQuery.refetch();
  }

  const angkatanList = angkatanQuery.data || [];
  const onlineList = onlineQuery.data || [];

  // Statistik hari ini (WIB)
  const todayStr = tanggalWib(Date.now());
  const yesterdayStr = tanggalWib(Date.now() - 86_400_000);

  const todayStats = React.useMemo(() => {
    const aksiHari = rows.filter((a) => tanggalWib(a.created_at) === todayStr);
    const userSet = new Set(
      aksiHari
        .map(
          (a) =>
            String(a.user_key || "").trim() ||
            (a.nama ? `nama:${a.nama.trim().toLowerCase()}` : "") ||
            (a.device_id ? `dev:${a.device_id}` : ""),
        )
        .filter(Boolean),
    );
    const dangerCount = rows.filter(
      (a) => classifyAksi(a.aksi).category === "hapus",
    ).length;
    return {
      aksiHari: aksiHari.length,
      userHari: userSet.size,
      dangerCount,
    };
  }, [rows, todayStr]);

  // Daftar opsi aksi dinamis dari log yang dimuat
  const aksiOptions = React.useMemo(() => {
    const uniq = new Set<string>();
    for (const r of rows) {
      const k = String(r.aksi || "").toLowerCase().trim();
      if (k) uniq.add(k);
    }
    return [
      { value: "", label: "Semua aksi" },
      ...[...uniq].sort().map((k) => ({ value: k, label: labelAksi(k) })),
    ];
  }, [rows]);

  const angkatanOptions = React.useMemo(
    () => [
      { value: "", label: "Semua (Lintas Angkatan)" },
      { value: "-1", label: "Publik / Non-OSIS" },
      ...angkatanList.map((a) => ({
        value: String(a.id),
        label: a.aktif === false ? `${a.nama} (Arsip)` : a.nama,
      })),
    ],
    [angkatanList],
  );

  // Filter lokal
  const qNorm = filterQ.trim().toLowerCase();
  const visibleRows = React.useMemo(() => {
    return rows.filter((a) => {
      if (filterAksi && String(a.aksi || "").toLowerCase() !== filterAksi) {
        return false;
      }
      if (filterCat !== "semua") {
        const cls = classifyAksi(a.aksi);
        if (cls.category !== filterCat) return false;
      }
      if (!qNorm) return true;
      return [a.nama, a.aksi, labelAksi(a.aksi), a.halaman, a.detail, a.user_key]
        .some((v) => String(v || "").toLowerCase().includes(qNorm));
    });
  }, [rows, filterAksi, filterCat, qNorm]);

  // Kelompokkan timeline per tanggal WIB
  const groupedLogs = React.useMemo(() => {
    const map = new Map<string, AktivitasRow[]>();
    for (const r of visibleRows) {
      const k = tanggalWib(r.created_at) || "lainnya";
      const arr = map.get(k) || [];
      arr.push(r);
      map.set(k, arr);
    }
    return [...map.entries()].map(([dateKey, items]) => {
      let label = "Lainnya";
      if (dateKey !== "lainnya") {
        const formatted = wibDayLabelFmt.format(
          new Date(`${dateKey}T12:00:00+07:00`),
        );
        if (dateKey === todayStr) label = `Hari Ini — ${formatted}`;
        else if (dateKey === yesterdayStr) label = `Kemarin — ${formatted}`;
        else label = formatted;
      }
      return { dateKey, label, items };
    });
  }, [visibleRows, todayStr, yesterdayStr]);

  const activeFilterCount =
    (filterAksi ? 1 : 0) +
    (filterAng ? 1 : 0) +
    (filterCat !== "semua" ? 1 : 0);

  function resetFilters() {
    setFilterQ("");
    setFilterAksi("");
    setFilterCat("semua");
    setFilterAng("");
  }

  const isRefreshing = logsQuery.isFetching || onlineQuery.isFetching;

  return (
    <div className="space-y-4">
      {/* Universal Top-Nav Search & Filter Drawer */}
      <OsisSearchBar
        value={filterQ}
        onChange={setFilterQ}
        placeholder="Cari nama, aksi, halaman, detail, atau user_key..."
        filterTitle="Filter Log Aktivitas"
        activeFilterCount={activeFilterCount}
        showReset={activeFilterCount > 0 || Boolean(qNorm)}
        onReset={resetFilters}
      >
        <div className="osis-sb-field grow">
          <label>Jenis Aksi</label>
          <OsisDropdown
            value={filterAksi}
            onChange={setFilterAksi}
            options={aksiOptions}
          />
        </div>
        <div className="osis-sb-field grow">
          <label>Angkatan</label>
          <OsisDropdown
            value={filterAng}
            onChange={setFilterAng}
            options={angkatanOptions}
          />
        </div>
      </OsisSearchBar>

      {/* Hero */}
      <OsisHero
        icon={History}
        iconTone="ink"
        kicker="SUPER ADMIN · LIVE MONITOR"
        title="Log Aktivitas & Online"
        subtitle="Pantau siapa yang sedang aktif, halaman apa yang dibuka, dan jejak perubahan atau penghapusan data secara real-time."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              title="Refresh otomatis tiap 30 detik"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] px-3 py-2 text-xs font-black shadow-[2.5px_2.5px_0_var(--sh)] transition-colors cursor-pointer",
                autoRefresh
                  ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                  : "bg-[var(--surface)] text-[var(--gray)]",
              )}
            >
              <Radio
                className={cn("h-3.5 w-3.5", autoRefresh && "animate-pulse")}
              />
              <span>{autoRefresh ? "Live 30d" : "Live Off"}</span>
            </button>

            <Button
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
              />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      {/* Split Workspace 70/30 */}
      <OsisWorkspace
        mainLabel="Log Aktivitas"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        {/* SIDEBAR KANAN 30% */}
        <aside className="osis-side">
          {/* 4 Stat Ringkas */}
          <div className="osis-side-stats">
            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico green">
                  <Radio className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Online</span>
              </div>
              <b>{onlineQuery.isLoading ? "…" : onlineList.length}</b>
              <small>aktif &lt;3 menit lalu</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico yellow">
                  <Zap className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Aksi Hari Ini</span>
              </div>
              <b>{logsQuery.isLoading ? "…" : todayStats.aksiHari}</b>
              <small>tercatat WIB hari ini</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico blue">
                  <Users className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">User Aktif</span>
              </div>
              <b>{logsQuery.isLoading ? "…" : todayStats.userHari}</b>
              <small>pengguna hari ini</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico red">
                  <Trash2 className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Aksi Hapus</span>
              </div>
              <b>{logsQuery.isLoading ? "…" : todayStats.dangerCount}</b>
              <small>dari {rows.length} log dimuat</small>
            </div>
          </div>

          {/* Radar Sedang Online */}
          <OsisPanel
            title="Sedang Online"
            subtitle="Klik nama untuk saring log"
            icon={Radio}
            iconTone="green"
            action={
              <Badge variant="green" className="tabular">
                {onlineList.length}
              </Badge>
            }
            contentClassName="space-y-2 p-3 sm:p-3.5"
          >
            {onlineQuery.isLoading ? (
              <div className="space-y-2">
                <Skel className="h-12 w-full rounded-[12px]" />
                <Skel className="h-12 w-full rounded-[12px]" />
              </div>
            ) : onlineList.length === 0 ? (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-4 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada pengguna online dalam 3 menit terakhir.
              </div>
            ) : (
              onlineList.map((v) => {
                const nama = (v.name || "").trim() || "Anonim";
                const hal = (v.halaman || "").trim() || "-";
                const isOsis = String(v.user_key || "").startsWith("osis:");
                return (
                  <button
                    key={`${v.device_id}-${v.user_key || ""}`}
                    type="button"
                    onClick={() => {
                      setFilterQ((cur) => (cur === nama ? "" : nama));
                      setMobileTab("main");
                    }}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper)] p-2.5 text-left shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-y-0.5 hover:bg-[var(--paper-2)] cursor-pointer",
                      filterQ === nama &&
                        "bg-[var(--tone-yellow-bg,var(--yellow))] ring-2 ring-[var(--red)]",
                    )}
                  >
                    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--surface)] text-xs font-black text-[var(--ink)]">
                      {nama.charAt(0).toUpperCase()}
                      <span className="vdot on absolute -bottom-1 -right-1" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-xs font-black text-[var(--ink)]">
                          {nama}
                        </span>
                        {isOsis && (
                          <span className="shrink-0 rounded bg-[var(--inv-bg)] px-1.5 py-0.5 text-[9px] font-black text-[var(--yellow)]">
                            OSIS
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                        di <b className="text-[var(--ink)]">{hal}</b> ·{" "}
                        {waktuLalu(v.last_seen)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </OsisPanel>
        </aside>

        {/* AREA UTAMA KIRI 70% */}
        <section className="osis-main space-y-3.5">
          {/* Quick Category Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[3px_3px_0_var(--sh)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["semua", "Semua"],
                  ["crud", "Ubah / Tambah"],
                  ["hapus", "Hapus Data"],
                  ["auth", "Login / Logout"],
                  ["buka", "Buka Halaman"],
                ] as Array<[LogCategory, string]>
              ).map(([cat, lbl]) => {
                const active = filterCat === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] px-3 py-1 text-[11px] font-black transition-all cursor-pointer",
                      active
                        ? cat === "hapus"
                          ? "bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]"
                          : "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--red)]"
                        : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                    )}
                  >
                    <span>{lbl}</span>
                  </button>
                );
              })}
            </div>
            <div className="text-xs font-extrabold text-[var(--gray)] tabular">
              Menampilkan <b className="text-[var(--ink)]">{visibleRows.length}</b>{" "}
              dari {rows.length} log
            </div>
          </div>

          {/* Timeline Grouped By Date */}
          {logsQuery.isLoading && rows.length === 0 ? (
            <div className="space-y-2.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Skel className="h-4 w-44" />
                    <Skel className="h-3.5 w-20" />
                  </div>
                  <Skel className="h-5 w-64" />
                </div>
              ))}
            </div>
          ) : logsQuery.isError && rows.length === 0 ? (
            <div className="agenda-empty-card">
              <AlertTriangle className="h-7 w-7 text-[var(--red)]" />
              <b className="text-sm font-black">Gagal memuat log aktivitas</b>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {translateAdminError(logsQuery.error)}
              </p>
              <Button size="sm" onClick={handleRefresh}>
                <RotateCcw className="h-3.5 w-3.5" />
                Coba Lagi
              </Button>
            </div>
          ) : groupedLogs.length === 0 ? (
            <div className="agenda-empty-card">
              <History className="h-7 w-7 text-[var(--red)]" />
              <b className="text-sm font-black">
                {rows.length > 0
                  ? "Tidak ada log yang cocok dengan filter"
                  : "Belum ada aktivitas tercatat"}
              </b>
              {rows.length > 0 && (
                <Button size="sm" variant="yellow" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Filter
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {groupedLogs.map((grp) => (
                <div key={grp.dateKey} className="agenda-hari">
                  <div className="agenda-hari-head">
                    <span className="agenda-hari-date">
                      <CalendarDays
                        className="h-4 w-4 text-[var(--yellow)]"
                        strokeWidth={2.5}
                      />
                      <span>{grp.label}</span>
                    </span>
                    <div className="agenda-hari-badges">
                      <span className="agenda-grup-count">
                        {grp.items.length} aksi
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {grp.items.map((a) => {
                      const meta = classifyAksi(a.aksi);
                      const AksiIcon = meta.Icon;
                      const siapa = (a.nama || "").trim() || "Anonim";
                      const hal = (a.halaman || "").trim() || "-";
                      const det = (a.detail || "").trim();
                      const key = (a.user_key || "").trim();

                      return (
                        <div
                          key={a.id}
                          className={cn(
                            "flex items-start gap-3 rounded-[15px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3 shadow-[2.5px_2.5px_0_var(--sh)]",
                            meta.isDanger &&
                              "border-l-[5px] border-l-[var(--red)]",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]",
                              meta.icoTone,
                            )}
                          >
                            <AksiIcon className="h-4 w-4" strokeWidth={2.4} />
                          </span>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="truncate text-[13.5px] font-black text-[var(--ink)]">
                                  {siapa}
                                </span>
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-full border-[1.5px] border-[var(--bd)] px-2 py-0.5 text-[10px] font-black",
                                    meta.tone,
                                  )}
                                >
                                  {labelAksi(a.aksi)}
                                </span>
                                <span className="text-xs font-bold text-[var(--gray)]">
                                  di <b className="text-[var(--ink)]">{hal}</b>
                                </span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 text-[11px] font-extrabold text-[var(--gray)] tabular">
                                <span>{waktuLalu(a.created_at)}</span>
                                <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 text-[10.5px] text-[var(--ink)]">
                                  {fmtJamWib(a.created_at)}
                                </span>
                              </div>
                            </div>

                            {det && (
                              <div className="break-words rounded-[10px] border border-dashed border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)]">
                                {det}
                              </div>
                            )}

                            {key && (
                              <div className="font-mono text-[10.5px] font-bold text-[var(--gray)]">
                                {key}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Footer Load More */}
              <div className="flex justify-center pt-1 pb-2">
                {habis ? (
                  <small className="text-xs font-bold text-[var(--gray)]">
                    — Semua log yang tersedia sudah dimuat —
                  </small>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loadingMore}
                    onClick={() => void handleLoadMore()}
                  >
                    {loadingMore ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ChevronsDown className="h-3.5 w-3.5" />
                    )}
                    <span>Muat 100 Lagi</span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      </OsisWorkspace>
    </div>
  );
}
