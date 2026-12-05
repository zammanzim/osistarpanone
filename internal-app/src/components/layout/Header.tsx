import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  Eye,
  FlaskConical,
  GraduationCap,
  Home,
  IdCard,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  MoreVertical,
} from "lucide-react";
import { toast } from "sonner";
import {
  catatOsisVisitor,
  fetchOsisVisitorList,
  tanggalWibKey,
} from "@/api/visitor";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { APP_CONFIG } from "@/lib/config";
import { findModuleByPath } from "@/lib/menu";
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushSubscriptionState,
  subscribePushStateChange,
  syncExistingPushSubscription,
  type PushSubState,
} from "@/lib/push-api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SimulasiDialog } from "./SimulasiDialog";
import { VisitorPopup } from "./VisitorPopup";

interface HeaderProps {
  onOpenMobile: () => void;
}

/**
 * Header Internal OSIS 1:1 (paritas osis/*.html + osis-header.js + osis-visitor.js):
 * - Mobile (<1024px): Hamburger + Brand (logo + modul) | kanan: User Chip kuning + Titik-Tiga
 * - Desktop (>=1024px, tinggi 76.4px): Ikon merah + Judul halaman | kanan: Visitor Pill + Beranda + User Chip kuning + Titik-Tiga
 * - Titik-Tiga (rotate 90deg + cascade stagger): Angkatan Switcher, (HP: Beranda & Visitor), Mode Gelap toggle, (Super: Mode Uji OSIS toggle), Keluar
 */
export function Header({ onOpenMobile }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, setTheme } = useTheme();
  const {
    user,
    angkatanList,
    angkatanAktif,
    angkatanAktifObj,
    isLintasAngkatan,
    isSuperAsli,
    isSimulasi,
    setAngkatanAktif,
    clearSimulasi,
    logout,
  } = useAuth();

  const [moreOpen, setMoreOpen] = React.useState(false);
  const [visitorOpen, setVisitorOpen] = React.useState(false);
  const [simDialogOpen, setSimDialogOpen] = React.useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = React.useState(false);
  const [pushState, setPushState] = React.useState<PushSubState>("mati");
  const [pushBusy, setPushBusy] = React.useState(false);
  const moreWrapRef = React.useRef<HTMLDivElement>(null);

  // Sinkron status Web Push perangkat + auto-sync subscription aktif ke DB (mode OSIS)
  React.useEffect(() => {
    let alive = true;
    const refreshPush = () => {
      void getPushSubscriptionState().then((st) => {
        if (alive) setPushState(st);
      });
    };
    refreshPush();
    void syncExistingPushSubscription(user);
    const unsub = subscribePushStateChange(refreshPush);
    return () => {
      alive = false;
      unsub();
    };
  }, [user]);

  async function handleTogglePush(checked: boolean) {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (checked) {
        await enablePushNotifications(user);
        toast.success("Notifikasi HP aktif (mode OSIS — info internal)!");
      } else {
        await disablePushNotifications();
        toast.info("Notifikasi HP dimatikan.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah notifikasi.",
      );
    } finally {
      setPushBusy(false);
    }
  }

  const currentMod = findModuleByPath(location.pathname);
  const PageIcon = currentMod?.icon || LayoutGrid;
  const pageTitle = currentMod?.label || "Dashboard";
  const pageSub = currentMod?.group || "Dashboard Khusus";

  // Catat kunjungan & muat daftar pengunjung OSIS (paritas OsisVisitor)
  const visitorQuery = useQuery({
    queryKey: ["osis-visitor", user?.id, angkatanAktif],
    queryFn: () => fetchOsisVisitorList(user!.id, angkatanAktif),
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  React.useEffect(() => {
    if (!user?.id) return;
    const slug =
      location.pathname === "/"
        ? "osis/index"
        : `osis/${location.pathname.replace(/^\/+/, "")}`;
    void catatOsisVisitor(user, slug).then(() => {
      void visitorQuery.refetch();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, user?.id]);

  const visitorHariIni = React.useMemo(() => {
    const rows = visitorQuery.data || [];
    const today = tanggalWibKey(Date.now());
    return rows.filter((r) => tanggalWibKey(r.last_seen) === today).length;
  }, [visitorQuery.data]);

  // Tutup dropdown titik-tiga saat klik di luar / tekan Escape / pindah route
  React.useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    if (!moreOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const tgt = e.target as Element | null;
      if (
        tgt?.closest?.(
          "[data-osis-dd-portal], [data-radix-popper-content-wrapper]",
        )
      ) {
        return;
      }
      if (
        moreWrapRef.current &&
        !moreWrapRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (
          document.querySelector(
            '[data-osis-dd-portal="open"], [data-radix-select-viewport]',
          )
        ) {
          return;
        }
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  function openVisitorModal() {
    setMoreOpen(false);
    setVisitorOpen(true);
    void visitorQuery.refetch();
  }

  async function handleLogout() {
    setLogoutDialogOpen(false);
    await logout();
    toast.success("Berhasil keluar dari portal internal.");
    navigate("/login", { replace: true });
  }

  const displayName = (user?.nama || user?.username || "Akun").trim();
  const chipTitle = `${user?.jabatan || "Anggota OSIS"} — klik untuk buka profil`;

  // Cascade stagger delay helper (paritas osis-header.js: 0.03s + idx * 0.04s)
  const staggerStyle = (idx: number): React.CSSProperties => ({
    transitionDelay: moreOpen ? `${(0.03 + idx * 0.04).toFixed(2)}s` : "0s",
  });

  return (
    <>
      <header
        data-osis-header="1"
        className="sticky top-0 z-30 print:hidden flex h-16 lg:h-[76.4px] items-center justify-between gap-2.5 border-b-[3px] border-[var(--bd)] bg-[var(--surface)] px-3 sm:px-5"
      >
        {/* KIRI: Mobile = Hamburger + Brand; Desktop = Ikon Merah + Judul Halaman Besar */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobile}
            title="Menu OSIS"
            aria-label="Buka menu OSIS"
            className="osis-top-ctrl grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] lg:hidden cursor-pointer"
          >
            <Menu className="h-[18px] w-[18px]" strokeWidth={2.5} />
          </button>

          {/* Mobile Brand (.brand — disembunyikan di desktop seperti osis2.css) */}
          <Link
            to="/"
            className="flex items-center gap-2.5 min-w-0 lg:hidden"
          >
            <div className="h-10 w-10 sm:h-11 sm:w-11 shrink-0">
              <img
                src="/logo.png"
                alt="Logo OSIS"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <h2 className="truncate text-sm sm:text-base font-black uppercase tracking-[-0.02em] text-[var(--ink)]">
                {pageTitle}
              </h2>
              <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] text-[var(--red)]">
                {pageSub}
              </p>
            </div>
          </Link>

          {/* Desktop Page Title (.osis-top-judul — 1:1 osis2.css) */}
          <div className="hidden lg:flex items-center gap-2.5 min-w-0">
            <PageIcon
              className="h-5 w-5 shrink-0 text-[var(--red)]"
              strokeWidth={2.5}
            />
            <h1 className="truncate text-[1.45rem] font-black tracking-[-0.02em] text-[var(--ink)] leading-none">
              {pageTitle}
            </h1>
          </div>
        </div>

        {/* SLOT SEARCH TOP-NAV (diisi portal OsisSearchBar, paritas osis-header.js) */}
        <div id="osisHeaderSearchSlot" className="contents" />

        {/* KANAN (.top-nav-extra): Visitor Pill + Beranda + User Chip Kuning + Titik-Tiga */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Simulasi indikator cepat saat aktif */}
          {isSimulasi && (
            <button
              type="button"
              onClick={clearSimulasi}
              title="Mode Uji OSIS aktif — klik untuk matikan"
              className="osis-top-ctrl hidden sm:inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--red)] px-2.5 py-1.5 text-[11px] font-black text-white shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Uji Aktif</span>
            </button>
          )}

          {/* 1. Visitor Trigger Pill (Desktop >700px; di HP masuk titik-tiga) */}
          <button
            type="button"
            onClick={openVisitorModal}
            title="Pengunjung hari ini"
            className="osis-top-ctrl hidden md:inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2 text-[0.8rem] font-black text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer"
          >
            <Eye className="h-4 w-4 text-[var(--red)]" strokeWidth={2.4} />
            <span className="tabular">
              {visitorQuery.isPending
                ? "-"
                : visitorHariIni.toLocaleString("id-ID")}
            </span>
          </button>

          {/* 2. Tombol Beranda (Desktop >700px; di HP masuk titik-tiga) */}
          <a
            href={APP_CONFIG.PUBLIC_SITE_URL}
            target="_blank"
            rel="noreferrer"
            className="osis-top-ctrl hidden md:inline-flex items-center gap-1.5 rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3 py-2 text-[0.8rem] font-black text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)]"
          >
            <Home className="h-3.5 w-3.5 text-[var(--ink)]" strokeWidth={2.5} />
            <span>Beranda</span>
          </a>

          {/* 3. User Chip Kuning (a.user-chip — klik langsung buka /profil) */}
          <Link
            to="/profil"
            title={chipTitle}
            className="osis-top-ctrl inline-flex max-w-[140px] sm:max-w-[168px] items-center gap-1.5 rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-3 py-2 text-[0.8rem] font-extrabold text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)]"
          >
            <IdCard className="h-4 w-4 shrink-0" strokeWidth={2.4} />
            <span className="truncate">{displayName}</span>
          </Link>

          {/* 4. Titik-Tiga (#osisMoreWrap / #osisMoreBtn / #osisMoreMenu) */}
          <div ref={moreWrapRef} className="relative inline-flex">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              title="Menu"
              aria-label="Menu lainnya"
              aria-expanded={moreOpen}
              className={cn(
                "osis-more-btn relative grid h-10 w-10 place-items-center rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer",
                moreOpen && "active",
              )}
            >
              <MoreVertical className="h-[18px] w-[18px]" strokeWidth={2.5} />
              {pushState === "mati" && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--red)]"
                />
              )}
            </button>

            <div
              className={cn("osis-more-menu", moreOpen && "open")}
              role="menu"
              aria-hidden={!moreOpen}
            >
              {/* Angkatan Box (.ang-more-box) di paling atas */}
              <div className="ang-more-box">
                <div className="flex items-center gap-1.5 text-[0.65rem] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
                  {isLintasAngkatan ? (
                    <Layers className="h-3 w-3 text-[var(--red)]" />
                  ) : (
                    <GraduationCap className="h-3 w-3 text-[var(--red)]" />
                  )}
                  <span>
                    {isLintasAngkatan ? "Angkatan Aktif" : "Angkatan"}
                  </span>
                </div>

                {isLintasAngkatan && angkatanList.length > 0 ? (
                  <OsisDropdown
                    ariaLabel="Pilih angkatan"
                    title="Ganti angkatan aktif"
                    variant="yellow"
                    size="sm"
                    value={angkatanAktif ? String(angkatanAktif) : ""}
                    options={angkatanList.map((a) => ({
                      value: String(a.id),
                      label: `${a.nama}${a.aktif === false ? " (Arsip)" : ""}`,
                    }))}
                    onChange={(val) => {
                      const id = Number(val || 0);
                      if (!id || id === angkatanAktif) return;
                      setAngkatanAktif(id);
                      const picked = angkatanList.find(
                        (x) => Number(x.id) === id,
                      );
                      toast.info(
                        `Scope dialihkan ke ${picked?.nama || "Angkatan " + id}`,
                      );
                      setMoreOpen(false);
                    }}
                  />
                ) : (
                  <div
                    title="Angkatan terkunci ke akunmu"
                    className="flex items-center gap-2 rounded-[10px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
                  >
                    <span className="truncate">
                      {angkatanAktifObj?.nama || user?.angkatan || "OSIS"}
                    </span>
                  </div>
                )}
              </div>

              {/* Mobile-only: Beranda (<=700px) */}
              <a
                href={APP_CONFIG.PUBLIC_SITE_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMoreOpen(false)}
                style={staggerStyle(0)}
                className="osis-more-item md:!hidden"
              >
                <span className="inline-flex items-center gap-2">
                  <Home className="h-3.5 w-3.5" />
                  <span>Beranda</span>
                </span>
              </a>

              {/* Mobile-only: Visitor (<=700px) */}
              <button
                type="button"
                onClick={openVisitorModal}
                style={staggerStyle(1)}
                className="osis-more-item md:!hidden"
              >
                <span className="inline-flex items-center gap-2">
                  <Eye className="h-3.5 w-3.5 text-[var(--red)]" />
                  <span>Visitor</span>
                </span>
                <b className="tabular font-black text-[var(--ink)]">
                  {visitorQuery.isPending
                    ? "-"
                    : visitorHariIni.toLocaleString("id-ID")}
                </b>
              </button>

              {/* Notifikasi HP Toggle Switch */}
              {pushState !== "tak-dukung" && (
                <label
                  style={staggerStyle(2)}
                  title={
                    pushState === "diblokir"
                      ? "Izin notifikasi diblokir di Pengaturan HP/browser"
                      : "Terima notifikasi push di perangkat ini"
                  }
                  className={cn("osis-more-item", pushBusy && "opacity-65")}
                >
                  <span className="inline-flex items-center gap-2">
                    {pushState === "diblokir" ? (
                      <BellOff className="h-3.5 w-3.5 text-[var(--gray)]" />
                    ) : (
                      <Bell className="h-3.5 w-3.5 text-[var(--red)]" />
                    )}
                    <span>
                      {pushState === "diblokir"
                        ? "Notif Diblokir"
                        : "Notifikasi HP"}
                    </span>
                  </span>
                  <span className="osis-toggle-wrap">
                    <input
                      type="checkbox"
                      checked={pushState === "aktif"}
                      disabled={pushBusy || pushState === "diblokir"}
                      onChange={(e) => void handleTogglePush(e.target.checked)}
                    />
                    <span className="osis-toggle-slider" />
                  </span>
                </label>
              )}

              {/* Mode Gelap Toggle Switch */}
              <label
                style={staggerStyle(3)}
                className="osis-more-item"
              >
                <span className="inline-flex items-center gap-2">
                  <Moon className="h-3.5 w-3.5" />
                  <span>Mode Gelap</span>
                </span>
                <span className="osis-toggle-wrap">
                  <input
                    type="checkbox"
                    checked={isDark}
                    onChange={(e) =>
                      setTheme(e.target.checked ? "dark" : "light")
                    }
                  />
                  <span className="osis-toggle-slider" />
                </span>
              </label>

              {/* Super Admin: Mode Uji OSIS Toggle Switch */}
              {isSuperAsli && (
                <label
                  style={staggerStyle(4)}
                  title="Uji tampilan sebagai pengurus OSIS biasa"
                  className="osis-more-item"
                >
                  <span className="inline-flex items-center gap-2">
                    <FlaskConical className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>Mode Uji OSIS</span>
                  </span>
                  <span className="osis-toggle-wrap">
                    <input
                      type="checkbox"
                      checked={isSimulasi}
                      onChange={(e) => {
                        setMoreOpen(false);
                        if (e.target.checked) {
                          setSimDialogOpen(true);
                        } else {
                          clearSimulasi();
                          toast.info("Mode Uji OSIS dimatikan.");
                        }
                      }}
                    />
                    <span className="osis-toggle-slider" />
                  </span>
                </label>
              )}

              {/* Keluar */}
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setLogoutDialogOpen(true);
                }}
                style={staggerStyle(isSuperAsli ? 5 : 4)}
                className="osis-more-item danger"
              >
                <span className="inline-flex items-center gap-2">
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Popup Pengunjung OSIS (1:1 OsisVisitor) */}
      <VisitorPopup
        open={visitorOpen}
        onOpenChange={setVisitorOpen}
        rows={visitorQuery.data || []}
        isLoading={visitorQuery.isPending}
      />

      {/* Simulasi Pengurus Dialog (Super Admin) */}
      <SimulasiDialog open={simDialogOpen} onOpenChange={setSimDialogOpen} />

      {/* Konfirmasi Logout */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Keluar dari Portal Internal?</DialogTitle>
            <DialogDescription>
              Sesi login akun <strong>{user?.nama || user?.username}</strong>{" "}
              akan diakhiri di perangkat ini.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setLogoutDialogOpen(false)}
            >
              Batal
            </Button>
            <Button variant="destructive" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Ya, Keluar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
