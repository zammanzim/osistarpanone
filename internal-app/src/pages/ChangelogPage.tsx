import * as React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  GitCommitHorizontal,
  Globe,
  History,
  Layers,
  LayoutList,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Wrench,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  bumpSemver,
  createChangelog,
  deleteChangelog,
  fetchChangelogList,
  filterByTab,
  updateChangelog,
  type ChangelogRow,
  type ChangelogScope,
  type ChangelogTab,
  type ChangelogTipe,
} from "@/api/changelog";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisDropdown, type OsisDropdownOption } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisDetailHero,
  OsisGroupDivider,
  OsisHero,
  OsisKvTile,
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  useOsisTabGlider,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const REPO_COMMIT_BASE = "https://github.com/zammanzim/osistarpanone/commit/";

const BULAN_PENDEK = [
  "",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const BULAN_PANJANG = [
  "",
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const QUICK_TAGS = [
  "Internal App v2",
  "APK",
  "UI/UX",
  "Absensi",
  "QR",
  "Quiz",
  "Wawancara",
  "Keuangan",
  "Kalender",
  "Notulensi",
  "Push",
  "PWA",
  "Offline",
  "Auth",
  "Keamanan",
  "Database",
  "Super Admin",
  "Tema",
  "Navigasi",
  "Beranda",
];

interface DraftFormState {
  versiManual: string;
  tipe: ChangelogTipe;
  scope: ChangelogScope;
  judul: string;
  deskripsi: string;
  sorotanText: string;
  tagsText: string;
  tanggal: string;
  komit: string;
  pesan: string;
  files: string;
  tambah: string;
  kurang: string;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function makeEmptyDraft(defaultScope: ChangelogScope = "internal"): DraftFormState {
  return {
    versiManual: "",
    tipe: "patch",
    scope: defaultScope,
    judul: "",
    deskripsi: "",
    sorotanText: "",
    tagsText: "",
    tanggal: todayIso(),
    komit: "",
    pesan: "",
    files: "0",
    tambah: "0",
    kurang: "0",
  };
}

function fmtTanggal(iso: string): string {
  const p = String(iso || "").split("-");
  if (p.length !== 3) return iso || "-";
  return `${p[2].replace(/^0/, "")} ${BULAN_PENDEK[Number(p[1])] || p[1]} ${p[0]}`;
}

function fmtBulan(ym: string): string {
  const p = String(ym || "").split("-");
  if (p.length !== 2) return ym || "Lainnya";
  return `${BULAN_PANJANG[Number(p[1])] || p[1]} ${p[0]}`;
}

function fmtBulanSingkat(ym: string): string {
  const p = String(ym || "").split("-");
  if (p.length !== 2) return ym;
  return `${BULAN_PENDEK[Number(p[1])] || p[1]} ${p[0].slice(2)}`;
}

function fmtRelatif(iso: string): string {
  if (!iso) return "";
  const dt = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const diffHari = Math.round((today.getTime() - dt.getTime()) / 86_400_000);
  if (diffHari <= 0) return "Hari ini";
  if (diffHari === 1) return "Kemarin";
  if (diffHari < 7) return `${diffHari} hari lalu`;
  if (diffHari < 30) return `${Math.floor(diffHari / 7)} minggu lalu`;
  if (diffHari < 365) return `${Math.floor(diffHari / 30)} bulan lalu`;
  return `${Math.floor(diffHari / 365)} tahun lalu`;
}

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString("id-ID");
}

function isValidSha(sha: string): boolean {
  return /^[0-9a-f]{7,40}$/i.test(sha.trim());
}

function formatMarkdownRelease(r: ChangelogRow): string {
  const lines = [
    `## ${r.versi} — ${r.judul} (${r.tanggal})`,
    `Tipe: ${r.tipe.toUpperCase()} · Cakupan: ${r.scope}`,
    "",
    r.deskripsi,
  ];
  if (r.sorotan.length > 0) {
    lines.push("", ...r.sorotan.map((s) => `- ${s}`));
  }
  if (r.tags.length > 0) {
    lines.push("", `Tags: ${r.tags.map((t) => `#${t}`).join(" ")}`);
  }
  return lines.join("\n");
}

function copyText(text: string, message: string) {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard
      .writeText(text)
      .then(() => toast.success(message))
      .catch(() => toast.error("Gagal menyalin ke clipboard"));
    return;
  }
  toast.error("Browser tidak mendukung clipboard otomatis");
}

function ScopePill({ scope }: { scope: ChangelogScope }) {
  if (scope === "keduanya") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--green)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--tone-green-fg)]">
        <Layers className="h-3 w-3" strokeWidth={2.4} />
        Publik &amp; Internal
      </span>
    );
  }
  if (scope === "publik") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--tone-blue-fg)]/40 bg-[var(--tone-blue-bg)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--tone-blue-fg)]">
        <Globe className="h-3 w-3" strokeWidth={2.4} />
        Situs Publik
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--tone-purple-fg)]/40 bg-[var(--tone-purple-bg)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--tone-purple-fg)]">
      <ShieldCheck className="h-3 w-3" strokeWidth={2.4} />
      Portal Internal
    </span>
  );
}

function TipeBadge({ tipe }: { tipe: ChangelogTipe }) {
  if (tipe === "major") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--red)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wide text-white">
        <Zap className="h-3 w-3" strokeWidth={2.6} />
        Major
      </span>
    );
  }
  if (tipe === "minor") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wide text-[var(--on-yellow)]">
        <Star className="h-3 w-3" strokeWidth={2.6} />
        Minor
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wide text-[var(--ink)]">
      <Wrench className="h-3 w-3" strokeWidth={2.5} />
      Patch
    </span>
  );
}

function DiffStatsInline({ row }: { row: ChangelogRow }) {
  if (!row.files && !row.tambah && !row.kurang) return null;
  const total = row.tambah + row.kurang;
  const pctAdd =
    total > 0 ? Math.max(8, Math.min(92, Math.round((row.tambah / total) * 100))) : 50;
  const pctDel = total > 0 ? 100 - pctAdd : 50;

  return (
    <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-bold text-[var(--gray)]">
      <span className="inline-flex items-center gap-1">
        <FileCode2 className="h-3.5 w-3.5" strokeWidth={2.3} />
        {fmtNum(row.files)} file
      </span>
      <span className="font-black text-[var(--green)]">+{fmtNum(row.tambah)}</span>
      <span className="font-black text-[var(--red)]">-{fmtNum(row.kurang)}</span>
      <span
        aria-hidden="true"
        className="inline-flex h-2 w-12 overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]"
      >
        <span className="h-full bg-[var(--green)]" style={{ width: `${pctAdd}%` }} />
        <span className="h-full bg-[var(--red)]" style={{ width: `${pctDel}%` }} />
      </span>
    </div>
  );
}

export function ChangelogPage() {
  const { user, userAsli, bisa } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { versi: paramVersi } = useParams<{ versi?: string }>();
  const [searchParams] = useSearchParams();

  const bisaKelola = bisa("changelog");

  // Default: "internal" (gabung semua riwayat osis/ lama + internal-app v2)
  const [activeTab, setActiveTab] = React.useState<ChangelogTab>("internal");
  const { containerRef: scopeTabsRef, gliderRef: scopeGliderRef } =
    useOsisTabGlider(activeTab);
  const [wsTab, setWsTab] = React.useState<OsisMobileTab>("main");
  const [search, setSearch] = React.useState("");
  const [tipeFilter, setTipeFilter] = React.useState<"semua" | ChangelogTipe>("semua");
  const [bulanFilter, setBulanFilter] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState<"desc" | "asc">("desc");
  const [compactMode, setCompactMode] = React.useState(false);
  const [flashVer, setFlashVer] = React.useState<string | null>(null);

  const [detailRow, setDetailRow] = React.useState<ChangelogRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ChangelogRow | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editingRow, setEditingRow] = React.useState<ChangelogRow | null>(null);
  const [form, setForm] = React.useState<DraftFormState>(() => makeEmptyDraft("internal"));

  const query = useQuery<ChangelogRow[]>({
    queryKey: ["changelog"],
    queryFn: () => fetchChangelogList(500),
    staleTime: 2 * 60_000,
  });

  const allRows = query.data || [];

  // Hitungan untuk 3 tab scope
  const countInternal = React.useMemo(
    () => filterByTab(allRows, "internal").length,
    [allRows],
  );
  const countPublik = React.useMemo(
    () => filterByTab(allRows, "publik").length,
    [allRows],
  );

  // Dataset aktif sesuai tab
  const scopedRows = React.useMemo(
    () => filterByTab(allRows, activeTab),
    [allRows, activeTab],
  );

  const latestGlobalVer = allRows[0]?.versi || "v14.0.0";
  const latestScopedRow = scopedRows[0] || null;

  // Insights & agregasi pada dataset tab aktif
  const insights = React.useMemo(() => {
    let major = 0;
    let minor = 0;
    let patch = 0;
    const perBulan = new Map<string, number>();
    const perTag = new Map<string, number>();
    const majors: ChangelogRow[] = [];

    for (const r of scopedRows) {
      if (r.tipe === "major") {
        major += 1;
        majors.push(r);
      } else if (r.tipe === "minor") {
        minor += 1;
      } else {
        patch += 1;
      }
      const ym = r.tanggal.slice(0, 7);
      if (ym) perBulan.set(ym, (perBulan.get(ym) || 0) + 1);
      for (const t of r.tags) {
        if (t) perTag.set(t, (perTag.get(t) || 0) + 1);
      }
    }

    const bulanKeysAsc = Array.from(perBulan.keys()).sort();
    const bulanKeysDesc = [...bulanKeysAsc].reverse();
    const chartMonths = bulanKeysAsc.slice(-6).map((ym) => ({
      ym,
      count: perBulan.get(ym) || 0,
      label: BULAN_PENDEK[Number(ym.split("-")[1])] || ym,
    }));
    const maxMonthCount = Math.max(1, ...chartMonths.map((m) => m.count));

    const topTags = Array.from(perTag.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);

    const oldest = scopedRows[scopedRows.length - 1];
    const newest = scopedRows[0];
    const rangeLabel =
      oldest && newest
        ? `${fmtBulanSingkat(oldest.tanggal.slice(0, 7))} – ${fmtBulanSingkat(newest.tanggal.slice(0, 7))}`
        : "Belum ada rilis";

    return {
      total: scopedRows.length,
      major,
      minor,
      patch,
      majors,
      perBulan,
      bulanKeysDesc,
      chartMonths,
      maxMonthCount,
      topTags,
      rangeLabel,
    };
  }, [scopedRows]);

  // Daftar tersaring
  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scopedRows.filter((r) => {
      if (tipeFilter !== "semua" && r.tipe !== tipeFilter) return false;
      if (bulanFilter && r.tanggal.slice(0, 7) !== bulanFilter) return false;
      if (tagFilter && !r.tags.includes(tagFilter)) return false;
      if (!q) return true;
      const hay = [
        r.versi,
        r.judul,
        r.deskripsi,
        r.komit,
        r.pesan,
        r.tags.join(" "),
        r.sorotan.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    return sortOrder === "asc" ? [...list].reverse() : list;
  }, [scopedRows, search, tipeFilter, bulanFilter, tagFilter, sortOrder]);

  // Pengelompokan per bulan untuk Timeline
  const groupedMonths = React.useMemo(() => {
    const groups: { ym: string; items: ChangelogRow[] }[] = [];
    const map = new Map<string, ChangelogRow[]>();
    for (const r of filteredRows) {
      const ym = r.tanggal.slice(0, 7) || "lainnya";
      let arr = map.get(ym);
      if (!arr) {
        arr = [];
        map.set(ym, arr);
        groups.push({ ym, items: arr });
      }
      arr.push(r);
    }
    return groups;
  }, [filteredRows]);

  const activeFilterCount =
    Number(tipeFilter !== "semua") +
    Number(Boolean(bulanFilter)) +
    Number(Boolean(tagFilter)) +
    Number(sortOrder === "asc");

  const resetFilters = React.useCallback(() => {
    setSearch("");
    setTipeFilter("semua");
    setBulanFilter("");
    setTagFilter("");
    setSortOrder("desc");
  }, []);

  // Backward-compat: alihkan ?v=v14.0.0 -> /changelog/v14.0.0
  const legacyV = searchParams.get("v")?.trim() || "";
  React.useEffect(() => {
    if (!paramVersi && legacyV) {
      navigate(`/changelog/${encodeURIComponent(legacyV)}`, { replace: true });
    }
  }, [paramVersi, legacyV, navigate]);

  // Deep link (/changelog/v14.0.0)
  const deepLinkedRef = React.useRef<string>("");
  React.useEffect(() => {
    if (allRows.length === 0) return;
    const rawV = (paramVersi ? decodeURIComponent(paramVersi) : legacyV).trim();
    if (!rawV || deepLinkedRef.current === rawV) return;
    const hit = allRows.find(
      (r) => r.versi.toLowerCase() === rawV.toLowerCase(),
    );
    if (!hit) return;
    deepLinkedRef.current = rawV;
    if (hit.scope === "publik") setActiveTab("publik");
    else setActiveTab("internal");
    setDetailRow(hit);
  }, [allRows, paramVersi, legacyV]);

  const jumpToVersion = React.useCallback(
    (ver: string) => {
      const hit = scopedRows.find((r) => r.versi === ver);
      if (!hit) return;
      setWsTab("main");
      if (
        (tipeFilter !== "semua" && hit.tipe !== tipeFilter) ||
        (bulanFilter && hit.tanggal.slice(0, 7) !== bulanFilter) ||
        (tagFilter && !hit.tags.includes(tagFilter)) ||
        search.trim()
      ) {
        resetFilters();
      }
      window.setTimeout(() => {
        const el = document.getElementById(`cl-card-${ver}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          setFlashVer(ver);
          window.setTimeout(() => setFlashVer((cur) => (cur === ver ? null : cur)), 1500);
        }
      }, 60);
    },
    [scopedRows, tipeFilter, bulanFilter, tagFilter, search, resetFilters],
  );

  const linkUntukVersi = React.useCallback((row: ChangelogRow) => {
    if (row.scope === "publik") {
      return `${APP_CONFIG.PUBLIC_SITE_URL}/changelog.html#${encodeURIComponent(row.versi)}`;
    }
    return `${window.location.origin}/changelog/${encodeURIComponent(row.versi)}`;
  }, []);

  // Form draft (auto-save 24 jam)
  const draftKey = React.useMemo(
    () =>
      sheetOpen
        ? makeDraftKey(
            user?.id,
            "changelog",
            editingRow ? `edit:${editingRow.id}` : "create",
          )
        : null,
    [sheetOpen, user?.id, editingRow],
  );

  const draft = useFormDraft<DraftFormState>({
    draftKey,
    active: sheetOpen,
    data: form,
    isDirty: (d) =>
      Boolean(
        d.judul.trim() ||
          d.deskripsi.trim() ||
          d.sorotanText.trim() ||
          d.tagsText.trim() ||
          d.komit.trim(),
      ),
    onRestoreData: (saved) => setForm(saved),
  });

  const openCreateSheet = React.useCallback(() => {
    setEditingRow(null);
    const defaultScope: ChangelogScope =
      activeTab === "publik" ? "publik" : "internal";
    setForm(makeEmptyDraft(defaultScope));
    setSheetOpen(true);
  }, [activeTab]);

  const openEditSheet = React.useCallback((row: ChangelogRow) => {
    setEditingRow(row);
    setForm({
      versiManual: row.versi,
      tipe: row.tipe,
      scope: row.scope,
      judul: row.judul,
      deskripsi: row.deskripsi,
      sorotanText: row.sorotan.join("\n"),
      tagsText: row.tags.join(", "),
      tanggal: row.tanggal || todayIso(),
      komit: row.komit || "",
      pesan: row.pesan || "",
      files: String(row.files || 0),
      tambah: String(row.tambah || 0),
      kurang: String(row.kurang || 0),
    });
    setSheetOpen(true);
  }, []);

  const nextAutoVersion = React.useMemo(
    () => bumpSemver(latestGlobalVer, form.tipe),
    [latestGlobalVer, form.tipe],
  );

  // Mutations
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Login sebagai pengurus OSIS dulu.");
      const judul = form.judul.trim();
      const deskripsi = form.deskripsi.trim();
      if (!judul) throw new Error("Judul rilis wajib diisi.");
      if (!deskripsi) throw new Error("Deskripsi ringkas wajib diisi.");

      const sorotan = form.sorotanText
        .split(/\r?\n/)
        .map((s) => s.replace(/^[-•*]\s*/, "").trim())
        .filter(Boolean);
      const tags = Array.from(
        new Set(
          form.tagsText
            .split(",")
            .map((s) => s.replace(/^#/, "").trim())
            .filter(Boolean),
        ),
      );
      const files = Math.max(0, Number.parseInt(form.files, 10) || 0);
      const tambah = Math.max(0, Number.parseInt(form.tambah, 10) || 0);
      const kurang = Math.max(0, Number.parseInt(form.kurang, 10) || 0);

      if (editingRow) {
        await updateChangelog({
          userId: user.id,
          id: editingRow.id,
          form: {
            tipe: form.tipe,
            scope: form.scope,
            judul,
            deskripsi,
            tanggal: form.tanggal || todayIso(),
            tags,
            sorotan,
            komit: form.komit,
            pesan: form.pesan,
            files,
            tambah,
            kurang,
          },
        });
        return { mode: "edit" as const, versi: editingRow.versi, judul };
      }

      const versi = form.versiManual.trim() || nextAutoVersion;
      await createChangelog({
        userId: user.id,
        form: {
          versi,
          tipe: form.tipe,
          scope: form.scope,
          judul,
          deskripsi,
          tanggal: form.tanggal || todayIso(),
          tags,
          sorotan,
          komit: form.komit,
          pesan: form.pesan,
          files,
          tambah,
          kurang,
        },
      });
      return { mode: "create" as const, versi, judul };
    },
    onSuccess: (res) => {
      draft.clearDraft();
      setSheetOpen(false);
      setEditingRow(null);
      void queryClient.invalidateQueries({ queryKey: ["changelog"] });
      toast.success(
        res.mode === "edit"
          ? `Rilis ${res.versi} diperbarui!`
          : `Rilis ${res.versi} berhasil ditayangkan!`,
      );
      void aktivitasCatat(
        res.mode === "edit" ? "ubah_changelog" : "buat_changelog",
        "Changelog",
        `${res.versi}: ${res.judul.slice(0, 60)}`,
        userAsli,
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan changelog.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (row: ChangelogRow) => {
      if (!user) throw new Error("Login sebagai pengurus OSIS dulu.");
      await deleteChangelog({ userId: user.id, id: row.id });
      return row;
    },
    onSuccess: (row) => {
      setDeleteTarget(null);
      if (detailRow?.id === row.id) setDetailRow(null);
      void queryClient.invalidateQueries({ queryKey: ["changelog"] });
      toast.success(`Rilis ${row.versi} dihapus.`);
      void aktivitasCatat("hapus_changelog", "Changelog", row.versi, userAsli);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus rilis.");
    },
  });

  const bulanOptions = React.useMemo<OsisDropdownOption[]>(
    () => [
      { value: "", label: `Semua Bulan (${insights.bulanKeysDesc.length})` },
      ...insights.bulanKeysDesc.map((ym) => ({
        value: ym,
        label: `${fmtBulan(ym)} (${insights.perBulan.get(ym) || 0})`,
      })),
    ],
    [insights.bulanKeysDesc, insights.perBulan],
  );

  const tagOptions = React.useMemo<OsisDropdownOption[]>(
    () => [
      { value: "", label: "Semua Area / Modul" },
      ...insights.topTags.map(([t, cnt]) => ({
        value: t,
        label: `#${t} (${cnt})`,
      })),
    ],
    [insights.topTags],
  );

  const heroTitle =
    activeTab === "internal"
      ? "Changelog Portal Internal"
      : activeTab === "publik"
        ? "Changelog Situs Publik"
        : "Changelog Seluruh Platform";

  const heroSubtitle =
    activeTab === "internal"
      ? "Gabungan lengkap pembaruan dashboard pengurus — dari era /osis/ lama sampai Portal Internal v2 & APK Android."
      : activeTab === "publik"
        ? "Catatan pembaruan yang tampil di situs publik osistarpanone.my.id untuk siswa & pengunjung umum."
        : "Seluruh riwayat versi monorepo OSIS TARPAN ONE (Publik + Portal Internal) dalam satu timeline.";

  const appendQuickTag = (tag: string) => {
    setForm((prev) => {
      const cur = prev.tagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (cur.includes(tag)) return prev;
      return { ...prev, tagsText: [...cur, tag].join(", ") };
    });
  };

  return (
    <div className="space-y-4">
      {/* HERO BANNER + SCOPE SWITCHER + SPOTLIGHT */}
      <OsisHero
        icon={History}
        iconTone="yellow"
        kicker="RIWAYAT VERSI & RILIS"
        title={heroTitle}
        subtitle={heroSubtitle}
        rightSlot={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--inv-bg)] px-3 py-1 text-xs font-black text-[var(--inv-fg)] shadow-[2px_2px_0_var(--sh)]">
              <span className="h-2 w-2 rounded-full bg-[var(--green)]" />
              {latestScopedRow?.versi || latestGlobalVer}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-2.5 py-1 text-[11px] font-black text-[var(--tone-green-fg)]">
              <Smartphone className="h-3.5 w-3.5" strokeWidth={2.5} />
              APK v{APP_CONFIG.APK_LATEST_VERSION_NAME}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", query.isFetching && "animate-spin")}
              />
              Segarkan
            </Button>
            <Button type="button" variant="outline" size="sm" asChild>
              <a
                href={`${APP_CONFIG.PUBLIC_SITE_URL}/changelog.html`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Web Publik
              </a>
            </Button>
          </>
        }
        footer={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Scope Switcher Tabs */}
            <div
              ref={scopeTabsRef}
              role="tablist"
              aria-label="Pilih cakupan changelog"
              className="relative inline-flex flex-wrap items-center gap-1.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] p-1 shadow-[2.5px_2.5px_0_var(--sh)]"
            >
              <span
                ref={scopeGliderRef}
                className="osis-tab-glider is-flex is-dark rounded-[10px]"
                style={{ opacity: 0 }}
                aria-hidden="true"
              />
              {(
                [
                  {
                    id: "internal" as const,
                    label: "Internal (osis + v2)",
                    icon: ShieldCheck,
                    count: countInternal,
                  },
                  {
                    id: "publik" as const,
                    label: "Situs Publik",
                    icon: Globe,
                    count: countPublik,
                  },
                  {
                    id: "semua" as const,
                    label: "Semua",
                    icon: Layers,
                    count: allRows.length,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setBulanFilter("");
                      setTagFilter("");
                    }}
                    className={cn(
                      "relative z-10 inline-flex items-center gap-1.5 rounded-[10px] border-2 border-transparent px-3 py-1.5 text-xs font-black transition-colors cursor-pointer",
                      active
                        ? "text-[var(--yellow)]"
                        : "text-[var(--gray)] hover:text-[var(--ink)]",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none",
                        active
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)]",
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Spotlight rilis paling baru di tab aktif */}
            {latestScopedRow && (
              <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-2 shadow-[2px_2px_0_var(--sh)]">
                <Sparkles
                  className="h-4 w-4 shrink-0 text-[var(--red)]"
                  strokeWidth={2.5}
                />
                <div className="min-w-0 flex-1 text-xs">
                  <span className="font-black text-[var(--red)]">
                    Terbaru {latestScopedRow.versi}:
                  </span>{" "}
                  <span className="font-bold text-[var(--ink)]">
                    {latestScopedRow.judul}
                  </span>
                  <span className="ml-1.5 text-[11px] font-semibold text-[var(--gray)]">
                    · {fmtRelatif(latestScopedRow.tanggal)}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-[11px]"
                  onClick={() => setDetailRow(latestScopedRow)}
                >
                  <Eye className="h-3 w-3" />
                  Baca
                </Button>
              </div>
            )}
          </div>
        }
      />

      {/* SPOTLIGHT COMMAND SEARCH & FILTER */}
      <OsisSearchBar
        value={search}
        onChange={setSearch}
        placeholder="Cari versi, fitur, modul, atau hash commit…"
        filterTitle="Filter Changelog"
        activeFilterCount={activeFilterCount}
        showReset={activeFilterCount > 0 || Boolean(search.trim())}
        onReset={resetFilters}
      >
        <div className="osis-sb-field">
          <label>Tipe Rilis</label>
          <OsisDropdown
            value={tipeFilter}
            onChange={(v) => setTipeFilter((v as "semua" | ChangelogTipe) || "semua")}
            options={[
              { value: "semua", label: `Semua Tipe (${insights.total})` },
              { value: "major", label: `Major (${insights.major})` },
              { value: "minor", label: `Minor (${insights.minor})` },
              { value: "patch", label: `Patch (${insights.patch})` },
            ]}
            size="sm"
          />
        </div>
        <div className="osis-sb-field">
          <label>Bulan</label>
          <OsisDropdown
            value={bulanFilter}
            onChange={setBulanFilter}
            options={bulanOptions}
            size="sm"
          />
        </div>
        <div className="osis-sb-field">
          <label>Area / Modul</label>
          <OsisDropdown
            value={tagFilter}
            onChange={setTagFilter}
            options={tagOptions}
            size="sm"
          />
        </div>
        <div className="osis-sb-field">
          <label>Urutan</label>
          <OsisDropdown
            value={sortOrder}
            onChange={(v) => setSortOrder(v === "asc" ? "asc" : "desc")}
            options={[
              { value: "desc", label: "Terbaru ke Terlama" },
              { value: "asc", label: "Terlama ke Terbaru" },
            ]}
            size="sm"
          />
        </div>
      </OsisSearchBar>

      {/* WORKSPACE 70/30: TIMELINE (KIRI) + INSIGHTS & MILESTONE (KANAN) */}
      <OsisWorkspace
        mainLabel="Timeline"
        sideLabel="Ringkasan"
        mainIcon={LayoutList}
        sideIcon={BarChart3}
        mainBadge={filteredRows.length}
        sideBadge={insights.majors.length > 0 ? `${insights.majors.length} Major` : undefined}
        tab={wsTab}
        onTabChange={setWsTab}
      >
        {/* KOLOM KIRI (70%) */}
        <div className="osis-main">
          {/* Quick Filter Strip */}
          <div className="flex flex-col gap-2.5 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3 shadow-[3.5px_3.5px_0_var(--sh)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex flex-wrap overflow-hidden rounded-[11px] border-2 border-[var(--bd)] bg-[var(--paper-2)]"
                role="group"
                aria-label="Filter tipe rilis cepat"
              >
                {(["semua", "major", "minor", "patch"] as const).map((t) => {
                  const active = tipeFilter === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTipeFilter(t)}
                      className={cn(
                        "px-2.5 py-1.5 text-[11.5px] font-black capitalize transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                          : "text-[var(--ink)] hover:bg-[var(--surface)]",
                      )}
                    >
                      {t === "semua" ? "Semua" : t}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-[11.5px]"
                  onClick={() => setSortOrder((s) => (s === "desc" ? "asc" : "desc"))}
                >
                  {sortOrder === "desc" ? (
                    <>
                      <ArrowDownWideNarrow className="h-3.5 w-3.5" />
                      Terbaru
                    </>
                  ) : (
                    <>
                      <ArrowUpNarrowWide className="h-3.5 w-3.5" />
                      Terlama
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-[11.5px]"
                  onClick={() => setCompactMode((v) => !v)}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  {compactMode ? "Lengkap" : "Ringkas"}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[var(--line)] pt-2 text-[11.5px] font-bold text-[var(--gray)]">
              <span>
                Menampilkan{" "}
                <strong className="text-[var(--ink)]">{fmtNum(filteredRows.length)}</strong>{" "}
                dari{" "}
                <strong className="text-[var(--ink)]">{fmtNum(scopedRows.length)}</strong>{" "}
                rilis
              </span>

              {(activeFilterCount > 0 || search.trim()) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {tipeFilter !== "semua" && (
                    <button
                      type="button"
                      onClick={() => setTipeFilter("semua")}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)] cursor-pointer"
                    >
                      Tipe: {tipeFilter} ×
                    </button>
                  )}
                  {bulanFilter && (
                    <button
                      type="button"
                      onClick={() => setBulanFilter("")}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)] cursor-pointer"
                    >
                      {fmtBulan(bulanFilter)} ×
                    </button>
                  )}
                  {tagFilter && (
                    <button
                      type="button"
                      onClick={() => setTagFilter("")}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-black text-[var(--on-yellow)] cursor-pointer"
                    >
                      #{tagFilter} ×
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-black text-[var(--ink)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Konten Utama: Loading / Error / Empty / Grouped Timeline */}
          {query.isLoading ? (
            <CardGridSkeleton count={5} />
          ) : query.isError ? (
            <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-6 text-center shadow-[4px_4px_0_var(--sh)]">
              <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-[var(--red)]" />
              <p className="text-sm font-black text-[var(--ink)]">
                Gagal memuat daftar changelog
              </p>
              <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                {query.error instanceof Error
                  ? query.error.message
                  : "Periksa koneksi internet lalu coba muat ulang."}
              </p>
              <Button
                type="button"
                className="mt-4"
                size="sm"
                onClick={() => void query.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </Button>
            </div>
          ) : groupedMonths.length === 0 ? (
            <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-8 text-center shadow-[4px_4px_0_var(--sh)]">
              <History className="mx-auto mb-2 h-8 w-8 text-[var(--gray)]" />
              <p className="text-sm font-black text-[var(--ink)]">
                Tidak ada rilis yang cocok
              </p>
              <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                Coba longgarkan pencarian atau ubah filter tipe, bulan, dan modul.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={resetFilters}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Semua Filter
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedMonths.map((group) => (
                <section key={group.ym} className="space-y-3">
                  <OsisGroupDivider
                    label={fmtBulan(group.ym)}
                    icon={CalendarDays}
                    iconTone="yellow"
                    count={`${group.items.length} rilis`}
                    countTone="yellow"
                  />

                  <div className="relative space-y-3 pl-5 sm:pl-6 before:absolute before:top-4 before:bottom-4 before:left-[7px] before:w-[3px] before:rounded-full before:bg-[var(--line)]">
                    {group.items.map((row) => {
                      const isMajor = row.tipe === "major";
                      const isMinor = row.tipe === "minor";
                      const isFlashing = flashVer === row.versi;

                      return (
                        <article
                          key={row.id}
                          id={`cl-card-${row.versi}`}
                          {...bindContextMenu(() => ({
                            title: `${row.versi} · ${row.judul}`,
                            subtitle: `${fmtTanggal(row.tanggal)} · ${row.tipe.toUpperCase()}`,
                            items: [
                              {
                                label: "Baca Detail Lengkap",
                                icon: Eye,
                                onSelect: () => setDetailRow(row),
                              },
                              {
                                label: "Salin Tautan Versi",
                                icon: Link2,
                                onSelect: () =>
                                  copyText(
                                    linkUntukVersi(row),
                                    `Tautan ${row.versi} disalin!`,
                                  ),
                              },
                              {
                                label: "Salin Catatan (Markdown)",
                                icon: Copy,
                                onSelect: () =>
                                  copyText(
                                    formatMarkdownRelease(row),
                                    `Catatan ${row.versi} disalin!`,
                                  ),
                              },
                              ...(isValidSha(row.komit)
                                ? [
                                    {
                                      label: `Buka Commit ${row.komit.slice(0, 7)} di GitHub`,
                                      icon: ExternalLink,
                                      onSelect: () =>
                                        window.open(
                                          `${REPO_COMMIT_BASE}${encodeURIComponent(row.komit)}`,
                                          "_blank",
                                          "noopener,noreferrer",
                                        ),
                                    },
                                  ]
                                : []),
                              ...(bisaKelola
                                ? [
                                    { type: "separator" as const },
                                    {
                                      label: "Ubah Rilis",
                                      icon: Pencil,
                                      tone: "amber" as const,
                                      onSelect: () => openEditSheet(row),
                                    },
                                    {
                                      label: "Hapus Rilis",
                                      icon: Trash2,
                                      danger: true,
                                      onSelect: () => setDeleteTarget(row),
                                    },
                                  ]
                                : []),
                            ],
                          }))}
                          className={cn(
                            "relative rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] transition-all hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[5px_5px_0_var(--sh)]",
                            isMajor && "border-t-[7px] border-t-[var(--red)]",
                            isMinor && "border-t-[5px] border-t-[var(--yellow)]",
                            isFlashing && "ring-4 ring-[var(--yellow)]",
                          )}
                        >
                          {/* Titik node di rel timeline */}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute top-5 -left-[22px] sm:-left-[26px] h-3.5 w-3.5 rounded-full border-[2.5px] border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]",
                              isMajor
                                ? "bg-[var(--red)]"
                                : isMinor
                                  ? "bg-[var(--yellow)]"
                                  : "bg-[var(--surface)]",
                            )}
                          />

                          {/* Header Baris Atas */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-[10px] border-2 border-[var(--bd)] px-2.5 py-0.5 text-xs font-black tracking-tight",
                                isMajor
                                  ? "bg-[var(--red)] text-white"
                                  : "bg-[var(--inv-bg)] text-[var(--inv-fg)]",
                              )}
                            >
                              {row.versi}
                            </span>
                            <TipeBadge tipe={row.tipe} />
                            <ScopePill scope={row.scope} />

                            <div className="ml-auto flex items-center gap-1.5 text-[11px] font-bold text-[var(--gray)]">
                              <span>{fmtTanggal(row.tanggal)}</span>
                              <span className="hidden rounded-full border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-extrabold sm:inline">
                                {fmtRelatif(row.tanggal)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    linkUntukVersi(row),
                                    `Tautan ${row.versi} disalin!`,
                                  )
                                }
                                title="Salin tautan versi"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] border border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                              >
                                <Link2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          {/* Judul */}
                          <button
                            type="button"
                            onClick={() => setDetailRow(row)}
                            className="mt-2.5 block text-left text-[15px] sm:text-base font-black leading-snug tracking-tight text-[var(--ink)] transition-colors hover:text-[var(--red)] cursor-pointer"
                          >
                            {row.judul}
                          </button>

                          {/* Deskripsi, Sorotan & Tags (disembunyikan di mode ringkas) */}
                          {!compactMode && (
                            <>
                              <p className="mt-1.5 text-xs sm:text-[13px] font-semibold leading-relaxed text-[var(--gray)]">
                                {row.deskripsi}
                              </p>

                              {row.sorotan.length > 0 && (
                                <ul className="mt-2.5 space-y-1.5 rounded-[13px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-3 py-2.5">
                                  {row.sorotan.map((point, idx) => (
                                    <li
                                      key={idx}
                                      className="flex items-start gap-2 text-xs font-bold leading-snug text-[var(--ink)]"
                                    >
                                      <CheckCircle2
                                        className={cn(
                                          "mt-0.5 h-3.5 w-3.5 shrink-0",
                                          isMajor
                                            ? "text-[var(--red)]"
                                            : "text-[var(--green)]",
                                        )}
                                        strokeWidth={2.6}
                                      />
                                      <span>{point}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {row.tags.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {row.tags.map((t) => (
                                    <button
                                      key={t}
                                      type="button"
                                      onClick={() =>
                                        setTagFilter((cur) => (cur === t ? "" : t))
                                      }
                                      className={cn(
                                        "rounded-[8px] border px-2 py-0.5 text-[10.5px] font-extrabold transition-colors cursor-pointer",
                                        tagFilter === t
                                          ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)]"
                                          : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                                      )}
                                    >
                                      #{t}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </>
                          )}

                          {/* Footer: Diff Bar, Commit & Tombol Aksi */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[var(--line)] pt-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <DiffStatsInline row={row} />
                              {row.komit &&
                                (isValidSha(row.komit) ? (
                                  <a
                                    href={`${REPO_COMMIT_BASE}${encodeURIComponent(row.komit)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ink)] transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
                                    title={row.pesan || row.komit}
                                  >
                                    <GitCommitHorizontal className="h-3 w-3" />
                                    {row.komit.slice(0, 7)}
                                    <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                                  </a>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--gray)]">
                                    <GitCommitHorizontal className="h-3 w-3" />
                                    {row.komit.slice(0, 7)}
                                  </span>
                                ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2.5 text-[11px]"
                                onClick={() => setDetailRow(row)}
                              >
                                <Eye className="h-3 w-3" />
                                Detail
                              </Button>
                              {bisaKelola && (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => openEditSheet(row)}
                                    title="Ubah rilis"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px] hover:bg-[var(--red)] hover:text-white"
                                    onClick={() => setDeleteTarget(row)}
                                    title="Hapus rilis"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* KOLOM KANAN (30% — SIDEBAR INSIGHTS) */}
        <aside className="osis-side">
          {/* 4 KPI Stat Card Interaktif */}
          <div className="osis-side-stats">
            <OsisStatCard
              label="Total Rilis"
              value={fmtNum(insights.total)}
              sub={insights.rangeLabel}
              icon={Layers}
              tone="ink"
              active={tipeFilter === "semua"}
              onClick={() => setTipeFilter("semua")}
            />
            <OsisStatCard
              label="Major"
              value={fmtNum(insights.major)}
              sub="Rilis besar"
              icon={Zap}
              tone="red"
              active={tipeFilter === "major"}
              onClick={() =>
                setTipeFilter((cur) => (cur === "major" ? "semua" : "major"))
              }
            />
            <OsisStatCard
              label="Fitur Baru"
              value={fmtNum(insights.minor)}
              sub="Minor update"
              icon={Star}
              tone="yellow"
              active={tipeFilter === "minor"}
              onClick={() =>
                setTipeFilter((cur) => (cur === "minor" ? "semua" : "minor"))
              }
            />
            <OsisStatCard
              label="Perbaikan"
              value={fmtNum(insights.patch)}
              sub="Patch & fix"
              icon={Wrench}
              tone="green"
              active={tipeFilter === "patch"}
              onClick={() =>
                setTipeFilter((cur) => (cur === "patch" ? "semua" : "patch"))
              }
            />
          </div>

          {/* Grafik Aktivitas Rilis per Bulan */}
          <OsisPanel
            title="Aktivitas Bulanan"
            subtitle="Klik batang untuk filter bulan"
            icon={BarChart3}
            iconTone="yellow"
          >
            {insights.chartMonths.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)]">
                Belum ada data bulanan.
              </p>
            ) : (
              <div className="grid h-32 auto-cols-fr grid-flow-col items-end gap-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] px-2.5 pt-3 pb-2">
                {insights.chartMonths.map((m) => {
                  const pct = Math.max(
                    16,
                    Math.round((m.count / insights.maxMonthCount) * 100),
                  );
                  const active = bulanFilter === m.ym;
                  return (
                    <button
                      key={m.ym}
                      type="button"
                      onClick={() => {
                        setBulanFilter((cur) => (cur === m.ym ? "" : m.ym));
                        setWsTab("main");
                      }}
                      title={`${fmtBulan(m.ym)}: ${m.count} rilis`}
                      className="group flex h-full flex-col items-center justify-end gap-1 cursor-pointer"
                    >
                      <span
                        className={cn(
                          "text-[10.5px] font-black",
                          active ? "text-[var(--red)]" : "text-[var(--gray)]",
                        )}
                      >
                        {m.count}
                      </span>
                      <div className="flex w-full max-w-[30px] flex-1 items-end justify-center">
                        <span
                          className={cn(
                            "w-full rounded-t-[7px] rounded-b-[3px] border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)] transition-all group-hover:-translate-y-0.5",
                            active
                              ? "bg-[var(--red)]"
                              : "bg-[var(--yellow)] group-hover:bg-[var(--red)]",
                          )}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={cn(
                          "text-[10px] font-extrabold uppercase",
                          active ? "text-[var(--red)]" : "text-[var(--gray)]",
                        )}
                      >
                        {m.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </OsisPanel>

          {/* Lompat Cepat ke Milestone Major */}
          <OsisPanel
            title="Milestone Major"
            subtitle={`${insights.majors.length} tonggak besar`}
            icon={Zap}
            iconTone="red"
          >
            {insights.majors.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)]">
                Belum ada rilis major di cakupan ini.
              </p>
            ) : (
              <div className="space-y-1.5">
                {insights.majors.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => jumpToVersion(r.versi)}
                    className="flex w-full items-center gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-2 text-left transition-all hover:-translate-x-[1px] hover:-translate-y-[1px] hover:bg-[var(--surface)] hover:shadow-[2px_2px_0_var(--sh)] cursor-pointer"
                  >
                    <span className="shrink-0 rounded-[7px] border border-[var(--bd)] bg-[var(--red)] px-2 py-0.5 text-[10.5px] font-black text-white">
                      {r.versi}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                        {r.judul}
                      </div>
                      <div className="text-[10px] font-bold text-[var(--gray)]">
                        {fmtTanggal(r.tanggal)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </OsisPanel>

          {/* Tag Cloud */}
          <OsisPanel
            title="Area & Modul"
            subtitle="Filter cepat berdasarkan topik"
            icon={Tag}
            iconTone="blue"
          >
            {insights.topTags.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)]">
                Belum ada tag modul.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {insights.topTags.map(([tag, cnt]) => {
                  const active = tagFilter === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setTagFilter((cur) => (cur === tag ? "" : tag));
                        setWsTab("main");
                      }}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer",
                        active
                          ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                      )}
                    >
                      <span>#{tag}</span>
                      <span className="opacity-70 text-[10px]">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </OsisPanel>

          {/* Info Platform & Aturan SemVer */}
          <OsisPanel
            title="Info Versi & SemVer"
            icon={BookOpen}
            iconTone="ink"
          >
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-2.5">
                  <div className="text-[10px] font-black uppercase text-[var(--gray)]">
                    Versi Global
                  </div>
                  <div className="mt-0.5 text-sm font-black text-[var(--ink)]">
                    {latestGlobalVer}
                  </div>
                </div>
                <div className="rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-2.5">
                  <div className="text-[10px] font-black uppercase text-[var(--gray)]">
                    APK Android
                  </div>
                  <div className="mt-0.5 text-sm font-black text-[var(--green)]">
                    v{APP_CONFIG.APK_LATEST_VERSION_NAME}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 text-[11.5px] font-semibold text-[var(--gray)]">
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="text-[10px]">
                    vX.0.0
                  </Badge>
                  <span>Major — rombak besar / breaking</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="yellow" className="text-[10px]">
                    vX.1.0
                  </Badge>
                  <span>Minor — fitur atau modul baru</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px]">
                    vX.X.1
                  </Badge>
                  <span>Patch — perbaikan bug &amp; optimasi</span>
                </div>
              </div>
            </div>
          </OsisPanel>
        </aside>
      </OsisWorkspace>

      {/* DETAIL DIALOG */}
      <OsisDetailDialog
        open={Boolean(detailRow)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailRow(null);
            deepLinkedRef.current = "";
            if (paramVersi || searchParams.has("v")) {
              navigate("/changelog", { replace: true });
            }
          }
        }}
        title={detailRow ? `Detail Rilis ${detailRow.versi}` : "Detail Rilis"}
        subtitle={detailRow ? `${fmtTanggal(detailRow.tanggal)} · ${fmtRelatif(detailRow.tanggal)}` : ""}
        icon={detailRow?.tipe === "major" ? Zap : detailRow?.tipe === "minor" ? Star : Wrench}
        iconTone={detailRow?.tipe === "major" ? "red" : detailRow?.tipe === "minor" ? "yellow" : "ink"}
        size="lg"
        footer={
          detailRow && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copyText(
                    linkUntukVersi(detailRow),
                    `Tautan ${detailRow.versi} disalin!`,
                  )
                }
              >
                <Link2 className="h-3.5 w-3.5" />
                Salin Link
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copyText(
                    formatMarkdownRelease(detailRow),
                    `Catatan ${detailRow.versi} disalin!`,
                  )
                }
              >
                <Copy className="h-3.5 w-3.5" />
                Salin Markdown
              </Button>
              {bisaKelola && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const target = detailRow;
                      setDetailRow(null);
                      openEditSheet(target);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setDeleteTarget(detailRow)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          )
        }
      >
        {detailRow && (
          <div className="space-y-4">
            <OsisDetailHero
              tone={
                detailRow.tipe === "major"
                  ? "keluar"
                  : detailRow.tipe === "minor"
                    ? "yellow"
                    : "default"
              }
              chips={
                <>
                  <span className="inline-flex items-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] px-2.5 py-0.5 text-xs font-black text-[var(--inv-fg)]">
                    {detailRow.versi}
                  </span>
                  <TipeBadge tipe={detailRow.tipe} />
                  <ScopePill scope={detailRow.scope} />
                </>
              }
              title={detailRow.judul}
              subtitle={detailRow.deskripsi}
            />

            {detailRow.sorotan.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  Sorotan Perubahan
                </div>
                <ul className="space-y-2 rounded-[15px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5">
                  {detailRow.sorotan.map((s, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs sm:text-[13px] font-bold leading-snug text-[var(--ink)]"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--green)]"
                        strokeWidth={2.5}
                      />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <OsisKvTile
                label="Tanggal Rilis"
                value={`${fmtTanggal(detailRow.tanggal)} (${fmtRelatif(detailRow.tanggal)})`}
                icon={CalendarDays}
                tone="blue"
              />
              <OsisKvTile
                label="File & Baris Kode"
                value={
                  detailRow.files || detailRow.tambah || detailRow.kurang ? (
                    <DiffStatsInline row={detailRow} />
                  ) : (
                    "Tidak dicatat"
                  )
                }
                icon={Code2}
                tone="green"
              />
              {(detailRow.komit || detailRow.pesan) && (
                <OsisKvTile
                  label="Referensi Commit Git"
                  wide
                  icon={GitCommitHorizontal}
                  tone="purple"
                  value={
                    <div className="flex flex-wrap items-center gap-2">
                      {detailRow.komit &&
                        (isValidSha(detailRow.komit) ? (
                          <a
                            href={`${REPO_COMMIT_BASE}${encodeURIComponent(detailRow.komit)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-[8px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-xs font-black text-[var(--on-yellow)]"
                          >
                            {detailRow.komit.slice(0, 7)}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <code className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-xs">
                            {detailRow.komit}
                          </code>
                        ))}
                      {detailRow.pesan && (
                        <span className="text-xs font-semibold text-[var(--gray)]">
                          {detailRow.pesan}
                        </span>
                      )}
                    </div>
                  }
                />
              )}
            </div>

            {detailRow.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {detailRow.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--ink)]"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </OsisDetailDialog>

      {/* FORM SHEET TAMBAH / UBAH (khusus hak "changelog") */}
      {bisaKelola && (
        <OsisSheet
          open={sheetOpen}
          onOpenChange={(open) => {
            setSheetOpen(open);
            if (!open) setEditingRow(null);
          }}
          title={editingRow ? `Ubah Rilis ${editingRow.versi}` : "Catat Rilis Baru"}
          subtitle="Publikasikan catatan pembaruan ke tabel changelog"
          icon={History}
          iconTone={editingRow ? "amber" : "red"}
          badge={editingRow ? "Edit" : "Baru"}
          size="wide"
          hint="Ctrl+Enter untuk simpan"
          onSubmitShortcut={() => {
            if (!saveMutation.isPending) saveMutation.mutate();
          }}
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSheetOpen(false)}
                disabled={saveMutation.isPending}
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {editingRow ? "Simpan Perubahan" : "Tayangkan Rilis"}
                  </>
                )}
              </Button>
            </div>
          }
        >
          <div className="space-y-5">
            <FormDraftBanner
              visible={draft.restored}
              savedAt={draft.savedAt}
              onDiscard={() => {
                draft.clearDraft();
                setForm(
                  editingRow
                    ? {
                        versiManual: editingRow.versi,
                        tipe: editingRow.tipe,
                        scope: editingRow.scope,
                        judul: editingRow.judul,
                        deskripsi: editingRow.deskripsi,
                        sorotanText: editingRow.sorotan.join("\n"),
                        tagsText: editingRow.tags.join(", "),
                        tanggal: editingRow.tanggal || todayIso(),
                        komit: editingRow.komit || "",
                        pesan: editingRow.pesan || "",
                        files: String(editingRow.files || 0),
                        tambah: String(editingRow.tambah || 0),
                        kurang: String(editingRow.kurang || 0),
                      }
                    : makeEmptyDraft(activeTab === "publik" ? "publik" : "internal"),
                );
              }}
            />

            <div className="osis-fcols">
              {/* Kolom Kiri Form */}
              <div className="osis-fstack">
                <div className="osis-fsec">
                  <div className="osis-fsec-head">Identitas Rilis</div>

                  <div className="space-y-1.5">
                    <Label>Cakupan Tampil *</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "internal" as const, label: "Internal", icon: ShieldCheck },
                          { id: "keduanya" as const, label: "Keduanya", icon: Layers },
                          { id: "publik" as const, label: "Publik", icon: Globe },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const on = form.scope === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setForm((p) => ({ ...p, scope: opt.id }))}
                            className={cn(
                              "flex items-center justify-center gap-1.5 rounded-[12px] border-2 px-2.5 py-2 text-xs font-black transition-all cursor-pointer",
                              on
                                ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--bd)]",
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Jenis Perubahan *</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "patch" as const, label: "Patch", sub: "Fix kecil" },
                          { id: "minor" as const, label: "Minor", sub: "Fitur baru" },
                          { id: "major" as const, label: "Major", sub: "Rombak besar" },
                        ] as const
                      ).map((opt) => {
                        const on = form.tipe === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setForm((p) => ({ ...p, tipe: opt.id }))}
                            className={cn(
                              "rounded-[12px] border-2 px-2.5 py-2 text-left transition-all cursor-pointer",
                              on
                                ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--bd)]",
                            )}
                          >
                            <div className="text-xs font-black">{opt.label}</div>
                            <div className="text-[10px] font-bold opacity-75">
                              {opt.sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!editingRow && (
                    <div className="space-y-1.5">
                      <Label htmlFor="cl-form-ver">
                        Nomor Versi (kosongkan = otomatis{" "}
                        <strong className="text-[var(--red)]">{nextAutoVersion}</strong>)
                      </Label>
                      <Input
                        id="cl-form-ver"
                        placeholder={nextAutoVersion}
                        value={form.versiManual}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, versiManual: e.target.value }))
                        }
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="cl-form-date">Tanggal Rilis</Label>
                    <OsisDatePicker
                      id="cl-form-date"
                      value={form.tanggal}
                      onChange={(val) => setForm((p) => ({ ...p, tanggal: val }))}
                    />
                  </div>
                </div>
              </div>

              {/* Kolom Kanan Form */}
              <div className="osis-fstack">
                <div className="osis-fsec">
                  <div className="osis-fsec-head">Konten Catatan Rilis</div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cl-form-judul">Judul Rilis *</Label>
                    <Input
                      id="cl-form-judul"
                      maxLength={120}
                      placeholder="cth: Rebuild Halaman Changelog Publik & Internal"
                      value={form.judul}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, judul: e.target.value }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cl-form-desc">Deskripsi Ringkas *</Label>
                    <Textarea
                      id="cl-form-desc"
                      rows={3}
                      maxLength={1000}
                      placeholder="Jelaskan inti pembaruan secara jelas untuk pengguna…"
                      value={form.deskripsi}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, deskripsi: e.target.value }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cl-form-sorotan">
                      Poin Sorotan (opsional, 1 baris = 1 poin)
                    </Label>
                    <Textarea
                      id="cl-form-sorotan"
                      rows={3}
                      placeholder={
                        "Pemisahan changelog situs publik & portal internal\nGrafik aktivitas rilis per bulan\nLompat cepat ke milestone Major"
                      }
                      value={form.sorotanText}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, sorotanText: e.target.value }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cl-form-tags">Tag Area / Modul (pisahkan koma)</Label>
                    <Input
                      id="cl-form-tags"
                      placeholder="cth: UI/UX, PWA, Absensi"
                      value={form.tagsText}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, tagsText: e.target.value }))
                      }
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {QUICK_TAGS.slice(0, 14).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => appendQuickTag(t)}
                          className="rounded-full border border-[var(--line)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                        >
                          +{t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Metadata Commit Git (opsional) */}
            <details className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)] px-3.5 py-2.5">
              <summary className="cursor-pointer text-xs font-extrabold text-[var(--gray)]">
                Metadata Commit GitHub (opsional)
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="cl-form-komit">Hash Commit</Label>
                  <Input
                    id="cl-form-komit"
                    maxLength={64}
                    placeholder="cth: df8b4ca"
                    value={form.komit}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, komit: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cl-form-pesan">Pesan Commit</Label>
                  <Input
                    id="cl-form-pesan"
                    maxLength={200}
                    placeholder="cth: feat(changelog): rebuild"
                    value={form.pesan}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, pesan: e.target.value }))
                    }
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <div className="space-y-1">
                    <Label htmlFor="cl-form-files">Jumlah File</Label>
                    <Input
                      id="cl-form-files"
                      type="number"
                      min={0}
                      value={form.files}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, files: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-form-tambah">+ Baris Tambah</Label>
                    <Input
                      id="cl-form-tambah"
                      type="number"
                      min={0}
                      value={form.tambah}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, tambah: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cl-form-kurang">- Baris Kurang</Label>
                    <Input
                      id="cl-form-kurang"
                      type="number"
                      min={0}
                      value={form.kurang}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, kurang: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>
            </details>
          </div>
        </OsisSheet>
      )}

      {/* SMART FAB (khusus hak "changelog") */}
      {bisaKelola && (
        <OsisFab
          actions={[
            {
              id: "tambah-changelog",
              label: "Catat Rilis",
              icon: Plus,
              primary: true,
              onClick: openCreateSheet,
            },
          ]}
        />
      )}

      {/* CONFIRM DELETE */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Hapus Rilis ${deleteTarget.versi}?` : "Hapus Rilis?"}
        description={
          deleteTarget
            ? `Catatan "${deleteTarget.judul}" akan dihapus permanen dari database changelog.`
            : ""
        }
        confirmLabel="Ya, Hapus"
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}

export default ChangelogPage;
