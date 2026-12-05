import * as React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  Pin,
  PinOff,
  Search,
  UserCircle,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { APP_CONFIG } from "@/lib/config";
import {
  DASHBOARD_ITEM,
  MENU_GROUPS,
  SIDEBAR_MODULES,
  type MenuItemDef,
} from "@/lib/menu";
import { getFoto } from "@/lib/r2";
import { preloadRoute } from "@/lib/route-preload";
import { cn, initialsName } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const MAX_PINS = 6;
const CLOSED_GROUPS_KEY = "osis_internal_closed_groups";
const DEFAULT_PINS = [
  "kalender",
  "agenda",
  "program-bulanan",
  "tabungan",
  "uang-kas",
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, isSuper, angkatanAktifObj } = useAuth();
  const location = useLocation();
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const drawerPanelRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const [drawerRendered, setDrawerRendered] = React.useState(mobileOpen);
  const [drawerShown, setDrawerShown] = React.useState(false);

  // Mount saat dibuka, unmount setelah animasi slide-out (240ms) selesai
  React.useEffect(() => {
    if (mobileOpen) {
      setDrawerRendered(true);
      return;
    }
    setDrawerShown(false);
    const t = window.setTimeout(() => {
      setDrawerRendered(false);
    }, 240);
    return () => window.clearTimeout(t);
  }, [mobileOpen]);

  // Trigger slide-in setelah DOM drawer benar-benar ter-mount di posisi offscreen (-100%)
  React.useEffect(() => {
    if (!drawerRendered || !mobileOpen) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      if (drawerPanelRef.current) void drawerPanelRef.current.getBoundingClientRect();
      raf2 = requestAnimationFrame(() => {
        setDrawerShown(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [drawerRendered, mobileOpen]);

  // Tutup drawer dengan tombol Escape
  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const pinsStorageKey = `osis_internal_pins_v1_${user?.id || "anon"}`;

  const [pins, setPins] = React.useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(pinsStorageKey);
      if (raw) {
        const arr = JSON.parse(raw) as unknown;
        if (Array.isArray(arr)) return arr.map(String).slice(0, MAX_PINS);
      }
    } catch {
      // Gunakan default pins
    }
    return DEFAULT_PINS;
  });

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(pinsStorageKey);
      if (raw) {
        const arr = JSON.parse(raw) as unknown;
        if (Array.isArray(arr)) {
          setPins(arr.map(String).slice(0, MAX_PINS));
          return;
        }
      }
    } catch {
      // Abaikan
    }
    setPins(DEFAULT_PINS);
  }, [pinsStorageKey]);

  const [closedGroups, setClosedGroups] = React.useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CLOSED_GROUPS_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as unknown;
        if (Array.isArray(arr)) return arr.map(String);
      }
    } catch {
      // Default semua grup terbuka
    }
    return [];
  });

  // Shortcut "/" fokus search & "[" toggle rail desktop (persis osis-sidebar.js)
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "/") {
        if (collapsed && !mobileOpen) return;
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "[" && window.innerWidth >= 1024) {
        e.preventDefault();
        onToggleCollapse();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [collapsed, mobileOpen, onToggleCollapse]);

  // Tutup drawer mobile saat pindah halaman
  React.useEffect(() => {
    onCloseMobile();
  }, [location.pathname, onCloseMobile]);

  function togglePin(id: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setPins((prev) => {
      const exists = prev.includes(id);
      const next = exists
        ? prev.filter((x) => x !== id)
        : [id, ...prev].slice(0, MAX_PINS);
      try {
        localStorage.setItem(pinsStorageKey, JSON.stringify(next));
      } catch {
        // Abaikan
      }
      return next;
    });
  }

  function toggleGroup(groupName: string) {
    setClosedGroups((prev) => {
      const next = prev.includes(groupName)
        ? prev.filter((x) => x !== groupName)
        : [...prev, groupName];
      try {
        localStorage.setItem(CLOSED_GROUPS_KEY, JSON.stringify(next));
      } catch {
        // Abaikan
      }
      return next;
    });
  }

  const visibleModules = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return SIDEBAR_MODULES.filter((item) => {
      if (item.superOnly && !isSuper) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.group || "").toLowerCase().includes(q)
      );
    });
  }, [query, isSuper]);

  const pinnedModules = React.useMemo(() => {
    if (query.trim()) return [];
    return pins
      .map((id) => SIDEBAR_MODULES.find((m) => m.id === id))
      .filter((m): m is MenuItemDef => Boolean(m && (!m.superOnly || isSuper)));
  }, [pins, query, isSuper]);

  const isRail = collapsed && !drawerRendered;

  const renderNavLink = (item: MenuItemDef, showPinAction = true) => {
    const Icon = item.icon;
    const isPinned = pins.includes(item.id);
    const linkEl = (
      <NavLink
        key={item.id}
        to={item.path}
        end={item.path === "/"}
        onMouseEnter={() => preloadRoute(item.path)}
        onFocus={() => preloadRoute(item.path)}
        onTouchStart={() => preloadRoute(item.path)}
        className={({ isActive }) =>
          cn(
            "group relative flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-[0.84rem] font-bold transition-all duration-150",
            isRail && "justify-center px-0 h-[42px] w-[42px] mx-auto",
            isActive
              ? "bg-[var(--red)] text-white font-extrabold border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)]"
              : "text-[var(--ink)] border-2 border-transparent hover:bg-[var(--paper-2)] active:translate-x-[1px] active:translate-y-[1px]",
          )
        }
      >
        {({ isActive }) => (
          <>
            <span
              className={cn(
                "grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] border-[1.5px] transition-colors",
                isRail && "border-transparent bg-transparent",
                !isRail && isActive
                  ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                  : !isRail
                    ? "border-transparent text-[var(--gray)] group-hover:text-[var(--red)]"
                    : isActive
                      ? "text-white"
                      : "text-[var(--gray)] group-hover:text-[var(--red)]",
              )}
            >
              <Icon className="h-[16px] w-[16px]" strokeWidth={2.4} />
            </span>
            {!isRail && (
              <>
                <span className="truncate flex-1">{item.label}</span>
                {showPinAction && item.id !== "index" && (
                  <button
                    type="button"
                    onClick={(e) => togglePin(item.id, e)}
                    title={isPinned ? "Lepas pin favorit" : "Pin ke favorit"}
                    aria-label={isPinned ? "Lepas pin favorit" : "Pin ke favorit"}
                    className={cn(
                      "rounded-md p-1 opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer",
                      isPinned && "opacity-75",
                    )}
                  >
                    {isPinned ? (
                      <PinOff className="h-3.5 w-3.5" />
                    ) : (
                      <Pin className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </NavLink>
    );

    if (isRail) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      );
    }

    return linkEl;
  };

  const sidebarContent = (
    <aside
      data-osis-sidebar="1"
      className={cn(
        "flex h-full flex-col bg-[var(--surface)] border-r-[3px] border-[var(--bd)] transition-[width] duration-200 ease-out",
        isRail ? "w-[72px]" : "w-[280px]",
      )}
    >
      {/* Brand Header (tinggi 76.4px sejajar Top-Nav desktop + #osisSideCollapse 1:1) */}
      <div
        className={cn(
          "flex h-16 lg:h-[76.4px] shrink-0 items-center gap-2.5 border-b-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5",
          isRail && "justify-center px-2",
        )}
      >
        {!isRail && (
          <Link
            to="/"
            className="flex items-center gap-2.5 min-w-0 flex-1"
            title="OSIS TARPAN ONE Internal"
          >
            <img
              src="/logo.png"
              alt="Logo OSIS TARPAN ONE"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[0.92rem] font-black tracking-[-0.02em] text-[var(--ink)]">
                OSIS TARPAN ONE
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                <span className="text-[0.58rem] font-extrabold uppercase tracking-[0.09em] text-[var(--red)] whitespace-nowrap">
                  Internal
                </span>
                {angkatanAktifObj?.nama && (
                  <span className="truncate max-w-[106px] rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.5 text-[0.55rem] font-black text-[var(--on-yellow)] leading-none">
                    {angkatanAktifObj.nama}
                  </span>
                )}
              </div>
            </div>
          </Link>
        )}

        {/* Desktop Collapse Rail Button (#osisSideCollapse 1:1 osis-sidebar.js) */}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "Lebarkan Sidebar [" : "Kecilkan Sidebar ["}
          aria-label={collapsed ? "Lebarkan Sidebar" : "Kecilkan Sidebar"}
          className={cn(
            "hidden lg:grid shrink-0 place-items-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] hover:shadow-[2.5px_2.5px_0_var(--sh)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer",
            isRail ? "h-[38px] w-[38px]" : "h-8 w-8",
          )}
        >
          {collapsed ? (
            <ChevronsRight className="h-4 w-4" strokeWidth={2.5} />
          ) : (
            <ChevronsLeft className="h-4 w-4" strokeWidth={2.5} />
          )}
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu"
            className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Quick Search */}
      {!isRail && (
        <div className="px-3 pt-2.5 pb-1.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--gray)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari modul..."
              className="h-9 w-full rounded-[11px] border-2 border-[var(--line)] bg-[var(--paper-2)] pl-8 pr-8 text-xs font-bold text-[var(--ink)] placeholder:text-[var(--gray)] transition-all focus:border-[var(--bd)] focus:bg-[var(--surface)] focus:shadow-[2px_2px_0_var(--sh)] focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 grid h-5 w-5 place-items-center rounded-md bg-[var(--ink)]/10 text-[var(--ink)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 rounded-md border-[1.5px] border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-black text-[var(--gray)]">
                /
              </kbd>
            )}
          </div>
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5">
        {/* Dashboard Utama */}
        <div>{renderNavLink(DASHBOARD_ITEM, false)}</div>

        {/* Pin Favorit */}
        {!isRail && pinnedModules.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 px-2 text-[10px] font-black uppercase tracking-widest text-[var(--gray)]">
              <Pin className="h-3 w-3 text-[var(--red)]" />
              <span>Favorit</span>
            </div>
            <div className="space-y-0.5">
              {pinnedModules.map((item) => renderNavLink(item, true))}
            </div>
          </div>
        )}

        {/* Grouped Modules dengan Smooth Accordion (grid-template-rows 0.2s) */}
        {MENU_GROUPS.map((group) => {
          if (group.name === "Super Admin" && !isSuper) return null;
          const items = visibleModules.filter((m) => m.group === group.name);
          if (items.length === 0) return null;
          const isClosed = !query.trim() && closedGroups.includes(group.name);
          const GroupIcon = group.icon;

          return (
            <div key={group.name} className="space-y-1">
              {!isRail ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.name)}
                  aria-expanded={!isClosed}
                  className="flex w-full items-center justify-between rounded-[9px] px-2 py-1 text-left transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                      group.badgeClass,
                    )}
                  >
                    <GroupIcon className="h-3 w-3" />
                    {group.name}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-[var(--gray)] transition-transform duration-200",
                      isClosed && "-rotate-90",
                    )}
                  />
                </button>
              ) : (
                <div className="mx-auto my-1.5 h-[2px] w-6 rounded-full bg-[var(--line)]" />
              )}

              <div
                className={cn(
                  "osis-side-group-body",
                  !isRail && isClosed && "is-closed",
                )}
              >
                <div className="osis-side-group-inner space-y-0.5 pb-1">
                  {items.map((item) => renderNavLink(item, true))}
                </div>
              </div>
            </div>
          );
        })}

        {!isRail && visibleModules.length === 0 && (
          <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] p-4 text-center text-xs font-bold text-[var(--gray)]">
            Modul &ldquo;{query}&rdquo; tidak ditemukan.
          </div>
        )}
      </nav>

      {/* Bottom User Dock (1:1 osis-sidebar-foot) */}
      <div className="shrink-0 border-t-[2.5px] border-[var(--bd)] bg-[var(--paper)] p-2.5">
        {isRail ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link to="/profil">
                  <Avatar className="h-10 w-10">
                    {user?.foto && (
                      <AvatarImage
                        src={getFoto(user.foto)}
                        alt={user.nama}
                      />
                    )}
                    <AvatarFallback>{initialsName(user?.nama)}</AvatarFallback>
                  </Avatar>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">
                {user?.nama || "Profil Saya"}
              </TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="space-y-2">
            <Link
              to="/profil"
              onMouseEnter={() => preloadRoute("/profil")}
              onFocus={() => preloadRoute("/profil")}
              className="osis-top-ctrl flex items-center gap-2.5 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--surface)] p-2 shadow-[2.5px_2.5px_0_var(--sh)] hover:bg-[var(--paper-2)]"
            >
              <Avatar className="h-9 w-9">
                {user?.foto && (
                  <AvatarImage src={getFoto(user.foto)} alt={user.nama} />
                )}
                <AvatarFallback>{initialsName(user?.nama)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-xs font-black text-[var(--ink)]">
                  {user?.nama || user?.username}
                </div>
                <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                  {user?.jabatan || "Pengurus OSIS"}
                </div>
              </div>
              <UserCircle className="h-4 w-4 shrink-0 text-[var(--gray)]" />
            </Link>

            <a
              href={APP_CONFIG.PUBLIC_SITE_URL}
              target="_blank"
              rel="noreferrer"
              className="osis-top-ctrl flex items-center justify-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]"
            >
              <span>Buka Situs Publik</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <div className="hidden lg:block lg:sticky lg:top-0 lg:h-screen lg:shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile Drawer Overlay dengan animasi slide-in & slide-out */}
      {drawerRendered && (
        <div
          className={cn(
            "osis-drawer-wrap fixed inset-0 z-50 flex lg:hidden",
            drawerShown && "open",
          )}
        >
          <div
            className="osis-drawer-bg fixed inset-0 bg-[rgba(15,10,11,0.58)]"
            onClick={onCloseMobile}
          />
          <div
            ref={drawerPanelRef}
            className="osis-drawer-panel relative z-10 h-full"
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
