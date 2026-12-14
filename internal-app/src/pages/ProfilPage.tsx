import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  AtSign,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  Grid3x3,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  Megaphone,
  Newspaper,
  Palette,
  PenSquare,
  PiggyBank,
  Save,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchProfilBundle,
  gantiOsisPassword,
  gantiOsisUsername,
  updateOsisProfil,
  type ProfilUploadItem,
  type ProfilUploadKind,
} from "@/api/profil";
import { useAuth } from "@/contexts/AuthContext";
import { THEME_PRESETS, useTheme } from "@/contexts/ThemeContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import {
  getInstalledApkVersionCode,
  hasApkUpdateAvailable,
  isRunningInAndroidApk,
} from "@/lib/apk-update";
import { APP_CONFIG } from "@/lib/config";
import { getFoto } from "@/lib/r2";
import { preloadRoute } from "@/lib/route-preload";
import { cn, formatRupiah, initialsName } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { OsisPanel } from "@/components/osis/OsisKit";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type ProfilTab = "uploads" | "ringkasan" | "akun";

const KIND_META: Record<
  ProfilUploadKind,
  {
    label: string;
    icon: LucideIcon;
    cardCls: string;
    badgeCls: string;
    tone: "red" | "blue" | "amber" | "green" | "purple";
  }
> = {
  agenda: {
    label: "Agenda",
    icon: CalendarDays,
    cardCls: "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
    badgeCls: "bg-[var(--red)] text-white",
    tone: "red",
  },
  poster: {
    label: "Poster",
    icon: Newspaper,
    cardCls: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
    badgeCls: "bg-[#7c3aed] text-white",
    tone: "purple",
  },
  notulensi: {
    label: "Notulen",
    icon: ClipboardList,
    cardCls: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
    badgeCls: "bg-[#2563eb] text-white",
    tone: "blue",
  },
  informasi: {
    label: "Info",
    icon: Megaphone,
    cardCls: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
    badgeCls: "bg-[var(--yellow)] text-[var(--on-yellow)]",
    tone: "amber",
  },
  keuangan: {
    label: "Keuangan",
    icon: Wallet,
    cardCls: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
    badgeCls: "bg-[var(--green)] text-white",
    tone: "green",
  },
};

function fmtRpCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) {
    const jt = (n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(/\.0$/, "");
    return `Rp ${jt}jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${Math.round(n / 1_000)}rb`;
  }
  return `Rp ${n}`;
}

function absensiColorClass(pct: number | null): string {
  if (pct === null) return "text-[var(--gray)]";
  if (pct >= 90) return "text-[#2563eb] dark:text-[#8ab8ff]";
  if (pct >= 70) return "text-[var(--green)]";
  if (pct >= 50) return "text-[#b45309] dark:text-[#ffd666]";
  return "text-[var(--red)]";
}

function absensiBarBg(pct: number | null): string {
  if (pct === null) return "bg-[var(--line)]";
  if (pct >= 90) return "bg-[#2563eb]";
  if (pct >= 70) return "bg-[var(--green)]";
  if (pct >= 50) return "bg-[var(--yellow)]";
  return "bg-[var(--red)]";
}

function mapProfilError(err: unknown, map: Record<string, string>): string {
  const code = err instanceof Error ? err.message : String(err || "");
  for (const key of Object.keys(map)) {
    if (code.includes(key)) return map[key];
  }
  return code || "Terjadi kesalahan.";
}

export function ProfilPage() {
  const {
    user,
    akses,
    angkatanAktif,
    angkatanAktifObj,
    isSuper,
    isSimulasi,
    refreshAuth,
  } = useAuth();
  const { prefs } = useTheme();
  const activePreset =
    THEME_PRESETS.find((p) => p.id === prefs.preset) || THEME_PRESETS[0];

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const inApk = React.useMemo(() => isRunningInAndroidApk(), []);
  const installedApkCode = React.useMemo(() => getInstalledApkVersionCode(), []);
  const apkOutdated = React.useMemo(() => hasApkUpdateAvailable(), []);

  // Navigasi tab ala IG
  const [activeTab, setActiveTab] = React.useState<ProfilTab>("uploads");
  const [uploadFilter, setUploadFilter] = React.useState<"semua" | ProfilUploadKind>("semua");
  const [copiedUser, setCopiedUser] = React.useState(false);

  // Sheet Edit Profil & Detail Post / Zoom Avatar
  const [editSheetOpen, setEditSheetOpen] = React.useState(false);
  const [avatarZoomOpen, setAvatarZoomOpen] = React.useState(false);
  const [selectedUpload, setSelectedUpload] = React.useState<ProfilUploadItem | null>(null);
  const [slideIdx, setSlideIdx] = React.useState(0);

  // Form states
  const [nama, setNama] = React.useState(user?.nama || "");
  const [bio, setBio] = React.useState(user?.bio || "");
  const [username, setUsername] = React.useState(user?.username || "");
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [pendingUrl, setPendingUrl] = React.useState<string | null>(null);
  const [fotoDihapus, setFotoDihapus] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);

  const [pwLama, setPwLama] = React.useState("");
  const [pwBaru, setPwBaru] = React.useState("");
  const [pwKonfirm, setPwKonfirm] = React.useState("");
  const [showPw, setShowPw] = React.useState({
    lama: false,
    baru: false,
    konfirm: false,
  });

  const [savingProfil, setSavingProfil] = React.useState(false);
  const [savingUser, setSavingUser] = React.useState(false);
  const [savingPw, setSavingPw] = React.useState(false);

  React.useEffect(() => {
    if (!user) return;
    setNama(user.nama || "");
    setBio(user.bio || "");
    setUsername(user.username || "");
  }, [user?.id, user?.nama, user?.bio, user?.username]);

  React.useEffect(() => {
    return () => {
      if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    };
  }, [pendingUrl]);

  // Tarik semua aksi upload terakhir + ringkasan pribadi user
  const bundleQuery = useQuery({
    queryKey: [
      "profil-bundle",
      user?.id,
      user?.nama,
      user?.username,
      angkatanAktif,
      isSimulasi ? "sim" : "real",
    ],
    queryFn: () =>
      fetchProfilBundle({
        userId: user!.id,
        userNama: user?.nama,
        userUsername: user?.username,
        angkatanId: angkatanAktif,
        isSimulasi,
      }),
    enabled: Boolean(user?.id),
    staleTime: 60_000,
  });

  const uploads = bundleQuery.data?.uploads || [];
  const stats = bundleQuery.data?.stats;

  // Hitung kategori yang tersedia buat chip filter mini
  const kindCounts = React.useMemo(() => {
    const counts: Partial<Record<ProfilUploadKind, number>> = {};
    for (const item of uploads) {
      counts[item.kind] = (counts[item.kind] || 0) + 1;
    }
    return counts;
  }, [uploads]);

  const availableKinds = React.useMemo(
    () =>
      (Object.keys(KIND_META) as ProfilUploadKind[]).filter(
        (k) => (kindCounts[k] || 0) > 0,
      ),
    [kindCounts],
  );

  const visibleUploads = React.useMemo(() => {
    if (uploadFilter === "semua") return uploads;
    return uploads.filter((u) => u.kind === uploadFilter);
  }, [uploads, uploadFilter]);

  const pwFeedback = React.useMemo(() => {
    if (!pwBaru && !pwKonfirm) return null;
    if (pwBaru.length < 6) {
      return {
        ok: false,
        text: `Password baru minimal 6 karakter (${pwBaru.length}/6).`,
      };
    }
    if (pwKonfirm && pwBaru !== pwKonfirm) {
      return { ok: false, text: "Konfirmasi password belum sama." };
    }
    if (pwKonfirm && pwBaru === pwKonfirm) {
      return { ok: true, text: "Password baru cocok & siap disimpan." };
    }
    return null;
  }, [pwBaru, pwKonfirm]);

  const profilFiles = React.useMemo(
    () => (pendingFile ? [pendingFile] : []),
    [pendingFile],
  );
  const profilDraftData = React.useMemo(
    () => ({ nama, bio, fotoDihapus }),
    [nama, bio, fotoDihapus],
  );
  const profilDraft = useFormDraft<{
    nama: string;
    bio: string;
    fotoDihapus: boolean;
  }>({
    draftKey:
      user && !isSimulasi ? makeDraftKey(user.id, "profil", "edit") : null,
    active: editSheetOpen && !isSimulasi,
    data: profilDraftData,
    files: profilFiles,
    isDirty: (d, fs) => {
      if (fs.length > 0 || d.fotoDihapus) return true;
      return (
        d.nama !== (user?.nama || "") || d.bio !== (user?.bio || "")
      );
    },
    onRestoreData: (saved) => {
      if (typeof saved?.nama === "string") setNama(saved.nama);
      if (typeof saved?.bio === "string") setBio(saved.bio);
      if (typeof saved?.fotoDihapus === "boolean") {
        setFotoDihapus(saved.fotoDihapus);
      }
    },
    onRestoreFiles: (savedFiles) => {
      if (savedFiles[0]) {
        setPendingFile(savedFiles[0]);
        setPendingUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(savedFiles[0]);
        });
        setFotoDihapus(false);
      }
    },
  });

  if (!user) return null;

  const fotoTersimpan = user.foto || "";
  const liveAvatarSrc = fotoTersimpan ? getFoto(fotoTersimpan) : "";
  const editPreviewSrc = pendingFile
    ? pendingUrl || ""
    : !fotoDihapus && fotoTersimpan
      ? getFoto(fotoTersimpan)
      : "";

  const fotoStatus = pendingFile
    ? { label: "Siap diupload", variant: "yellow" as const }
    : fotoDihapus && fotoTersimpan
      ? { label: "Akan dihapus", variant: "default" as const }
      : fotoTersimpan
        ? { label: "Tersimpan", variant: "green" as const }
        : { label: "Kosong", variant: "secondary" as const };

  function openEditSheet(pickPhotoImmediately = false) {
    if (!user) return;
    setNama(user.nama || "");
    setBio(user.bio || "");
    setFotoDihapus(false);
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    setPendingUrl(null);
    setPendingFile(null);
    setEditSheetOpen(true);
    if (pickPhotoImmediately && !isSimulasi) {
      window.setTimeout(() => fileInputRef.current?.click(), 180);
    }
  }

  function handleCopyUsername() {
    if (!user?.username) return;
    const handle = `@${user.username}`;
    void navigator.clipboard?.writeText(handle).then(() => {
      setCopiedUser(true);
      toast.success(`${handle} disalin!`);
      window.setTimeout(() => setCopiedUser(false), 1600);
    });
  }

  function handleSelectFile(file: File | undefined | null) {
    if (isSimulasi) {
      toast.info("Ubah foto dikunci selama Mode Uji OSIS aktif.");
      return;
    }
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar.");
      return;
    }
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    setPendingFile(file);
    setPendingUrl(URL.createObjectURL(file));
    setFotoDihapus(false);
  }

  function handleStageRemoveFoto() {
    if (isSimulasi) {
      toast.info("Ubah foto dikunci selama Mode Uji OSIS aktif.");
      return;
    }
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    setPendingUrl(null);
    setPendingFile(null);
    setFotoDihapus(true);
    toast.info("Foto ditandai untuk dihapus — klik Simpan Profil untuk konfirmasi.");
  }

  async function handleSaveProfil(e: React.FormEvent) {
    e.preventDefault();
    if (isSimulasi) {
      toast.info("Edit profil dikunci selama Mode Uji OSIS aktif.");
      return;
    }
    if (!user) return;
    if (!nama.trim()) {
      toast.error("Nama wajib diisi.");
      return;
    }
    setSavingProfil(true);
    try {
      await updateOsisProfil({
        userId: user.id,
        nama,
        bio,
        fotoLama: fotoTersimpan,
        fotoDihapus,
        pendingFile,
      });
      if (pendingUrl) URL.revokeObjectURL(pendingUrl);
      setPendingUrl(null);
      setPendingFile(null);
      setFotoDihapus(false);
      profilDraft.clearDraft();
      await refreshAuth();
      void aktivitasCatat("update_profil", "Profil Saya", nama.trim(), user);
      toast.success("Profil berhasil diperbarui!");
      setEditSheetOpen(false);
    } catch (err) {
      toast.error(
        mapProfilError(err, {
          ERR_NO_NAMA: "Nama wajib diisi.",
          ERR_NO_AUTH: "Sesi habis, silakan login ulang.",
        }),
      );
    } finally {
      setSavingProfil(false);
    }
  }

  async function handleSaveUsername(e: React.FormEvent) {
    e.preventDefault();
    if (isSimulasi) {
      toast.info("Ganti username dikunci selama Mode Uji OSIS aktif.");
      return;
    }
    if (!user) return;
    const clean = username.trim();
    if (clean === user.username) {
      toast.info("Username tidak berubah.");
      return;
    }
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(clean)) {
      toast.error("Username 3-30 karakter (huruf, angka, titik, _ atau -).");
      return;
    }
    setSavingUser(true);
    try {
      await gantiOsisUsername(user.id, clean);
      await refreshAuth();
      void aktivitasCatat("ganti_username", "Profil Saya", clean, user);
      toast.success("Username berhasil diganti!");
    } catch (err) {
      toast.error(
        mapProfilError(err, {
          ERR_TAKEN: "Username sudah dipakai akun lain.",
          ERR_INVALID: "Username tidak valid (3-30 karakter).",
          ERR_NO_AUTH: "Sesi habis, silakan login ulang.",
        }),
      );
    } finally {
      setSavingUser(false);
    }
  }

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    if (isSimulasi) {
      toast.info("Ganti password dikunci selama Mode Uji OSIS aktif.");
      return;
    }
    if (!user) return;
    if (!pwLama) {
      toast.error("Password lama diisi dulu.");
      return;
    }
    if (pwBaru.length < 6) {
      toast.error("Password baru minimal 6 karakter.");
      return;
    }
    if (pwBaru !== pwKonfirm) {
      toast.error("Konfirmasi password tidak sama.");
      return;
    }
    setSavingPw(true);
    try {
      await gantiOsisPassword(user, pwLama, pwBaru);
      setPwLama("");
      setPwBaru("");
      setPwKonfirm("");
      void aktivitasCatat("ganti_password", "Profil Saya", "", user);
      toast.success("Password diganti! Login berikutnya pakai password baru.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengganti password.",
      );
    } finally {
      setSavingPw(false);
    }
  }

  const angkatanLabel =
    user.angkatan || akses?.angkatan || angkatanAktifObj?.nama || "";
  const aksesCountLabel = isSuper
    ? "Semua"
    : String(akses?.halaman.length || 0);

  return (
    <div className="mx-auto w-full max-w-[900px] min-w-0 space-y-5">
      {/* ================================================================
          1. IG-STYLE PROFILE CARD (Avatar Ring + 3 Stat + Bio + Highlights)
         ================================================================ */}
      <section className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
        {/* Top Handle Bar ala IG */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleCopyUsername}
              title="Salin @username"
              className="group inline-flex items-center gap-1.5 min-w-0 cursor-pointer"
            >
              <span className="truncate text-sm sm:text-base font-black tracking-tight text-[var(--ink)]">
                @{user.username}
              </span>
              {copiedUser ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-[var(--green)]" strokeWidth={2.8} />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--gray)] opacity-65 transition-opacity group-hover:opacity-100" />
              )}
            </button>

            {isSuper && (
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--inv-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--yellow)]">
                <Crown className="h-2.5 w-2.5" strokeWidth={2.6} />
                <span>Super</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openEditSheet(false)}
              title="Edit Profil"
              aria-label="Edit Profil"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] nb-interactive-sm cursor-pointer"
            >
              <PenSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("akun")}
              title="Pengaturan Akun & Keamanan"
              aria-label="Pengaturan Akun & Keamanan"
              className={cn(
                "relative inline-flex h-8 w-8 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)] nb-interactive-sm cursor-pointer",
                activeTab === "akun"
                  ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                  : "bg-[var(--surface)] text-[var(--ink)]",
              )}
            >
              <Settings className="h-3.5 w-3.5" strokeWidth={2.5} />
              {inApk && apkOutdated && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-[var(--red)]" />
              )}
            </button>
          </div>
        </div>

        {/* Profile Body */}
        <div className="p-4 sm:p-6 space-y-5">
          {/* Avatar Ring + 3 IG Stat Row */}
          <div className="flex items-center gap-4 sm:gap-8">
            {/* Avatar Bulat + Conic Story Ring */}
            <div className="relative shrink-0">
              <div
                className="rounded-full p-[3.5px] shadow-[3px_3px_0_var(--sh)]"
                style={{
                  background:
                    "conic-gradient(from 205deg, var(--red), var(--yellow), #fb923c, var(--red))",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (liveAvatarSrc) {
                      setAvatarZoomOpen(true);
                    } else {
                      openEditSheet(true);
                    }
                  }}
                  title={liveAvatarSrc ? "Lihat foto profil" : "Pasang foto profil"}
                  className="flex h-[82px] w-[82px] sm:h-[106px] sm:w-[106px] items-center justify-center overflow-hidden rounded-full border-[3px] border-[var(--surface)] bg-[var(--yellow)] text-2xl sm:text-3xl font-black text-[var(--on-yellow)] cursor-pointer"
                >
                  {liveAvatarSrc ? (
                    <img
                      src={liveAvatarSrc}
                      alt={user.nama || user.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initialsName(user.nama || user.username)
                  )}
                </button>
              </div>

              <button
                type="button"
                disabled={isSimulasi}
                onClick={() => openEditSheet(true)}
                title={
                  isSimulasi
                    ? "Dikunci saat Mode Uji OSIS"
                    : "Ganti foto profil"
                }
                aria-label="Ganti foto profil"
                className={cn(
                  "absolute bottom-0 right-0 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border-[2.5px] border-[var(--surface)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]",
                  isSimulasi
                    ? "opacity-50 cursor-not-allowed"
                    : "transition-transform hover:scale-105 active:scale-95 cursor-pointer",
                )}
              >
                <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.5} />
              </button>
            </div>

            {/* 3 Angka Statistik IG */}
            <div className="min-w-0 flex-1 space-y-3">
              <div className="grid grid-cols-3 gap-1 sm:gap-3 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab("uploads")}
                  className="rounded-[14px] py-1.5 px-1 transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <div className="tabular text-lg sm:text-2xl font-black leading-none text-[var(--ink)]">
                    {bundleQuery.isPending ? "–" : uploads.length}
                  </div>
                  <div className="mt-1 text-[11px] sm:text-xs font-bold text-[var(--gray)]">
                    Aksi Upload
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("ringkasan")}
                  className="rounded-[14px] py-1.5 px-1 transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <div
                    className={cn(
                      "tabular text-lg sm:text-2xl font-black leading-none",
                      absensiColorClass(stats?.absensiPct ?? null),
                    )}
                  >
                    {bundleQuery.isPending
                      ? "–"
                      : stats?.absensiPct !== null && stats?.absensiPct !== undefined
                        ? `${stats.absensiPct}%`
                        : "–"}
                  </div>
                  <div className="mt-1 text-[11px] sm:text-xs font-bold text-[var(--gray)]">
                    Kehadiran
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("ringkasan")}
                  className="rounded-[14px] py-1.5 px-1 transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <div className="tabular text-lg sm:text-2xl font-black leading-none text-[var(--ink)]">
                    {aksesCountLabel}
                  </div>
                  <div className="mt-1 text-[11px] sm:text-xs font-bold text-[var(--gray)]">
                    Hak Modul
                  </div>
                </button>
              </div>

              {/* Desktop inline action buttons (mirroring IG desktop) */}
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditSheet(false)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-4 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm cursor-pointer"
                >
                  <PenSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span>Edit Profil</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("akun")}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper)] px-4 text-xs font-black text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
                  <span>Keamanan &amp; Akun</span>
                </button>
                <Link
                  to="/tema"
                  onMouseEnter={() => preloadRoute("/tema")}
                  title="Tema & Tampilan"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 text-xs font-black text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                >
                  <Palette className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
                  <span>Tema</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Nama, Badge Role & Bio ala IG */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black tracking-[-0.02em] text-[var(--ink)]">
                {user.nama || user.username}
              </h2>
              {akses?.sekbid_nama && (
                <Badge variant="yellow">
                  <Layers className="h-3 w-3" />
                  {akses.sekbid_nama}
                </Badge>
              )}
              {angkatanLabel && (
                <Badge variant="outline">
                  <GraduationCap className="h-3 w-3 text-[var(--red)]" />
                  {angkatanLabel}
                  {akses?.lintas_angkatan ? " · Lintas" : ""}
                </Badge>
              )}
            </div>

            <div className="text-xs sm:text-[13px] font-extrabold text-[var(--red)]">
              {user.jabatan || "Pengurus OSIS TARPAN ONE"}
            </div>

            {user.bio?.trim() ? (
              <p className="max-w-[62ch] whitespace-pre-line text-sm font-medium leading-relaxed text-[var(--ink)]">
                {user.bio.trim()}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => openEditSheet(false)}
                className="text-xs font-bold italic text-[var(--gray)] underline decoration-dashed underline-offset-4 hover:text-[var(--ink)] cursor-pointer"
              >
                Belum ada bio — ketuk buat tambah bio singkat...
              </button>
            )}
          </div>

          {/* Mobile Action Buttons Row ala IG */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => openEditSheet(false)}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              <PenSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Edit Profil</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("akun")}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 text-xs font-black text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
              <span>Keamanan</span>
            </button>
            <Link
              to="/tema"
              onMouseEnter={() => preloadRoute("/tema")}
              title="Tema & Tampilan"
              aria-label="Tema & Tampilan"
              className="inline-flex h-9 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)]"
            >
              <Palette className="h-4 w-4 text-[var(--red)]" strokeWidth={2.5} />
            </Link>
          </div>

          {/* Story Highlights Bulat ala IG */}
          <div className="-mx-1 flex items-start gap-3.5 sm:gap-5 overflow-x-auto px-1 pt-1 pb-1">
            <Link
              to="/tabungan"
              onMouseEnter={() => preloadRoute("/tabungan")}
              className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform group-hover:-translate-y-0.5">
                <PiggyBank className="h-6 w-6" strokeWidth={2.3} />
              </span>
              <div className="w-full leading-tight">
                <div className="truncate text-[11px] font-black text-[var(--ink)]">
                  {bundleQuery.isPending
                    ? "..."
                    : fmtRpCompact(stats?.tabunganSaldo || 0)}
                </div>
                <div className="truncate text-[10px] font-bold text-[var(--gray)]">
                  Tabungan
                </div>
              </div>
            </Link>

            <Link
              to="/uang-kas"
              onMouseEnter={() => preloadRoute("/uang-kas")}
              className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform group-hover:-translate-y-0.5">
                <Coins className="h-6 w-6" strokeWidth={2.3} />
              </span>
              <div className="w-full leading-tight">
                <div className="truncate text-[11px] font-black text-[var(--ink)]">
                  {bundleQuery.isPending
                    ? "..."
                    : fmtRpCompact(stats?.uangKasTotal || 0)}
                </div>
                <div className="truncate text-[10px] font-bold text-[var(--gray)]">
                  Uang Kas
                </div>
              </div>
            </Link>

            <Link
              to="/absensi"
              onMouseEnter={() => preloadRoute("/absensi")}
              className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform group-hover:-translate-y-0.5">
                <ClipboardCheck className="h-6 w-6" strokeWidth={2.3} />
              </span>
              <div className="w-full leading-tight">
                <div className="truncate text-[11px] font-black text-[var(--ink)]">
                  {bundleQuery.isPending
                    ? "..."
                    : stats?.absensiPct !== null && stats?.absensiPct !== undefined
                      ? `${stats.absensiPct}%`
                      : "Belum"}
                </div>
                <div className="truncate text-[10px] font-bold text-[var(--gray)]">
                  Absensi
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setActiveTab("ringkasan")}
              className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center cursor-pointer"
            >
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform group-hover:-translate-y-0.5">
                <ShieldCheck className="h-6 w-6" strokeWidth={2.3} />
              </span>
              <div className="w-full leading-tight">
                <div className="truncate text-[11px] font-black text-[var(--ink)]">
                  {isSuper ? "Penuh" : `${akses?.halaman.length || 0} Modul`}
                </div>
                <div className="truncate text-[10px] font-bold text-[var(--gray)]">
                  Hak Akses
                </div>
              </div>
            </button>

            <Link
              to="/tema"
              onMouseEnter={() => preloadRoute("/tema")}
              className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform group-hover:-translate-y-0.5">
                <Palette className="h-6 w-6" strokeWidth={2.3} />
              </span>
              <div className="w-full leading-tight">
                <div className="truncate text-[11px] font-black text-[var(--ink)]">
                  {activePreset.name.split(" ")[0]}
                </div>
                <div className="truncate text-[10px] font-bold text-[var(--gray)]">
                  Tema UI
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setActiveTab("akun")}
              className="group relative flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center cursor-pointer"
            >
              <span className="relative flex h-[58px] w-[58px] items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform group-hover:-translate-y-0.5">
                <Smartphone className="h-6 w-6" strokeWidth={2.3} />
                {inApk && apkOutdated && (
                  <span className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full border-2 border-[var(--bd)] bg-[var(--red)]" />
                )}
              </span>
              <div className="w-full leading-tight">
                <div className="truncate text-[11px] font-black text-[var(--ink)]">
                  {inApk && apkOutdated
                    ? "Update!"
                    : `v${APP_CONFIG.APK_LATEST_VERSION_NAME}`}
                </div>
                <div className="truncate text-[10px] font-bold text-[var(--gray)]">
                  APK App
                </div>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* ================================================================
          2. IG 3-TAB NAVIGATION BAR
         ================================================================ */}
      <div
        role="tablist"
        aria-label="Tab profil"
        className="grid grid-cols-3 overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3.5px_3.5px_0_var(--sh)]"
      >
        {(
          [
            {
              key: "uploads" as const,
              label: "Aksi Upload",
              icon: Grid3x3,
              count: uploads.length > 0 ? uploads.length : null,
            },
            {
              key: "ringkasan" as const,
              label: "Ringkasan",
              icon: LayoutGrid,
              count: null,
            },
            {
              key: "akun" as const,
              label: "Akun",
              icon: ShieldCheck,
              count: null,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "relative flex items-center justify-center gap-1.5 py-3 text-xs sm:text-[13px] font-black transition-colors cursor-pointer",
                active
                  ? "bg-[var(--paper)] text-[var(--ink)]"
                  : "text-[var(--gray)] hover:bg-[var(--paper-2)]/60 hover:text-[var(--ink)]",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-[var(--red)]" : "text-[var(--gray)]",
                )}
                strokeWidth={2.5}
              />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className="tabular rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.5 text-[10px] font-black leading-none text-[var(--on-yellow)]">
                  {tab.count}
                </span>
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 bottom-0 h-[3.5px] rounded-t-full bg-[var(--red)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================================
          3. TAB CONTENT
         ================================================================ */}
      {activeTab === "uploads" && (
        <section className="space-y-3.5">
          {/* Chip filter mini jenis upload (hanya muncul kalau punya >1 jenis) */}
          {availableKinds.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setUploadFilter("semua")}
                className={cn(
                  "shrink-0 rounded-full border-2 border-[var(--bd)] px-3 py-1 text-[11px] font-black transition-colors cursor-pointer",
                  uploadFilter === "semua"
                    ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                Semua ({uploads.length})
              </button>
              {availableKinds.map((kind) => {
                const meta = KIND_META[kind];
                const active = uploadFilter === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setUploadFilter(kind)}
                    className={cn(
                      "shrink-0 rounded-full border-2 border-[var(--bd)] px-3 py-1 text-[11px] font-black transition-colors cursor-pointer",
                      active
                        ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    {meta.label} ({kindCounts[kind] || 0})
                  </button>
                );
              })}
            </div>
          )}

          {bundleQuery.isPending ? (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-square animate-pulse rounded-[14px] sm:rounded-[18px] border-2 border-[var(--line)] bg-[var(--paper-2)]"
                />
              ))}
            </div>
          ) : visibleUploads.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 bg-[var(--surface)] px-6 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)] shadow-[3px_3px_0_var(--sh)]">
                <Camera className="h-6 w-6" strokeWidth={2.4} />
              </span>
              <div className="max-w-[38ch]">
                <h3 className="text-base font-black text-[var(--ink)]">
                  Belum ada aksi upload di angkatan ini
                </h3>
                <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                  Dokumentasi Agenda, Poster, Notulensi, Informasi, atau bukti
                  Keuangan yang kamu unggah bakal tampil rapi di grid ini.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Link
                  to="/agenda"
                  onMouseEnter={() => preloadRoute("/agenda")}
                  className="inline-flex items-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3.5 py-2 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                >
                  <CalendarDays className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span>Buka Agenda</span>
                </Link>
                <Link
                  to="/poster"
                  onMouseEnter={() => preloadRoute("/poster")}
                  className="inline-flex items-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2 text-xs font-black text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                >
                  <Newspaper className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
                  <span>Buka Poster</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
              {visibleUploads.map((item) => {
                const meta = KIND_META[item.kind];
                const Icon = meta.icon;
                const cover = item.photos[0] ? getFoto(item.photos[0]) : "";
                const hasMulti = item.photos.length > 1;

                return (
                  <button
                    key={item.uid}
                    type="button"
                    onClick={() => {
                      setSlideIdx(0);
                      setSelectedUpload(item);
                    }}
                    className={cn(
                      "group relative aspect-square w-full overflow-hidden rounded-[14px] sm:rounded-[18px] border-2 border-[var(--bd)] text-left shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] cursor-pointer",
                      cover ? "bg-[var(--inv-bg)]" : meta.cardCls,
                    )}
                  >
                    {cover ? (
                      <>
                        <img
                          src={cover}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25" />

                        {/* Pill kategori kiri atas */}
                        <span
                          className={cn(
                            "absolute left-1.5 top-1.5 sm:left-2 sm:top-2 inline-flex items-center gap-1 rounded-full border border-[var(--bd)] px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black leading-none shadow-[1px_1px_0_rgba(0,0,0,0.45)]",
                            meta.badgeCls,
                          )}
                        >
                          <Icon className="h-2.5 w-2.5 shrink-0" strokeWidth={2.7} />
                          <span className="hidden sm:inline">{item.kindLabel}</span>
                        </span>

                        {/* Ikon tumpuk ala IG kalau >1 foto */}
                        {hasMulti && (
                          <span className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 inline-flex items-center gap-0.5 rounded-full bg-black/65 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black text-white backdrop-blur-[2px]">
                            <Layers className="h-2.5 w-2.5" strokeWidth={2.6} />
                            <span>{item.photos.length}</span>
                          </span>
                        )}

                        {/* Judul & tanggal di bawah */}
                        <div className="absolute inset-x-0 bottom-0 p-2 sm:p-2.5">
                          <div className="line-clamp-2 text-[10.5px] sm:text-xs font-black leading-tight text-white drop-shadow">
                            {item.title}
                          </div>
                          {item.dateLabel && (
                            <div className="mt-0.5 truncate text-[9px] sm:text-[10px] font-bold text-white/80">
                              {item.dateLabel}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      /* Typographic Tile (untuk upload tanpa foto: Info, Notulen, Kas) */
                      <div className="flex h-full w-full flex-col justify-between p-2.5 sm:p-3.5">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border border-[var(--bd)] px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black leading-none",
                              meta.badgeCls,
                            )}
                          >
                            <Icon className="h-2.5 w-2.5 shrink-0" strokeWidth={2.7} />
                            <span>{item.kindLabel}</span>
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="line-clamp-3 text-[11px] sm:text-[13px] font-black leading-snug text-[var(--ink)]">
                            {item.title}
                          </div>
                          {item.dateLabel && (
                            <div className="mt-1 truncate text-[9.5px] sm:text-[10.5px] font-bold opacity-80">
                              {item.dateLabel}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "ringkasan" && (
        <section className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-3">
            <Link
              to="/tabungan"
              onMouseEnter={() => preloadRoute("/tabungan")}
              className="group rounded-[20px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] nb-interactive"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                  <PiggyBank className="h-4.5 w-4.5" strokeWidth={2.4} />
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--gray)] group-hover:text-[var(--red)]" />
              </div>
              <div className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                Tabungan Saya
              </div>
              <div className="tabular mt-0.5 text-xl font-black text-[var(--ink)]">
                {formatRupiah(stats?.tabunganSaldo || 0)}
              </div>
            </Link>

            <Link
              to="/uang-kas"
              onMouseEnter={() => preloadRoute("/uang-kas")}
              className="group rounded-[20px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] nb-interactive"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]">
                  <Coins className="h-4.5 w-4.5" strokeWidth={2.4} />
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--gray)] group-hover:text-[var(--red)]" />
              </div>
              <div className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                Total Uang Kas Saya
              </div>
              <div className="tabular mt-0.5 text-xl font-black text-[var(--ink)]">
                {formatRupiah(stats?.uangKasTotal || 0)}
              </div>
            </Link>

            <Link
              to="/absensi"
              onMouseEnter={() => preloadRoute("/absensi")}
              className="group rounded-[20px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] nb-interactive"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]">
                  <ClipboardCheck className="h-4.5 w-4.5" strokeWidth={2.4} />
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--gray)] group-hover:text-[var(--red)]" />
              </div>
              <div className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                Absensi Rutin
              </div>
              <div
                className={cn(
                  "tabular mt-0.5 text-xl font-black",
                  absensiColorClass(stats?.absensiPct ?? null),
                )}
              >
                {stats?.absensiPct !== null && stats?.absensiPct !== undefined
                  ? `${stats.absensiPct}%`
                  : "Belum ada data"}
              </div>
              {stats && stats.absensiTotal > 0 && (
                <>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                    <div
                      className={cn("h-full rounded-full", absensiBarBg(stats.absensiPct))}
                      style={{ width: `${Math.min(100, stats.absensiPct || 0)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-[11px] font-bold text-[var(--gray)]">
                    H:{stats.absensiHadir} · I:{stats.absensiIzin} · S:{stats.absensiSakit} · A:{stats.absensiAlpha}
                  </div>
                </>
              )}
            </Link>
          </div>

          <OsisPanel
            title="Hak Akses & Identitas Akun"
            subtitle="Daftar modul yang dapat kamu kelola di portal internal OSIS."
            icon={ShieldCheck}
            iconTone="green"
            action={
              <Badge variant={isSuper ? "dark" : "secondary"}>
                {isSuper ? "Penuh" : `${akses?.halaman.length || 0} modul`}
              </Badge>
            }
            contentClassName="space-y-3 text-xs"
          >
            <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5">
              <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                Email Auth
              </div>
              <div className="mt-0.5 font-mono font-bold text-[var(--ink)] break-all">
                {user.auth_email || `osis-${user.id}@osistarpanone.my.id`}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {isSuper ? (
                <Badge variant="green">Semua Halaman (*)</Badge>
              ) : akses && akses.halaman.length > 0 ? (
                akses.halaman.map((h) => (
                  <Badge key={h} variant="outline">
                    {h}
                  </Badge>
                ))
              ) : (
                <Badge variant="secondary">Read-Only (hanya lihat)</Badge>
              )}
            </div>
          </OsisPanel>
        </section>
      )}

      {activeTab === "akun" && (
        <section className="space-y-4">
          {isSimulasi && (
            <div className="flex items-center gap-2 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3.5 py-2.5 text-xs font-bold text-[var(--tone-amber-fg)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Mode Uji OSIS aktif — edit profil, username, &amp; password
                dikunci agar tidak mengubah akun aslimu.
              </span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {/* Ganti Username */}
            <OsisPanel
              title="Ganti Username"
              subtitle="Username unik 3–30 karakter dipakai saat login."
              icon={AtSign}
              iconTone="red"
            >
              <form
                onSubmit={handleSaveUsername}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    e.currentTarget.requestSubmit();
                  }
                }}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label htmlFor="prof-username">Username Baru</Label>
                  <Input
                    id="prof-username"
                    value={username}
                    maxLength={30}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username_baru"
                    disabled={savingUser || isSimulasi}
                  />
                </div>
                <Button
                  type="submit"
                  variant="yellow"
                  className="w-full"
                  disabled={savingUser || isSimulasi}
                >
                  {savingUser ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>Simpan Username</span>
                </Button>
              </form>
            </OsisPanel>

            {/* Aplikasi Android (.apk) */}
            <OsisPanel
              title="Aplikasi Android"
              subtitle="Notifikasi push native & shortcut Scan Absen QR."
              icon={Smartphone}
              iconTone="yellow"
            >
              {inApk ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--gray)]">
                      {installedApkCode
                        ? `Build #${installedApkCode}`
                        : "APK versi lama"}
                    </span>
                    {apkOutdated ? (
                      <Badge className="bg-[var(--yellow)] text-[var(--on-yellow)] border-2 border-[var(--bd)]">
                        Update v{APP_CONFIG.APK_LATEST_VERSION_NAME}
                      </Badge>
                    ) : (
                      <Badge className="bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-2 border-[var(--bd)]">
                        Versi Terbaru · v{APP_CONFIG.APK_LATEST_VERSION_NAME}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs font-semibold leading-relaxed text-[var(--gray)]">
                    {apkOutdated
                      ? APP_CONFIG.APK_RELEASE_NOTES
                      : "Aplikasi sudah versi terbaru dengan notifikasi FCM native & shortcut Scan Absen QR."}
                  </p>
                  <a
                    href={APP_CONFIG.APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "inline-flex w-full items-center justify-center gap-2 rounded-[12px] border-2 border-[var(--bd)] px-3.5 py-2 text-xs font-black shadow-[3px_3px_0_var(--sh)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                      apkOutdated
                        ? "bg-[var(--red)] text-white hover:brightness-110"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    <Download className="h-4 w-4" strokeWidth={2.5} />
                    <span>
                      {apkOutdated
                        ? `Download Update v${APP_CONFIG.APK_LATEST_VERSION_NAME}`
                        : "Download Ulang (.apk)"}
                    </span>
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-semibold leading-relaxed text-[var(--gray)]">
                    Install aplikasi Android resmi OSIS TARPAN ONE untuk
                    notifikasi realtime (meski app ditutup) dan shortcut Scan
                    Absen QR.
                  </p>
                  <a
                    href={APP_CONFIG.APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3.5 py-2 text-xs font-black text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)] transition-transform hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                  >
                    <Download className="h-4 w-4" strokeWidth={2.5} />
                    <span>
                      Download APK Android (v{APP_CONFIG.APK_LATEST_VERSION_NAME})
                    </span>
                  </a>
                </div>
              )}
            </OsisPanel>
          </div>

          {/* Ganti Password */}
          <OsisPanel
            title="Ganti Password"
            subtitle="Verifikasi password lama sebelum menetapkan password baru."
            icon={KeyRound}
            iconTone="ink"
          >
            <form
              onSubmit={handleSavePassword}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  e.currentTarget.requestSubmit();
                }
              }}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      key: "lama",
                      label: "Password Lama",
                      val: pwLama,
                      set: setPwLama,
                      placeholder: "Password sekarang",
                    },
                    {
                      key: "baru",
                      label: "Password Baru",
                      val: pwBaru,
                      set: setPwBaru,
                      placeholder: "Minimal 6 karakter",
                    },
                    {
                      key: "konfirm",
                      label: "Konfirmasi Baru",
                      val: pwKonfirm,
                      set: setPwKonfirm,
                      placeholder: "Ulangi password baru",
                    },
                  ] as const
                ).map((field) => (
                  <div key={field.key} className="space-y-1">
                    <Label htmlFor={`pw-${field.key}`}>{field.label}</Label>
                    <div className="relative">
                      <Input
                        id={`pw-${field.key}`}
                        type={showPw[field.key] ? "text" : "password"}
                        value={field.val}
                        onChange={(e) => field.set(e.target.value)}
                        placeholder={field.placeholder}
                        disabled={savingPw || isSimulasi}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowPw((prev) => ({
                            ...prev,
                            [field.key]: !prev[field.key],
                          }))
                        }
                        aria-label="Toggle password"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {showPw[field.key] ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {pwFeedback && (
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-bold",
                    pwFeedback.ok
                      ? "border-[var(--green)] bg-[var(--green-bg)] text-[var(--green)]"
                      : "border-[var(--red)] bg-[var(--red)]/10 text-[var(--red)]",
                  )}
                >
                  {pwFeedback.ok ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{pwFeedback.text}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="outline"
                disabled={savingPw || isSimulasi}
              >
                {savingPw ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>{savingPw ? "Memproses..." : "Perbarui Password"}</span>
              </Button>
            </form>
          </OsisPanel>
        </section>
      )}

      {/* ================================================================
          4. BOTTOM SHEET EDIT PROFIL (ala IG Edit Profile)
         ================================================================ */}
      <OsisSheet
        open={editSheetOpen}
        onOpenChange={setEditSheetOpen}
        title="Edit Profil"
        subtitle="Foto, nama tampilan, dan bio otomatis tersinkron ke semua modul."
        icon={Camera}
        iconTone="yellow"
        badge={fotoStatus.label}
        badgeTone="edit"
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditSheetOpen(false)}
              disabled={savingProfil}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="osisEditProfilForm"
              disabled={savingProfil || isSimulasi}
            >
              {savingProfil ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{savingProfil ? "Menyimpan..." : "Simpan Profil"}</span>
            </Button>
          </div>
        }
      >
        <form
          id="osisEditProfilForm"
          onSubmit={handleSaveProfil}
          className="space-y-5"
        >
          <FormDraftBanner
            visible={profilDraft.restored}
            savedAt={profilDraft.savedAt}
            fileCount={profilDraft.restoredFileCount}
            onDiscard={() => {
              profilDraft.clearDraft();
              setNama(user.nama || "");
              setBio(user.bio || "");
              setFotoDihapus(false);
              if (pendingUrl) URL.revokeObjectURL(pendingUrl);
              setPendingUrl(null);
              setPendingFile(null);
              toast.info("Draft profil dibuang.");
            }}
          />

          {isSimulasi && (
            <div className="flex items-center gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3 py-2 text-xs font-bold text-[var(--tone-amber-fg)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Mode Uji OSIS aktif — perubahan profil dikunci agar tidak
                mengubah akun asli.
              </span>
            </div>
          )}

          {/* Avatar Bulat Preview + Dropzone */}
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleSelectFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <div
                className="shrink-0 rounded-full p-[3px]"
                style={{
                  background:
                    "conic-gradient(from 205deg, var(--red), var(--yellow), #fb923c, var(--red))",
                }}
              >
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-[3px] border-[var(--surface)] bg-[var(--yellow)] text-xl font-black text-[var(--on-yellow)]">
                  {editPreviewSrc ? (
                    <img
                      src={editPreviewSrc}
                      alt={nama || user.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initialsName(nama || user.username)
                  )}
                </div>
              </div>

              <div
                role="button"
                tabIndex={isSimulasi ? -1 : 0}
                onClick={() => {
                  if (!isSimulasi) fileInputRef.current?.click();
                }}
                onKeyDown={(e) => {
                  if (!isSimulasi && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isSimulasi) setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (!isSimulasi) handleSelectFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex w-full flex-1 items-center gap-3 rounded-[16px] border-2 border-dashed p-3.5 transition-colors",
                  isSimulasi
                    ? "border-[var(--line)] bg-[var(--paper-2)]/60 opacity-60 cursor-not-allowed"
                    : dragOver
                      ? "border-[var(--red)] bg-[var(--red)]/10 cursor-pointer"
                      : "border-[var(--bd)] bg-[var(--paper)] hover:bg-[var(--paper-2)] cursor-pointer",
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                  <Upload className="h-4 w-4 text-[var(--red)]" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <div className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                    {editPreviewSrc
                      ? "Klik atau seret buat ganti foto"
                      : "Klik atau seret foto profil"}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--gray)]">
                    Auto-kompres sebelum upload ke R2.
                  </div>
                </div>
              </div>
            </div>

            {(pendingFile || (!fotoDihapus && fotoTersimpan)) && (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-[var(--gray)]">
                  {pendingFile
                    ? `File baru: ${pendingFile.name}`
                    : "Foto aktif tersimpan di R2."}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSimulasi}
                  onClick={handleStageRemoveFoto}
                >
                  <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Hapus Foto</span>
                </Button>
              </div>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prof-nama">Nama Lengkap *</Label>
              <Input
                id="prof-nama"
                maxLength={80}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Nama lengkap kamu"
                disabled={savingProfil || isSimulasi}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-jabatan">Jabatan</Label>
              <Input id="prof-jabatan" value={user.jabatan || "-"} disabled />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="prof-bio">Bio Singkat</Label>
              <span
                className={cn(
                  "text-xs font-extrabold",
                  bio.length >= 280 ? "text-[var(--red)]" : "text-[var(--gray)]",
                )}
              >
                {bio.length} / 300
              </span>
            </div>
            <Textarea
              id="prof-bio"
              maxLength={300}
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tulis bio singkat atau motto tugas OSIS..."
              disabled={savingProfil || isSimulasi}
            />
          </div>
        </form>
      </OsisSheet>

      {/* ================================================================
          5. DETAIL AKSI UPLOAD LIGHTBOX (saat kotak di grid diklik)
         ================================================================ */}
      <OsisDetailDialog
        open={Boolean(selectedUpload)}
        onOpenChange={(v) => {
          if (!v) setSelectedUpload(null);
        }}
        title={selectedUpload?.title || "Detail Upload"}
        subtitle={selectedUpload?.subtitle || undefined}
        icon={
          selectedUpload
            ? KIND_META[selectedUpload.kind].icon
            : CalendarDays
        }
        iconTone={
          selectedUpload ? KIND_META[selectedUpload.kind].tone : "red"
        }
        badge={
          selectedUpload ? (
            <Badge variant="yellow">{selectedUpload.kindLabel}</Badge>
          ) : undefined
        }
        size="md"
        footer={
          selectedUpload ? (
            <Link
              to={selectedUpload.to}
              onClick={() => setSelectedUpload(null)}
              className="inline-flex items-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-4 py-2 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
            >
              <span>Buka {KIND_META[selectedUpload.kind].label}</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.6} />
            </Link>
          ) : undefined
        }
      >
        {selectedUpload && (
          <div className="space-y-4">
            {selectedUpload.photos.length > 0 && (
              <div className="relative overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--inv-bg)]">
                <img
                  src={getFoto(
                    selectedUpload.photos[
                      Math.min(slideIdx, selectedUpload.photos.length - 1)
                    ],
                  )}
                  alt={selectedUpload.title}
                  className="max-h-[420px] w-full object-contain bg-black/90"
                />

                {selectedUpload.photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx((i) =>
                          i <= 0 ? selectedUpload.photos.length - 1 : i - 1,
                        )
                      }
                      aria-label="Foto sebelumnya"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={2.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx((i) =>
                          i >= selectedUpload.photos.length - 1 ? 0 : i + 1,
                        )
                      }
                      aria-label="Foto berikutnya"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--bd)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={2.6} />
                    </button>
                    <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1">
                      {selectedUpload.photos.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          aria-label={`Foto ${idx + 1}`}
                          className={cn(
                            "h-1.5 rounded-full transition-all cursor-pointer",
                            idx === slideIdx
                              ? "w-4 bg-[var(--yellow)]"
                              : "w-1.5 bg-white/55",
                          )}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {selectedUpload.description ? (
              <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-[var(--ink)]">
                {selectedUpload.description}
              </p>
            ) : (
              <p className="text-xs font-semibold italic text-[var(--gray)]">
                Tidak ada deskripsi tambahan.
              </p>
            )}
          </div>
        )}
      </OsisDetailDialog>

      {/* ================================================================
          6. ZOOM FOTO PROFIL DIALOG
         ================================================================ */}
      <OsisDetailDialog
        open={avatarZoomOpen}
        onOpenChange={setAvatarZoomOpen}
        title={user.nama || user.username}
        subtitle={`@${user.username}`}
        icon={Camera}
        iconTone="yellow"
        size="sm"
        footer={
          !isSimulasi ? (
            <Button
              type="button"
              variant="yellow"
              size="sm"
              onClick={() => {
                setAvatarZoomOpen(false);
                openEditSheet(true);
              }}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Ganti Foto</span>
            </Button>
          ) : undefined
        }
      >
        {liveAvatarSrc && (
          <div className="overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)]">
            <img
              src={liveAvatarSrc}
              alt={user.nama || user.username}
              className="aspect-square w-full object-cover"
            />
          </div>
        )}
      </OsisDetailDialog>
    </div>
  );
}
