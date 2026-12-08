import * as React from "react";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Megaphone,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPen,
  Users,
  Zap,
} from "lucide-react";
import {
  fmtBulan,
  fmtTanggalPanjang,
  labelAbsensiStatus,
  type AbsensiRow,
} from "@/api/absensi";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { statusBadgeVariant } from "./absensi-manager-helpers";

export interface AbsensiTabTidakHadirProps {
  isKegiatan: boolean;
  canManage: boolean;
  allTidakHadirCount: number;
  filteredTidakHadirCount: number;
  filterTanggal: string;
  q: string;
  filterStatus: string;
  tidakHadirByMonth: Array<[string, Array<{ tanggal: string; rows: AbsensiRow[] }>]>;
  cacheAktif: AbsensiRow[];
  cocokFokus: (nama: string, strict?: boolean) => boolean;
  onCreateForm: () => void;
  onResetFilters: () => void;
  onEditKegiatan: (tanggal: string) => void;
  onEditPengurus: (tanggal: string) => void;
  onOpenLangsung: (tanggal: string) => void;
  onDeleteDay: (tanggal: string) => void;
}

export function AbsensiTabTidakHadir({
  isKegiatan,
  canManage,
  allTidakHadirCount,
  filteredTidakHadirCount,
  filterTanggal,
  q,
  filterStatus,
  tidakHadirByMonth,
  cacheAktif,
  cocokFokus,
  onCreateForm,
  onResetFilters,
  onEditKegiatan,
  onEditPengurus,
  onOpenLangsung,
  onDeleteDay,
}: AbsensiTabTidakHadirProps) {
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

  if (allTidakHadirCount === 0) {
    return (
      <Card>
        <CardContent className="p-10 text-center space-y-2.5">
          <ClipboardList className="mx-auto h-10 w-10 text-[var(--red)] opacity-80" />
          <div className="text-base font-black">
            {isKegiatan
              ? "Belum ada data absensi kegiatan"
              : "Belum ada data ketidakhadiran"}
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            {isKegiatan
              ? "Catat kehadiran dan ketidakhadiran pengurus pada kegiatan OSIS."
              : "Catat pengurus yang izin, sakit, atau alpha pada periode ini."}
          </p>
          {canManage && (
            <Button size="sm" onClick={onCreateForm}>
              <Plus className="h-4 w-4" />
              <span>Tambah Data</span>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (filteredTidakHadirCount === 0) {
    return (
      <Card>
        <CardContent className="p-10 text-center space-y-2.5">
          {filterTanggal && !q.trim() && !filterStatus ? (
            <>
              <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--green)]" />
              <div className="text-base font-black">Semua pengurus hadir!</div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                Tidak ada catatan izin, sakit, atau alpha pada tanggal ini.
              </p>
            </>
          ) : (
            <>
              <Search className="mx-auto h-9 w-9 text-[var(--red)]" />
              <div className="text-base font-black">
                Tidak ada yang cocok dengan filter
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                Coba ubah kata kunci, status, atau pilih tanggal lain.
              </p>
            </>
          )}
          <Button variant="outline" size="sm" onClick={onResetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filter</span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-9 sm:space-y-10">
      {tidakHadirByMonth.map(([ym, days]) => {
        const totalBulan = days.reduce((acc, d) => acc + d.rows.length, 0);
        return (
          <div key={ym} className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider">
                <Calendar className="h-4 w-4 text-[var(--red)]" />
                <span>{fmtBulan(ym)}</span>
              </div>
              <Badge variant="dark">{totalBulan} tidak hadir</Badge>
            </div>

            {days.map(({ tanggal, rows }) => {
              const kebabOpen = openKebabTgl === tanggal;
              const keg =
                rows
                  .map((r) => String(r.kegiatan || "").trim())
                  .find(Boolean) || "";
              const pencatat = [
                ...new Set(
                  rows
                    .map((r) => String(r.pengunggah || "").trim())
                    .filter(Boolean),
                ),
              ].join(", ");
              const cIzin = rows.filter((r) => r.status === "izin").length;
              const cSakit = rows.filter((r) => r.status === "sakit").length;
              const cAlpha = rows.filter((r) => r.status === "alpha").length;
              const nHadirRaw = cacheAktif.filter(
                (r) =>
                  String(r.tanggal) === tanggal &&
                  r.status === "hadir" &&
                  cocokFokus(r.nama, true),
              ).length;
              const sumSeg = cIzin + cSakit + cAlpha;

              return (
                <Card
                  key={tanggal}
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
                            cur === tanggal ? null : tanggal,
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
                            onEditKegiatan(tanggal);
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
                            onEditPengurus(tanggal);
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
                            onOpenLangsung(tanggal);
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
                            onDeleteDay(tanggal);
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
                        "space-y-2.5 border-b-2 border-[var(--line)] p-4 rounded-t-[19px]",
                        canManage && "pr-12",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="inline-flex items-center gap-2 text-sm sm:text-base font-black">
                          <CalendarDays className="h-4 w-4 text-[var(--red)] shrink-0" />
                          <span>{fmtTanggalPanjang(tanggal)}</span>
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {nHadirRaw > 0 && (
                            <Badge variant="green">{nHadirRaw} Hadir</Badge>
                          )}
                          {cIzin > 0 && (
                            <Badge variant="yellow">{cIzin} Izin</Badge>
                          )}
                          {cSakit > 0 && (
                            <Badge variant="secondary">{cSakit} Sakit</Badge>
                          )}
                          {cAlpha > 0 && (
                            <Badge variant="default">{cAlpha} Alpha</Badge>
                          )}
                          <Badge variant="outline">
                            {rows.length} tidak hadir
                          </Badge>
                        </div>
                      </div>

                      {(keg || pencatat) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--gray)]">
                          {keg && (
                            <span className="inline-flex items-center gap-1.5">
                              <Megaphone className="h-3.5 w-3.5 text-[var(--red)]" />
                              <b className="text-[var(--ink)]">{keg}</b>
                            </span>
                          )}
                          {pencatat && (
                            <span className="inline-flex items-center gap-1.5">
                              <UserPen className="h-3.5 w-3.5" />
                              Dicatat oleh {pencatat}
                            </span>
                          )}
                        </div>
                      )}

                      {sumSeg > 0 && (
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                          {cIzin > 0 && (
                            <div
                              className="bg-[var(--yellow)]"
                              style={{ width: `${(cIzin / sumSeg) * 100}%` }}
                            />
                          )}
                          {cSakit > 0 && (
                            <div
                              className="bg-[var(--tone-blue-fg)]"
                              style={{ width: `${(cSakit / sumSeg) * 100}%` }}
                            />
                          )}
                          {cAlpha > 0 && (
                            <div
                              className="bg-[var(--red)]"
                              style={{ width: `${(cAlpha / sumSeg) * 100}%` }}
                            />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="overflow-x-auto rounded-b-[19px]">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="border-b-2 border-[var(--line)] bg-[var(--paper-2)] text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                          <tr>
                            <th className="w-10 px-4 py-2.5">No</th>
                            <th className="px-4 py-2.5">Nama</th>
                            <th className="w-24 px-4 py-2.5">Status</th>
                            <th className="px-4 py-2.5">Alasan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--line)]">
                          {rows.map((r, idx) => (
                            <tr
                              key={r.id}
                              className="hover:bg-[var(--paper-2)]/50"
                            >
                              <td className="px-4 py-2.5 font-bold text-[var(--gray)]">
                                {idx + 1}
                              </td>
                              <td className="px-4 py-2.5 font-extrabold">
                                {r.nama}
                              </td>
                              <td className="px-4 py-2.5">
                                <Badge variant={statusBadgeVariant(r.status)}>
                                  {labelAbsensiStatus(r.status)}
                                </Badge>
                              </td>
                              <td className="px-4 py-2.5 font-medium">
                                {r.alasan ? (
                                  r.alasan
                                ) : (
                                  <span className="italic text-[var(--gray)]">
                                    Tanpa keterangan
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
