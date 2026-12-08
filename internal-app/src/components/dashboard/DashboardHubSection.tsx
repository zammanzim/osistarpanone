import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Clock,
  Pencil,
  Pin,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { MAX_PINS, type MenuItemDef } from "@/lib/menu";
import { getFoto } from "@/lib/r2";
import { preloadRoute } from "@/lib/route-preload";
import { cn, initialsName } from "@/lib/utils";
import type { OsisUser } from "@/types/auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { iconToneForModule, type ForeignGreeting } from "./dashboard-helpers";
import type { KalenderBannerItem } from "./dashboard-stats";

export interface DashboardHubSectionProps {
  user: OsisUser | null;
  angkatanNama?: string | null;
  jakartaTime: string;
  jakartaDateShort: string;
  sapaan: ForeignGreeting;
  namaDepan: string;
  onCycleGreeting: () => void;
  firstToday: KalenderBannerItem | undefined;
  hariIniTotal: number;
  besokFirst: KalenderBannerItem | undefined;
  santaiQuote: string;
  canEditQuotes: boolean;
  onOpenQuotesSheet: () => void;
  favoriteModules: MenuItemDef[];
  isSuper: boolean;
  sekbidId: number | null | undefined;
  bisa: (halaman: string) => boolean;
  onOpenFavSheet: () => void;
}

export function DashboardHubSection({
  user,
  angkatanNama,
  jakartaTime,
  jakartaDateShort,
  sapaan,
  namaDepan,
  onCycleGreeting,
  firstToday,
  hariIniTotal,
  besokFirst,
  santaiQuote,
  canEditQuotes,
  onOpenQuotesSheet,
  favoriteModules,
  isSuper,
  sekbidId,
  bisa,
  onOpenFavSheet,
}: DashboardHubSectionProps) {
  return (
    <section className="w-full min-w-0 pt-4 sm:pt-8 space-y-7 sm:space-y-9">
      {/* Header Sapaan Tengah yang Lega */}
      <div className="mx-auto flex w-full max-w-[740px] min-w-0 flex-col items-center text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/profil"
            onMouseEnter={() => preloadRoute("/profil")}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] py-1 pl-1.5 pr-3 text-[11.5px] font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
          >
            <Avatar className="h-5 w-5 shrink-0 border-[1.5px] border-[var(--bd)]">
              {user?.foto && (
                <AvatarImage src={getFoto(user.foto)} alt={user.nama} />
              )}
              <AvatarFallback className="text-[9px] font-black">
                {initialsName(user?.nama)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate max-w-[160px]">
              {user?.jabatan || "Pengurus OSIS"}
            </span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-1 text-[11.5px] font-extrabold text-[var(--ink)]">
            <Clock
              className="h-3.5 w-3.5 text-[var(--red)]"
              strokeWidth={2.5}
            />
            <span className="tabular font-black">{jakartaTime} WIB</span>
            <span className="text-[var(--gray)]">· {jakartaDateShort}</span>
          </span>

          {angkatanNama && (
            <span className="inline-flex items-center rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-1 text-[11px] font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
              {angkatanNama}
            </span>
          )}
        </div>

        <h1 className="mt-5 text-[clamp(2.4rem,9.2vw,3.5rem)] font-black leading-[1.04] tracking-[-0.03em] text-[var(--ink)] break-words [overflow-wrap:anywhere]">
          <bdi
            onClick={onCycleGreeting}
            title={`Bahasa ${sapaan.lang} · klik buat ganti`}
            className="cursor-pointer select-none"
          >
            {sapaan.text}
          </bdi>
          , <span className="text-[var(--red)]">{namaDepan}</span>.
        </h1>

        <p className="mt-3 max-w-[52ch] text-[13.5px] sm:text-[15px] font-semibold leading-relaxed text-[var(--gray)]">
          {firstToday ? (
            <>
              Hari ini ada{" "}
              <a
                href="#fokus-hari-ini"
                className="font-extrabold text-[var(--ink)] underline decoration-[var(--red)] decoration-2 underline-offset-4 hover:text-[var(--red)]"
              >
                {hariIniTotal} agenda
              </a>{" "}
              — mulai dari{" "}
              <span className="font-extrabold text-[var(--ink)]">
                {firstToday.judul}
              </span>
              .
            </>
          ) : besokFirst ? (
            <>
              Besok ada{" "}
              <a
                href="#fokus-hari-ini"
                className="font-extrabold text-[var(--ink)] underline decoration-[var(--red)] decoration-2 underline-offset-4 hover:text-[var(--red)]"
              >
                {besokFirst.judul}
              </a>{" "}
              — siap-siap dari sekarang ya.
            </>
          ) : (
            santaiQuote
          )}
          {canEditQuotes && (
            <button
              type="button"
              onClick={onOpenQuotesSheet}
              title="Edit quotes santai (Global)"
              aria-label="Edit quotes santai"
              className="ml-1.5 inline-flex h-6 w-6 align-middle items-center justify-center rounded-[8px] border-[1.5px] border-[var(--line)] bg-[var(--surface)] text-[var(--gray)] transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
            >
              <Pencil className="h-3 w-3" strokeWidth={2.5} />
            </button>
          )}
        </p>
      </div>

      {/* Kartu Menu Favorit (lebih gede & sinkron dengan pin Sidebar) */}
      <div className="mx-auto w-full max-w-[1060px] min-w-0 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
              <Pin className="h-3.5 w-3.5" strokeWidth={2.6} />
            </span>
            <span className="truncate text-xs sm:text-[13px] font-black uppercase tracking-[0.08em] text-[var(--ink)]">
              Menu Favorit
            </span>
            <span className="tabular rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-black text-[var(--gray)]">
              {favoriteModules.length}/{MAX_PINS}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenFavSheet}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] hover:shadow-[3.5px_3.5px_0_var(--sh)] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--red)]" />
            <span>Atur Favorit</span>
          </button>
        </div>

        {favoriteModules.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 bg-[var(--surface)] px-6 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)] shadow-[2.5px_2.5px_0_var(--sh)]">
              <Pin className="h-5 w-5" />
            </span>
            <div>
              <div className="text-base font-black">
                Belum ada menu favorit dipilih
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
                Pilih sampai {MAX_PINS} halaman yang paling sering kamu buka
                biar langsung tampil di sini.
              </p>
            </div>
            <Button variant="yellow" onClick={onOpenFavSheet}>
              <Plus className="h-4 w-4" />
              <span>Pilih Menu Favorit</span>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 min-w-0">
            {favoriteModules.map((mod) => {
              const Icon = mod.icon;
              const canManage = mod.superOnly
                ? isSuper
                : mod.permission
                  ? isSuper ||
                    bisa(mod.permission) ||
                    ((mod.permission === "agenda" ||
                      mod.permission === "kalender" ||
                      mod.permission === "program") &&
                      Boolean(sekbidId))
                  : false;

              return (
                <Link
                  key={mod.id}
                  to={mod.path}
                  onMouseEnter={() => preloadRoute(mod.path)}
                  onFocus={() => preloadRoute(mod.path)}
                  className="group flex min-h-[146px] sm:min-h-[168px] min-w-0 flex-col justify-between gap-4 rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-6 shadow-[5px_5px_0_var(--sh)] nb-interactive"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-[15px] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] transition-transform duration-150 group-hover:-rotate-3",
                        iconToneForModule(mod),
                      )}
                    >
                      <Icon
                        className="h-6 w-6 sm:h-7 sm:w-7"
                        strokeWidth={2.4}
                      />
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManage && !isSuper && (
                        <span
                          title="Kamu bisa mengelola modul ini"
                          className="h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-[var(--green)]"
                        />
                      )}
                      <ArrowUpRight className="h-5 w-5 text-[var(--gray)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--red)]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-base sm:text-[1.15rem] font-black leading-tight tracking-[-0.02em] text-[var(--ink)] group-hover:text-[var(--red)] transition-colors">
                      {mod.label}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-xs sm:text-[13px] font-semibold leading-snug text-[var(--gray)]">
                      {mod.description}
                    </p>
                  </div>
                </Link>
              );
            })}

            {/* Slot Tambah Favorit otomatis kalau belum penuh 6 */}
            {favoriteModules.length < MAX_PINS && (
              <button
                type="button"
                onClick={onOpenFavSheet}
                className="group flex min-h-[146px] sm:min-h-[168px] min-w-0 flex-col items-center justify-center gap-2.5 rounded-[22px] border-[3px] border-dashed border-[var(--bd)]/55 bg-[var(--paper)] p-4 sm:p-6 text-center transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-[var(--bd)] hover:bg-[var(--surface)] hover:shadow-[4px_4px_0_var(--sh)] cursor-pointer"
              >
                <span className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-[15px] border-2 border-dashed border-[var(--bd)]/65 bg-[var(--surface)] text-[var(--gray)] transition-colors group-hover:border-solid group-hover:bg-[var(--yellow)] group-hover:text-[var(--on-yellow)]">
                  <Plus className="h-6 w-6" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-black text-[var(--ink)]">
                    Tambah Favorit
                  </div>
                  <div className="mt-0.5 text-[11.5px] font-semibold text-[var(--gray)]">
                    Sisa {MAX_PINS - favoriteModules.length} slot kosong
                  </div>
                </div>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
