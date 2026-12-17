import * as React from "react";
import {
  BellOff,
  BellRing,
  Check,
  Copy,
  Filter,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { SekbidRow } from "@/api/kalender";
import type { MasterAngkatanRow, SuperAdminUserRow } from "@/api/superadmin";
import { OsisDropdown, type OsisDropdownOption } from "@/components/osis/OsisDropdown";
import { OsisPanel, OsisStatCard } from "@/components/osis/OsisKit";
import { Skel } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, initialsName } from "@/lib/utils";

type StatusFilter = "semua" | "aktif" | "belum";

export interface NotifSubscribersPanelProps {
  users: SuperAdminUserRow[];
  sekbidList: SekbidRow[];
  angkatanList: MasterAngkatanRow[];
  userDevices: Record<string, number>;
  defaultAngkatanId?: number | null;
  loading?: boolean;
  refreshing?: boolean;
  onRefresh: () => void;
  onPickUserForBroadcast: (userId: number) => void;
}

export function NotifSubscribersPanel({
  users,
  sekbidList,
  angkatanList,
  userDevices,
  defaultAngkatanId = null,
  loading = false,
  refreshing = false,
  onRefresh,
  onPickUserForBroadcast,
}: NotifSubscribersPanelProps) {
  const [angkatanId, setAngkatanId] = React.useState<number | null>(
    defaultAngkatanId,
  );
  const [didInitAngkatan, setDidInitAngkatan] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("semua");
  const [sekbidFilter, setSekbidFilter] = React.useState<string>("all");
  const [query, setQuery] = React.useState("");
  const [copiedWa, setCopiedWa] = React.useState(false);

  // Set default ke angkatan aktif/user begitu data angkatan siap
  React.useEffect(() => {
    if (didInitAngkatan || angkatanList.length === 0) return;
    if (defaultAngkatanId && angkatanList.some((a) => a.id === defaultAngkatanId)) {
      setAngkatanId(defaultAngkatanId);
      setDidInitAngkatan(true);
      return;
    }
    const aktifPertama = angkatanList.find((a) => a.aktif);
    if (aktifPertama) {
      setAngkatanId(aktifPertama.id);
    }
    setDidInitAngkatan(true);
  }, [angkatanList, defaultAngkatanId, didInitAngkatan]);

  const getDevices = React.useCallback(
    (uid: number) => Number(userDevices[String(uid)] || 0),
    [userDevices],
  );

  // Hitung aktif/total per angkatan untuk pill filter
  const angkatanStats = React.useMemo(() => {
    const map = new Map<number, { aktif: number; total: number }>();
    for (const u of users) {
      if (!u.angkatan_id) continue;
      const cur = map.get(u.angkatan_id) || { aktif: 0, total: 0 };
      cur.total += 1;
      if (getDevices(u.id) > 0) cur.aktif += 1;
      map.set(u.angkatan_id, cur);
    }
    return map;
  }, [users, getDevices]);

  // Users dalam scope angkatan terpilih
  const scopedUsers = React.useMemo(() => {
    if (!angkatanId) return users;
    return users.filter((u) => Number(u.angkatan_id) === angkatanId);
  }, [users, angkatanId]);

  const summary = React.useMemo(() => {
    let aktifUsers = 0;
    let totalDevices = 0;
    for (const u of scopedUsers) {
      const dev = getDevices(u.id);
      if (dev > 0) {
        aktifUsers += 1;
        totalDevices += dev;
      }
    }
    const totalUsers = scopedUsers.length;
    const belumUsers = Math.max(0, totalUsers - aktifUsers);
    const pct = totalUsers > 0 ? Math.round((aktifUsers / totalUsers) * 100) : 0;
    return { aktifUsers, belumUsers, totalUsers, totalDevices, pct };
  }, [scopedUsers, getDevices]);

  const sekbidOptions = React.useMemo<OsisDropdownOption[]>(() => {
    const opts: OsisDropdownOption[] = [
      { value: "all", label: "Semua Sekbid / BPH" },
    ];
    for (const s of sekbidList) {
      const grp =
        String(s.kategori || "").toUpperCase() === "BPH" ? "BPH" : "Sekbid";
      opts.push({ value: String(s.id), label: s.nama, group: grp });
    }
    return opts;
  }, [sekbidList]);

  const filteredUsers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedUsers
      .filter((u) => {
        const dev = getDevices(u.id);
        if (statusFilter === "aktif" && dev === 0) return false;
        if (statusFilter === "belum" && dev > 0) return false;
        if (
          sekbidFilter !== "all" &&
          String(u.sekbid_id ?? "") !== sekbidFilter
        ) {
          return false;
        }
        if (!q) return true;
        const hay =
          `${u.nama} ${u.username} ${u.jabatan} ${u.sekbid_nama} ${u.angkatan}`.toLowerCase();
        return q.split(/\s+/).every((tok) => hay.includes(tok));
      })
      .sort((a, b) => {
        const da = getDevices(a.id);
        const db = getDevices(b.id);
        if (statusFilter === "semua" && (db > 0 ? 1 : 0) !== (da > 0 ? 1 : 0)) {
          return db > 0 ? 1 : -1;
        }
        return a.nama.localeCompare(b.nama, "id");
      });
  }, [scopedUsers, statusFilter, sekbidFilter, query, getDevices]);

  // Daftar belum aktif sesuai filter angkatan & sekbid (untuk tombol Salin WA)
  const belumAktifList = React.useMemo(() => {
    return scopedUsers
      .filter((u) => {
        if (getDevices(u.id) > 0) return false;
        if (
          sekbidFilter !== "all" &&
          String(u.sekbid_id ?? "") !== sekbidFilter
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }, [scopedUsers, sekbidFilter, getDevices]);

  const selectedAngkatanNama = React.useMemo(() => {
    if (!angkatanId) return "Semua Angkatan";
    return angkatanList.find((a) => a.id === angkatanId)?.nama || "Angkatan";
  }, [angkatanId, angkatanList]);

  async function handleCopyBelumAktif() {
    if (belumAktifList.length === 0) {
      toast.info("Semua pengurus di filter ini sudah mengaktifkan notifikasi!");
      return;
    }
    const sekLabel =
      sekbidFilter !== "all"
        ? sekbidList.find((s) => String(s.id) === sekbidFilter)?.nama
        : "";
    const header = `*BELUM AKTIFKAN NOTIFIKASI OSIS*\n${selectedAngkatanNama}${sekLabel ? ` · ${sekLabel}` : ""} (${belumAktifList.length} orang)`;
    const lines = belumAktifList.map((u, idx) => {
      const div = u.sekbid_nama || u.jabatan || "";
      return `${idx + 1}. ${u.nama}${div ? ` (${div})` : ""}`;
    });
    const footer =
      "\nYuk aktifkan notifikasi di aplikasi *OSIS TARPAN ONE* biar info rapat & absen langsung masuk!";
    const text = `${header}\n\n${lines.join("\n")}\n${footer}`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      toast.success(
        `Daftar ${belumAktifList.length} pengurus belum aktif disalin untuk WA!`,
      );
      window.setTimeout(() => setCopiedWa(false), 2200);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  }

  const allActiveTotal = React.useMemo(
    () => users.filter((u) => getDevices(u.id) > 0).length,
    [users, getDevices],
  );

  return (
    <div className="space-y-4">
      {/* KPI Cards (bisa diklik untuk langsung filter) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <OsisStatCard
          label="Sudah Aktif"
          value={loading ? "…" : summary.aktifUsers}
          sub={`${summary.totalDevices} perangkat HP terdaftar`}
          icon={BellRing}
          tone="green"
          surface="mint"
          active={statusFilter === "aktif"}
          onClick={() =>
            setStatusFilter((prev) => (prev === "aktif" ? "semua" : "aktif"))
          }
        />
        <OsisStatCard
          label="Belum Aktif"
          value={loading ? "…" : summary.belumUsers}
          sub={
            summary.totalUsers > 0
              ? `${100 - summary.pct}% belum menyalakan notif`
              : "Tidak ada data"
          }
          icon={BellOff}
          tone="red"
          surface="amber"
          active={statusFilter === "belum"}
          onClick={() =>
            setStatusFilter((prev) => (prev === "belum" ? "semua" : "belum"))
          }
        />
        <OsisStatCard
          label="Cakupan Notif"
          value={loading ? "…" : `${summary.pct}%`}
          sub={`${summary.aktifUsers} dari ${summary.totalUsers} pengurus (${selectedAngkatanNama})`}
          icon={Users}
          tone="blue"
          active={statusFilter === "semua"}
          onClick={() => setStatusFilter("semua")}
        />
      </div>

      {/* Panel Daftar Pengurus */}
      <OsisPanel
        title="Daftar Status Notifikasi Pengurus"
        subtitle="Pantau pengurus yang sudah mendaftarkan perangkat dan yang belum mengaktifkan notifikasi"
        icon={Smartphone}
        iconTone="yellow"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="yellow"
              disabled={loading || belumAktifList.length === 0}
              onClick={() => void handleCopyBelumAktif()}
            >
              {copiedWa ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedWa
                  ? "Tersalin!"
                  : `Salin Belum Aktif (${belumAktifList.length})`}
              </span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={refreshing}
              onClick={onRefresh}
              title="Segarkan data status notifikasi"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Segarkan</span>
            </Button>
          </div>
        }
        contentClassName="space-y-3.5"
      >
        {/* Progress bar cakupan */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="text-[var(--gray)]">
              Progres aktif —{" "}
              <b className="text-[var(--ink)]">{selectedAngkatanNama}</b>
            </span>
            <span className="tabular text-[var(--ink)]">
              {summary.aktifUsers}/{summary.totalUsers} pengurus ({summary.pct}%)
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
            <div
              className="h-full bg-[var(--green)] transition-all duration-300"
              style={{ width: `${summary.pct}%` }}
            />
          </div>
        </div>

        {/* Filter Angkatan Pills */}
        {angkatanList.length > 0 && (
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
              <Filter className="h-3 w-3 text-[var(--red)]" />
              <span>Filter Angkatan</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAngkatanId(null)}
                className={cn(
                  "rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer tabular",
                  angkatanId === null
                    ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                )}
              >
                Semua ({allActiveTotal}/{users.length})
              </button>
              {angkatanList.map((ang) => {
                const st = angkatanStats.get(ang.id) || { aktif: 0, total: 0 };
                if (st.total === 0) return null;
                const active = angkatanId === ang.id;
                return (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() => setAngkatanId(ang.id)}
                    className={cn(
                      "rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer tabular",
                      active
                        ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                    )}
                  >
                    {ang.nama} ({st.aktif}/{st.total})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Filter Bar: Status + Search + Sekbid */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {/* Segmented Status Filter */}
          <div className="inline-flex rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1 shrink-0">
            {(
              [
                ["semua", `Semua (${summary.totalUsers})`],
                ["aktif", `Aktif (${summary.aktifUsers})`],
                ["belum", `Belum (${summary.belumUsers})`],
              ] as Array<[StatusFilter, string]>
            ).map(([val, lbl]) => {
              const active = statusFilter === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={cn(
                    "rounded-[8px] px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer tabular",
                    active
                      ? val === "aktif"
                        ? "bg-[var(--green)] text-white"
                        : val === "belum"
                          ? "bg-[var(--red)] text-white"
                          : "bg-[var(--inv-bg)] text-[var(--yellow)]"
                      : "text-[var(--gray)] hover:text-[var(--ink)]",
                  )}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, username, jabatan…"
              className="h-9 pl-8 pr-8 text-xs"
            />
            {query && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filter Sekbid */}
          <div className="w-full sm:w-52 shrink-0">
            <OsisDropdown
              value={sekbidFilter}
              onChange={setSekbidFilter}
              options={sekbidOptions}
              size="sm"
              ariaLabel="Filter sekbid"
            />
          </div>
        </div>

        {/* List Pengurus */}
        {loading ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skel key={idx} className="h-16 w-full rounded-[14px]" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-8 text-center">
            <div className="text-sm font-black text-[var(--ink)]">
              Tidak ada pengurus yang cocok
            </div>
            <p className="mt-1 text-xs font-semibold text-[var(--gray)]">
              Coba ubah filter angkatan, sekbid, status, atau kata kunci
              pencarian.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {filteredUsers.map((u) => {
              const devCount = getDevices(u.id);
              const isActive = devCount > 0;
              return (
                <div
                  key={u.id}
                  className={cn(
                    "flex items-center justify-between gap-2.5 rounded-[14px] border-2 p-3 transition-colors",
                    isActive
                      ? "border-[var(--bd)] bg-[var(--surface)] shadow-[2.5px_2.5px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--paper)]/75",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] text-xs font-black",
                        isActive
                          ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                          : "bg-[var(--paper-2)] text-[var(--gray)]",
                      )}
                    >
                      {initialsName(u.nama)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs sm:text-[13px] font-black text-[var(--ink)]">
                        {u.nama}
                      </div>
                      <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                        @{u.username}
                        {u.sekbid_nama ? ` · ${u.sekbid_nama}` : u.jabatan ? ` · ${u.jabatan}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isActive ? (
                      <>
                        <Badge variant="green" className="tabular gap-1">
                          <BellRing className="h-3 w-3" />
                          <span>{devCount} HP</span>
                        </Badge>
                        <button
                          type="button"
                          onClick={() => onPickUserForBroadcast(u.id)}
                          title={`Kirim notif khusus ke ${u.nama}`}
                          aria-label={`Kirim notif ke ${u.nama}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] transition-colors hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
                        >
                          <Send className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <Badge variant="secondary" className="gap-1 opacity-85">
                        <BellOff className="h-3 w-3 text-[var(--red)]" />
                        <span>Belum</span>
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </OsisPanel>
    </div>
  );
}
