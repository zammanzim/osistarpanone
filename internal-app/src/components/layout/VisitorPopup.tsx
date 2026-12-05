import * as React from "react";
import {
  BarChart3,
  Eye,
  FolderOpen,
  Info,
  LogIn,
  Smartphone,
  User,
} from "lucide-react";
import {
  isVisitorOnline,
  tanggalWibKey,
  type OsisVisitorRow,
} from "@/api/visitor";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface VisitorPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: OsisVisitorRow[];
  isLoading: boolean;
}

function formatJamMasuk(t: string | null | undefined): string {
  if (!t) return "-";
  try {
    return new Date(t).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

function formatWaktuLalu(t: string | null | undefined): string {
  if (!t) return "-";
  try {
    const ms = Date.now() - new Date(t).getTime();
    if (ms < 0 || ms < 60_000) return "baru saja";
    const mnt = Math.floor(ms / 60_000);
    if (mnt < 60) return `${mnt} mnt lalu`;
    const jam = Math.floor(mnt / 60);
    if (jam < 24) return `${jam} jam lalu`;
    const hari = Math.floor(jam / 24);
    if (hari === 1) return "kemarin";
    return `${hari} hari lalu`;
  } catch {
    return "-";
  }
}

/**
 * Popup Statistik Pengunjung 1:1 (paritas OsisVisitor di osis-visitor.js & style.css)
 */
export function VisitorPopup({
  open,
  onOpenChange,
  rows,
  isLoading,
}: VisitorPopupProps) {
  const [tab, setTab] = React.useState<"hari" | "total">("hari");

  const { rowsHari, rowsSemua, totalKunjungan } = React.useMemo(() => {
    const todayKey = tanggalWibKey(Date.now());
    const sorted = [...rows].sort(
      (a, b) =>
        new Date(b.last_seen || 0).getTime() -
        new Date(a.last_seen || 0).getTime(),
    );
    const hari = sorted.filter((r) => tanggalWibKey(r.last_seen) === todayKey);
    const total = sorted.reduce((acc, r) => acc + Number(r.jumlah || 0), 0);
    return { rowsHari: hari, rowsSemua: sorted, totalKunjungan: total };
  }, [rows]);

  const list = tab === "total" ? rowsSemua : rowsHari;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black uppercase tracking-tight">
            <Eye className="h-4 w-4 text-[var(--red)]" />
            <span>Pengunjung</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Statistik perangkat pengurus yang mengakses dashboard OSIS.
          </DialogDescription>
        </DialogHeader>

        {/* 2 Kartu Stat: Hari Ini (Kuning) + Total (Putih) */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-3 py-3.5 text-center shadow-[3px_3px_0_var(--sh)]">
            <b className="tabular block text-2xl font-black leading-none text-[var(--on-yellow)]">
              {isLoading ? "-" : rowsHari.length.toLocaleString("id-ID")}
            </b>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.05em] text-[var(--on-yellow)]/80">
              <Eye className="h-3 w-3" /> Hari Ini
            </span>
          </div>
          <div className="rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3 py-3.5 text-center">
            <b className="tabular block text-2xl font-black leading-none text-[var(--gray)]">
              {isLoading ? "-" : totalKunjungan.toLocaleString("id-ID")}
            </b>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.05em] text-[var(--gray)]">
              <BarChart3 className="h-3 w-3" /> Total
            </span>
          </div>
        </div>

        {/* Header Daftar Perangkat + Tab Pill */}
        <div className="flex items-center gap-2 border-t-[2.5px] border-[var(--bd)] pt-3.5">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-[var(--ink)]">
            <Smartphone className="h-3.5 w-3.5 text-[var(--red)]" />
            <span>Daftar Perangkat</span>
          </h4>
          <div className="ml-auto flex items-center gap-1.5">
            {(["hari", "total"] as const).map((key) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={cn(
                    "rounded-full border-2 border-[var(--bd)] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer",
                    active
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                      : "bg-[var(--surface)] text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]",
                  )}
                >
                  {key === "hari" ? "Hari Ini" : "Total"}
                </button>
              );
            })}
          </div>
        </div>

        {/* List Perangkat */}
        <div className="flex max-h-[240px] flex-col gap-2 overflow-y-auto pr-1">
          {isLoading ? (
            <div className="py-8 text-center text-xs font-bold text-[var(--gray)]">
              Memuat daftar...
            </div>
          ) : list.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-[var(--gray)]">
              {tab === "total"
                ? "Belum ada data pengunjung."
                : "Belum ada pengunjung hari ini."}
            </div>
          ) : (
            list.map((v, idx) => {
              const nama = (v.name || "").trim() || "Anonim";
              const hal = (v.halaman || "").trim() || "-";
              const online = isVisitorOnline(v.last_seen);
              return (
                <div
                  key={String(v.id ?? v.device_key ?? idx)}
                  className={cn(
                    "rounded-[12px] border-2 border-[var(--bd)] px-2.5 py-2",
                    idx === 0
                      ? "bg-[var(--surface)] shadow-[3px_3px_0_var(--sh)]"
                      : "bg-[var(--paper-2)]",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-black text-[var(--ink)] truncate">
                        <User className="h-3 w-3 shrink-0 text-[var(--red)]" />
                        <span className="truncate">{nama}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--gray)] break-all">
                        <FolderOpen className="h-3 w-3 shrink-0 text-[var(--red)]" />
                        <span>{hal}</span>
                      </div>
                    </div>
                    <div className="flex max-w-[48%] shrink-0 flex-col items-end gap-1 text-right">
                      <div
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[11px] font-extrabold",
                          online
                            ? "text-[var(--tone-green-fg)]"
                            : "text-[var(--gray)]",
                        )}
                      >
                        <span className={cn("vdot", online && "on")} />
                        <span>
                          {online
                            ? "Online"
                            : `Aktif ${formatWaktuLalu(v.last_seen)}`}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--gray)]">
                        <LogIn className="h-2.5 w-2.5 text-[var(--red)]" />
                        <span>Masuk: {formatJamMasuk(v.masuk)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] font-semibold text-[var(--gray)]">
          <Info className="h-3.5 w-3.5 text-[var(--red)]" />
          <span>Satu perangkat dihitung 1x per hari.</span>
        </p>
      </DialogContent>
    </Dialog>
  );
}
