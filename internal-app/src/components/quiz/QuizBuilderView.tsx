import * as React from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  ImagePlus,
  ListChecks,
  Loader2,
  Minimize2,
  Maximize2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Settings2,
  Share2,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteQuizMedia,
  getQuizMediaUrl,
  uploadQuizMedia,
  type QuizHasilListRow,
  type QuizMatchingOpsi,
  type QuizMode,
  type QuizOpsiItem,
  type QuizPengaturan,
  type QuizSavePayload,
  type QuizSkalaOpsi,
  type QuizSoal,
  type QuizStatus,
  type QuizSummary,
  type QuizTipeSoal,
} from "@/api/quiz";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { QuizBuilderSettingsTab } from "@/components/quiz/QuizBuilderSettingsTab";
import { QuizImportSheet } from "@/components/quiz/QuizImportSheet";
import { QuizRekapView } from "@/components/quiz/QuizRekapView";
import {
  buatSoalKosong,
  computeQuizAnalytics,
  exportQuizRekapCsv,
  fmtAngka,
  hurufOpsi,
  kunciDefaultUntuk,
  makeSoalKey,
  opsiDefaultUntuk,
  printQuizRekapPdf,
  QUIZ_MODE_META,
  QUIZ_STATUS_LABEL,
  QUIZ_TIPE_LIST,
  tipeMeta,
  type BuilderSoalItem,
} from "@/components/quiz/quiz-helpers";
import { QuizRunnerView } from "@/components/quiz/QuizRunnerView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useFormDraft } from "@/hooks/useFormDraft";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";

export type QuizEditorTab = "soal" | "jawaban" | "pengaturan";

export interface BuilderTesMeta {
  id: number | null;
  angkatan_id: number | null;
  global: boolean;
  mode: QuizMode;
  allow_publik: boolean;
  kode_publik: string;
  pin_publik: string;
  judul: string;
  deskripsi: string;
  kategori: string;
  status: QuizStatus;
  pengaturan: QuizPengaturan;
}

interface QuizBuilderViewProps {
  userId: number;
  initialMeta: BuilderTesMeta;
  initialSoal: BuilderSoalItem[];
  initialTab?: QuizEditorTab;
  saving: boolean;
  /** Data tab Jawaban (Responses) */
  savedTesSummary?: QuizSummary | null;
  savedSoal?: QuizSoal[];
  responsesList?: QuizHasilListRow[];
  responsesLoading?: boolean;
  onTabChange?: (tab: QuizEditorTab) => void;
  onRefreshResponses?: () => void;
  onOpenShare?: () => void;
  onDuplicateQuiz?: () => void;
  onDeleteQuiz?: () => void;
  onOpenKoreksi?: (hasilId: number) => void;
  onDeleteHasil?: (row: QuizHasilListRow) => void;
  onQuickGradeRow?: (params: {
    hasilId: number;
    soalId: number;
    poin: number;
    catatan: string;
    selesai: boolean;
  }) => Promise<void>;
  onSave: (
    payload: QuizSavePayload,
  ) => Promise<{ id: number; kode_publik: string | null } | null>;
  onBack: () => void;
}

export function QuizBuilderView({
  userId,
  initialMeta,
  initialSoal,
  initialTab = "soal",
  saving,
  savedTesSummary = null,
  savedSoal = [],
  responsesList = [],
  responsesLoading = false,
  onTabChange,
  onRefreshResponses,
  onOpenShare,
  onDuplicateQuiz,
  onDeleteQuiz,
  onOpenKoreksi,
  onDeleteHasil,
  onQuickGradeRow,
  onSave,
  onBack,
}: QuizBuilderViewProps) {
  const [activeTab, setActiveTab] = React.useState<QuizEditorTab>(initialTab);
  const [meta, setMeta] = React.useState<BuilderTesMeta>(initialMeta);
  const [soal, setSoal] = React.useState<BuilderSoalItem[]>(
    initialSoal.length > 0 ? initialSoal : [buatSoalKosong("pg")],
  );
  const [dirty, setDirty] = React.useState(false);

  // Mode ringkas otomatis aktif kalau soal awal > 10 biar tidak kepanjangan (klik 1 kartu langsung terbuka!)
  const [collapsedAll, setCollapsedAll] = React.useState<boolean>(
    () => initialSoal.length > 10,
  );
  const [focusedKey, setFocusedKey] = React.useState<string | null>(
    () => (initialSoal.length <= 10 ? (initialSoal[0]?.key ?? null) : null),
  );

  const [importOpen, setImportOpen] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = React.useState(false);
  const [uploadingKey, setUploadingKey] = React.useState<string | null>(null);
  const [quickAddType, setQuickAddType] = React.useState<QuizTipeSoal>("pg");

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [tabSwitched, setTabSwitched] = React.useState(false);
  const tabContentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!tabSwitched) return;
    const el = tabContentRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => el.classList.remove("is-enter"), 1000);
    return () => window.clearTimeout(timer);
  }, [activeTab, tabSwitched]);

  function selectTab(next: QuizEditorTab) {
    if (next === activeTab) return;
    setTabSwitched(true);
    setActiveTab(next);
    onTabChange?.(next);
    if (next === "jawaban" && onRefreshResponses) {
      onRefreshResponses();
    }
  }

  // Sync saat ganti quiz yang diedit
  const initialSigRef = React.useRef(
    `${initialMeta.id ?? "new"}:${initialSoal.length}`,
  );
  React.useEffect(() => {
    const nextSig = `${initialMeta.id ?? "new"}:${initialSoal.length}`;
    if (nextSig !== initialSigRef.current && !dirty) {
      initialSigRef.current = nextSig;
      setMeta(initialMeta);
      const nextSoal =
        initialSoal.length > 0 ? initialSoal : [buatSoalKosong("pg")];
      setSoal(nextSoal);
      setCollapsedAll(nextSoal.length > 10);
      setFocusedKey(nextSoal.length <= 10 ? (nextSoal[0]?.key ?? null) : null);
    }
  }, [initialMeta, initialSoal, dirty]);

  // Autosave draft builder
  const draftData = React.useMemo(() => ({ meta, soal }), [meta, soal]);
  const draftKey = React.useMemo(
    () =>
      makeDraftKey(
        userId,
        "quiz-builder",
        meta.id ? `edit:${meta.id}` : "create",
      ),
    [userId, meta.id],
  );
  const builderDraft = useFormDraft<{
    meta: BuilderTesMeta;
    soal: BuilderSoalItem[];
  }>({
    draftKey,
    active: !previewOpen,
    data: draftData,
    isDirty: () => dirty,
    onRestoreData: (d) => {
      if (d?.meta) setMeta(d.meta);
      if (Array.isArray(d?.soal) && d.soal.length > 0) setSoal(d.soal);
      setDirty(true);
    },
  });

  const totalPoin = React.useMemo(
    () => soal.reduce((acc, s) => acc + (Number(s.poin) || 0), 0),
    [soal],
  );

  const pendingKoreksiCount = React.useMemo(
    () => responsesList.filter((r) => r.status === "menunggu_koreksi").length,
    [responsesList],
  );

  function updateMeta<K extends keyof BuilderTesMeta>(
    k: K,
    v: BuilderTesMeta[K],
  ) {
    setMeta((prev) => ({ ...prev, [k]: v }));
    setDirty(true);
  }

  function updateCfg<K extends keyof QuizPengaturan>(
    k: K,
    v: QuizPengaturan[K],
  ) {
    setMeta((prev) => {
      const nextCfg: QuizPengaturan = { ...prev.pengaturan, [k]: v };
      if (k === "maks_percobaan") {
        nextCfg.boleh_ulang = Number(v) !== 1;
      }
      return { ...prev, pengaturan: nextCfg };
    });
    setDirty(true);
  }

  function applyModePreset(mode: QuizMode) {
    const preset = QUIZ_MODE_META[mode].defaults;
    setMeta((prev) => ({
      ...prev,
      mode,
      pengaturan: { ...prev.pengaturan, ...preset },
    }));
    setDirty(true);
    toast.success(`Preset "${QUIZ_MODE_META[mode].label}" diterapkan!`);
  }

  function updateSoal(idx: number, patch: Partial<BuilderSoalItem>) {
    setSoal((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    );
    setDirty(true);
  }

  function changeSoalType(idx: number, nextTipe: QuizTipeSoal) {
    setSoal((prev) =>
      prev.map((s, i) => {
        if (i !== idx || s.tipe === nextTipe) return s;
        if (
          (s.tipe === "pg" && nextTipe === "multi") ||
          (s.tipe === "multi" && nextTipe === "pg")
        ) {
          const nextKunci =
            nextTipe === "multi"
              ? { ids: s.kunci.id ? [String(s.kunci.id)] : [], parsial: true }
              : { id: s.kunci.ids?.[0] ? String(s.kunci.ids[0]) : "" };
          return { ...s, tipe: nextTipe, kunci: nextKunci };
        }
        const opsi = opsiDefaultUntuk(nextTipe);
        const kunci = kunciDefaultUntuk(nextTipe, opsi);
        const poin =
          nextTipe === "skala"
            ? 0
            : nextTipe === "bobot"
              ? 5
              : s.poin === 0 || s.tipe === "bobot"
                ? 10
                : s.poin;
        return { ...s, tipe: nextTipe, opsi, kunci, poin };
      }),
    );
    setDirty(true);
  }

  function addSoal(tipe: QuizTipeSoal, insertAfterKey?: string | null) {
    const insertIdx = insertAfterKey
      ? soal.findIndex((x) => x.key === insertAfterKey)
      : soal.length - 1;
    const baseBagian =
      (insertIdx >= 0 ? soal[insertIdx]?.bagian : soal[soal.length - 1]?.bagian) ||
      "";
    const baru = buatSoalKosong(tipe, baseBagian);
    setSoal((prev) => {
      const next = prev.slice();
      if (insertAfterKey && insertIdx >= 0) {
        next.splice(insertIdx + 1, 0, baru);
      } else {
        next.push(baru);
      }
      return next;
    });
    setFocusedKey(baru.key);
    setDirty(true);
    window.setTimeout(() => {
      document
        .getElementById(`builder-soal-${baru.key}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  function duplicateSoal(idx: number) {
    const src = soal[idx];
    if (!src) return;
    const copy: BuilderSoalItem = JSON.parse(JSON.stringify(src));
    copy.id = null;
    copy.key = makeSoalKey("dup");
    setSoal((prev) => {
      const next = prev.slice();
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setFocusedKey(copy.key);
    setDirty(true);
  }

  function removeSoal(idx: number) {
    setSoal((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  }

  function moveSoal(idx: number, delta: number) {
    setSoal((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = prev.slice();
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setDirty(true);
  }

  async function handleMediaUpload(idx: number, file: File) {
    const item = soal[idx];
    if (!item) return;
    setUploadingKey(item.key);
    try {
      const oldPath = item.media_path;
      const uploaded = await uploadQuizMedia(file, meta.id);
      updateSoal(idx, {
        media_path: uploaded.path,
        media_type: uploaded.type,
      });
      toast.success(
        uploaded.type === "audio"
          ? "Audio soal berhasil diupload ke R2!"
          : "Gambar soal berhasil diupload ke R2!",
      );
      if (oldPath) {
        void deleteQuizMedia(oldPath).catch(() => {});
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload media gagal.");
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleMediaRemove(idx: number) {
    const item = soal[idx];
    if (!item?.media_path) return;
    const oldPath = item.media_path;
    updateSoal(idx, { media_path: "", media_type: "" });
    void deleteQuizMedia(oldPath).catch(() => {});
    toast.info("Lampiran soal dihapus.");
  }

  function buildPayload(overrideStatus?: QuizStatus): QuizSavePayload {
    return {
      id: meta.id,
      angkatan_id: meta.angkatan_id,
      global: meta.global,
      mode: meta.mode,
      allow_publik: meta.allow_publik,
      kode_publik: meta.kode_publik.trim() || null,
      pin_publik: meta.pin_publik.trim() || null,
      judul: meta.judul.trim() || "Tanpa judul",
      deskripsi: meta.deskripsi.trim(),
      kategori: meta.kategori.trim(),
      status: overrideStatus ?? meta.status,
      pengaturan: {
        ...meta.pengaturan,
        boleh_ulang: meta.pengaturan.maks_percobaan !== 1,
      },
      soal: soal.map((s) => ({
        id: s.id,
        tipe: s.tipe,
        bagian: s.bagian.trim(),
        pertanyaan: s.pertanyaan,
        media_path: s.media_path,
        media_type: s.media_type,
        opsi: s.opsi,
        kunci:
          s.tipe === "ordering" && Array.isArray(s.opsi)
            ? { urutan: s.opsi.map((o) => o.id), parsial: s.kunci.parsial !== false }
            : s.kunci,
        poin: Number(s.poin) || 0,
        wajib: s.wajib,
        pembahasan: s.pembahasan,
      })),
    };
  }

  async function handleSaveClick(overrideStatus?: QuizStatus) {
    if (saving) return;
    if (!meta.judul.trim()) {
      toast.error("Judul quiz wajib diisi.");
      selectTab("soal");
      return;
    }
    if (soal.length === 0) {
      toast.error("Tambahkan minimal 1 pertanyaan.");
      selectTab("soal");
      return;
    }
    for (let i = 0; i < soal.length; i++) {
      const s = soal[i];
      if (!s.pertanyaan.trim()) {
        toast.error(`Pertanyaan #${i + 1} masih kosong.`);
        selectTab("soal");
        setFocusedKey(s.key);
        window.setTimeout(() => {
          document
            .getElementById(`builder-soal-${s.key}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
        return;
      }
      if (
        s.tipe === "pg" ||
        s.tipe === "multi" ||
        s.tipe === "bobot" ||
        s.tipe === "ordering"
      ) {
        const ops = Array.isArray(s.opsi) ? s.opsi : [];
        const valid = ops.filter((o) => String(o.teks || "").trim() !== "");
        if (valid.length < 2) {
          toast.error(`Soal #${i + 1} butuh minimal 2 pilihan/item terisi.`);
          selectTab("soal");
          setFocusedKey(s.key);
          return;
        }
      }
      if (s.tipe === "matching") {
        const m = s.opsi as QuizMatchingOpsi;
        if ((m?.kiri || []).filter((x) => x.teks.trim()).length < 2) {
          toast.error(`Soal #${i + 1} (Menjodohkan) butuh minimal 2 item kiri.`);
          selectTab("soal");
          setFocusedKey(s.key);
          return;
        }
        if ((m?.kanan || []).filter((x) => x.teks.trim()).length < 2) {
          toast.error(`Soal #${i + 1} (Menjodohkan) butuh minimal 2 item kanan.`);
          selectTab("soal");
          setFocusedKey(s.key);
          return;
        }
      }
    }

    const res = await onSave(buildPayload(overrideStatus));
    if (res) {
      setMeta((prev) => ({
        ...prev,
        id: res.id || prev.id,
        status: overrideStatus ?? prev.status,
        kode_publik: res.kode_publik ?? prev.kode_publik,
      }));
      setDirty(false);
      builderDraft.clearDraft();
    }
  }

  // Summary object untuk embedded QuizRekapView di Tab Jawaban
  const tesForRekap = React.useMemo<QuizSummary | null>(() => {
    if (savedTesSummary) {
      return {
        ...savedTesSummary,
        judul: meta.judul || savedTesSummary.judul,
        status: meta.status,
        pengaturan: meta.pengaturan,
        allow_publik: meta.allow_publik,
        kode_publik: meta.kode_publik || savedTesSummary.kode_publik,
      };
    }
    if (!meta.id) return null;
    return {
      id: meta.id,
      angkatan_id: meta.angkatan_id || 0,
      global: meta.global,
      mode: meta.mode,
      allow_publik: meta.allow_publik,
      kode_publik: meta.kode_publik || null,
      pin_publik: meta.pin_publik || null,
      butuh_pin: Boolean(meta.pin_publik),
      judul: meta.judul || "Tanpa judul",
      deskripsi: meta.deskripsi,
      kategori: meta.kategori,
      status: meta.status,
      pengaturan: meta.pengaturan,
      created_by: userId,
      pengunggah: "",
      created_at: "",
      updated_at: "",
      soal_count: soal.length,
      poin_maks: totalPoin,
      peserta_count: responsesList.length,
      peserta_publik_count: responsesList.filter((r) => r.sumber === "publik").length,
      menunggu_koreksi_count: pendingKoreksiCount,
      saya_hasil: null,
    };
  }, [
    savedTesSummary,
    meta,
    userId,
    soal.length,
    totalPoin,
    responsesList,
    pendingKoreksiCount,
  ]);

  const soalForRekap = React.useMemo<QuizSoal[]>(() => {
    if (savedSoal.length > 0) return savedSoal;
    return soal.map((s, idx) => ({
      id: s.id ?? -(idx + 1),
      urutan: (idx + 1) * 10,
      tipe: s.tipe,
      bagian: s.bagian,
      pertanyaan: s.pertanyaan,
      media_path: s.media_path,
      media_type: s.media_type,
      opsi: s.opsi,
      kunci: s.kunci,
      poin: s.poin,
      wajib: s.wajib,
      pembahasan: s.pembahasan,
    }));
  }, [savedSoal, soal]);

  const rekapStats = React.useMemo(
    () =>
      tesForRekap
        ? computeQuizAnalytics(tesForRekap, soalForRekap, responsesList)
        : null,
    [tesForRekap, soalForRekap, responsesList],
  );

  // Mode Pratinjau Peserta
  if (previewOpen) {
    const previewSoal: QuizSoal[] = soal.map((s, idx) => ({
      id: s.id ?? -(idx + 1),
      urutan: (idx + 1) * 10,
      tipe: s.tipe,
      bagian: s.bagian,
      pertanyaan: s.pertanyaan,
      media_path: s.media_path,
      media_type: s.media_type,
      opsi: s.opsi,
      kunci:
        s.tipe === "ordering" && Array.isArray(s.opsi)
          ? { urutan: s.opsi.map((o) => o.id), parsial: s.kunci.parsial !== false }
          : s.kunci,
      poin: s.poin,
      wajib: s.wajib,
      pembahasan: s.pembahasan,
    }));
    return (
      <QuizRunnerView
        tes={{
          id: meta.id || 0,
          judul: meta.judul || "Pratinjau Quiz",
          deskripsi: meta.deskripsi,
          mode: meta.mode,
          pengaturan: meta.pengaturan,
        }}
        rawSoal={previewSoal}
        draftStorageKey={null}
        previewMode
        backLabel="Kembali ke Editor"
        onBack={() => setPreviewOpen(false)}
        onSubmit={() => setPreviewOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <FormDraftBanner
        visible={builderDraft.restored}
        savedAt={builderDraft.savedAt}
        onDiscard={() => {
          builderDraft.clearDraft();
          setMeta(initialMeta);
          setSoal(
            initialSoal.length > 0 ? initialSoal : [buatSoalKosong("pg")],
          );
          setDirty(false);
        }}
      />

      {/* ================= STICKY GOOGLE-FORMS-STYLE HEADER + 3 TABS ================= */}
      <div className="sticky top-2 z-20 overflow-hidden rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)]">
        {/* Top Row: Back + Title + Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => (dirty ? setConfirmLeaveOpen(true) : onBack())}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Daftar</span>
            </Button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm sm:text-base font-black text-[var(--ink)]">
                  {meta.judul.trim() || (meta.id ? "Edit Quiz" : "Quiz Tanpa Judul")}
                </h2>
                <Badge
                  variant={
                    meta.status === "aktif"
                      ? "green"
                      : meta.status === "draft"
                        ? "yellow"
                        : "secondary"
                  }
                  className="hidden sm:inline-flex shrink-0"
                >
                  {QUIZ_STATUS_LABEL[meta.status]}
                </Badge>
              </div>
              <p className="text-[11px] font-bold text-[var(--gray)]">
                {soal.length} soal · {fmtAngka(totalPoin)} poin maks
                {dirty ? " · perubahan belum disimpan" : " · tersimpan"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewOpen(true)}
              disabled={soal.length === 0}
              title="Pratinjau tampilan peserta"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Pratinjau</span>
            </Button>
            {meta.id && meta.allow_publik && meta.kode_publik && onOpenShare && (
              <Button
                type="button"
                variant="yellow"
                size="sm"
                onClick={onOpenShare}
                title="Bagikan link & QR Code publik"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Bagikan</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void handleSaveClick()}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Simpan</span>
            </Button>
          </div>
        </div>

        {/* Bottom Row: Centered 3 Google Forms Tabs */}
        <div
          role="tablist"
          aria-label="Bagian editor quiz"
          className="flex items-center justify-center gap-1 border-t-2 border-[var(--line)] bg-[var(--paper)]/70 px-2 pt-1.5"
        >
          {(
            [
              {
                id: "soal" as const,
                label: "Pertanyaan",
                icon: ListChecks,
                badge: soal.length,
                alert: false,
              },
              {
                id: "jawaban" as const,
                label: "Jawaban",
                icon: BarChart3,
                badge: meta.id ? responsesList.length : undefined,
                alert: pendingKoreksiCount > 0,
              },
              {
                id: "pengaturan" as const,
                label: "Pengaturan",
                icon: Settings2,
                badge: undefined,
                alert: false,
              },
            ]
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(t.id)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-t-[12px] border-x-2 border-t-2 px-3.5 sm:px-5 py-2 text-xs sm:text-[13px] font-black transition-all cursor-pointer",
                  active
                    ? "-mb-[2px] border-[var(--bd)] bg-[var(--surface)] text-[var(--red)]"
                    : "border-transparent text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={cn(
                      "tabular inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10px] font-black",
                      t.alert
                        ? "bg-[var(--red)] text-white"
                        : active
                          ? "bg-[var(--yellow)] text-[var(--on-yellow)] border border-[var(--bd)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--line)]",
                    )}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div
        key={activeTab}
        ref={tabContentRef}
        className={cn(
          "osis-page-stagger min-w-0",
          tabSwitched && "is-enter",
        )}
      >
        {/* ================= TAB 1: PERTANYAAN (GOOGLE FORMS CENTERED FLOW) ================= */}
        {activeTab === "soal" && (
        <div className="relative mx-auto max-w-3xl space-y-4 pb-6">
          {/* Iconic Google-Forms-Style Title & Description Card */}
          <section className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
            <div className="osis-stripe" aria-hidden="true" />
            <div className="p-4 sm:p-6 space-y-3.5">
              <div className="space-y-1">
                <input
                  type="text"
                  maxLength={180}
                  value={meta.judul}
                  onChange={(e) => updateMeta("judul", e.target.value)}
                  placeholder="Judul Quiz (cth: Tes Tulis Calon Pengurus OSIS 2026)"
                  className="w-full border-b-2 border-dashed border-[var(--line)] bg-transparent pb-1.5 text-xl sm:text-2xl font-black tracking-tight text-[var(--ink)] placeholder:text-[var(--gray)]/60 focus:border-[var(--red)] focus:outline-none"
                />
              </div>

              <Textarea
                rows={2}
                maxLength={2000}
                value={meta.deskripsi}
                onChange={(e) => updateMeta("deskripsi", e.target.value)}
                placeholder="Deskripsi atau petunjuk pengerjaan untuk peserta (opsional)..."
                className="text-xs sm:text-sm font-semibold"
              />

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-dashed border-[var(--line)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    maxLength={60}
                    value={meta.kategori}
                    onChange={(e) => updateMeta("kategori", e.target.value)}
                    placeholder="Kategori (mis. LDKS / Evaluasi)"
                    className="h-8 w-44 sm:w-52 text-xs font-bold"
                  />
                  <Badge variant={QUIZ_MODE_META[meta.mode].badgeTone}>
                    {QUIZ_MODE_META[meta.mode].label}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setImportOpen(true)}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Soal</span>
                  </Button>
                  {soal.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const next = !collapsedAll;
                        setCollapsedAll(next);
                        if (next) setFocusedKey(null);
                      }}
                      title={
                        collapsedAll
                          ? "Buka editor semua soal"
                          : "Ringkas semua soal jadi daftar kompak"
                      }
                    >
                      {collapsedAll ? (
                        <>
                          <Maximize2 className="h-3.5 w-3.5" />
                          <span>Buka Semua</span>
                        </>
                      ) : (
                        <>
                          <Minimize2 className="h-3.5 w-3.5" />
                          <span>Ringkas</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Daftar Kartu Pertanyaan */}
          {soal.length === 0 ? (
            <div className="rounded-[20px] border-[3px] border-dashed border-[var(--line)] bg-[var(--paper-2)] p-10 text-center space-y-3">
              <div className="text-sm font-black text-[var(--ink)]">
                Belum ada pertanyaan
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                Tambahkan pertanyaan baru di bawah atau import banyak soal sekaligus.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" onClick={() => addSoal("pg")}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Soal Pertama</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import Massal</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {soal.map((s, idx) => {
                const isExpanded = !collapsedAll || focusedKey === s.key;
                return (
                  <BuilderSoalCard
                    key={s.key}
                    s={s}
                    idx={idx}
                    total={soal.length}
                    active={focusedKey === s.key}
                    expanded={isExpanded}
                    uploading={uploadingKey === s.key}
                    onFocus={() => setFocusedKey(s.key)}
                    onToggleExpand={() => {
                      if (collapsedAll) {
                        setFocusedKey((cur) => (cur === s.key ? null : s.key));
                      } else {
                        setCollapsedAll(true);
                        setFocusedKey(null);
                      }
                    }}
                    onChange={(patch) => updateSoal(idx, patch)}
                    onChangeType={(t) => changeSoalType(idx, t)}
                    onMove={(d) => moveSoal(idx, d)}
                    onDuplicate={() => duplicateSoal(idx)}
                    onDelete={() => removeSoal(idx)}
                    onInsertBelow={() => addSoal(quickAddType, s.key)}
                    onUploadMedia={(f) => void handleMediaUpload(idx, f)}
                    onRemoveMedia={() => void handleMediaRemove(idx)}
                  />
                );
              })}
            </div>
          )}

          {/* Bottom Add Question Dock */}
          <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[var(--gray)]">
                Tambah Pertanyaan Baru
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportOpen(true)}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import Teks / CSV / JSON</span>
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUIZ_TIPE_LIST.map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  variant={quickAddType === t.id ? "yellow" : "outline"}
                  size="sm"
                  onClick={() => {
                    setQuickAddType(t.id);
                    addSoal(t.id);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </Button>
              ))}
            </div>
          </div>

          {/* Floating Vertical Side Dock ala Google Forms (layar xl+) */}
          <div className="hidden xl:flex flex-col gap-1.5 fixed right-7 top-1/2 -translate-y-1/2 z-20 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-1.5 shadow-[4px_4px_0_var(--sh)]">
            <Button
              type="button"
              variant="default"
              size="icon"
              onClick={() => addSoal(quickAddType, focusedKey)}
              title={`Tambah soal (${tipeMeta(quickAddType).label})`}
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setImportOpen(true)}
              title="Import soal massal"
            >
              <Upload className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => {
                const next = !collapsedAll;
                setCollapsedAll(next);
                if (next) setFocusedKey(null);
              }}
              title={collapsedAll ? "Buka semua soal" : "Ringkas semua soal"}
            >
              {collapsedAll ? (
                <Maximize2 className="h-4 w-4" />
              ) : (
                <Minimize2 className="h-4 w-4" />
              )}
            </Button>
            <Button
              type="button"
              variant="yellow"
              size="icon"
              onClick={() => setPreviewOpen(true)}
              disabled={soal.length === 0}
              title="Pratinjau peserta"
            >
              <Eye className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ================= TAB 2: JAWABAN (RESPONSES & REKAP ALA GOOGLE FORMS) ================= */}
      {activeTab === "jawaban" && (
        <div className="space-y-4">
          {!meta.id ? (
            <div className="mx-auto max-w-2xl rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-8 text-center shadow-[4px_4px_0_var(--sh)] space-y-3">
              <BarChart3 className="mx-auto h-10 w-10 text-[var(--gray)]" />
              <h3 className="text-base font-black text-[var(--ink)]">
                Quiz Belum Disimpan
              </h3>
              <p className="text-xs font-semibold text-[var(--gray)]">
                Simpan quiz terlebih dahulu supaya peserta bisa mulai mengerjakan
                dan jawabannya muncul di tab ini.
              </p>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveClick()}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Simpan Quiz Sekarang</span>
              </Button>
            </div>
          ) : (
            <>
              {/* Google Forms-style Accepting Responses Header Card */}
              <div className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xl sm:text-2xl font-black tracking-tight text-[var(--ink)] tabular">
                      {responsesList.length} Jawaban
                    </div>
                    <p className="text-xs font-bold text-[var(--gray)]">
                      {responsesList.filter((r) => r.sumber === "internal").length} internal
                      {" · "}
                      {responsesList.filter((r) => r.sumber === "publik").length} publik
                      {pendingKoreksiCount > 0
                        ? ` · ${pendingKoreksiCount} perlu koreksi essay`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Toggle Menerima Jawaban (Aktif <-> Ditutup) */}
                    <div className="inline-flex items-center gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-1.5">
                      <span className="text-xs font-black text-[var(--ink)]">
                        Menerima jawaban
                      </span>
                      <Switch
                        checked={meta.status === "aktif"}
                        disabled={saving}
                        onCheckedChange={(checked) => {
                          const nextSt: QuizStatus = checked ? "aktif" : "ditutup";
                          updateMeta("status", nextSt);
                          void handleSaveClick(nextSt);
                        }}
                      />
                    </div>

                    {onRefreshResponses && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={responsesLoading}
                        onClick={onRefreshResponses}
                        title="Muat ulang jawaban terbaru"
                      >
                        <RefreshCw
                          className={cn(
                            "h-3.5 w-3.5",
                            responsesLoading && "animate-spin",
                          )}
                        />
                      </Button>
                    )}

                    {tesForRekap && rekapStats && responsesList.length > 0 && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            printQuizRekapPdf(tesForRekap, responsesList, rekapStats)
                          }
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            exportQuizRekapCsv(tesForRekap, soalForRekap, responsesList);
                            toast.success(
                              `Export CSV berhasil (${responsesList.length} peserta).`,
                            );
                          }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>CSV</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {responsesLoading && responsesList.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-[var(--red)]" />
                  <div className="text-xs font-bold text-[var(--gray)]">
                    Memuat jawaban peserta...
                  </div>
                </div>
              ) : (
                tesForRekap && (
                  <QuizRekapView
                    embedded
                    tes={tesForRekap}
                    soal={soalForRekap}
                    list={responsesList}
                    onBack={onBack}
                    onEditQuiz={() => selectTab("soal")}
                    onShareQuiz={onOpenShare}
                    onOpenKoreksi={(hid) => onOpenKoreksi?.(hid)}
                    onDeleteHasil={(row) => onDeleteHasil?.(row)}
                    onQuickGradeRow={async (p) => {
                      if (onQuickGradeRow) await onQuickGradeRow(p);
                    }}
                  />
                )
              )}
            </>
          )}
        </div>
      )}

        {/* ================= TAB 3: PENGATURAN (SETTINGS ALA GOOGLE FORMS) ================= */}
        {activeTab === "pengaturan" && (
          <QuizBuilderSettingsTab
            meta={meta}
            onUpdateMeta={updateMeta}
            onUpdateCfg={updateCfg}
            onApplyPreset={applyModePreset}
            onOpenShare={onOpenShare}
            onDuplicate={onDuplicateQuiz}
            onDelete={onDeleteQuiz}
          />
        )}
      </div>

      {/* Import Sheet */}
      <QuizImportSheet
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={(items) => {
          setSoal((prev) => {
            const isOnlyBlank =
              prev.length === 1 && !prev[0].pertanyaan.trim() && !prev[0].id;
            return isOnlyBlank ? items : [...prev, ...items];
          });
          setDirty(true);
          selectTab("soal");
        }}
      />

      {/* Confirm Leave */}
      <ConfirmDialog
        open={confirmLeaveOpen}
        onOpenChange={setConfirmLeaveOpen}
        title="Keluar dari Editor?"
        description="Ada perubahan quiz yang belum disimpan. Draft otomatis tetap tersimpan di perangkat ini jika kamu keluar."
        confirmLabel="Keluar"
        variant="destructive"
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          onBack();
        }}
      />
    </div>
  );
}

// ================= SUB-COMPONENT: KARTU EDITOR 1 SOAL =================
interface BuilderSoalCardProps {
  s: BuilderSoalItem;
  idx: number;
  total: number;
  active: boolean;
  expanded: boolean;
  uploading: boolean;
  onFocus: () => void;
  onToggleExpand: () => void;
  onChange: (patch: Partial<BuilderSoalItem>) => void;
  onChangeType: (nextTipe: QuizTipeSoal) => void;
  onMove: (delta: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onInsertBelow: () => void;
  onUploadMedia: (file: File) => void;
  onRemoveMedia: () => void;
}

function BuilderSoalCard({
  s,
  idx,
  total,
  active,
  expanded,
  uploading,
  onFocus,
  onToggleExpand,
  onChange,
  onChangeType,
  onMove,
  onDuplicate,
  onDelete,
  onInsertBelow,
  onUploadMedia,
  onRemoveMedia,
}: BuilderSoalCardProps) {
  const mediaInputRef = React.useRef<HTMLInputElement>(null);
  const info = tipeMeta(s.tipe);
  const mediaUrl = s.media_path ? getQuizMediaUrl(s.media_path) : "";

  // Mode Ringkas (1 baris rapi — klik untuk buka editor penuh!)
  if (!expanded) {
    return (
      <div
        id={`builder-soal-${s.key}`}
        onClick={onFocus}
        className="group flex items-center gap-2.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[3px_3px_0_var(--sh)] transition-all hover:bg-[var(--paper-2)] cursor-pointer"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-xs font-black text-[var(--yellow)]">
          {idx + 1}
        </span>
        <Badge variant="outline" className="shrink-0">
          {info.shortLabel}
        </Badge>
        {s.bagian && (
          <Badge variant="secondary" className="hidden sm:inline-flex shrink-0">
            {s.bagian}
          </Badge>
        )}
        <span className="min-w-0 flex-1 truncate text-xs sm:text-sm font-extrabold text-[var(--ink)]">
          {s.pertanyaan.trim() || (
            <span className="italic text-[var(--gray)]">(Pertanyaan kosong)</span>
          )}
        </span>
        <span className="hidden sm:inline shrink-0 text-[11px] font-black text-[var(--gray)]">
          {fmtAngka(s.poin)}p
        </span>
        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={idx === 0}
            onClick={() => onMove(-1)}
            title="Naik"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={idx === total - 1}
            onClick={() => onMove(1)}
            title="Turun"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onFocus}
            title="Buka editor soal ini"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      id={`builder-soal-${s.key}`}
      onClick={onFocus}
      className={cn(
        "relative overflow-hidden rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] space-y-3.5 transition-shadow",
        active && "ring-2 ring-[var(--red)] ring-offset-2 ring-offset-[var(--paper)]",
      )}
    >
      {/* Left Accent Bar saat kartu fokus (gaya Google Forms) */}
      {active && (
        <div
          className="absolute inset-y-0 left-0 w-1.5 bg-[var(--red)]"
          aria-hidden="true"
        />
      )}

      {/* Header Soal */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-xs font-black text-[var(--yellow)]">
            {idx + 1}
          </span>
          <Badge variant="outline">{info.label}</Badge>
          {s.bagian && <Badge variant="secondary">{s.bagian}</Badge>}
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={idx === 0}
            onClick={() => onMove(-1)}
            title="Naik"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={idx === total - 1}
            onClick={() => onMove(1)}
            title="Turun"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onInsertBelow}
            title="Sisipkan soal baru di bawah ini"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onDuplicate}
            title="Duplikat soal"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onDelete}
            title="Hapus soal"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--red)]" />
          </Button>
          {total > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              title="Ringkas kartu soal"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Baris Tipe, Bagian, Poin, Wajib */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.2fr_1fr_92px_auto] sm:items-end">
        <div className="space-y-1">
          <Label>Tipe Soal</Label>
          <OsisDropdown
            value={s.tipe}
            onChange={(v) => onChangeType(v as QuizTipeSoal)}
            searchable={false}
            size="sm"
            options={QUIZ_TIPE_LIST.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Bagian / Aspek (opsional)</Label>
          <Input
            maxLength={80}
            value={s.bagian}
            onChange={(e) => onChange({ bagian: e.target.value })}
            placeholder="cth: Kepemimpinan"
            className="h-9 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label>{s.tipe === "bobot" ? "Maks Poin" : "Poin"}</Label>
          <Input
            type="number"
            min={0}
            max={10000}
            step={1}
            disabled={s.tipe === "bobot"}
            value={s.poin}
            onChange={(e) =>
              onChange({ poin: Math.max(0, Number(e.target.value) || 0) })
            }
            className="h-9 text-xs"
          />
        </div>
        <div className="flex h-9 items-center gap-2 rounded-[10px] border-2 border-[var(--line)] bg-[var(--paper)] px-3">
          <Switch
            checked={s.wajib}
            onCheckedChange={(c) => onChange({ wajib: c })}
          />
          <span className="text-xs font-extrabold">Wajib</span>
        </div>
      </div>

      {/* Pertanyaan + Media Upload */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label>Pertanyaan</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => mediaInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            <span>{s.media_path ? "Ganti Media" : "+ Gambar / Audio"}</span>
          </Button>
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/*,audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onUploadMedia(f);
            }}
          />
        </div>
        <Textarea
          rows={2}
          maxLength={4000}
          value={s.pertanyaan}
          onChange={(e) => onChange({ pertanyaan: e.target.value })}
          placeholder="Tulis pertanyaan di sini..."
        />

        {mediaUrl && (
          <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-2.5">
            {s.media_type === "image" ? (
              <img
                src={mediaUrl}
                alt="Lampiran"
                className="h-20 w-28 rounded-[10px] border border-[var(--bd)] object-cover bg-white"
              />
            ) : (
              <div className="flex flex-1 items-center gap-2">
                <Volume2 className="h-4 w-4 text-[var(--red)] shrink-0" />
                <audio controls src={mediaUrl} className="h-8 w-full" />
              </div>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={onRemoveMedia}
              title="Hapus media"
              className="ml-auto shrink-0"
            >
              <X className="h-3.5 w-3.5 text-[var(--red)]" />
            </Button>
          </div>
        )}
      </div>

      {/* Editor Opsi & Kunci per Tipe */}
      {(s.tipe === "pg" || s.tipe === "multi") && (() => {
        const ops = Array.isArray(s.opsi) ? s.opsi : [];
        const keySet = new Set(
          s.tipe === "pg"
            ? [String(s.kunci.id || "")]
            : (s.kunci.ids || []).map(String),
        );
        return (
          <div className="space-y-2">
            <Label className="text-[11px] font-black text-[var(--gray)]">
              Pilihan Jawaban (
              {s.tipe === "pg"
                ? "klik huruf untuk set 1 kunci benar"
                : "klik huruf untuk centang 1+ kunci benar"}
              )
            </Label>
            {ops.map((o, oi) => {
              const on = keySet.has(String(o.id));
              return (
                <div key={o.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (s.tipe === "pg") {
                        onChange({ kunci: { id: String(o.id) } });
                      } else {
                        const nextIds = on
                          ? Array.from(keySet).filter((x) => x !== String(o.id))
                          : [...Array.from(keySet), String(o.id)];
                        onChange({
                          kunci: {
                            ids: nextIds,
                            parsial: s.kunci.parsial !== false,
                          },
                        });
                      }
                    }}
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 text-xs font-black transition-all cursor-pointer",
                      on
                        ? "border-[var(--bd)] bg-[var(--green)] text-white shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
                    )}
                    title={on ? "Kunci jawaban benar" : "Tandai sebagai kunci"}
                  >
                    {hurufOpsi(oi)}
                  </button>
                  <Input
                    maxLength={500}
                    value={o.teks}
                    onChange={(e) => {
                      const next = ops.map((x, k) =>
                        k === oi ? { ...x, teks: e.target.value } : x,
                      );
                      onChange({ opsi: next });
                    }}
                    placeholder={`Teks pilihan ${hurufOpsi(oi)}...`}
                    className="h-9 text-xs"
                  />
                  {ops.length > 2 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => {
                        const next = ops.filter((_, k) => k !== oi);
                        const nextKunci = { ...s.kunci };
                        if (s.tipe === "pg" && nextKunci.id === o.id) nextKunci.id = "";
                        if (s.tipe === "multi" && nextKunci.ids) {
                          nextKunci.ids = nextKunci.ids.filter((x) => x !== o.id);
                        }
                        onChange({ opsi: next, kunci: nextKunci });
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  onChange({
                    opsi: [
                      ...ops,
                      {
                        id: `o${Date.now().toString(36).slice(-4)}${ops.length + 1}`,
                        teks: "",
                      },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Pilihan</span>
              </Button>
              {s.tipe === "multi" && (
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <Switch
                    checked={s.kunci.parsial !== false}
                    onCheckedChange={(c) =>
                      onChange({ kunci: { ...s.kunci, parsial: c } })
                    }
                  />
                  <span>Nilai parsial proporsional</span>
                </label>
              )}
            </div>
          </div>
        );
      })()}

      {s.tipe === "bobot" && (() => {
        const ops = Array.isArray(s.opsi) ? s.opsi : [];
        const isRev =
          ops.length >= 2 &&
          Number(ops[0].poin || 0) > Number(ops[ops.length - 1].poin || 0);
        return (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label className="text-[11px] font-black text-[var(--gray)]">
                Pilihan & Poin Masing-masing
              </Label>
              {isRev && <Badge variant="yellow">Terbalik (R)</Badge>}
            </div>
            {ops.map((o, oi) => (
              <div key={o.id} className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-xs font-black">
                  {oi + 1}
                </span>
                <Input
                  maxLength={500}
                  value={o.teks}
                  onChange={(e) => {
                    const next = ops.map((x, k) =>
                      k === oi ? { ...x, teks: e.target.value } : x,
                    );
                    onChange({ opsi: next });
                  }}
                  placeholder={`Teks pilihan ${oi + 1}...`}
                  className="h-9 text-xs"
                />
                <Input
                  type="number"
                  min={0}
                  max={1000}
                  step={0.5}
                  value={Number(o.poin ?? 0)}
                  onChange={(e) => {
                    const p = Math.max(0, Number(e.target.value) || 0);
                    const next = ops.map((x, k) =>
                      k === oi ? { ...x, poin: p } : x,
                    );
                    const maxP = Math.max(
                      0,
                      ...next.map((x) => Number(x.poin) || 0),
                    );
                    onChange({ opsi: next, poin: maxP });
                  }}
                  className="h-9 w-20 shrink-0 text-xs font-black"
                  title="Poin pilihan"
                />
                {ops.length > 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => {
                      const next = ops.filter((_, k) => k !== oi);
                      const maxP = Math.max(
                        0,
                        ...next.map((x) => Number(x.poin) || 0),
                      );
                      onChange({ opsi: next, poin: maxP });
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const p = ops.length + 1;
                  const next = [
                    ...ops,
                    {
                      id: `${p}_${Date.now().toString(36).slice(-3)}`,
                      teks: "",
                      poin: p,
                    },
                  ];
                  onChange({ opsi: next, poin: Math.max(s.poin, p) });
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const next = opsiDefaultUntuk("bobot");
                  onChange({ opsi: next, poin: 5, kunci: { terbalik: false } });
                }}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Preset 1–5</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const revPts = ops.map((x) => Number(x.poin) || 0).reverse();
                  const next = ops.map((x, i) => ({ ...x, poin: revPts[i] }));
                  onChange({
                    opsi: next,
                    kunci: {
                      terbalik:
                        next.length >= 2 &&
                        Number(next[0].poin) > Number(next[next.length - 1].poin),
                    },
                  });
                }}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Balik Poin (R)</span>
              </Button>
            </div>
          </div>
        );
      })()}

      {s.tipe === "bs" && (() => {
        const ops =
          Array.isArray(s.opsi) && s.opsi.length >= 2
            ? s.opsi
            : (opsiDefaultUntuk("bs") as QuizOpsiItem[]);
        const kVal = String(s.kunci.nilai || "");
        return (
          <div className="space-y-2">
            <Label className="text-[11px] font-black text-[var(--gray)]">
              Label & Kunci Benar/Salah
            </Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ops.map((o, oi) => {
                const on = kVal === o.id;
                return (
                  <div key={o.id} className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant={on ? "yellow" : "outline"}
                      size="sm"
                      onClick={() => onChange({ kunci: { nilai: String(o.id) } })}
                    >
                      {on ? "✓ Kunci" : "Kunci"}
                    </Button>
                    <Input
                      maxLength={80}
                      value={o.teks}
                      onChange={(e) => {
                        const next = ops.map((x, k) =>
                          k === oi ? { ...x, teks: e.target.value } : x,
                        );
                        onChange({ opsi: next });
                      }}
                      className="h-9 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {s.tipe === "isian" && (() => {
        const terima =
          Array.isArray(s.kunci.terima) && s.kunci.terima.length
            ? s.kunci.terima
            : [""];
        return (
          <div className="space-y-2">
            <Label className="text-[11px] font-black text-[var(--gray)]">
              Variasi Jawaban Benar (tidak peka huruf besar/kecil)
            </Label>
            {terima.map((v, vi) => (
              <div key={vi} className="flex items-center gap-2">
                <Input
                  maxLength={300}
                  value={v}
                  onChange={(e) => {
                    const next = terima.slice();
                    next[vi] = e.target.value;
                    onChange({ kunci: { terima: next } });
                  }}
                  placeholder={`Variasi jawaban benar #${vi + 1}...`}
                  className="h-9 text-xs"
                />
                {terima.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() =>
                      onChange({
                        kunci: { terima: terima.filter((_, k) => k !== vi) },
                      })
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange({ kunci: { terima: [...terima, ""] } })}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Variasi</span>
            </Button>
          </div>
        );
      })()}

      {s.tipe === "essay" && (
        <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3 text-xs font-bold text-[var(--ink)]">
          Soal Essay dikoreksi manual di tab <b>Jawaban</b>. Jika poin &gt; 0,
          status peserta otomatis <b>Menunggu Koreksi</b> sampai selesai dinilai.
        </div>
      )}

      {s.tipe === "skala" && (() => {
        const o = (s.opsi && !Array.isArray(s.opsi)
          ? s.opsi
          : { min: 1, max: 5, min_label: "", max_label: "" }) as QuizSkalaOpsi;
        const patchSkala = (p: Partial<QuizSkalaOpsi>) =>
          onChange({ opsi: { ...o, ...p } });
        return (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Min</Label>
                <Input
                  type="number"
                  min={0}
                  max={5}
                  value={o.min}
                  onChange={(e) =>
                    patchSkala({ min: Number(e.target.value) || 1 })
                  }
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Max</Label>
                <Input
                  type="number"
                  min={2}
                  max={10}
                  value={o.max}
                  onChange={(e) =>
                    patchSkala({ max: Number(e.target.value) || 5 })
                  }
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Label Min</Label>
                <Input
                  maxLength={60}
                  value={o.min_label}
                  onChange={(e) => patchSkala({ min_label: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Label Max</Label>
                <Input
                  maxLength={60}
                  value={o.max_label}
                  onChange={(e) => patchSkala({ max_label: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Kunci Angka (kosong = survei tanpa kunci)</Label>
              <Input
                maxLength={4}
                value={String(s.kunci.nilai || "")}
                onChange={(e) =>
                  onChange({
                    kunci: { nilai: e.target.value.replace(/[^\d-]/g, "") },
                  })
                }
                placeholder="Kosongkan jika survei"
                className="h-9 text-xs"
              />
            </div>
          </div>
        );
      })()}

      {s.tipe === "matching" && (() => {
        const m = (s.opsi && !Array.isArray(s.opsi)
          ? s.opsi
          : opsiDefaultUntuk("matching")) as QuizMatchingOpsi;
        const pasangan = s.kunci.pasangan || {};
        const patchMatch = (
          next: QuizMatchingOpsi,
          nextPasangan: Record<string, string> = pasangan,
        ) =>
          onChange({
            opsi: next,
            kunci: { pasangan: nextPasangan, parsial: s.kunci.parsial !== false },
          });

        return (
          <div className="space-y-3">
            <Label className="text-[11px] font-black text-[var(--gray)]">
              Pasangan Item Kiri ↔ Kanan (Opsi kanan otomatis diacak saat dikerjakan)
            </Label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3">
                <div className="text-[11px] font-black uppercase text-[var(--gray)]">
                  Kolom Kiri + Pasangan Benar
                </div>
                {m.kiri.map((l, li) => (
                  <div
                    key={l.id}
                    className="space-y-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-[var(--gray)] w-5">
                        {li + 1}.
                      </span>
                      <Input
                        value={l.teks}
                        onChange={(e) => {
                          const kiri = m.kiri.map((x, k) =>
                            k === li ? { ...x, teks: e.target.value } : x,
                          );
                          patchMatch({ ...m, kiri });
                        }}
                        placeholder={`Item kiri ${li + 1}...`}
                        className="h-8 text-xs"
                      />
                      {m.kiri.length > 2 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => {
                            const kiri = m.kiri.filter((_, k) => k !== li);
                            const np = { ...pasangan };
                            delete np[l.id];
                            patchMatch({ ...m, kiri }, np);
                          }}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <OsisDropdown
                      value={String(pasangan[l.id] || "")}
                      onChange={(v) => patchMatch(m, { ...pasangan, [l.id]: v })}
                      searchable={false}
                      size="sm"
                      placeholder="— Kunci pasangan kanan —"
                      options={[
                        { value: "", label: "— Pilih kunci kanan —" },
                        ...m.kanan.map((r, ri) => ({
                          value: r.id,
                          label: `${hurufOpsi(ri)}. ${r.teks || "(kosong)"}`,
                        })),
                      ]}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const lid = `l${Date.now().toString(36).slice(-4)}${m.kiri.length + 1}`;
                    patchMatch({ ...m, kiri: [...m.kiri, { id: lid, teks: "" }] });
                  }}
                >
                  <Plus className="h-3 w-3" />
                  <span>Item Kiri</span>
                </Button>
              </div>

              <div className="space-y-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3">
                <div className="text-[11px] font-black uppercase text-[var(--gray)]">
                  Kolom Kanan (Boleh lebih banyak sbg pengecoh)
                </div>
                {m.kanan.map((r, ri) => (
                  <div key={r.id} className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-[var(--gray)] w-5">
                      {hurufOpsi(ri)}.
                    </span>
                    <Input
                      value={r.teks}
                      onChange={(e) => {
                        const kanan = m.kanan.map((x, k) =>
                          k === ri ? { ...x, teks: e.target.value } : x,
                        );
                        patchMatch({ ...m, kanan });
                      }}
                      placeholder={`Pilihan kanan ${hurufOpsi(ri)}...`}
                      className="h-8 text-xs"
                    />
                    {m.kanan.length > 2 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => {
                          const kanan = m.kanan.filter((_, k) => k !== ri);
                          const np = { ...pasangan };
                          Object.keys(np).forEach((k) => {
                            if (np[k] === r.id) delete np[k];
                          });
                          patchMatch({ ...m, kanan }, np);
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const rid = `r${Date.now().toString(36).slice(-4)}${m.kanan.length + 1}`;
                    patchMatch({ ...m, kanan: [...m.kanan, { id: rid, teks: "" }] });
                  }}
                >
                  <Plus className="h-3 w-3" />
                  <span>Item Kanan</span>
                </Button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <Switch
                checked={s.kunci.parsial !== false}
                onCheckedChange={(c) =>
                  onChange({ kunci: { ...s.kunci, parsial: c } })
                }
              />
              <span>Nilai parsial per pasangan yang benar</span>
            </label>
          </div>
        );
      })()}

      {s.tipe === "ordering" && (() => {
        const ops = Array.isArray(s.opsi) ? s.opsi : [];
        return (
          <div className="space-y-2">
            <Label className="text-[11px] font-black text-[var(--gray)]">
              Tulis item dalam URUTAN YANG BENAR (dari #1 ke bawah — peserta akan menerima urutan teracak)
            </Label>
            {ops.map((o, oi) => (
              <div key={o.id} className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)]">
                  {oi + 1}
                </span>
                <Input
                  maxLength={300}
                  value={o.teks}
                  onChange={(e) => {
                    const next = ops.map((x, k) =>
                      k === oi ? { ...x, teks: e.target.value } : x,
                    );
                    onChange({
                      opsi: next,
                      kunci: {
                        urutan: next.map((x) => x.id),
                        parsial: s.kunci.parsial !== false,
                      },
                    });
                  }}
                  placeholder={`Urutan benar ke-${oi + 1}...`}
                  className="h-9 text-xs"
                />
                {ops.length > 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => {
                      const next = ops.filter((_, k) => k !== oi);
                      onChange({
                        opsi: next,
                        kunci: {
                          urutan: next.map((x) => x.id),
                          parsial: s.kunci.parsial !== false,
                        },
                      });
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const next = [
                    ...ops,
                    {
                      id: `u${Date.now().toString(36).slice(-4)}${ops.length + 1}`,
                      teks: "",
                    },
                  ];
                  onChange({
                    opsi: next,
                    kunci: {
                      urutan: next.map((x) => x.id),
                      parsial: s.kunci.parsial !== false,
                    },
                  });
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Item</span>
              </Button>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <Switch
                  checked={s.kunci.parsial !== false}
                  onCheckedChange={(c) =>
                    onChange({
                      kunci: {
                        urutan: ops.map((x) => x.id),
                        parsial: c,
                      },
                    })
                  }
                />
                <span>Nilai parsial per posisi tepat</span>
              </label>
            </div>
          </div>
        );
      })()}

      {/* Pembahasan */}
      <div className="space-y-1">
        <Label>Pembahasan (opsional — tampil jika kunci diaktifkan)</Label>
        <Input
          maxLength={4000}
          value={s.pembahasan}
          onChange={(e) => onChange({ pembahasan: e.target.value })}
          placeholder="Penjelasan kenapa jawaban tersebut benar..."
          className="h-9 text-xs"
        />
      </div>
    </div>
  );
}
