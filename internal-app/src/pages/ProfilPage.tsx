import * as React from "react";
import {
  AlertCircle,
  AtSign,
  Camera,
  Check,
  Crown,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  gantiOsisPassword,
  gantiOsisUsername,
  updateOsisProfil,
} from "@/api/profil";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { getFoto } from "@/lib/r2";
import { cn, initialsName } from "@/lib/utils";
import { OsisPanel } from "@/components/osis/OsisKit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function mapProfilError(err: unknown, map: Record<string, string>): string {
  const code = err instanceof Error ? err.message : String(err || "");
  for (const key of Object.keys(map)) {
    if (code.includes(key)) return map[key];
  }
  return code || "Terjadi kesalahan.";
}

export function ProfilPage() {
  const { user, akses, isSuper, isSimulasi, refreshAuth } = useAuth();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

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

  if (!user) return null;

  const fotoTersimpan = user.foto || "";
  const previewSrc = pendingFile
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
      await refreshAuth();
      void aktivitasCatat("update_profil", "Profil Saya", nama.trim(), user);
      toast.success("Profil berhasil diperbarui!");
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

  return (
    <div className="space-y-6">
      {/* Live Profile Hero Preview (.osis-hero-surface) */}
      <section className="osis-hero-surface">
        <div className="osis-stripe" aria-hidden="true" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative shrink-0 self-start">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--yellow)] text-2xl font-black text-[var(--on-yellow)] shadow-[4px_4px_0_var(--sh)]">
                {previewSrc ? (
                  <img
                    src={previewSrc}
                    alt={nama || user.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initialsName(nama || user.username)
                )}
              </div>
              <button
                type="button"
                disabled={isSimulasi}
                onClick={() => fileInputRef.current?.click()}
                title={
                  isSimulasi
                    ? "Dikunci saat Mode Uji OSIS"
                    : "Ganti foto profil"
                }
                className={cn(
                  "absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]",
                  isSimulasi
                    ? "opacity-50 cursor-not-allowed"
                    : "nb-interactive-sm cursor-pointer",
                )}
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {isSuper && (
                  <Badge variant="dark">
                    <Crown className="h-3 w-3" />
                    Super Admin
                  </Badge>
                )}
                {akses?.sekbid_nama && (
                  <Badge variant="yellow">
                    <Layers className="h-3 w-3" />
                    {akses.sekbid_nama}
                  </Badge>
                )}
                {(user.angkatan || akses?.angkatan) && (
                  <Badge variant="outline">
                    <GraduationCap className="h-3 w-3 text-[var(--red)]" />
                    {user.angkatan || akses?.angkatan}
                    {akses?.lintas_angkatan ? " · Lintas" : ""}
                  </Badge>
                )}
              </div>

              <div>
                <h2 className="truncate text-2xl font-black tracking-tight">
                  {nama.trim() || user.username}
                </h2>
                <p className="text-sm font-bold text-[var(--gray)]">
                  @{user.username} · {user.jabatan || "Pengurus OSIS"}
                </p>
              </div>

              <p
                className={cn(
                  "text-sm font-medium",
                  bio.trim()
                    ? "text-[var(--ink)]"
                    : "text-[var(--gray)] italic",
                )}
              >
                {bio.trim() || "Belum ada bio."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="osis-cols">
        {/* Kiri 70%: Edit Identitas & Foto Profil */}
        <section className="osis-main">
          <OsisPanel
            title="Identitas & Foto Profil"
            subtitle="Perubahan langsung tersinkron ke profil pengurus di seluruh modul."
            icon={Camera}
            iconTone="yellow"
            action={<Badge variant={fotoStatus.variant}>{fotoStatus.label}</Badge>}
          >
            <form
              onSubmit={handleSaveProfil}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  e.currentTarget.requestSubmit();
                }
              }}
              className="space-y-5"
            >
              {isSimulasi && (
                <div className="flex items-center gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] px-3 py-2 text-xs font-bold text-[var(--tone-amber-fg)]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    Mode Uji OSIS aktif — edit profil, username, &amp; password
                    dikunci agar tidak mengubah akun aslimu.
                  </span>
                </div>
              )}
              {/* Dropzone Foto */}
              <div className="space-y-2">
                <Label>Foto Profil (R2)</Label>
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
                    "flex items-center gap-4 rounded-[18px] border-[2.5px] border-dashed p-4 transition-colors",
                    isSimulasi
                      ? "border-[var(--line)] bg-[var(--paper-2)]/60 opacity-60 cursor-not-allowed"
                      : dragOver
                        ? "border-[var(--red)] bg-[var(--red)]/10 cursor-pointer"
                        : "border-[var(--bd)] bg-[var(--paper)] hover:bg-[var(--paper-2)] cursor-pointer",
                  )}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                    <Upload className="h-5 w-5 text-[var(--red)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold">
                      {previewSrc
                        ? "Klik atau seret untuk ganti foto"
                        : "Klik atau seret foto profil ke sini"}
                    </div>
                    <div className="text-xs font-medium text-[var(--gray)]">
                      Otomatis dikompres di browser sebelum upload ke R2.
                    </div>
                  </div>
                </div>

                {(pendingFile || (!fotoDihapus && fotoTersimpan)) && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-semibold text-[var(--gray)]">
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

              <div className="grid gap-4 sm:grid-cols-2">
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
                  <Input
                    id="prof-jabatan"
                    value={user.jabatan || "-"}
                    disabled
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="prof-bio">Bio Singkat</Label>
                  <span
                    className={cn(
                      "text-xs font-extrabold",
                      bio.length >= 280
                        ? "text-[var(--red)]"
                        : "text-[var(--gray)]",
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

              <Button type="submit" disabled={savingProfil || isSimulasi}>
                {savingProfil ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{savingProfil ? "Menyimpan..." : "Simpan Profil"}</span>
              </Button>
            </form>
          </OsisPanel>
        </section>

        {/* Kanan 30%: Akun, Username & Password */}
        <aside className="osis-side">
          {/* Hak Akses Summary */}
          <OsisPanel
            title="Akun & Hak Akses"
            icon={ShieldCheck}
            iconTone="green"
            action={
              <Badge variant={isSuper ? "dark" : "secondary"}>
                {isSuper ? "Penuh" : `${akses?.halaman.length || 0} modul`}
              </Badge>
            }
            contentClassName="space-y-3 text-xs"
          >
              <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2">
                <div className="font-extrabold uppercase tracking-wider text-[var(--gray)]">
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
                className="flex gap-2"
              >
                <Input
                  value={username}
                  maxLength={30}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username_baru"
                  disabled={savingUser || isSimulasi}
                />
                <Button
                  type="submit"
                  variant="yellow"
                  disabled={savingUser || isSimulasi}
                >
                  {savingUser ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>Simpan</span>
                </Button>
              </form>
          </OsisPanel>

          {/* Ganti Password */}
          <OsisPanel
            title="Ganti Password"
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
                className="space-y-3"
              >
                {(
                  [
                    {
                      key: "lama",
                      label: "Password Lama",
                      val: pwLama,
                      set: setPwLama,
                      placeholder: "Masukkan password sekarang",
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
                      label: "Konfirmasi Password Baru",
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
                  className="w-full"
                  disabled={savingPw || isSimulasi}
                >
                  {savingPw ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>
                    {savingPw ? "Memproses..." : "Perbarui Password"}
                  </span>
                </Button>
              </form>
          </OsisPanel>
        </aside>
      </div>
    </div>
  );
}
