import {
  AlertTriangle,
  GraduationCap,
  RotateCcw,
  UserPlus,
  Users,
} from "lucide-react";
import {
  translateAdminError,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  RoleFilter,
  UserGroup,
  UserStats,
} from "./superadmin-users-helpers";
import { UserAccountCard } from "./UserAccountCard";

export interface UsersRosterPanelProps {
  allUsersCount: number;
  visibleUsersCount: number;
  stats: UserStats;
  filterRole: RoleFilter;
  onFilterRoleChange: (role: RoleFilter) => void;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  groupedUsers: UserGroup[];
  currentUserId: number | undefined;
  impersonatingId: number | null;
  onResetFilters: () => void;
  onCreateUser: () => void;
  onOpenAkses: (item: SuperAdminUserRow) => void;
  onImpersonate: (item: SuperAdminUserRow) => void;
  onEditUser: (item: SuperAdminUserRow) => void;
  onDeleteUser: (item: SuperAdminUserRow) => void;
}

export function UsersRosterPanel({
  allUsersCount,
  visibleUsersCount,
  stats,
  filterRole,
  onFilterRoleChange,
  isLoading,
  isError,
  error,
  onRetry,
  groupedUsers,
  currentUserId,
  impersonatingId,
  onResetFilters,
  onCreateUser,
  onOpenAkses,
  onImpersonate,
  onEditUser,
  onDeleteUser,
}: UsersRosterPanelProps) {
  return (
    <section className="osis-main space-y-3.5">
      {/* Quick Role Filter Chips + Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[3px_3px_0_var(--sh)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["semua", "Semua", allUsersCount],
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
                onClick={() => onFilterRoleChange(val)}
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
          Menampilkan <b className="text-[var(--ink)]">{visibleUsersCount}</b>{" "}
          dari {allUsersCount} akun
        </div>
      </div>

      {/* Roster Grouped Per Angkatan */}
      {isLoading ? (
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
      ) : isError ? (
        <div className="agenda-empty-card">
          <AlertTriangle className="h-7 w-7 text-[var(--red)]" />
          <b className="text-sm font-black">Gagal memuat data akun &amp; akses</b>
          <p className="text-xs font-semibold text-[var(--gray)]">
            {translateAdminError(error)}
          </p>
          <Button size="sm" onClick={onRetry} className="mt-1">
            <RotateCcw className="h-3.5 w-3.5" />
            Coba Lagi
          </Button>
        </div>
      ) : groupedUsers.length === 0 ? (
        <div className="agenda-empty-card">
          <Users className="h-7 w-7 text-[var(--red)]" />
          <b className="text-sm font-black">
            {allUsersCount > 0
              ? "Tidak ada akun yang cocok dengan filter"
              : "Belum ada akun OSIS"}
          </b>
          <p className="text-xs font-semibold text-[var(--gray)]">
            {allUsersCount > 0
              ? "Coba ubah kata kunci atau reset filter yang aktif."
              : "Tambahkan akun pengurus pertama lewat tombol Tambah Akun."}
          </p>
          {allUsersCount > 0 ? (
            <Button size="sm" variant="yellow" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </Button>
          ) : (
            <Button size="sm" onClick={onCreateUser}>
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
                {group.items.map((item) => (
                  <UserAccountCard
                    key={item.id}
                    item={item}
                    isSelf={item.id === currentUserId}
                    impersonatingId={impersonatingId}
                    onOpenAkses={onOpenAkses}
                    onImpersonate={onImpersonate}
                    onEdit={onEditUser}
                    onDelete={onDeleteUser}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
