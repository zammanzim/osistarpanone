import * as React from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardPen,
  Database,
  Globe,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteQuiz,
  deleteQuizHasil,
  duplicateQuiz,
  fetchQuizDetail,
  fetchQuizHasilDetail,
  fetchQuizHasilList,
  fetchQuizLeaderboard,
  fetchQuizList,
  gradeQuizHasil,
  isMissingQuizSchemaError,
  saveQuiz,
  submitQuizInternal,
  translateQuizError,
  type QuizHasilDetailResponse,
  type QuizLeaderboardRow,
  type QuizMode,
  type QuizOpenResponse,
  type QuizSavePayload,
  type QuizSoal,
  type QuizStatus,
  type QuizSummary,
} from "@/api/quiz";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import {
  OsisGroupDivider,
  OsisHero,
  OsisWorkspace,
  type OsisMobileTab,
} from "@/components/osis/OsisKit";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import {
  QuizBuilderView,
  type BuilderTesMeta,
  type QuizEditorTab,
} from "@/components/quiz/QuizBuilderView";
import { QuizKoreksiView } from "@/components/quiz/QuizKoreksiView";
import { QuizListCard } from "@/components/quiz/QuizListCard";
import { QuizResultView } from "@/components/quiz/QuizResultView";
import {
  clearQuizRunnerDraft,
  makeQuizRunnerDraftKey,
  QuizRunnerView,
  readQuizRunnerDraft,
} from "@/components/quiz/QuizRunnerView";
import { QuizShareDialog } from "@/components/quiz/QuizShareDialog";
import {
  QuizSidebarSummary,
  type QuizSayaFilter,
  type QuizSidebarStats,
} from "@/components/quiz/QuizSidebarSummary";
import {
  createEmptyQuizDraft,
  fmtWaktu,
  getQuizScheduleState,
  normalizeSoalForBuilder,
  type BuilderSoalItem,
} from "@/components/quiz/quiz-helpers";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { NotFoundPage } from "./NotFoundPage";

type QuizPageView = "list" | "run" | "builder" | "result" | "koreksi";

function parseEditorTab(raw: string | null | undefined): QuizEditorTab {
  if (raw === "jawaban" || raw === "pengaturan") return raw;
  return "soal";
}

function buildQuizEditPath(tesId: number, tab: QuizEditorTab): string {
  return tab === "soal" ? `/quiz/edit/${tesId}` : `/quiz/edit/${tesId}/${tab}`;
}

export function QuizPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id?: string; tab?: string }>();
  const [searchParams] = useSearchParams();
  const { user, angkatanAktif, isLintasAngkatan, bisa, butuh } = useAuth();

  const invalidRouteParam = Boolean(
    (params.id && !/^\d+$/.test(params.id)) ||
      (params.tab &&
        params.tab !== "soal" &&
        params.tab !== "jawaban" &&
        params.tab !== "pengaturan"),
  );

  const userId = user?.id || 0;
  const canManage = bisa("tes");

  // View state
  const [view, setView] = React.useState<QuizPageView>("list");
  const [mobileTab, setMobileTab] = React.useState<OsisMobileTab>("main");

  // Filter daftar
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"" | QuizStatus>("");
  const [modeFilter, setModeFilter] = React.useState<"" | QuizMode>("");
  const [sayaFilter, setSayaFilter] = React.useState<QuizSayaFilter>("");

  // Active sub-view data
  const [loadingSubView, setLoadingSubView] = React.useState(false);
  const [runData, setRunData] = React.useState<QuizOpenResponse | null>(null);
  const [builderData, setBuilderData] = React.useState<{
    meta: BuilderTesMeta;
    soal: BuilderSoalItem[];
    savedTes: QuizSummary | null;
    savedSoal: QuizSoal[];
    tab: QuizEditorTab;
  } | null>(null);
  const [resultData, setResultData] = React.useState<{
    detail: QuizHasilDetailResponse;
    leaderboard: QuizLeaderboardRow[];
  } | null>(null);
  const [koreksiData, setKoreksiData] = React.useState<QuizHasilDetailResponse | null>(
    null,
  );

  // Dialog states
  const [shareTarget, setShareTarget] = React.useState<QuizSummary | null>(null);
  const [startConfirmTarget, setStartConfirmTarget] = React.useState<{
    tes: QuizSummary;
  } | null>(null);
  const [deleteQuizTarget, setDeleteQuizTarget] = React.useState<QuizSummary | null>(
    null,
  );
  const [deleteHasilTarget, setDeleteHasilTarget] = React.useState<{
    id: number;
    tesId: number;
    nama: string;
    fromKoreksi?: boolean;
  } | null>(null);

  // Query daftar quiz
  const listQueryKey = React.useMemo(
    () => ["quiz-list", userId, isLintasAngkatan ? angkatanAktif : "own"],
    [userId, isLintasAngkatan, angkatanAktif],
  );

  const {
    data: quizList = [],
    isLoading,
    error: listError,
    refetch,
  } = useQuery({
    queryKey: listQueryKey,
    enabled: userId > 0,
    queryFn: () =>
      fetchQuizList(userId, isLintasAngkatan ? angkatanAktif : undefined),
  });

  // Query jawaban peserta saat editor sedang membuka quiz yang sudah tersimpan
  const activeBuilderTesId =
    view === "builder" && builderData?.meta.id ? builderData.meta.id : 0;

  const {
    data: responsesList = [],
    isFetching: responsesFetching,
    refetch: refetchResponses,
  } = useQuery({
    queryKey: ["quiz-responses", userId, activeBuilderTesId],
    enabled: userId > 0 && canManage && activeBuilderTesId > 0,
    queryFn: () => fetchQuizHasilList(userId, activeBuilderTesId),
  });

  const canManageItem = React.useCallback(
    (item: QuizSummary): boolean => {
      if (!canManage) return false;
      if (isLintasAngkatan) return true;
      return !angkatanAktif || item.angkatan_id === angkatanAktif;
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  // Deep link dari clean URL (/quiz/edit/:id/:tab?, /quiz/kerjakan/:id, /quiz/hasil/:id)
  // + fallback query lama (?id=123&mode=edit|rekap|hasil|run&tab=soal|jawaban|pengaturan)
  const deepLinkDoneRef = React.useRef(false);
  React.useEffect(() => {
    if (deepLinkDoneRef.current || !userId || isLoading) return;

    const path = location.pathname;
    let rawId = Number(params.id || 0);
    let mode = "";
    let tabParam: string | null | undefined = params.tab;

    if (path.startsWith("/quiz/edit/")) {
      mode = "edit";
    } else if (path.startsWith("/quiz/kerjakan/")) {
      mode = "run";
    } else if (path.startsWith("/quiz/hasil/")) {
      mode = "hasil";
    } else {
      rawId = Number(searchParams.get("id") || 0);
      mode = searchParams.get("mode") || "";
      tabParam = searchParams.get("tab");
    }

    if (!rawId) return;
    deepLinkDoneRef.current = true;

    if (mode === "edit" && canManage) {
      void openEditor(rawId, parseEditorTab(tabParam));
    } else if (mode === "rekap" && canManage) {
      void openEditor(rawId, "jawaban");
    } else {
      const hit = quizList.find((x) => x.id === rawId);
      if (hit) {
        if (mode === "hasil" && hit.saya_hasil) {
          void openMyResult(hit, hit.saya_hasil.id);
        } else {
          void handleRequestStart(hit);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isLoading, quizList]);

  // Sinkron tombol Back browser menuju /quiz (hanya saat URL benar-benar berpindah ke /quiz)
  const prevLocRef = React.useRef(location.pathname + location.search);
  const viewRef = React.useRef(view);
  viewRef.current = view;
  const builderDataRef = React.useRef(builderData);
  builderDataRef.current = builderData;
  React.useEffect(() => {
    const curLoc = location.pathname + location.search;
    const prevLoc = prevLocRef.current;
    prevLocRef.current = curLoc;
    if (curLoc === prevLoc) return;
    if (location.pathname === "/quiz" && !location.search && viewRef.current !== "list") {
      if (
        viewRef.current === "builder" &&
        builderDataRef.current &&
        !builderDataRef.current.meta.id
      ) {
        return;
      }
      setView("list");
      setRunData(null);
      setBuilderData(null);
      setResultData(null);
      setKoreksiData(null);
    }
  }, [location.pathname, location.search]);

  function clearUrlParams() {
    if (location.pathname !== "/quiz" || location.search) {
      navigate("/quiz", { replace: true });
    }
  }

  function backToList() {
    if (location.pathname !== "/quiz" || location.search) {
      navigate("/quiz", { replace: true });
    } else {
      setView("list");
      setRunData(null);
      setBuilderData(null);
      setResultData(null);
      setKoreksiData(null);
    }
    void queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
  }

  // ================= STATS & FILTERING =================
  const stats = React.useMemo<QuizSidebarStats>(() => {
    let aktif = 0;
    let selesai = 0;
    let belum = 0;
    let koreksi = 0;
    let publik = 0;
    let pendingGradeTotal = 0;
    for (const t of quizList) {
      if (getQuizScheduleState(t) === "aktif") aktif++;
      if (t.saya_hasil?.status === "selesai") selesai++;
      else if (t.saya_hasil?.status === "menunggu_koreksi") koreksi++;
      else belum++;
      if (t.allow_publik && t.kode_publik) publik++;
      if (canManageItem(t)) {
        pendingGradeTotal += Number(t.menunggu_koreksi_count || 0);
      }
    }
    return {
      total: quizList.length,
      aktif,
      selesai,
      belum,
      koreksi,
      publik,
      pendingGradeTotal,
    };
  }, [quizList, canManageItem]);

  const filteredList = React.useMemo(() => {
    const qLow = q.trim().toLowerCase();
    return quizList.filter((t) => {
      if (
        qLow &&
        !`${t.judul} ${t.deskripsi} ${t.kategori} ${t.pengunggah} ${t.kode_publik || ""}`
          .toLowerCase()
          .includes(qLow)
      ) {
        return false;
      }
      if (statusFilter && t.status !== statusFilter) return false;
      if (modeFilter && t.mode !== modeFilter) return false;
      if (sayaFilter === "belum" && t.saya_hasil) return false;
      if (sayaFilter === "sudah" && t.saya_hasil?.status !== "selesai") return false;
      if (sayaFilter === "koreksi" && t.saya_hasil?.status !== "menunggu_koreksi") {
        return false;
      }
      if (sayaFilter === "publik" && !(t.allow_publik && t.kode_publik)) return false;
      return true;
    });
  }, [quizList, q, statusFilter, modeFilter, sayaFilter]);

  const globalQuizzes = React.useMemo(
    () => filteredList.filter((t) => t.global),
    [filteredList],
  );
  const scopedQuizzes = React.useMemo(
    () => filteredList.filter((t) => !t.global),
    [filteredList],
  );

  const activeFilterCount =
    (statusFilter ? 1 : 0) + (modeFilter ? 1 : 0) + (sayaFilter ? 1 : 0);

  function resetFilters() {
    setQ("");
    setStatusFilter("");
    setModeFilter("");
    setSayaFilter("");
  }

  // ================= ACTIONS =================
  async function handleRequestStart(tes: QuizSummary) {
    const sched = getQuizScheduleState(tes);
    if (sched !== "aktif") {
      toast.info(
        sched === "belum_buka"
          ? `Quiz baru dibuka pada ${fmtWaktu(tes.pengaturan.buka_at)}.`
          : "Quiz ini sedang tidak aktif atau batas waktunya sudah berakhir.",
      );
      return;
    }

    const draftKey = makeQuizRunnerDraftKey(`u${userId}`, tes.id);
    const existingDraft = readQuizRunnerDraft(draftKey);
    if (existingDraft) {
      await launchRunner(tes.id);
      return;
    }

    setStartConfirmTarget({ tes });
  }

  async function launchRunner(tesId: number) {
    setLoadingSubView(true);
    const prevPath = location.pathname;
    const targetPath = `/quiz/kerjakan/${tesId}`;
    if (prevPath !== targetPath) {
      navigate(targetPath, { replace: true });
    }
    try {
      const data = await fetchQuizDetail(userId, tesId, false);
      if (!data.soal.length) {
        toast.info("Quiz ini belum memiliki pertanyaan.");
        if (prevPath !== targetPath) navigate(prevPath, { replace: true });
        return;
      }
      setRunData(data);
      setView("run");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(translateQuizError(err));
      if (prevPath !== targetPath) navigate(prevPath, { replace: true });
    } finally {
      setLoadingSubView(false);
    }
  }

  async function openMyResult(tes: QuizSummary, hasilId: number) {
    setLoadingSubView(true);
    const prevPath = location.pathname;
    const targetPath = `/quiz/hasil/${tes.id}`;
    if (prevPath !== targetPath) {
      navigate(targetPath, { replace: true });
    }
    try {
      const [detail, lb] = await Promise.all([
        fetchQuizHasilDetail(userId, hasilId),
        tes.pengaturan.tampil_leaderboard || canManage
          ? fetchQuizLeaderboard(userId, tes.id).catch(() => [])
          : Promise.resolve([]),
      ]);
      setResultData({ detail, leaderboard: lb });
      setView("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(translateQuizError(err));
      if (prevPath !== targetPath) navigate(prevPath, { replace: true });
    } finally {
      setLoadingSubView(false);
    }
  }

  async function openEditor(
    tesId: number | null,
    initialTab: QuizEditorTab = "soal",
  ) {
    if (!butuh("tes", "Kamu tidak punya izin mengelola Quiz.")) return;
    if (!tesId) {
      setBuilderData({
        meta: createEmptyQuizDraft(angkatanAktif, "ujian"),
        soal: [],
        savedTes: null,
        savedSoal: [],
        tab: "soal",
      });
      setView("builder");
      clearUrlParams();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setLoadingSubView(true);
    const prevPath = location.pathname;
    const targetPath = buildQuizEditPath(tesId, initialTab);
    if (prevPath !== targetPath) {
      navigate(targetPath, { replace: true });
    }
    try {
      const data = await fetchQuizDetail(userId, tesId, true);
      if (!canManageItem(data.tes)) {
        toast.error("Kamu tidak bisa mengubah quiz angkatan lain.");
        if (prevPath !== targetPath) navigate(prevPath, { replace: true });
        return;
      }
      setBuilderData({
        meta: {
          id: data.tes.id,
          angkatan_id: data.tes.angkatan_id,
          global: data.tes.global,
          mode: data.tes.mode,
          allow_publik: data.tes.allow_publik,
          kode_publik: data.tes.kode_publik || "",
          pin_publik: data.tes.pin_publik || "",
          judul: data.tes.judul,
          deskripsi: data.tes.deskripsi,
          kategori: data.tes.kategori,
          status: data.tes.status,
          pengaturan: data.tes.pengaturan,
        },
        soal: data.soal.map(normalizeSoalForBuilder),
        savedTes: data.tes,
        savedSoal: data.soal,
        tab: initialTab,
      });
      setView("builder");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(translateQuizError(err));
      if (prevPath !== targetPath) navigate(prevPath, { replace: true });
    } finally {
      setLoadingSubView(false);
    }
  }

  async function openKoreksi(hasilId: number) {
    setLoadingSubView(true);
    try {
      const detail = await fetchQuizHasilDetail(userId, hasilId);
      setKoreksiData(detail);
      setView("koreksi");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(translateQuizError(err));
    } finally {
      setLoadingSubView(false);
    }
  }

  // ================= MUTATIONS =================
  const saveMut = useMutation({
    mutationFn: (payload: QuizSavePayload) => saveQuiz(userId, payload),
    onSuccess: async (res, vars) => {
      toast.success("Quiz berhasil disimpan!");
      void aktivitasCatat(vars.id ? "edit_quiz" : "buat_quiz", "/quiz", vars.judul, user);
      await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
      if (res.id) {
        try {
          const fresh = await fetchQuizDetail(userId, res.id, true);
          setBuilderData((prev) => ({
            meta: {
              id: fresh.tes.id,
              angkatan_id: fresh.tes.angkatan_id,
              global: fresh.tes.global,
              mode: fresh.tes.mode,
              allow_publik: fresh.tes.allow_publik,
              kode_publik: fresh.tes.kode_publik || "",
              pin_publik: fresh.tes.pin_publik || "",
              judul: fresh.tes.judul,
              deskripsi: fresh.tes.deskripsi,
              kategori: fresh.tes.kategori,
              status: fresh.tes.status,
              pengaturan: fresh.tes.pengaturan,
            },
            soal: fresh.soal.map(normalizeSoalForBuilder),
            savedTes: fresh.tes,
            savedSoal: fresh.soal,
            tab: prev?.tab || "soal",
          }));
        } catch {
          // Abaikan error refresh minor
        }
      }
    },
    onError: (err) => toast.error(translateQuizError(err)),
  });

  const submitMut = useMutation({
    mutationFn: (p: {
      tesId: number;
      jawaban: Record<string, unknown>;
      startedAt: string;
      tabSwitchCount: number;
    }) =>
      submitQuizInternal({
        userId,
        tesId: p.tesId,
        jawaban: p.jawaban,
        mulaiAt: p.startedAt,
        tabSwitch: p.tabSwitchCount,
      }),
    onSuccess: async (res, vars) => {
      clearQuizRunnerDraft(makeQuizRunnerDraftKey(`u${userId}`, vars.tesId));
      void aktivitasCatat(
        "submit_quiz",
        "/quiz",
        runData?.tes.judul || String(vars.tesId),
        user,
      );
      toast.success(
        res.pertahankan_tertinggi
          ? "Jawaban terkumpul! Skor tertinggi sebelumnya tetap dipertahankan."
          : "Jawaban quiz berhasil dikumpulkan!",
      );
      await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
      if (runData && res.hasil_id) {
        await openMyResult(runData.tes, res.hasil_id);
      } else {
        backToList();
      }
    },
    onError: (err) => toast.error(translateQuizError(err)),
  });

  const dupMut = useMutation({
    mutationFn: (tes: QuizSummary) => duplicateQuiz(userId, tes.id),
    onSuccess: async (newId, tes) => {
      toast.success(`"${tes.judul}" berhasil diduplikat sebagai Draft!`);
      void aktivitasCatat("duplikat_quiz", "/quiz", tes.judul, user);
      await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
      if (newId) await openEditor(newId, "soal");
    },
    onError: (err) => toast.error(translateQuizError(err)),
  });

  const delQuizMut = useMutation({
    mutationFn: (tes: QuizSummary) => deleteQuiz(userId, tes.id),
    onSuccess: async (_, tes) => {
      toast.success(`Quiz "${tes.judul}" dihapus.`);
      void aktivitasCatat("hapus_quiz", "/quiz", tes.judul, user);
      setDeleteQuizTarget(null);
      if (view === "builder") backToList();
      await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
    },
    onError: (err) => toast.error(translateQuizError(err)),
  });

  const gradeMut = useMutation({
    mutationFn: (p: {
      hasilId: number;
      koreksi: Record<string, { poin: number; catatan: string }>;
      catatan: string;
      selesai: boolean;
    }) => gradeQuizHasil({ userId, ...p }),
    onSuccess: async () => {
      toast.success("Koreksi berhasil disimpan!");
      await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
      await queryClient.invalidateQueries({ queryKey: ["quiz-responses"] });
      if (koreksiData) {
        await openEditor(koreksiData.tes.id, "jawaban");
      }
    },
    onError: (err) => toast.error(translateQuizError(err)),
  });

  const delHasilMut = useMutation({
    mutationFn: (p: { id: number; tesId: number; fromKoreksi?: boolean }) =>
      deleteQuizHasil(userId, p.id),
    onSuccess: async (_, vars) => {
      toast.success("Hasil peserta dihapus.");
      setDeleteHasilTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
      await queryClient.invalidateQueries({ queryKey: ["quiz-responses"] });
      if (vars.fromKoreksi) {
        await openEditor(vars.tesId, "jawaban");
      }
    },
    onError: (err) => toast.error(translateQuizError(err)),
  });

  // ================= SUB-VIEW RENDERS =================
  if (invalidRouteParam) {
    return <NotFoundPage embedded />;
  }

  if (loadingSubView) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--red)]" />
        <div className="text-sm font-black text-[var(--ink)]">
          Menyiapkan halaman quiz...
        </div>
      </div>
    );
  }

  if (view === "run" && runData) {
    return (
      <div className="osis-view-enter">
        <QuizRunnerView
          tes={runData.tes}
          rawSoal={runData.soal}
          serverNowIso={runData.server_now}
          draftStorageKey={makeQuizRunnerDraftKey(`u${userId}`, runData.tes.id)}
          submitting={submitMut.isPending}
          onBack={backToList}
          onSubmit={async ({ jawaban, startedAt, tabSwitchCount }) => {
            await submitMut.mutateAsync({
              tesId: runData.tes.id,
              jawaban,
              startedAt,
              tabSwitchCount,
            });
          }}
        />
      </div>
    );
  }

  if (view === "builder" && builderData) {
    const savedTes = builderData.savedTes;
    return (
      <div className="osis-view-enter">
        <QuizBuilderView
          userId={userId}
          initialMeta={builderData.meta}
          initialSoal={builderData.soal}
          initialTab={builderData.tab}
          saving={saveMut.isPending}
          savedTesSummary={savedTes}
          savedSoal={builderData.savedSoal}
          responsesList={responsesList}
          responsesLoading={responsesFetching}
          onTabChange={(nextTab) => {
            setBuilderData((prev) => (prev ? { ...prev, tab: nextTab } : null));
            if (builderData.meta.id) {
              navigate(buildQuizEditPath(builderData.meta.id, nextTab), {
                replace: true,
              });
            }
          }}
          onRefreshResponses={() => void refetchResponses()}
          onOpenShare={
            savedTes ? () => setShareTarget(savedTes) : undefined
          }
          onDuplicateQuiz={
            savedTes ? () => dupMut.mutate(savedTes) : undefined
          }
          onDeleteQuiz={
            savedTes ? () => setDeleteQuizTarget(savedTes) : undefined
          }
          onOpenKoreksi={(hid) => void openKoreksi(hid)}
          onDeleteHasil={(row) =>
            setDeleteHasilTarget({
              id: row.id,
              tesId: builderData.meta.id || row.tes_id,
              nama: row.nama,
            })
          }
          onQuickGradeRow={async ({ hasilId, soalId, poin, catatan, selesai }) => {
            try {
              await gradeQuizHasil({
                userId,
                hasilId,
                koreksi: { [String(soalId)]: { poin, catatan } },
                catatan: "",
                selesai,
              });
              toast.success("Nilai soal disimpan!");
              await refetchResponses();
              await queryClient.invalidateQueries({ queryKey: ["quiz-list"] });
            } catch (err) {
              toast.error(translateQuizError(err));
            }
          }}
          onBack={backToList}
          onSave={async (payload) => {
            try {
              return await saveMut.mutateAsync(payload);
            } catch {
              return null;
            }
          }}
        />

        <QuizShareDialog tes={shareTarget} onClose={() => setShareTarget(null)} />

        <ConfirmDialog
          open={Boolean(deleteQuizTarget)}
          onOpenChange={(o) => {
            if (!o) setDeleteQuizTarget(null);
          }}
          title="Hapus Quiz?"
          description={`Hapus "${deleteQuizTarget?.judul || ""}" beserta seluruh soal dan data jawaban pesertanya? Aksi ini tidak bisa dibatalkan.`}
          confirmLabel="Ya, Hapus Permanen"
          loading={delQuizMut.isPending}
          onConfirm={async () => {
            if (deleteQuizTarget) await delQuizMut.mutateAsync(deleteQuizTarget);
          }}
        />

        <ConfirmDialog
          open={Boolean(deleteHasilTarget)}
          onOpenChange={(o) => {
            if (!o) setDeleteHasilTarget(null);
          }}
          title="Hapus Hasil Peserta?"
          description={`Hapus seluruh jawaban "${deleteHasilTarget?.nama || "peserta ini"}"? Yang bersangkutan bisa mengerjakan ulang dari awal.`}
          confirmLabel="Ya, Hapus Hasil"
          loading={delHasilMut.isPending}
          onConfirm={async () => {
            if (!deleteHasilTarget) return;
            await delHasilMut.mutateAsync(deleteHasilTarget);
          }}
        />
      </div>
    );
  }

  if (view === "result" && resultData) {
    const t = resultData.detail.tes;
    const h = resultData.detail.hasil;
    const sched = getQuizScheduleState(t);
    const maksCoba = t.pengaturan.maks_percobaan;
    const canRetry =
      sched === "aktif" && (maksCoba === 0 || h.percobaan_ke < maksCoba);

    return (
      <div className="osis-view-enter">
        <QuizResultView
          detail={resultData.detail}
          canManage={canManageItem(t)}
          canRetry={canRetry}
          leaderboard={resultData.leaderboard}
          onBack={backToList}
          onRetry={() => void launchRunner(t.id)}
        />
      </div>
    );
  }

  if (view === "koreksi" && koreksiData) {
    return (
      <div className="osis-view-enter">
        <QuizKoreksiView
          detail={koreksiData}
          saving={gradeMut.isPending}
          onBack={() => void openEditor(koreksiData.tes.id, "jawaban")}
          onSave={async ({ koreksi, catatan, selesai }) => {
            await gradeMut.mutateAsync({
              hasilId: koreksiData.hasil.id,
              koreksi,
              catatan,
              selesai,
            });
          }}
          onDelete={() =>
            setDeleteHasilTarget({
              id: koreksiData.hasil.id,
              tesId: koreksiData.tes.id,
              nama: koreksiData.peserta.nama,
              fromKoreksi: true,
            })
          }
        />
        <ConfirmDialog
          open={Boolean(deleteHasilTarget)}
          onOpenChange={(o) => {
            if (!o) setDeleteHasilTarget(null);
          }}
          title="Hapus Hasil Peserta?"
          description={`Hapus seluruh jawaban "${deleteHasilTarget?.nama || "peserta ini"}"?`}
          confirmLabel="Ya, Hapus"
          loading={delHasilMut.isPending}
          onConfirm={async () => {
            if (!deleteHasilTarget) return;
            await delHasilMut.mutateAsync(deleteHasilTarget);
          }}
        />
      </div>
    );
  }

  // ================= VIEW UTAMA: DAFTAR QUIZ =================
  const renderCard = (t: QuizSummary) => (
    <QuizListCard
      key={t.id}
      tes={t}
      canManageItem={canManageItem(t)}
      hasLocalDraft={Boolean(
        readQuizRunnerDraft(makeQuizRunnerDraftKey(`u${userId}`, t.id)),
      )}
      onStart={(item) => void handleRequestStart(item)}
      onViewMyResult={(item, hid) => void openMyResult(item, hid)}
      onOpenShare={(item) => setShareTarget(item)}
      onOpenRekap={(item) => void openEditor(item.id, "jawaban")}
      onOpenEdit={(item) => void openEditor(item.id, "soal")}
      onDuplicate={(item) => dupMut.mutate(item)}
      onDelete={(item) => setDeleteQuizTarget(item)}
    />
  );

  return (
    <div className="space-y-4">
      <OsisSearchBar
        value={q}
        onChange={setQ}
        placeholder="Cari judul quiz, kategori, kode publik, atau pembuat..."
        filterTitle="Filter Quiz"
        activeFilterCount={activeFilterCount}
        showReset={activeFilterCount > 0 || Boolean(q)}
        onReset={resetFilters}
      >
        <div className="osis-sb-field grow">
          <label>Status Quiz</label>
          <OsisDropdown
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as "" | QuizStatus)}
            searchable={false}
            size="sm"
            options={[
              { value: "", label: "Semua status" },
              { value: "aktif", label: "Aktif" },
              { value: "draft", label: "Draft" },
              { value: "ditutup", label: "Ditutup" },
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label>Mode Quiz</label>
          <OsisDropdown
            value={modeFilter}
            onChange={(v) => setModeFilter(v as "" | QuizMode)}
            searchable={false}
            size="sm"
            options={[
              { value: "", label: "Semua mode" },
              { value: "ujian", label: "Ujian / Seleksi" },
              { value: "kuis", label: "Kuis Interaktif" },
              { value: "kuesioner", label: "Kuesioner / Evaluasi" },
            ]}
          />
        </div>
        <div className="osis-sb-field grow">
          <label>Status Pengerjaan</label>
          <OsisDropdown
            value={sayaFilter}
            onChange={(v) => setSayaFilter(v as QuizSayaFilter)}
            searchable={false}
            size="sm"
            options={[
              { value: "", label: "Semua" },
              { value: "belum", label: "Belum dikerjakan" },
              { value: "sudah", label: "Sudah selesai" },
              { value: "koreksi", label: "Menunggu koreksi" },
              ...(canManage
                ? [{ value: "publik", label: "Link publik aktif" }]
                : []),
            ]}
          />
        </div>
      </OsisSearchBar>

      <OsisHero
        icon={ClipboardPen}
        iconTone="purple"
        kicker="Evaluasi, Seleksi & Kuis Interaktif"
        title="QUIZ OSIS"
        subtitle="Susun soal dengan 9 tipe lengkap (PG, Multi, B/S, Isian, Essay, Likert, Skala, Menjodohkan, Urutkan), bagikan ke internal atau link publik + QR, dan pantau analitik butir soal."
      />

      {listError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-amber-bg)] p-4 shadow-[3px_3px_0_var(--sh)]">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-[var(--red)]" />
            <div className="text-xs font-bold text-[var(--ink)] space-y-0.5">
              <div className="font-black">
                {isMissingQuizSchemaError(listError)
                  ? "Migrasi Database Quiz Belum Terpasang"
                  : "Gagal Memuat Daftar Quiz"}
              </div>
              <div className="text-[var(--gray)]">
                {translateQuizError(listError)}
              </div>
            </div>
          </div>
          <Button type="button" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </Button>
        </div>
      )}

      <OsisWorkspace
        mainLabel="Daftar Quiz"
        sideLabel="Ringkasan"
        mainBadge={filteredList.length}
        sideBadge={stats.pendingGradeTotal > 0 ? stats.pendingGradeTotal : undefined}
        tab={mobileTab}
        onTabChange={setMobileTab}
      >
        <div className="osis-main space-y-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[var(--red)]" />
              <div className="text-xs font-bold text-[var(--gray)]">
                Memuat daftar quiz...
              </div>
            </div>
          ) : quizList.length === 0 ? (
            <div className="rounded-[20px] border-[3px] border-dashed border-[var(--line)] bg-[var(--paper-2)] p-10 text-center space-y-3">
              <ClipboardPen className="mx-auto h-10 w-10 text-[var(--gray)]" />
              <div className="text-sm font-black text-[var(--ink)]">
                Belum ada quiz tersedia
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {canManage
                  ? "Klik tombol + di pojok kanan bawah untuk membuat quiz pertama."
                  : "Tunggu panitia mengaktifkan quiz untuk angkatanmu."}
              </p>
            </div>
          ) : filteredList.length === 0 ? (
            <div className="rounded-[20px] border-[3px] border-dashed border-[var(--line)] bg-[var(--paper-2)] p-8 text-center space-y-2">
              <div className="text-sm font-black text-[var(--ink)]">
                Tidak ada quiz yang cocok dengan filter
              </div>
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                Reset Filter
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {globalQuizzes.length > 0 && (
                <div className="space-y-3">
                  <OsisGroupDivider
                    label="Quiz Global (Semua Angkatan)"
                    icon={Globe}
                    iconTone="purple"
                    count={globalQuizzes.length}
                  />
                  {globalQuizzes.map(renderCard)}
                </div>
              )}

              {scopedQuizzes.length > 0 && (
                <div className="space-y-3">
                  {globalQuizzes.length > 0 && (
                    <OsisGroupDivider
                      label="Quiz Angkatan"
                      icon={Layers}
                      iconTone="yellow"
                      count={scopedQuizzes.length}
                    />
                  )}
                  {scopedQuizzes.map(renderCard)}
                </div>
              )}
            </div>
          )}
        </div>

        <QuizSidebarSummary
          stats={stats}
          sayaFilter={sayaFilter}
          canManage={canManage}
          onSelectFilter={(next) => {
            setSayaFilter(next);
            setMobileTab("main");
          }}
        />
      </OsisWorkspace>

      {canManage && (
        <OsisFab
          actions={[
            {
              id: "buat-quiz",
              label: "Buat Quiz",
              icon: Plus,
              primary: true,
              onClick: () => void openEditor(null, "soal"),
            },
          ]}
        />
      )}

      {/* Share Link & QR Dialog */}
      <QuizShareDialog tes={shareTarget} onClose={() => setShareTarget(null)} />

      {/* Confirm Start Quiz */}
      <ConfirmDialog
        open={Boolean(startConfirmTarget)}
        onOpenChange={(o) => {
          if (!o) setStartConfirmTarget(null);
        }}
        title={`Mulai "${startConfirmTarget?.tes.judul || "Quiz"}"?`}
        description={
          startConfirmTarget
            ? [
                `Jumlah soal: ${startConfirmTarget.tes.soal_count} pertanyaan.`,
                startConfirmTarget.tes.pengaturan.durasi_menit > 0
                  ? `Durasi: ${startConfirmTarget.tes.pengaturan.durasi_menit} menit (dihitung setelah konfirmasi).`
                  : "Durasi: tanpa batas waktu pengerjaan.",
                startConfirmTarget.tes.pengaturan.kkm > 0
                  ? `KKM Kelulusan: ${startConfirmTarget.tes.pengaturan.kkm}%.`
                  : null,
                startConfirmTarget.tes.pengaturan.anti_cheat
                  ? "Perhatian: Mode Anti-Cheat aktif — pindah tab akan tercatat."
                  : null,
              ]
                .filter(Boolean)
                .join("\n")
            : ""
        }
        confirmLabel="Mulai Sekarang"
        variant="default"
        onConfirm={async () => {
          const target = startConfirmTarget;
          setStartConfirmTarget(null);
          if (target) await launchRunner(target.tes.id);
        }}
      />

      {/* Confirm Delete Quiz */}
      <ConfirmDialog
        open={Boolean(deleteQuizTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteQuizTarget(null);
        }}
        title="Hapus Quiz?"
        description={`Hapus "${deleteQuizTarget?.judul || ""}" beserta seluruh soal dan data jawaban pesertanya? Aksi ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, Hapus Permanen"
        loading={delQuizMut.isPending}
        onConfirm={async () => {
          if (deleteQuizTarget) await delQuizMut.mutateAsync(deleteQuizTarget);
        }}
      />
    </div>
  );
}
