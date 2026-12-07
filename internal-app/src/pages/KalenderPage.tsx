import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Calendar as CalendarIcon,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Flag,
  Hourglass,
  Images,
  List,
  Loader2,
  LocateFixed,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAgendaRange, normalizeAgendaFotos } from "@/api/agenda";
import {
  createKalender,
  deleteKalender,
  fetchKalenderList,
  fetchProgramList,
  fetchSekbidList,
  setKalenderSelesai,
  updateKalender,
  type KalenderFormPayload,
  type KalenderRow,
} from "@/api/kalender";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { kirimPushManual } from "@/lib/push-api";
import { cn } from "@/lib/utils";
import {
  OsisDetailHero,
  OsisHero,
  OsisKvTile,
  OsisPanel,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { bindContextMenu, copyToClipboard } from "@/components/osis/OsisContextMenu";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { CalendarGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

const KATEGORI_LIST = [
  { key: "rapat", label: "Rapat", icon: Users },
  { key: "kegiatan", label: "Kegiatan", icon: Flag },
  { key: "deadline", label: "Deadline", icon: Hourglass },
  { key: "pengingat", label: "Pengingat", icon: Bell },
  { key: "lainnya", label: "Lainnya", icon: Tag },
] as const;

const PENGINGAT_OPTIONS: Record<string, string> = {
  hari_h: "Hari-H Pagi (06:30 WIB)",
  keduanya: "H-1 Malam & Hari-H Pagi",
  h_min_1: "H-1 Malam (19:00 WIB)",
  "1_jam": "1 Jam Sebelum Mulai",
  mati: "Tanpa Push HP",
};

const HARI_LABEL = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

interface UnifiedEntry {
  uid: string;
  rawId: number;
  sumber: "kalender" | "bulanan" | "tahunan" | "agenda";
  judul: string;
  kategori: string;
  kategoriLabel: string;
  mulai: string;
  selesaiTgl: string;
  jamMulai: string;
  jamSelesai: string;
  lokasi: string;
  deskripsi: string;
  sekbidId: number | null;
  pengunggah: string;
  selesai: boolean;
  pengingat: string;
  programId: number | null;
  agendaId: number | null;
  progress: number;
  statusProg: string;
  pj: string;
  fotosCount: number;
}

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fromYmd(ymd: string): Date {
  const [y, m, d] = String(ymd || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

function fmtTanggalPanjang(ymd: string): string {
  if (!ymd) return "-";
  return fromYmd(ymd).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtTanggalPendek(ymd: string): string {
  if (!ymd) return "-";
  return fromYmd(ymd).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function fmtJam(mulai?: string | null, selesai?: string | null): string {
  if (!mulai) return "Seharian";
  if (selesai) return `${mulai} – ${selesai} WIB`;
  return `${mulai} WIB`;
}

export function KalenderPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, akses, angkatanAktif, isSuper, isLintasAngkatan, bisa } =
    useAuth();

  const today = React.useMemo(() => toYmd(new Date()), []);
  const todayMs = React.useMemo(() => fromYmd(today).getTime(), [today]);
  const initialDate = React.useMemo(() => {
    const pTgl = searchParams.get("tgl");
    if (pTgl && /^\d{4}-\d{2}-\d{2}$/.test(pTgl)) return fromYmd(pTgl);
    return new Date();
  }, [searchParams]);

  const [tahunAktif, setTahunAktif] = React.useState(initialDate.getFullYear());
  const [bulanAktif, setBulanAktif] = React.useState(initialDate.getMonth());
  const [tglPilih, setTglPilih] = React.useState(toYmd(initialDate));
  const [viewMode, setViewMode] = React.useState<"month" | "list">("month");
  const [sumberFilter, setSumberFilter] = React.useState<string>("");
  const [kategoriFilter, setKategoriFilter] = React.useState<string>("");
  const [q, setQ] = React.useState("");

  const [modeManual, setModeManual] = React.useState<"global" | "sekbid" | null>(
    () => {
      const m = searchParams.get("mode");
      return m === "global" || m === "sekbid" ? m : null;
    },
  );
  const [sekbidPickId, setSekbidPickId] = React.useState<number | null>(null);

  const [detailUid, setDetailUid] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingKal, setEditingKal] = React.useState<KalenderRow | null>(null);
  const [form, setForm] = React.useState<KalenderFormPayload>({
    sekbid_id: null,
    program_id: null,
    judul: "",
    kategori: "rapat",
    deskripsi: "",
    tanggal: today,
    tgl_selesai: null,
    jam_mulai: "",
    jam_selesai: "",
    lokasi: "",
    pengingat: "hari_h",
  });
  const [deleteTarget, setDeleteTarget] = React.useState<KalenderRow | null>(
    null,
  );
  const [pushConfirmTarget, setPushConfirmTarget] =
    React.useState<KalenderRow | null>(null);
  const [pushing, setPushing] = React.useState(false);

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const kalenderQuery = useQuery({
    queryKey: ["kalender", angkatanAktif],
    queryFn: () => fetchKalenderList(angkatanAktif),
  });

  const programQuery = useQuery({
    queryKey: ["program", angkatanAktif],
    queryFn: () => fetchProgramList(angkatanAktif),
  });

  // Build Month Calendar cells (42 cells / 6 weeks) — dipakai grid & rentang fetch agenda
  const monthCells = React.useMemo(() => {
    const first = new Date(tahunAktif, bulanAktif, 1, 12, 0, 0);
    const startWeekday = first.getDay();
    const start = new Date(tahunAktif, bulanAktif, 1 - startWeekday, 12, 0, 0);
    const cells: Array<{ ymd: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + i);
      cells.push({
        ymd: toYmd(cur),
        day: cur.getDate(),
        inMonth: cur.getMonth() === bulanAktif,
      });
    }
    return cells;
  }, [tahunAktif, bulanAktif]);

  const agendaStart = monthCells[0]?.ymd || "";
  const agendaEnd = monthCells[monthCells.length - 1]?.ymd || "";

  const agendaQuery = useQuery({
    queryKey: [
      "agenda",
      "kalender-feed",
      angkatanAktif,
      agendaStart,
      agendaEnd,
    ],
    queryFn: () =>
      fetchAgendaRange({
        angkatanId: angkatanAktif,
        tglMulai: agendaStart,
        tglSelesai: agendaEnd,
      }),
    enabled: Boolean(agendaStart && agendaEnd),
    placeholderData: (prev) => prev,
  });

  const sekbidList = sekbidQuery.data || [];
  const jadwalList = kalenderQuery.data || [];
  const programList = programQuery.data || [];
  const agendaList = agendaQuery.data || [];

  const sekbidSaya = akses?.sekbid_id || null;
  const bisaGlobal = bisa("kalender");

  const isBphAtauSuper = React.useMemo(() => {
    if (isSuper || isLintasAngkatan || bisaGlobal) return true;
    if (sekbidSaya) {
      const sb = sekbidList.find((s) => Number(s.id) === Number(sekbidSaya));
      if (sb && String(sb.kategori || "").toUpperCase() === "BPH") return true;
    }
    const labelJab = String(user?.jabatan || akses?.sekbid_nama || "").trim();
    return /^(ketua|wakil|sekretaris|bendahara|humas|pembina)\b/i.test(
      labelJab,
    );
  }, [isSuper, isLintasAngkatan, bisaGlobal, sekbidSaya, sekbidList, user, akses]);

  const modeLingkup: "global" | "sekbid" = React.useMemo(() => {
    if (modeManual) return modeManual;
    if (isBphAtauSuper || !sekbidSaya) return "global";
    return "sekbid";
  }, [modeManual, isBphAtauSuper, sekbidSaya]);

  const activeSekbidTarget = React.useMemo(() => {
    if (isBphAtauSuper) {
      return sekbidPickId || sekbidSaya || sekbidList[0]?.id || null;
    }
    return sekbidSaya;
  }, [isBphAtauSuper, sekbidPickId, sekbidSaya, sekbidList]);

  const bisaKendali = React.useCallback(
    (sekbidId: number | null | undefined) => {
      if (bisaGlobal) return true;
      if (!sekbidSaya || !sekbidId) return false;
      return Number(sekbidSaya) === Number(sekbidId);
    },
    [bisaGlobal, sekbidSaya],
  );

  const bolehTambah = bisaGlobal || Boolean(sekbidSaya);

  const namaSekbid = React.useCallback(
    (sekbidId: number | null | undefined) => {
      if (!sekbidId) return "Umum (Seluruh OSIS)";
      const hit = sekbidList.find((s) => Number(s.id) === Number(sekbidId));
      return hit ? hit.nama : `Sekbid #${sekbidId}`;
    },
    [sekbidList],
  );

  // Auto-open dari ?id=
  const autoOpenId = searchParams.get("id");
  React.useEffect(() => {
    if (!autoOpenId || !/^\d+$/.test(autoOpenId) || jadwalList.length === 0) {
      return;
    }
    const hit = jadwalList.find((x) => Number(x.id) === Number(autoOpenId));
    if (!hit) return;
    const d = fromYmd(hit.tanggal);
    setTahunAktif(d.getFullYear());
    setBulanAktif(d.getMonth());
    setTglPilih(String(hit.tanggal).slice(0, 10));
    setDetailUid(`kal-${hit.id}`);
    setSearchParams({}, { replace: true });
  }, [autoOpenId, jadwalList, setSearchParams]);

  // Gabungkan 3 sumber
  const allEntries = React.useMemo<UnifiedEntry[]>(() => {
    const out: UnifiedEntry[] = [];

    for (const k of jadwalList) {
      const m = String(k.tanggal || "").slice(0, 10);
      if (!m) continue;
      const sRaw = k.tgl_selesai ? String(k.tgl_selesai).slice(0, 10) : "";
      const katMeta = KATEGORI_LIST.find((x) => x.key === k.kategori);
      out.push({
        uid: `kal-${k.id}`,
        rawId: k.id,
        sumber: "kalender",
        judul: k.judul,
        kategori: k.kategori || "rapat",
        kategoriLabel: katMeta?.label || "Jadwal",
        mulai: m,
        selesaiTgl: sRaw && sRaw >= m ? sRaw : m,
        jamMulai: k.jam_mulai || "",
        jamSelesai: k.jam_selesai || "",
        lokasi: k.lokasi || "",
        deskripsi: k.deskripsi || "",
        sekbidId: k.sekbid_id,
        pengunggah: k.pengunggah || "",
        selesai: Boolean(k.selesai),
        pengingat: k.pengingat || "hari_h",
        programId: k.program_id,
        agendaId: k.agenda_id,
        progress: 0,
        statusProg: "",
        pj: "",
        fotosCount: 0,
      });
    }

    for (const p of programList) {
      const m = String(p.tgl_mulai || p.tgl_selesai || "").slice(0, 10);
      if (!m) continue;
      const sRaw = p.tgl_selesai ? String(p.tgl_selesai).slice(0, 10) : "";
      const isBul = p.tipe === "bulanan";
      out.push({
        uid: `prog-${p.id}`,
        rawId: p.id,
        sumber: isBul ? "bulanan" : "tahunan",
        judul: p.nama,
        kategori: "kegiatan",
        kategoriLabel: isBul ? "Program Bulanan" : "Program Tahunan",
        mulai: m,
        selesaiTgl: sRaw && sRaw >= m ? sRaw : m,
        jamMulai: "",
        jamSelesai: "",
        lokasi: p.lokasi || "",
        deskripsi: p.deskripsi || "",
        sekbidId: p.sekbid_id,
        pengunggah: p.pengunggah || "",
        selesai: p.status === "selesai",
        pengingat: "mati",
        programId: p.id,
        agendaId: null,
        progress: Number(p.progress || 0),
        statusProg: p.status || "rencana",
        pj: p.pj || "",
        fotosCount: 0,
      });
    }

    for (const a of agendaList) {
      const m = String(a.tanggal || "").slice(0, 10);
      if (!m) continue;
      out.push({
        uid: `agd-${a.id}`,
        rawId: a.id,
        sumber: "agenda",
        judul: a.judul,
        kategori: "kegiatan",
        kategoriLabel: "Agenda Dokumentasi",
        mulai: m,
        selesaiTgl: m,
        jamMulai: "",
        jamSelesai: "",
        lokasi: a.lokasi || "",
        deskripsi: a.deskripsi || "",
        sekbidId: a.sekbid_id,
        pengunggah: a.pengunggah || "",
        selesai: true,
        pengingat: "mati",
        programId: null,
        agendaId: a.id,
        progress: 100,
        statusProg: "selesai",
        pj: "",
        fotosCount: normalizeAgendaFotos(a.fotos).length,
      });
    }

    return out;
  }, [jadwalList, programList, agendaList]);

  const filteredEntries = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    return allEntries.filter((it) => {
      if (modeLingkup === "sekbid" && activeSekbidTarget) {
        if (it.sekbidId && Number(it.sekbidId) !== Number(activeSekbidTarget)) {
          return false;
        }
      }
      if (sumberFilter && it.sumber !== sumberFilter) return false;
      if (kategoriFilter && it.kategori !== kategoriFilter) return false;
      if (
        query &&
        ![it.judul, it.lokasi, it.deskripsi, it.pengunggah, namaSekbid(it.sekbidId)].some(
          (v) => String(v || "").toLowerCase().includes(query),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [
    allEntries,
    modeLingkup,
    activeSekbidTarget,
    sumberFilter,
    kategoriFilter,
    q,
    namaSekbid,
  ]);

  const entriesForDate = React.useCallback(
    (ymd: string) =>
      filteredEntries
        .filter((it) => ymd >= it.mulai && ymd <= it.selesaiTgl)
        .sort((a, b) => (a.jamMulai || "99:99").localeCompare(b.jamMulai || "99:99")),
    [filteredEntries],
  );

  const selectedDayEntries = React.useMemo(
    () => entriesForDate(tglPilih),
    [entriesForDate, tglPilih],
  );

  // Jumlah entri khusus per sekbid (bulan aktif saat mode bulan, atau total saat mode daftar)
  const sekbidCountMap = React.useMemo(() => {
    const map = new Map<number, number>();
    const lastDay = new Date(tahunAktif, bulanAktif + 1, 0).getDate();
    const ym = `${tahunAktif}-${String(bulanAktif + 1).padStart(2, "0")}`;
    const mStart = `${ym}-01`;
    const mEnd = `${ym}-${String(lastDay).padStart(2, "0")}`;

    for (const it of allEntries) {
      if (!it.sekbidId) continue;
      if (sumberFilter && it.sumber !== sumberFilter) continue;
      if (kategoriFilter && it.kategori !== kategoriFilter) continue;
      if (viewMode === "month" && (it.mulai > mEnd || it.selesaiTgl < mStart)) {
        continue;
      }
      const sid = Number(it.sekbidId);
      map.set(sid, (map.get(sid) || 0) + 1);
    }
    return map;
  }, [allEntries, tahunAktif, bulanAktif, viewMode, sumberFilter, kategoriFilter]);

  const monthLabel = React.useMemo(
    () =>
      new Date(tahunAktif, bulanAktif, 1, 12, 0, 0).toLocaleDateString(
        "id-ID",
        { month: "long", year: "numeric" },
      ),
    [tahunAktif, bulanAktif],
  );

  const detailEntry = React.useMemo(
    () => allEntries.find((x) => x.uid === detailUid) || null,
    [allEntries, detailUid],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (editingKal) {
        await updateKalender({ userId: user.id, id: editingKal.id, form });
      } else {
        await createKalender({
          userId: user.id,
          angkatanId: angkatanAktif,
          form,
        });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      void aktivitasCatat(
        editingKal ? "update_kalender" : "buat_kalender",
        "Kalender",
        form.judul,
        user,
      );
      toast.success(
        editingKal ? "Jadwal diperbarui!" : "Jadwal ditambahkan ke kalender!",
      );
      setFormOpen(false);
      setEditingKal(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const toggleSelesaiMutation = useMutation({
    mutationFn: async (entry: UnifiedEntry) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await setKalenderSelesai({
        userId: user.id,
        id: entry.rawId,
        selesai: !entry.selesai,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      toast.success("Status jadwal diperbarui.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal ubah status.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: KalenderRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteKalender({ userId: user.id, id: item.id });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["kalender"] });
      void aktivitasCatat("hapus_kalender", "Kalender", item.judul, user);
      toast.success("Jadwal dihapus.");
      setDeleteTarget(null);
      setDetailUid(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  function openCreateForm(preset?: Partial<KalenderFormPayload>) {
    if (!bolehTambah) {
      toast.error("Kamu tidak punya hak menambah jadwal kalender.");
      return;
    }
    setEditingKal(null);
    const defaultSekbid = bisaGlobal
      ? modeLingkup === "sekbid"
        ? activeSekbidTarget
        : null
      : sekbidSaya;
    setForm({
      sekbid_id: preset?.sekbid_id !== undefined ? preset.sekbid_id : defaultSekbid,
      program_id: preset?.program_id ?? null,
      judul: preset?.judul || "",
      kategori: preset?.kategori || "rapat",
      deskripsi: preset?.deskripsi || "",
      tanggal: preset?.tanggal || tglPilih || today,
      tgl_selesai: preset?.tgl_selesai ?? null,
      jam_mulai: preset?.jam_mulai || "",
      jam_selesai: preset?.jam_selesai || "",
      lokasi: preset?.lokasi || "",
      pengingat: preset?.pengingat || "hari_h",
    });
    setFormOpen(true);
  }

  function openEditForm(item: KalenderRow) {
    if (!bisaKendali(item.sekbid_id)) {
      toast.error("Hanya bisa mengubah jadwal milik sekbid sendiri.");
      return;
    }
    setEditingKal(item);
    setForm({
      sekbid_id: item.sekbid_id,
      program_id: item.program_id,
      judul: item.judul || "",
      kategori: item.kategori || "rapat",
      deskripsi: item.deskripsi || "",
      tanggal: String(item.tanggal || today).slice(0, 10),
      tgl_selesai: item.tgl_selesai ? String(item.tgl_selesai).slice(0, 10) : null,
      jam_mulai: item.jam_mulai || "",
      jam_selesai: item.jam_selesai || "",
      lokasi: item.lokasi || "",
      pengingat: item.pengingat || "hari_h",
    });
    setDetailUid(null);
    setFormOpen(true);
  }

  async function handleConfirmPush() {
    if (!pushConfirmTarget) return;
    setPushing(true);
    try {
      const jam = fmtJam(
        pushConfirmTarget.jam_mulai,
        pushConfirmTarget.jam_selesai,
      );
      const tglStr = fmtTanggalPendek(
        String(pushConfirmTarget.tanggal || "").slice(0, 10),
      );
      const judulPush = `⏰ ${pushConfirmTarget.judul}`.slice(0, 80);
      const isiPush =
        `${tglStr} · ${jam}${pushConfirmTarget.lokasi ? ` · 📍 ${pushConfirmTarget.lokasi}` : ""}`.slice(
          0,
          180,
        );
      const r = await kirimPushManual({
        judul: judulPush,
        isi: isiPush,
        url: `osis/kalender?id=${pushConfirmTarget.id}`,
        audience: "osis",
        modul: "kalender",
        kalender_id: pushConfirmTarget.id,
      });
      const tot = Number(r.total || 0);
      toast.success(
        tot
          ? `Pengingat terkirim ke ${r.terkirim || 0} dari ${tot} perangkat!`
          : "Belum ada perangkat target yang mengaktifkan notifikasi.",
      );
      void aktivitasCatat("push_kalender", "Kalender", pushConfirmTarget.judul, user);
      setPushConfirmTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal kirim push.");
    } finally {
      setPushing(false);
    }
  }

  function handleToAgenda(entry: UnifiedEntry) {
    try {
      sessionStorage.setItem(
        "osis_agenda_from_kalender",
        JSON.stringify({
          kalender_id: entry.rawId,
          sekbid_id: entry.sekbidId || sekbidSaya || null,
          judul: entry.judul,
          tanggal: entry.mulai,
          lokasi: entry.lokasi,
          deskripsi: entry.deskripsi,
        }),
      );
    } catch {
      // Abaikan error storage
    }
    setDetailUid(null);
    navigate(`/agenda?from_kalender=${entry.rawId}`);
  }

  const selectedDayPanelRef = React.useRef<HTMLElement>(null);
  const [dayHighlight, setDayHighlight] = React.useState(false);

  function handleSelectDate(ymd: string, scrollToPanel = true) {
    setTglPilih(ymd);
    setDayHighlight(true);
    window.setTimeout(() => setDayHighlight(false), 550);

    if (!scrollToPanel) return;
    requestAnimationFrame(() => {
      const el = selectedDayPanelRef.current;
      if (!el) return;
      if (window.innerWidth < 960) {
        const nav = document.querySelector("header[data-osis-header]");
        const navH = nav ? nav.getBoundingClientRect().height : 64;
        const top =
          window.scrollY + el.getBoundingClientRect().top - (navH + 14);
        window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      } else {
        el.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  const [monthSlide, setMonthSlide] = React.useState<"next" | "prev" | null>(
    null,
  );
  const [swipeX, setSwipeX] = React.useState(0);
  const [isSwiping, setIsSwiping] = React.useState(false);

  const calSwipeRef = React.useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    startTs: number;
    axis: "none" | "x" | "y";
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    startTs: 0,
    axis: "none",
  });
  const suppressCalClickRef = React.useRef(false);

  function shiftMonth(delta: number) {
    setMonthSlide(delta > 0 ? "next" : "prev");
    const next = new Date(tahunAktif, bulanAktif + delta, 1, 12, 0, 0);
    setTahunAktif(next.getFullYear());
    setBulanAktif(next.getMonth());
  }

  function goToday() {
    const now = new Date();
    const curVal = tahunAktif * 12 + bulanAktif;
    const nowVal = now.getFullYear() * 12 + now.getMonth();
    if (nowVal !== curVal) {
      setMonthSlide(nowVal > curVal ? "next" : "prev");
    }
    setTahunAktif(now.getFullYear());
    setBulanAktif(now.getMonth());
    handleSelectDate(toYmd(now), false);
  }

  function onCalPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    calSwipeRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      startTs: performance.now(),
      axis: "none",
    };
  }

  function onCalPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = calSwipeRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.lastX = e.clientX;

    if (st.axis === "none") {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        st.axis = "x";
        suppressCalClickRef.current = true;
        setIsSwiping(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Abaikan jika browser menolak pointer capture
        }
      } else {
        st.axis = "y";
        st.active = false;
        return;
      }
    }

    if (st.axis === "x") {
      const clamped = Math.max(-110, Math.min(110, dx * 0.72));
      setSwipeX(clamped);
    }
  }

  function finishCalSwipe(
    e: React.PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) {
    const st = calSwipeRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const wasX = st.axis === "x";
    const dx = (e.clientX || st.lastX) - st.startX;
    const dt = Math.max(1, performance.now() - st.startTs);
    const vx = Math.abs(dx) / dt;

    st.active = false;
    st.axis = "none";

    if (wasX) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Abaikan
      }
      setIsSwiping(false);
      setSwipeX(0);

      if (
        !cancelled &&
        (Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && vx >= 0.35))
      ) {
        shiftMonth(dx < 0 ? 1 : -1);
      }

      window.setTimeout(() => {
        suppressCalClickRef.current = false;
      }, 90);
    }
  }

  function onCalClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (suppressCalClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  const entryPillColor = (sumber: UnifiedEntry["sumber"], selesai: boolean) => {
    if (selesai && sumber === "kalender") {
      return "bg-[var(--green-bg)] text-[var(--green)] border-[var(--green)]";
    }
    if (sumber === "kalender") {
      return "bg-[var(--red)] text-white border-[var(--bd)]";
    }
    if (sumber === "bulanan" || sumber === "tahunan") {
      return "bg-blue-100 text-blue-800 border-blue-700 dark:bg-[#14243d] dark:text-[#8ab8ff]";
    }
    return "bg-[var(--green-bg)] text-[var(--green)] border-[var(--green)]";
  };

  const entryDotColor = (it: UnifiedEntry, diffDays: number) => {
    if (it.selesai && it.sumber === "kalender") return "bg-[var(--green)]";
    if (
      (it.sumber === "bulanan" || it.sumber === "tahunan") &&
      !it.selesai &&
      diffDays >= 0 &&
      diffDays <= 7
    ) {
      return "bg-[var(--red)]";
    }
    if (it.sumber === "kalender" && !it.selesai) {
      if (
        it.kategori === "rapat" ||
        it.kategori === "deadline" ||
        (diffDays >= 0 && diffDays <= 3)
      ) {
        return "bg-[var(--red)]";
      }
      return "bg-[var(--tone-amber-fg)]";
    }
    if (it.sumber === "bulanan" || it.sumber === "tahunan") {
      return "bg-[var(--tone-blue-fg)]";
    }
    return "bg-[var(--green)]";
  };

  type DayTone = "none" | "urgent" | "proker" | "jadwal" | "done";

  const getDayVisual = (
    ymd: string,
    items: UnifiedEntry[],
  ): { tone: DayTone; pulse: boolean; diffDays: number } => {
    const diffDays = Math.round((fromYmd(ymd).getTime() - todayMs) / 86_400_000);
    if (items.length === 0) return { tone: "none", pulse: false, diffDays };

    const isNearWeek = diffDays >= 0 && diffDays <= 7;
    const isNear3 = diffDays >= 0 && diffDays <= 3;

    const hasUrgent = items.some(
      (it) =>
        (!it.selesai &&
          it.sumber === "kalender" &&
          (it.kategori === "rapat" || it.kategori === "deadline" || isNear3)) ||
        (!it.selesai &&
          (it.sumber === "bulanan" || it.sumber === "tahunan") &&
          isNearWeek),
    );
    if (hasUrgent) {
      return { tone: "urgent", pulse: diffDays >= 0 && diffDays <= 7, diffDays };
    }

    if (
      items.some(
        (it) =>
          (it.sumber === "bulanan" || it.sumber === "tahunan") && !it.selesai,
      )
    ) {
      return { tone: "proker", pulse: false, diffDays };
    }

    if (items.some((it) => it.sumber === "kalender" && !it.selesai)) {
      return { tone: "jadwal", pulse: false, diffDays };
    }

    return { tone: "done", pulse: false, diffDays };
  };

  const isLoading = kalenderQuery.isLoading || sekbidQuery.isLoading;

  return (
    <div className="space-y-5">
      {/* OSIS Signature Hero */}
      <OsisHero
        icon={CalendarIcon}
        iconTone="yellow"
        kicker="JADWAL & PENGINGAT"
        title="Kalender Internal OSIS"
        subtitle="Gabungan jadwal & pengingat internal, program kerja bulanan/tahunan, dan dokumentasi agenda sekbid."
      />

      <OsisFab
        actions={
          bolehTambah
            ? [
                {
                  id: "add-jadwal",
                  label: "Tambah Jadwal",
                  icon: Plus,
                  primary: true,
                  onClick: () => openCreateForm(),
                },
              ]
            : []
        }
      />

      {/* Top-Nav Integrated Search & Filter Drawer */}
      <OsisSearchBar
        value={q}
        onChange={setQ}
        placeholder="Cari jadwal, pengingat, program, lokasi, atau sekbid..."
        filterTitle="Filter Kalender"
        activeFilterCount={(sumberFilter ? 1 : 0) + (kategoriFilter ? 1 : 0)}
        showReset={Boolean(q.trim() || sumberFilter || kategoriFilter)}
        onReset={() => {
          setQ("");
          setSumberFilter("");
          setKategoriFilter("");
        }}
      >
        <div className="osis-sb-field grow">
          <label htmlFor="kalFilterSumber">Sumber Jadwal</label>
          <OsisDropdown
            id="kalFilterSumber"
            size="sm"
            value={sumberFilter}
            onChange={setSumberFilter}
            options={[
              { value: "", label: "Semua sumber" },
              { value: "kalender", label: "Jadwal & Pengingat" },
              { value: "bulanan", label: "Program Bulanan" },
              { value: "tahunan", label: "Program Tahunan" },
              { value: "agenda", label: "Agenda Dokumentasi" },
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label htmlFor="kalFilterKategori">Kategori Jadwal</label>
          <OsisDropdown
            id="kalFilterKategori"
            size="sm"
            value={kategoriFilter}
            onChange={setKategoriFilter}
            options={[
              { value: "", label: "Semua kategori" },
              ...KATEGORI_LIST.map((k) => ({ value: k.key, label: k.label })),
            ]}
          />
        </div>
      </OsisSearchBar>

      {/* Workspace 2-Kolom 70% Kiri (Papan Kalender/Daftar) / 30% Kanan (Panel Tanggal Terpilih) */}
      <div className="osis-cols osis-mobile-main-first">
        <section className="osis-main">
          {/* Lingkup Global vs Sekbid Bar (Baris 1 dikunci) + Strip Chip Sekbid (Baris 2) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex min-w-0 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-0.5 shadow-[2.5px_2.5px_0_var(--sh)]">
                <button
                  type="button"
                  onClick={() => setModeManual("global")}
                  className={cn(
                    "whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-black transition-all cursor-pointer",
                    modeLingkup === "global"
                      ? "bg-[var(--yellow)] text-[var(--on-yellow)] outline-2 outline-[var(--bd)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  Global OSIS
                </button>
                {(isBphAtauSuper || sekbidSaya) && (
                  <button
                    type="button"
                    onClick={() => setModeManual("sekbid")}
                    className={cn(
                      "truncate max-w-[155px] sm:max-w-none rounded-full px-3.5 py-1 text-xs font-black transition-all cursor-pointer",
                      modeLingkup === "sekbid"
                        ? "bg-[var(--yellow)] text-[var(--on-yellow)] outline-2 outline-[var(--bd)]"
                        : "text-[var(--gray)] hover:text-[var(--ink)]",
                    )}
                  >
                    {isBphAtauSuper ? "Per Sekbid" : namaSekbid(sekbidSaya)}
                  </button>
                )}
              </div>

              <div
                className="agenda-view-toggle shrink-0"
                role="group"
                aria-label="Mode tampilan kalender"
              >
                <button
                  type="button"
                  className={cn(
                    "agenda-view-btn",
                    viewMode === "month" && "active",
                  )}
                  onClick={() => setViewMode("month")}
                  title="Tampilan Bulan"
                >
                  <CalendarIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={cn(
                    "agenda-view-btn",
                    viewMode === "list" && "active",
                  )}
                  onClick={() => setViewMode("list")}
                  title="Tampilan Daftar"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isBphAtauSuper &&
              modeLingkup === "sekbid" &&
              sekbidList.length > 0 && (
                <div
                  role="tablist"
                  aria-label="Pilih Sekbid"
                  className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pt-0.5 pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
                >
                  {sekbidList.map((s) => {
                    const active = Number(activeSekbidTarget) === Number(s.id);
                    const count = sekbidCountMap.get(Number(s.id)) || 0;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={(e) => {
                          setSekbidPickId(s.id);
                          e.currentTarget.scrollIntoView({
                            behavior: "smooth",
                            inline: "center",
                            block: "nearest",
                          });
                        }}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[var(--bd)] px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                          active
                            ? "bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[3px_3px_0_var(--red)]"
                            : "bg-[var(--surface)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] hover:bg-[var(--paper-2)]",
                        )}
                      >
                        <span>{s.nama}</span>
                        {count > 0 && (
                          <span
                            className={cn(
                              "inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-black leading-none",
                              active
                                ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                                : "bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--bd)]/30",
                            )}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
          </div>

          {isLoading ? (
            <CalendarGridSkeleton />
          ) : viewMode === "month" ? (
            <Card className="overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b-2 border-[var(--line)] px-3.5 py-3.5 sm:px-6 sm:pb-4">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => shiftMonth(-1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <CardTitle className="min-w-[128px] sm:min-w-[172px] text-center capitalize text-[17px] sm:text-xl font-black tracking-tight whitespace-nowrap">
                  {monthLabel}
                </CardTitle>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => shiftMonth(1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <Button
                variant="yellow"
                size="sm"
                onClick={goToday}
                className="shrink-0 gap-1.5 px-2.5 sm:px-3"
                title="Kembali ke hari ini"
              >
                <LocateFixed className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                <span>Hari Ini</span>
              </Button>
            </CardHeader>

            <CardContent
              className="p-3 sm:p-4 touch-pan-y select-none"
              onPointerDown={onCalPointerDown}
              onPointerMove={onCalPointerMove}
              onPointerUp={(e) => finishCalSwipe(e, false)}
              onPointerCancel={(e) => finishCalSwipe(e, true)}
              onClickCapture={onCalClickCapture}
            >
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-black uppercase tracking-wider text-[var(--gray)] pb-2">
                {HARI_LABEL.map((h) => (
                  <div key={h}>{h}</div>
                ))}
              </div>

              <div
                className={cn(
                  !isSwiping && "transition-[transform,opacity] duration-200",
                )}
                style={
                  swipeX !== 0
                    ? {
                        transform: `translate3d(${swipeX}px, 0, 0)`,
                        opacity: 1 - Math.min(0.28, Math.abs(swipeX) / 280),
                      }
                    : undefined
                }
              >
                <div
                  key={`${tahunAktif}-${bulanAktif}`}
                  className={cn(
                    "grid grid-cols-7 gap-1.5",
                    monthSlide === "next" && "osis-cal-slide-next",
                    monthSlide === "prev" && "osis-cal-slide-prev",
                  )}
                >
                {monthCells.map((cell) => {
                  const items = entriesForDate(cell.ymd);
                  const isToday = cell.ymd === today;
                  const isSelected = cell.ymd === tglPilih;
                  const { tone, pulse, diffDays } = getDayVisual(
                    cell.ymd,
                    items,
                  );

                  const toneCellClass = !cell.inMonth
                    ? "bg-[var(--paper-2)]/45 border-transparent opacity-45"
                    : tone === "urgent"
                      ? "border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] shadow-[2px_2px_0_var(--red)] sm:bg-[var(--tone-red-bg)]/55"
                      : tone === "proker"
                        ? "border-[2.5px] border-[var(--tone-blue-fg)] bg-[var(--tone-blue-bg)] shadow-[2px_2px_0_var(--tone-blue-fg)] sm:border-2 sm:bg-[var(--tone-blue-bg)]/45 sm:shadow-none"
                        : tone === "jadwal"
                          ? "border-[2.5px] border-[var(--tone-amber-fg)] bg-[var(--tone-amber-bg)] shadow-[2px_2px_0_var(--tone-amber-fg)] sm:border-2 sm:bg-[var(--tone-amber-bg)]/45 sm:shadow-none"
                          : tone === "done"
                            ? "border-2 border-[var(--green)] bg-[var(--green-bg)] sm:bg-[var(--green-bg)]/40"
                            : "bg-[var(--surface)] border-[var(--line)] hover:border-[var(--bd)]";

                  const badgeToneClass =
                    tone === "urgent"
                      ? "bg-[var(--red)] text-white"
                      : tone === "proker"
                        ? "bg-[var(--tone-blue-fg)] text-white"
                        : tone === "jadwal"
                          ? "bg-[var(--tone-amber-fg)] text-white"
                          : "bg-[var(--green)] text-white";

                  return (
                    <button
                      key={cell.ymd}
                      type="button"
                      onClick={() => handleSelectDate(cell.ymd)}
                      className={cn(
                        "relative flex min-h-[58px] flex-col items-center justify-between rounded-[13px] border-2 px-1 py-1.5 text-center transition-all cursor-pointer sm:min-h-[86px] sm:items-stretch sm:justify-start sm:rounded-[14px] sm:p-1.5 sm:text-left",
                        toneCellClass,
                        isSelected &&
                          "z-10 -translate-y-[1px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)] sm:bg-[var(--yellow)]/25 sm:text-[var(--ink)]",
                      )}
                    >
                      {/* Mobile badge jumlah (>= 2 acara) atau beacon denyut (urgent dekat) */}
                      {cell.inMonth && items.length >= 2 && (
                        <span
                          className={cn(
                            "absolute -top-1.5 -right-1 z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full border-[1.5px] border-[var(--bd)] px-1 text-[9px] font-black leading-none shadow-[1px_1px_0_var(--sh)] sm:hidden",
                            badgeToneClass,
                          )}
                        >
                          {items.length}
                        </span>
                      )}
                      {cell.inMonth && items.length === 1 && pulse && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 right-1 flex h-2 w-2 sm:hidden"
                        >
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--red)] opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--red)]" />
                        </span>
                      )}

                      <span
                        className={cn(
                          "inline-flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-black sm:h-6 sm:w-6 sm:text-xs",
                          isToday
                            ? "bg-[var(--red)] text-white ring-2 ring-[var(--bd)]"
                            : isSelected
                              ? "text-[var(--on-yellow)] sm:text-[var(--ink)]"
                              : tone === "urgent" && cell.inMonth
                                ? "text-[var(--tone-red-fg)]"
                                : "text-[var(--ink)]",
                        )}
                      >
                        {cell.day}
                      </span>

                      {/* Mobile: bar tebal (1 acara) atau dot besar ber-outline (>= 2 acara) */}
                      <div className="mt-1 flex min-h-[8px] items-center justify-center gap-1 sm:hidden">
                        {items.length === 1 ? (
                          <span
                            className={cn(
                              "h-[6px] w-6 rounded-full border border-[var(--bd)]/35",
                              entryDotColor(items[0], diffDays),
                            )}
                          />
                        ) : (
                          items.slice(0, 3).map((it) => (
                            <span
                              key={it.uid}
                              className={cn(
                                "h-2 w-2 rounded-full border border-[var(--bd)]/35",
                                entryDotColor(it, diffDays),
                              )}
                            />
                          ))
                        )}
                      </div>

                      {/* Desktop: pill judul acara */}
                      <div className="mt-1 hidden w-full space-y-0.5 overflow-hidden sm:block">
                        {items.slice(0, 2).map((it) => (
                          <div
                            key={it.uid}
                            className={cn(
                              "truncate rounded-md border px-1 py-0.5 text-[10px] font-extrabold leading-tight",
                              entryPillColor(it.sumber, it.selesai),
                            )}
                          >
                            {it.judul}
                          </div>
                        ))}
                        {items.length > 2 && (
                          <div className="text-[10px] font-black text-[var(--gray)] pl-1">
                            +{items.length - 2} lagi
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
                </div>
              </div>

              {/* Legend arti outline & warna */}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t-2 border-dashed border-[var(--line)] pt-2.5 text-[10px] font-extrabold text-[var(--gray)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] shadow-[1px_1px_0_var(--red)]" />
                  Rapat / Deadline / Proker Dekat
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--tone-blue-fg)] bg-[var(--tone-blue-bg)]" />
                  Proker
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--tone-amber-fg)] bg-[var(--tone-amber-bg)]" />
                  Jadwal
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-[4px] border-2 border-[var(--green)] bg-[var(--green-bg)]" />
                  Selesai / Agenda
                </span>
              </div>
            </CardContent>
          </Card>
          ) : (
            /* List View */
            <div className="space-y-2.5">
              {filteredEntries.length === 0 ? (
                <Card>
                  <CardContent className="p-10 text-center text-sm font-bold text-[var(--gray)]">
                    Belum ada entri kalender sesuai filter.
                  </CardContent>
                </Card>
              ) : (
                [...filteredEntries]
                  .sort((a, b) => b.mulai.localeCompare(a.mulai))
                  .map((it) => (
                    <Card
                      key={it.uid}
                      interactive
                      onClick={() => setDetailUid(it.uid)}
                      {...bindContextMenu(() => {
                        const rawKal =
                          it.sumber === "kalender"
                            ? jadwalList.find((j) => j.id === it.rawId) || null
                            : null;
                        const canEdit = Boolean(rawKal && bisaKendali(it.sekbidId));
                        return {
                          title: it.judul,
                          subtitle: `${fmtTanggalPendek(it.mulai)} · ${fmtJam(it.jamMulai, it.jamSelesai)}`,
                          badge: it.kategoriLabel,
                          items: [
                            {
                              label: "Lihat Detail",
                              icon: Eye,
                              tone: "blue",
                              onSelect: () => setDetailUid(it.uid),
                            },
                            {
                              label: it.selesai ? "Batal Selesai" : "Tandai Selesai",
                              icon: it.selesai ? RotateCcw : Check,
                              tone: "green",
                              hidden: !canEdit,
                              disabled: toggleSelesaiMutation.isPending,
                              onSelect: () => toggleSelesaiMutation.mutate(it),
                            },
                            {
                              label: "Salin Judul",
                              icon: Copy,
                              onSelect: () =>
                                copyToClipboard(it.judul, "Judul jadwal disalin!"),
                            },
                            { type: "separator" },
                            {
                              label: "Edit Jadwal",
                              icon: Pencil,
                              tone: "yellow",
                              hidden: !canEdit,
                              onSelect: () => {
                                if (rawKal) openEditForm(rawKal);
                              },
                            },
                            {
                              label: "Hapus Jadwal",
                              icon: Trash2,
                              danger: true,
                              hidden: !canEdit,
                              onSelect: () => {
                                if (rawKal) setDeleteTarget(rawKal);
                              },
                            },
                          ],
                        };
                      })}
                    >
                      <CardContent className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase",
                                entryPillColor(it.sumber, it.selesai),
                              )}
                            >
                              {it.kategoriLabel}
                            </span>
                            <Badge variant="outline">{namaSekbid(it.sekbidId)}</Badge>
                            {it.selesai && it.sumber === "kalender" && (
                              <Badge variant="green">Selesai</Badge>
                            )}
                          </div>
                          <div className="text-base font-black">{it.judul}</div>
                          <div className="text-xs font-semibold text-[var(--gray)]">
                            {fmtTanggalPendek(it.mulai)} ·{" "}
                            {fmtJam(it.jamMulai, it.jamSelesai)}
                            {it.lokasi ? ` · 📍 ${it.lokasi}` : ""}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--gray)] hidden sm:block" />
                      </CardContent>
                    </Card>
                  ))
              )}
            </div>
          )}
        </section>

        {/* Kanan 30%: Panel Jadwal Tanggal Terpilih (di bawah kalender pada mobile) */}
        <aside ref={selectedDayPanelRef} className="osis-side scroll-mt-24">
          <OsisPanel
            title={fmtTanggalPanjang(tglPilih)}
            subtitle="Jadwal tanggal terpilih"
            icon={Bell}
            iconTone="yellow"
            className={cn(
              "transition-all duration-300",
              dayHighlight &&
                "ring-4 ring-[var(--yellow)] ring-offset-2 ring-offset-[var(--paper)]",
            )}
            contentClassName="space-y-2.5"
            action={
              bolehTambah ? (
                <Button
                  size="icon-sm"
                  onClick={() => openCreateForm({ tanggal: tglPilih })}
                  title="Tambah jadwal di tanggal ini"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              ) : undefined
            }
          >
            {selectedDayEntries.length === 0 ? (
              <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] p-6 text-center space-y-2">
                <p className="text-xs font-bold text-[var(--gray)]">
                  Tidak ada jadwal pada tanggal ini.
                </p>
                {bolehTambah && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openCreateForm({ tanggal: tglPilih })}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Isi Jadwal</span>
                  </Button>
                )}
              </div>
            ) : (
              selectedDayEntries.map((it) => (
                <button
                  key={it.uid}
                  type="button"
                  onClick={() => setDetailUid(it.uid)}
                  {...bindContextMenu(() => {
                    const rawKal =
                      it.sumber === "kalender"
                        ? jadwalList.find((j) => j.id === it.rawId) || null
                        : null;
                    const canEdit = Boolean(rawKal && bisaKendali(it.sekbidId));
                    return {
                      title: it.judul,
                      subtitle: `${fmtTanggalPendek(it.mulai)} · ${fmtJam(it.jamMulai, it.jamSelesai)}`,
                      badge: it.kategoriLabel,
                      items: [
                        {
                          label: "Lihat Detail",
                          icon: Eye,
                          tone: "blue",
                          onSelect: () => setDetailUid(it.uid),
                        },
                        {
                          label: it.selesai ? "Batal Selesai" : "Tandai Selesai",
                          icon: it.selesai ? RotateCcw : Check,
                          tone: "green",
                          hidden: !canEdit,
                          disabled: toggleSelesaiMutation.isPending,
                          onSelect: () => toggleSelesaiMutation.mutate(it),
                        },
                        {
                          label: "Salin Judul",
                          icon: Copy,
                          onSelect: () =>
                            copyToClipboard(it.judul, "Judul jadwal disalin!"),
                        },
                        { type: "separator" },
                        {
                          label: "Edit Jadwal",
                          icon: Pencil,
                          tone: "yellow",
                          hidden: !canEdit,
                          onSelect: () => {
                            if (rawKal) openEditForm(rawKal);
                          },
                        },
                        {
                          label: "Hapus Jadwal",
                          icon: Trash2,
                          danger: true,
                          hidden: !canEdit,
                          onSelect: () => {
                            if (rawKal) setDeleteTarget(rawKal);
                          },
                        },
                      ],
                    };
                  })}
                  className="w-full rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 text-left shadow-[2px_2px_0_var(--sh)] transition-colors hover:bg-[var(--paper-2)] cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase",
                        entryPillColor(it.sumber, it.selesai),
                      )}
                    >
                      {it.kategoriLabel}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--gray)]">
                      {fmtJam(it.jamMulai, it.jamSelesai)}
                    </span>
                  </div>
                  <div className="text-sm font-black leading-snug">
                    {it.judul}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    {namaSekbid(it.sekbidId)}
                    {it.lokasi ? ` · 📍 ${it.lokasi}` : ""}
                  </div>
                </button>
              ))
            )}
          </OsisPanel>
        </aside>
      </div>

      {/* Detail Modal (Universal OsisDetailDialog) */}
      <OsisDetailDialog
        open={Boolean(detailEntry)}
        onOpenChange={(o) => !o && setDetailUid(null)}
        title="Detail Jadwal Kalender"
        subtitle={detailEntry?.judul || undefined}
        icon={CalendarIcon}
        iconTone={
          detailEntry?.sumber === "kalender"
            ? detailEntry.selesai
              ? "green"
              : "yellow"
            : detailEntry?.sumber === "agenda"
              ? "green"
              : "blue"
        }
        size="md"
        footer={
          detailEntry ? (
            detailEntry.sumber === "kalender" &&
            bisaKendali(detailEntry.sekbidId) ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={toggleSelesaiMutation.isPending}
                  onClick={() => toggleSelesaiMutation.mutate(detailEntry)}
                >
                  {detailEntry.selesai ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Batal Selesai</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tandai Selesai</span>
                    </>
                  )}
                </Button>
                <Button
                  variant="yellow"
                  size="sm"
                  onClick={() => {
                    const raw = jadwalList.find(
                      (j) => j.id === detailEntry.rawId,
                    );
                    if (raw) openEditForm(raw);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const raw = jadwalList.find(
                      (j) => j.id === detailEntry.rawId,
                    );
                    if (raw) setDeleteTarget(raw);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </Button>
              </>
            ) : detailEntry.sumber === "bulanan" ||
              detailEntry.sumber === "tahunan" ? (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link
                    to={
                      detailEntry.sumber === "bulanan"
                        ? "/program-bulanan"
                        : "/program-tahunan"
                    }
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Halaman Program</span>
                  </Link>
                </Button>
                {bisaKendali(detailEntry.sekbidId) && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setDetailUid(null);
                      openCreateForm({
                        tanggal: detailEntry.mulai,
                        sekbid_id: detailEntry.sekbidId,
                        program_id: detailEntry.rawId,
                        lokasi: detailEntry.lokasi,
                        kategori: "rapat",
                        judul: `Persiapan: ${detailEntry.judul}`,
                      });
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Buat Pengingat</span>
                  </Button>
                )}
              </>
            ) : (
              <Button size="sm" asChild>
                <Link to="/agenda">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka di Halaman Agenda</span>
                </Link>
              </Button>
            )
          ) : undefined
        }
      >
        {detailEntry && (
          <>
            <OsisDetailHero
                tone={
                  detailEntry.sumber === "kalender"
                    ? detailEntry.selesai
                      ? "masuk"
                      : "yellow"
                    : detailEntry.sumber === "agenda"
                      ? "masuk"
                      : "blue"
                }
                chips={
                  <>
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase",
                        entryPillColor(detailEntry.sumber, detailEntry.selesai),
                      )}
                    >
                      {detailEntry.kategoriLabel}
                    </span>
                    <Badge variant="outline">
                      {namaSekbid(detailEntry.sekbidId)}
                    </Badge>
                    {detailEntry.sumber === "kalender" && (
                      <Badge variant={detailEntry.selesai ? "green" : "dark"}>
                        {detailEntry.selesai ? "Selesai" : "Terjadwal"}
                      </Badge>
                    )}
                  </>
                }
                title={detailEntry.judul}
                subtitle={
                  detailEntry.mulai === detailEntry.selesaiTgl
                    ? fmtTanggalPanjang(detailEntry.mulai)
                    : `${fmtTanggalPendek(detailEntry.mulai)} – ${fmtTanggalPendek(detailEntry.selesaiTgl)}`
                }
              />

              <div className="grid grid-cols-2 gap-2.5">
                <OsisKvTile
                  label="Waktu"
                  value={fmtJam(detailEntry.jamMulai, detailEntry.jamSelesai)}
                  icon={Clock}
                  tone="yellow"
                />
                <OsisKvTile
                  label="Lokasi"
                  value={detailEntry.lokasi || "-"}
                  icon={MapPin}
                  tone="green"
                />
                {detailEntry.sumber === "kalender" && (
                  <OsisKvTile
                    label="Alarm Push Otomatis"
                    value={PENGINGAT_OPTIONS[detailEntry.pengingat] || "-"}
                    icon={Bell}
                    tone="red"
                    wide
                  />
                )}
              </div>

              {detailEntry.deskripsi && (
                <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3.5 text-sm font-medium whitespace-pre-line">
                  {detailEntry.deskripsi}
                </div>
              )}

              {/* Cross-module Shortcuts */}
              {detailEntry.sumber === "kalender" &&
                bisaKendali(detailEntry.sekbidId) && (
                  <div className="rounded-[16px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
                    <div className="text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                      Pintasan Pengingat &amp; Dokumentasi
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="yellow"
                        size="sm"
                        onClick={() => {
                          const raw = jadwalList.find(
                            (j) => j.id === detailEntry.rawId,
                          );
                          if (raw) setPushConfirmTarget(raw);
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Ingatkan Pengurus Sekarang</span>
                      </Button>

                      {detailEntry.agendaId ? (
                        <Button variant="outline" size="sm" asChild>
                          <Link to="/agenda">
                            <Images className="h-3.5 w-3.5" />
                            <span>Lihat Dokumentasi Agenda</span>
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToAgenda(detailEntry)}
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>Jadikan Dokumentasi Agenda</span>
                        </Button>
                      )}
                    </div>
                  </div>
                )}
          </>
        )}
      </OsisDetailDialog>

      {/* Create / Edit Kalender Form Bottom Sheet */}
      <OsisSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingKal ? "Edit Jadwal Kalender" : "Tambah Jadwal & Pengingat"}
        subtitle="Jadwal otomatis tampil di banner Dashboard & bisa memicu alarm Web Push ke HP pengurus."
        icon={CalendarIcon}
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
              form="kalender-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Simpan Jadwal</span>
            </Button>
          </>
        }
      >
        <form
          id="kalender-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.judul.trim()) {
              toast.error("Judul jadwal wajib diisi.");
              return;
            }
            if (!form.tanggal) {
              toast.error("Tanggal mulai wajib diisi.");
              return;
            }
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="kal-judul">Judul Jadwal *</Label>
            <Input
              id="kal-judul"
              maxLength={120}
              value={form.judul}
              onChange={(e) =>
                setForm((s) => ({ ...s, judul: e.target.value }))
              }
              placeholder="cth. Rapat Persiapan Classmeeting"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select
                value={form.kategori}
                onValueChange={(v) => setForm((s) => ({ ...s, kategori: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KATEGORI_LIST.map((k) => (
                    <SelectItem key={k.key} value={k.key}>
                      {k.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Lingkup Sekbid</Label>
              <Select
                value={form.sekbid_id ? String(form.sekbid_id) : "__umum__"}
                onValueChange={(v) =>
                  setForm((s) => ({
                    ...s,
                    sekbid_id: v === "__umum__" ? null : Number(v),
                  }))
                }
                disabled={!bisaGlobal}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bisaGlobal && (
                    <SelectItem value="__umum__">
                      Umum (Seluruh OSIS)
                    </SelectItem>
                  )}
                  {sekbidList.map((sb) => (
                    <SelectItem key={sb.id} value={String(sb.id)}>
                      {sb.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="kal-tgl">Tanggal Mulai *</Label>
              <OsisDatePicker
                id="kal-tgl"
                type="date"
                value={form.tanggal}
                onChange={(v) =>
                  setForm((s) => ({ ...s, tanggal: v }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kal-tgl-end">Tanggal Selesai (opsional)</Label>
              <OsisDatePicker
                id="kal-tgl-end"
                type="date"
                value={form.tgl_selesai || ""}
                onChange={(v) =>
                  setForm((s) => ({
                    ...s,
                    tgl_selesai: v || null,
                  }))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="kal-jam1">Jam Mulai</Label>
              <OsisDatePicker
                id="kal-jam1"
                type="time"
                value={form.jam_mulai}
                onChange={(v) =>
                  setForm((s) => ({ ...s, jam_mulai: v }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kal-jam2">Jam Selesai</Label>
              <OsisDatePicker
                id="kal-jam2"
                type="time"
                value={form.jam_selesai}
                onChange={(v) =>
                  setForm((s) => ({ ...s, jam_selesai: v }))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="kal-lok">Lokasi</Label>
              <Input
                id="kal-lok"
                maxLength={120}
                value={form.lokasi}
                onChange={(e) =>
                  setForm((s) => ({ ...s, lokasi: e.target.value }))
                }
                placeholder="cth. Ruang OSIS / Aula"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Alarm Push Otomatis</Label>
              <Select
                value={form.pengingat}
                onValueChange={(v) =>
                  setForm((s) => ({ ...s, pengingat: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PENGINGAT_OPTIONS).map(([k, lbl]) => (
                    <SelectItem key={k} value={k}>
                      {lbl}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {programList.length > 0 && (
            <div className="space-y-1.5">
              <Label>Kaitkan Program Kerja (opsional)</Label>
              <Select
                value={form.program_id ? String(form.program_id) : "__none__"}
                onValueChange={(v) =>
                  setForm((s) => ({
                    ...s,
                    program_id: v === "__none__" ? null : Number(v),
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Tidak dikaitkan</SelectItem>
                  {programList.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.nama} ({p.tipe})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="kal-desk">Catatan / Deskripsi</Label>
            <Textarea
              id="kal-desk"
              rows={3}
              maxLength={1000}
              value={form.deskripsi}
              onChange={(e) =>
                setForm((s) => ({ ...s, deskripsi: e.target.value }))
              }
              placeholder="Catatan singkat agenda, perlengkapan, atau pengingat..."
            />
          </div>
        </form>
      </OsisSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Jadwal?"
        description={`Hapus "${deleteTarget?.judul || ""}" dari kalender?`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />

      <ConfirmDialog
        open={Boolean(pushConfirmTarget)}
        onOpenChange={(o) => !o && setPushConfirmTarget(null)}
        title="Kirim Pengingat Push?"
        description={`Kirim notifikasi Web Push sekarang ke HP ${
          pushConfirmTarget?.sekbid_id
            ? `anggota ${namaSekbid(pushConfirmTarget.sekbid_id)} + BPH`
            : "seluruh pengurus OSIS"
        }?\n\n⏰ ${pushConfirmTarget?.judul || ""}`}
        confirmLabel="Kirim Sekarang"
        variant="yellow"
        loading={pushing}
        onConfirm={handleConfirmPush}
      />
    </div>
  );
}
