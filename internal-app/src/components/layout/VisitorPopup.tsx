import * as React from "react";
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Compass,
  Eye,
  Globe,
  Info,
  Laptop,
  LogIn,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  Users,
  X,
} from "lucide-react";
import {
  isVisitorOnline,
  tanggalWibKey,
  type OsisVisitorRow,
} from "@/api/visitor";
import { findModuleByPath } from "@/lib/menu";
import { cn, initialsName } from "@/lib/utils";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { Button } from "@/components/ui/button";

interface VisitorPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: OsisVisitorRow[];
  isLoading: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  currentUserId?: string | number | null;
  angkatanLabel?: string | null;
}

type VisitorTab = "hari" | "online" | "total";

const ANOMALY_THRESHOLD = 10_000;

function formatJamMasuk(
  t: string | null | undefined,
  todayKey: string,
): string {
  if (!t) return "-";
  try {
    const d = new Date(t);
    const jam = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .format(d)
      .replace(".", ":");
    if (tanggalWibKey(d) === todayKey) return `Masuk ${jam} WIB`;
    const tgl = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
    }).format(d);
    return `${tgl} · ${jam}`;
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

function formatHalamanLabel(raw: string | null | undefined): string {
  const s = String(raw || "").trim();
  if (!s) return "Dashboard";
  if (s === "osis/index" || s === "osis/osis" || s === "/" || s === "index") {
    return "Dashboard";
  }
  const normalized = s.startsWith("osis/")
    ? `/${s.slice(5)}`
    : s.startsWith("/")
      ? s
      : `/${s}`;
  const mod = findModuleByPath(normalized);
  if (mod) return mod.label;
  // Rapikan slug fallback (mis. /absensi-qr -> Absensi Qr)
  const clean = normalized.replace(/^\/+|\/+$/g, "").split("/")[0] || "";
  if (!clean) return "Dashboard";
  return clean
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getDeviceMeta(v: OsisVisitorRow) {
  const tipe = String(v.tipe || "").toLowerCase();
  const isApp = String(v.mode || "").toLowerCase() === "app";
  const Icon = tipe.includes("tablet")
    ? Tablet
    : tipe.includes("mobile")
      ? Smartphone
      : Laptop;
  const label = (v.label || "").trim();
  const cleanLabel =
    label && label.toLowerCase() !== "unknown"
      ? label
      : tipe.includes("mobile")
        ? "HP"
        : tipe.includes("tablet")
          ? "Tablet"
          : "Desktop";
  return { Icon, isApp, cleanLabel };
}

function isSameUser(
  v: OsisVisitorRow,
  currentUserId: string | number | null | undefined,
): boolean {
  if (currentUserId == null || currentUserId === "") return false;
  const target = `osis:${String(currentUserId).trim().toLowerCase()}`;
  return String(v.user_key || "").trim().toLowerCase() === target;
}

/**
 * Popup Statistik Pengunjung Portal Internal — Neo-Brutalist, responsif, light & dark mode.
 */
export function VisitorPopup({
  open,
  onOpenChange,
  rows,
  isLoading,
  isRefreshing = false,
  onRefresh,
  currentUserId = null,
  angkatanLabel = null,
}: VisitorPopupProps) {
  const [tab, setTab] = React.useState<VisitorTab>("hari");
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const {
    todayKey,
    rowsOnline,
    rowsHari,
    rowsSemua,
    totalKunjungan,
    hasAnomaly,
  } = React.useMemo(() => {
    const tk = tanggalWibKey(Date.now());
    const sorted = [...rows].sort(
      (a, b) =>
        new Date(b.last_seen || 0).getTime() -
        new Date(a.last_seen || 0).getTime(),
    );
    const online = sorted.filter((r) => isVisitorOnline(r.last_seen));
    const hari = sorted.filter((r) => tanggalWibKey(r.last_seen) === tk);
    let total = 0;
    let anomaly = false;
    for (const r of sorted) {
      const j = Number(r.jumlah || 0);
      total += j;
      if (j >= ANOMALY_THRESHOLD) anomaly = true;
    }
    return {
      todayKey: tk,
      rowsOnline: online,
      rowsHari: hari,
      rowsSemua: sorted,
      totalKunjungan: total,
      hasAnomaly: anomaly,
    };
  }, [rows]);

  const baseList =
    tab === "online" ? rowsOnline : tab === "total" ? rowsSemua : rowsHari;

  const list = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter((v) => {
      const hay = [
        v.name || "anonim",
        formatHalamanLabel(v.halaman),
        v.halaman || "",
        v.label || "",
        v.mode === "app" ? "apk app" : "web browser",
      ]
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((tok) => hay.includes(tok));
    });
  }, [baseList, query]);

  const showSearch = rowsSemua.length >= 6 || query.length > 0;
  const subtitle = angkatanLabel
    ? `Statistik aktif · ${angkatanLabel}`
    : "Statistik aktif · Semua Angkatan";

  return (
    <OsisDetailDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Pengunjung Portal"
      subtitle={subtitle}
      icon={Eye}
      iconTone="yellow"
      badge={
        !isLoading && rowsOnline.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-2.5 py-0.5 text-[10.5px] font-black text-[var(--tone-green-fg)] tabular">
            <span className="vdot on" />
            {rowsOnline.length} online
          </span>
        ) : undefined
      }
      size="md"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--gray)]">
            <Info className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
            <span>1 akun dihitung 1× per hari WIB</span>
          </span>
          {onRefresh && (
            <Button
              type="button"
              variant="yellow"
              size="sm"
              disabled={isRefreshing}
              onClick={onRefresh}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
              />
              <span>Segarkan</span>
            </Button>
          )}
        </div>
      }
    >
      {/* 3 KPI Cards (klik untuk langsung pindah tab) */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setTab("online")}
          className={cn(
            "group rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] px-2.5 py-3 text-left transition-all cursor-pointer",
            tab === "online"
              ? "shadow-[3.5px_3.5px_0_var(--sh)] -translate-x-0.5 -translate-y-0.5"
              : "hover:-translate-y-0.5 hover:shadow-[2.5px_2.5px_0_var(--sh)]",
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-black uppercase tracking-[0.06em] text-[var(--tone-green-fg)]">
              Online
            </span>
            <span className={cn("vdot", rowsOnline.length > 0 && "on")} />
          </div>
          <div className="tabular mt-1.5 text-xl sm:text-2xl font-black leading-none text-[var(--tone-green-fg)]">
            {isLoading ? "—" : rowsOnline.length.toLocaleString("id-ID")}
          </div>
          <div className="mt-1 truncate text-[10px] font-bold text-[var(--tone-green-fg)]/80">
            aktif &lt;3 mnt
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("hari")}
          className={cn(
            "group rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-3 text-left transition-all cursor-pointer",
            tab === "hari"
              ? "shadow-[3.5px_3.5px_0_var(--sh)] -translate-x-0.5 -translate-y-0.5"
              : "hover:-translate-y-0.5 hover:shadow-[2.5px_2.5px_0_var(--sh)]",
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-black uppercase tracking-[0.06em] text-[var(--on-yellow)]/80">
              Hari Ini
            </span>
            <Eye className="h-3.5 w-3.5 shrink-0 text-[var(--on-yellow)]" />
          </div>
          <div className="tabular mt-1.5 text-xl sm:text-2xl font-black leading-none text-[var(--on-yellow)]">
            {isLoading ? "—" : rowsHari.length.toLocaleString("id-ID")}
          </div>
          <div className="mt-1 truncate text-[10px] font-bold text-[var(--on-yellow)]/75">
            pengurus aktif
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("total")}
          className={cn(
            "group rounded-[16px] border-[2.5px] border-[var(--bd)] px-2.5 py-3 text-left transition-all cursor-pointer",
            hasAnomaly ? "bg-[var(--tone-amber-bg)]" : "bg-[var(--paper-2)]",
            tab === "total"
              ? "shadow-[3.5px_3.5px_0_var(--sh)] -translate-x-0.5 -translate-y-0.5"
              : "hover:-translate-y-0.5 hover:shadow-[2.5px_2.5px_0_var(--sh)]",
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={cn(
                "text-[10px] font-black uppercase tracking-[0.06em] truncate",
                hasAnomaly
                  ? "text-[var(--tone-amber-fg)]"
                  : "text-[var(--gray)]",
              )}
            >
              Total
            </span>
            {hasAnomaly ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--tone-amber-fg)]" />
            ) : (
              <BarChart3 className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
            )}
          </div>
          <div
            className={cn(
              "tabular mt-1.5 text-xl sm:text-2xl font-black leading-none truncate",
              hasAnomaly ? "text-[var(--tone-amber-fg)]" : "text-[var(--ink)]",
            )}
            title={totalKunjungan.toLocaleString("id-ID")}
          >
            {isLoading ? "—" : totalKunjungan.toLocaleString("id-ID")}
          </div>
          <div
            className={cn(
              "mt-1 truncate text-[10px] font-bold tabular",
              hasAnomaly
                ? "text-[var(--tone-amber-fg)]/85"
                : "text-[var(--gray)]",
            )}
          >
            {isLoading
              ? "memuat…"
              : `${rowsSemua.length.toLocaleString("id-ID")} akun unik`}
          </div>
        </button>
      </div>

      {/* Banner peringatan jujur jika data DB masih ada anomali eksponensial */}
      {!isLoading && hasAnomaly && (
        <div className="flex items-start gap-2 rounded-[13px] border-2 border-[var(--tone-amber-fg)]/45 bg-[var(--tone-amber-bg)] px-3 py-2 text-[11px] font-semibold leading-snug text-[var(--tone-amber-fg)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Ada angka kunjungan tidak wajar (bug hitung ganda lama saat pindah
            perangkat). Jalankan migrasi{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[10px] font-bold dark:bg-white/10">
              migrasi-fix-visitor-race.sql
            </code>{" "}
            untuk merapikan data &amp; mengunci race condition.
          </span>
        </div>
      )}

      {/* Bar Tab Filter + Search */}
      <div className="space-y-2.5 border-t-2 border-dashed border-[var(--line)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
            {(
              [
                ["hari", "Hari Ini", rowsHari.length],
                ["online", "Online", rowsOnline.length],
                ["total", "Semua", rowsSemua.length],
              ] as Array<[VisitorTab, string, number]>
            ).map(([key, label, count]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  <span>{label}</span>
                  <span
                    className={cn(
                      "tabular rounded-full px-1.5 py-0.2 text-[9.5px] font-black",
                      active
                        ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                        : "bg-[var(--surface)] text-[var(--gray)]",
                    )}
                  >
                    {isLoading ? "·" : count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--gray)]">
            <Users className="h-3.5 w-3.5 text-[var(--red)]" />
            <span className="tabular">
              {list.length} ditampilkan
            </span>
          </div>
        </div>

        {showSearch && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, halaman, atau perangkat…"
              className="h-9 w-full rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper)] pl-8 pr-8 text-xs font-semibold text-[var(--ink)] placeholder:text-[var(--gray)] focus:outline-none focus:ring-2 focus:ring-[var(--yellow)]"
            />
            {query && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Daftar Pengunjung */}
      <div className="flex max-h-[min(46dvh,380px)] flex-col gap-2 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="space-y-2 py-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)]/70 p-2.5 animate-pulse"
              >
                <div className="h-10 w-10 shrink-0 rounded-[12px] bg-[var(--line)]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-[var(--line)]" />
                  <div className="h-2.5 w-44 rounded bg-[var(--line)]" />
                </div>
                <div className="h-5 w-16 rounded-full bg-[var(--line)]" />
              </div>
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-9 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--gray)]">
              <Eye className="h-4 w-4" />
            </span>
            <div className="text-xs font-black text-[var(--ink)]">
              {query
                ? "Tidak ada hasil yang cocok"
                : tab === "online"
                  ? "Belum ada pengurus online saat ini"
                  : tab === "total"
                    ? "Belum ada data pengunjung"
                    : "Belum ada pengunjung hari ini"}
            </div>
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-[11px] font-extrabold text-[var(--red)] hover:underline cursor-pointer"
              >
                Reset pencarian
              </button>
            )}
          </div>
        ) : (
          list.map((v, idx) => {
            const nama = (v.name || "").trim() || "Anonim";
            const halLabel = formatHalamanLabel(v.halaman);
            const online = isVisitorOnline(v.last_seen);
            const activeToday = tanggalWibKey(v.last_seen) === todayKey;
            const me = isSameUser(v, currentUserId);
            const { Icon: DeviceIcon, isApp, cleanLabel } = getDeviceMeta(v);
            const visitCount = Number(v.jumlah || 0);
            const isRowAnomaly = visitCount >= ANOMALY_THRESHOLD;

            return (
              <div
                key={String(v.device_id ?? v.id ?? v.device_key ?? idx)}
                className={cn(
                  "flex items-center gap-3 rounded-[14px] border-2 px-3 py-2.5 transition-colors",
                  online
                    ? "border-[var(--bd)] bg-[var(--surface)] shadow-[2.5px_2.5px_0_var(--sh)]"
                    : activeToday
                      ? "border-[var(--bd)]/75 bg-[var(--surface)]"
                      : "border-[var(--line)] bg-[var(--paper)]",
                )}
              >
                {/* Avatar Inisial + Dot Status */}
                <div className="relative shrink-0">
                  <div
                    className={cn(
                      "grid h-10 w-10 place-items-center rounded-[12px] border-2 border-[var(--bd)] text-xs font-black tracking-tight",
                      online
                        ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                        : activeToday
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                          : "bg-[var(--paper-2)] text-[var(--gray)]",
                    )}
                  >
                    {initialsName(nama)}
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full ring-2 ring-[var(--surface)]",
                      online ? "bg-[#22a722]" : "bg-[var(--line)]",
                    )}
                  />
                </div>

                {/* Info Utama */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="truncate text-[13px] font-black leading-tight text-[var(--ink)]">
                      {nama}
                    </span>
                    {me && (
                      <span className="rounded-full border border-[var(--bd)] bg-[var(--yellow)] px-1.5 py-0.2 text-[9.5px] font-black uppercase text-[var(--on-yellow)]">
                        Kamu
                      </span>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.2 text-[9.5px] font-black uppercase",
                        isApp
                          ? "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]"
                          : "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
                      )}
                    >
                      {isApp ? (
                        <Smartphone className="h-2.5 w-2.5" />
                      ) : (
                        <Globe className="h-2.5 w-2.5" />
                      )}
                      {isApp ? "APK" : "Web"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold text-[var(--gray)]">
                    <span className="inline-flex min-w-0 items-center gap-1 text-[var(--ink)]/85">
                      <Compass className="h-3 w-3 shrink-0 text-[var(--red)]" />
                      <span className="truncate">{halLabel}</span>
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <DeviceIcon className="h-3 w-3 shrink-0 opacity-75" />
                      <span className="truncate">{cleanLabel}</span>
                    </span>
                  </div>
                </div>

                {/* Status & Kunjungan Kanan */}
                <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                  {online ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--tone-green-fg)]">
                      <span className="vdot on !h-[6px] !w-[6px]" />
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--gray)]">
                      <Clock className="h-3 w-3 opacity-75" />
                      {formatWaktuLalu(v.last_seen)}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--gray)] tabular">
                    <span className="hidden sm:inline-flex items-center gap-0.5">
                      <LogIn className="h-2.5 w-2.5 text-[var(--red)]" />
                      {formatJamMasuk(v.masuk, todayKey)}
                    </span>
                    <span
                      title={
                        isRowAnomaly
                          ? "Angka terdampak bug hitung ganda (race condition)"
                          : `${visitCount.toLocaleString("id-ID")} hari kunjungan`
                      }
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.2 text-[9.5px] font-black",
                        isRowAnomaly
                          ? "border-[var(--tone-amber-fg)]/50 bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]"
                          : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)]",
                      )}
                    >
                      {isRowAnomaly && <AlertTriangle className="h-2.5 w-2.5" />}
                      {visitCount.toLocaleString("id-ID")}×
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </OsisDetailDialog>
  );
}
