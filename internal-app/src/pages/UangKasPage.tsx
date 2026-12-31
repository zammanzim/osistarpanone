import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Coins,
  Plus,
  Sliders,
  UserCheck,
  Users,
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
  updateUangKasSetoran,
  type UangKasConfig,
  type UangKasMemberSummary,
  type UangKasSetoranRow,
} from "@/api/uang-kas";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { formatRupiah } from "@/lib/utils";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisFab } from "@/components/osis/OsisFab";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UangKasDetailDialog } from "@/components/uang-kas/UangKasDetailDialog";
import { UangKasMembersPanel } from "@/components/uang-kas/UangKasMembersPanel";
import { UangKasSetorSheet } from "@/components/uang-kas/UangKasSetorSheet";
import { UangKasSettingSheet } from "@/components/uang-kas/UangKasSettingSheet";
import { UangKasSidebarSummary } from "@/components/uang-kas/UangKasSidebarSummary";
import {
  computeUangKasPerBulan,
  computeUangKasStats,
  type SetorFormState,
  type SortMode,
  type StatusFilter,
  type TarifScope,
} from "@/components/uang-kas/uang-kas-helpers";

export function UangKasPage() {
  const queryClient = useQueryClient();
  const {
    user,
    angkatanAktif,
    angkatanAktifObj,
    isSimulasi,
    simulasi,
    bisa,
    butuh,
  } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");

  const canManage = bisa("uang-kas");

  // Non-manager default: hanya milik sendiri; pemegang hak: lihat semua (sama seperti Tabungan)
  const [hanyaSaya, setHanyaSaya] = React.useState<boolean>(() => !canManage);
  const prevScopeRef = React.useRef(`${user?.id ?? 0}:${canManage ? 1 : 0}`);
  React.useEffect(() => {
    const nextKey = `${user?.id ?? 0}:${canManage ? 1 : 0}`;
    if (prevScopeRef.current !== nextKey) {
      prevScopeRef.current = nextKey;
      setHanyaSaya(!canManage);
    }
  }, [user?.id, canManage]);

  // Filters
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("semua");
  const [sortBy, setSortBy] = React.useState<SortMode>("nama");
  const [selectedTahun, setSelectedTahun] = React.useState<number | null>(null);
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Member Detail Sheet, Skip Mode, Quick 1-Tap Setor & Inline Note
  const [detailNama, setDetailNama] = React.useState<string | null>(null);
  const [skipMode, setSkipMode] = React.useState(false);
  const [draftSkipMulai, setDraftSkipMulai] = React.useState("");
  const [draftSkipMinggu, setDraftSkipMinggu] = React.useState<string[]>([]);
  const [quickSetorSenin, setQuickSetorSenin] = React.useState<string | null>(
    null,
  );
  const [savingNoteId, setSavingNoteId] = React.useState<number | null>(null);

  // Deposit Modal
  const [setorOpen, setSetorOpen] = React.useState(false);
  const [editingSetoran, setEditingSetoran] =
    React.useState<UangKasSetoranRow | null>(null);
  const [setorNamaLocked, setSetorNamaLocked] = React.useState(false);
  const [setorNamaSearch, setSetorNamaSearch] = React.useState("");
  const [setorForm, setSetorForm] = React.useState<SetorFormState>({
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
  const [settingTarifScope, setSettingTarifScope] =
    React.useState<TarifScope>("minggu_ini");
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
    queryKey: [
      "uang-kas",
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

  const membersLingkup = React.useMemo(
    () => (hanyaSaya ? membersAll.filter((o) => o.saya) : membersAll),
    [membersAll, hanyaSaya],
  );

  const setoranLingkup = React.useMemo(
    () =>
      hanyaSaya
        ? setoran.filter((r) => namaSayaList.has(normNama(r.nama)))
        : setoran,
    [setoran, hanyaSaya, namaSayaList],
  );

  const selfMember = React.useMemo(
    () => membersAll.find((o) => o.saya) || null,
    [membersAll],
  );

  // Overall Stats & Monthly Summary (mengikuti lingkup hanyaSaya vs semua)
  const stats = React.useMemo(
    () => computeUangKasStats(setoranLingkup, cfg, membersLingkup),
    [setoranLingkup, cfg, membersLingkup],
  );

  const perBulan = React.useMemo(
    () => computeUangKasPerBulan(setoranLingkup),
    [setoranLingkup],
  );

  const maxBulanVal = React.useMemo(
    () => Math.max(...perBulan.map((b) => b.total), 1),
    [perBulan],
  );

  // Filtered + Sorted list
  const filteredMembers = React.useMemo(() => {
    if (hanyaSaya) return membersLingkup;
    const query = normNama(q);
    const list = membersLingkup.filter((o) => {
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
  }, [hanyaSaya, membersLingkup, q, statusFilter, sortBy]);

  // Priority sidebar list
  const priorityMembers = React.useMemo(() => {
    if (stats.nunggakTotal > 0) {
      return membersLingkup
        .filter((o) => o.prog.tunggakanRp > 0)
        .sort(
          (a, b) =>
            b.prog.tunggakanRp - a.prog.tunggakanRp ||
            a.nama.localeCompare(b.nama, "id"),
        )
        .slice(0, 12);
    }
    return [...membersLingkup]
      .sort(
        (a, b) =>
          (b.saya ? 1 : 0) - (a.saya ? 1 : 0) ||
          b.prog.totalSetor - a.prog.totalSetor ||
          a.nama.localeCompare(b.nama, "id"),
      )
      .slice(0, 12);
  }, [membersLingkup, stats.nunggakTotal]);

  const hasFilters = Boolean(
    !hanyaSaya && (q.trim() || statusFilter !== "semua" || sortBy !== "nama"),
  );

  function toggleLingkup() {
    setHanyaSaya((prev) => !prev);
  }

  function resetFilters() {
    setQ("");
    setStatusFilter("semua");
    setSortBy("nama");
  }

  function handleToggleStatusFilter(next: Exclude<StatusFilter, "semua">) {
    setStatusFilter((prev) => (prev === next ? "semua" : next));
    setMobileTab("main");
  }

  // ============ DETAIL MODAL & SKIP MODE ============

  const detailMember = React.useMemo(() => {
    if (!detailNama) return null;
    return (
      membersAll.find((o) => normNama(o.nama) === normNama(detailNama)) || null
    );
  }, [detailNama, membersAll]);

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

  // ============ DEPOSIT MODAL ============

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

  // 1-Tap Auto Setor dari kalender mingguan (tanpa buka form)
  const quickSetorMutation = useMutation({
    mutationFn: async (params: {
      nama: string;
      nominal: number;
      senin: string;
    }) => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("uang-kas")) throw new Error("Tidak punya akses.");
      if (params.nominal <= 0) throw new Error("Nominal tidak valid.");
      setQuickSetorSenin(params.senin);
      await createUangKasSetoran({
        userId: user.id,
        nama: params.nama,
        tanggal: hariIniYmd(),
        nominal: params.nominal,
        catatan: "",
        angkatanId: angkatanAktif,
      });
      return params;
    },
    onSuccess: ({ nama, nominal }) => {
      void queryClient.invalidateQueries({ queryKey: ["uang-kas"] });
      void queryClient.invalidateQueries({ queryKey: ["kas"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "simpan_uang_kas",
        "Uang Kas",
        `setor cepat ${nama} ${formatRupiah(nominal)}`,
        user,
      );
      toast.success(
        `Setoran ${formatRupiah(nominal)} untuk ${nama} tersimpan!`,
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal mencatat setoran.");
    },
    onSettled: () => {
      setQuickSetorSenin(null);
    },
  });

  // Inline Edit Catatan transaksi langsung di baris Riwayat Setoran
  const saveNoteInlineMutation = useMutation({
    mutationFn: async (params: { row: UangKasSetoranRow; catatan: string }) => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("uang-kas")) throw new Error("Tidak punya akses.");
      setSavingNoteId(params.row.id);
      await updateUangKasSetoran({
        userId: user.id,
        id: params.row.id,
        nama: params.row.nama,
        tanggal: params.row.tanggal
          ? params.row.tanggal.slice(0, 10)
          : hariIniYmd(),
        nominal: Number(params.row.nominal) || 0,
        catatan: params.catatan,
      });
      return params;
    },
    onSuccess: ({ row, catatan }) => {
      void queryClient.invalidateQueries({ queryKey: ["uang-kas"] });
      void queryClient.invalidateQueries({ queryKey: ["kas"] });
      void aktivitasCatat(
        "simpan_uang_kas",
        "Uang Kas",
        `catatan ${row.nama}: ${catatan || "(kosong)"}`,
        user,
      );
      toast.success(
        catatan ? "Catatan transaksi disimpan!" : "Catatan transaksi dihapus.",
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan catatan.",
      );
    },
    onSettled: () => {
      setSavingNoteId(null);
    },
  });

  const setorDraft = useFormDraft({
    draftKey: user
      ? makeDraftKey(
          user.id,
          "uang-kas-setor",
          editingSetoran ? `edit:${editingSetoran.id}` : "create",
        )
      : null,
    active: setorOpen,
    data: setorForm,
    isDirty: (d) => {
      if (editingSetoran) {
        return (
          d.nama !== (editingSetoran.nama || "") ||
          d.tanggal !==
            (editingSetoran.tanggal
              ? editingSetoran.tanggal.slice(0, 10)
              : hariIniYmd()) ||
          d.nominalRaw !== formatRupiahInput(editingSetoran.nominal) ||
          d.catatan !== (editingSetoran.catatan || "")
        );
      }
      return Boolean(d.nama.trim() || d.nominalRaw.trim() || d.catatan.trim());
    },
    onRestoreData: (saved) => setSetorForm(saved),
  });

  function discardSetorDraft() {
    setorDraft.clearDraft();
    if (editingSetoran) {
      setSetorForm({
        nama: editingSetoran.nama || "",
        tanggal: editingSetoran.tanggal
          ? editingSetoran.tanggal.slice(0, 10)
          : hariIniYmd(),
        nominalRaw: formatRupiahInput(editingSetoran.nominal),
        catatan: editingSetoran.catatan || "",
      });
    } else {
      setSetorNamaLocked(false);
      setSetorForm({
        nama: "",
        tanggal: hariIniYmd(),
        nominalRaw: "",
        catatan: "",
      });
    }
    toast.info("Draft setoran dibuang.");
  }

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
      setorDraft.clearDraft();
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

  const settingDraftData = React.useMemo(
    () => ({
      nominalRaw: settingNominalRaw,
      tarifScope: settingTarifScope,
      mulai: settingMulai,
      catatan: settingCatatan,
      draftLibur,
    }),
    [
      settingNominalRaw,
      settingTarifScope,
      settingMulai,
      settingCatatan,
      draftLibur,
    ],
  );
  const settingDraft = useFormDraft({
    draftKey: user
      ? makeDraftKey(user.id, "uang-kas-setting", `ang:${angkatanAktif || 0}`)
      : null,
    active: settingOpen,
    data: settingDraftData,
    isDirty: (d) =>
      d.nominalRaw !== formatRupiahInput(cfg.nominal_mingguan || 2000) ||
      d.mulai !== cfg.tanggal_mulai ||
      d.catatan !== (cfg.catatan || "") ||
      JSON.stringify(d.draftLibur) !==
        JSON.stringify(
          (cfg.minggu_libur || []).map((x) => seninDari(x)).filter(Boolean),
        ),
    onRestoreData: (saved) => {
      if (typeof saved?.nominalRaw === "string") {
        setSettingNominalRaw(saved.nominalRaw);
      }
      if (saved?.tarifScope) setSettingTarifScope(saved.tarifScope);
      if (typeof saved?.mulai === "string" && setoran.length === 0) {
        setSettingMulai(saved.mulai);
      }
      if (typeof saved?.catatan === "string") setSettingCatatan(saved.catatan);
      if (Array.isArray(saved?.draftLibur)) setDraftLibur(saved.draftLibur);
    },
  });

  function discardSettingDraft() {
    settingDraft.clearDraft();
    const curTarif = cfg.nominal_mingguan || 2000;
    setSettingNominalRaw(formatRupiahInput(curTarif));
    setSettingTarifScope("minggu_ini");
    setSettingMulai(cfg.tanggal_mulai);
    setSettingCatatan(cfg.catatan || "");
    setDraftLibur(
      (cfg.minggu_libur || []).map((x) => seninDari(x)).filter(Boolean),
    );
    toast.info("Draft pengaturan kas dibuang.");
  }

  const saveSettingMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (!butuh("uang-kas")) throw new Error("Tidak punya akses.");

      const nom = parseRupiahInput(settingNominalRaw);
      if (nom <= 0) throw new Error("Tarif mingguan harus lebih dari 0.");
      // Jika sudah ada data setoran, tanggal mulai kas terkunci (read-only)
      const mulai =
        setoran.length > 0
          ? seninDari(cfg.tanggal_mulai)
          : seninDari(settingMulai);
      if (!mulai) throw new Error("Tanggal mulai wajib diisi.");

      const libur = [
        ...new Set(draftLibur.map(seninDari).filter(Boolean)),
      ].sort();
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
      settingDraft.clearDraft();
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
  const showLingkupToggle = !canManage && membersAll.length > 0;

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <OsisHero
        icon={Coins}
        iconTone="yellow"
        kicker="BENDAHARA OSIS"
        title="UANG KAS MINGGUAN"
        subtitle="Pengelolaan uang kas mingguan yang dilakukan secara otomatis, dengan mendahulukan pembayaran pada minggu yang belum terselesaikan serta terhubung langsung dengan buku kas keuangan."
      />

      <OsisFab
        actions={[
          {
            id: "catat-setoran",
            label: "Catat Setoran",
            icon: Plus,
            primary: true,
            hidden: !canManage,
            onClick: () => openSetorModal(),
          },
          {
            id: "atur-kas",
            label: "Atur Kas",
            icon: Sliders,
            hidden: !canManage,
            onClick: openSettingModal,
          },
          {
            id: "toggle-lingkup-uang-kas",
            label: hanyaSaya ? "Semua Pengurus" : "Hanya Milik Saya",
            icon: hanyaSaya ? Users : UserCheck,
            hidden: !showLingkupToggle,
            onClick: toggleLingkup,
          },
        ]}
      />

      {tahunList.length > 1 && activeTahun && (
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
            Periode Roster
          </span>
          <div className="w-36">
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
      <OsisWorkspace
        mainLabel="Progres Kas"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <UangKasSidebarSummary
          stats={stats}
          cfg={cfg}
          membersCount={membersLingkup.length}
          setoranCount={setoranLingkup.length}
          hanyaSaya={hanyaSaya}
          selfMember={selfMember}
          activeTahun={activeTahun}
          statusFilter={statusFilter}
          priorityMembers={priorityMembers}
          perBulan={perBulan}
          maxBulanVal={maxBulanVal}
          canManage={canManage}
          onToggleStatusFilter={handleToggleStatusFilter}
          onOpenSetting={openSettingModal}
          onOpenDetail={openDetail}
          onOpenSetor={openSetorModal}
        />

        <UangKasMembersPanel
          stats={stats}
          membersAllCount={membersAll.length}
          membersLingkupCount={membersLingkup.length}
          setoranCount={setoranLingkup.length}
          filteredMembers={filteredMembers}
          hanyaSaya={hanyaSaya}
          selfMember={selfMember}
          showLingkupToggle={showLingkupToggle}
          isLoading={isLoading}
          canManage={canManage}
          q={q}
          onChangeQ={setQ}
          statusFilter={statusFilter}
          onChangeStatusFilter={setStatusFilter}
          sortBy={sortBy}
          onChangeSortBy={setSortBy}
          hasFilters={hasFilters}
          onResetFilters={resetFilters}
          onToggleLingkup={toggleLingkup}
          onOpenDetail={openDetail}
          onOpenSetor={openSetorModal}
        />
      </OsisWorkspace>

      {/* Member Detail Sheet (OsisSheet bertipe form, 1-tap setor & inline edit catatan) */}
      <UangKasDetailDialog
        detailNama={detailNama}
        detailMember={detailMember}
        cfg={cfg}
        setoran={setoran}
        canManage={canManage}
        skipMode={skipMode}
        draftSkipMulai={draftSkipMulai}
        setDraftSkipMulai={setDraftSkipMulai}
        draftSkipMinggu={draftSkipMinggu}
        setDraftSkipMinggu={setDraftSkipMinggu}
        isSavingSkip={saveSkipMutation.isPending}
        quickSetorSenin={quickSetorSenin}
        savingNoteId={savingNoteId}
        onClose={() => {
          setDetailNama(null);
          setSkipMode(false);
        }}
        onEnterSkipMode={enterSkipMode}
        onCancelSkipMode={() => setSkipMode(false)}
        onToggleDraftSkipWeek={handleToggleDraftSkipWeek}
        onSaveSkip={() => saveSkipMutation.mutate()}
        onOpenSetor={openSetorModal}
        onQuickSetor={(nama, nominal, senin) => {
          if (!quickSetorMutation.isPending) {
            quickSetorMutation.mutate({ nama, nominal, senin });
          }
        }}
        onSaveNoteInline={async (row, catatan) => {
          await saveNoteInlineMutation.mutateAsync({ row, catatan });
        }}
        onRequestDeleteSetoran={setDeleteTarget}
      />

      {/* Deposit Bottom Sheet (with searchable picker + quick chips + live FIFO preview) */}
      <UangKasSetorSheet
        open={setorOpen}
        editingSetoran={editingSetoran}
        namaLocked={setorNamaLocked}
        onUnlockNama={() => setSetorNamaLocked(false)}
        namaSearch={setorNamaSearch}
        onChangeNamaSearch={setSetorNamaSearch}
        form={setorForm}
        setForm={setSetorForm}
        membersAll={membersAll}
        cfg={cfg}
        setoran={setoran}
        isSaving={saveSetorMutation.isPending}
        onClose={() => {
          setSetorOpen(false);
          setEditingSetoran(null);
        }}
        onSubmit={() => saveSetorMutation.mutate()}
        draftRestored={setorDraft.restored}
        draftSavedAt={setorDraft.savedAt}
        onDiscardDraft={discardSetorDraft}
      />

      {/* Settings Bottom Sheet */}
      <UangKasSettingSheet
        open={settingOpen}
        onOpenChange={setSettingOpen}
        cfg={cfg}
        setoranCount={setoran.length}
        initialTarif={settingInitialTarif}
        nominalRaw={settingNominalRaw}
        onChangeNominalRaw={setSettingNominalRaw}
        tarifScope={settingTarifScope}
        onChangeTarifScope={setSettingTarifScope}
        mulai={settingMulai}
        onChangeMulai={setSettingMulai}
        catatan={settingCatatan}
        onChangeCatatan={setSettingCatatan}
        draftLibur={draftLibur}
        setDraftLibur={setDraftLibur}
        customLiburDate={customLiburDate}
        onChangeCustomLiburDate={setCustomLiburDate}
        isSaving={saveSettingMutation.isPending}
        onSubmit={() => saveSettingMutation.mutate()}
        draftRestored={settingDraft.restored}
        draftSavedAt={settingDraft.savedAt}
        onDiscardDraft={discardSettingDraft}
      />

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
