import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Printer, Sliders } from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_RAPOR_THRESHOLDS,
  fetchRaporBundle,
  saveRaporThresholds,
  type RaporThresholds,
} from "@/api/rapor";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import {
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { Button } from "@/components/ui/button";
import { RaporDetailDialog } from "@/components/rapor/RaporDetailDialog";
import { RaporMembersPanel } from "@/components/rapor/RaporMembersPanel";
import { RaporPrintReport } from "@/components/rapor/RaporPrintReport";
import { RaporSettingSheet } from "@/components/rapor/RaporSettingSheet";
import { RaporSidebarSummary } from "@/components/rapor/RaporSidebarSummary";
import {
  RAPOR_RENTANG_OPTIONS,
  canEditRaporThresholds,
  canViewAllRapor,
  computeRaporGlobalStats,
  computeRaporList,
  sortRaporMembers,
  type RaporMemberSummary,
  type RaporRentang,
  type RaporSortMode,
  type RaporStatus,
} from "@/components/rapor/rapor-helpers";

export function RaporPage() {
  const queryClient = useQueryClient();
  const {
    user,
    userAsli,
    angkatanAktif,
    angkatanAktifObj,
    isSuper,
    isLintasAngkatan,
    isSimulasi,
    simulasi,
    bisa,
  } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");

  const canViewAll = canViewAllRapor({
    isSuper,
    isLintasAngkatan,
    bisaEvaluasi: bisa("evaluasi"),
    jabatan: user?.jabatan,
  });

  const canEditThresholds = canEditRaporThresholds({
    isSuper,
    isLintasAngkatan,
    jabatan: user?.jabatan,
  });

  const [settingOpen, setSettingOpen] = React.useState(false);

  // Pengurus biasa selalu hanya melihat rapor pribadi sendiri
  const [hanyaSaya, setHanyaSaya] = React.useState<boolean>(() => !canViewAll);
  const prevScopeRef = React.useRef(`${user?.id ?? 0}:${canViewAll ? 1 : 0}`);
  React.useEffect(() => {
    const nextKey = `${user?.id ?? 0}:${canViewAll ? 1 : 0}`;
    if (prevScopeRef.current !== nextKey) {
      prevScopeRef.current = nextKey;
      setHanyaSaya(!canViewAll);
      setDetailKey(null);
      setPrintState(null);
    }
  }, [user?.id, canViewAll]);

  const [rentang, setRentang] = React.useState<RaporRentang>("semua");
  const [tahunFilter, setTahunFilter] = React.useState<number | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<RaporStatus | "semua">(
    "semua",
  );
  const [sortBy, setSortBy] = React.useState<RaporSortMode>("nama");
  const [q, setQ] = React.useState("");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");
  const [detailKey, setDetailKey] = React.useState<string | null>(null);
  const [printState, setPrintState] = React.useState<{
    mode: "rekap" | "single";
    key?: string;
  } | null>(null);

  const raporQuery = useQuery({
    queryKey: [
      "rapor-keaktifan",
      user?.id,
      user?.username,
      isSimulasiUser ? "sim-user" : "real",
      angkatanAktif,
    ],
    queryFn: () =>
      fetchRaporBundle({
        userId: user!.id,
        userNama: user?.nama,
        userUsername: user?.username,
        angkatanId: angkatanAktif,
        isSimulasi: isSimulasiUser,
      }),
    enabled: Boolean(user?.id),
    staleTime: 2 * 60_000,
  });

  const activeThresholds =
    raporQuery.data?.thresholds || DEFAULT_RAPOR_THRESHOLDS;
  const configTableReady = raporQuery.data?.configTableReady ?? true;

  const saveConfigMutation = useMutation({
    mutationFn: (next: RaporThresholds) => {
      if (!userAsli?.id) throw new Error("Sesi tidak valid.");
      return saveRaporThresholds({
        userId: userAsli.id,
        minAktif: next.minAktif,
        minCukup: next.minCukup,
      });
    },
    onSuccess: (_res, next) => {
      toast.success(
        `Ambang batas diperbarui: Aktif ≥ ${next.minAktif}, Cukup ≥ ${next.minCukup}.`,
      );
      setSettingOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["rapor-keaktifan"] });
      void aktivitasCatat(
        "ubah_rapor_config",
        "Rapor Keaktifan",
        `Aktif ≥ ${next.minAktif}, Cukup ≥ ${next.minCukup}`,
        userAsli,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan ambang batas rapor.",
      );
    },
  });

  const computed = React.useMemo(() => {
    if (!raporQuery.data) {
      return {
        list: [] as RaporMemberSummary[],
        windowLabel: "Semua Periode",
        tahunOptions: [] as number[],
      };
    }
    const res = computeRaporList({
      bundle: raporQuery.data,
      rentang,
      tahunFilter,
      userUsername: user?.username,
      thresholds: activeThresholds,
    });
    return {
      list: res.list,
      windowLabel: res.window.label,
      tahunOptions: res.tahunOptions,
    };
  }, [raporQuery.data, rentang, tahunFilter, user?.username, activeThresholds]);

  const selfMember = React.useMemo(
    () => computed.list.find((m) => m.isSaya) || null,
    [computed.list],
  );

  const globalStats = React.useMemo(
    () => computeRaporGlobalStats(computed.list),
    [computed.list],
  );

  const filteredMembers = React.useMemo(() => {
    if (!canViewAll) return selfMember ? [selfMember] : [];
    const kw = q.trim().toLowerCase();
    const base = computed.list.filter((m) => {
      if (statusFilter !== "semua" && m.status !== statusFilter) return false;
      if (kw) {
        const hay = `${m.nama} ${m.jabatan} ${m.kelas} ${m.username}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
    return sortRaporMembers(base, sortBy);
  }, [canViewAll, selfMember, computed.list, q, statusFilter, sortBy]);

  const detailMember = React.useMemo(() => {
    if (!detailKey || !canViewAll) return null;
    return computed.list.find((m) => m.key === detailKey) || null;
  }, [detailKey, canViewAll, computed.list]);

  const printSingleMember = React.useMemo(() => {
    if (!printState || printState.mode !== "single") return null;
    if (!canViewAll) return selfMember;
    return (
      computed.list.find((m) => m.key === printState.key) || selfMember
    );
  }, [printState, canViewAll, selfMember, computed.list]);

  const hasFilters = Boolean(
    q.trim() ||
      statusFilter !== "semua" ||
      rentang !== "semua" ||
      tahunFilter !== null ||
      sortBy !== "nama",
  );

  const resetFilters = React.useCallback(() => {
    setQ("");
    setStatusFilter("semua");
    setRentang("semua");
    setTahunFilter(null);
    setSortBy("nama");
  }, []);

  // Trigger window.print() setelah area cetak ter-render
  React.useEffect(() => {
    if (!printState) return;
    const onAfterPrint = () => setPrintState(null);
    window.addEventListener("afterprint", onAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 120);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, [printState]);

  const handlePrintSingle = React.useCallback(
    (member: RaporMemberSummary) => {
      if (!canViewAll && !member.isSaya) return;
      setPrintState({ mode: "single", key: member.key });
      if (!isSimulasi) {
        void aktivitasCatat(
          "cetak_rapor",
          "Rapor Keaktifan",
          `Cetak rapor: ${member.nama}`,
          userAsli,
        );
      }
    },
    [canViewAll, isSimulasi, userAsli],
  );

  const handlePrintRekap = React.useCallback(() => {
    if (!canViewAll) return;
    setPrintState({ mode: "rekap" });
    if (!isSimulasi) {
      void aktivitasCatat(
        "cetak_rapor",
        "Rapor Keaktifan",
        `Cetak rekap (${filteredMembers.length} pengurus)`,
        userAsli,
      );
    }
  }, [canViewAll, filteredMembers.length, isSimulasi, userAsli]);

  const effectiveHanyaSaya = !canViewAll || hanyaSaya;

  return (
    <div className="space-y-4">
      <OsisHero
        icon={Award}
        iconTone="yellow"
        kicker="Evaluasi & Rekap"
        title="Rapor Keaktifan"
        subtitle={
          effectiveHanyaSaya
            ? "Pantau perkembangan keaktifan pribadimu dari absensi rutin, kegiatan/panitia, uang kas, dan dokumentasi."
            : "Rekap keaktifan pengurus lintas modul untuk evaluasi dan pembinaan berkala — tanpa ranking publik."
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="w-[185px]">
              <OsisDropdown
                value={rentang}
                onChange={(v) => setRentang(v as RaporRentang)}
                searchable={false}
                size="sm"
                ariaLabel="Pilih rentang waktu rapor"
                options={RAPOR_RENTANG_OPTIONS}
              />
            </div>
            {canEditThresholds && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isSimulasi) {
                    toast.info(
                      "Keluar dari Mode Uji dulu untuk mengubah ambang batas global.",
                    );
                    return;
                  }
                  setSettingOpen(true);
                }}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>Atur Ambang</span>
              </Button>
            )}
            {effectiveHanyaSaya ? (
              selfMember && (
                <Button
                  variant="yellow"
                  size="sm"
                  onClick={() => handlePrintSingle(selfMember)}
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak</span>
                </Button>
              )
            ) : (
              <Button
                variant="yellow"
                size="sm"
                onClick={handlePrintRekap}
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Rekap</span>
              </Button>
            )}
          </div>
        }
      />

      <OsisWorkspace
        mainLabel={effectiveHanyaSaya ? "Rapor Saya" : "Daftar Pengurus"}
        sideLabel="Ringkasan"
        mainBadge={effectiveHanyaSaya ? undefined : filteredMembers.length}
        sideBadge={
          !effectiveHanyaSaya && globalStats.perhatian > 0
            ? globalStats.perhatian
            : undefined
        }
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <RaporMembersPanel
          isLoading={raporQuery.isLoading}
          canViewAll={canViewAll}
          hanyaSaya={effectiveHanyaSaya}
          onToggleLingkup={() => setHanyaSaya((prev) => !prev)}
          selfMember={selfMember}
          userFallbackName={user?.nama || user?.username}
          windowLabel={computed.windowLabel}
          filteredMembers={filteredMembers}
          allMembersCount={computed.list.length}
          thresholds={activeThresholds}
          q={q}
          onChangeQ={setQ}
          statusFilter={statusFilter}
          onChangeStatusFilter={setStatusFilter}
          sortBy={sortBy}
          onChangeSortBy={setSortBy}
          rentang={rentang}
          onChangeRentang={setRentang}
          tahunOptions={computed.tahunOptions}
          tahunFilter={tahunFilter}
          onChangeTahunFilter={setTahunFilter}
          hasFilters={hasFilters}
          onResetFilters={resetFilters}
          onOpenDetail={(m) => setDetailKey(m.key)}
          onPrintSingle={handlePrintSingle}
        />

        <RaporSidebarSummary
          canViewAll={canViewAll}
          hanyaSaya={effectiveHanyaSaya}
          stats={globalStats}
          thresholds={activeThresholds}
          selfMember={selfMember}
          statusFilter={statusFilter}
          onClickStatusFilter={(s) => {
            setStatusFilter(s);
            setMobileTab("main");
          }}
          onOpenDetail={(m) => setDetailKey(m.key)}
          onPrintRekap={handlePrintRekap}
          onPrintSingle={handlePrintSingle}
        />
      </OsisWorkspace>

      {canViewAll && (
        <RaporDetailDialog
          member={detailMember}
          windowLabel={computed.windowLabel}
          thresholds={activeThresholds}
          onClose={() => setDetailKey(null)}
          onPrintSingle={handlePrintSingle}
        />
      )}

      <RaporPrintReport
        mode={
          printState?.mode === "rekap" && !canViewAll
            ? null
            : printState?.mode || null
        }
        windowLabel={computed.windowLabel}
        angkatanNama={angkatanAktifObj?.nama || null}
        singleMember={printSingleMember}
        members={canViewAll ? filteredMembers : []}
        stats={globalStats}
      />

      {canEditThresholds && (
        <RaporSettingSheet
          open={settingOpen}
          onOpenChange={setSettingOpen}
          thresholds={activeThresholds}
          tableReady={configTableReady}
          saving={saveConfigMutation.isPending}
          onSave={(next) => saveConfigMutation.mutate(next)}
        />
      )}
    </div>
  );
}

export default RaporPage;
