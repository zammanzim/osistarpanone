import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchDashboardBundle } from "@/api/dashboard";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useSidebarConfig } from "@/contexts/SidebarConfigContext";
import type { ResolvedSidebarItem } from "@/lib/sidebar-config";
import {
  FOREIGN_GREETINGS,
  SANTAI_QUOTES,
  diffDays,
  getWibSlot,
  shiftYmd,
  toYmd,
} from "@/components/dashboard/dashboard-helpers";
import {
  computeDashboardStats,
  computeKalenderBanner,
} from "@/components/dashboard/dashboard-stats";
import { DashboardFocusSection } from "@/components/dashboard/DashboardFocusSection";
import { DashboardHubSection } from "@/components/dashboard/DashboardHubSection";
import { DashboardPreferensiSection } from "@/components/dashboard/DashboardPreferensiSection";
import { DashboardProkerSection } from "@/components/dashboard/DashboardProkerSection";
import { DashboardQrBanner } from "@/components/dashboard/DashboardQrBanner";

const LazyDashboardFavoritesSheet = React.lazy(() =>
  import("@/components/dashboard/DashboardFavoritesSheet").then((m) => ({
    default: m.DashboardFavoritesSheet,
  })),
);

const LazyDashboardQuotesSheet = React.lazy(() =>
  import("@/components/dashboard/DashboardQuotesSheet").then((m) => ({
    default: m.DashboardQuotesSheet,
  })),
);

function shuffledIndices(len: number, avoidFirst?: number): number[] {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (avoidFirst !== undefined && arr.length > 1 && arr[0] === avoidFirst) {
    const swapIdx = 1 + Math.floor(Math.random() * (arr.length - 1));
    [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
  }
  return arr;
}

export function DashboardPage() {
  const {
    user,
    akses,
    angkatanAktif,
    angkatanAktifObj,
    isSuper,
    isLintasAngkatan,
    isSimulasi,
    simulasi,
    bisa,
  } = useAuth();
  const isSimulasiUser = Boolean(isSimulasi && simulasi?.mode === "user");

  const {
    menuFavorit: pins,
    dashboard: dashPrefs,
    toggleMenuFavorit,
    resetMenuFavorit,
    setDashboardPrefs,
  } = usePreferences();
  const { resolved: sidebarResolved } = useSidebarConfig();

  const [now, setNow] = React.useState(() => new Date());
  const wibSlot = getWibSlot(now);
  const greetingQueueRef = React.useRef<{ slot: string; queue: number[] }>({
    slot: "",
    queue: [],
  });
  const [greetingIdx, setGreetingIdx] = React.useState<number>(() => {
    const poolLen = FOREIGN_GREETINGS[getWibSlot(new Date())].length;
    const bag = shuffledIndices(poolLen);
    const first = bag.shift() ?? 0;
    greetingQueueRef.current = { slot: getWibSlot(new Date()), queue: bag };
    return first;
  });
  const [quoteSeed, setQuoteSeed] = React.useState(() =>
    Math.floor(Math.random() * 1000),
  );
  const [favSheetOpen, setFavSheetOpen] = React.useState(false);
  const [favSheetMounted, setFavSheetMounted] = React.useState(false);
  const [quotesSheetOpen, setQuotesSheetOpen] = React.useState(false);
  const [quotesSheetMounted, setQuotesSheetMounted] = React.useState(false);

  const prefScope: "pribadi" | "global" = dashPrefs.prefScope || "pribadi";
  const prokerScope: "sekbid" | "global" =
    dashPrefs.prokerScope || (akses?.sekbid_id ? "sekbid" : "global");

  const canEditQuotes = isSuper || bisa("site");

  React.useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: [
      "dashboard",
      user?.id,
      user?.username,
      user?.nama,
      isSimulasiUser ? "sim-user" : "real",
      angkatanAktif,
    ],
    queryFn: () =>
      fetchDashboardBundle({
        userId: user!.id,
        userNama: user?.nama,
        userUsername: user?.username,
        angkatanId: angkatanAktif,
        isSimulasi: isSimulasiUser,
      }),
    enabled: Boolean(user?.id),
  });

  const today = toYmd(now);
  const besok = shiftYmd(today, 1);
  const batas7 = shiftYmd(today, 7);

  const sapaan = React.useMemo(() => {
    const pool = FOREIGN_GREETINGS[wibSlot];
    return pool[greetingIdx % pool.length];
  }, [wibSlot, greetingIdx]);

  const namaDepan = React.useMemo(() => {
    const raw = (user?.nama || user?.username || "OSIS").trim();
    return raw.split(/\s+/)[0] || "OSIS";
  }, [user?.nama, user?.username]);

  const jakartaDateShort = React.useMemo(
    () =>
      now.toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
    [now],
  );

  const jakartaTime = React.useMemo(
    () =>
      now
        .toLocaleTimeString("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
        })
        .replace(/\./g, ":"),
    [now],
  );

  const sekbidMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of data?.sekbid || []) map[String(s.id)] = s.nama;
    return map;
  }, [data?.sekbid]);

  const availableModules = React.useMemo(
    () => sidebarResolved.visibleItems.filter((m) => !m.superOnly || isSuper),
    [sidebarResolved.visibleItems, isSuper],
  );

  const favoriteModules = React.useMemo(() => {
    return pins
      .map((id) => availableModules.find((m) => m.id === id))
      .filter((m): m is ResolvedSidebarItem => Boolean(m));
  }, [pins, availableModules]);

  function handleToggleFav(id: string) {
    toggleMenuFavorit(id);
  }

  function handleResetFav() {
    resetMenuFavorit();
    toast.success("Menu favorit dikembalikan ke bawaan.");
  }

  function handleOpenFavSheet() {
    setFavSheetMounted(true);
    setFavSheetOpen(true);
  }

  function handleOpenQuotesSheet() {
    setQuotesSheetMounted(true);
    setQuotesSheetOpen(true);
  }

  function handleSelectPrefScope(scope: "pribadi" | "global") {
    setDashboardPrefs({ prefScope: scope });
  }

  function handleSelectProkerScope(scope: "sekbid" | "global") {
    setDashboardPrefs({ prokerScope: scope });
  }

  const kalenderBanner = React.useMemo(
    () =>
      computeKalenderBanner({
        data,
        akses,
        isSuper,
        isLintasAngkatan,
        bisa,
        userJabatan: user?.jabatan,
        sekbidMap,
        today,
        besok,
        batas7,
      }),
    [
      data,
      akses,
      isSuper,
      isLintasAngkatan,
      bisa,
      user?.jabatan,
      sekbidMap,
      today,
      besok,
      batas7,
    ],
  );

  const dashboardStats = React.useMemo(
    () =>
      computeDashboardStats({
        data,
        userNama: user?.nama,
        sekbidId: akses?.sekbid_id,
        sekbidNama: akses?.sekbid_nama,
        angkatanTahun: angkatanAktifObj?.tahun,
        sekbidMap,
        today,
      }),
    [
      data,
      user?.nama,
      user?.jabatan,
      akses?.sekbid_id,
      akses?.sekbid_nama,
      angkatanAktifObj?.tahun,
      sekbidMap,
      today,
    ],
  );

  const infoTerbaru = React.useMemo(() => {
    const batasMs = 7 * 24 * 60 * 60 * 1000;
    const nowMs = now.getTime();
    return (data?.informasi || [])
      .filter((inf) => {
        if (!inf.created_at) return false;
        const ts = new Date(inf.created_at).getTime();
        if (Number.isNaN(ts)) return false;
        return nowMs - ts <= batasMs;
      })
      .slice(0, 3);
  }, [data?.informasi, now]);

  const activeQuotes = React.useMemo(() => {
    const custom = (data?.santaiQuotes || []).filter(Boolean);
    return custom.length > 0 ? custom : SANTAI_QUOTES;
  }, [data?.santaiQuotes]);

  const firstToday = kalenderBanner.hariIni[0];
  const besokFirst = kalenderBanner.mendatang.find(
    (it) => diffDays(it.mulai, today) === 1,
  );
  const santaiQuote = React.useMemo(
    () => activeQuotes[quoteSeed % activeQuotes.length] || SANTAI_QUOTES[0],
    [activeQuotes, quoteSeed],
  );

  const handleCycleGreeting = React.useCallback(() => {
    const poolLen = FOREIGN_GREETINGS[wibSlot].length;
    if (poolLen <= 1) return;

    if (
      greetingQueueRef.current.slot !== wibSlot ||
      greetingQueueRef.current.queue.length === 0
    ) {
      greetingQueueRef.current = {
        slot: wibSlot,
        queue: shuffledIndices(poolLen, greetingIdx % poolLen),
      };
    }

    const nextIdx = greetingQueueRef.current.queue.shift() ?? 0;
    setGreetingIdx(nextIdx);
    setQuoteSeed((prev) => {
      const len = activeQuotes.length;
      if (len <= 1) return prev;
      let next = Math.floor(Math.random() * len);
      if (next === prev % len) next = (next + 1) % len;
      return next;
    });
  }, [wibSlot, greetingIdx, activeQuotes.length]);

  return (
    <div className="w-full max-w-full min-w-0 space-y-9 sm:space-y-11 pb-4">
      <DashboardQrBanner />

      <DashboardHubSection
        user={user}
        angkatanNama={angkatanAktifObj?.nama}
        jakartaTime={jakartaTime}
        jakartaDateShort={jakartaDateShort}
        sapaan={sapaan}
        namaDepan={namaDepan}
        onCycleGreeting={handleCycleGreeting}
        firstToday={firstToday}
        hariIniTotal={kalenderBanner.hariIniTotal}
        besokFirst={besokFirst}
        santaiQuote={santaiQuote}
        canEditQuotes={canEditQuotes}
        onOpenQuotesSheet={handleOpenQuotesSheet}
        favoriteModules={favoriteModules}
        isSuper={isSuper}
        sekbidId={akses?.sekbid_id}
        bisa={bisa}
        onOpenFavSheet={handleOpenFavSheet}
      />

      <DashboardFocusSection
        isLoading={isLoading}
        today={today}
        kalenderBanner={kalenderBanner}
        infoTerbaru={infoTerbaru}
      />

      <DashboardPreferensiSection
        prefScope={prefScope}
        onChangePrefScope={handleSelectPrefScope}
        angkatanNama={angkatanAktifObj?.nama}
        dashboardStats={dashboardStats}
      />

      <DashboardProkerSection
        prokerScope={prokerScope}
        onSelectProkerScope={handleSelectProkerScope}
        proker={dashboardStats.proker}
      />

      {(favSheetMounted || favSheetOpen) && (
        <React.Suspense fallback={null}>
          <LazyDashboardFavoritesSheet
            open={favSheetOpen}
            onOpenChange={setFavSheetOpen}
            isSuper={isSuper}
            pins={pins}
            groups={sidebarResolved.groups}
            availableModules={availableModules}
            favoriteCount={favoriteModules.length}
            onToggleFav={handleToggleFav}
            onResetFav={handleResetFav}
          />
        </React.Suspense>
      )}

      {canEditQuotes && (quotesSheetMounted || quotesSheetOpen) && (
        <React.Suspense fallback={null}>
          <LazyDashboardQuotesSheet
            open={quotesSheetOpen}
            onOpenChange={setQuotesSheetOpen}
            activeQuotes={activeQuotes}
            user={user}
          />
        </React.Suspense>
      )}
    </div>
  );
}
