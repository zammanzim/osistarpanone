import {
  ChevronRight,
  Copy,
  Eye,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import type { UangKasMemberSummary } from "@/api/uang-kas";
import { cn, formatRupiah, initialsName } from "@/lib/utils";
import {
  bindContextMenu,
  copyToClipboard,
} from "@/components/osis/OsisContextMenu";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UangKasSaldoCard } from "./UangKasSidebarSummary";
import {
  progressAvatarToneClass,
  progressBarColorClass,
  type SortMode,
  type StatusFilter,
  type UangKasStats,
} from "./uang-kas-helpers";

export interface UangKasMembersPanelProps {
  stats: UangKasStats;
  membersAllCount: number;
  membersLingkupCount: number;
  setoranCount: number;
  filteredMembers: UangKasMemberSummary[];
  hanyaSaya: boolean;
  selfMember: UangKasMemberSummary | null;
  showLingkupToggle: boolean;
  isLoading: boolean;
  canManage: boolean;
  q: string;
  onChangeQ: (v: string) => void;
  statusFilter: StatusFilter;
  onChangeStatusFilter: (v: StatusFilter) => void;
  sortBy: SortMode;
  onChangeSortBy: (v: SortMode) => void;
  hasFilters: boolean;
  onResetFilters: () => void;
  onToggleLingkup: () => void;
  onOpenDetail: (nama: string) => void;
  onOpenSetor: (nama?: string) => void;
}

export function UangKasMembersPanel({
  stats,
  membersAllCount,
  membersLingkupCount,
  setoranCount,
  filteredMembers,
  hanyaSaya,
  selfMember,
  showLingkupToggle,
  isLoading,
  canManage,
  q,
  onChangeQ,
  statusFilter,
  onChangeStatusFilter,
  sortBy,
  onChangeSortBy,
  hasFilters,
  onResetFilters,
  onToggleLingkup,
  onOpenDetail,
  onOpenSetor,
}: UangKasMembersPanelProps) {
  return (
    <section className="osis-main">
      <div className="min-[960px]:hidden">
        <UangKasSaldoCard
          stats={stats}
          membersCount={membersLingkupCount}
          setoranCount={setoranCount}
          hanyaSaya={hanyaSaya}
          selfMember={selfMember}
        />
      </div>

      {/* Top-Nav Integrated Search & Filter Drawer (disembunyikan saat mode hanya saya) */}
      {!hanyaSaya && (
        <>
          <OsisSearchBar
        value={q}
        onChange={onChangeQ}
        placeholder="Cari nama anggota..."
        filterTitle="Filter & Urutkan"
        activeFilterCount={
          (statusFilter !== "semua" ? 1 : 0) + (sortBy !== "nama" ? 1 : 0)
        }
        showReset={hasFilters}
        onReset={onResetFilters}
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
                onClick={() => onChangeStatusFilter(st.key)}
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
            onChange={(val) => onChangeSortBy(val as SortMode)}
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
                onClick={() => onChangeStatusFilter(st.key)}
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
              onClick={onResetFilters}
              className="h-6 px-2 text-xs text-[var(--red)]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          )}
        </div>

        <span className="tabular text-xs font-extrabold text-[var(--gray)]">
          {filteredMembers.length} anggota
        </span>
      </div>
        </>
      )}

      {/* Daftar Card Anggota Mandiri (tanpa card pembungkus luar) */}
      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3px_3px_0_var(--sh)]"
            >
              <Skel className="h-10 w-10 shrink-0 rounded-[12px]" />
              <div className="flex-1 space-y-2 min-w-0">
                <Skel className="h-4 w-40 max-w-[70%]" />
                <Skel className="h-2.5 w-full rounded-full" />
              </div>
              <Skel className="h-5 w-20 shrink-0" />
            </div>
          ))}
        </div>
      ) : membersAllCount === 0 ? (
        <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-2">
          <Users className="mx-auto h-10 w-10 text-[var(--gray)] opacity-60" />
          <div className="text-base font-extrabold">
            Belum ada data anggota pada angkatan ini
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Tambahkan roster anggota terlebih dahulu atau catat setoran pertama.
          </p>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-2.5">
          <Search className="mx-auto h-9 w-9 text-[var(--gray)] opacity-60" />
          <div className="text-base font-extrabold">
            {hanyaSaya && !hasFilters
              ? "Belum ada data uang kas atas namamu"
              : "Tidak ada anggota yang cocok"}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hasFilters && (
              <Button variant="outline" size="sm" onClick={onResetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filter
              </Button>
            )}
            {showLingkupToggle && hanyaSaya && (
              <Button variant="yellow" size="sm" onClick={onToggleLingkup}>
                <Users className="h-3.5 w-3.5" />
                Lihat Uang Kas Semua Pengurus
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredMembers.map((o) => {
            const p = o.prog;
            const progTxt =
              p.aktifKini > 0
                ? `${p.lunasKini}/${p.aktifKini} mgg${p.dimukaCount ? ` (+${p.dimukaCount})` : ""}${p.skipKini > 0 ? ` · ${p.skipKini} skip` : ""}`
                : p.skipKini > 0
                  ? `Skip ${p.skipKini} mgg`
                  : "Belum mulai";

            let statusTxt = "Lunas ✓";
            let statusCls = "text-sky-600 dark:text-sky-400";
            if (p.statusRingkas === "dimuka") {
              statusTxt = `+${p.dimukaCount} mgg di muka`;
              statusCls = "text-sky-600 dark:text-sky-400";
            } else if (p.statusRingkas === "cicil") {
              statusTxt = `Kurang ${formatRupiah(p.tunggakanRp)}`;
              statusCls = "text-amber-600 dark:text-amber-400";
            } else if (p.statusRingkas === "nunggak") {
              statusTxt = `Nunggak ${p.tunggakanMinggu} mgg`;
              statusCls = "text-[var(--red)]";
            }

            return (
              <article
                key={o.nama}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(o.nama)}
                {...bindContextMenu(() => ({
                  title: o.nama,
                  subtitle: `${formatRupiah(p.totalSetor)} · ${statusTxt}`,
                  badge: `${p.persen}%`,
                  items: [
                    {
                      label: "Lihat Detail & Kalender",
                      icon: Eye,
                      tone: "blue",
                      onSelect: () => onOpenDetail(o.nama),
                    },
                    {
                      label: "Catat Setoran",
                      icon: Plus,
                      tone: "green",
                      hidden: !canManage,
                      onSelect: () => onOpenSetor(o.nama),
                    },
                    {
                      label: "Salin Status Kas",
                      icon: Copy,
                      onSelect: () =>
                        copyToClipboard(
                          `${o.nama} — Setor ${formatRupiah(p.totalSetor)} (${statusTxt})`,
                          "Status kas disalin!",
                        ),
                    },
                  ],
                }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetail(o.nama);
                  }
                }}
                className={cn(
                  "flex items-center gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-3 shadow-[3px_3px_0_var(--sh)] nb-interactive-sm cursor-pointer",
                  o.saya && "ring-2 ring-[var(--yellow)]",
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] text-xs font-black shadow-[2px_2px_0_var(--sh)]",
                    progressAvatarToneClass(p.persen),
                  )}
                >
                  {initialsName(o.nama)}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <h3 className="truncate text-[14.5px] font-black leading-snug text-[var(--ink)]">
                      {o.nama}
                    </h3>
                    {o.saya && (
                      <span className="shrink-0 text-[11px] font-extrabold text-[var(--green)]">
                        · Saya
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                      <div
                        className={cn(
                          "h-full transition-all duration-300",
                          progressBarColorClass(p.persen),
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
                    <div className="tabular text-sm font-black text-[var(--ink)]">
                      {formatRupiah(p.totalSetor)}
                    </div>
                    <div
                      className={cn(
                        "mt-0.5 tabular text-[11px] font-extrabold whitespace-nowrap",
                        statusCls,
                      )}
                    >
                      {statusTxt}
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--gray)]" />
                </div>
              </article>
            );
          })}

          {showLingkupToggle && (
            <div className="flex justify-center pt-1">
              <Button variant="outline" size="sm" onClick={onToggleLingkup}>
                {hanyaSaya ? (
                  <>
                    <Users className="h-4 w-4" />
                    <span>Lihat uang kas semua pengurus</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" />
                    <span>Kembali ke uang kasku</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
