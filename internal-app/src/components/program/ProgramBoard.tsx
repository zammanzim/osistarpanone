import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Ban,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Target,
  Trash2,
  TrendingUp,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  createProgram,
  deleteProgram,
  fetchProgramList,
  fetchSekbidList,
  PROGRAM_STATUS_LABEL,
  PROGRAM_STATUS_OPTIONS,
  updateProgram,
  type ProgramRow,
  type ProgramStatus,
  type ProgramTipe,
} from "@/api/program";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import {
  OsisDetailHero,
  OsisGoPill,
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
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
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
import { Textarea } from "@/components/ui/textarea";

type SortKey =
  | "tgl_desc"
  | "tgl_asc"
  | "progress_desc"
  | "progress_asc"
  | "nama_asc";

interface ProgramBoardProps {
  tipe: ProgramTipe;
}

const PROGRESS_PRESETS = [0, 25, 50, 75, 100] as const;

function todayYmd(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

function fmtTanggal(ymd: string | null | undefined): string {
  if (!ymd) return "-";
  try {
    const [y, m, d] = String(ymd).slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return String(ymd);
    return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(ymd);
  }
}

function fmtRentang(p: Pick<ProgramRow, "tgl_mulai" | "tgl_selesai">): string {
  if (!p.tgl_mulai && !p.tgl_selesai) return "Belum dijadwalkan";
  if (p.tgl_mulai && p.tgl_selesai) {
    if (p.tgl_mulai.slice(0, 10) === p.tgl_selesai.slice(0, 10)) {
      return fmtTanggal(p.tgl_mulai);
    }
    return `${fmtTanggal(p.tgl_mulai)} – ${fmtTanggal(p.tgl_selesai)}`;
  }
  return fmtTanggal(p.tgl_mulai || p.tgl_selesai);
}

function labelBulan(key: string): string {
  if (!key) return "Tanpa Tanggal";
  try {
    const [y, m] = key.split("-").map(Number);
    if (!y || !m) return key;
    const nama = new Date(y, m - 1, 1, 12, 0, 0).toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
    return nama.charAt(0).toUpperCase() + nama.slice(1);
  } catch {
    return key;
  }
}

function clampProg(val: number | null | undefined): number {
  const n = Math.round(Number(val ?? 0));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function normalizeStatus(st: string | null | undefined): ProgramStatus {
  if (
    st === "rencana" ||
    st === "berjalan" ||
    st === "selesai" ||
    st === "batal"
  ) {
    return st;
  }
  return "rencana";
}

function StatusBadge({ status }: { status: string | null | undefined }) {
  const st = normalizeStatus(status);
  const label = PROGRAM_STATUS_LABEL[st] || st;

  if (st === "berjalan") {
    return (
      <Badge
        variant="outline"
        className="border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]"
      >
        <Play className="h-3 w-3" />
        <span>{label}</span>
      </Badge>
    );
  }
  if (st === "selesai") {
    return (
      <Badge variant="green">
        <CheckCircle2 className="h-3 w-3" />
        <span>{label}</span>
      </Badge>
    );
  }
  if (st === "batal") {
    return (
      <Badge variant="default">
        <Ban className="h-3 w-3" />
        <span>{label}</span>
      </Badge>
    );
  }
  return (
    <Badge variant="yellow">
      <Clock className="h-3 w-3" />
      <span>{label}</span>
    </Badge>
  );
}

function ProgressBar({
  value,
  status,
  size = "sm",
}: {
  value: number;
  status?: string | null;
  size?: "sm" | "md";
}) {
  const v = clampProg(value);
  const done = v >= 100 || status === "selesai";
  const cancelled = status === "batal";

  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-[8px] border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[1.5px_1.5px_0_var(--sh)]",
        size === "md" ? "h-4" : "h-2.5",
      )}
    >
      <div
        className={cn(
          "h-full transition-all duration-300",
          cancelled
            ? "bg-[var(--gray)]/60"
            : done
              ? "bg-[var(--green)]"
              : status === "berjalan"
                ? "bg-[var(--tone-blue-fg)]"
                : "bg-[var(--red)]",
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export function ProgramBoard({ tipe }: ProgramBoardProps) {
  const queryClient = useQueryClient();
  const { user, akses, angkatanAktif, isSuper, isLintasAngkatan, bisa } =
    useAuth();

  const isBulanan = tipe === "bulanan";
  const defaultSort: SortKey = isBulanan ? "tgl_desc" : "tgl_asc";
  const judulHalaman = isBulanan ? "Program Bulanan" : "Program Tahunan";
  const deskripsiHalaman = isBulanan
    ? "Kegiatan operasional OSIS bulan per bulan lengkap dengan pantauan progres per sekbid."
    : "Rencana besar program kerja OSIS selama satu tahun periode kepengurusan.";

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

  const [form, setForm] = React.useState<{
    sekbid_id: string;
    nama: string;
    deskripsi: string;
    pj: string;
    tgl_mulai: string;
    tgl_selesai: string;
    lokasi: string;
    target_peserta: string;
    status: ProgramStatus;
    progress: number;
    catatan: string;
  }>({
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

  // Pengelompokan bulanan (khusus Program Bulanan saat urut tanggal)
  const useMonthGrouping =
    isBulanan && (sortBy === "tgl_desc" || sortBy === "tgl_asc");

  const groupedByMonth = React.useMemo(() => {
    if (!useMonthGrouping) return [];
    const map = new Map<string, ProgramRow[]>();
    for (const p of visibleRows) {
      const key = p.tgl_mulai ? String(p.tgl_mulai).slice(0, 7) : "";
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
  }, [useMonthGrouping, visibleRows, sortBy]);

  const hasFilters = Boolean(
    filterSekbid || filterStatus || filterQ.trim() || sortBy !== defaultSort,
  );

  function resetFilters() {
    setFilterSekbid(null);
    setFilterStatus("");
    setFilterQ("");
    setSortBy(defaultSort);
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

  const renderCard = (p: ProgramRow) => {
    const prog = clampProg(p.progress);
    const editable = bisaKendali(p.sekbid_id, p.angkatan_id);

    return (
      <Card
        key={p.id}
        interactive
        onClick={() => setDetailItem(p)}
        {...bindContextMenu(() => ({
          title: p.nama || "Program Kerja",
          subtitle: `${namaSekbid(p.sekbid_id)} · ${prog}% selesai`,
          badge: isBulanan ? "Bulanan" : "Tahunan",
          items: [
            {
              label: "Lihat Detail",
              icon: Eye,
              tone: "blue",
              onSelect: () => setDetailItem(p),
            },
            {
              label: "Salin Nama Program",
              icon: Copy,
              onSelect: () =>
                copyToClipboard(p.nama || "", "Nama program disalin!"),
            },
            { type: "separator" },
            {
              label: "Edit Program",
              icon: Pencil,
              tone: "yellow",
              hidden: !editable,
              onSelect: () => openEdit(p),
            },
            {
              label: "Hapus Program",
              icon: Trash2,
              danger: true,
              hidden: !editable,
              onSelect: () => setDeleteTarget(p),
            },
          ],
        }))}
        className="flex flex-col overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] shadow-[4px_4px_0_var(--sh)]"
      >
        <CardContent className="flex flex-1 flex-col justify-between gap-3.5 p-4">
          <div className="space-y-2.5">
            {/* Top badges */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <Badge variant="outline" className="max-w-[65%] truncate">
                {namaSekbid(p.sekbid_id)}
              </Badge>
              <StatusBadge status={p.status} />
            </div>

            {/* Title & short description */}
            <div>
              <h3 className="line-clamp-2 text-base font-black leading-snug">
                {p.nama || "Tanpa Nama"}
              </h3>
              {p.deskripsi && (
                <p className="mt-1 line-clamp-2 text-xs font-medium text-[var(--gray)]">
                  {p.deskripsi}
                </p>
              )}
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="uppercase tracking-[0.04em] text-[var(--gray)]">
                  Progress
                </span>
                <span
                  className={cn(
                    "tabular font-black",
                    prog >= 100 || p.status === "selesai"
                      ? "text-[var(--green)]"
                      : "text-[var(--ink)]",
                  )}
                >
                  {prog}%
                </span>
              </div>
              <ProgressBar value={prog} status={p.status} />
            </div>

            {/* Metadata rows */}
            <div className="space-y-1 pt-0.5 text-xs font-semibold text-[var(--gray)]">
              <div className="flex items-center gap-1.5 truncate">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
                <span className="truncate">{fmtRentang(p)}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <User className="h-3.5 w-3.5 shrink-0 text-[var(--tone-blue-fg)]" />
                <span className="truncate">
                  {p.pj ? `PJ: ${p.pj}` : "Belum ada PJ"}
                </span>
              </div>
              {p.lokasi && (
                <div className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--green)]" />
                  <span className="truncate">{p.lokasi}</span>
                </div>
              )}
            </div>
          </div>

          {/* Card Footer */}
          <div className="flex items-center justify-between gap-2 border-t-2 border-[var(--line)] pt-2.5 text-[11px] font-bold text-[var(--gray)]">
            <span className="truncate">
              {p.pengunggah ? `Oleh ${p.pengunggah}` : "Pengurus OSIS"}
            </span>
            {editable && (
              <div
                className="flex items-center gap-0.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => openEdit(p)}
                  title="Edit program"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-[var(--red)]"
                  onClick={() => setDeleteTarget(p)}
                  title="Hapus program"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  const detailKalenderUrl = detailItem?.tgl_mulai
    ? `/kalender?tgl=${String(detailItem.tgl_mulai).slice(0, 10)}`
    : "/kalender";

  return (
    <div className="space-y-5">
      {/* Header */}
      <OsisHero
        icon={isBulanan ? CalendarRange : Calendar}
        iconTone="yellow"
        kicker="PROKER & MEDIA"
        title={judulHalaman}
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
        <aside className="osis-side">
          <div className="osis-side-stats grid grid-cols-2 gap-2.5">
            <OsisStatCard
              label="Total Program"
              value={stats.total}
              sub={stats.batal > 0 ? `${stats.batal} dibatalkan` : "Semua aktif"}
              icon={Layers}
              tone="ink"
              active={filterStatus === ""}
              onClick={() => {
                setFilterStatus("");
                setMobileTab("main");
              }}
            />

            <OsisStatCard
              label="Berjalan"
              value={stats.berjalan}
              sub="Sedang dieksekusi"
              icon={Play}
              tone="blue"
              valueClassName="text-[var(--tone-blue-fg)]"
              active={filterStatus === "berjalan"}
              onClick={() => {
                setFilterStatus((cur) => (cur === "berjalan" ? "" : "berjalan"));
                setMobileTab("main");
              }}
            />

            <OsisStatCard
              label="Selesai"
              value={stats.selesai}
              sub="Terlaksana"
              icon={CheckCircle2}
              tone="green"
              surface="mint"
              valueClassName="text-[var(--green)]"
              active={filterStatus === "selesai"}
              onClick={() => {
                setFilterStatus((cur) => (cur === "selesai" ? "" : "selesai"));
                setMobileTab("main");
              }}
            />

            <OsisStatCard
              label="Rencana"
              value={stats.rencana}
              sub="Terjadwal"
              icon={Clock}
              tone="yellow"
              active={filterStatus === "rencana"}
              onClick={() => {
                setFilterStatus((cur) => (cur === "rencana" ? "" : "rencana"));
                setMobileTab("main");
              }}
            />

            <OsisStatCard
              label="Rata-rata Progress"
              value={`${stats.avgProgress}%`}
              sub={
                <div className="mt-1">
                  <ProgressBar value={stats.avgProgress} />
                </div>
              }
              icon={TrendingUp}
              tone="yellow"
              surface="amber"
              valueClassName="text-[var(--tone-amber-fg)]"
              className="col-span-2"
            />
          </div>

          {/* Sekbid & Status Filter Panel */}
          <OsisPanel
            title="Sekbid & Status Program"
            icon={Layers}
            iconTone="yellow"
            contentClassName="p-3.5 space-y-3"
            action={
              <div className="flex items-center gap-1.5">
                <Badge variant="dark" className="tabular">
                  {visibleRows.length} / {semuaTipe.length}
                </Badge>
                {hasFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-[var(--red)]"
                    onClick={resetFilters}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </Button>
                )}
              </div>
            }
          >
        {/* Sekbid Pill Rail */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setFilterSekbid(null);
              setMobileTab("main");
            }}
            className="shrink-0 cursor-pointer"
          >
            <Badge
              variant={filterSekbid === null ? "default" : "outline"}
              className="tabular"
            >
              Semua Sekbid ({semuaTipe.length})
            </Badge>
          </button>
          {sekbidList.map((sb) => {
            const count = countBySekbid.get(Number(sb.id)) || 0;
            return (
              <button
                key={sb.id}
                type="button"
                onClick={() => {
                  setFilterSekbid((prev) => (prev === sb.id ? null : sb.id));
                  setMobileTab("main");
                }}
                className="shrink-0 cursor-pointer"
              >
                <Badge
                  variant={filterSekbid === sb.id ? "yellow" : "outline"}
                  className="tabular"
                >
                  {sb.nama}
                  {count > 0 ? ` (${count})` : ""}
                </Badge>
              </button>
            );
          })}
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t-2 border-dashed border-[var(--line)] pt-2.5">
          <button
            type="button"
            onClick={() => {
              setFilterStatus("");
              setMobileTab("main");
            }}
            className="cursor-pointer"
          >
            <Badge
              variant={filterStatus === "" ? "dark" : "outline"}
              className="tabular"
            >
              Semua ({countByStatus.semua})
            </Badge>
          </button>
          {PROGRAM_STATUS_OPTIONS.map((opt) => {
            const active = filterStatus === opt.value;
            const cnt = countByStatus[opt.value];
            const activeVariant =
              opt.value === "selesai"
                ? "green"
                : opt.value === "batal"
                  ? "default"
                  : opt.value === "rencana"
                    ? "yellow"
                    : "dark";
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setFilterStatus((cur) =>
                    cur === opt.value ? "" : opt.value,
                  );
                  setMobileTab("main");
                }}
                className="cursor-pointer"
              >
                <Badge
                  variant={active ? activeVariant : "outline"}
                  className="tabular"
                >
                  {opt.label} ({cnt})
                </Badge>
              </button>
            );
          })}
        </div>
      </OsisPanel>
        </aside>

        {/* Kiri 70%: Daftar Program */}
        <section className="osis-main">
      {/* Main Content */}
      {programQuery.isLoading ? (
        <CardGridSkeleton count={6} cols={2} mediaAspect="none" />
      ) : programQuery.isError ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <div className="text-base font-extrabold text-[var(--red)]">
              Gagal memuat data program
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Periksa koneksi internetmu lalu coba muat ulang.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void programQuery.refetch()}
            >
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      ) : visibleRows.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <CalendarDays className="mx-auto h-10 w-10 text-[var(--red)] opacity-70" />
            <div className="text-base font-extrabold">
              {hasFilters
                ? "Tidak ada program yang cocok"
                : `Belum ada ${judulHalaman.toLowerCase()}`}
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {hasFilters
                ? "Coba ubah filter sekbid, status, atau kata kunci pencarian."
                : isBulanan
                  ? "Tambahkan kegiatan operasional bulanan pertama untuk sekbidmu."
                  : "Tambahkan rencana program kerja tahunan pertama untuk periode ini."}
            </p>
            {!hasFilters && bolehTambah && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                <span>Tambah Program</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : useMonthGrouping ? (
        <div className="space-y-6">
          {groupedByMonth.map((group) => (
            <OsisPanel
              key={group.key || "__none__"}
              title={labelBulan(group.key)}
              icon={CalendarDays}
              iconTone="yellow"
              action={
                <Badge variant="dark" className="tabular">
                  {group.items.length} program
                </Badge>
              }
              contentClassName="p-4"
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map(renderCard)}
              </div>
            </OsisPanel>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visibleRows.map(renderCard)}
        </div>
      )}
        </section>
      </OsisWorkspace>

      {/* Detail Modal (Universal OsisDetailDialog) */}
      <OsisDetailDialog
        open={Boolean(detailItem)}
        onOpenChange={(o) => !o && setDetailItem(null)}
        title={`Detail ${judulHalaman}`}
        subtitle="Jadwal, penanggung jawab, dan capaian pelaksanaan program."
        icon={CalendarDays}
        iconTone="blue"
        size="md"
        footer={
          detailItem ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link to={detailKalenderUrl}>
                  <CalendarCheck className="h-3.5 w-3.5" />
                  <span>Kalender</span>
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </Link>
              </Button>
              {bisaKendali(detailItem.sekbid_id, detailItem.angkatan_id) && (
                <>
                  <Button
                    variant="yellow"
                    size="sm"
                    onClick={() => openEdit(detailItem)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setDeleteTarget(detailItem)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </Button>
                </>
              )}
            </>
          ) : undefined
        }
      >
        {detailItem && (
          <>
            {/* Signature Neo-Brutalist Detail Hero */}
            <OsisDetailHero
                tone="blue"
                chips={
                  <>
                    <Badge variant="dark">
                      {isBulanan ? "Bulanan" : "Tahunan"}
                    </Badge>
                    <Badge variant="outline">
                      {namaSekbid(detailItem.sekbid_id)}
                    </Badge>
                    <StatusBadge status={detailItem.status} />
                  </>
                }
                title={detailItem.nama || "Tanpa Nama"}
                subtitle={
                  <span>
                    Diunggah oleh{" "}
                    <strong className="font-black text-[var(--ink)]">
                      {detailItem.pengunggah || "Pengurus OSIS"}
                    </strong>
                    {detailItem.created_at
                      ? ` · ${fmtTanggal(detailItem.created_at)}`
                      : ""}
                  </span>
                }
              >
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="uppercase tracking-[0.06em] text-[var(--tone-blue-fg)]">
                      Progress Pelaksanaan
                    </span>
                    <span className="tabular text-sm font-black text-[var(--ink)]">
                      {clampProg(detailItem.progress)}% selesai
                    </span>
                  </div>
                  <ProgressBar
                    value={clampProg(detailItem.progress)}
                    status={detailItem.status}
                    size="md"
                  />
                </div>
              </OsisDetailHero>

              {/* Signature KV Tile Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <OsisKvTile
                  icon={User}
                  tone="blue"
                  label="PIC / Penanggung Jawab"
                  value={detailItem.pj || "-"}
                />
                <OsisKvTile
                  icon={Target}
                  tone="purple"
                  label="Target Peserta"
                  value={detailItem.target_peserta || "-"}
                />
                <OsisKvTile
                  icon={CalendarDays}
                  tone="red"
                  label="Tanggal"
                  value={fmtRentang(detailItem)}
                />
                <OsisKvTile
                  icon={MapPin}
                  tone="green"
                  label="Lokasi"
                  value={detailItem.lokasi || "-"}
                />
                {detailItem.deskripsi && (
                  <OsisKvTile
                    wide
                    icon={FileText}
                    tone="ink"
                    label="Deskripsi Program"
                    value={
                      <span className="font-semibold whitespace-pre-line">
                        {detailItem.deskripsi}
                      </span>
                    }
                  />
                )}
                {detailItem.catatan && (
                  <OsisKvTile
                    wide
                    icon={StickyNote}
                    tone="yellow"
                    label="Catatan"
                    value={
                      <span className="font-semibold whitespace-pre-line">
                        {detailItem.catatan}
                      </span>
                    }
                  />
                )}
              </div>
          </>
        )}
      </OsisDetailDialog>

      {/* Add / Edit Form Bottom Sheet */}
      <OsisSheet
        open={formOpen}
        onOpenChange={(o) => !o && closeForm()}
        title={
          editingItem ? `Edit ${judulHalaman}` : `Tambah ${judulHalaman}`
        }
        subtitle="Atur detail rencana program, penanggung jawab, jadwal pelaksanaan, dan capaian progres."
        icon={isBulanan ? CalendarRange : Calendar}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={closeForm}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="program-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {saveMutation.isPending ? "Menyimpan..." : "Simpan Program"}
              </span>
            </Button>
          </>
        }
      >
          <form
            id="program-form"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            {/* Sekbid */}
            <div className="space-y-1.5">
              <Label>Sekbid *</Label>
              {bisaGlobal ? (
                <Select
                  value={form.sekbid_id}
                  onValueChange={(v) =>
                    setForm((s) => ({ ...s, sekbid_id: v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih sekbid" />
                  </SelectTrigger>
                  <SelectContent>
                    {sekbidList.map((sb) => (
                      <SelectItem key={sb.id} value={String(sb.id)}>
                        {sb.nama}
                        {sb.kategori ? ` (${sb.kategori})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex h-11 items-center justify-between rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] px-3.5 text-sm font-bold text-[var(--ink)]">
                  <span>
                    {akses?.sekbid_nama || namaSekbid(sekbidSaya)}
                  </span>
                  <Badge variant="outline">Terkunci ke Sekbidmu</Badge>
                </div>
              )}
            </div>

            {/* Nama Program */}
            <div className="space-y-1.5">
              <Label htmlFor="prog-nama">Nama Program *</Label>
              <Input
                id="prog-nama"
                maxLength={120}
                value={form.nama}
                onChange={(e) =>
                  setForm((s) => ({ ...s, nama: e.target.value }))
                }
                placeholder="cth. Makrab OSIS 2026"
              />
            </div>

            {/* Status & Progress */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => {
                    const nextSt = normalizeStatus(v);
                    setForm((s) => ({
                      ...s,
                      status: nextSt,
                      progress:
                        nextSt === "selesai" && s.progress < 100
                          ? 100
                          : s.progress,
                    }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROGRAM_STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="prog-progress-num">
                    Progress ({clampProg(form.progress)}%)
                  </Label>
                  <Input
                    id="prog-progress-num"
                    type="number"
                    min={0}
                    max={100}
                    value={form.progress}
                    onChange={(e) =>
                      setForm((s) => ({
                        ...s,
                        progress: clampProg(Number(e.target.value)),
                      }))
                    }
                    className="h-7 w-20 px-2 py-0.5 text-right text-xs"
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={clampProg(form.progress)}
                  onChange={(e) =>
                    setForm((s) => ({
                      ...s,
                      progress: clampProg(Number(e.target.value)),
                    }))
                  }
                  className="w-full cursor-pointer accent-[var(--red)]"
                />
                <div className="flex items-center gap-1">
                  {PROGRESS_PRESETS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setForm((s) => ({ ...s, progress: pct }))
                      }
                      className={cn(
                        "flex-1 rounded-[8px] border-2 border-[var(--bd)] py-0.5 text-[11px] font-extrabold cursor-pointer transition-colors",
                        clampProg(form.progress) === pct
                          ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                          : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                      )}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* PJ & Lokasi */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prog-pj">Penanggung Jawab (PIC) *</Label>
                <Input
                  id="prog-pj"
                  maxLength={80}
                  value={form.pj}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, pj: e.target.value }))
                  }
                  placeholder="Nama penanggung jawab"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prog-lokasi">Lokasi</Label>
                <Input
                  id="prog-lokasi"
                  maxLength={80}
                  value={form.lokasi}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, lokasi: e.target.value }))
                  }
                  placeholder="cth. Aula / Lapangan Utama"
                />
              </div>
            </div>

            {/* Tanggal Mulai & Selesai */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prog-mulai">Tanggal Mulai *</Label>
                <OsisDatePicker
                  id="prog-mulai"
                  type="date"
                  value={form.tgl_mulai}
                  onChange={(v) =>
                    setForm((s) => ({ ...s, tgl_mulai: v }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prog-selesai">Tanggal Selesai</Label>
                <OsisDatePicker
                  id="prog-selesai"
                  type="date"
                  value={form.tgl_selesai}
                  onChange={(v) =>
                    setForm((s) => ({ ...s, tgl_selesai: v }))
                  }
                />
              </div>
            </div>

            {/* Target Peserta */}
            <div className="space-y-1.5">
              <Label htmlFor="prog-target">Target Peserta</Label>
              <Input
                id="prog-target"
                maxLength={80}
                value={form.target_peserta}
                onChange={(e) =>
                  setForm((s) => ({ ...s, target_peserta: e.target.value }))
                }
                placeholder="cth. Seluruh siswa kelas X–XII"
              />
            </div>

            {/* Deskripsi */}
            <div className="space-y-1.5">
              <Label htmlFor="prog-desk">Deskripsi</Label>
              <Textarea
                id="prog-desk"
                rows={3}
                maxLength={1000}
                value={form.deskripsi}
                onChange={(e) =>
                  setForm((s) => ({ ...s, deskripsi: e.target.value }))
                }
                placeholder="Gambaran singkat pelaksanaan dan tujuan program..."
              />
            </div>

            {/* Catatan */}
            <div className="space-y-1.5">
              <Label htmlFor="prog-catatan">Catatan (opsional)</Label>
              <Textarea
                id="prog-catatan"
                rows={3}
                maxLength={2000}
                value={form.catatan}
                onChange={(e) =>
                  setForm((s) => ({ ...s, catatan: e.target.value }))
                }
                placeholder="Kendala, evaluasi, atau tindak lanjut..."
              />
            </div>

          </form>
      </OsisSheet>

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
