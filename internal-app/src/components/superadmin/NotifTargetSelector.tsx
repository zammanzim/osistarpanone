import * as React from "react";
import {
  Check,
  Filter,
  Globe,
  Layers,
  Search,
  Shield,
  Smartphone,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { SekbidRow } from "@/api/kalender";
import type { MasterAngkatanRow, SuperAdminUserRow } from "@/api/superadmin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, initialsName } from "@/lib/utils";

export type NotifTargetMode = "osis" | "sekbid" | "custom" | "publik" | "semua";

export interface NotifTargetSelectorProps {
  mode: NotifTargetMode;
  onModeChange: (m: NotifTargetMode) => void;
  selectedSekbidIds: number[];
  onSelectedSekbidIdsChange: (ids: number[]) => void;
  selectedUserIds: number[];
  onSelectedUserIdsChange: (ids: number[]) => void;
  targetAngkatanId: number | null;
  onTargetAngkatanIdChange: (id: number | null) => void;
  users: SuperAdminUserRow[];
  sekbidList: SekbidRow[];
  angkatanList: MasterAngkatanRow[];
  userDevices: Record<string, number>;
  subCounts: { total?: number; publik?: number; osis?: number; semua?: number };
  loadingRef?: boolean;
}

const MODE_OPTS: Array<{
  value: NotifTargetMode;
  label: string;
  desc: string;
  icon: typeof Users;
}> = [
  {
    value: "osis",
    label: "Pengurus OSIS",
    desc: "Semua pengurus",
    icon: Shield,
  },
  {
    value: "sekbid",
    label: "Khusus Sekbid",
    desc: "Pilih 1+ BPH/Sekbid",
    icon: Layers,
  },
  {
    value: "custom",
    label: "Custom User",
    desc: "Pilih orang tertentu",
    icon: UserCheck,
  },
  {
    value: "publik",
    label: "Publik",
    desc: "Pengunjung web",
    icon: Globe,
  },
  {
    value: "semua",
    label: "Semua Target",
    desc: "Publik + OSIS",
    icon: Users,
  },
];

export function NotifTargetSelector({
  mode,
  onModeChange,
  selectedSekbidIds,
  onSelectedSekbidIdsChange,
  selectedUserIds,
  onSelectedUserIdsChange,
  targetAngkatanId,
  onTargetAngkatanIdChange,
  users,
  sekbidList,
  angkatanList,
  userDevices,
  subCounts,
  loadingRef = false,
}: NotifTargetSelectorProps) {
  const [userQuery, setUserQuery] = React.useState("");
  const [onlyActiveNotif, setOnlyActiveNotif] = React.useState(false);
  const [filterSekbidCustom, setFilterSekbidCustom] =
    React.useState<string>("all");

  const getDeviceCount = React.useCallback(
    (uid: number) => Number(userDevices[String(uid)] || 0),
    [userDevices],
  );

  const selectedSekbidSet = React.useMemo(
    () => new Set(selectedSekbidIds),
    [selectedSekbidIds],
  );
  const selectedUserSet = React.useMemo(
    () => new Set(selectedUserIds),
    [selectedUserIds],
  );

  // Hitung jumlah user & HP aktif per sekbid (respecting targetAngkatanId)
  const sekbidStats = React.useMemo(() => {
    const map = new Map<number, { users: number; devices: number }>();
    for (const u of users) {
      if (!u.sekbid_id) continue;
      if (targetAngkatanId && Number(u.angkatan_id) !== targetAngkatanId) {
        continue;
      }
      const cur = map.get(u.sekbid_id) || { users: 0, devices: 0 };
      cur.users += 1;
      cur.devices += getDeviceCount(u.id);
      map.set(u.sekbid_id, cur);
    }
    return map;
  }, [users, targetAngkatanId, getDeviceCount]);

  // Hitung jumlah HP aktif per angkatan (untuk filter angkatan di mode OSIS / Sekbid)
  const angkatanDevices = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const u of users) {
      if (!u.angkatan_id) continue;
      const dev = getDeviceCount(u.id);
      if (dev > 0) {
        map.set(u.angkatan_id, (map.get(u.angkatan_id) || 0) + dev);
      }
    }
    return map;
  }, [users, getDeviceCount]);

  const sekbidGroups = React.useMemo(() => {
    const bph = sekbidList.filter(
      (s) => String(s.kategori || "").toUpperCase() === "BPH",
    );
    const sekbid = sekbidList.filter(
      (s) => String(s.kategori || "").toUpperCase() !== "BPH",
    );
    return { bph, sekbid };
  }, [sekbidList]);

  const filteredCustomUsers = React.useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users
      .filter((u) => {
        if (targetAngkatanId && Number(u.angkatan_id) !== targetAngkatanId) {
          return false;
        }
        if (
          filterSekbidCustom !== "all" &&
          String(u.sekbid_id ?? "") !== filterSekbidCustom
        ) {
          return false;
        }
        if (onlyActiveNotif && getDeviceCount(u.id) === 0) {
          return false;
        }
        if (!q) return true;
        const hay =
          `${u.nama} ${u.username} ${u.jabatan} ${u.sekbid_nama} ${u.angkatan}`.toLowerCase();
        return q.split(/\s+/).every((tok) => hay.includes(tok));
      })
      .sort((a, b) => {
        const da = getDeviceCount(a.id);
        const db = getDeviceCount(b.id);
        if ((db > 0 ? 1 : 0) !== (da > 0 ? 1 : 0)) return db > 0 ? 1 : -1;
        return a.nama.localeCompare(b.nama, "id");
      });
  }, [
    users,
    targetAngkatanId,
    filterSekbidCustom,
    onlyActiveNotif,
    userQuery,
    getDeviceCount,
  ]);

  const selectedUsersList = React.useMemo(() => {
    const byId = new Map(users.map((u) => [u.id, u]));
    return selectedUserIds
      .map((id) => byId.get(id))
      .filter((u): u is SuperAdminUserRow => Boolean(u));
  }, [users, selectedUserIds]);

  function toggleSekbid(id: number) {
    if (selectedSekbidSet.has(id)) {
      onSelectedSekbidIdsChange(selectedSekbidIds.filter((x) => x !== id));
    } else {
      onSelectedSekbidIdsChange([...selectedSekbidIds, id]);
    }
  }

  function toggleUser(id: number) {
    if (selectedUserSet.has(id)) {
      onSelectedUserIdsChange(selectedUserIds.filter((x) => x !== id));
    } else {
      onSelectedUserIdsChange([...selectedUserIds, id]);
    }
  }

  const sekbidTargetDevices = React.useMemo(() => {
    let total = 0;
    for (const id of selectedSekbidIds) {
      total += sekbidStats.get(id)?.devices || 0;
    }
    return total;
  }, [selectedSekbidIds, sekbidStats]);

  const customTargetDevices = React.useMemo(
    () => selectedUserIds.reduce((sum, id) => sum + getDeviceCount(id), 0),
    [selectedUserIds, getDeviceCount],
  );

  const osisAngkatanDevices = React.useMemo(() => {
    if (!targetAngkatanId) return subCounts.osis;
    return angkatanDevices.get(targetAngkatanId) || 0;
  }, [targetAngkatanId, subCounts.osis, angkatanDevices]);

  return (
    <div className="space-y-3">
      <Label>Target Penerima</Label>

      {/* 5 Target Mode Cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {MODE_OPTS.map((opt) => {
          const Icon = opt.icon;
          const active = mode === opt.value;
          const badgeTxt =
            opt.value === "osis"
              ? typeof osisAngkatanDevices === "number"
                ? `${osisAngkatanDevices} HP`
                : null
              : opt.value === "sekbid"
                ? selectedSekbidIds.length > 0
                  ? `${sekbidTargetDevices} HP`
                  : null
                : opt.value === "custom"
                  ? selectedUserIds.length > 0
                    ? `${customTargetDevices} HP`
                    : null
                  : opt.value === "publik"
                    ? typeof subCounts.publik === "number"
                      ? `${subCounts.publik} HP`
                      : null
                    : typeof subCounts.total === "number"
                      ? `${subCounts.total} HP`
                      : null;

          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onModeChange(opt.value)}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-[14px] border-2 p-2.5 text-left transition-all cursor-pointer",
                active
                  ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                  : "border-[var(--bd)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
              )}
            >
              <div className="flex w-full items-center justify-between gap-1.5">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)]",
                    active
                      ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                      : "bg-[var(--surface)] text-[var(--ink)]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                {badgeTxt && (
                  <span
                    className={cn(
                      "rounded-full border border-[var(--bd)] px-1.5 py-0.5 text-[9.5px] font-black tabular",
                      active
                        ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                        : "bg-[var(--surface)] text-[var(--gray)]",
                    )}
                  >
                    {badgeTxt}
                  </span>
                )}
              </div>
              <div className="text-xs font-black leading-tight">{opt.label}</div>
              <div
                className={cn(
                  "text-[10px] font-semibold leading-snug",
                  active ? "opacity-85" : "text-[var(--gray)]",
                )}
              >
                {opt.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Angkatan untuk mode OSIS */}
      {mode === "osis" && angkatanList.length > 0 && (
        <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Filter Angkatan (Opsional)</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onTargetAngkatanIdChange(null)}
              className={cn(
                "rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer",
                targetAngkatanId === null
                  ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
              )}
            >
              Semua Angkatan ({subCounts.osis ?? 0} HP)
            </button>
            {angkatanList.map((ang) => {
              const active = targetAngkatanId === ang.id;
              const dev = angkatanDevices.get(ang.id) || 0;
              return (
                <button
                  key={ang.id}
                  type="button"
                  onClick={() => onTargetAngkatanIdChange(ang.id)}
                  className={cn(
                    "rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer",
                    active
                      ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                  )}
                >
                  {ang.nama} ({dev} HP)
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Picker Khusus Sekbid / BPH */}
      {mode === "sekbid" && (
        <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-[var(--ink)]">
              Pilih Sekbid / BPH ({selectedSekbidIds.length} dipilih ·{" "}
              <span className="text-[var(--green)]">
                {sekbidTargetDevices} HP aktif
              </span>
              )
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {angkatanList.length > 0 && (
                <Select
                  value={targetAngkatanId ? String(targetAngkatanId) : "all"}
                  onValueChange={(v) =>
                    onTargetAngkatanIdChange(v === "all" ? null : Number(v))
                  }
                >
                  <SelectTrigger className="h-7 w-auto min-w-[140px] bg-[var(--surface)] text-[11px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Angkatan</SelectItem>
                    {angkatanList.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() =>
                  onSelectedSekbidIdsChange(sekbidGroups.bph.map((s) => s.id))
                }
              >
                Semua BPH
              </Button>
              {selectedSekbidIds.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px] text-[var(--red)]"
                  onClick={() => onSelectedSekbidIdsChange([])}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          {loadingRef && sekbidList.length === 0 ? (
            <div className="py-4 text-center text-xs font-semibold text-[var(--gray)]">
              Memuat daftar BPH &amp; Sekbid...
            </div>
          ) : (
            <div className="space-y-2.5">
              {sekbidGroups.bph.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[var(--gray)]">
                    BPH (Pengurus Inti)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sekbidGroups.bph.map((s) => {
                      const active = selectedSekbidSet.has(s.id);
                      const st = sekbidStats.get(s.id) || {
                        users: 0,
                        devices: 0,
                      };
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSekbid(s.id)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-[11px] border-2 px-2.5 py-1.5 text-xs font-extrabold transition-all cursor-pointer",
                            active
                              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          <span>{s.nama}</span>
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[10px] font-black tabular",
                              st.devices > 0
                                ? active
                                  ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                                  : "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                : "bg-[var(--paper-2)] text-[var(--gray)]",
                            )}
                          >
                            {st.devices} HP
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {sekbidGroups.sekbid.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[var(--gray)]">
                    Sekbid
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sekbidGroups.sekbid.map((s) => {
                      const active = selectedSekbidSet.has(s.id);
                      const st = sekbidStats.get(s.id) || {
                        users: 0,
                        devices: 0,
                      };
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSekbid(s.id)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-[11px] border-2 px-2.5 py-1.5 text-xs font-extrabold transition-all cursor-pointer",
                            active
                              ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bd)]",
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          <span>{s.nama}</span>
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[10px] font-black tabular",
                              st.devices > 0
                                ? active
                                  ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                                  : "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                : "bg-[var(--paper-2)] text-[var(--gray)]",
                            )}
                          >
                            {st.devices} HP
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Picker Custom User */}
      {mode === "custom" && (
        <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3.5 space-y-3">
          {/* Selected Chips */}
          {selectedUsersList.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-black">
                <span>
                  {selectedUsersList.length} user dipilih ·{" "}
                  <span className="text-[var(--green)]">
                    {customTargetDevices} HP aktif
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onSelectedUserIdsChange([])}
                  className="text-[11px] font-extrabold text-[var(--red)] hover:underline cursor-pointer"
                >
                  Kosongkan semua
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedUsersList.map((u) => {
                  const dev = getDeviceCount(u.id);
                  return (
                    <span
                      key={u.id}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-black text-[var(--on-yellow)]"
                    >
                      <span className="max-w-[140px] truncate">{u.nama}</span>
                      <span className="opacity-70 text-[10px]">
                        ({dev} HP)
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleUser(u.id)}
                        className="ml-0.5 rounded-full hover:bg-black/15 p-0.5 cursor-pointer"
                        aria-label={`Hapus ${u.nama}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search & Filters */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
              <Input
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Cari nama, username, jabatan..."
                className="h-9 bg-[var(--surface)] pl-8 text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                value={filterSekbidCustom}
                onValueChange={setFilterSekbidCustom}
              >
                <SelectTrigger className="h-9 bg-[var(--surface)] text-xs">
                  <SelectValue placeholder="Semua Sekbid" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Sekbid</SelectItem>
                  {sekbidList.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Select
                value={targetAngkatanId ? String(targetAngkatanId) : "all"}
                onValueChange={(v) =>
                  onTargetAngkatanIdChange(v === "all" ? null : Number(v))
                }
              >
                <SelectTrigger className="h-9 bg-[var(--surface)] text-xs">
                  <SelectValue placeholder="Semua Angkatan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Angkatan</SelectItem>
                  {angkatanList.map((a) => (
                    <SelectItem key={a.id} value={String(a.id)}>
                      {a.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOnlyActiveNotif((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer",
                onlyActiveNotif
                  ? "border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--gray)] hover:border-[var(--bd)]",
              )}
            >
              <Smartphone className="h-3 w-3" />
              <span>Hanya yang notif aktif</span>
            </button>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-[11px]"
                disabled={filteredCustomUsers.length === 0}
                onClick={() => {
                  const next = new Set(selectedUserIds);
                  for (const u of filteredCustomUsers) {
                    if (getDeviceCount(u.id) > 0 || !onlyActiveNotif) {
                      next.add(u.id);
                    }
                  }
                  onSelectedUserIdsChange([...next]);
                }}
              >
                Pilih Semua ({filteredCustomUsers.length})
              </Button>
            </div>
          </div>

          {/* Scrollable User Checklist */}
          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
            {loadingRef && users.length === 0 ? (
              <div className="py-5 text-center text-xs font-semibold text-[var(--gray)]">
                Memuat daftar akun pengurus...
              </div>
            ) : filteredCustomUsers.length === 0 ? (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] py-5 text-center text-xs font-semibold text-[var(--gray)]">
                Tidak ada pengurus yang cocok dengan filter ini.
              </div>
            ) : (
              filteredCustomUsers.map((u) => {
                const checked = selectedUserSet.has(u.id);
                const dev = getDeviceCount(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleUser(u.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2.5 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                      checked
                        ? "border-[var(--bd)] bg-[var(--yellow)]/30 shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--bd)] transition-colors",
                          checked
                            ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                            : "bg-[var(--paper)]",
                        )}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[var(--bd)] bg-[var(--paper-2)] text-[10px] font-black text-[var(--ink)]">
                        {initialsName(u.nama)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                          {u.nama}
                        </div>
                        <div className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                          {[u.jabatan, u.sekbid_nama, u.angkatan]
                            .filter(Boolean)
                            .join(" · ") || `@${u.username}`}
                        </div>
                      </div>
                    </div>

                    {dev > 0 ? (
                      <Badge variant="green" className="shrink-0 text-[10px]">
                        {dev} HP
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="shrink-0 text-[10px] opacity-75">
                        Belum aktif
                      </Badge>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
