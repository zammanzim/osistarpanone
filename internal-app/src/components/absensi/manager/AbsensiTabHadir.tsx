import * as React from "react";
import {
  Calendar,
  CalendarDays,
  Megaphone,
  MoreVertical,
  RotateCcw,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";
import { fmtBulan, fmtTanggalPanjang } from "@/api/absensi";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { HadirGroupItem } from "./absensi-manager-helpers";

export interface AbsensiTabHadirProps {
  canManage: boolean;
  filterTanggal: string;
  q: string;
  hadirGroupsCount: number;
  hadirByMonth: Array<[string, HadirGroupItem[]]>;
  onResetFilters: () => void;
  onEditKegiatan: (tanggal: string) => void;
  onEditPengurus: (tanggal: string) => void;
  onOpenLangsung: (tanggal?: string) => void;
  onDeleteDay: (tanggal: string) => void;
}

export function AbsensiTabHadir({
  canManage,
  filterTanggal,
  q,
  hadirGroupsCount,
  hadirByMonth,
  onResetFilters,
  onEditKegiatan,
  onEditPengurus,
  onOpenLangsung,
  onDeleteDay,
}: AbsensiTabHadirProps) {
  const [openKebabTgl, setOpenKebabTgl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!openKebabTgl) return;
    const onDocClick = () => setOpenKebabTgl(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenKebabTgl(null);
    };
    document.addEventListener("click", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [openKebabTgl]);

  if (hadirGroupsCount === 0) {
    return (
      <Card>
        <CardContent className="p-10 text-center space-y-2.5">
          <UserCheck className="mx-auto h-10 w-10 text-[var(--green)]" />
          <div className="text-base font-black">
            {filterTanggal || q.trim()
              ? "Tidak ada data hadir yang cocok"
              : "Belum ada data kehadiran"}
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            {filterTanggal || q.trim()
              ? "Coba ubah pencarian atau pilih tanggal lain."
              : "Tandai kehadiran pengurus lewat Absen Langsung atau Absen QR."}
          </p>
          {filterTanggal || q.trim() ? (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </Button>
          ) : (
            canManage && (
              <Button size="sm" onClick={() => onOpenLangsung()}>
                <Zap className="h-4 w-4" />
                <span>Absen Langsung</span>
              </Button>
            )
          )}
        </CardContent>
      </Card>
    );
  }

  const qLow = q.trim().toLowerCase();

  return (
    <div className="space-y-9 sm:space-y-10">
      {hadirByMonth.map(([ym, days]) => {
        const totalHadirBulan = days.reduce(
          (acc, d) => acc + d.daftar.length,
          0,
        );
        return (
          <div key={ym} className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider">
                <Calendar className="h-4 w-4 text-[var(--green)]" />
                <span>{fmtBulan(ym)}</span>
              </div>
              <Badge variant="green">{totalHadirBulan} hadir</Badge>
            </div>

            {days.map((g) => {
              const kebabOpen = openKebabTgl === g.tanggal;
              const denom = g.daftar.length + g.tkCount;
              const pct =
                denom > 0 ? Math.round((g.daftar.length / denom) * 100) : 0;

              return (
                <Card
                  key={g.tanggal}
                  className={cn("relative", kebabOpen && "z-20")}
                >
                  {canManage && (
                    <div
                      className={cn("agenda-kebab", kebabOpen && "buka")}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="kb-btn"
                        title="Menu aksi"
                        aria-label="Menu aksi"
                        aria-expanded={kebabOpen}
                        onClick={() =>
                          setOpenKebabTgl((cur) =>
                            cur === g.tanggal ? null : g.tanggal,
                          )
                        }
                      >
                        <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.6} />
                      </button>
                      <div className="kb-menu" role="menu">
                        <button
                          type="button"
                          className="kb-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenKebabTgl(null);
                            onEditKegiatan(g.tanggal);
                          }}
                        >
                          <CalendarDays
                            className="h-3.5 w-3.5 text-[var(--tone-blue-fg)]"
                            strokeWidth={2.5}
                          />
                          <span>Edit Kegiatan</span>
                        </button>
                        <button
                          type="button"
                          className="kb-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenKebabTgl(null);
                            onEditPengurus(g.tanggal);
                          }}
                        >
                          <Users
                            className="h-3.5 w-3.5 text-[var(--tone-amber-fg)]"
                            strokeWidth={2.5}
                          />
                          <span>Edit Pengurus</span>
                        </button>
                        <button
                          type="button"
                          className="kb-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenKebabTgl(null);
                            onOpenLangsung(g.tanggal);
                          }}
                        >
                          <Zap
                            className="h-3.5 w-3.5 text-[var(--green)]"
                            strokeWidth={2.5}
                          />
                          <span>Absen Langsung</span>
                        </button>
                        <button
                          type="button"
                          className="kb-item hapus"
                          role="menuitem"
                          onClick={() => {
                            setOpenKebabTgl(null);
                            onDeleteDay(g.tanggal);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <CardContent className="p-0">
                    <div
                      className={cn(
                        "space-y-2 border-b-2 border-[var(--line)] p-4 rounded-t-[19px]",
                        canManage && "pr-12",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="inline-flex items-center gap-2 text-sm sm:text-base font-black">
                          <CalendarDays className="h-4 w-4 text-[var(--green)] shrink-0" />
                          <span>{fmtTanggalPanjang(g.tanggal)}</span>
                        </h3>
                        <div className="flex items-center gap-1.5">
                          {denom > 0 && (
                            <Badge variant="outline">{pct}% hadir</Badge>
                          )}
                          <Badge variant="green">{g.daftar.length} hadir</Badge>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--gray)]">
                        {g.keg && (
                          <span className="inline-flex items-center gap-1.5">
                            <Megaphone className="h-3.5 w-3.5 text-[var(--red)]" />
                            <b className="text-[var(--ink)]">{g.keg}</b>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5">
                          {g.otomatis ? (
                            <Sparkles className="h-3.5 w-3.5" />
                          ) : (
                            <Zap className="h-3.5 w-3.5 text-[var(--green)]" />
                          )}
                          {g.otomatis
                            ? "Otomatis: roster − tidak hadir"
                            : "Tercatat langsung"}
                        </span>
                      </div>
                    </div>

                    <div className="p-4">
                      {g.daftar.length === 0 ? (
                        <p className="text-center text-xs font-semibold text-[var(--gray)]">
                          Tidak ada — daftar anggota belum termuat.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                          {g.daftar.map((nama, i) => {
                            const hit =
                              qLow && nama.toLowerCase().includes(qLow);
                            return (
                              <div
                                key={`${g.tanggal}-${nama}`}
                                className={cn(
                                  "flex items-center gap-2 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-bold",
                                  hit
                                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                                    : "border-[var(--line)] bg-[var(--paper)]",
                                )}
                              >
                                <span className="w-5 text-center font-mono text-[10px] font-black opacity-60">
                                  {i + 1}
                                </span>
                                <span className="truncate">{nama}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
