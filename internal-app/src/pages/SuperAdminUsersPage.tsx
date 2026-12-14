import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, SlidersHorizontal, UserCog, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { fetchSekbidList } from "@/api/kalender";
import {
  PERMISSION_DEFS,
  buildUserSimulasiState,
  deleteMasterAngkatan,
  deleteOsisUser,
  fetchJabatanAksesMap,
  fetchMasterAngkatan,
  fetchPeriodeList,
  fetchSuperAdminUsers,
  saveJabatanAkses,
  saveMasterAngkatan,
  saveOsisUser,
  saveUserAkses,
  translateAdminError,
  type MasterAngkatanRow,
  type PermissionDef,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { DEFAULT_JABATAN_AKSES_MAP, getJabatanAkses } from "@/types/auth";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { JabatanAksesSheet } from "@/components/superadmin/users/JabatanAksesSheet";
import { MasterAngkatanSheet } from "@/components/superadmin/users/MasterAngkatanSheet";
import { UserAksesSheet } from "@/components/superadmin/users/UserAksesSheet";
import { UserFormSheet } from "@/components/superadmin/users/UserFormSheet";
import { UsersRosterPanel } from "@/components/superadmin/users/UsersRosterPanel";
import { UsersSidebarSummary } from "@/components/superadmin/users/UsersSidebarSummary";
import {
  ROLE_FILTER_OPTIONS,
  STATUS_FILTER_OPTIONS,
  computeCountByAngkatan,
  computeUserStats,
  filterSuperAdminUsers,
  groupUsersByAngkatan,
  type AngkatanFormState,
  type RoleFilter,
  type StatusFilter,
  type UserFormState,
} from "@/components/superadmin/users/superadmin-users-helpers";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function SuperAdminUsersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, userAsli, angkatanAktif, refreshAuth, setSimulasi } = useAuth();
  const [impersonatingId, setImpersonatingId] = React.useState<number | null>(
    null,
  );

  const [filterQ, setFilterQ] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [filterAng, setFilterAng] = React.useState<string>("");
  const [filterRole, setFilterRole] = React.useState<RoleFilter>("semua");
  const [filterStatus, setFilterStatus] = React.useState<StatusFilter>("semua");

  // Sheet Tambah/Edit Akun
  const [userSheetOpen, setUserSheetOpen] = React.useState(false);
  const [editingUser, setEditingUser] =
    React.useState<SuperAdminUserRow | null>(null);
  const [showPw, setShowPw] = React.useState(false);
  const [userForm, setUserForm] = React.useState<UserFormState>({
    username: "",
    nama: "",
    jabatan: "",
    angkatan_id: "-1",
    password: "",
  });

  // Sheet Atur Akses
  const [aksesTargetId, setAksesTargetId] = React.useState<number | null>(null);
  const [aksesSet, setAksesSet] = React.useState<Set<string>>(new Set());
  const [aksesSuper, setAksesSuper] = React.useState(false);

  // Sheet Akses Otomatis per Sekbid / BPH
  const [jabatanSheetOpen, setJabatanSheetOpen] = React.useState(false);
  const [jabatanSheetInitial, setJabatanSheetInitial] = React.useState("");

  // Sheet Master Angkatan
  const [angSheetOpen, setAngSheetOpen] = React.useState(false);
  const [editingAng, setEditingAng] =
    React.useState<MasterAngkatanRow | null>(null);
  const [angForm, setAngForm] = React.useState<AngkatanFormState>({
    kode: "",
    nama: "",
    urutan: "1",
    tahun: "",
    aktif: "1",
  });

  // Konfirmasi hapus
  const [deleteUserTarget, setDeleteUserTarget] =
    React.useState<SuperAdminUserRow | null>(null);
  const [deleteAngTarget, setDeleteAngTarget] =
    React.useState<MasterAngkatanRow | null>(null);

  async function handleImpersonate(item: SuperAdminUserRow) {
    if (impersonatingId !== null) return;
    if (item.id === (userAsli?.id ?? user?.id)) {
      toast.info("Itu akun Super Admin kamu sendiri.");
      return;
    }
    setImpersonatingId(item.id);
    try {
      const nextSim = await buildUserSimulasiState(item, jabatanRules);
      setSimulasi(nextSim);
      toast.success(`Masuk Mode Uji sebagai ${item.nama || item.username}.`);
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal masuk Mode Uji.",
      );
    } finally {
      setImpersonatingId(null);
    }
  }

  const usersQuery = useQuery({
    queryKey: ["superadmin", "users", user?.id],
    queryFn: () => fetchSuperAdminUsers(user!.id),
    enabled: Boolean(user?.id),
  });

  const angkatanQuery = useQuery({
    queryKey: ["superadmin", "angkatan"],
    queryFn: fetchMasterAngkatan,
  });

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: fetchSekbidList,
  });

  const periodeQuery = useQuery({
    queryKey: ["superadmin", "periode"],
    queryFn: fetchPeriodeList,
  });

  const jabatanAksesQuery = useQuery({
    queryKey: ["superadmin", "jabatan-akses"],
    queryFn: fetchJabatanAksesMap,
    enabled: Boolean(user?.id),
  });

  const allUsers = usersQuery.data || [];
  const angkatanList = angkatanQuery.data || [];
  const sekbidList = sekbidQuery.data || [];
  const periodeList = periodeQuery.data || [];
  const jabatanRules = jabatanAksesQuery.data || DEFAULT_JABATAN_AKSES_MAP;

  // Statistik ringkas
  const stats = React.useMemo(
    () => computeUserStats(allUsers, jabatanRules),
    [allUsers, jabatanRules],
  );

  // Hitung jumlah akun per angkatan untuk rail kanan
  const countByAng = React.useMemo(
    () => computeCountByAngkatan(allUsers),
    [allUsers],
  );

  // Filter daftar pengguna
  const qNorm = filterQ.trim().toLowerCase();
  const visibleUsers = React.useMemo(
    () =>
      filterSuperAdminUsers(
        allUsers,
        {
          filterAng,
          filterRole,
          filterStatus,
          qNorm,
        },
        jabatanRules,
      ),
    [allUsers, filterAng, filterRole, filterStatus, qNorm, jabatanRules],
  );

  // Kelompokkan roster per angkatan (angka terbesar di atas, tanpa angkatan di bawah)
  const groupedUsers = React.useMemo(
    () => groupUsersByAngkatan(visibleUsers),
    [visibleUsers],
  );

  const activeFilterCount =
    (filterAng ? 1 : 0) +
    (filterRole !== "semua" ? 1 : 0) +
    (filterStatus !== "semua" ? 1 : 0);

  function resetFilters() {
    setFilterQ("");
    setFilterAng("");
    setFilterRole("semua");
    setFilterStatus("semua");
  }

  // Target sheet akses aktif + indeks untuk navigasi panah
  const aksesTarget = React.useMemo(
    () => allUsers.find((u) => u.id === aksesTargetId) || null,
    [allUsers, aksesTargetId],
  );
  const aksesNavIdx = React.useMemo(
    () => visibleUsers.findIndex((u) => u.id === aksesTargetId),
    [visibleUsers, aksesTargetId],
  );

  function openAksesSheet(target: SuperAdminUserRow) {
    setAksesTargetId(target.id);
    setAksesSet(new Set(target.halaman));
    setAksesSuper(Boolean(target.is_super));
  }

  const stepAksesTarget = React.useCallback(
    (delta: number) => {
      if (visibleUsers.length < 2 || aksesTargetId === null) return;
      const cur = visibleUsers.findIndex((u) => u.id === aksesTargetId);
      const next =
        visibleUsers[
          (Math.max(0, cur) + delta + visibleUsers.length) % visibleUsers.length
        ];
      if (next) openAksesSheet(next);
    },
    [visibleUsers, aksesTargetId],
  );

  const aksesDirty = React.useMemo(() => {
    if (!aksesTarget) return false;
    if (aksesSuper !== aksesTarget.is_super) return true;
    if (aksesSet.size !== aksesTarget.halaman.length) return true;
    for (const k of aksesTarget.halaman) {
      if (!aksesSet.has(k)) return true;
    }
    return false;
  }, [aksesTarget, aksesSet, aksesSuper]);

  function openUserCreate() {
    setEditingUser(null);
    setShowPw(false);
    const defaultAng =
      Number(filterAng) > 0
        ? filterAng
        : angkatanAktif
          ? String(angkatanAktif)
          : "-1";
    setUserForm({
      username: "",
      nama: "",
      jabatan: "",
      angkatan_id: defaultAng,
      password: "",
    });
    setUserSheetOpen(true);
  }

  function openUserEdit(item: SuperAdminUserRow) {
    setEditingUser(item);
    setShowPw(false);
    let defAng = "-1";
    if (item.angkatan_id) {
      defAng = String(item.angkatan_id);
    } else if (item.angkatan && item.angkatan.toUpperCase() !== "PEMBINA") {
      const hit = angkatanList.find(
        (a) => a.nama.trim().toUpperCase() === item.angkatan.trim().toUpperCase(),
      );
      if (hit) defAng = String(hit.id);
    }
    setUserForm({
      username: item.username || "",
      nama: item.nama || "",
      jabatan: item.jabatan || "",
      angkatan_id: defAng,
      password: "",
    });
    setUserSheetOpen(true);
  }

  function openAngCreate() {
    setEditingAng(null);
    setAngForm({
      kode: "",
      nama: "",
      urutan: String(angkatanList.length + 1),
      tahun: "",
      aktif: "1",
    });
    setAngSheetOpen(true);
  }

  function openAngEdit(item: MasterAngkatanRow) {
    setEditingAng(item);
    setAngForm({
      kode: item.kode || "",
      nama: item.nama || "",
      urutan: String(item.urutan ?? 0),
      tahun: item.tahun ? String(item.tahun) : "",
      aktif: item.aktif === false ? "0" : "1",
    });
    setAngSheetOpen(true);
  }

  // Form persistence: UserFormSheet (JANGAN simpan password!)
  const userDraftKey = React.useMemo(
    () =>
      makeDraftKey(
        user?.id,
        "superadmin-user",
        editingUser ? `edit:${editingUser.id}` : "create",
      ),
    [user?.id, editingUser],
  );

  const userDraftData = React.useMemo(
    () => ({
      username: userForm.username,
      nama: userForm.nama,
      jabatan: userForm.jabatan,
      angkatan_id: userForm.angkatan_id,
    }),
    [userForm.username, userForm.nama, userForm.jabatan, userForm.angkatan_id],
  );

  const {
    restored: userDraftRestored,
    savedAt: userDraftSavedAt,
    clearDraft: clearUserDraft,
  } = useFormDraft({
    draftKey: userDraftKey,
    active: userSheetOpen,
    data: userDraftData,
    isDirty: (d) =>
      Boolean(
        editingUser ||
          d.username.trim() ||
          d.nama.trim() ||
          d.jabatan.trim(),
      ),
    onRestoreData: (saved) => {
      setUserForm((prev) => ({
        ...prev,
        username: typeof saved.username === "string" ? saved.username : prev.username,
        nama: typeof saved.nama === "string" ? saved.nama : prev.nama,
        jabatan: typeof saved.jabatan === "string" ? saved.jabatan : prev.jabatan,
        angkatan_id:
          typeof saved.angkatan_id === "string"
            ? saved.angkatan_id
            : prev.angkatan_id,
        password: "",
      }));
    },
  });

  function handleDiscardUserDraft() {
    clearUserDraft();
    setShowPw(false);
    if (editingUser) {
      let defAng = "-1";
      if (editingUser.angkatan_id) {
        defAng = String(editingUser.angkatan_id);
      } else if (
        editingUser.angkatan &&
        editingUser.angkatan.toUpperCase() !== "PEMBINA"
      ) {
        const hit = angkatanList.find(
          (a) =>
            a.nama.trim().toUpperCase() ===
            editingUser.angkatan.trim().toUpperCase(),
        );
        if (hit) defAng = String(hit.id);
      }
      setUserForm({
        username: editingUser.username || "",
        nama: editingUser.nama || "",
        jabatan: editingUser.jabatan || "",
        angkatan_id: defAng,
        password: "",
      });
    } else {
      const defaultAng =
        Number(filterAng) > 0
          ? filterAng
          : angkatanAktif
            ? String(angkatanAktif)
            : "-1";
      setUserForm({
        username: "",
        nama: "",
        jabatan: "",
        angkatan_id: defaultAng,
        password: "",
      });
    }
    toast.info("Draft form akun dibuang.");
  }

  // Form persistence: MasterAngkatanSheet
  const angDraftKey = React.useMemo(
    () =>
      makeDraftKey(
        user?.id,
        "superadmin-angkatan",
        editingAng ? `edit:${editingAng.id}` : "create",
      ),
    [user?.id, editingAng],
  );

  const {
    restored: angDraftRestored,
    savedAt: angDraftSavedAt,
    clearDraft: clearAngDraft,
  } = useFormDraft({
    draftKey: angDraftKey,
    active: angSheetOpen,
    data: angForm,
    isDirty: (d) =>
      Boolean(editingAng || d.kode.trim() || d.nama.trim() || d.tahun.trim()),
    onRestoreData: (saved) => {
      setAngForm((prev) => ({ ...prev, ...saved }));
    },
  });

  function handleDiscardAngDraft() {
    clearAngDraft();
    if (editingAng) {
      setAngForm({
        kode: editingAng.kode || "",
        nama: editingAng.nama || "",
        urutan: String(editingAng.urutan ?? 0),
        tahun: editingAng.tahun ? String(editingAng.tahun) : "",
        aktif: editingAng.aktif === false ? "0" : "1",
      });
    } else {
      setAngForm({
        kode: "",
        nama: "",
        urutan: String(angkatanList.length + 1),
        tahun: "",
        aktif: "1",
      });
    }
    toast.info("Draft master angkatan dibuang.");
  }

  // Mutations
  const saveUserMut = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      const username = userForm.username.trim();
      const nama = userForm.nama.trim();
      const jabatan = userForm.jabatan.trim();
      const pwRaw = userForm.password;
      const canSetPw = !editingUser || !editingUser.tertaut;

      if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
        throw new Error(
          "Username 3-30 karakter: huruf, angka, titik, _ atau -.",
        );
      }
      if (!nama) throw new Error("Nama lengkap wajib diisi.");
      if (sekbidList.length > 0 && !jabatan) {
        throw new Error("Pilih jabatan / seksi bidang dulu.");
      }
      if (canSetPw && pwRaw && pwRaw.length < 6) {
        throw new Error("Password minimal 6 karakter (atau kosongkan).");
      }
      if (canSetPw && pwRaw.length > 100) {
        throw new Error("Password maksimal 100 karakter.");
      }

      let angkatanId: number | null = null;
      let angkatanLabel = "PEMBINA";
      if (userForm.angkatan_id && userForm.angkatan_id !== "-1") {
        angkatanId = Number(userForm.angkatan_id);
        const hit = angkatanList.find((a) => a.id === angkatanId);
        angkatanLabel = hit ? hit.nama : "";
      }

      return saveOsisUser({
        adminId: user.id,
        id: editingUser?.id ?? null,
        username,
        nama,
        jabatan,
        angkatan: angkatanLabel,
        angkatanId,
        password: !canSetPw || !pwRaw ? null : pwRaw,
      });
    },
    onSuccess: async () => {
      void aktivitasCatat(
        editingUser ? "ubah_akun" : "tambah_akun",
        "Akun & Akses",
        userForm.username.trim(),
        user,
      );
      await queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
      if (editingUser && editingUser.id === user?.id) {
        void refreshAuth();
      }
      toast.success(
        editingUser
          ? "Data akun diperbarui."
          : "Akun pengurus dibuat! Berikan username & password awal ke ybs.",
      );
      clearUserDraft();
      setUserSheetOpen(false);
    },
    onError: (err) => {
      toast.error(translateAdminError(err));
    },
  });

  const deleteUserMut = useMutation({
    mutationFn: async (target: SuperAdminUserRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (target.id === user.id) {
        throw new Error("Tidak bisa menghapus akun sendiri.");
      }
      await deleteOsisUser(user.id, target.id);
      return target;
    },
    onSuccess: async (target) => {
      void aktivitasCatat("hapus_akun", "Akun & Akses", target.username, user);
      await queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
      if (aksesTargetId === target.id) setAksesTargetId(null);
      setDeleteUserTarget(null);
      toast.success(`Akun @${target.username} dihapus.`);
    },
    onError: (err) => {
      toast.error(translateAdminError(err));
    },
  });

  const saveAksesMut = useMutation({
    mutationFn: async () => {
      if (!user || !aksesTarget) throw new Error("Target akun tidak ditemukan.");
      await saveUserAkses({
        adminId: user.id,
        targetId: aksesTarget.id,
        halaman: [...aksesSet],
        prevSuper: aksesTarget.is_super,
        nextSuper: aksesSuper,
      });
      return aksesTarget;
    },
    onSuccess: async (target) => {
      void aktivitasCatat(
        "ubah_akses",
        "Akun & Akses",
        `${target.username} (${aksesSet.size} modul${aksesSuper ? ", super" : ""})`,
        user,
      );
      await queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
      if (target.id === user?.id) {
        void refreshAuth();
      }
      toast.success(`Hak akses ${target.nama} disimpan.`);
      setAksesTargetId(null);
    },
    onError: (err) => {
      toast.error(translateAdminError(err));
    },
  });

  const saveAngMut = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      const kode = angForm.kode.trim().toUpperCase();
      const nama = angForm.nama.trim();
      if (!/^[A-Z0-9_-]{2,40}$/.test(kode)) {
        throw new Error("Kode 2-40 karakter huruf kapital, angka, _ atau -.");
      }
      if (!nama) throw new Error("Nama angkatan wajib diisi.");
      await saveMasterAngkatan({
        adminId: user.id,
        id: editingAng?.id ?? null,
        kode,
        nama,
        urutan: parseInt(angForm.urutan, 10) || 0,
        tahun: angForm.tahun ? parseInt(angForm.tahun, 10) : null,
        aktif: angForm.aktif !== "0",
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["superadmin", "angkatan"] }),
        queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] }),
      ]);
      void refreshAuth();
      toast.success(
        editingAng ? "Angkatan diperbarui." : "Master angkatan ditambahkan.",
      );
      clearAngDraft();
      setAngSheetOpen(false);
    },
    onError: (err) => {
      toast.error(translateAdminError(err));
    },
  });

  const deleteAngMut = useMutation({
    mutationFn: async (item: MasterAngkatanRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteMasterAngkatan(user.id, item.id);
      return item;
    },
    onSuccess: async (item) => {
      if (filterAng === String(item.id)) setFilterAng("");
      await queryClient.invalidateQueries({
        queryKey: ["superadmin", "angkatan"],
      });
      void refreshAuth();
      setDeleteAngTarget(null);
      toast.success(`Angkatan ${item.nama} dihapus.`);
    },
    onError: (err) => {
      toast.error(translateAdminError(err));
    },
  });

  // Opsi dropdown jabatan dari tabel sekbid
  const jabatanOptions = React.useMemo(() => {
    const opts = [
      { value: "", label: "— Pilih jabatan / sekbid —" },
      ...sekbidList.map((s) => ({
        value: s.nama,
        label: s.kategori ? `${s.kategori} · ${s.nama}` : s.nama,
      })),
    ];
    const cur = editingUser?.jabatan?.trim();
    if (cur && !opts.some((o) => o.value === cur)) {
      opts.push({ value: cur, label: `${cur} (di luar daftar sekbid)` });
    }
    return opts;
  }, [sekbidList, editingUser]);

  const angkatanFilterOptions = React.useMemo(
    () => [
      { value: "", label: "Semua Angkatan" },
      { value: "-1", label: "Pembina / Lintas Angkatan" },
      ...angkatanList.map((a) => ({
        value: String(a.id),
        label: a.aktif === false ? `${a.nama} (Arsip)` : a.nama,
      })),
    ],
    [angkatanList],
  );

  const angkatanFormOptions = React.useMemo(
    () => [
      { value: "-1", label: "PEMBINA (Lintas Angkatan)" },
      ...angkatanList.map((a) => ({
        value: String(a.id),
        label: a.aktif === false ? `${a.nama} (Arsip)` : a.nama,
      })),
    ],
    [angkatanList],
  );

  const saveJabatanAksesMut = useMutation({
    mutationFn: async (params: {
      jabatan: string;
      label: string;
      halaman: string[];
    }) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await saveJabatanAkses({
        adminId: user.id,
        jabatan: params.jabatan,
        halaman: params.halaman,
      });
      return params;
    },
    onSuccess: async (params) => {
      void aktivitasCatat(
        "ubah_akses_sekbid",
        "Akun & Akses",
        `${params.label} (${params.halaman.length} modul)`,
        user,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["superadmin", "jabatan-akses"],
        }),
        queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] }),
      ]);
      void refreshAuth();
      toast.success(
        `Akses otomatis ${params.label} disimpan (${params.halaman.length} modul).`,
      );
    },
    onError: (err) => {
      toast.error(translateAdminError(err));
    },
  });

  function openJabatanEditor(key?: string) {
    setAksesTargetId(null);
    setJabatanSheetInitial(key || "");
    setJabatanSheetOpen(true);
  }

  const aksesAutoSet = React.useMemo(
    () =>
      new Set(
        getJabatanAkses(
          aksesTarget?.jabatan,
          aksesTarget?.sekbid_nama,
          jabatanRules,
        ),
      ),
    [aksesTarget?.jabatan, aksesTarget?.sekbid_nama, jabatanRules],
  );

  function togglePerm(key: string) {
    if (aksesSuper || aksesAutoSet.has(key)) return;
    setAksesSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleGroupPerms(groupId: PermissionDef["group"]) {
    if (aksesSuper) return;
    const keys = PERMISSION_DEFS.filter(
      (p) => p.group === groupId && !aksesAutoSet.has(p.key),
    ).map((p) => p.key);
    if (keys.length === 0) return;
    setAksesSet((prev) => {
      const allOn = keys.every((k) => prev.has(k));
      const next = new Set(prev);
      for (const k of keys) {
        if (allOn) next.delete(k);
        else next.add(k);
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {/* Universal Top-Nav Search & Filter Drawer */}
      <OsisSearchBar
        value={filterQ}
        onChange={setFilterQ}
        placeholder="Cari nama, @username, jabatan, sekbid, atau modul..."
        filterTitle="Filter Akun & Akses"
        activeFilterCount={activeFilterCount}
        showReset={activeFilterCount > 0 || Boolean(qNorm)}
        onReset={resetFilters}
      >
        <div className="osis-sb-field grow">
          <label>Angkatan</label>
          <OsisDropdown
            value={filterAng}
            onChange={setFilterAng}
            options={angkatanFilterOptions}
          />
        </div>
        <div className="osis-sb-field grow">
          <label>Peran &amp; Akses</label>
          <OsisDropdown
            value={filterRole}
            onChange={(v) => setFilterRole(v as RoleFilter)}
            options={ROLE_FILTER_OPTIONS}
          />
        </div>
        <div className="osis-sb-field grow">
          <label>Status Login</label>
          <OsisDropdown
            value={filterStatus}
            onChange={(v) => setFilterStatus(v as StatusFilter)}
            options={STATUS_FILTER_OPTIONS}
          />
        </div>
      </OsisSearchBar>

      {/* Hero */}
      <OsisHero
        icon={UserCog}
        iconTone="red"
        kicker="SUPER ADMIN · KENDALI PENGGUNA"
        title="Akun & Akses Pengurus"
        subtitle="Satu tempat untuk kelola akun login pengurus, atur hak akses per halaman dengan preset role cepat, dan kelola master angkatan."
      />

      {/* Smart FAB Speed-Dial: Tambah Akun, Akses per Sekbid & Tambah Angkatan */}
      <OsisFab
        actions={[
          {
            id: "tambah-akun",
            label: "Tambah Akun",
            icon: UserPlus,
            onClick: openUserCreate,
            primary: true,
          },
          {
            id: "akses-sekbid",
            label: "Akses per Sekbid",
            icon: SlidersHorizontal,
            onClick: () => openJabatanEditor(),
          },
          {
            id: "tambah-angkatan",
            label: "Tambah Angkatan",
            icon: Layers,
            onClick: openAngCreate,
          },
        ]}
      />

      {/* Split Workspace 70/30 */}
      <OsisWorkspace
        mainLabel="Daftar Akun"
        sideLabel="Ringkasan"
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        {/* SIDEBAR KANAN 30% (di atas pada mobile) */}
        <UsersSidebarSummary
          stats={stats}
          totalUsers={allUsers.length}
          usersLoading={usersQuery.isLoading}
          angkatanList={angkatanList}
          angkatanLoading={angkatanQuery.isLoading}
          sekbidList={sekbidList}
          jabatanRules={jabatanRules}
          countByAng={countByAng}
          filterAng={filterAng}
          onSelectAng={(value) => {
            setFilterAng(value);
            setMobileTab("main");
          }}
          onOpenJabatanEditor={openJabatanEditor}
          onCreateAng={openAngCreate}
          onEditAng={openAngEdit}
          onDeleteAng={setDeleteAngTarget}
        />

        {/* AREA UTAMA KIRI 70% */}
        <UsersRosterPanel
          allUsersCount={allUsers.length}
          visibleUsersCount={visibleUsers.length}
          stats={stats}
          filterRole={filterRole}
          onFilterRoleChange={setFilterRole}
          isLoading={usersQuery.isLoading}
          isError={usersQuery.isError}
          error={usersQuery.error}
          onRetry={() => void usersQuery.refetch()}
          groupedUsers={groupedUsers}
          jabatanRules={jabatanRules}
          currentUserId={user?.id}
          impersonatingId={impersonatingId}
          onResetFilters={resetFilters}
          onCreateUser={openUserCreate}
          onOpenAkses={openAksesSheet}
          onImpersonate={(item) => void handleImpersonate(item)}
          onEditUser={openUserEdit}
          onDeleteUser={setDeleteUserTarget}
        />
      </OsisWorkspace>

      {/* SHEET 1: SMART MATRIX ATUR AKSES */}
      <UserAksesSheet
        target={aksesTarget}
        currentUserId={user?.id}
        visibleCount={visibleUsers.length}
        navIdx={aksesNavIdx}
        aksesSet={aksesSet}
        aksesSuper={aksesSuper}
        jabatanRules={jabatanRules}
        dirty={aksesDirty}
        isPending={saveAksesMut.isPending}
        onClose={() => setAksesTargetId(null)}
        onStepTarget={stepAksesTarget}
        onAksesSuperChange={setAksesSuper}
        onSetAksesSet={setAksesSet}
        onTogglePerm={togglePerm}
        onToggleGroupPerms={toggleGroupPerms}
        onOpenJabatanEditor={openJabatanEditor}
        onSave={() => saveAksesMut.mutate()}
      />

      {/* SHEET 1B: ATUR AKSES OTOMATIS PER SEKBID / BPH */}
      <JabatanAksesSheet
        open={jabatanSheetOpen}
        initialKey={jabatanSheetInitial}
        sekbidList={sekbidList}
        allUsers={allUsers}
        jabatanRules={jabatanRules}
        isPending={saveJabatanAksesMut.isPending}
        onClose={() => setJabatanSheetOpen(false)}
        onSave={(params) => saveJabatanAksesMut.mutate(params)}
      />

      {/* SHEET 2: TAMBAH / EDIT AKUN OSIS */}
      <UserFormSheet
        open={userSheetOpen}
        editingUser={editingUser}
        form={userForm}
        onFormChange={setUserForm}
        showPw={showPw}
        onShowPwChange={setShowPw}
        hasSekbidOptions={sekbidList.length > 0}
        jabatanOptions={jabatanOptions}
        angkatanFormOptions={angkatanFormOptions}
        isPending={saveUserMut.isPending}
        onClose={() => setUserSheetOpen(false)}
        onSave={() => saveUserMut.mutate()}
        draftBanner={
          <FormDraftBanner
            visible={userDraftRestored}
            savedAt={userDraftSavedAt}
            onDiscard={handleDiscardUserDraft}
          />
        }
      />

      {/* SHEET 3: TAMBAH / EDIT MASTER ANGKATAN */}
      <MasterAngkatanSheet
        open={angSheetOpen}
        editingAng={editingAng}
        form={angForm}
        onFormChange={setAngForm}
        periodeList={periodeList}
        isPending={saveAngMut.isPending}
        onClose={() => setAngSheetOpen(false)}
        onSave={() => saveAngMut.mutate()}
        draftBanner={
          <FormDraftBanner
            visible={angDraftRestored}
            savedAt={angDraftSavedAt}
            onDiscard={handleDiscardAngDraft}
          />
        }
      />

      {/* Confirm Delete User */}
      <ConfirmDialog
        open={Boolean(deleteUserTarget)}
        onOpenChange={(o) => !o && setDeleteUserTarget(null)}
        title={`Hapus akun @${deleteUserTarget?.username || ""}?`}
        description={`Akun "${deleteUserTarget?.nama || ""}" beserta seluruh hak akses halaman & status super akan dihapus. Akun Supabase Auth dibiarkan sehingga ybs otomatis logout saat membuka aplikasi.`}
        confirmLabel="Ya, Hapus Akun"
        loading={deleteUserMut.isPending}
        onConfirm={() => {
          if (deleteUserTarget) deleteUserMut.mutate(deleteUserTarget);
        }}
      />

      {/* Confirm Delete Angkatan */}
      <ConfirmDialog
        open={Boolean(deleteAngTarget)}
        onOpenChange={(o) => !o && setDeleteAngTarget(null)}
        title={`Hapus angkatan "${deleteAngTarget?.nama || ""}"?`}
        description="Master angkatan hanya bisa dihapus bila belum ada akun atau data kegiatan di dalamnya."
        confirmLabel="Ya, Hapus Angkatan"
        loading={deleteAngMut.isPending}
        onConfirm={() => {
          if (deleteAngTarget) deleteAngMut.mutate(deleteAngTarget);
        }}
      />
    </div>
  );
}
