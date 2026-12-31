import {
  AlertTriangle,
  ChevronRight,
  RotateCcw,
  UserCheck,
  Users,
} from "lucide-react";
import type { RaporThresholds } from "@/api/rapor";
import { getFoto } from "@/lib/r2";
import { cn, initialsName } from "@/lib/utils";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RaporPersonalCard } from "./RaporPersonalCard";
import {
  RAPOR_RENTANG_OPTIONS,
  RAPOR_SORT_OPTIONS,
  raporStatusMeta,
  type RaporMemberSummary,
  type RaporRentang,
  type RaporSortMode,
  type RaporStatus,
} from "./rapor-helpers";

export interface RaporMembersPanelProps {
  isLoading: boolean;
  canViewAll: boolean;
  hanyaSaya: boolean;
  onToggleLingkup: () => void;
  selfMember: RaporMemberSummary | null;
  userFallbackName?: string;
  windowLabel: string;
  filteredMembers: RaporMemberSummary[];
  allMembersCount: number;
  thresholds: RaporThresholds;
  q: string;
  onChangeQ: (v: string) => void;
  statusFilter: RaporStatus | "semua";
  onChangeStatusFilter: (v: RaporStatus | "semua") => void;
  sortBy: RaporSortMode;
  onChangeSortBy: (v: RaporSortMode) => void;
  rentang: RaporRentang;
  onChangeRentang: (v: RaporRentang) => void;
  tahunOptions: number[];
  tahunFilter: number | null;
  onChangeTahunFilter: (v: number | null) => void;
  hasFilters: boolean;
  onResetFilters: () => void;
  onOpenDetail: (member: RaporMemberSummary) => void;
  onPrintSingle: (member: RaporMemberSummary) => void;
}

const STATUS_CHIPS: Array<{ value: RaporStatus | "semua"; label: string }> = [
  { value: "semua", label: "Semua" },
  { value: "aktif", label: "Aktif" },
  { value: "cukup", label: "Cukup" },
  { value: "perhatian", label: "Perlu Perhatian" },
];

export function RaporMembersPanel({
  isLoading,
  canViewAll,
  hanyaSaya,
  onToggleLingkup,
  selfMember,
  userFallbackName,
  windowLabel,
  filteredMembers,
  allMembersCount,
  thresholds,
  q,
  onChangeQ,
  statusFilter,
  onChangeStatusFilter,
  sortBy,
  onChangeSortBy,
  rentang,
  onChangeRentang,
  tahunOptions,
  tahunFilter,
  onChangeTahunFilter,
  hasFilters,
  onResetFilters,
  onOpenDetail,
  onPrintSingle,
}: RaporMembersPanelProps) {
  if (isLoading) {
    return (
      <section className="osis-main space-y-3">
        <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] space-y-3">
          <div className="flex items-center gap-3">
            <Skel className="h-14 w-14 rounded-[14px]" />
            <div className="flex-1 space-y-2">
              <Skel className="h-5 w-48 max-w-[70%]" />
              <Skel className="h-3.5 w-32" />
            </div>
          </div>
          <Skel className="h-3 w-full rounded-full" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3px_3px_0_var(--sh)]"
          >
            <Skel className="h-11 w-11 rounded-[12px] shrink-0" />
            <div className="flex-1 space-y-2 min-w-0">
              <Skel className="h-4 w-40 max-w-[65%]" />
              <Skel className="h-3 w-28" />
            </div>
            <Skel className="h-7 w-16 rounded-full shrink-0" />
          </div>
        ))}
      </section>
    );
  }

  // Pengurus biasa (atau BPH yang sedang klik mode "Rapor Saya")
  if (!canViewAll || hanyaSaya) {
    return (
      <section className="osis-main">
        <RaporPersonalCard
          member={selfMember}
          windowLabel={windowLabel}
          canViewAll={canViewAll}
          thresholds={thresholds}
          onBackToAll={canViewAll ? onToggleLingkup : undefined}
          onPrintSingle={onPrintSingle}
          userFallbackName={userFallbackName}
        />
      </section>
    );
  }

  const activeFilterCount =
    (statusFilter !== "semua" ? 1 : 0) +
    (rentang !== "semua" ? 1 : 0) +
    (tahunFilter !== null ? 1 : 0) +
    (sortBy !== "nama" ? 1 : 0);

  return (
    <section className="osis-main space-y-3.5">
      {/* Compact Spotlight Search & Filter */}
      <OsisSearchBar
        value={q}
        onChange={onChangeQ}
        placeholder="Cari nama, jabatan, atau kelas..."
        filterTitle="Filter Rapor Keaktifan"
        activeFilterCount={activeFilterCount}
        showReset={hasFilters}
        onReset={onResetFilters}
      >
        <div className="space-y-1">
          <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
            Status
          </label>
          <OsisDropdown
            value={statusFilter}
            onChange={(v) => onChangeStatusFilter(v as RaporStatus | "semua")}
            searchable={false}
            options={[
              { value: "semua", label: "Semua Status" },
              {
                value: "aktif",
                label: `Aktif (≥ ${thresholds.minAktif})`,
              },
              {
                value: "cukup",
                label: `Cukup (${thresholds.minCukup}–${Math.max(thresholds.minCukup, thresholds.minAktif - 1)})`,
              },
              {
                value: "perhatian",
                label: `Perlu Perhatian (< ${thresholds.minCukup})`,
              },
              { value: "kosong", label: "Belum Ada Data" },
            ]}
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
            Rentang Waktu
          </label>
          <OsisDropdown
            value={rentang}
            onChange={(v) => onChangeRentang(v as RaporRentang)}
            searchable={false}
            options={RAPOR_RENTANG_OPTIONS}
          />
        </div>

        {tahunOptions.length > 1 && (
          <div className="space-y-1">
            <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
              Tahun Roster
            </label>
            <OsisDropdown
              value={tahunFilter ? String(tahunFilter) : ""}
              onChange={(v) => onChangeTahunFilter(v ? Number(v) : null)}
              searchable={false}
              options={[
                { value: "", label: "Semua Tahun" },
                ...tahunOptions.map((t) => ({
                  value: String(t),
                  label: `Tahun ${t}`,
                })),
              ]}
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="text-[11px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
            Urutkan
          </label>
          <OsisDropdown
            value={sortBy}
            onChange={(v) => onChangeSortBy(v as RaporSortMode)}
            searchable={false}
            options={RAPOR_SORT_OPTIONS}
          />
        </div>
      </OsisSearchBar>

      {/* Strip Filter Cepat & Toggle Rapor Saya */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_CHIPS.map((chip) => {
            const active = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => onChangeStatusFilter(chip.value)}
                className={cn(
                  "min-h-[34px] rounded-full border-[1.5px] border-[var(--bd)] px-3.5 py-1 text-xs font-black transition-all cursor-pointer",
                  active
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "bg-[var(--surface)] text-[var(--gray)] hover:text-[var(--ink)]",
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleLingkup}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-1 text-[11px] font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-colors hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span>Rapor Saya</span>
        </button>
      </div>

      {/* Info jumlah hasil */}
      <div className="flex items-center justify-between gap-2 px-1 text-[11.5px] font-bold text-[var(--gray)]">
        <span>
          Menampilkan{" "}
          <span className="font-black text-[var(--ink)] tabular">
            {filteredMembers.length}
          </span>{" "}
          dari{" "}
          <span className="font-black text-[var(--ink)] tabular">
            {allMembersCount}
          </span>{" "}
          pengurus
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 font-black text-[var(--red)] hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {/* Daftar Pengurus (tanpa nomor ranking / leaderboard) */}
      {filteredMembers.length === 0 ? (
        <div className="rounded-[20px] border-[3px] border-dashed border-[var(--bd)] bg-[var(--surface)] px-4 py-10 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
            <Users className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-black text-[var(--ink)]">
              Tidak ada pengurus yang cocok
            </p>
            <p className="text-xs font-semibold text-[var(--gray)]">
              Coba ubah kata kunci pencarian atau reset filter yang aktif.
            </p>
          </div>
          {hasFilters && (
            <Button variant="yellow" size="sm" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredMembers.map((m) => {
            const meta = raporStatusMeta(m.status);
            const fotoUrl = m.foto ? getFoto(m.foto) : "";
            const warningNote =
              m.status === "perhatian"
                ? m.catatan.find((c) => c.tone === "red" || c.tone === "amber")
                : null;

            return (
              <button
                key={m.key}
                type="button"
                onClick={() => onOpenDetail(m)}
                className="nb-interactive-sm flex w-full flex-col gap-2.5 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 text-left shadow-[3.5px_3.5px_0_var(--sh)] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar className="h-11 w-11 rounded-[12px] border-2 border-[var(--bd)] shrink-0">
                      {fotoUrl && (
                        <AvatarImage src={fotoUrl} alt={m.nama} />
                      )}
                      <AvatarFallback className="rounded-[10px] text-xs">
                        {initialsName(m.nama)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-sm font-black text-[var(--ink)]">
                          {m.nama}
                        </span>
                        {m.isSaya && (
                          <Badge variant="yellow" className="shrink-0">
                            Saya
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-[11.5px] font-bold text-[var(--gray)]">
                        {m.jabatan} · {m.kelas}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="tabular text-base font-black leading-tight text-[var(--ink)]">
                        {m.skor !== null ? m.skor : "—"}
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase leading-none",
                          meta.badgeClass,
                        )}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--gray)] shrink-0" />
                  </div>
                </div>

                {/* Mini-pill 4 pilar */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-dashed border-[var(--line)] pt-2">
                  <span className="rounded-md border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] tabular">
                    Rutin:{" "}
                    <span className="text-[var(--gray)]">
                      {m.rutin.hadirPct !== null
                        ? `${m.rutin.hadirPct}%`
                        : "—"}
                    </span>
                  </span>
                  <span className="rounded-md border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] tabular">
                    Kegiatan:{" "}
                    <span className="text-[var(--gray)]">
                      {m.kegiatan.hadirPct !== null
                        ? `${m.kegiatan.hadirPct}%`
                        : "—"}
                    </span>
                  </span>
                  <span className="rounded-md border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] tabular">
                    Kas:{" "}
                    <span className="text-[var(--gray)]">
                      {m.kasSkor !== null ? `${m.kasSkor}%` : "—"}
                    </span>
                  </span>
                  <span className="rounded-md border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] tabular">
                    Kontribusi:{" "}
                    <span className="text-[var(--gray)]">
                      {m.kontribusiTotal}
                    </span>
                  </span>

                  {warningNote && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-[var(--bd)] bg-[var(--tone-red-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--tone-red-fg)]">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {warningNote.teks}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
