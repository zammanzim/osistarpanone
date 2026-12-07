import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dices,
  Eye,
  EyeOff,
  FolderOpen,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchSekbidList } from "@/api/kalender";
import {
  PERMISSION_DEFS,
  ROLE_PRESETS,
  buildUserSimulasiState,
  deleteMasterAngkatan,
  deleteOsisUser,
  fetchMasterAngkatan,
  fetchPeriodeList,
  fetchSuperAdminUsers,
  saveMasterAngkatan,
  saveOsisUser,
  saveUserAkses,
  translateAdminError,
  type MasterAngkatanRow,
  type PermissionDef,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { cn } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisHero,
  OsisPanel,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const PERM_GROUPS: Array<{
  id: PermissionDef["group"];
  label: string;
  tone: string;
}> = [
  { id: "inti", label: "Inti & Umum", tone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]" },
  { id: "sekretaris", label: "Sekretaris", tone: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]" },
  { id: "bendahara", label: "Bendahara", tone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]" },
  { id: "web", label: "Edit Beranda Publik", tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]" },
];

const PERM_LABEL_MAP = new Map(PERMISSION_DEFS.map((p) => [p.key, p.label]));

type RoleFilter = "semua" | "super" | "berakses" | "standar";
type StatusFilter = "semua" | "tertaut" | "siap_klaim" | "tanpa_pw";

function initialOf(nama: string): string {
  const parts = String(nama || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "?").toUpperCase();
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "Osis";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function angkatanRank(label: string): number | null {
  const m = String(label || "").match(/\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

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
  const [editingUser, setEditingUser] = React.useState<SuperAdminUserRow | null>(null);
  const [showPw, setShowPw] = React.useState(false);
  const [userForm, setUserForm] = React.useState({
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

  // Sheet Master Angkatan
  const [angSheetOpen, setAngSheetOpen] = React.useState(false);
  const [editingAng, setEditingAng] = React.useState<MasterAngkatanRow | null>(null);
  const [angForm, setAngForm] = React.useState({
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
      const nextSim = await buildUserSimulasiState(item);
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

  const allUsers = usersQuery.data || [];
  const angkatanList = angkatanQuery.data || [];
  const sekbidList = sekbidQuery.data || [];
  const periodeList = periodeQuery.data || [];

  // Statistik ringkas
  const stats = React.useMemo(() => {
    const total = allUsers.length;
    const superCount = allUsers.filter((u) => u.is_super).length;
    const linkedCount = allUsers.filter((u) => u.tertaut).length;
    const aksesCount = allUsers.filter(
      (u) => u.is_super || u.halaman.length > 0,
    ).length;
    return { total, superCount, linkedCount, aksesCount };
  }, [allUsers]);

  // Hitung jumlah akun per angkatan untuk rail kanan
  const countByAng = React.useMemo(() => {
    const map = new Map<string, number>();
    let pembina = 0;
    for (const u of allUsers) {
      if (!u.angkatan_id) pembina++;
      else {
        const k = String(u.angkatan_id);
        map.set(k, (map.get(k) || 0) + 1);
      }
    }
    return { map, pembina };
  }, [allUsers]);

  // Filter daftar pengguna
  const qNorm = filterQ.trim().toLowerCase();
  const visibleUsers = React.useMemo(() => {
    return allUsers.filter((u) => {
      if (filterAng === "-1" && u.angkatan_id) return false;
      if (Number(filterAng) > 0 && Number(u.angkatan_id) !== Number(filterAng)) {
        return false;
      }
      if (filterRole === "super" && !u.is_super) return false;
      if (
        filterRole === "berakses" &&
        !(u.is_super || u.halaman.length > 0)
      ) {
        return false;
      }
      if (filterRole === "standar" && (u.is_super || u.halaman.length > 0)) {
        return false;
      }
      if (filterStatus === "tertaut" && !u.tertaut) return false;
      if (filterStatus === "siap_klaim" && (!u.siap_klaim || u.tertaut)) {
        return false;
      }
      if (filterStatus === "tanpa_pw" && (u.tertaut || u.siap_klaim)) {
        return false;
      }
      if (!qNorm) return true;
      const permLabels = u.halaman
        .map((k) => PERM_LABEL_MAP.get(k) || k)
        .join(" ");
      return [
        u.nama,
        u.username,
        u.jabatan,
        u.sekbid_nama,
        u.angkatan,
        permLabels,
      ].some((v) => String(v || "").toLowerCase().includes(qNorm));
    });
  }, [allUsers, filterAng, filterRole, filterStatus, qNorm]);

  // Kelompokkan roster per angkatan (angka terbesar di atas, tanpa angkatan di bawah)
  const groupedUsers = React.useMemo(() => {
    const grup = new Map<string, SuperAdminUserRow[]>();
    for (const u of visibleUsers) {
      const k = String(u.angkatan || "").trim();
      const arr = grup.get(k) || [];
      arr.push(u);
      grup.set(k, arr);
    }
    const keys = [...grup.keys()].sort((a, b) => {
      if (!a && b) return 1;
      if (!b && a) return -1;
      if (a.toUpperCase() === "PEMBINA" && b.toUpperCase() !== "PEMBINA") {
        return 1;
      }
      if (b.toUpperCase() === "PEMBINA" && a.toUpperCase() !== "PEMBINA") {
        return -1;
      }
      const na = angkatanRank(a);
      const nb = angkatanRank(b);
      if (na !== null && nb !== null && na !== nb) return nb - na;
      return a.localeCompare(b, "id");
    });
    return keys.map((key) => ({
      key,
      label: key || "Pembina / Tanpa Angkatan",
      items: grup.get(key) || [],
    }));
  }, [visibleUsers]);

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
        visibleUsers[(Math.max(0, cur) + delta + visibleUsers.length) % visibleUsers.length];
      if (next) openAksesSheet(next);
    },
    [visibleUsers, aksesTargetId],
  );

  // Navigasi keyboard kiri/kanan di Sheet Akses (paritas akses.js)
  React.useEffect(() => {
    if (aksesTargetId === null) return;
    function onKey(e: KeyboardEvent) {
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepAksesTarget(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepAksesTarget(-1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aksesTargetId, stepAksesTarget]);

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
        throw new Error("Username 3-30 karakter: huruf, angka, titik, _ atau -.");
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
      await queryClient.invalidateQueries({ queryKey: ["superadmin", "angkatan"] });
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

  const canEditPassword = !editingUser || !editingUser.tertaut;

  function togglePerm(key: string) {
    setAksesSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleGroupPerms(groupId: PermissionDef["group"]) {
    const keys = PERMISSION_DEFS.filter((p) => p.group === groupId).map(
      (p) => p.key,
    );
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
            options={[
              { value: "semua", label: "Semua Peran" },
              { value: "super", label: "Super Admin" },
              { value: "berakses", label: "Punya Akses Modul" },
              { value: "standar", label: "Standar / Belum Diatur" },
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label>Status Login</label>
          <OsisDropdown
            value={filterStatus}
            onChange={(v) => setFilterStatus(v as StatusFilter)}
            options={[
              { value: "semua", label: "Semua Status" },
              { value: "tertaut", label: "Aktif (Tertaut Auth)" },
              { value: "siap_klaim", label: "Siap Klaim" },
              { value: "tanpa_pw", label: "Belum Ada Password" },
            ]}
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

      {/* Smart FAB Speed-Dial: Tambah Akun & Tambah Angkatan */}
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
        <aside className="osis-side">
          {/* 4 Stat Ringkas */}
          <div className="osis-side-stats">
            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico blue">
                  <Users className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Total Akun</span>
              </div>
              <b>{usersQuery.isLoading ? "…" : stats.total}</b>
              <small>pengurus terdaftar</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico yellow">
                  <Crown className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Super Admin</span>
              </div>
              <b>{usersQuery.isLoading ? "…" : stats.superCount}</b>
              <small>kendali penuh</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico green">
                  <UserCheck className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Aktif Login</span>
              </div>
              <b>{usersQuery.isLoading ? "…" : stats.linkedCount}</b>
              <small>tertaut Supabase Auth</small>
            </div>

            <div className="agenda-stat-card">
              <div className="agenda-stat-head">
                <span className="agenda-stat-ico red">
                  <KeyRound className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="lbl">Punya Akses</span>
              </div>
              <b>{usersQuery.isLoading ? "…" : stats.aksesCount}</b>
              <small>dari {PERMISSION_DEFS.length} modul</small>
            </div>
          </div>

          {/* Rail Filter Angkatan Cepat */}
          <div className="sekbid-panel">
            <div className="sekbid-panel-head">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap
                  className="h-3.5 w-3.5 text-[var(--red)]"
                  strokeWidth={2.5}
                />
                <span>Filter Angkatan</span>
              </span>
              <span className="sekbid-total-pill">{angkatanList.length}</span>
            </div>

            <div className="sekbid-rail">
              <button
                type="button"
                onClick={() => {
                  setFilterAng("");
                  setMobileTab("main");
                }}
                className={cn("sekbid-rail-btn", filterAng === "" && "active")}
              >
                <span className="sekbid-rail-ico">
                  <Layers className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <span className="sekbid-rail-txt">
                  <b>Semua Angkatan</b>
                  <small>{allUsers.length} akun</small>
                </span>
                <span className="sekbid-rail-dot" aria-hidden="true" />
              </button>

              {angkatanList.map((a) => {
                const key = String(a.id);
                const active = filterAng === key;
                const cnt = countByAng.map.get(key) || 0;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setFilterAng(active ? "" : key);
                      setMobileTab("main");
                    }}
                    className={cn("sekbid-rail-btn", active && "active")}
                  >
                    <span className="sekbid-rail-ico font-black text-[11px]">
                      {a.urutan ?? "#"}
                    </span>
                    <span className="sekbid-rail-txt">
                      <b>{a.nama}</b>
                      <small>
                        {cnt} akun{a.aktif === false ? " · Arsip" : ""}
                      </small>
                    </span>
                    <span className="sekbid-rail-dot" aria-hidden="true" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setFilterAng(filterAng === "-1" ? "" : "-1");
                  setMobileTab("main");
                }}
                className={cn("sekbid-rail-btn", filterAng === "-1" && "active")}
              >
                <span className="sekbid-rail-ico">
                  <Shield className="h-3.5 w-3.5" strokeWidth={2.4} />
                </span>
                <span className="sekbid-rail-txt">
                  <b>Pembina / Lintas</b>
                  <small>{countByAng.pembina} akun</small>
                </span>
                <span className="sekbid-rail-dot" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Panel Master Angkatan */}
          <OsisPanel
            title="Master Angkatan"
            subtitle="Kelola periode & arsip OSIS"
            icon={Layers}
            iconTone="yellow"
            action={
              <Button size="sm" variant="outline" onClick={openAngCreate}>
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </Button>
            }
            contentClassName="space-y-2 p-3 sm:p-3.5"
          >
            {angkatanQuery.isLoading ? (
              <div className="space-y-2">
                <Skel className="h-14 w-full rounded-[12px]" />
                <Skel className="h-14 w-full rounded-[12px]" />
              </div>
            ) : angkatanList.length === 0 ? (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] p-4 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada master angkatan.
              </div>
            ) : (
              angkatanList.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-2.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-2.5 shadow-[2px_2px_0_var(--sh)]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
                    #{a.urutan ?? 0}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate text-xs font-black text-[var(--ink)]">
                        {a.nama}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border border-[var(--bd)] px-1.5 py-0.5 text-[9.5px] font-black uppercase",
                          a.aktif !== false
                            ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                            : "bg-[var(--paper-2)] text-[var(--gray)]",
                        )}
                      >
                        {a.aktif !== false ? "Aktif" : "Arsip"}
                      </span>
                    </div>
                    <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                      {a.kode}
                      {a.tahun ? ` · Periode ${a.tahun}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Edit angkatan"
                      onClick={() => openAngEdit(a)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Hapus angkatan"
                      onClick={() => setDeleteAngTarget(a)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[1.5px_1.5px_0_var(--sh)] hover:bg-[var(--red)] hover:text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </OsisPanel>
        </aside>

        {/* AREA UTAMA KIRI 70% */}
        <section className="osis-main space-y-3.5">
          {/* Quick Role Filter Chips + Counter */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[3px_3px_0_var(--sh)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["semua", "Semua", allUsers.length],
                  ["super", "Super Admin", stats.superCount],
                  ["berakses", "Punya Akses", stats.aksesCount],
                  ["standar", "Standar", stats.total - stats.aksesCount],
                ] as Array<[RoleFilter, string, number]>
              ).map(([val, lbl, cnt]) => {
                const active = filterRole === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFilterRole(val)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] px-3 py-1 text-[11px] font-black transition-all cursor-pointer",
                      active
                        ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--red)]"
                        : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
                    )}
                  >
                    <span>{lbl}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-[10px] tabular",
                        active
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "bg-[var(--surface)] text-[var(--gray)]",
                      )}
                    >
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="text-xs font-extrabold text-[var(--gray)] tabular">
              Menampilkan <b className="text-[var(--ink)]">{visibleUsers.length}</b>{" "}
              dari {allUsers.length} akun
            </div>
          </div>

          {/* Roster Grouped Per Angkatan */}
          {usersQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <Skel className="h-11 w-11 rounded-[12px]" />
                    <div className="flex-1 space-y-1.5">
                      <Skel className="h-4 w-3/4" />
                      <Skel className="h-3 w-1/2" />
                    </div>
                  </div>
                  <Skel className="h-7 w-full rounded-[10px]" />
                  <Skel className="h-8 w-full rounded-[10px]" />
                </div>
              ))}
            </div>
          ) : usersQuery.isError ? (
            <div className="agenda-empty-card">
              <AlertTriangle className="h-7 w-7 text-[var(--red)]" />
              <b className="text-sm font-black">Gagal memuat data akun &amp; akses</b>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {translateAdminError(usersQuery.error)}
              </p>
              <Button
                size="sm"
                onClick={() => void usersQuery.refetch()}
                className="mt-1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Coba Lagi
              </Button>
            </div>
          ) : groupedUsers.length === 0 ? (
            <div className="agenda-empty-card">
              <Users className="h-7 w-7 text-[var(--red)]" />
              <b className="text-sm font-black">
                {allUsers.length > 0
                  ? "Tidak ada akun yang cocok dengan filter"
                  : "Belum ada akun OSIS"}
              </b>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {allUsers.length > 0
                  ? "Coba ubah kata kunci atau reset filter yang aktif."
                  : "Tambahkan akun pengurus pertama lewat tombol Tambah Akun."}
              </p>
              {allUsers.length > 0 ? (
                <Button size="sm" variant="yellow" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Filter
                </Button>
              ) : (
                <Button size="sm" onClick={openUserCreate}>
                  <UserPlus className="h-3.5 w-3.5" />
                  Tambah Akun
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {groupedUsers.map((group) => (
                <div key={group.key || "__none__"} className="agenda-hari">
                  <div className="agenda-hari-head">
                    <span className="agenda-hari-date">
                      <GraduationCap
                        className="h-4 w-4 text-[var(--yellow)]"
                        strokeWidth={2.5}
                      />
                      <span>{group.label}</span>
                    </span>
                    <div className="agenda-hari-badges">
                      <span className="agenda-grup-count">
                        {group.items.length} akun
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {group.items.map((item) => {
                      const isSelf = item.id === user?.id;
                      const previewPerms = item.halaman.slice(0, 4);
                      const moreCount = Math.max(
                        0,
                        item.halaman.length - previewPerms.length,
                      );

                      return (
                        <article
                          key={item.id}
                          className={cn(
                            "flex flex-col justify-between gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5",
                            item.is_super &&
                              "border-[var(--bd)] ring-2 ring-[var(--yellow)]/60 ring-inset",
                          )}
                        >
                          {/* Top: Avatar + Identity */}
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={cn(
                                "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] text-sm font-black shadow-[2px_2px_0_var(--sh)]",
                                item.is_super
                                  ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                                  : "bg-[var(--paper-2)] text-[var(--ink)]",
                              )}
                            >
                              {initialOf(item.nama || item.username)}
                              <span
                                title={
                                  item.tertaut
                                    ? "Tertaut Auth (Aktif)"
                                    : item.siap_klaim
                                      ? "Siap Klaim"
                                      : "Belum Ada Password"
                                }
                                className={cn(
                                  "absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-[var(--surface)]",
                                  item.tertaut
                                    ? "bg-[#16a34a]"
                                    : item.siap_klaim
                                      ? "bg-[var(--yellow)]"
                                      : "bg-[var(--red)]",
                                )}
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h4 className="truncate text-[14.5px] font-black leading-tight text-[var(--ink)]">
                                  {item.nama || item.username}
                                </h4>
                                {item.is_super && (
                                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--inv-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--yellow)]">
                                    <Crown className="h-2.5 w-2.5" />
                                    Super
                                  </span>
                                )}
                                {isSelf && (
                                  <span className="rounded-full border border-[var(--bd)] bg-[var(--tone-blue-bg)] px-1.5 py-0.5 text-[9.5px] font-black text-[var(--tone-blue-fg)]">
                                    Kamu
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 truncate text-xs font-bold text-[var(--gray)]">
                                @{item.username}
                                {item.jabatan ? ` · ${item.jabatan}` : ""}
                              </div>

                              {/* Status & Sekbid Chips */}
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                {item.tertaut ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--tone-green-fg)]">
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    Aktif
                                  </span>
                                ) : item.siap_klaim ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10px] font-black text-[var(--on-yellow)]">
                                    <KeyRound className="h-2.5 w-2.5" />
                                    Siap Klaim
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--tone-red-fg)]">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    Belum Ada Password
                                  </span>
                                )}

                                {item.sekbid_nama && (
                                  <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                                    <FolderOpen className="h-2.5 w-2.5 shrink-0 text-[var(--red)]" />
                                    <span className="truncate">
                                      {item.sekbid_nama}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Ringkasan Hak Akses */}
                          <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
                            {item.is_super ? (
                              <div className="flex items-center gap-1.5 text-[11px] font-black text-[var(--ink)]">
                                <ShieldCheck className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                                <span>
                                  Kendali penuh semua modul + kelola Super Admin
                                </span>
                              </div>
                            ) : item.halaman.length === 0 ? (
                              <div className="text-[11px] font-bold text-[var(--gray)]">
                                Akses standar — belum ada modul khusus dicentang
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1">
                                {previewPerms.map((k) => (
                                  <span
                                    key={k}
                                    className="rounded-md border border-[var(--bd)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]"
                                  >
                                    {PERM_LABEL_MAP.get(k) || k}
                                  </span>
                                ))}
                                {moreCount > 0 && (
                                  <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-1.5 py-0.5 text-[10px] font-black text-[var(--tone-amber-fg)]">
                                    +{moreCount} modul
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Action Footer */}
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <Button
                              size="sm"
                              variant="yellow"
                              className="flex-1"
                              onClick={() => openAksesSheet(item)}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>
                                Atur Akses
                                {!item.is_super && item.halaman.length > 0
                                  ? ` (${item.halaman.length})`
                                  : ""}
                              </span>
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isSelf || impersonatingId !== null}
                              title={
                                isSelf
                                  ? "Akun kamu sendiri"
                                  : `Lihat tampilan & akses sebagai ${item.nama || item.username}`
                              }
                              onClick={() => void handleImpersonate(item)}
                            >
                              {impersonatingId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              title="Edit data akun"
                              onClick={() => openUserEdit(item)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? "Tidak bisa menghapus akun sendiri"
                                  : "Hapus akun"
                              }
                              onClick={() => setDeleteUserTarget(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </OsisWorkspace>

      {/* SHEET 1: SMART MATRIX ATUR AKSES */}
      <OsisSheet
        open={Boolean(aksesTarget)}
        onOpenChange={(o) => !o && !saveAksesMut.isPending && setAksesTargetId(null)}
        title={aksesTarget ? `Akses — ${aksesTarget.nama}` : "Atur Akses"}
        subtitle={
          aksesTarget
            ? `@${aksesTarget.username} · ${aksesTarget.jabatan || "Tanpa jabatan"}${aksesTarget.angkatan ? ` · ${aksesTarget.angkatan}` : ""}`
            : ""
        }
        icon={KeyRound}
        iconTone="yellow"
        size="wide"
        onSubmitShortcut={() => {
          if (!saveAksesMut.isPending && aksesTarget) saveAksesMut.mutate();
        }}
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {visibleUsers.length > 1 && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => stepAksesTarget(-1)}
                    title="Orang sebelumnya (←)"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => stepAksesTarget(1)}
                    title="Orang berikutnya (→)"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <span className="px-1 text-xs font-extrabold text-[var(--gray)] tabular">
                    {aksesNavIdx >= 0 ? aksesNavIdx + 1 : "?"} /{" "}
                    {visibleUsers.length}
                  </span>
                </>
              )}
              {aksesDirty && (
                <span className="rounded-full border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-0.5 text-[10.5px] font-black text-[var(--tone-amber-fg)]">
                  Belum disimpan
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saveAksesMut.isPending}
                onClick={() => setAksesTargetId(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saveAksesMut.isPending}
                onClick={() => saveAksesMut.mutate()}
              >
                {saveAksesMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Simpan Akses ({aksesSet.size})</span>
              </Button>
            </div>
          </div>
        }
      >
        {aksesTarget && (
          <div className="space-y-4">
            {/* Info Sekbid Otomatis + Super Admin Toggle */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div
                className={cn(
                  "flex items-start gap-2.5 rounded-[14px] border-2 border-[var(--bd)] p-3 text-xs font-bold leading-relaxed",
                  aksesTarget.sekbid_nama
                    ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                    : "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
                )}
              >
                {aksesTarget.sekbid_nama ? (
                  <FolderOpen className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  {aksesTarget.sekbid_nama ? (
                    <>
                      Sekbid otomatis dari jabatan:{" "}
                      <b className="underline">{aksesTarget.sekbid_nama}</b>.
                      Agenda &amp; program otomatis terhubung ke sekbid ini.
                    </>
                  ) : (
                    <>
                      Jabatan belum cocok dengan sekbid manapun — kendali agenda
                      &amp; program per-sekbid terkunci kecuali dicentang global.
                    </>
                  )}
                </div>
              </div>

              <label
                className={cn(
                  "flex items-center justify-between gap-3 rounded-[14px] border-[2.5px] p-3 transition-colors cursor-pointer",
                  aksesSuper
                    ? "border-[var(--red)] bg-[var(--tone-red-bg)] shadow-[3px_3px_0_var(--sh)]"
                    : "border-[var(--bd)] bg-[var(--paper-2)]",
                  aksesTarget.id === user?.id && "opacity-75 cursor-not-allowed",
                )}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)]">
                    <Crown className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[var(--ink)]">
                      Status Super Admin
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--gray)]">
                      {aksesTarget.id === user?.id
                        ? "Tidak bisa mencabut Super Admin diri sendiri."
                        : "Kendali penuh semua modul, akun, logs & notifikasi."}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={aksesSuper}
                  disabled={aksesTarget.id === user?.id}
                  onCheckedChange={setAksesSuper}
                />
              </label>
            </div>

            {/* 1-Klik Role Presets */}
            <div className="rounded-[15px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.06em] text-[var(--ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--red)]" />
                  Preset Role 1-Klik
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setAksesSet(new Set(PERMISSION_DEFS.map((p) => p.key)))
                    }
                    className="rounded-full border border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10.5px] font-extrabold hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setAksesSet(new Set())}
                    className="rounded-full border border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--red)] hover:bg-[var(--tone-red-bg)] cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.desc}
                    onClick={() => {
                      setAksesSet(new Set(preset.halaman));
                      toast.info(`Preset "${preset.label}" diterapkan (${preset.halaman.length} modul).`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] active:translate-y-0 active:shadow-none cursor-pointer"
                  >
                    <span>{preset.label}</span>
                    <span className="rounded bg-[var(--paper-2)] px-1 text-[10px] font-extrabold text-[var(--gray)]">
                      {preset.halaman.length}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Grouped Toggle Cards */}
            <div className="space-y-3">
              {PERM_GROUPS.map((grp) => {
                const items = PERMISSION_DEFS.filter((p) => p.group === grp.id);
                const selectedCount = items.filter((p) =>
                  aksesSet.has(p.key),
                ).length;
                const allSelected = selectedCount === items.length;
                return (
                  <div
                    key={grp.id}
                    className="rounded-[15px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full border border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
                            grp.tone,
                          )}
                        >
                          {grp.label}
                        </span>
                        <span className="text-[11px] font-extrabold text-[var(--gray)] tabular">
                          {selectedCount}/{items.length} aktif
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleGroupPerms(grp.id)}
                        className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                      >
                        {allSelected ? "Lepas semua" : "Pilih semua"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((perm) => {
                        const on = aksesSet.has(perm.key);
                        return (
                          <button
                            key={perm.key}
                            type="button"
                            onClick={() => togglePerm(perm.key)}
                            className={cn(
                              "flex items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                              on
                                ? "border-[var(--bd)] bg-[var(--tone-green-bg)] shadow-[2px_2px_0_var(--sh)]"
                                : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)]",
                            )}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-black text-[var(--ink)]">
                                {perm.label}
                              </div>
                              <div className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                                {perm.desc}
                              </div>
                            </div>
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 transition-colors",
                                on
                                  ? "border-[var(--bd)] bg-[#16a34a] text-white"
                                  : "border-[var(--bd)] bg-[var(--surface)] text-transparent",
                              )}
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </OsisSheet>

      {/* SHEET 2: TAMBAH / EDIT AKUN OSIS */}
      <OsisSheet
        open={userSheetOpen}
        onOpenChange={(o) => !o && !saveUserMut.isPending && setUserSheetOpen(false)}
        title={editingUser ? "Edit Akun OSIS" : "Tambah Akun OSIS"}
        subtitle="Atur username login, nama lengkap, jabatan (sekbid otomatis), angkatan, dan password awal."
        icon={editingUser ? Pencil : UserPlus}
        iconTone="red"
        size="wide"
        onSubmitShortcut={() => {
          if (!saveUserMut.isPending) saveUserMut.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={saveUserMut.isPending}
              onClick={() => setUserSheetOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={saveUserMut.isPending}
              onClick={() => saveUserMut.mutate()}
            >
              {saveUserMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{editingUser ? "Simpan Perubahan" : "Buat Akun"}</span>
            </Button>
          </>
        }
      >
        <div className="osis-fcols">
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <UserCog className="h-3.5 w-3.5 text-[var(--red)]" />
                <span>Akun &amp; Identitas</span>
              </span>
              <span className="osis-fsec-tag">Wajib</span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="saUsername">Username Login</Label>
              <Input
                id="saUsername"
                value={userForm.username}
                onChange={(e) =>
                  setUserForm((f) => ({ ...f, username: e.target.value }))
                }
                placeholder="3-30 karakter: huruf, angka, titik, _ atau -"
                maxLength={30}
                autoComplete="off"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="saNama">Nama Lengkap</Label>
              <Input
                id="saNama"
                value={userForm.nama}
                onChange={(e) =>
                  setUserForm((f) => ({ ...f, nama: e.target.value }))
                }
                placeholder="cth: Asep Muhammad"
                maxLength={80}
              />
            </div>

            {canEditPassword ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="saPassword">
                    {editingUser
                      ? "Password Awal Baru (opsional)"
                      : "Password Awal (min. 6, buat login pertama)"}
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      const pw = generateTempPassword();
                      setUserForm((f) => ({ ...f, password: pw }));
                      setShowPw(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                  >
                    <Dices className="h-3 w-3" />
                    Generate Acak
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="saPassword"
                    type={showPw ? "text" : "password"}
                    value={userForm.password}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, password: e.target.value }))
                    }
                    placeholder={
                      editingUser
                        ? "Kosongkan kalau tidak diubah"
                        : "Minimal 6 karakter (boleh kosong)"
                    }
                    maxLength={100}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPw ? "Sembunyikan password" : "Lihat password"}
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] p-3 text-xs font-bold text-[var(--tone-blue-fg)]">
                Akun ini sudah tertaut ke Supabase Auth — password diubah
                langsung oleh pemilik akun melalui halaman Profil.
              </div>
            )}
          </div>

          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--red)]" />
                <span>Jabatan &amp; Angkatan</span>
              </span>
              <span className="osis-fsec-tag">Organisasi</span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="saJabatan">
                Jabatan / Seksi Bidang (sekbid otomatis)
              </Label>
              {sekbidList.length > 0 ? (
                <OsisDropdown
                  id="saJabatan"
                  value={userForm.jabatan}
                  onChange={(v) => setUserForm((f) => ({ ...f, jabatan: v }))}
                  options={jabatanOptions}
                />
              ) : (
                <Input
                  id="saJabatan"
                  value={userForm.jabatan}
                  onChange={(e) =>
                    setUserForm((f) => ({ ...f, jabatan: e.target.value }))
                  }
                  placeholder="cth: Ketua Sekbid 1 / Bendahara / Pembina"
                  maxLength={80}
                />
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="saAngkatan">Angkatan / Periode</Label>
              <OsisDropdown
                id="saAngkatan"
                value={userForm.angkatan_id}
                onChange={(v) => setUserForm((f) => ({ ...f, angkatan_id: v }))}
                options={angkatanFormOptions}
              />
            </div>

            <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-3 text-[11.5px] font-semibold leading-relaxed text-[var(--gray)]">
              Setelah akun dibuat, klik tombol <b className="text-[var(--ink)]">Atur Akses</b>{" "}
              di kartu pengurus untuk menerapkan preset role (BPH, Sekretaris,
              Bendahara, Pubdok, dll) dalam 1 klik.
            </div>
          </div>
        </div>
      </OsisSheet>

      {/* SHEET 3: TAMBAH / EDIT MASTER ANGKATAN */}
      <OsisSheet
        open={angSheetOpen}
        onOpenChange={(o) => !o && !saveAngMut.isPending && setAngSheetOpen(false)}
        title={editingAng ? "Edit Master Angkatan" : "Tambah Master Angkatan"}
        subtitle="Kelola master angkatan untuk pengelompokan akun & arsip data OSIS."
        icon={Layers}
        iconTone="blue"
        size="wide"
        onSubmitShortcut={() => {
          if (!saveAngMut.isPending) saveAngMut.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={saveAngMut.isPending}
              onClick={() => setAngSheetOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={saveAngMut.isPending}
              onClick={() => saveAngMut.mutate()}
            >
              {saveAngMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{editingAng ? "Simpan Perubahan" : "Tambah Angkatan"}</span>
            </Button>
          </>
        }
      >
        <div className="osis-fcols">
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <Layers className="h-3.5 w-3.5 text-[var(--red)]" />
                <span>Identitas Angkatan</span>
              </span>
              <span className="osis-fsec-tag">Wajib</span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="angKode">
                Kode Unik (kapital, angka, _ atau -)
              </Label>
              <Input
                id="angKode"
                value={angForm.kode}
                onChange={(e) =>
                  setAngForm((f) => ({
                    ...f,
                    kode: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="cth: ADIABI-5"
                maxLength={40}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="angNama">Nama Angkatan</Label>
              <Input
                id="angNama"
                value={angForm.nama}
                onChange={(e) =>
                  setAngForm((f) => ({ ...f, nama: e.target.value }))
                }
                placeholder="cth: ADIABI JILID 5"
                maxLength={80}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="angUrutan">Urutan Jilid / Periode</Label>
              <Input
                id="angUrutan"
                type="number"
                value={angForm.urutan}
                onChange={(e) =>
                  setAngForm((f) => ({ ...f, urutan: e.target.value }))
                }
                placeholder="cth: 5"
              />
            </div>
          </div>

          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--red)]" />
                <span>Periode &amp; Status</span>
              </span>
              <span className="osis-fsec-tag">Pengaturan</span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="angTahun">Tautkan Tahun Periode (opsional)</Label>
              <OsisDropdown
                id="angTahun"
                value={angForm.tahun}
                onChange={(v) => setAngForm((f) => ({ ...f, tahun: v }))}
                options={[
                  { value: "", label: "— Tanpa tautan tahun —" },
                  ...periodeList.map((p) => ({
                    value: String(p.tahun),
                    label: p.aktif ? `${p.tahun} (Aktif)` : String(p.tahun),
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="angStatus">Status Angkatan</Label>
              <OsisDropdown
                id="angStatus"
                value={angForm.aktif}
                onChange={(v) => setAngForm((f) => ({ ...f, aktif: v }))}
                options={[
                  { value: "1", label: "Aktif" },
                  { value: "0", label: "Arsip (Nonaktif)" },
                ]}
              />
            </div>
          </div>
        </div>
      </OsisSheet>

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
