import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Coins,
  FastForward,
  Layers,
  Loader2,
  Palmtree,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAnggotaList } from "@/api/anggota";
import { formatRupiahInput, parseRupiahInput } from "@/api/keuangan";
import {
  createUangKasSetoran,
  defaultUangKasConfig,
  deleteUangKasSetoran,
  fetchNamaSayaIdentities,
  fetchUangKasConfig,
  fetchUangKasSetoran,
  fmtBulanTahun,
  fmtPendek,
  fmtRentang,
  fmtSlash,
  hariIniYmd,
  hitungProgres,
  isTabelUangKasBelumAda,
  normNama,
  normalConfig,
  saveUangKasConfig,
  saveUangKasSkipAnggota,
  seninDari,
  skipInfoDari,
  tambahHari,
  updateUangKasSetoran,
  type StatusRingkas,
  type UangKasConfig,
  type UangKasMemberSummary,
  type UangKasSetoranRow,
  type UangKasWeekItem,
} from "@/api/uang-kas";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn, formatRupiah, initialsName } from "@/lib/utils";
import {
  OsisDetailHero,
  OsisHero,
  OsisKvTile,
  OsisPanel,
  OsisStatCard,
} from "@/components/osis/OsisKit";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisDatePicker } from "@/components/osis/OsisDatePicker";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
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

type StatusFilter = "semua" | StatusRingkas;
type SortMode = "nama" | "tunggak" | "setor";

const DEFAULT_LIMIT = 12;
const STEP_LIMIT = 15;

export function UangKasPage() {
  const queryClient = useQueryClient();
  const { user, angkatanAktif, angkatanAktifObj, bisa, butuh } = useAuth();

  const canManage = bisa("uang-kas");

  // Filters
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("semua");
  const [sortBy, setSortBy] = React.useState<SortMode>("nama");
  const [selectedTahun, setSelectedTahun] = React.useState<number | null>(null);
  const [tampilLimit, setTampilLimit] = React.useState(DEFAULT_LIMIT);

  // Member Detail Modal & Skip Mode
  const [detailNama, setDetailNama] = React.useState<string | null>(null);
  const [skipMode, setSkipMode] = React.useState(false);
  const [draftSkipMulai, setDraftSkipMulai] = React.useState("");
  const [draftSkipMinggu, setDraftSkipMinggu] = React.useState<string[]>([]);

  // Deposit Modal
  const [setorOpen, setSetorOpen] = React.useState(false);
  const [editingSetoran, setEditingSetoran] =
    React.useState<UangKasSetoranRow | null>(null);
  const [setorNamaLocked, setSetorNamaLocked] = React.useState(false);
  const [setorNamaSearch, setSetorNamaSearch] = React.useState("");
  const [setorForm, setSetorForm] = React.useState({
    nama: "",
    tanggal: hariIniYmd(),
    nominalRaw: "",
    catatan: "",
  });

  // Delete Deposit Confirm
  const [deleteTarget, setDeleteTarget] =
    React.useState<UangKasSetoranRow | null>(null);

  // Settings Modal
  const [settingOpen, setSettingOpen] = React.useState(false);
  const [settingInitialTarif, setSettingInitialTarif] = React.useState(2000);
  const [settingNominalRaw, setSettingNominalRaw] = React.useState("2.000");
  const [settingTarifScope, setSettingTarifScope] = React.useState<
    "minggu_ini" | "semua"
  >("minggu_ini");
  const [settingMulai, setSettingMulai] = React.useState("");
  const [settingCatatan, setSettingCatatan] = React.useState("");
  const [draftLibur, setDraftLibur] = React.useState<string[]>([]);
  const [customLiburDate, setCustomLiburDate] = React.useState("");

  // Queries
  const anggotaQuery = useQuery({
    queryKey: ["anggota", "uang-kas", angkatanAktif],
    queryFn: () => fetchAnggotaList(angkatanAktif),
  });

  const configQuery = useQuery({
    queryKey: ["uang-kas", "config", angkatanAktif],
    queryFn: () => fetchUangKasConfig(angkatanAktif),
  });

  const setoranQuery = useQuery({
    queryKey: ["uang-kas", "setoran", angkatanAktif],
    queryFn: () => fetchUangKasSetoran(angkatanAktif),
  });

  const namaSayaQuery = useQuery({
    queryKey: ["uang-kas", "nama-saya", user?.id, angkatanAktif],
    queryFn: () =>
      fetchNamaSayaIdentities({
        userId: user!.id,
        userNama: user?.nama,
        angkatanId: angkatanAktif,
      }),
    enabled: Boolean(user?.id),
  });

  const cfg: UangKasConfig = React.useMemo(
    () => configQuery.data || defaultUangKasConfig(),
    [configQuery.data],
  );
  const setoran = setoranQuery.data || [];
  const roster = anggotaQuery.data || [];
  const namaSayaList = React.useMemo(() => {
    const base = new Set<string>(namaSayaQuery.data || []);
    const selfNorm = normNama(user?.nama);
    if (selfNorm) base.add(selfNorm);
    return base;
  }, [namaSayaQuery.data, user?.nama]);

  // Years in roster
  const tahunList = React.useMemo(() => {
    const set = new Set<number>();
    for (const a of roster) {
      const t = parseInt(String(a.tahun), 10);
      if (Number.isFinite(t) && t > 0) set.add(t);
    }
    return [...set].sort((a, b) => b - a);
  }, [roster]);

  const activeTahun = React.useMemo(() => {
    if (tahunList.length === 0) return null;
    if (selectedTahun && tahunList.includes(selectedTahun)) {
      return selectedTahun;
    }
    const pref = angkatanAktifObj?.tahun;
    if (pref && tahunList.includes(pref)) return pref;
    return tahunList[0];
  }, [tahunList, selectedTahun, angkatanAktifObj?.tahun]);

  // Build combined member summaries (roster + anyone in setoran)
  const membersAll = React.useMemo<UangKasMemberSummary[]>(() => {
    const map = new Map<
      string,
      { nama: string; jabatan: string; kelas: string }
    >();

    for (const a of roster) {
      if (activeTahun && parseInt(String(a.tahun), 10) !== activeTahun) {
        continue;
      }
      const nama = String(a.nama || "").trim();
      const k = normNama(nama);
      if (!k || map.has(k)) continue;
      map.set(k, {
        nama,
        jabatan: String(a.jabatan || "").trim(),
        kelas: String(a.kelas || "").trim(),
      });
    }

    // Tetap sertakan nama yang pernah setor walau tidak ada di roster aktif
    for (const r of setoran) {
      const nama = String(r.nama || "").trim();
      const k = normNama(nama);
      if (!k || map.has(k)) continue;
      map.set(k, { nama, jabatan: "", kelas: "" });
    }

    return [...map.values()].map((o) => ({
      ...o,
      prog: hitungProgres(o.nama, cfg, setoran),
      saya: namaSayaList.has(normNama(o.nama)),
    }));
  }, [roster, activeTahun, setoran, cfg, namaSayaList]);

  // Overall Stats
  const stats = React.useMemo(() => {
    const totalRp = setoran.reduce(
      (s, r) => s + (parseInt(String(r.nominal), 10) || 0),
      0,
    );
    const refWeeks = hitungProgres("__ref__", cfg, []).weeks;
    const mingguAktifKini = refWeeks.filter(
      (w) => w.status !== "libur" && !w.masaDepan,
    ).length;
    const mingguLiburKini = refWeeks.filter(
      (w) => w.status === "libur" && !w.masaDepan,
    ).length;

    const lunasTotal = membersAll.filter((o) => o.prog.tunggakanRp === 0).length;
    const nunggakTotal = membersAll.length - lunasTotal;
    const totalTunggakRp = membersAll.reduce(
      (s, o) => s + o.prog.tunggakanRp,
      0,
    );
    const pctLunas = membersAll.length
      ? Math.round((lunasTotal / membersAll.length) * 100)
      : 0;

    const counts: Record<StatusFilter, number> = {
      semua: membersAll.length,
      lunas: membersAll.filter((o) => o.prog.statusRingkas === "lunas").length,
      dimuka: membersAll.filter((o) => o.prog.statusRingkas === "dimuka").length,
      cicil: membersAll.filter((o) => o.prog.statusRingkas === "cicil").length,
      nunggak: membersAll.filter((o) => o.prog.statusRingkas === "nunggak")
        .length,
    };

    return {
      totalRp,
      mingguAktifKini,
      mingguLiburKini,
      lunasTotal,
      nunggakTotal,
      totalTunggakRp,
      pctLunas,
      counts,
    };
  }, [setoran, cfg, membersAll]);

  // Filtered + Sorted list
  const filteredMembers = React.useMemo(() => {
    const query = normNama(q);
    const list = membersAll.filter((o) => {
      if (query) {
        const hay = `${o.nama} ${o.jabatan} ${o.kelas}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (statusFilter !== "semua" && o.prog.statusRingkas !== statusFilter) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (a.saya !== b.saya) return a.saya ? -1 : 1;
      if (sortBy === "tunggak") {
        return (
          b.prog.tunggakanRp - a.prog.tunggakanRp ||
          a.nama.localeCompare(b.nama, "id")
        );
      }
      if (sortBy === "setor") {
        return (
          b.prog.totalSetor - a.prog.totalSetor ||
          a.nama.localeCompare(b.nama, "id")
        );
      }
      return a.nama.localeCompare(b.nama, "id");
    });

    return list;
  }, [membersAll, q, statusFilter, sortBy]);

  // Priority sidebar list
  const priorityMembers = React.useMemo(() => {
    if (stats.nunggakTotal > 0) {
      return membersAll
        .filter((o) => o.prog.tunggakanRp > 0)
        .sort(
          (a, b) =>
            b.prog.tunggakanRp - a.prog.tunggakanRp ||
            a.nama.localeCompare(b.nama, "id"),
        )
        .slice(0, 12);
    }
    return [...membersAll]
      .sort(
        (a, b) =>
          (b.saya ? 1 : 0) - (a.saya ? 1 : 0) ||
          b.prog.totalSetor - a.prog.totalSetor ||
          a.nama.localeCompare(b.nama, "id"),
      )
      .slice(0, 12);
  }, [membersAll, stats.nunggakTotal]);

  const visibleMembers = filteredMembers.slice(0, tampilLimit);
  const remaining = Math.max(0, filteredMembers.length - visibleMembers.length);
  const hasFilters = Boolean(
    q.trim() || statusFilter !== "semua" || sortBy !== "nama",
  );

  function resetFilters() {
    setQ("");
    setStatusFilter("semua");
    setSortBy("nama");
    setTampilLimit(DEFAULT_LIMIT);
  }

  // ============ DETAIL MODAL & SKIP MODE ============

  const detailMember = React.useMemo(() => {
    if (!detailNama) return null;
    return (
      membersAll.find((o) => normNama(o.nama) === normNama(detailNama)) || null
    );
  }, [detailNama, membersAll]);

  const detailCfgEffective = React.useMemo<UangKasConfig>(() => {
    if (!detailNama || !skipMode) return cfg;
    const k = normNama(detailNama);
    const nextSkip = { ...(cfg.skip_anggota || {}) };
    const m = draftSkipMulai ? seninDari(draftSkipMulai) : "";
    const arr = [...new Set(draftSkipMinggu.map((x) => seninDari(x)).filter(Boolean))].sort();
    if (m || arr.length) nextSkip[k] = { mulai: m, minggu: arr };
    else delete nextSkip[k];
    return { ...cfg, skip_anggota: nextSkip };
  }, [cfg, detailNama, skipMode, draftSkipMulai, draftSkipMinggu]);

  const detailProg = React.useMemo(() => {
    if (!detailNama) return null;
    if (!skipMode && detailMember) return detailMember.prog;
    return hitungProgres(detailNama, detailCfgEffective, setoran);
  }, [detailNama, skipMode, detailMember, detailCfgEffective, setoran]);

  const detailWeeksByMonth = React.useMemo(() => {
    if (!detailProg) return [];
    let kumKurang = 0;
    const enriched = detailProg.weeks.map((w) => {
      if (w.status !== "libur" && w.status !== "skip" && w.kurang > 0) {
        kumKurang += w.kurang;
      }
      return { ...w, _kumKurang: kumKurang };
    });
    const map = new Map<
      string,
      Array<UangKasWeekItem & { _kumKurang: number }>
    >();
    for (const w of enriched) {
      const key = fmtBulanTahun(w.senin);
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(w);
    }
    return [...map.entries()];
  }, [detailProg]);

  const skipMulaiOptions = React.useMemo(() => {
    const refWeeks = hitungProgres("__ref__", cfg, []).weeks.filter(
      (w) => w.status !== "libur",
    );
    const mIni = seninDari(hariIniYmd());
    const mingguDepan = tambahHari(mIni, 7);
    const list: Array<{ senin: string; nomor: number | string }> = refWeeks.map(
      (w) => ({
        senin: w.senin,
        nomor: w.nomor ?? "?",
      }),
    );
    if (!list.some((x) => x.senin === mingguDepan)) {
      list.push({ senin: mingguDepan, nomor: list.length + 1 });
    }
    if (draftSkipMulai && !list.some((x) => x.senin === draftSkipMulai)) {
      list.push({ senin: draftSkipMulai, nomor: "?" });
      list.sort((a, b) => a.senin.localeCompare(b.senin));
    }
    return { mIni, opsi: list.slice(1) };
  }, [cfg, draftSkipMulai]);

  function openDetail(nama: string) {
    setDetailNama(nama);
    setSkipMode(false);
  }

  function enterSkipMode() {
    if (!butuh("uang-kas") || !detailNama) return;
    if (skipMode) {
      setSkipMode(false);
      return;
    }
    const info = skipInfoDari(detailNama, cfg);
    setDraftSkipMulai(info.mulai || "");
    setDraftSkipMinggu([...info.minggu]);
    setSkipMode(true);
  }

  function handleToggleDraftSkipWeek(senin: string) {
    const s = seninDari(senin);
    if (!s) return;
    if (draftSkipMulai && s < draftSkipMulai) {
      setDraftSkipMulai(s);
      return;
    }
    setDraftSkipMinggu((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s].sort(),
    );
  }

  const saveSkipMutation = useMutation({
    mutationFn: async () => {
      if (!user || !detailNama) throw new Error("Sesi tidak valid.");
      if (!butuh("uang-kas")) throw new Error("Tidak punya akses.");
      const pMulai = draftSkipMulai ? seninDari(draftSkipMulai) : null;
      const pMinggu = [
        ...new Set(
          draftSkipMinggu
            .map((x) => seninDari(x))
            .filter((x) => Boolean(x) && (!pMulai || x >= pMulai)),
        ),
      ].sort();
      await saveUangKasSkipAnggota({
        userId: user.id,
        nama: detailNama,
        mulai: pMulai,
        minggu: pMinggu,
        angkatanId: angkatanAktif,
      });
      return { nama: detailNama, pMulai, nMinggu: pMinggu.length };
    },
    onSuccess: ({ nama, pMulai, nMinggu }) => {
      void queryClient.invalidateQueries({ queryKey: ["uang-kas"] });
      void aktivitasCatat(
        "atur_skip_uang_kas",
        "Uang Kas",
        `${nama} · mulai ${pMulai || "awal"} · ${nMinggu} mgg`,
        user,
      );
      toast.success(`Pengaturan skip kas ${nama} disimpan!`);
      setSkipMode(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan skip.",
      );
    },
  });

  // ============ DEPOSIT MODAL + LIVE FIFO AUTO-PREVIEW ============

  function openSetorModal(prefillNama?: string, prefillNominal?: number) {
    if (!butuh("uang-kas")) return;
    setEditingSetoran(null);
    setSetorNamaLocked(Boolean(prefillNama));
    setSetorNamaSearch("");
    setSetorForm({
      nama: prefillNama || "",
      tanggal: hariIniYmd(),
      nominalRaw: prefillNominal ? formatRupiahInput(prefillNominal) : "",
      catatan: "",
    });
    setSetorOpen(true);
  }

  function openEditSetorModal(row: UangKasSetoranRow) {
    if (!butuh("uang-kas")) return;
    setEditingSetoran(row);
    setSetorNamaLocked(false);
    setSetorNamaSearch("");
    setSetorForm({
      nama: row.nama || "",
      tanggal: row.tanggal ? row.tanggal.slice(0, 10) : hariIniYmd(),
      nominalRaw: formatRupiahInput(row.nominal),
      catatan: row.catatan || "",
    });
    setSetorOpen(true);
  }

  const baseSetoranForPreview = React.useMemo(() => {
    if (!editingSetoran) return setoran;
    return setoran.filter((r) => r.id !== editingSetoran.id);
  }, [setoran, editingSetoran]);

  const quickNominalChips = React.useMemo(() => {
    const tarif = cfg.nominal_mingguan || 2000;
    const chips: Array<{ label: string; val: number; highlight?: boolean }> = [
      { label: `1 mgg (${formatRupiah(tarif)})`, val: tarif },
      { label: `2 mgg (${formatRupiah(tarif * 2)})`, val: tarif * 2 },
      { label: `4 mgg (${formatRupiah(tarif * 4)})`, val: tarif * 4 },
    ];
    if (setorForm.nama.trim()) {
      const prog = hitungProgres(setorForm.nama, cfg, baseSetoranForPreview);
      if (
        prog.tunggakanRp > 0 &&
        !chips.some((c) => c.val === prog.tunggakanRp)
      ) {
        chips.push({
          label: `Lunasi semua (${formatRupiah(prog.tunggakanRp)})`,
          val: prog.tunggakanRp,
          highlight: true,
        });
      }
    }
    return chips;
  }, [cfg, setorForm.nama, baseSetoranForPreview]);

  const fifoAutoPreview = React.useMemo(() => {
    const nama = setorForm.nama.trim();
    const nom = parseRupiahInput(setorForm.nominalRaw);
    if (!nama || nom <= 0) return null;

    const sebelum = hitungProgres(nama, cfg, baseSetoranForPreview);
    const fakeRow: UangKasSetoranRow = {
      id: -1,
      nama,
      tanggal: setorForm.tanggal || hariIniYmd(),
      nominal: nom,
      catatan: null,
      created_by: null,
      pengunggah: null,
      created_at: "",
      updated_at: null,
    };
    const sesudah = hitungProgres(nama, cfg, [
      ...baseSetoranForPreview,
      fakeRow,
    ]);

    const prevMap = new Map(sebelum.weeks.map((w) => [w.senin, w]));
    const baruLunas = sesudah.weeks.filter((w) => {
      if (w.status !== "lunas" && w.status !== "dimuka") return false;
      const p = prevMap.get(w.senin);
      return !p || (p.status !== "lunas" && p.status !== "dimuka");
    });
    const cicilBaru = sesudah.weeks.find((w) => w.status === "cicil") || null;

    return { nama, nom, baruLunas, cicilBaru, sesudah };
  }, [setorForm.nama, setorForm.nominalRaw, setorForm.tanggal, cfg, baseSetoranForPreview]);

  const filteredPickerMembers = React.useMemo(() => {
    const toks = normNama(setorNamaSearch).split(/\s+/).filter(Boolean);
    if (!toks.length) return membersAll;
    return membersAll.filter((o) => {
      const t = normNama(o.nama);
      return toks.every((k) => t.includes(k));
    });
  }, [membersAll, setorNamaSearch]);

  const saveSetorMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("uang-kas")) throw new Error("Tidak punya akses.");

      const nama = setorForm.nama.trim();
      const nominal = parseRupiahInput(setorForm.nominalRaw);
      if (!nama) throw new Error("Pilih nama anggota terlebih dahulu.");
      if (!setorForm.tanggal) throw new Error("Tanggal wajib diisi.");
      if (nominal <= 0) throw new Error("Nominal harus lebih dari 0.");

      if (editingSetoran) {
        await updateUangKasSetoran({
          userId: user.id,
          id: editingSetoran.id,
          nama,
          tanggal: setorForm.tanggal,
          nominal,
          catatan: setorForm.catatan,
        });
        return { isEdit: true, nama, nominal };
      }

      await createUangKasSetoran({
        userId: user.id,
        nama,
        tanggal: setorForm.tanggal,
        nominal,
        catatan: setorForm.catatan,
        angkatanId: angkatanAktif,
      });
      return { isEdit: false, nama, nominal };
    },
    onSuccess: ({ isEdit, nama, nominal }) => {
      void queryClient.invalidateQueries({ queryKey: ["uang-kas"] });
      void queryClient.invalidateQueries({ queryKey: ["kas"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "simpan_uang_kas",
        "Uang Kas",
        `${isEdit ? "edit " : ""}${nama} ${formatRupiah(nominal)}`,
        user,
      );
      toast.success(
        isEdit
          ? "Setoran diperbarui di Uang Kas & Keuangan!"
          : "Setoran tersimpan — minggu diceklis & masuk Keuangan!",
      );
      setSetorOpen(false);
      setEditingSetoran(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const deleteSetorMutation = useMutation({
    mutationFn: async (row: UangKasSetoranRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteUangKasSetoran({ userId: user.id, id: row.id });
      return row;
    },
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: ["uang-kas"] });
      void queryClient.invalidateQueries({ queryKey: ["kas"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "hapus_uang_kas",
        "Uang Kas",
        `${row.nama} ${formatRupiah(row.nominal)}`,
        user,
      );
      toast.success("Setoran dihapus dari Uang Kas & Keuangan.");
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  // ============ SETTINGS MODAL ============

  function openSettingModal() {
    if (!butuh("uang-kas")) return;
    const curTarif = cfg.nominal_mingguan || 2000;
    setSettingInitialTarif(curTarif);
    setSettingNominalRaw(formatRupiahInput(curTarif));
    setSettingTarifScope("minggu_ini");
    setSettingMulai(cfg.tanggal_mulai);
    setSettingCatatan(cfg.catatan || "");
    setDraftLibur(
      (cfg.minggu_libur || []).map((x) => seninDari(x)).filter(Boolean),
    );
    setCustomLiburDate("");
    setSettingOpen(true);
  }

  const settingTarifBerubah = React.useMemo(() => {
    const baru = parseRupiahInput(settingNominalRaw);
    return baru > 0 && baru !== settingInitialTarif && setoran.length > 0;
  }, [settingNominalRaw, settingInitialTarif, setoran.length]);

  const liburGridWeeks = React.useMemo(() => {
    const mulai =
      seninDari(settingMulai) ||
      seninDari(cfg.tanggal_mulai) ||
      seninDari(hariIniYmd());
    const batas = tambahHari(seninDari(hariIniYmd()), 42);
    const set = new Set<string>();
    let cur = mulai;
    let guard = 0;
    while (guard < 120 && cur <= batas) {
      guard++;
      set.add(cur);
      cur = tambahHari(cur, 7);
    }
    for (const s of draftLibur) {
      if (s) set.add(s);
    }
    return [...set].sort();
  }, [settingMulai, cfg.tanggal_mulai, draftLibur]);

  function handleAddCustomLibur() {
    if (!customLiburDate) {
      toast.error("Pilih tanggal di minggu yang ingin diliburkan.");
      return;
    }
    const s = seninDari(customLiburDate);
    if (!s) return;
    setDraftLibur((prev) => (prev.includes(s) ? prev : [...prev, s].sort()));
    setCustomLiburDate("");
  }

  const saveSettingMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("uang-kas")) throw new Error("Tidak punya akses.");

      const nom = parseRupiahInput(settingNominalRaw);
      if (nom <= 0) throw new Error("Tarif mingguan harus lebih dari 0.");
      const mulai = seninDari(settingMulai);
      if (!mulai) throw new Error("Tanggal mulai wajib diisi.");

      const libur = [...new Set(draftLibur.map(seninDari).filter(Boolean))].sort();
      let riwayat = Array.isArray(cfg.tarif_riwayat)
        ? [...cfg.tarif_riwayat]
        : [];

      if (nom !== settingInitialTarif) {
        if (setoran.length > 0 && settingTarifScope === "minggu_ini") {
          const mingguIni = seninDari(hariIniYmd());
          if (!riwayat.length) {
            riwayat.push({
              mulai: cfg.tanggal_mulai || mulai,
              nominal: settingInitialTarif,
            });
          }
          riwayat = riwayat.filter((x) => x.mulai !== mingguIni);
          riwayat.push({ mulai: mingguIni, nominal: nom });
          riwayat.sort((a, b) => a.mulai.localeCompare(b.mulai));
        } else {
          riwayat = [{ mulai, nominal: nom }];
        }
      } else if (!riwayat.length) {
        riwayat = [{ mulai, nominal: nom }];
      }

      const nextCfg = normalConfig({
        nominal_mingguan: nom,
        tanggal_mulai: mulai,
        minggu_libur: libur,
        tarif_riwayat: riwayat,
        skip_anggota: cfg.skip_anggota || {},
        catatan: settingCatatan.trim(),
      });

      await saveUangKasConfig({
        userId: user.id,
        config: nextCfg,
        angkatanId: angkatanAktif,
      });
      return nextCfg;
    },
    onSuccess: (nextCfg) => {
      void queryClient.invalidateQueries({ queryKey: ["uang-kas"] });
      void aktivitasCatat(
        "atur_uang_kas",
        "Uang Kas",
        `tarif ${formatRupiah(nextCfg.nominal_mingguan)} · ${nextCfg.minggu_libur.length} libur`,
        user,
      );
      toast.success("Pengaturan uang kas disimpan!");
      setSettingOpen(false);
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      );
    },
  });

  const isLoading = configQuery.isLoading || setoranQuery.isLoading;
  const loadError = configQuery.error || setoranQuery.error;
  const tabelBelumAda = Boolean(loadError && isTabelUangKasBelumAda(loadError));

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <OsisHero
        icon={Coins}
        iconTone="yellow"
        kicker="BENDAHARA OSIS"
        title="Uang Kas Mingguan"
        subtitle="Alokasi FIFO otomatis ke minggu aktif terlama & sinkron 1:1 ke Buku Kas Keuangan."
        meta={
          <>
            <Badge variant="yellow" className="tabular">
              <Coins className="h-3 w-3" />
              {formatRupiah(cfg.nominal_mingguan)}/mgg
            </Badge>
            <Badge variant="outline">Mulai {fmtSlash(cfg.tanggal_mulai)}</Badge>
            {cfg.minggu_libur.length > 0 && (
              <Badge variant="secondary" className="tabular">
                {cfg.minggu_libur.length} mgg libur
              </Badge>
            )}
            {angkatanAktifObj?.nama && (
              <Badge variant="dark">{angkatanAktifObj.nama}</Badge>
            )}
          </>
        }
      />

      <OsisFab
        actions={
          canManage
            ? [
                {
                  id: "catat-setoran",
                  label: "Catat Setoran",
                  icon: Plus,
                  primary: true,
                  onClick: () => openSetorModal(),
                },
                {
                  id: "atur-kas",
                  label: "Atur Kas",
                  icon: Sliders,
                  onClick: openSettingModal,
                },
              ]
            : []
        }
      />

      {tahunList.length > 1 && activeTahun && (
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
            Periode Roster
          </span>
          <div className="w-36">
            <Select
              value={String(activeTahun)}
              onValueChange={(v) => {
                setSelectedTahun(Number(v));
                setTampilLimit(DEFAULT_LIMIT);
              }}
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
        </div>
      )}

      {/* Table not migrated notice */}
      {tabelBelumAda && (
        <div className="flex items-start gap-3 rounded-[18px] border-[3px] border-[var(--red)] bg-[var(--tone-red-bg)] p-4 text-[var(--tone-red-fg)] shadow-[4px_4px_0_var(--sh)]">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="text-xs font-bold">
            Tabel uang kas belum dibuat di Supabase. Jalankan file migrasi{" "}
            <code className="rounded bg-black/10 px-1 py-0.5">
              database/migrations/migrasi-uang-kas.sql
            </code>{" "}
            terlebih dahulu.
          </div>
        </div>
      )}

      {/* Workspace 2-Kolom 70% Kiri (Progres Anggota) / 30% Kanan (Saldo, Stat & Aturan) */}
      <div className="osis-cols">
        <aside className="osis-side">
          <div className="osis-saldo-dark p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white/80">
                <Coins className="h-3.5 w-3.5 text-[var(--yellow)]" />
                Total Terkumpul
              </span>
              <span
                className={cn(
                  "tabular rounded-full border-2 border-white px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
                  stats.pctLunas >= 80
                    ? "bg-[#7ee2a0] text-[#0b3b18]"
                    : stats.pctLunas >= 40
                      ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                      : "bg-[#ff9d9d] text-[#5c0c13]",
                )}
              >
                {stats.pctLunas}% Lunas
              </span>
            </div>

            <div className="tabular text-[clamp(1.7rem,2.6vw,2.3rem)] font-black leading-[1.08] tracking-tight text-[var(--yellow)] break-words pt-1">
              {formatRupiah(stats.totalRp)}
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white/35 bg-white/15">
                <div
                  className="h-full bg-[#4cd97b] transition-all duration-300"
                  style={{ width: `${stats.pctLunas}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-white/80 tabular">
                <span>
                  {stats.lunasTotal} / {membersAll.length} anggota lunas
                </span>
                <span>{stats.mingguAktifKini} mgg aktif</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 border-t-[1.5px] border-dashed border-white/25 pt-2.5 text-xs font-bold">
              <span className="tabular font-black text-[#7ee2a0]">
                + {setoran.length} setoran
              </span>
              <span className="tabular font-black text-[#ff9d9d]">
                {stats.totalTunggakRp > 0
                  ? `Tunggakan ${formatRupiah(stats.totalTunggakRp)}`
                  : "Nihil tunggakan"}
              </span>
            </div>
          </div>
        </div>

        <div className="osis-side-stats grid grid-cols-2 gap-2.5">
          <OsisStatCard
            label="Total Tunggakan"
            icon={AlertTriangle}
            tone="red"
            active={statusFilter === "nunggak"}
            onClick={() =>
              setStatusFilter((prev) =>
                prev === "nunggak" ? "semua" : "nunggak",
              )
            }
            value={formatRupiah(stats.totalTunggakRp)}
            valueClassName="text-[var(--red)] text-lg sm:text-xl"
            sub={
              stats.nunggakTotal > 0
                ? `${stats.nunggakTotal} anggota belum lunas`
                : "Semua anggota aman"
            }
          />

          <OsisStatCard
            label="Anggota Lunas"
            icon={CheckCheck}
            tone="green"
            surface="mint"
            active={statusFilter === "lunas"}
            onClick={() =>
              setStatusFilter((prev) => (prev === "lunas" ? "semua" : "lunas"))
            }
            value={`${stats.lunasTotal} / ${membersAll.length}`}
            valueClassName="text-[var(--green)]"
            sub={
              stats.counts.dimuka > 0
                ? `Termasuk ${stats.counts.dimuka} bayar di muka`
                : `${stats.pctLunas}% anggota lunas`
            }
          />

          <OsisStatCard
            label="Menunggak / Cicil"
            icon={Clock}
            tone="yellow"
            surface="amber"
            active={statusFilter === "cicil"}
            onClick={() =>
              setStatusFilter((prev) => (prev === "cicil" ? "semua" : "cicil"))
            }
            value={`${stats.counts.nunggak} / ${stats.counts.cicil}`}
            valueClassName="text-[var(--tone-amber-fg)]"
            sub={`${stats.counts.nunggak} nunggak · ${stats.counts.cicil} cicil`}
          />

          <OsisStatCard
            label="Tarif Aktif"
            icon={Coins}
            tone="yellow"
            value={formatRupiah(cfg.nominal_mingguan)}
            valueClassName="text-lg sm:text-xl"
            sub={`per minggu · ${stats.mingguAktifKini} mgg${
              stats.mingguLiburKini > 0
                ? ` (${stats.mingguLiburKini} libur)`
                : ""
            }`}
          />
        </div>
          <OsisPanel
            title="Aturan Kas Aktif"
            subtitle="Konfigurasi tarif & jadwal"
            icon={Sliders}
            iconTone="yellow"
            variant="amber"
            action={
              <Badge variant="outline">
                {activeTahun ? String(activeTahun) : "Aktif"}
              </Badge>
            }
            contentClassName="space-y-2 text-xs"
          >
            <div className="flex items-center justify-between py-1 border-b border-[var(--line)]">
              <span className="font-semibold text-[var(--gray)]">
                Tarif Mingguan
              </span>
              <span className="tabular font-black">
                {formatRupiah(cfg.nominal_mingguan)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-[var(--line)]">
              <span className="font-semibold text-[var(--gray)]">
                Mulai Kas
              </span>
              <span className="tabular font-black">
                {fmtSlash(cfg.tanggal_mulai)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-[var(--line)]">
              <span className="font-semibold text-[var(--gray)]">
                Minggu Libur
              </span>
              <span className="tabular font-black">
                {cfg.minggu_libur.length > 0
                  ? `${cfg.minggu_libur.length} minggu`
                  : "Tidak ada"}
              </span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="font-semibold text-[var(--gray)]">
                Berjalan
              </span>
              <span className="tabular font-black">
                {stats.mingguAktifKini} mgg aktif
              </span>
            </div>
            {cfg.catatan && (
              <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper-2)]/60 p-2.5 text-[11px] font-semibold text-[var(--gray)]">
                {cfg.catatan}
              </div>
            )}
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2"
                onClick={openSettingModal}
              >
                <Sliders className="h-3.5 w-3.5" />
                Atur Tarif &amp; Libur
              </Button>
            )}
          </OsisPanel>

          <OsisPanel
            title={
              stats.nunggakTotal > 0 ? "Prioritas Tunggakan" : "Pintas Anggota"
            }
            subtitle="Ketuk nama untuk buka kalender kas"
            icon={Sparkles}
            iconTone={stats.nunggakTotal > 0 ? "red" : "green"}
            action={
              <Badge
                variant={stats.nunggakTotal > 0 ? "default" : "green"}
                className="tabular"
              >
                {stats.nunggakTotal > 0 ? stats.nunggakTotal : membersAll.length}
              </Badge>
            }
            contentClassName="space-y-1.5 max-h-96 overflow-y-auto"
          >
            {priorityMembers.length === 0 ? (
              <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
                Belum ada data anggota.
              </p>
            ) : (
              priorityMembers.map((o) => {
                const p = o.prog;
                return (
                  <button
                    key={o.nama}
                    type="button"
                    onClick={() => openDetail(o.nama)}
                    className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-left transition-colors hover:border-[var(--bd)] hover:bg-[var(--paper-2)]/70 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-black">
                        {o.nama}
                        {o.saya ? " · Saya" : ""}
                      </div>
                      <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                        {[o.jabatan, o.kelas].filter(Boolean).join(" · ") ||
                          "Anggota OSIS"}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="tabular text-xs font-black">
                        {formatRupiah(p.totalSetor)}
                      </div>
                      <div
                        className={cn(
                          "tabular text-[10px] font-extrabold",
                          p.statusRingkas === "nunggak"
                            ? "text-[var(--red)]"
                            : p.statusRingkas === "cicil"
                              ? "text-[var(--tone-amber-fg)]"
                              : "text-[var(--green)]",
                        )}
                      >
                        {p.statusRingkas === "dimuka"
                          ? `+${p.dimukaCount} dimuka`
                          : p.statusRingkas === "cicil"
                            ? `−${formatRupiah(p.tunggakanRp)}`
                            : p.statusRingkas === "nunggak"
                              ? `${p.tunggakanMinggu} mgg`
                              : "Lunas ✓"}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </OsisPanel>
        </aside>

        {/* Kiri 70%: Daftar Progres Uang Kas Anggota */}
        <section className="osis-main">
          {/* Top-Nav Integrated Search & Filter Drawer */}
          <OsisSearchBar
            value={q}
            onChange={(v) => {
              setQ(v);
              setTampilLimit(DEFAULT_LIMIT);
            }}
            placeholder="Cari nama anggota, kelas, atau jabatan..."
            filterTitle="Filter & Urutkan"
            activeFilterCount={
              (statusFilter !== "semua" ? 1 : 0) + (sortBy !== "nama" ? 1 : 0)
            }
            showReset={hasFilters}
            onReset={resetFilters}
          >
            <div className="osis-sb-field full-row">
              <label>Status Iuran</label>
              <div className="osis-sb-pills">
                {(
                  [
                    { key: "semua", label: "Semua" },
                    { key: "lunas", label: "Lunas" },
                    { key: "dimuka", label: "Di Muka" },
                    { key: "cicil", label: "Cicil" },
                    { key: "nunggak", label: "Ada Tunggakan" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    className={cn("osis-sb-pill", statusFilter === st.key && "on")}
                    aria-pressed={statusFilter === st.key}
                    onClick={() => {
                      setStatusFilter(st.key);
                      setTampilLimit(DEFAULT_LIMIT);
                    }}
                  >
                    {st.label} ({stats.counts[st.key]})
                  </button>
                ))}
              </div>
            </div>
            <div className="osis-sb-field grow">
              <label htmlFor="ukFilterSort">Urutkan</label>
              <OsisDropdown
                id="ukFilterSort"
                size="sm"
                value={sortBy}
                onChange={(val) => setSortBy(val as SortMode)}
                options={[
                  { value: "nama", label: "Nama A–Z" },
                  { value: "tunggak", label: "Tunggakan Terbanyak" },
                  { value: "setor", label: "Setoran Terbesar" },
                ]}
              />
            </div>
          </OsisSearchBar>

          {/* Compact Status Filter Chips + Counter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "semua", label: "Semua" },
                  { key: "lunas", label: "Lunas" },
                  { key: "dimuka", label: "Di Muka" },
                  { key: "cicil", label: "Cicil" },
                  { key: "nunggak", label: "Nunggak" },
                ] as const
              ).map((st) => {
                const active = statusFilter === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st.key);
                      setTampilLimit(DEFAULT_LIMIT);
                    }}
                    className="cursor-pointer"
                  >
                    <Badge
                      className="tabular"
                      variant={
                        active
                          ? st.key === "lunas"
                            ? "green"
                            : st.key === "nunggak"
                              ? "default"
                              : st.key === "cicil" || st.key === "dimuka"
                                ? "yellow"
                                : "dark"
                          : "outline"
                      }
                    >
                      {st.label} ({stats.counts[st.key]})
                    </Badge>
                  </button>
                );
              })}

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
              {visibleMembers.length} / {filteredMembers.length} anggota
            </span>
          </div>

          {/* Member Cards Panel */}
          <OsisPanel
            title="Progres Uang Kas Anggota"
            subtitle="Ketuk anggota untuk melihat kalender ceklis mingguan & riwayat setor"
            icon={Users}
            iconTone="yellow"
            action={
              canManage ? (
                <Button
                  size="sm"
                  variant="yellow"
                  onClick={() => openSetorModal()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Setor
                </Button>
              ) : undefined
            }
            contentClassName="space-y-2.5"
          >
            {isLoading ? (
              <ListRowsSkeleton rows={6} />
            ) : membersAll.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Users className="mx-auto h-10 w-10 text-[var(--gray)] opacity-60" />
                <div className="text-base font-extrabold">
                  Belum ada data anggota pada angkatan ini
                </div>
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Tambahkan roster anggota terlebih dahulu atau catat setoran
                  pertama.
                </p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Search className="mx-auto h-9 w-9 text-[var(--gray)] opacity-60" />
                <div className="text-base font-extrabold">
                  Tidak ada anggota yang cocok
                </div>
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Filter
                </Button>
              </div>
            ) : (
              <>
                {visibleMembers.map((o) => {
                  const p = o.prog;
                  const meta = [o.jabatan, o.kelas].filter(Boolean).join(" · ");
                  const progTxt =
                    p.aktifKini > 0
                      ? `${p.lunasKini}/${p.aktifKini} mgg${p.dimukaCount ? ` (+${p.dimukaCount})` : ""}`
                      : p.skipKini > 0
                        ? `Di-skip (${p.skipKini} mgg)`
                        : "Belum mulai";

                  let badgeVariant:
                    | "green"
                    | "yellow"
                    | "default"
                    | "secondary" = "green";
                  let badgeLabel = "Lunas ✓";
                  if (p.statusRingkas === "dimuka") {
                    badgeVariant = "yellow";
                    badgeLabel = `+${p.dimukaCount} mgg di muka`;
                  } else if (p.statusRingkas === "cicil") {
                    badgeVariant = "yellow";
                    badgeLabel = `Kurang ${formatRupiah(p.tunggakanRp)}`;
                  } else if (p.statusRingkas === "nunggak") {
                    badgeVariant = "default";
                    badgeLabel = `Nunggak ${p.tunggakanMinggu} mgg`;
                  }

                  return (
                    <div
                      key={o.nama}
                      role="button"
                      tabIndex={0}
                      onClick={() => openDetail(o.nama)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openDetail(o.nama);
                        }
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-3.5 shadow-[3px_3px_0_var(--sh)] nb-interactive-sm cursor-pointer",
                        o.saya && "ring-2 ring-[var(--yellow)]",
                      )}
                    >
                      <div
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] text-sm font-black shadow-[2px_2px_0_var(--sh)]",
                          p.tunggakanRp === 0
                            ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                            : p.statusRingkas === "cicil"
                              ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                              : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                        )}
                      >
                        {initialsName(o.nama)}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-black">
                            {o.nama}
                          </h3>
                          {o.saya && (
                            <Badge
                              variant="dark"
                              className="px-1.5 py-0 text-[9px]"
                            >
                              Saya
                            </Badge>
                          )}
                          {(p.skipKini > 0 || p.adaSkip) && (
                            <Badge
                              variant="secondary"
                              className="px-1.5 py-0 text-[9px]"
                            >
                              {p.skipKini > 0
                                ? `Skip ${p.skipKini} mgg`
                                : "Ada skip"}
                            </Badge>
                          )}
                        </div>

                        {meta && (
                          <div className="truncate text-xs font-semibold text-[var(--gray)]">
                            {meta}
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                            <div
                              className={cn(
                                "h-full transition-all duration-300",
                                p.tunggakanRp === 0
                                  ? "bg-[var(--green)]"
                                  : p.statusRingkas === "cicil"
                                    ? "bg-[var(--yellow)]"
                                    : "bg-[var(--red)]",
                              )}
                              style={{ width: `${p.persen}%` }}
                            />
                          </div>
                          <span className="tabular shrink-0 text-[11px] font-extrabold text-[var(--gray)]">
                            {progTxt}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="tabular text-sm font-black">
                            {formatRupiah(p.totalSetor)}
                          </div>
                          <Badge
                            variant={badgeVariant}
                            className="mt-0.5 text-[10px] tabular"
                          >
                            {badgeLabel}
                          </Badge>
                        </div>

                        {canManage && (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="yellow"
                            title={`Catat setoran ${o.nama}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openSetorModal(o.nama);
                            }}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        )}
                        <ChevronRight className="hidden h-4 w-4 text-[var(--gray)] sm:block" />
                      </div>
                    </div>
                  );
                })}

                {(remaining > 0 || visibleMembers.length > DEFAULT_LIMIT) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    {remaining > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setTampilLimit((n) => n + STEP_LIMIT)}
                      >
                        Tampilkan Lebih Banyak (+{Math.min(remaining, STEP_LIMIT)})
                      </Button>
                    )}
                    {remaining > STEP_LIMIT && (
                      <Button
                        size="sm"
                        onClick={() => setTampilLimit(filteredMembers.length)}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Lihat Semua ({filteredMembers.length})
                      </Button>
                    )}
                    {visibleMembers.length > DEFAULT_LIMIT && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setTampilLimit(DEFAULT_LIMIT)}
                      >
                        Ringkas ({DEFAULT_LIMIT})
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </OsisPanel>
        </section>
      </div>

      {/* Member Detail Modal */}
      <Dialog
        open={Boolean(detailNama)}
        onOpenChange={(o) => {
          if (!o) {
            setDetailNama(null);
            setSkipMode(false);
          }
        }}
      >
        <DialogContent className="max-w-3xl">
          {detailNama && detailProg && (() => {
            const detailStatusBadge =
              detailProg.statusRingkas === "dimuka"
                ? {
                    variant: "dark" as const,
                    label: `+${detailProg.dimukaCount} mgg di muka`,
                  }
                : detailProg.statusRingkas === "cicil"
                  ? {
                      variant: "outline" as const,
                      label: `Cicil · kurang ${formatRupiah(detailProg.tunggakanRp)}`,
                    }
                  : detailProg.statusRingkas === "nunggak"
                    ? {
                        variant: "default" as const,
                        label: `Nunggak ${detailProg.tunggakanMinggu} mgg`,
                      }
                    : { variant: "green" as const, label: "Lunas ✓" };

            return (
              <>
                <DialogHeader className="sr-only">
                  <DialogTitle>{detailMember?.nama || detailNama}</DialogTitle>
                  <DialogDescription>
                    Detail uang kas dan kalender ceklis mingguan{" "}
                    {detailMember?.nama || detailNama}
                  </DialogDescription>
                </DialogHeader>

                <OsisDetailHero
                  tone="yellow"
                  chips={
                    <div className="flex flex-wrap items-center gap-1.5 pr-9">
                      <Badge
                        variant={detailStatusBadge.variant}
                        className="tabular"
                      >
                        {detailStatusBadge.label}
                      </Badge>
                      <Badge variant="outline" className="tabular">
                        {detailProg.persen}% terbayar
                      </Badge>
                      {detailMember?.saya && (
                        <Badge variant="dark">Saya</Badge>
                      )}
                      {detailProg.skipKini > 0 && (
                        <Badge variant="secondary" className="tabular">
                          Skip {detailProg.skipKini} mgg
                        </Badge>
                      )}
                    </div>
                  }
                  title={detailMember?.nama || detailNama}
                  subtitle={
                    [detailMember?.jabatan, detailMember?.kelas]
                      .filter(Boolean)
                      .join(" · ") || "Anggota OSIS"
                  }
                >
                  {canManage && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={skipMode ? "dark" : "outline"}
                        onClick={enterSkipMode}
                      >
                        {skipMode ? (
                          <>
                            <X className="h-3.5 w-3.5" />
                            Tutup Skip
                          </>
                        ) : (
                          <>
                            <FastForward className="h-3.5 w-3.5" />
                            Skip Kas
                            {detailProg.skipKini > 0
                              ? ` (${detailProg.skipKini})`
                              : ""}
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openSetorModal(detailNama)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Catat Setoran
                      </Button>
                    </div>
                  )}
                </OsisDetailHero>

              {/* Mode Skip Anggota Panel */}
              {canManage && skipMode && (
                <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)]/20 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black uppercase tracking-wider">
                      Mode Skip Kas Anggota
                    </div>
                    <Badge variant="dark">Live Preview</Badge>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                    <div className="space-y-1 sm:col-span-7">
                      <Label className="text-xs">Mulai Wajib Kas</Label>
                      <Select
                        value={draftSkipMulai || "__awal__"}
                        onValueChange={(v) => {
                          const next = v === "__awal__" ? "" : v;
                          setDraftSkipMulai(next);
                          if (next) {
                            setDraftSkipMinggu((prev) =>
                              prev.filter((s) => s >= next),
                            );
                          }
                        }}
                      >
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__awal__">
                            Sejak awal kas ({fmtPendek(cfg.tanggal_mulai)}) —
                            Tanpa skip awal
                          </SelectItem>
                          {skipMulaiOptions.opsi.map((op) => {
                            const tag =
                              op.senin === skipMulaiOptions.mIni
                                ? " · Minggu Ini"
                                : op.senin > skipMulaiOptions.mIni
                                  ? " · Minggu Depan"
                                  : "";
                            return (
                              <SelectItem key={op.senin} value={op.senin}>
                                Minggu {op.nomor} ({fmtRentang(op.senin)}){tag}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex flex-wrap gap-1.5 sm:col-span-5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const mIni = seninDari(hariIniYmd());
                          setDraftSkipMulai(mIni);
                          setDraftSkipMinggu((prev) =>
                            prev.filter((s) => s >= mIni),
                          );
                        }}
                      >
                        Mulai Minggu Ini
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDraftSkipMulai("");
                          setDraftSkipMinggu([]);
                        }}
                      >
                        Reset
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs font-bold text-[var(--ink)]">
                    {(() => {
                      const jmlSkip = detailProg.weeks.filter(
                        (w) => w.status === "skip",
                      ).length;
                      return jmlSkip > 0
                        ? `Preview: ${jmlSkip} minggu di-skip · Sisa wajib ${detailProg.aktifKini} minggu. Ketuk kartu minggu di bawah untuk toggle skip manual.`
                        : "Belum ada minggu di-skip — pilih minggu mulai atau ketuk kartu minggu di bawah.";
                    })()}
                  </p>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSkipMode(false)}
                      disabled={saveSkipMutation.isPending}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={saveSkipMutation.isPending}
                      onClick={() => saveSkipMutation.mutate()}
                    >
                      {saveSkipMutation.isPending && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Simpan Skip
                    </Button>
                  </div>
                </div>
              )}

              {/* 4 Summary Tiles */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <OsisKvTile
                  icon={Coins}
                  tone="green"
                  label="Total Disetor"
                  value={
                    <span className="tabular text-sm font-black text-[var(--green)]">
                      {formatRupiah(detailProg.totalSetor)}
                    </span>
                  }
                />
                <OsisKvTile
                  icon={CheckCheck}
                  tone="blue"
                  label="Minggu Lunas"
                  value={
                    <span className="tabular text-sm font-black">
                      {detailProg.lunasKini} / {detailProg.aktifKini} mgg
                      {detailProg.skipKini > 0 && (
                        <span className="ml-1 text-[11px] font-bold text-[var(--tone-purple-fg)]">
                          ({detailProg.skipKini} skip)
                        </span>
                      )}
                    </span>
                  }
                />
                <OsisKvTile
                  icon={AlertTriangle}
                  tone={detailProg.tunggakanRp > 0 ? "red" : "green"}
                  label="Tunggakan"
                  value={
                    <span
                      className={cn(
                        "tabular text-sm font-black",
                        detailProg.tunggakanRp > 0
                          ? "text-[var(--red)]"
                          : "text-[var(--green)]",
                      )}
                    >
                      {detailProg.tunggakanRp > 0
                        ? formatRupiah(detailProg.tunggakanRp)
                        : "Lunas ✓"}
                    </span>
                  }
                />
                <OsisKvTile
                  icon={Sparkles}
                  tone="purple"
                  label="Di Muka / Saldo"
                  value={
                    <span className="tabular text-sm font-black text-[var(--tone-blue-fg)]">
                      {detailProg.saldoLebih > 0
                        ? formatRupiah(detailProg.saldoLebih)
                        : "-"}
                    </span>
                  }
                />
              </div>

              {/* Weekly Checklist Grid grouped by Month */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                    Kalender Ceklis Mingguan
                  </span>
                  {canManage && !skipMode && (
                    <span className="text-[11px] font-semibold text-[var(--gray)]">
                      Ketuk minggu belum lunas untuk setor otomatis
                    </span>
                  )}
                </div>

                {detailWeeksByMonth.length === 0 ? (
                  <p className="text-xs font-semibold text-[var(--gray)] py-6 text-center">
                    Belum ada minggu aktif.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {detailWeeksByMonth.map(([bulan, list]) => (
                      <div key={bulan} className="space-y-1.5">
                        <div className="text-xs font-black text-[var(--ink)]">
                          {bulan}
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {list.map((w) => {
                            const inSkipEdit =
                              canManage && skipMode && w.status !== "libur";
                            const canClickPay =
                              canManage &&
                              !skipMode &&
                              (w.status === "belum" || w.status === "cicil");
                            const clickable = inSkipEdit || canClickPay;

                            let cardCls =
                              "border-[var(--line)] bg-[var(--paper-2)]/50 text-[var(--gray)]";
                            let statTxt = `Belum (${formatRupiah(w.tarif)})`;
                            let icon: React.ReactNode = (
                              <X className="h-3.5 w-3.5" />
                            );

                            if (w.status === "lunas") {
                              cardCls =
                                "border-[var(--green)] bg-[var(--green-bg)] text-[var(--green)]";
                              statTxt = `Lunas · ${formatRupiah(w.tarif)}`;
                              icon = <Check className="h-3.5 w-3.5" />;
                            } else if (w.status === "dimuka") {
                              cardCls =
                                "border-sky-600 bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300";
                              statTxt = `Di muka · ${formatRupiah(w.tarif)}`;
                              icon = <CheckCheck className="h-3.5 w-3.5" />;
                            } else if (w.status === "cicil") {
                              cardCls =
                                "border-amber-600 bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300";
                              statTxt = `${formatRupiah(w.terbayar)} / ${formatRupiah(w.tarif)}`;
                              icon = <Clock className="h-3.5 w-3.5" />;
                            } else if (w.status === "belum") {
                              cardCls =
                                "border-[var(--red)] bg-[#ffe8ea] text-[var(--red)] dark:bg-[#34161e]";
                              statTxt = `Belum (${formatRupiah(w.tarif)})`;
                              icon = <X className="h-3.5 w-3.5" />;
                            } else if (w.status === "skip") {
                              cardCls =
                                "border-indigo-500 bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300";
                              statTxt = "Di-skip (Rp0)";
                              icon = <FastForward className="h-3.5 w-3.5" />;
                            } else if (w.status === "libur") {
                              cardCls =
                                "border-dashed border-[var(--bd)]/50 bg-[var(--paper-2)]/60 text-[var(--gray)]";
                              statTxt = "Libur";
                              icon = <Palmtree className="h-3.5 w-3.5" />;
                            }

                            return (
                              <button
                                key={w.senin}
                                type="button"
                                disabled={!clickable}
                                onClick={() => {
                                  if (inSkipEdit) {
                                    handleToggleDraftSkipWeek(w.senin);
                                  } else if (canClickPay) {
                                    openSetorModal(
                                      detailNama,
                                      w._kumKurang > 0
                                        ? w._kumKurang
                                        : undefined,
                                    );
                                  }
                                }}
                                title={
                                  inSkipEdit
                                    ? w.status === "skip"
                                      ? "Ketuk untuk batalkan skip minggu ini"
                                      : "Ketuk untuk skip minggu ini"
                                    : canClickPay
                                      ? `Ketuk untuk setor s.d. minggu ini (${formatRupiah(w._kumKurang)})`
                                      : undefined
                                }
                                className={cn(
                                  "rounded-[12px] border-2 p-2.5 text-left transition-all",
                                  cardCls,
                                  clickable &&
                                    "cursor-pointer hover:-translate-y-0.5 hover:shadow-[2px_2px_0_var(--sh)]",
                                  inSkipEdit && "ring-2 ring-[var(--yellow)]",
                                  !clickable && "cursor-default",
                                )}
                              >
                                <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                                  <span>
                                    {w.status === "libur"
                                      ? "Libur"
                                      : `Minggu ${w.nomor}`}
                                  </span>
                                  {icon}
                                </div>
                                <div className="mt-0.5 text-[11px] font-bold opacity-85">
                                  {fmtRentang(w.senin)}
                                </div>
                                <div className="mt-1 tabular text-[10px] font-extrabold">
                                  {statTxt}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Deposit History */}
              <div className="space-y-2 border-t-2 border-[var(--line)] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                    Riwayat Setoran
                  </span>
                  <Badge variant="secondary">
                    {detailProg.setoran.length} transaksi
                  </Badge>
                </div>

                {detailProg.setoran.length === 0 ? (
                  <p className="text-xs font-semibold text-[var(--gray)] text-center py-4">
                    Belum ada setoran tercatat untuk{" "}
                    {detailMember?.nama || detailNama}.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--line)] rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                    {detailProg.setoran.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="tabular text-sm font-black text-[var(--green)]">
                            + {formatRupiah(r.nominal)}
                          </div>
                          <div className="text-xs font-semibold text-[var(--gray)]">
                            {fmtSlash(r.tanggal)}
                            {r.catatan ? ` · ${r.catatan}` : ""}
                            {r.pengunggah ? ` · oleh ${r.pengunggah}` : ""}
                          </div>
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              title="Edit setoran"
                              onClick={() => openEditSetorModal(r)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              title="Hapus setoran"
                              className="text-[var(--red)] hover:text-[var(--red)]"
                              onClick={() => setDeleteTarget(r)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Deposit Bottom Sheet (with searchable picker + quick chips + live FIFO preview) */}
      <OsisSheet
        open={setorOpen}
        onOpenChange={(o) => {
          if (!o) {
            setSetorOpen(false);
            setEditingSetoran(null);
          }
        }}
        title={editingSetoran ? "Edit Setoran Uang Kas" : "Catat Setoran Uang Kas"}
        subtitle="Setoran otomatis menceklis minggu terlama yang belum lunas (FIFO) dan sinkron ke Buku Keuangan."
        icon={Coins}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSetorOpen(false);
                setEditingSetoran(null);
              }}
              disabled={saveSetorMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="uangkas-setor-form"
              disabled={saveSetorMutation.isPending}
            >
              {saveSetorMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {editingSetoran ? "Simpan Perubahan" : "Simpan Setoran"}
              </span>
            </Button>
          </>
        }
      >
        <form
          id="uangkas-setor-form"
          onSubmit={(e) => {
            e.preventDefault();
            saveSetorMutation.mutate();
          }}
          className="space-y-4"
        >
          {/* Member Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Anggota *</Label>
              {setorNamaLocked && !editingSetoran && (
                <button
                  type="button"
                  onClick={() => setSetorNamaLocked(false)}
                  className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
                >
                  Ganti anggota
                </button>
              )}
            </div>

            {/* Selected banner */}
            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded-[14px] border-2 px-3 py-2 text-xs font-extrabold",
                setorForm.nama
                  ? "border-[var(--bd)] bg-[var(--yellow)]/25"
                  : "border-dashed border-[var(--bd)] bg-[var(--paper-2)]/60 text-[var(--gray)]",
              )}
            >
              <span className="truncate">
                {setorForm.nama || "Belum dipilih — ketuk nama di bawah"}
              </span>
              {setorForm.nama && (() => {
                const hit = membersAll.find(
                  (o) => normNama(o.nama) === normNama(setorForm.nama),
                );
                if (!hit) return null;
                return (
                  <Badge
                    variant={hit.prog.tunggakanRp > 0 ? "default" : "green"}
                    className="text-[10px] shrink-0"
                  >
                    {hit.prog.tunggakanRp > 0
                      ? `Kurang ${formatRupiah(hit.prog.tunggakanRp)}`
                      : "Lunas"}
                  </Badge>
                );
              })()}
            </div>

            {!setorNamaLocked && (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
                  <Input
                    value={setorNamaSearch}
                    onChange={(e) => setSetorNamaSearch(e.target.value)}
                    placeholder="Cari nama pengurus..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto divide-y divide-[var(--line)] rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                  {filteredPickerMembers.length === 0 ? (
                    <div className="p-3 text-center text-xs font-semibold text-[var(--gray)]">
                      Tidak ada anggota yang cocok.
                    </div>
                  ) : (
                    filteredPickerMembers.map((o) => {
                      const selected =
                        normNama(o.nama) === normNama(setorForm.nama);
                      return (
                        <button
                          key={o.nama}
                          type="button"
                          onClick={() =>
                            setSetorForm((p) => ({ ...p, nama: o.nama }))
                          }
                          className={cn(
                            "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer",
                            selected
                              ? "bg-[var(--yellow)]/35 font-black"
                              : "hover:bg-[var(--paper-2)]/70",
                          )}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--bd)] text-[10px]",
                                selected
                                  ? "bg-[var(--ink)] text-[var(--paper)]"
                                  : "bg-transparent",
                              )}
                            >
                              {selected && <Check className="h-2.5 w-2.5" />}
                            </span>
                            <span className="truncate">{o.nama}</span>
                          </span>
                          <span
                            className={cn(
                              "tabular shrink-0 text-[11px] font-extrabold",
                              o.prog.tunggakanRp > 0
                                ? "text-[var(--red)]"
                                : "text-[var(--green)]",
                            )}
                          >
                            {o.prog.tunggakanRp > 0
                              ? `−${formatRupiah(o.prog.tunggakanRp)}`
                              : "Lunas"}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Tanggal & Nominal */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ukSetorTanggal">Tanggal Setor *</Label>
              <OsisDatePicker
                id="ukSetorTanggal"
                type="date"
                required
                value={setorForm.tanggal}
                onChange={(v) =>
                  setSetorForm((p) => ({ ...p, tanggal: v }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ukSetorNominal">Nominal (Rp) *</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                  Rp
                </span>
                <Input
                  id="ukSetorNominal"
                  inputMode="numeric"
                  required
                  placeholder="0"
                  value={setorForm.nominalRaw}
                  onChange={(e) =>
                    setSetorForm((p) => ({
                      ...p,
                      nominalRaw: formatRupiahInput(e.target.value),
                    }))
                  }
                  className="pl-9 font-black tabular"
                />
              </div>
            </div>
          </div>

          {/* Quick Nominal Chips */}
          <div className="flex flex-wrap gap-1.5">
            {quickNominalChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() =>
                  setSetorForm((p) => ({
                    ...p,
                    nominalRaw: formatRupiahInput(chip.val),
                  }))
                }
                className="cursor-pointer"
              >
                <Badge variant={chip.highlight ? "yellow" : "outline"}>
                  {chip.label}
                </Badge>
              </button>
            ))}
          </div>

          {/* Live FIFO Auto-Preview */}
          <div
            className={cn(
              "rounded-[14px] border-2 p-3 text-xs font-semibold space-y-1",
              fifoAutoPreview
                ? "border-[var(--green)] bg-[var(--green-bg)] text-[var(--ink)]"
                : "border-dashed border-[var(--bd)]/50 bg-[var(--paper-2)]/60 text-[var(--gray)]",
            )}
          >
            {!fifoAutoPreview ? (
              <span>
                Pilih anggota dan masukkan nominal untuk melihat minggu yang
                otomatis tercentang.
              </span>
            ) : (
              <>
                {fifoAutoPreview.baruLunas.length > 0 && (
                  <div>
                    Otomatis menceklis{" "}
                    <b>{fifoAutoPreview.baruLunas.length} minggu</b>:{" "}
                    <span className="font-black text-[var(--green)]">
                      {fifoAutoPreview.baruLunas
                        .slice(0, 5)
                        .map((w) => `M${w.nomor} (${fmtPendek(w.senin)})`)
                        .join(", ")}
                      {fifoAutoPreview.baruLunas.length > 5
                        ? ` +${fifoAutoPreview.baruLunas.length - 5} minggu lainnya`
                        : ""}{" "}
                      ✓
                    </span>
                  </div>
                )}
                {fifoAutoPreview.cicilBaru && (
                  <div>
                    Masuk cicilan{" "}
                    <b>M{fifoAutoPreview.cicilBaru.nomor}</b> (
                    {formatRupiah(fifoAutoPreview.cicilBaru.terbayar)} /{" "}
                    {formatRupiah(fifoAutoPreview.cicilBaru.tarif)})
                  </div>
                )}
                {fifoAutoPreview.baruLunas.length === 0 &&
                  !fifoAutoPreview.cicilBaru && (
                    <div>
                      Menambah saldo kas <b>{fifoAutoPreview.nama}</b> sebesar{" "}
                      <b>{formatRupiah(fifoAutoPreview.nom)}</b>.
                    </div>
                  )}
              </>
            )}
          </div>

          {/* Catatan */}
          <div className="space-y-1.5">
            <Label htmlFor="ukSetorCatatan">Catatan (opsional)</Label>
            <Input
              id="ukSetorCatatan"
              maxLength={300}
              placeholder="Contoh: Bayar tunai rapat / transfer"
              value={setorForm.catatan}
              onChange={(e) =>
                setSetorForm((p) => ({ ...p, catatan: e.target.value }))
              }
            />
          </div>
        </form>
      </OsisSheet>

      {/* Settings Bottom Sheet */}
      <OsisSheet
        open={settingOpen}
        onOpenChange={setSettingOpen}
        title="Pengaturan Uang Kas"
        subtitle="Atur tarif mingguan, tanggal mulai kas, dan minggu libur untuk angkatan aktif."
        icon={Sliders}
        iconTone="amber"
        badge="Atur"
        badgeTone="edit"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSettingOpen(false)}
              disabled={saveSettingMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="uangkas-setting-form"
              disabled={saveSettingMutation.isPending}
            >
              {saveSettingMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>Simpan Pengaturan</span>
            </Button>
          </>
        }
      >
        <form
          id="uangkas-setting-form"
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ukCfgNominal">Tarif Mingguan (Rp) *</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[var(--gray)]">
                  Rp
                </span>
                <Input
                  id="ukCfgNominal"
                  inputMode="numeric"
                  required
                  value={settingNominalRaw}
                  onChange={(e) =>
                    setSettingNominalRaw(formatRupiahInput(e.target.value))
                  }
                  className="pl-9 font-black tabular"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ukCfgMulai">Tanggal Mulai Kas *</Label>
              <OsisDatePicker
                id="ukCfgMulai"
                type="date"
                required
                value={settingMulai}
                onChange={setSettingMulai}
              />
              {seninDari(settingMulai) && (
                <p className="text-[11px] font-semibold text-[var(--gray)]">
                  Minggu ke-1 dihitung mulai Senin,{" "}
                  {fmtSlash(seninDari(settingMulai))}
                </p>
              )}
            </div>
          </div>

          {settingTarifBerubah && (
            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--yellow)]/20 p-3 space-y-2">
              <div className="text-xs font-black">
                Tarif berubah dari {formatRupiah(settingInitialTarif)} ke{" "}
                {formatRupiah(parseRupiahInput(settingNominalRaw))} — mulai
                berlaku kapan?
              </div>
              <div className="space-y-1.5 text-xs font-bold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="ukTarifScope"
                    value="minggu_ini"
                    checked={settingTarifScope === "minggu_ini"}
                    onChange={() => setSettingTarifScope("minggu_ini")}
                  />
                  <span>
                    Mulai minggu ini saja (minggu lalu tetap{" "}
                    {formatRupiah(settingInitialTarif)})
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="ukTarifScope"
                    value="semua"
                    checked={settingTarifScope === "semua"}
                    onChange={() => setSettingTarifScope("semua")}
                  />
                  <span>Terapkan ke semua minggu sejak awal</span>
                </label>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[var(--red)]" />
                <span>Minggu Libur ({draftLibur.length} dipilih)</span>
              </Label>
            </div>

            <div className="flex gap-2">
              <OsisDatePicker
                type="date"
                size="sm"
                value={customLiburDate}
                onChange={setCustomLiburDate}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomLibur}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Libur
              </Button>
            </div>

            <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)]/40 p-2 sm:grid-cols-3">
              {liburGridWeeks.map((s) => {
                const on = draftLibur.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      setDraftLibur((prev) =>
                        prev.includes(s)
                          ? prev.filter((x) => x !== s)
                          : [...prev, s].sort(),
                      )
                    }
                    className={cn(
                      "flex items-center justify-between rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                      on
                        ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                    )}
                  >
                    <span>{fmtPendek(s)}</span>
                    <span className="text-[10px] font-black uppercase">
                      {on ? "Libur" : "Aktif"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ukCfgCatatan">Catatan (opsional)</Label>
            <Textarea
              id="ukCfgCatatan"
              maxLength={300}
              placeholder="Catatan kebijakan uang kas..."
              value={settingCatatan}
              onChange={(e) => setSettingCatatan(e.target.value)}
            />
          </div>
        </form>
      </OsisSheet>

      {/* Delete Setoran Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Setoran Uang Kas?"
        description={
          deleteTarget
            ? `Hapus setoran ${deleteTarget.nama} (${fmtSlash(deleteTarget.tanggal)}, ${formatRupiah(deleteTarget.nominal)})? Ceklis minggu akan dihitung ulang otomatis dan transaksi terkait di Keuangan ikut dihapus.`
            : ""
        }
        confirmLabel="Ya, Hapus"
        loading={deleteSetorMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteSetorMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
