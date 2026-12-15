import * as React from "react";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  DoorOpen,
  FileBarChart,
  Hourglass,
  Layers,
  ListChecks,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Star,
  Trash2,
  UserPen,
  Users,
  Zap,
} from "lucide-react";
import type {
  OsisSeniorItem,
  SesiProgressMeta,
  WawancaraCalon,
  WawancaraPetugas,
  WawancaraSesi,
  WawancaraSesiStatus,
} from "@/api/wawancara";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import {
  OsisGroupDivider,
  OsisPanel,
  OsisStatCard,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import {
  fmtHariTanggal,
  getNamaPetugasList,
  HASIL_STATUS_META,
  inisialNama,
  isUserAssignedToSesi,
  SESI_STATUS_META,
} from "@/components/wawancara/wawancara-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface WawancaraCalonListTabProps {
  userId: number;
  canManage: boolean;
  calon: WawancaraCalon[];
  sesiByCalon: Map<number, WawancaraSesi>;
  petugas: WawancaraPetugas[];
  senior: OsisSeniorItem[];
  totalPertanyaanUtama: number;
  progressBySesi: Record<number, SesiProgressMeta>;
  mobileTab: OsisMobileTab;
  onMobileTabChange: (t: OsisMobileTab) => void;
  onOpenSesi: (calon: WawancaraCalon) => void;
  onOpenCalonHasil: (calon: WawancaraCalon) => void;
  onAddCalon: () => void;
  onEditCalon: (calon: WawancaraCalon) => void;
  onDeleteCalon: (calon: WawancaraCalon) => void;
  onJumpTab: (tab: "hasil" | "pertanyaan") => void;
}

export function WawancaraCalonListTab({
  userId,
  canManage,
  calon,
  sesiByCalon,
  petugas,
  senior,
  totalPertanyaanUtama,
  progressBySesi,
  mobileTab,
  onMobileTabChange,
  onOpenSesi,
  onOpenCalonHasil,
  onAddCalon,
  onEditCalon,
  onDeleteCalon,
  onJumpTab,
}: WawancaraCalonListTabProps) {
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"" | WawancaraSesiStatus>("");
  const [onlyMine, setOnlyMine] = React.useState(false);

  const stats = React.useMemo(() => {
    let berlangsung = 0;
    let selesai = 0;
    let tugasku = 0;
    for (const c of calon) {
      const s = sesiByCalon.get(c.id);
      const st: WawancaraSesiStatus = s?.status || "belum";
      if (st === "berlangsung") berlangsung++;
      else if (st === "selesai") selesai++;
      if (isUserAssignedToSesi(s, petugas, userId)) tugasku++;
    }
    const belum = Math.max(0, calon.length - berlangsung - selesai);
    return { total: calon.length, berlangsung, selesai, belum, tugasku };
  }, [calon, sesiByCalon, petugas, userId]);

  const filtered = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    return calon
      .filter((c) => {
        if (query) {
          const hay = `${c.nama} ${c.kelas} ${c.keterangan}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        const s = sesiByCalon.get(c.id);
        const st: WawancaraSesiStatus = s?.status || "belum";
        if (statusFilter && st !== statusFilter) return false;
        if (onlyMine && !isUserAssignedToSesi(s, petugas, userId)) return false;
        return true;
      })
      .sort((a, b) => {
        const ta = a.tanggal || "";
        const tb = b.tanggal || "";
        if (!ta && tb) return 1;
        if (!tb && ta) return -1;
        if (ta !== tb) return ta < tb ? -1 : 1;
        if (a.display_order !== b.display_order) return a.display_order - b.display_order;
        return a.nama.localeCompare(b.nama);
      });
  }, [calon, q, sesiByCalon, statusFilter, onlyMine, petugas, userId]);

  const groupedByDate = React.useMemo(() => {
    const map = new Map<string, WawancaraCalon[]>();
    for (const c of filtered) {
      const k = c.tanggal || "";
      const list = map.get(k) || [];
      list.push(c);
      map.set(k, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (!a && b) return 1;
      if (!b && a) return -1;
      return a < b ? -1 : a > b ? 1 : 0;
    });
  }, [filtered]);

  const activeFilterCount = (statusFilter ? 1 : 0) + (onlyMine ? 1 : 0);

  const sidebar = (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <OsisStatCard
          label="Total Calon"
          value={stats.total}
          icon={Users}
          tone="ink"
          active={statusFilter === "" && !onlyMine}
          onClick={() => {
            setStatusFilter("");
            setOnlyMine(false);
          }}
        />
        <OsisStatCard
          label="Berlangsung"
          value={stats.berlangsung}
          icon={Sparkles}
          tone="yellow"
          surface={stats.berlangsung > 0 ? "amber" : "default"}
          active={statusFilter === "berlangsung"}
          onClick={() =>
            setStatusFilter((cur) => (cur === "berlangsung" ? "" : "berlangsung"))
          }
        />
        <OsisStatCard
          label="Selesai"
          value={stats.selesai}
          icon={CheckCircle2}
          tone="green"
          surface={stats.selesai > 0 ? "mint" : "default"}
          active={statusFilter === "selesai"}
          onClick={() =>
            setStatusFilter((cur) => (cur === "selesai" ? "" : "selesai"))
          }
        />
        <OsisStatCard
          label="Belum Mulai"
          value={stats.belum}
          icon={Hourglass}
          tone="red"
          active={statusFilter === "belum"}
          onClick={() =>
            setStatusFilter((cur) => (cur === "belum" ? "" : "belum"))
          }
        />
      </div>

      <OsisPanel title="Filter & Pintasan" icon={Layers} iconTone="yellow">
        <div className="space-y-1.5">
          {(
            [
              { val: "" as const, label: "Semua Calon", count: stats.total, icon: Layers },
              { val: "belum" as const, label: "Belum Dimulai", count: stats.belum, icon: Hourglass },
              { val: "berlangsung" as const, label: "Sedang Berlangsung", count: stats.berlangsung, icon: Play },
              { val: "selesai" as const, label: "Selesai", count: stats.selesai, icon: CheckCircle2 },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = statusFilter === item.val && !onlyMine;
            return (
              <button
                key={item.val || "all"}
                type="button"
                onClick={() => {
                  setStatusFilter(item.val);
                  setOnlyMine(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
                  active
                    ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-transparent bg-transparent text-[var(--ink)] hover:border-[var(--line)] hover:bg-[var(--paper-2)]",
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="tabular rounded-full border border-[var(--bd)]/30 bg-[var(--surface)]/80 px-2 py-0.5 text-[10px] font-black text-[var(--ink)]">
                  {item.count}
                </span>
              </button>
            );
          })}

          <div className="my-2 border-t-2 border-dashed border-[var(--line)]" />

          <button
            type="button"
            onClick={() => setOnlyMine((v) => !v)}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
              onlyMine
                ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
            )}
          >
            <span className="flex items-center gap-2">
              <Star className={cn("h-3.5 w-3.5", onlyMine && "fill-current")} />
              <span>Tugasku Saja</span>
            </span>
            <span
              className={cn(
                "tabular rounded-full px-2 py-0.5 text-[10px] font-black",
                onlyMine
                  ? "bg-white/20 text-white"
                  : "bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)]",
              )}
            >
              {stats.tugasku}
            </span>
          </button>

          <div className="my-2 border-t-2 border-dashed border-[var(--line)]" />

          <button
            type="button"
            onClick={() => onJumpTab("hasil")}
            className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-black text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)] transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FileBarChart className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Hasil & Pengumuman</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--gray)]" />
          </button>

          <button
            type="button"
            onClick={() => onJumpTab("pertanyaan")}
            className="flex w-full items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-black text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)] transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ListChecks className="h-3.5 w-3.5 text-purple-600" />
              <span>Bank Pertanyaan ({totalPertanyaanUtama})</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--gray)]" />
          </button>
        </div>
      </OsisPanel>
    </div>
  );

  const main = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-black text-[var(--gray)]">
          <span>
            Menampilkan <b className="text-[var(--ink)] tabular">{filtered.length}</b> dari{" "}
            <b className="text-[var(--ink)] tabular">{calon.length}</b> calon
          </span>
          {onlyMine && <Badge variant="default">Tugasku</Badge>}
          {statusFilter && (
            <Badge variant={SESI_STATUS_META[statusFilter].badge}>
              {SESI_STATUS_META[statusFilter].label}
            </Badge>
          )}
        </div>

        <OsisSearchBar
          value={q}
          onChange={setQ}
          placeholder="Cari nama, kelas, atau jadwal..."
          filterTitle="Filter Calon Wawancara"
          activeFilterCount={activeFilterCount}
          showReset={activeFilterCount > 0 || Boolean(q)}
          onReset={() => {
            setQ("");
            setStatusFilter("");
            setOnlyMine(false);
          }}
        >
          <div className="space-y-1">
            <label className="text-xs font-black text-[var(--ink)]">Status Wawancara</label>
            <OsisDropdown
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as "" | WawancaraSesiStatus)}
              searchable={false}
              options={[
                { value: "", label: "Semua status" },
                { value: "belum", label: "Belum dimulai" },
                { value: "berlangsung", label: "Sedang berlangsung" },
                { value: "selesai", label: "Selesai" },
              ]}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2">
            <div>
              <div className="text-xs font-black text-[var(--ink)]">Tugasku Saja</div>
              <div className="text-[11px] font-semibold text-[var(--gray)]">
                Hanya tampilkan sesi yang menugaskan saya
              </div>
            </div>
            <Switch checked={onlyMine} onCheckedChange={setOnlyMine} />
          </div>
        </OsisSearchBar>
      </div>

      {calon.length === 0 ? (
        <div className="rounded-[22px] border-[3px] border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center space-y-3">
          <Users className="mx-auto h-10 w-10 text-[var(--gray)]" />
          <div className="text-base font-black text-[var(--ink)]">
            Belum ada calon wawancara
          </div>
          <p className="mx-auto max-w-md text-xs font-semibold text-[var(--gray)]">
            {canManage
              ? "Tambahkan daftar calon pengurus beserta jadwal dan pewawancaranya untuk mulai sesi."
              : "Minta admin wawancara menambahkan daftar calon pengurus terlebih dahulu."}
          </p>
          {canManage && (
            <Button type="button" onClick={onAddCalon}>
              <Plus className="h-4 w-4" />
              <span>Tambah Calon Pertama</span>
            </Button>
          )}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="rounded-[20px] border-[2.5px] border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-2">
          <div className="text-sm font-black text-[var(--ink)]">
            Tidak ada calon yang cocok dengan filter
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setQ("");
              setStatusFilter("");
              setOnlyMine(false);
            }}
          >
            Reset Filter
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByDate.map(([tgl, items]) => (
            <div key={tgl || "unscheduled"} className="space-y-2.5">
              <OsisGroupDivider
                icon={CalendarDays}
                label={tgl ? fmtHariTanggal(tgl) : "Belum Dijadwalkan"}
                count={`${items.length} calon`}
              />

              <div className="grid grid-cols-1 gap-3">
                {items.map((c) => {
                  const s = sesiByCalon.get(c.id);
                  const st: WawancaraSesiStatus = s?.status || "belum";
                  const stMeta = SESI_STATUS_META[st];
                  const mine = isUserAssignedToSesi(s, petugas, userId);
                  const pewNames = getNamaPetugasList(s, petugas, senior);
                  const prog = s ? progressBySesi[s.id] : undefined;
                  const totalQ = totalPertanyaanUtama + (prog?.totalTurunan || 0);
                  const doneQ =
                    (prog?.terjawabUtama || 0) + (prog?.terjawabTurunan || 0);
                  const pct =
                    totalQ > 0 ? Math.min(100, Math.round((doneQ / totalQ) * 100)) : 0;

                  return (
                    <article
                      key={c.id}
                      className={cn(
                        "group rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] transition-all hover:-translate-y-0.5",
                        st === "berlangsung" && "border-l-[6px] border-l-[#f59e0b]",
                        st === "selesai" && "border-l-[6px] border-l-[#16a34a]",
                      )}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        {/* Left Info */}
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div
                            className={cn(
                              "flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border-[2.5px] border-[var(--bd)] text-sm font-black shadow-[2.5px_2.5px_0_var(--sh)]",
                              st === "selesai"
                                ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                                : st === "berlangsung"
                                  ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                                  : "bg-[var(--paper-2)] text-[var(--ink)]",
                            )}
                          >
                            {inisialNama(c.nama)}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="text-base font-black leading-tight text-[var(--ink)] break-words">
                                {c.nama}
                              </h3>
                              {mine && (
                                <Badge variant="yellow" className="text-[10px]">
                                  <Star className="h-2.5 w-2.5 fill-current" />
                                  Tugasku
                                </Badge>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-[var(--gray)]">
                              <span>{c.kelas || "Kelas belum diisi"}</span>
                              {c.keterangan && <span>· {c.keterangan}</span>}
                            </div>

                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--gray)]">
                              <UserPen className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
                              <span className="truncate">
                                {pewNames.length > 0
                                  ? pewNames.join(" · ")
                                  : "Belum ada pewawancara"}
                              </span>
                            </div>

                            {/* Badges + Progress */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <Badge variant={stMeta.badge}>
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 rounded-full",
                                    stMeta.dotClass,
                                  )}
                                />
                                {stMeta.label}
                              </Badge>

                              {c.hasil && (
                                <Badge variant={HASIL_STATUS_META[c.hasil].badge}>
                                  {HASIL_STATUS_META[c.hasil].label}
                                  {c.hasil_diumumkan ? " · Publik" : ""}
                                </Badge>
                              )}

                              {(prog?.spontanCount || 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] border-[var(--bd)]"
                                >
                                  <Zap className="h-2.5 w-2.5" />
                                  {prog?.spontanCount} spontan
                                </Badge>
                              )}

                              {(prog?.dokCount || 0) > 0 && (
                                <Badge variant="secondary" className="text-[10px]">
                                  <Camera className="h-2.5 w-2.5" />
                                  {prog?.dokCount} dok
                                </Badge>
                              )}
                            </div>

                            {/* Progress Bar */}
                            {totalQ > 0 && (
                              <div className="pt-1 max-w-md space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-black text-[var(--gray)]">
                                  <span>Progres Catatan</span>
                                  <span className="tabular text-[var(--ink)]">
                                    {doneQ} / {totalQ} ({pct}%)
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                                  <div
                                    className={cn(
                                      "h-full transition-all",
                                      pct >= 100
                                        ? "bg-[#16a34a]"
                                        : pct > 0
                                          ? "bg-[var(--yellow)]"
                                          : "bg-transparent",
                                    )}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Actions */}
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:flex-col sm:items-end">
                          <div className="flex items-center gap-1.5">
                            {canManage && (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  onClick={() => onEditCalon(c)}
                                  title="Edit calon & pewawancara"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  onClick={() => onDeleteCalon(c)}
                                  title="Hapus calon"
                                  className="text-[var(--red)] hover:bg-[var(--tone-red-bg)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => onOpenCalonHasil(c)}
                            >
                              <FileBarChart className="h-3.5 w-3.5" />
                              <span>Hasil</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => onOpenSesi(c)}
                            >
                              <DoorOpen className="h-3.5 w-3.5" />
                              <span>
                                {st === "berlangsung"
                                  ? "Lanjutkan"
                                  : st === "selesai"
                                    ? "Buka Sesi"
                                    : "Buka"}
                              </span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <OsisWorkspace
      mainLabel="Daftar Calon"
      sideLabel="Ringkasan"
      mainBadge={filtered.length}
      tab={mobileTab}
      onTabChange={onMobileTabChange}
    >
      <aside className="osis-side">{sidebar}</aside>
      <div className="osis-main">{main}</div>
    </OsisWorkspace>
  );
}
