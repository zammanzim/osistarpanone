import {
  Crown,
  GraduationCap,
  KeyRound,
  Layers,
  Pencil,
  Plus,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import type { SekbidRow } from "@/api/kalender";
import { PERMISSION_DEFS, type MasterAngkatanRow } from "@/api/superadmin";
import { normJabatanKey, type JabatanAksesMap } from "@/types/auth";
import { OsisPanel } from "@/components/osis/OsisKit";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  PERM_LABEL_MAP,
  type AngkatanCounts,
  type UserStats,
} from "./superadmin-users-helpers";

export interface UsersSidebarSummaryProps {
  stats: UserStats;
  totalUsers: number;
  usersLoading: boolean;
  angkatanList: MasterAngkatanRow[];
  angkatanLoading: boolean;
  sekbidList: SekbidRow[];
  jabatanRules: JabatanAksesMap;
  countByAng: AngkatanCounts;
  filterAng: string;
  onSelectAng: (value: string) => void;
  onOpenJabatanEditor: (jabatanKey?: string) => void;
  onCreateAng: () => void;
  onEditAng: (item: MasterAngkatanRow) => void;
  onDeleteAng: (item: MasterAngkatanRow) => void;
}

export function UsersSidebarSummary({
  stats,
  totalUsers,
  usersLoading,
  angkatanList,
  angkatanLoading,
  sekbidList,
  jabatanRules,
  countByAng,
  filterAng,
  onSelectAng,
  onOpenJabatanEditor,
  onCreateAng,
  onEditAng,
  onDeleteAng,
}: UsersSidebarSummaryProps) {
  const configuredSekbids = sekbidList.map((s) => {
    const k = normJabatanKey(s.nama);
    const cnt = (jabatanRules[k] || []).filter((h) =>
      PERM_LABEL_MAP.has(h),
    ).length;
    return { id: s.id, nama: s.nama, key: k, cnt };
  });
  const activeRuleCount = configuredSekbids.filter((x) => x.cnt > 0).length;
  return (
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
          <b>{usersLoading ? "…" : stats.total}</b>
          <small>pengurus terdaftar</small>
        </div>

        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico yellow">
              <Crown className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Super Admin</span>
          </div>
          <b>{usersLoading ? "…" : stats.superCount}</b>
          <small>kendali penuh</small>
        </div>

        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico green">
              <UserCheck className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Aktif Login</span>
          </div>
          <b>{usersLoading ? "…" : stats.linkedCount}</b>
          <small>tertaut Supabase Auth</small>
        </div>

        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico red">
              <KeyRound className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Punya Akses</span>
          </div>
          <b>{usersLoading ? "…" : stats.aksesCount}</b>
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
            onClick={() => onSelectAng("")}
            className={cn("sekbid-rail-btn", filterAng === "" && "active")}
          >
            <span className="sekbid-rail-ico">
              <Layers className="h-3.5 w-3.5" strokeWidth={2.5} />
            </span>
            <span className="sekbid-rail-txt">
              <b>Semua Angkatan</b>
              <small>{totalUsers} akun</small>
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
                onClick={() => onSelectAng(active ? "" : key)}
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
            onClick={() => onSelectAng(filterAng === "-1" ? "" : "-1")}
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

      {/* Panel Akses Otomatis per Sekbid / BPH */}
      <OsisPanel
        title="Akses Bawaan Sekbid"
        subtitle={`${activeRuleCount} dari ${sekbidList.length} sekbid/BPH aktif`}
        icon={SlidersHorizontal}
        iconTone="purple"
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => onOpenJabatanEditor()}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Atur</span>
          </Button>
        }
        contentClassName="p-3 sm:p-3.5"
      >
        <div className="flex flex-wrap gap-1.5">
          {configuredSekbids.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenJabatanEditor(item.key)}
              title={`Edit akses otomatis untuk ${item.nama}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[10px] border-2 border-[var(--bd)] px-2.5 py-1 text-[11px] font-black transition-all hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer",
                item.cnt > 0
                  ? "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)] shadow-[2px_2px_0_var(--sh)]"
                  : "bg-[var(--paper)] text-[var(--ink)]",
              )}
            >
              <span>{item.nama}</span>
              <span
                className={cn(
                  "rounded px-1 text-[10px] font-black tabular",
                  item.cnt > 0
                    ? "bg-[var(--surface)] text-[var(--tone-purple-fg)]"
                    : "bg-[var(--paper-2)] text-[var(--gray)]",
                )}
              >
                {item.cnt}
              </span>
            </button>
          ))}
        </div>
      </OsisPanel>

      {/* Panel Master Angkatan */}
      <OsisPanel
        title="Master Angkatan"
        subtitle="Kelola periode & arsip OSIS"
        icon={Layers}
        iconTone="yellow"
        action={
          <Button size="sm" variant="outline" onClick={onCreateAng}>
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah</span>
          </Button>
        }
        contentClassName="space-y-2 p-3 sm:p-3.5"
      >
        {angkatanLoading ? (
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
                  onClick={() => onEditAng(a)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[1.5px_1.5px_0_var(--sh)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] transition-colors cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Hapus angkatan"
                  onClick={() => onDeleteAng(a)}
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
  );
}
