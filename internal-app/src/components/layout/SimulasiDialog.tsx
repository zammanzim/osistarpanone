import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Crown,
  Eye,
  FlaskConical,
  FolderOpen,
  GraduationCap,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildUserSimulasiState,
  fetchSuperAdminUsers,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import { useAuth } from "@/contexts/AuthContext";
import { findModuleByPath } from "@/lib/menu";
import { cn, initialsName } from "@/lib/utils";
import { resolveEffectiveHalaman, SIM_HAL_OSIS } from "@/types/auth";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface SimulasiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SimMode = "user" | "readonly" | "custom";

export function SimulasiDialog({ open, onOpenChange }: SimulasiDialogProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    userAsli,
    isSuperAsli,
    simulasi,
    isSimulasi,
    setSimulasi,
    clearSimulasi,
  } = useAuth();

  const [mode, setMode] = React.useState<SimMode>(simulasi?.mode || "user");
  const [selectedHalaman, setSelectedHalaman] = React.useState<string[]>(
    simulasi?.mode === "custom" ? simulasi.halaman || [] : [],
  );
  const [pickedUserId, setPickedUserId] = React.useState<number | null>(
    simulasi?.mode === "user" ? simulasi.target?.id ?? null : null,
  );
  const [search, setSearch] = React.useState("");
  const [angkatanFilter, setAngkatanFilter] = React.useState<string>("all");
  const [applying, setApplying] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setMode(simulasi?.mode || "user");
    setSelectedHalaman(
      simulasi?.mode === "custom" ? simulasi.halaman || [] : [],
    );
    setPickedUserId(
      simulasi?.mode === "user" ? simulasi.target?.id ?? null : null,
    );
    setSearch("");
    setAngkatanFilter("all");
  }, [open, simulasi]);

  const usersQuery = useQuery({
    queryKey: ["superadmin", "users", userAsli?.id],
    queryFn: () => fetchSuperAdminUsers(userAsli!.id),
    enabled: Boolean(open && isSuperAsli && userAsli?.id),
    staleTime: 60_000,
  });

  const allUsers = usersQuery.data || [];

  const angkatanOptions = React.useMemo(() => {
    const names = new Set<string>();
    for (const u of allUsers) {
      if (u.angkatan) names.add(u.angkatan);
    }
    return Array.from(names).sort((a, b) => b.localeCompare(a, "id"));
  }, [allUsers]);

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (angkatanFilter !== "all" && (u.angkatan || "") !== angkatanFilter) {
        return false;
      }
      if (!q) return true;
      return [u.nama, u.username, u.jabatan, u.sekbid_nama, u.angkatan].some(
        (v) => String(v || "").toLowerCase().includes(q),
      );
    });
  }, [allUsers, search, angkatanFilter]);

  const pickedUser = React.useMemo<SuperAdminUserRow | null>(
    () => allUsers.find((u) => u.id === pickedUserId) || null,
    [allUsers, pickedUserId],
  );

  const pickedEffectivePerms = React.useMemo(() => {
    if (!pickedUser) return [];
    return resolveEffectiveHalaman(pickedUser.halaman, pickedUser.jabatan);
  }, [pickedUser]);

  function toggleHalaman(key: string) {
    setSelectedHalaman((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    );
  }

  async function applyUserTarget(targetRow: SuperAdminUserRow) {
    if (applying) return;
    if (userAsli && targetRow.id === userAsli.id) {
      toast.info("Itu akun Super Admin kamu sendiri.");
      return;
    }
    setApplying(true);
    try {
      const nextSim = await buildUserSimulasiState(targetRow);
      setSimulasi(nextSim);
      const curMod = findModuleByPath(location.pathname);
      if (curMod?.superOnly && !targetRow.is_super) {
        navigate("/", { replace: true });
      }
      toast.success(`Masuk Mode Uji sebagai ${targetRow.nama || targetRow.username}.`);
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal masuk mode uji user.",
      );
    } finally {
      setApplying(false);
    }
  }

  async function handleTerapkan() {
    if (mode === "user") {
      if (!pickedUser) {
        toast.error("Pilih akun OSIS dulu ya.");
        return;
      }
      await applyUserTarget(pickedUser);
      return;
    }

    setSimulasi({
      aktif: true,
      mode,
      halaman: mode === "custom" ? selectedHalaman : [],
    });
    const curMod = findModuleByPath(location.pathname);
    if (curMod?.superOnly) {
      navigate("/", { replace: true });
    }
    toast.success(
      mode === "readonly"
        ? "Mode Uji Read-Only aktif."
        : `Mode Uji Custom (${selectedHalaman.length} modul) aktif.`,
    );
    onOpenChange(false);
  }

  function handleMatikan() {
    clearSimulasi();
    toast.success("Mode Uji dimatikan. Kembali ke akun Super Admin.");
    onOpenChange(false);
  }

  // Enter & Ctrl+Enter = Terapkan Mode Uji
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.isComposing || e.defaultPrevented) return;
      if (applying) return;
      const isCtrlEnter = e.ctrlKey || e.metaKey;
      const tgt = e.target;
      if (!isCtrlEnter && tgt instanceof HTMLButtonElement) return;
      if (mode === "user" && !pickedUser) {
        // Jika hasil cari tersisa 1 user (bukan akun sendiri), langsung masuk saat Enter
        const candidates = filteredUsers.filter((u) => u.id !== userAsli?.id);
        if (candidates.length === 1) {
          e.preventDefault();
          e.stopPropagation();
          void applyUserTarget(candidates[0]);
        }
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      void handleTerapkan();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, applying, mode, pickedUser, filteredUsers, userAsli?.id, selectedHalaman]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent raw className="max-w-2xl">
        {/* Pinned Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--line)] px-4 py-3.5 sm:px-5 sm:py-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                <FlaskConical className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <DialogTitle>Mode Uji OSIS</DialogTitle>
            </div>
            <DialogDescription className="mt-1">
              Masuk sebagai pengurus lain atau uji kombinasi hak akses tanpa
              ganti login. Berlaku khusus di tab ini.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Tutup"
            className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--red)] hover:text-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </DialogClose>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4">
          {/* 3 Mode Switcher */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  id: "user" as const,
                  icon: Users,
                  title: "Akun OSIS",
                  sub: "Lihat sbg user asli",
                },
                {
                  id: "readonly" as const,
                  icon: Eye,
                  title: "Read-Only",
                  sub: "Tanpa hak tulis",
                },
                {
                  id: "custom" as const,
                  icon: SlidersHorizontal,
                  title: "Custom Hak",
                  sub: "Pilih modul bebas",
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-[15px] border-[2.5px] border-[var(--bd)] p-2.5 sm:p-3 text-left transition-all cursor-pointer",
                    active
                      ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                      : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black">
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                    <span>{tab.title}</span>
                  </div>
                  <div className="text-[11px] font-semibold opacity-80 leading-snug">
                    {tab.sub}
                  </div>
                </button>
              );
            })}
          </div>

          {/* MODE 1: PILIH AKUN OSIS */}
          {mode === "user" && (
            <div className="space-y-3">
              {/* Search & Angkatan filter */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gray)]" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama, @username, jabatan, sekbid..."
                    className="pl-9 pr-8"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {angkatanOptions.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    onClick={() => setAngkatanFilter("all")}
                    className={cn(
                      "shrink-0 rounded-full border-2 border-[var(--bd)] px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer",
                      angkatanFilter === "all"
                        ? "bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--red)]"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    Semua ({allUsers.length})
                  </button>
                  {angkatanOptions.map((ang) => {
                    const active = angkatanFilter === ang;
                    return (
                      <button
                        key={ang}
                        type="button"
                        onClick={() => setAngkatanFilter(ang)}
                        className={cn(
                          "shrink-0 rounded-full border-2 border-[var(--bd)] px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer",
                          active
                            ? "bg-[var(--inv-bg)] text-[var(--inv-fg)] shadow-[2px_2px_0_var(--red)]"
                            : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                        )}
                      >
                        {ang}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Daftar Akun OSIS */}
              {usersQuery.isPending ? (
                <div className="flex items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] py-10 text-xs font-bold text-[var(--gray)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--red)]" />
                  <span>Memuat daftar pengurus OSIS...</span>
                </div>
              ) : usersQuery.isError ? (
                <div className="rounded-[16px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] p-3 text-xs font-bold text-[var(--tone-red-fg)]">
                  Gagal memuat daftar akun OSIS. Coba tutup dan buka lagi.
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] py-8 text-center text-xs font-bold text-[var(--gray)]">
                  Tidak ada pengurus yang cocok dengan pencarian.
                </div>
              ) : (
                <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                  {filteredUsers.map((u) => {
                    const isSelf = userAsli?.id === u.id;
                    const selected = pickedUserId === u.id;
                    const effPerms = resolveEffectiveHalaman(
                      u.halaman,
                      u.jabatan,
                    );

                    return (
                      <button
                        key={u.id}
                        type="button"
                        disabled={isSelf || applying}
                        onClick={() => setPickedUserId(u.id)}
                        onDoubleClick={() => {
                          if (!isSelf) void applyUserTarget(u);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-[15px] border-2 p-2.5 text-left transition-all",
                          isSelf
                            ? "border-[var(--line)] bg-[var(--paper-2)]/60 opacity-55 cursor-not-allowed"
                            : selected
                              ? "border-[var(--bd)] bg-[var(--yellow)]/25 shadow-[3px_3px_0_var(--sh)] cursor-pointer"
                              : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)] hover:bg-[var(--paper)] cursor-pointer",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] text-xs font-black shadow-[1.5px_1.5px_0_var(--sh)]",
                            u.is_super
                              ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                              : selected
                                ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                                : "bg-[var(--paper-2)] text-[var(--ink)]",
                          )}
                        >
                          {initialsName(u.nama || u.username)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-[13.5px] font-black text-[var(--ink)]">
                              {u.nama || u.username}
                            </span>
                            {isSelf && (
                              <span className="rounded-full border border-[var(--bd)] bg-[var(--tone-blue-bg)] px-1.5 py-0.5 text-[9.5px] font-black text-[var(--tone-blue-fg)]">
                                Kamu
                              </span>
                            )}
                            {u.is_super && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-[var(--bd)] bg-[var(--inv-bg)] px-1.5 py-0.5 text-[9.5px] font-black text-[var(--yellow)]">
                                <Crown className="h-2.5 w-2.5" />
                                Super
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                            @{u.username}
                            {u.jabatan ? ` · ${u.jabatan}` : ""}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {u.sekbid_nama && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--bd)]/60 bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                                <FolderOpen className="h-2.5 w-2.5 text-[var(--red)]" />
                                {u.sekbid_nama}
                              </span>
                            )}
                            {u.angkatan && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10px] font-bold text-[var(--gray)]">
                                <GraduationCap className="h-2.5 w-2.5" />
                                {u.angkatan}
                              </span>
                            )}
                            <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                              {u.is_super
                                ? "Akses penuh"
                                : effPerms.length > 0
                                  ? `${effPerms.length} modul`
                                  : "Read-only"}
                            </span>
                          </div>
                        </div>

                        {selected && !isSelf && (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
                            <Check className="h-3.5 w-3.5" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Preview hak efektif user terpilih */}
              {pickedUser && (
                <div className="rounded-[15px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
                      <ShieldCheck className="h-4 w-4 text-[var(--red)] shrink-0" />
                      <span>Akses efektif: {pickedUser.nama}</span>
                    </div>
                    {pickedUser.lintas_angkatan && (
                      <Badge variant="outline">Lintas Angkatan</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {pickedUser.is_super ? (
                      <Badge variant="dark">Semua Modul + Super Admin</Badge>
                    ) : pickedEffectivePerms.length === 0 ? (
                      <Badge variant="secondary">
                        Read-only (tidak ada hak tulis)
                      </Badge>
                    ) : (
                      pickedEffectivePerms.map((h) => (
                        <span
                          key={h}
                          className="rounded-md border border-[var(--bd)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]"
                        >
                          {h}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 2: READ-ONLY */}
          {mode === "readonly" && (
            <div className="rounded-[16px] border-2 border-[var(--line)] bg-[var(--paper)] p-3.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
              Simulasi <strong className="text-[var(--ink)]">OSIS Read-Only</strong>: menu Super Admin disembunyikan, semua tombol tambah/edit/hapus halaman terkunci, dan switcher lintas angkatan dikunci.
            </div>
          )}

          {/* MODE 3: CUSTOM HAK */}
          {mode === "custom" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--gray)]">
                  Hak Modul Internal ({selectedHalaman.length} dipilih)
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedHalaman([])}
                  className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
                >
                  Reset pilihan
                </button>
              </div>
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto rounded-[16px] border-2 border-[var(--line)] bg-[var(--paper)] p-3">
                {SIM_HAL_OSIS.map(([key, label]) => {
                  const active = selectedHalaman.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleHalaman(key)}
                      className="cursor-pointer"
                    >
                      <Badge variant={active ? "default" : "outline"}>
                        {label}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isSimulasi && (
            <div className="flex items-center gap-2 rounded-[14px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] px-3 py-2 text-xs font-bold text-[var(--tone-red-fg)]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Mode Uji sedang aktif
                {simulasi?.mode === "user" && simulasi.target
                  ? ` sebagai ${simulasi.target.nama} (@${simulasi.target.username})`
                  : ""}
                .
              </span>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="flex flex-col-reverse gap-2 border-t-2 border-dashed border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 shrink-0">
          <div>
            {isSimulasi && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMatikan}
                className="w-full sm:w-auto"
              >
                Kembali ke Super Admin
              </Button>
            )}
          </div>
          <Button
            onClick={() => void handleTerapkan()}
            disabled={applying || (mode === "user" && !pickedUser)}
            className="w-full sm:w-auto"
          >
            {applying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserCheck className="h-4 w-4" />
            )}
            <span>
              {mode === "user"
                ? pickedUser
                  ? `Masuk sebagai ${pickedUser.nama}`
                  : "Pilih Akun OSIS"
                : "Terapkan Mode Uji"}
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
