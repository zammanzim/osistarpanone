import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronRight,
  FolderOpen,
  MapPin,
  MoreVertical,
  Pencil,
  RotateCcw,
  Trash2,
  User,
} from "lucide-react";
import type { DokumenAcaraRow, DokumenRow } from "@/api/dokumen";
import { cn } from "@/lib/utils";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { OsisGroupDivider } from "@/components/osis/OsisKit";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Button } from "@/components/ui/button";
import { fmtTanggal } from "./dokumen-helpers";

export interface DokumenAcaraListPanelProps {
  rows: DokumenAcaraRow[];
  totalCount: number;
  docsByAcara: Map<number, DokumenRow[]>;
  isPending: boolean;
  isError: boolean;
  canManage: boolean;
  canManageAcara: (item: DokumenAcaraRow | null | undefined) => boolean;
  onEdit: (item: DokumenAcaraRow) => void;
  onDelete: (item: DokumenAcaraRow) => void;
  onResetFilters: () => void;
  onRefetch: () => void;
  onCreate: () => void;
}

export function DokumenAcaraListPanel({
  rows,
  totalCount,
  docsByAcara,
  isPending,
  isError,
  canManage,
  canManageAcara,
  onEdit,
  onDelete,
  onResetFilters,
  onRefetch,
  onCreate,
}: DokumenAcaraListPanelProps) {
  const navigate = useNavigate();
  const [kebabId, setKebabId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (kebabId === null) return;
    const onDocClick = () => setKebabId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setKebabId(null);
    };
    document.addEventListener("click", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [kebabId]);

  const groupedByTahun = React.useMemo(() => {
    const groups: Array<{ key: string; label: string; items: DokumenAcaraRow[] }> =
      [];
    const idxMap = new Map<string, number>();
    for (const item of rows) {
      const key = String(item.tahun || "");
      const hit = idxMap.get(key);
      if (hit !== undefined) {
        groups[hit].items.push(item);
      } else {
        idxMap.set(key, groups.length);
        groups.push({
          key,
          label: key ? `Tahun ${key}` : "Tanpa Tahun",
          items: [item],
        });
      }
    }
    return groups;
  }, [rows]);

  return (
    <div className="space-y-3">
      {isPending ? (
        <CardGridSkeleton count={4} cols={1} mediaAspect="none" />
      ) : isError && totalCount === 0 ? (
        <div className="rounded-[18px] border-[2.5px] border-[var(--red)] bg-[var(--tone-red-bg)] p-5 text-center space-y-3">
          <p className="text-sm font-black text-[var(--tone-red-fg)]">
            Gagal memuat acara. Cek koneksi internetmu.
          </p>
          <Button size="sm" onClick={onRefetch}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </Button>
        </div>
      ) : totalCount === 0 ? (
        <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--bd)] bg-[var(--surface)] p-10 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
            <CalendarDays className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <div className="text-base font-black text-[var(--ink)]">
              Belum ada acara tersimpan
            </div>
            <p className="text-xs font-semibold text-[var(--gray)]">
              {canManage
                ? "Buat acara dulu (cth: Acara 17 Agustus), lalu buka acaranya untuk mengunggah proposal, rundown, LPJ, dan dokumen lainnya."
                : "Belum ada arsip acara yang diterbitkan di angkatan ini."}
            </p>
          </div>
          {canManage && (
            <Button size="sm" onClick={onCreate}>
              <CalendarDays className="h-4 w-4" />
              <span>Buat Acara Pertama</span>
            </Button>
          )}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-[18px] border-[2.5px] border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[var(--gray)]">
            Tidak ada acara yang cocok dengan filter aktif.
          </p>
          <Button variant="outline" size="sm" onClick={onResetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filter</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByTahun.map((group) => (
            <div key={group.key || "__no_year__"} className="space-y-3">
              <OsisGroupDivider
                label={group.label}
                icon={CalendarDays}
                count={`${group.items.length} acara`}
              />

              <div className="space-y-3">
                {group.items.map((item) => {
                  const docs = docsByAcara.get(item.id) || [];
                  const docCount = docs.length;
                  const manageable = canManageAcara(item);
                  const to = `/dokumen/view/${item.id}`;

                  return (
                    <article
                      key={item.id}
                      {...bindContextMenu(() => ({
                        title: item.nama || "Acara",
                        subtitle: `${item.tahun}${item.divisi ? ` · ${item.divisi}` : ""}`,
                        badge: `${docCount} dokumen`,
                        items: [
                          {
                            label: "Buka Acara",
                            icon: FolderOpen,
                            tone: "blue",
                            onSelect: () => navigate(to),
                          },
                          { type: "separator" },
                          {
                            label: "Edit Acara",
                            icon: Pencil,
                            hidden: !manageable,
                            onSelect: () => onEdit(item),
                          },
                          {
                            label: "Hapus Acara",
                            icon: Trash2,
                            danger: true,
                            hidden: !manageable,
                            onSelect: () => onDelete(item),
                          },
                        ],
                      }))}
                      className={cn(
                        "group relative rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[3.5px_3.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5",
                        kebabId === item.id && "z-20",
                      )}
                    >
                      <Link
                        to={to}
                        className="relative flex w-full items-start gap-3 p-4 text-left"
                      >
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] shadow-[2.5px_2.5px_0_var(--sh)]">
                          <CalendarDays className="h-5 w-5" strokeWidth={2.4} />
                        </span>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h3 className="pr-10 text-[15px] sm:text-base font-black leading-snug text-[var(--ink)] group-hover:text-[var(--red)] transition-colors break-words">
                            {item.nama || "Tanpa Nama"}
                          </h3>

                          {item.deskripsi && (
                            <p className="line-clamp-2 text-xs font-medium text-[var(--gray)]">
                              {item.deskripsi}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pr-6 pt-0.5 text-[11px] font-bold text-[var(--gray)]">
                            {item.tanggal && (
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="h-3 w-3 text-[var(--red)]" />
                                {fmtTanggal(item.tanggal)}
                              </span>
                            )}
                            {item.lokasi && (
                              <span className="inline-flex items-center gap-1 max-w-[180px]">
                                <MapPin className="h-3 w-3 shrink-0 text-[var(--red)]" />
                                <span className="truncate">{item.lokasi}</span>
                              </span>
                            )}
                            {item.divisi && (
                              <span className="rounded-md border border-[var(--bd)]/60 bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                                {item.divisi}
                              </span>
                            )}
                            {item.pengunggah && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[170px]">
                                <User className="h-3 w-3 shrink-0" />
                                <span className="truncate">{item.pengunggah}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <ChevronRight className="absolute bottom-3 right-4 h-4 w-4 text-[var(--gray)] transition-transform group-hover:translate-x-0.5" />
                      </Link>

                      {manageable && (
                        <div
                          className={cn(
                            "agenda-kebab",
                            kebabId === item.id && "buka",
                          )}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="kb-btn"
                            title="Aksi acara"
                            aria-label="Aksi acara"
                            aria-expanded={kebabId === item.id}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setKebabId((cur) =>
                                cur === item.id ? null : item.id,
                              );
                            }}
                          >
                            <MoreVertical
                              className="h-3.5 w-3.5"
                              strokeWidth={2.6}
                            />
                          </button>
                          <div className="kb-menu" role="menu">
                            <button
                              type="button"
                              className="kb-item"
                              role="menuitem"
                              onClick={() => {
                                setKebabId(null);
                                onEdit(item);
                              }}
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                strokeWidth={2.5}
                              />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className="kb-item hapus"
                              role="menuitem"
                              onClick={() => {
                                setKebabId(null);
                                onDelete(item);
                              }}
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                strokeWidth={2.5}
                              />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {!isPending && rows.length > 0 && (
        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-bold text-[var(--gray)]">
          <span>— Semua acara pada filter ini sudah ditampilkan —</span>
        </div>
      )}
    </div>
  );
}
