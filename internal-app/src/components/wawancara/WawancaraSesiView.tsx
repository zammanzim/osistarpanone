import * as React from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileBarChart,
  Flag,
  GripVertical,
  ListChecks,
  Loader2,
  Lock,
  MessagesSquare,
  Pencil,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Square,
  Star,
  Trash2,
  UserPen,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  aturUrutanSesi,
  hapusDokumentasiWawancara,
  hapusSpontan,
  hapusTurunan,
  simpanCatatanSesi,
  simpanJawabanSesi,
  simpanPetugasSesi,
  simpanTurunan,
  tambahTurunan,
  ubahStatusSesi,
  uploadDokumentasiWawancara,
  type OsisSeniorItem,
  type WawancaraCalon,
  type WawancaraDokumentasi,
  type WawancaraJawaban,
  type WawancaraPertanyaan,
  type WawancaraPetugas,
  type WawancaraSesi,
  type WawancaraSesiDetailData,
  type WawancaraSesiStatus,
  type WawancaraTurunan,
} from "@/api/wawancara";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisPanel } from "@/components/osis/OsisKit";
import { WawancaraDokSection } from "@/components/wawancara/WawancaraDokSection";
import {
  exportWawancaraSessionPdf,
  fmtDurasiLive,
  getNamaPetugasList,
  getPetugasIdsForSesi,
  inisialNama,
  isUserAssignedToSesi,
  SESI_STATUS_META,
} from "@/components/wawancara/wawancara-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type WawancaraSesiMode = "atur" | "wawancara" | "hasil";

type SavePillState = "idle" | "saving" | "saved" | "error";

type StepItem =
  | { kind: "master"; q: WawancaraPertanyaan }
  | { kind: "spontan"; j: WawancaraJawaban }
  | { kind: "catatan" };

interface WawancaraSesiViewProps {
  userId: number;
  userNama: string;
  isSuper: boolean;
  canManage: boolean;
  calon: WawancaraCalon;
  sesi: WawancaraSesi;
  pertanyaanMaster: WawancaraPertanyaan[];
  petugasAll: WawancaraPetugas[];
  seniorList: OsisSeniorItem[];
  detail: WawancaraSesiDetailData;
  initialMode: WawancaraSesiMode;
  initialStepIndex: number;
  onModeChange: (mode: WawancaraSesiMode, stepIdx?: number) => void;
  onReloadSesi: () => Promise<void>;
  onOpenHasilCalon: () => void;
  onBack: () => void;
  onLogAktivitas: (aksi: string, detailText: string) => void;
}

function draftKey(sesiId: number, slot: string): string {
  return `ww_v2_draft_${sesiId}_${slot}`;
}

function readLocalDraft(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalDraft(key: string, val: string) {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore storage quota
  }
}

function clearLocalDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function WawancaraSesiView({
  userId,
  userNama,
  isSuper,
  canManage,
  calon,
  sesi,
  pertanyaanMaster,
  petugasAll,
  seniorList,
  detail,
  initialMode,
  initialStepIndex,
  onModeChange,
  onReloadSesi,
  onOpenHasilCalon,
  onBack,
  onLogAktivitas,
}: WawancaraSesiViewProps) {
  const [mode, setMode] = React.useState<WawancaraSesiMode>(initialMode);
  const [stepIdx, setStepIdx] = React.useState<number>(initialStepIndex);
  const [savePill, setSavePill] = React.useState<SavePillState>("saved");

  // Local editable mirrors (zero typing lag + instant optimistic UI)
  const [jawabanList, setJawabanList] = React.useState<WawancaraJawaban[]>(detail.jawaban);
  const [turunanList, setTurunanList] = React.useState<WawancaraTurunan[]>(detail.turunan);
  const [urutanMap, setUrutanMap] = React.useState<Record<number, number>>(() => {
    const m: Record<number, number> = {};
    detail.urutan.forEach((u) => {
      m[u.pertanyaan_id] = u.urutan;
    });
    return m;
  });
  const [dokumentasi, setDokumentasi] = React.useState<WawancaraDokumentasi[]>(
    detail.dokumentasi,
  );
  const [catatanAkhir, setCatatanAkhir] = React.useState<string>(() => {
    const server = sesi.catatan_akhir || "";
    if (!server.trim()) {
      const local = readLocalDraft(draftKey(sesi.id, "catatan"));
      if (local && local.trim()) return local;
    }
    return server;
  });

  // Sync saat detail dari server berubah (mis. reload setelah tambah/hapus)
  React.useEffect(() => {
    setJawabanList(detail.jawaban);
    setTurunanList(detail.turunan);
    const m: Record<number, number> = {};
    detail.urutan.forEach((u) => {
      m[u.pertanyaan_id] = u.urutan;
    });
    setUrutanMap(m);
    setDokumentasi(detail.dokumentasi);
  }, [detail]);

  React.useEffect(() => {
    setCatatanAkhir(sesi.catatan_akhir || "");
  }, [sesi.id, sesi.catatan_akhir]);

  // Pewawancara editor state
  const [pewIds, setPewIds] = React.useState<number[]>(() =>
    getPetugasIdsForSesi(sesi, petugasAll),
  );
  const [pewPickVal, setPewPickVal] = React.useState("");
  const [savingPew, setSavingPew] = React.useState(false);

  React.useEffect(() => {
    setPewIds(getPetugasIdsForSesi(sesi, petugasAll));
  }, [sesi, petugasAll]);

  // Permissions
  const canWriteSesi = React.useMemo(
    () => isSuper || isUserAssignedToSesi(sesi, petugasAll, userId),
    [isSuper, sesi, petugasAll, userId],
  );
  const isSelesai = sesi.status === "selesai";
  const isReadOnly = isSelesai || !canWriteSesi;
  const canManageOrderAndTurunan = (canManage || canWriteSesi) && !isSelesai;

  // Live stopwatch durasi berlangsung
  const [durasiText, setDurasiText] = React.useState<string>(() =>
    fmtDurasiLive(sesi.mulai_at, sesi.status === "selesai" ? sesi.selesai_at : null),
  );
  React.useEffect(() => {
    if (sesi.status !== "berlangsung" || !sesi.mulai_at) {
      setDurasiText(fmtDurasiLive(sesi.mulai_at, sesi.selesai_at));
      return;
    }
    setDurasiText(fmtDurasiLive(sesi.mulai_at));
    const timer = window.setInterval(() => {
      setDurasiText(fmtDurasiLive(sesi.mulai_at));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sesi.status, sesi.mulai_at, sesi.selesai_at]);

  // Inline turunan state
  const [addingTurunanFor, setAddingTurunanFor] = React.useState<number | null>(null);
  const [newTurunanText, setNewTurunanText] = React.useState("");
  const [editingTurunanId, setEditingTurunanId] = React.useState<number | null>(null);
  const [editingTurunanText, setEditingTurunanText] = React.useState("");
  const [actionBusy, setActionBusy] = React.useState(false);

  // Confirm dialogs
  const [confirmStatus, setConfirmStatus] = React.useState<WawancaraSesiStatus | null>(null);
  const [confirmDeleteTurunan, setConfirmDeleteTurunan] =
    React.useState<WawancaraTurunan | null>(null);
  const [confirmDeleteSpontan, setConfirmDeleteSpontan] =
    React.useState<WawancaraJawaban | null>(null);

  // Drag & drop reorder state
  const [dragQId, setDragQId] = React.useState<number | null>(null);
  const [dragOverQId, setDragOverQId] = React.useState<number | null>(null);

  // Debounce timers & pending flush callbacks
  const timersRef = React.useRef<Record<string, number>>({});
  const flushersRef = React.useRef<Record<string, () => Promise<void>>>({});

  const scheduleAutosave = React.useCallback(
    (key: string, fn: () => Promise<void>, delayMs = 750) => {
      if (timersRef.current[key]) {
        window.clearTimeout(timersRef.current[key]);
      }
      setSavePill("saving");
      flushersRef.current[key] = async () => {
        if (timersRef.current[key]) {
          window.clearTimeout(timersRef.current[key]);
          delete timersRef.current[key];
        }
        delete flushersRef.current[key];
        try {
          await fn();
          setSavePill("saved");
        } catch (err) {
          setSavePill("error");
          toast.error(
            err instanceof Error ? `Gagal menyimpan: ${err.message}` : "Gagal menyimpan.",
          );
          throw err;
        }
      };
      timersRef.current[key] = window.setTimeout(() => {
        void flushersRef.current[key]?.().catch(() => {});
      }, delayMs);
    },
    [],
  );

  const flushAllPending = React.useCallback(async () => {
    const fns = Object.values(flushersRef.current);
    if (fns.length === 0) return;
    await Promise.allSettled(fns.map((f) => f()));
  }, []);

  React.useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Pertanyaan utama terurut sesuai susunan sesi ini
  const pertanyaanUtama = React.useMemo(() => {
    return pertanyaanMaster
      .filter((p) => !p.parent_id && p.aktif !== false)
      .sort((a, b) => {
        const ua = urutanMap[a.id] ?? a.urutan ?? 99;
        const ub = urutanMap[b.id] ?? b.urutan ?? 99;
        return ua - ub || a.id - b.id;
      });
  }, [pertanyaanMaster, urutanMap]);

  const spontanList = React.useMemo(
    () => jawabanList.filter((j) => j.is_spontan),
    [jawabanList],
  );

  const jawabanMasterMap = React.useMemo(() => {
    const m = new Map<number, WawancaraJawaban>();
    jawabanList.forEach((j) => {
      if (!j.is_spontan && j.pertanyaan_id != null) {
        m.set(j.pertanyaan_id, j);
      }
    });
    return m;
  }, [jawabanList]);

  const turunanByParent = React.useMemo(() => {
    const m = new Map<number, WawancaraTurunan[]>();
    turunanList.forEach((t) => {
      const list = m.get(t.parent_id) || [];
      list.push(t);
      m.set(t.parent_id, list);
    });
    m.forEach((arr) => arr.sort((a, b) => a.urutan - b.urutan || a.id - b.id));
    return m;
  }, [turunanList]);

  // Pulihkan localStorage draft untuk jawaban yang masih kosong di server
  React.useEffect(() => {
    if (isReadOnly) return;
    let changed = false;
    const nextJ = jawabanList.slice();
    pertanyaanUtama.forEach((p) => {
      const existing = nextJ.find((x) => !x.is_spontan && x.pertanyaan_id === p.id);
      if (!existing || !existing.jawaban_teks.trim()) {
        const local = readLocalDraft(draftKey(sesi.id, `q_${p.id}`));
        if (local && local.trim()) {
          changed = true;
          if (existing) {
            existing.jawaban_teks = local;
          } else {
            nextJ.push({
              id: -p.id,
              sesi_id: sesi.id,
              calon_id: calon.id,
              pertanyaan_id: p.id,
              pertanyaan_teks: "",
              jawaban_teks: local,
              is_spontan: false,
              updated_by: userId,
              updated_at: null,
            });
          }
        }
      }
    });
    if (changed) setJawabanList(nextJ);
    // Hanya jalankan saat sesi dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesi.id]);

  // Daftar langkah mode wawancara
  const steps = React.useMemo<StepItem[]>(() => {
    const out: StepItem[] = pertanyaanUtama.map((q) => ({ kind: "master", q }));
    spontanList.forEach((j) => out.push({ kind: "spontan", j }));
    out.push({ kind: "catatan" });
    return out;
  }, [pertanyaanUtama, spontanList]);

  const safeStepIdx = Math.max(0, Math.min(stepIdx, Math.max(0, steps.length - 1)));
  const currentStep = steps[safeStepIdx];
  const totalQuestions = Math.max(0, steps.length - 1);

  // Progres keseluruhan (utama + turunan)
  const progress = React.useMemo(() => {
    let total = 0;
    let isi = 0;
    pertanyaanUtama.forEach((p) => {
      total++;
      const j = jawabanMasterMap.get(p.id);
      if (j && j.jawaban_teks.trim()) isi++;
      const anak = turunanByParent.get(p.id) || [];
      anak.forEach((a) => {
        total++;
        if (a.jawaban_teks.trim()) isi++;
      });
    });
    const pct = total > 0 ? Math.round((isi / total) * 100) : 0;
    return { isi, total, pct };
  }, [pertanyaanUtama, jawabanMasterMap, turunanByParent]);

  function findFirstEmptyStepIdx(): number {
    for (let i = 0; i < steps.length - 1; i++) {
      const it = steps[i];
      if (it.kind === "master") {
        const j = jawabanMasterMap.get(it.q.id);
        if (!j || !j.jawaban_teks.trim()) return i;
        const anak = turunanByParent.get(it.q.id) || [];
        if (anak.some((a) => !a.jawaban_teks.trim())) return i;
      } else if (it.kind === "spontan") {
        if (!it.j.jawaban_teks.trim()) return i;
      }
    }
    return 0;
  }

  function switchMode(next: WawancaraSesiMode, idxOverride?: number) {
    void flushAllPending();
    const targetIdx = idxOverride ?? safeStepIdx;
    setMode(next);
    if (idxOverride !== undefined) setStepIdx(idxOverride);
    onModeChange(next, next === "wawancara" ? targetIdx : undefined);
  }

  function jumpToStep(idx: number) {
    const bounded = Math.max(0, Math.min(idx, steps.length - 1));
    void flushAllPending();
    setStepIdx(bounded);
    onModeChange("wawancara", bounded);
  }

  // Shortcut keyboard di mode wawancara (←/→ pindah soal, Esc mundur)
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (addingTurunanFor !== null) {
          setAddingTurunanFor(null);
          return;
        }
        if (
          document.querySelector(
            '[role="dialog"], .osis-sheet.open, [data-osis-dd-portal="open"]',
          )
        ) {
          return;
        }
        if (mode === "wawancara" && safeStepIdx > 0) {
          jumpToStep(safeStepIdx - 1);
        } else if (mode === "wawancara") {
          switchMode("atur");
        }
        return;
      }

      if (mode !== "wawancara") return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft" && safeStepIdx > 0) {
        e.preventDefault();
        jumpToStep(safeStepIdx - 1);
      } else if (e.key === "ArrowRight" && safeStepIdx < steps.length - 1) {
        e.preventDefault();
        jumpToStep(safeStepIdx + 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, safeStepIdx, steps.length, addingTurunanFor]);

  // ================= HANDLER AUTOSAVE =================

  function handleMasterAnswerChange(qId: number, val: string) {
    if (isReadOnly) return;
    const dk = draftKey(sesi.id, `q_${qId}`);
    writeLocalDraft(dk, val);

    const existing = jawabanMasterMap.get(qId);
    const knownId = existing && existing.id > 0 ? existing.id : null;

    setJawabanList((prev) => {
      const hit = prev.find((x) => !x.is_spontan && x.pertanyaan_id === qId);
      if (hit) {
        return prev.map((x) =>
          !x.is_spontan && x.pertanyaan_id === qId ? { ...x, jawaban_teks: val } : x,
        );
      }
      return [
        ...prev,
        {
          id: -qId,
          sesi_id: sesi.id,
          calon_id: calon.id,
          pertanyaan_id: qId,
          pertanyaan_teks: "",
          jawaban_teks: val,
          is_spontan: false,
          updated_by: userId,
          updated_at: new Date().toISOString(),
        },
      ];
    });

    scheduleAutosave(`q_${qId}`, async () => {
      const savedId = await simpanJawabanSesi({
        userId,
        sesiId: sesi.id,
        pertanyaanId: qId,
        jawabanId: knownId,
        jawabanTeks: val,
        spontan: false,
      });
      clearLocalDraft(dk);
      setJawabanList((prev) =>
        prev.map((x) =>
          !x.is_spontan && x.pertanyaan_id === qId ? { ...x, id: savedId } : x,
        ),
      );
    });
  }

  function handleTurunanAnswerChange(tItem: WawancaraTurunan, val: string) {
    if (isReadOnly) return;
    const dk = draftKey(sesi.id, `t_${tItem.id}`);
    writeLocalDraft(dk, val);

    setTurunanList((prev) =>
      prev.map((x) => (x.id === tItem.id ? { ...x, jawaban_teks: val } : x)),
    );

    scheduleAutosave(`t_${tItem.id}`, async () => {
      await simpanTurunan({ userId, id: tItem.id, teks: null, jawaban: val });
      clearLocalDraft(dk);
    });
  }

  function handleSpontanChange(
    jItem: WawancaraJawaban,
    patch: { pertanyaan_teks?: string; jawaban_teks?: string },
  ) {
    if (isReadOnly) return;
    const nextTeks = patch.pertanyaan_teks ?? jItem.pertanyaan_teks;
    const nextJawab = patch.jawaban_teks ?? jItem.jawaban_teks;
    const dk = draftKey(sesi.id, `s_${jItem.id}`);
    writeLocalDraft(dk, nextJawab);

    setJawabanList((prev) =>
      prev.map((x) =>
        x.id === jItem.id
          ? { ...x, pertanyaan_teks: nextTeks, jawaban_teks: nextJawab }
          : x,
      ),
    );

    if (!nextTeks.trim()) return;
    scheduleAutosave(`s_${jItem.id}`, async () => {
      await simpanJawabanSesi({
        userId,
        sesiId: sesi.id,
        spontan: true,
        jawabanId: jItem.id > 0 ? jItem.id : null,
        pertanyaanTeks: nextTeks,
        jawabanTeks: nextJawab,
      });
      clearLocalDraft(dk);
    });
  }

  function handleCatatanChange(val: string) {
    if (isReadOnly) return;
    const dk = draftKey(sesi.id, "catatan");
    writeLocalDraft(dk, val);
    setCatatanAkhir(val);

    scheduleAutosave("catatan", async () => {
      await simpanCatatanSesi(userId, sesi.id, val);
      clearLocalDraft(dk);
    });
  }

  async function handleTextareaEnterNext(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (mode !== "wawancara" || isReadOnly) return;
    e.preventDefault();
    await flushAllPending();
    if (safeStepIdx < steps.length - 1) {
      jumpToStep(safeStepIdx + 1);
    }
  }

  // ================= AKSI STATUS, PETUGAS, URUTAN, TURUNAN, SPONTAN =================

  async function executeStatusChange(nextStatus: WawancaraSesiStatus) {
    setActionBusy(true);
    try {
      await flushAllPending();
      await ubahStatusSesi(userId, sesi.id, nextStatus);
      onLogAktivitas(`wawancara_status_${nextStatus}`, `Calon: ${calon.nama}`);
      toast.success(
        nextStatus === "selesai"
          ? "Wawancara selesai! Hasil sekarang read-only."
          : nextStatus === "belum"
            ? "Wawancara di-stop (jawaban tetap aman)."
            : "Wawancara dimulai!",
      );
      await onReloadSesi();
      if (nextStatus === "berlangsung") {
        const firstEmpty = findFirstEmptyStepIdx();
        switchMode("wawancara", firstEmpty);
      } else if (nextStatus === "selesai") {
        switchMode("hasil");
      } else {
        switchMode("atur");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah status.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSavePewawancara() {
    if (pewIds.length === 0) {
      toast.error("Pilih minimal 1 pewawancara.");
      return;
    }
    setSavingPew(true);
    try {
      await simpanPetugasSesi(userId, sesi.id, pewIds);
      toast.success(`Pewawancara disimpan (${pewIds.length} orang).`);
      await onReloadSesi();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan pewawancara.");
    } finally {
      setSavingPew(false);
    }
  }

  async function persistNewOrder(nextList: WawancaraPertanyaan[]) {
    const ids = nextList.map((x) => x.id);
    const nextMap: Record<number, number> = {};
    ids.forEach((id, i) => {
      nextMap[id] = (i + 1) * 10;
    });
    setUrutanMap(nextMap);
    try {
      await aturUrutanSesi(userId, sesi.id, ids);
      toast.success("Urutan pertanyaan khusus calon ini diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah urutan.");
      await onReloadSesi();
    }
  }

  function handleMoveOrder(idx: number, delta: number) {
    const target = idx + delta;
    if (target < 0 || target >= pertanyaanUtama.length) return;
    const next = pertanyaanUtama.slice();
    [next[idx], next[target]] = [next[target], next[idx]];
    void persistNewOrder(next);
  }

  function handleDropOrder(targetId: number) {
    if (dragQId == null || dragQId === targetId) {
      setDragQId(null);
      setDragOverQId(null);
      return;
    }
    const list = pertanyaanUtama.slice();
    const fromIdx = list.findIndex((x) => x.id === dragQId);
    const toIdx = list.findIndex((x) => x.id === targetId);
    setDragQId(null);
    setDragOverQId(null);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    void persistNewOrder(list);
  }

  async function handleAddTurunan(parentId: number) {
    const teks = newTurunanText.trim();
    if (!teks || actionBusy) return;
    setActionBusy(true);
    try {
      const newId = await tambahTurunan(userId, sesi.id, parentId, teks);
      setTurunanList((prev) => [
        ...prev,
        {
          id: newId,
          sesi_id: sesi.id,
          calon_id: calon.id,
          parent_id: parentId,
          teks,
          jawaban_teks: "",
          urutan: (turunanByParent.get(parentId)?.length || 0) * 10 + 10,
          updated_by: userId,
          updated_at: new Date().toISOString(),
        },
      ]);
      setAddingTurunanFor(null);
      setNewTurunanText("");
      toast.success("Pertanyaan turunan ditambahkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah turunan.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleEditTurunanSave(item: WawancaraTurunan) {
    const teks = editingTurunanText.trim();
    if (!teks || teks === item.teks) {
      setEditingTurunanId(null);
      return;
    }
    setActionBusy(true);
    try {
      await simpanTurunan({ userId, id: item.id, teks, jawaban: null });
      setTurunanList((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, teks } : x)),
      );
      setEditingTurunanId(null);
      toast.success("Turunan diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui turunan.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeleteTurunanConfirm(item: WawancaraTurunan) {
    setActionBusy(true);
    try {
      await hapusTurunan(userId, item.id);
      setTurunanList((prev) => prev.filter((x) => x.id !== item.id));
      toast.success("Turunan dihapus.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus turunan.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAddSpontan() {
    if (isReadOnly || actionBusy) return;
    setActionBusy(true);
    try {
      const idBaru = await simpanJawabanSesi({
        userId,
        sesiId: sesi.id,
        spontan: true,
        pertanyaanTeks: "Pertanyaan spontan",
        jawabanTeks: "",
      });
      const rowBaru: WawancaraJawaban = {
        id: idBaru,
        sesi_id: sesi.id,
        calon_id: calon.id,
        pertanyaan_id: null,
        pertanyaan_teks: "Pertanyaan spontan",
        jawaban_teks: "",
        is_spontan: true,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      };
      const nextIndex = pertanyaanUtama.length + spontanList.length;
      setJawabanList((prev) => [...prev, rowBaru]);
      toast.success("Pertanyaan spontan ditambahkan.");
      if (mode === "wawancara") {
        setStepIdx(nextIndex);
        onModeChange("wawancara", nextIndex);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah spontan.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeleteSpontanConfirm(item: WawancaraJawaban) {
    setActionBusy(true);
    try {
      await hapusSpontan(userId, item.id);
      setJawabanList((prev) => prev.filter((x) => x.id !== item.id));
      toast.success("Pertanyaan spontan dihapus.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus spontan.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleUploadDokumentasi(files: File[], ket: string) {
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      try {
        await uploadDokumentasiWawancara({
          userId,
          sesiId: sesi.id,
          file: files[i],
          keterangan: ket,
          pengunggah: userNama,
          index: i,
        });
        ok++;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : `Gagal upload ${files[i].name}`);
      }
    }
    if (ok > 0) {
      toast.success(`${ok} file dokumentasi tersimpan.`);
      await onReloadSesi();
    }
  }

  async function handleDeleteDokumentasi(dok: WawancaraDokumentasi) {
    try {
      await hapusDokumentasiWawancara(userId, dok.id, dok.file_path);
      setDokumentasi((prev) => prev.filter((x) => x.id !== dok.id));
      toast.success("Dokumentasi dihapus.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus dokumentasi.");
    }
  }

  const petugasNamaText = getNamaPetugasList(sesi, petugasAll, seniorList).join(" · ");
  const stMeta = SESI_STATUS_META[sesi.status];

  const availablePewOptions = React.useMemo(
    () =>
      seniorList
        .filter((s) => !pewIds.includes(s.id))
        .map((s) => ({
          value: String(s.id),
          label: s.nama + (s.jabatan ? ` · ${s.jabatan}` : ""),
        })),
    [seniorList, pewIds],
  );

  return (
    <div className="space-y-4">
      {/* ================= STICKY SESSION HEADER + 3 TABS ================= */}
      <div className="sticky top-2 z-20 overflow-hidden rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)]">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void flushAllPending().finally(onBack);
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Daftar</span>
            </Button>

            <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
              {inisialNama(calon.nama)}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-sm sm:text-base font-black text-[var(--ink)]">
                  {calon.nama}
                </h2>
                <Badge variant={stMeta.badge} className="shrink-0">
                  <span className={cn("h-1.5 w-1.5 rounded-full", stMeta.dotClass)} />
                  {stMeta.label}
                  {sesi.status === "berlangsung" && sesi.mulai_at && (
                    <span className="tabular font-mono ml-1">· {durasiText}</span>
                  )}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-[var(--gray)]">
                <span>{calon.kelas || "Tanpa kelas"}</span>
                <span>·</span>
                <span className="tabular">
                  {progress.isi}/{progress.total} terjawab ({progress.pct}%)
                </span>
                <span>·</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1",
                    savePill === "saving"
                      ? "text-[#d97706]"
                      : savePill === "error"
                        ? "text-[var(--red)]"
                        : "text-[#16a34a]",
                  )}
                >
                  {savePill === "saving" ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" /> Menyimpan...
                    </>
                  ) : savePill === "error" ? (
                    <>
                      <AlertCircle className="h-3 w-3" /> Gagal simpan
                    </>
                  ) : (
                    <>
                      <Check className="h-3 w-3" /> Tersimpan
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {canWriteSesi && !isSelesai && mode !== "wawancara" && (
              <Button
                type="button"
                size="sm"
                disabled={actionBusy}
                onClick={() => {
                  if (sesi.status === "belum") {
                    setConfirmStatus("berlangsung");
                  } else {
                    switchMode("wawancara", findFirstEmptyStepIdx());
                  }
                }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{sesi.status === "belum" ? "Mulai" : "Lanjutkan"}</span>
              </Button>
            )}

            {canWriteSesi && !isSelesai && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={actionBusy}
                onClick={() => void handleAddSpontan()}
                title="Tambah pertanyaan spontan dadakan"
              >
                <Zap className="h-3.5 w-3.5 text-[#2563eb]" />
                <span className="hidden md:inline">Spontan</span>
              </Button>
            )}

            {canWriteSesi && sesi.status === "berlangsung" && (
              <>
                <Button
                  type="button"
                  variant="yellow"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => setConfirmStatus("selesai")}
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>Selesaikan</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => setConfirmStatus("belum")}
                  title="Stop sementara (kembali ke Belum dimulai)"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Stop</span>
                </Button>
              </>
            )}

            {canWriteSesi && isSelesai && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={actionBusy}
                onClick={() => setConfirmStatus("berlangsung")}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Buka Kembali</span>
              </Button>
            )}

            {canManage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void flushAllPending().finally(onOpenHasilCalon);
                }}
                title="Lihat & atur keputusan hasil calon ini"
              >
                <FileBarChart className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Hasil</span>
              </Button>
            )}
          </div>
        </div>

        {/* Bottom Row: Centered 3 Tabs */}
        <div
          role="tablist"
          aria-label="Mode sesi wawancara"
          className="flex items-center justify-center gap-1 border-t-2 border-[var(--line)] bg-[var(--paper)]/70 px-2 pt-1.5"
        >
          {(
            [
              {
                id: "atur" as const,
                label: "Persiapan & Atur",
                icon: ListChecks,
                badge: pertanyaanUtama.length,
              },
              {
                id: "wawancara" as const,
                label: "Mode Wawancara",
                icon: MessagesSquare,
                badge: `${progress.pct}%`,
              },
              {
                id: "hasil" as const,
                label: "Ringkasan & Cetak",
                icon: Eye,
                badge: dokumentasi.length > 0 ? dokumentasi.length : undefined,
              },
            ]
          ).map((t) => {
            const Icon = t.icon;
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (t.id === "wawancara" && sesi.status === "belum" && canWriteSesi) {
                    setConfirmStatus("berlangsung");
                    return;
                  }
                  switchMode(t.id);
                }}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-t-[12px] border-x-2 border-t-2 px-3 sm:px-5 py-2 text-xs sm:text-[13px] font-black transition-all cursor-pointer",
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
                      active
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

      {/* Read-only notice banner */}
      {isReadOnly && (
        <div className="mx-auto max-w-4xl flex items-center gap-2.5 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-4 py-2.5 text-xs font-bold text-[var(--ink)]">
          <Lock className="h-4 w-4 shrink-0 text-[var(--red)]" />
          <span>
            {isSelesai
              ? "Sesi wawancara sudah selesai (read-only). Klik \"Buka Kembali\" di atas jika perlu mengoreksi."
              : "Kamu tidak ditugaskan sebagai pewawancara di sesi ini — mode baca saja."}
          </span>
        </div>
      )}

      {/* ================= TAB 1: PERSIAPAN & ATUR ================= */}
      {mode === "atur" && (
        <div className="mx-auto max-w-4xl space-y-4">
          {/* 1. Pewawancara Sesi */}
          <OsisPanel
            title="Pewawancara Sesi"
            subtitle="Semua pewawancara yang ditugaskan punya hak sama untuk mencatat jawaban sesi ini."
            icon={UserPen}
            iconTone="yellow"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {pewIds.length === 0 ? (
                  <span className="text-xs font-bold text-[var(--gray)]">
                    Belum ada pewawancara ditugaskan.
                  </span>
                ) : (
                  pewIds.map((id) => {
                    const s = seniorList.find((x) => x.id === id);
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--bd)] bg-[var(--paper)] pl-3 pr-2 py-1 text-xs font-black text-[var(--ink)] shadow-[2px_2px_0_var(--sh)]"
                      >
                        <span>{s ? s.nama : `#${id}`}</span>
                        {s?.jabatan && (
                          <span className="text-[10px] font-bold text-[var(--gray)]">
                            · {s.jabatan}
                          </span>
                        )}
                        {canManage && !isSelesai && (
                          <button
                            type="button"
                            onClick={() =>
                              setPewIds((prev) => prev.filter((x) => x !== id))
                            }
                            className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--paper-2)] text-[var(--gray)] hover:bg-[var(--red)] hover:text-white cursor-pointer"
                            title="Hapus"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </span>
                    );
                  })
                )}
              </div>

              {canManage && !isSelesai && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <OsisDropdown
                      value={pewPickVal}
                      onChange={(v) => {
                        const n = Number(v);
                        if (n > 0 && !pewIds.includes(n)) {
                          setPewIds((prev) => [...prev, n]);
                        }
                        setPewPickVal("");
                      }}
                      placeholder="+ Tambah pewawancara..."
                      options={availablePewOptions}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingPew || pewIds.length === 0}
                    onClick={() => void handleSavePewawancara()}
                  >
                    {savingPew ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Simpan Pewawancara</span>
                  </Button>
                </div>
              )}
            </div>
          </OsisPanel>

          {/* 2. Susunan Pertanyaan Utama & Turunan Khusus Calon Ini */}
          <OsisPanel
            title={`Susunan Pertanyaan (${pertanyaanUtama.length})`}
            subtitle={`Tarik handle atau klik panah untuk mengatur urutan pertanyaan khusus untuk ${calon.nama}.`}
            icon={ListChecks}
            iconTone="purple"
          >
            {pertanyaanUtama.length === 0 ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-6 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada pertanyaan master di Bank Pertanyaan.
              </div>
            ) : (
              <div className="space-y-2">
                {pertanyaanUtama.map((p, idx) => {
                  const anak = turunanByParent.get(p.id) || [];
                  const j = jawabanMasterMap.get(p.id);
                  const answered = Boolean(j && j.jawaban_teks.trim());
                  return (
                    <div
                      key={p.id}
                      draggable={canManageOrderAndTurunan}
                      onDragStart={() => setDragQId(p.id)}
                      onDragOver={(e) => {
                        if (!canManageOrderAndTurunan) return;
                        e.preventDefault();
                        setDragOverQId(p.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverQId === p.id) setDragOverQId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOrder(p.id);
                      }}
                      onDragEnd={() => {
                        setDragQId(null);
                        setDragOverQId(null);
                      }}
                      className={cn(
                        "rounded-[16px] border-[2.5px] p-3 transition-all space-y-2",
                        p.penting
                          ? "border-[var(--red)] bg-[#fff7f7] dark:bg-[#2a1518]"
                          : "border-[var(--bd)] bg-[var(--paper)]",
                        dragQId === p.id && "opacity-50",
                        dragOverQId === p.id &&
                          dragQId !== p.id &&
                          "ring-2 ring-[var(--red)] ring-offset-2",
                      )}
                    >
                      <div className="flex items-start gap-2">
                        {canManageOrderAndTurunan && (
                          <span
                            className="mt-1 cursor-grab text-[var(--gray)] hover:text-[var(--ink)]"
                            title="Tarik untuk geser urutan"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                        )}
                        <span
                          className={cn(
                            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] text-[11px] font-black tabular",
                            answered
                              ? "bg-[#16a34a] text-white"
                              : "bg-[var(--surface)] text-[var(--ink)]",
                          )}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-[var(--ink)] leading-snug break-words">
                            {p.teks}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {p.penting && (
                              <Badge variant="default" className="text-[10px]">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                Penting
                              </Badge>
                            )}
                            {answered && (
                              <Badge variant="green" className="text-[10px]">
                                <Check className="h-2.5 w-2.5" />
                                Terjawab
                              </Badge>
                            )}
                            {anak.length > 0 && (
                              <Badge variant="yellow" className="text-[10px]">
                                {anak.length} turunan
                              </Badge>
                            )}
                          </div>
                        </div>

                        {canManageOrderAndTurunan && (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              disabled={idx === 0}
                              onClick={() => handleMoveOrder(idx, -1)}
                              title="Naik"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              disabled={idx === pertanyaanUtama.length - 1}
                              onClick={() => handleMoveOrder(idx, 1)}
                              title="Turun"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="yellow"
                              size="icon-sm"
                              onClick={() => {
                                setAddingTurunanFor(p.id);
                                setNewTurunanText("");
                              }}
                              title="Tambah pertanyaan turunan khusus calon ini"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Daftar Turunan */}
                      {anak.length > 0 && (
                        <div className="ml-6 space-y-1.5 border-l-2 border-dashed border-[var(--bd)]/50 pl-3">
                          {anak.map((a) => (
                            <div
                              key={a.id}
                              className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                            >
                              {editingTurunanId === a.id ? (
                                <div className="flex flex-1 items-center gap-1.5">
                                  <Input
                                    maxLength={500}
                                    autoFocus
                                    value={editingTurunanText}
                                    onChange={(e) => setEditingTurunanText(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        void handleEditTurunanSave(a);
                                      } else if (e.key === "Escape") {
                                        setEditingTurunanId(null);
                                      }
                                    }}
                                    className="h-8 text-xs"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={actionBusy}
                                    onClick={() => void handleEditTurunanSave(a)}
                                  >
                                    <Check className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    onClick={() => setEditingTurunanId(null)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              ) : (
                                <>
                                  <div className="flex min-w-0 flex-1 items-center gap-2">
                                    <span className="font-black text-[var(--red)]">⤷</span>
                                    <span className="font-bold text-[var(--ink)] break-words">
                                      {a.teks}
                                    </span>
                                    {a.jawaban_teks.trim() && (
                                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16a34a]" />
                                    )}
                                  </div>
                                  {canManageOrderAndTurunan && (
                                    <div className="flex shrink-0 items-center gap-1">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        onClick={() => {
                                          setEditingTurunanId(a.id);
                                          setEditingTurunanText(a.teks);
                                        }}
                                        title="Edit turunan"
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        onClick={() => setConfirmDeleteTurunan(a)}
                                        title="Hapus turunan"
                                        className="text-[var(--red)]"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Form Tambah Turunan Inline */}
                      {addingTurunanFor === p.id && (
                        <div className="ml-6 flex flex-col gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] p-2.5 sm:flex-row">
                          <Input
                            maxLength={500}
                            autoFocus
                            value={newTurunanText}
                            onChange={(e) => setNewTurunanText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleAddTurunan(p.id);
                              } else if (e.key === "Escape") {
                                setAddingTurunanFor(null);
                              }
                            }}
                            placeholder="Tulis pertanyaan turunan lanjutan..."
                            className="flex-1 h-8 text-xs"
                          />
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              disabled={actionBusy || !newTurunanText.trim()}
                              onClick={() => void handleAddTurunan(p.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Simpan</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setAddingTurunanFor(null)}
                            >
                              Batal
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </OsisPanel>

          {/* 3. Pertanyaan Spontan */}
          <OsisPanel
            title={`Pertanyaan Spontan (${spontanList.length})`}
            subtitle="Pertanyaan dadakan di luar daftar master — khusus sesi calon ini."
            icon={Zap}
            iconTone="blue"
            action={
              !isReadOnly ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => void handleAddSpontan()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Spontan</span>
                </Button>
              ) : undefined
            }
          >
            {spontanList.length === 0 ? (
              <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-5 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada pertanyaan spontan.
              </div>
            ) : (
              <div className="space-y-2">
                {spontanList.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex items-center gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-2.5"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]">
                      <Zap className="h-3.5 w-3.5" />
                    </span>
                    <Input
                      maxLength={500}
                      disabled={isReadOnly}
                      value={sp.pertanyaan_teks}
                      onChange={(e) =>
                        handleSpontanChange(sp, { pertanyaan_teks: e.target.value })
                      }
                      placeholder="Tulis pertanyaan spontan..."
                      className="flex-1 font-bold"
                    />
                    {!isReadOnly && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => setConfirmDeleteSpontan(sp)}
                        className="text-[var(--red)]"
                        title="Hapus spontan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </OsisPanel>

          {/* 4. Dokumentasi */}
          <OsisPanel
            title={`Dokumentasi Sesi (${dokumentasi.length})`}
            subtitle="Foto, video, atau rekaman suara kegiatan wawancara calon ini (tersimpan di R2)."
            icon={Camera}
            iconTone="green"
          >
            <WawancaraDokSection
              calonNama={calon.nama}
              dokumentasi={dokumentasi}
              editable={!isReadOnly}
              onUploadFiles={handleUploadDokumentasi}
              onDeleteDok={handleDeleteDokumentasi}
            />
          </OsisPanel>

          {/* 5. Catatan Akhir */}
          <OsisPanel
            title="Catatan Akhir Pewawancara"
            subtitle="Kesimpulan, sikap calon, dan rekomendasi untuk rapat penentuan (otomatis tersimpan)."
            icon={ClipboardCheck}
            iconTone="red"
          >
            <Textarea
              rows={4}
              maxLength={2000}
              disabled={isReadOnly}
              value={catatanAkhir}
              onChange={(e) => handleCatatanChange(e.target.value)}
              placeholder="Tulis kesimpulan atau rekomendasi wawancara..."
              className="font-semibold"
            />
          </OsisPanel>
        </div>
      )}

      {/* ================= TAB 2: MODE WAWANCARA (FOKUS 1 PERTANYAAN / LAYAR) ================= */}
      {mode === "wawancara" && currentStep && (
        <div className="mx-auto max-w-5xl grid grid-cols-1 gap-4 lg:grid-cols-[1fr_270px] items-start">
          {/* Kartu Fokus Pertanyaan */}
          <div
            className={cn(
              "rounded-[22px] border-[3px] bg-[var(--surface)] p-5 sm:p-6 shadow-[5px_5px_0_var(--sh)] space-y-4",
              currentStep.kind === "master" && currentStep.q.penting
                ? "border-[var(--red)]"
                : "border-[var(--bd)]",
            )}
          >
            {/* Progress Strip */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-black text-[var(--gray)]">
                <span>
                  {currentStep.kind === "catatan"
                    ? "Tahap Akhir · Catatan Pewawancara"
                    : currentStep.kind === "spontan"
                      ? `Spontan · #${safeStepIdx + 1} dari ${totalQuestions}`
                      : `Pertanyaan ${safeStepIdx + 1} dari ${totalQuestions}`}
                </span>
                <span className="tabular text-[var(--ink)]">
                  {progress.isi}/{progress.total} terjawab ({progress.pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--bd)] bg-[var(--paper-2)]">
                <div
                  className="h-full bg-[var(--yellow)] transition-all"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>

            {/* Konten Step */}
            {currentStep.kind === "master" && (() => {
              const q = currentStep.q;
              const j = jawabanMasterMap.get(q.id);
              const anak = turunanByParent.get(q.id) || [];
              return (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="dark" className="tabular">
                        No. {safeStepIdx + 1}
                      </Badge>
                      {q.penting && (
                        <Badge variant="default">
                          <Star className="h-3 w-3 fill-current" />
                          Paling Penting
                        </Badge>
                      )}
                      {anak.length > 0 && (
                        <Badge variant="yellow">{anak.length} turunan</Badge>
                      )}
                    </div>
                    <h3 className="text-lg sm:text-xl font-black leading-snug text-[var(--ink)]">
                      {q.teks}
                    </h3>
                  </div>

                  <Textarea
                    key={`master-${q.id}`}
                    rows={5}
                    maxLength={5000}
                    disabled={isReadOnly}
                    autoFocus={!isReadOnly}
                    value={j?.jawaban_teks || ""}
                    onChange={(e) => handleMasterAnswerChange(q.id, e.target.value)}
                    onKeyDown={(e) => void handleTextareaEnterNext(e)}
                    placeholder="Ketik jawaban calon di sini... (otomatis tersimpan)"
                    className="text-sm sm:text-[15px] font-semibold leading-relaxed"
                  />

                  {/* Pertanyaan Turunan dalam 1 layar */}
                  {anak.length > 0 && (
                    <div className="space-y-3 border-l-[3px] border-[var(--yellow)] pl-3.5 pt-1">
                      {anak.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 text-sm font-black text-[var(--ink)]">
                              <span className="text-[var(--red)]">⤷</span>
                              <span>{a.teks}</span>
                            </div>
                            {canManageOrderAndTurunan && (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                onClick={() => setConfirmDeleteTurunan(a)}
                                title="Hapus turunan"
                                className="shrink-0 text-[var(--red)]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                          <Textarea
                            rows={3}
                            maxLength={5000}
                            disabled={isReadOnly}
                            value={a.jawaban_teks}
                            onChange={(e) =>
                              handleTurunanAnswerChange(a, e.target.value)
                            }
                            onKeyDown={(e) => void handleTextareaEnterNext(e)}
                            placeholder="Ketik jawaban turunan... (otomatis tersimpan)"
                            className="text-sm font-semibold"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tambah Turunan Langsung Inline */}
                  {addingTurunanFor === q.id ? (
                    <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-black text-[var(--ink)]">
                        <span className="text-[var(--red)]">⤷</span>
                        <span>Pertanyaan Turunan Baru</span>
                      </div>
                      <Input
                        maxLength={500}
                        autoFocus
                        value={newTurunanText}
                        onChange={(e) => setNewTurunanText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleAddTurunan(q.id);
                          } else if (e.key === "Escape") {
                            setAddingTurunanFor(null);
                          }
                        }}
                        placeholder="Tulis pertanyaan lanjutan buat calon ini..."
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={actionBusy || !newTurunanText.trim()}
                          onClick={() => void handleAddTurunan(q.id)}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Simpan Turunan</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setAddingTurunanFor(null)}
                        >
                          Batal
                        </Button>
                      </div>
                    </div>
                  ) : (
                    canManageOrderAndTurunan && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAddingTurunanFor(q.id);
                            setNewTurunanText("");
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tambah Turunan</span>
                        </Button>
                      </div>
                    )
                  )}
                </div>
              );
            })()}

            {currentStep.kind === "spontan" && (() => {
              const sp = currentStep.j;
              return (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant="outline"
                      className="bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] border-[var(--bd)]"
                    >
                      <Zap className="h-3 w-3" />
                      Pertanyaan Spontan
                    </Badge>
                    {!isReadOnly && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDeleteSpontan(sp)}
                        className="text-[var(--red)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </Button>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-black text-[var(--gray)]">
                      Teks Pertanyaan Spontan
                    </label>
                    <Input
                      maxLength={500}
                      disabled={isReadOnly}
                      value={sp.pertanyaan_teks}
                      onChange={(e) =>
                        handleSpontanChange(sp, { pertanyaan_teks: e.target.value })
                      }
                      placeholder="Tulis pertanyaan spontannya..."
                      className="text-base font-black"
                    />
                  </div>

                  <Textarea
                    key={`spontan-${sp.id}`}
                    rows={6}
                    maxLength={5000}
                    disabled={isReadOnly}
                    value={sp.jawaban_teks}
                    onChange={(e) =>
                      handleSpontanChange(sp, { jawaban_teks: e.target.value })
                    }
                    onKeyDown={(e) => void handleTextareaEnterNext(e)}
                    placeholder="Ketik jawaban calon... (otomatis tersimpan)"
                    className="text-sm sm:text-[15px] font-semibold"
                  />
                </div>
              );
            })()}

            {currentStep.kind === "catatan" && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2">
                  <Badge variant="default">
                    <ClipboardCheck className="h-3 w-3" />
                    Catatan Akhir
                  </Badge>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-[var(--ink)]">
                  Kesimpulan & Rekomendasi Pewawancara
                </h3>
                <Textarea
                  rows={7}
                  maxLength={2000}
                  disabled={isReadOnly}
                  value={catatanAkhir}
                  onChange={(e) => handleCatatanChange(e.target.value)}
                  placeholder="Catat kesan keseluruhan, sikap, potensi sekbid, atau rekomendasi..."
                  className="text-sm sm:text-[15px] font-semibold"
                />
                {canWriteSesi && sesi.status === "berlangsung" && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="yellow"
                      onClick={() => setConfirmStatus("selesai")}
                    >
                      <Flag className="h-4 w-4" />
                      <span>Selesaikan Wawancara</span>
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Navigasi Bawah */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[var(--line)] pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={safeStepIdx <= 0}
                onClick={() => jumpToStep(safeStepIdx - 1)}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </Button>

              <Button
                type="button"
                disabled={safeStepIdx >= steps.length - 1}
                onClick={() => jumpToStep(safeStepIdx + 1)}
              >
                <span>Berikutnya</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            {!isReadOnly && (
              <div className="text-[11px] font-bold text-[var(--gray)]">
                Pintasan: <b>Enter</b> simpan &amp; lanjut · <b>Shift+Enter</b> baris baru ·{" "}
                <b>←/→</b> pindah · <b>Esc</b> kembali
              </div>
            )}
          </div>

          {/* Sidebar Navigator Nomor */}
          <OsisPanel
            title="Navigasi Pertanyaan"
            subtitle={`${progress.isi} dari ${progress.total} terisi`}
            icon={Clock}
            iconTone="yellow"
            className="lg:sticky lg:top-36"
          >
            <div className="space-y-3">
              <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-1.5">
                {steps.slice(0, -1).map((st, idx) => {
                  const isActive = idx === safeStepIdx;
                  let isSpontan = false;
                  let hasTurunan = false;
                  let isDone = false;
                  let title = "";

                  if (st.kind === "spontan") {
                    isSpontan = true;
                    isDone = st.j.jawaban_teks.trim().length > 0;
                    title = st.j.pertanyaan_teks || "Spontan";
                  } else if (st.kind === "master") {
                    const j = jawabanMasterMap.get(st.q.id);
                    const anak = turunanByParent.get(st.q.id) || [];
                    hasTurunan = anak.length > 0;
                    isDone =
                      Boolean(j && j.jawaban_teks.trim()) &&
                      anak.every((a) => a.jawaban_teks.trim().length > 0);
                    title = st.q.teks;
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      title={title}
                      onClick={() => jumpToStep(idx)}
                      className={cn(
                        "relative flex h-9 items-center justify-center rounded-[10px] border-2 text-xs font-black tabular transition-all cursor-pointer",
                        isActive
                          ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)] scale-105"
                          : isSpontan
                            ? "border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]"
                            : hasTurunan
                              ? "border-[var(--bd)] bg-[var(--yellow)]/75 text-[var(--on-yellow)]"
                              : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                      )}
                    >
                      {idx + 1}
                      {isDone && (
                        <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-[#16a34a] text-[8px] text-white">
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => jumpToStep(steps.length - 1)}
                className={cn(
                  "flex w-full items-center justify-between rounded-[12px] border-2 px-3 py-2 text-xs font-black transition-all cursor-pointer",
                  safeStepIdx === steps.length - 1
                    ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                    : "border-[var(--bd)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-2)]",
                )}
              >
                <span className="flex items-center gap-1.5">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>Catatan Akhir</span>
                </span>
                {catatanAkhir.trim() && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#16a34a]" />
                )}
              </button>

              <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[10.5px] font-bold text-[var(--gray)]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[var(--bd)] bg-[var(--paper)]" />
                  Biasa
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[var(--bd)] bg-[var(--yellow)]" />
                  Turunan
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[var(--bd)] bg-[var(--tone-blue-bg)]" />
                  Spontan
                </span>
              </div>
            </div>
          </OsisPanel>
        </div>
      )}

      {/* ================= TAB 3: RINGKASAN & CETAK ================= */}
      {mode === "hasil" && (
        <div className="mx-auto max-w-4xl space-y-4">
          <OsisPanel
            title="Ringkasan Lengkap Wawancara"
            subtitle={`Pewawancara: ${petugasNamaText || "Belum ditugaskan"} · ${progress.isi}/${progress.total} terjawab`}
            icon={Eye}
            iconTone="green"
            action={
              <div className="flex flex-wrap items-center gap-2">
                {canManage && (
                  <Button
                    type="button"
                    variant="yellow"
                    size="sm"
                    onClick={onOpenHasilCalon}
                  >
                    <FileBarChart className="h-3.5 w-3.5" />
                    <span>Atur Keputusan</span>
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    exportWawancaraSessionPdf({
                      calon,
                      sesi: { ...sesi, catatan_akhir: catatanAkhir },
                      petugasNama: petugasNamaText,
                      pertanyaanUtama,
                      jawaban: jawabanList,
                      turunan: turunanList,
                    })
                  }
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Export PDF</span>
                </Button>
              </div>
            }
          >
            <div className="space-y-4">
              {pertanyaanUtama.length === 0 ? (
                <div className="text-xs font-bold text-[var(--gray)]">
                  Belum ada pertanyaan.
                </div>
              ) : (
                <div className="space-y-3">
                  {pertanyaanUtama.map((p, idx) => {
                    const j = jawabanMasterMap.get(p.id);
                    const anak = turunanByParent.get(p.id) || [];
                    return (
                      <div
                        key={p.id}
                        className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3.5 space-y-2"
                      >
                        <div className="flex items-start gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--surface)] text-[11px] font-black tabular">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-black text-[var(--ink)]">
                                {p.teks}
                              </span>
                              {p.penting && (
                                <Star className="h-3.5 w-3.5 fill-[var(--red)] text-[var(--red)]" />
                              )}
                            </div>
                            <div className="whitespace-pre-line rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs sm:text-sm font-semibold text-[var(--ink)]">
                              {j?.jawaban_teks?.trim() ? (
                                j.jawaban_teks
                              ) : (
                                <span className="italic text-[var(--gray)]">
                                  Belum dijawab
                                </span>
                              )}
                            </div>

                            {anak.length > 0 && (
                              <div className="mt-2 space-y-2 border-l-2 border-[var(--yellow)] pl-3">
                                {anak.map((a) => (
                                  <div key={a.id} className="space-y-1">
                                    <div className="text-xs font-black text-[var(--ink)]">
                                      <span className="text-[var(--red)] mr-1">⤷</span>
                                      {a.teks}
                                    </div>
                                    <div className="whitespace-pre-line rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]">
                                      {a.jawaban_teks.trim() ? (
                                        a.jawaban_teks
                                      ) : (
                                        <span className="italic text-[var(--gray)]">
                                          Belum dijawab
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Spontan */}
              {spontanList.length > 0 && (
                <div className="space-y-2.5 border-t-2 border-dashed border-[var(--line)] pt-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                    <Zap className="h-3.5 w-3.5 text-[#2563eb]" />
                    Pertanyaan Spontan ({spontanList.length})
                  </h4>
                  {spontanList.map((sp) => (
                    <div
                      key={sp.id}
                      className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 space-y-1.5"
                    >
                      <div className="text-sm font-black text-[var(--ink)]">
                        ⚡ {sp.pertanyaan_teks || "Pertanyaan spontan"}
                      </div>
                      <div className="whitespace-pre-line rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs sm:text-sm font-semibold text-[var(--ink)]">
                        {sp.jawaban_teks.trim() ? (
                          sp.jawaban_teks
                        ) : (
                          <span className="italic text-[var(--gray)]">Belum dijawab</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Dokumentasi */}
              <div className="space-y-2.5 border-t-2 border-dashed border-[var(--line)] pt-4">
                <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                  <Camera className="h-3.5 w-3.5 text-[#16a34a]" />
                  Dokumentasi ({dokumentasi.length})
                </h4>
                <WawancaraDokSection
                  calonNama={calon.nama}
                  dokumentasi={dokumentasi}
                  editable={false}
                  onUploadFiles={handleUploadDokumentasi}
                  onDeleteDok={handleDeleteDokumentasi}
                />
              </div>

              {/* Catatan Akhir */}
              <div className="space-y-2 border-t-2 border-dashed border-[var(--line)] pt-4">
                <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink)]">
                  <ClipboardCheck className="h-3.5 w-3.5 text-[var(--red)]" />
                  Catatan Akhir
                </h4>
                <div className="whitespace-pre-line rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-4 py-3 text-xs sm:text-sm font-semibold text-[var(--ink)]">
                  {catatanAkhir.trim() ? (
                    catatanAkhir
                  ) : (
                    <span className="italic text-[var(--gray)]">Tidak ada catatan akhir.</span>
                  )}
                </div>
              </div>
            </div>
          </OsisPanel>
        </div>
      )}

      {/* ================= CONFIRM DIALOGS ================= */}
      <ConfirmDialog
        open={Boolean(confirmStatus)}
        onOpenChange={(o) => {
          if (!o) setConfirmStatus(null);
        }}
        title={
          confirmStatus === "selesai"
            ? "Selesaikan Wawancara?"
            : confirmStatus === "belum"
              ? "Stop Wawancara?"
              : isSelesai
                ? "Buka Kembali Sesi?"
                : "Mulai Wawancara Sekarang?"
        }
        description={
          confirmStatus === "selesai"
            ? "Status akan menjadi Selesai dan hasil menjadi read-only (masih bisa dibuka kembali kapan saja)."
            : confirmStatus === "belum"
              ? "Status kembali ke Belum dimulai. Seluruh jawaban yang sudah tercatat tetap aman."
              : isSelesai
                ? "Sesi dibuka kembali agar pewawancara bisa mengoreksi atau melengkapi jawaban."
                : "Timer durasi mulai berjalan dan layar langsung masuk ke Mode Wawancara fokus."
        }
        confirmLabel={
          confirmStatus === "selesai"
            ? "Selesaikan"
            : confirmStatus === "belum"
              ? "Stop"
              : "Lanjutkan"
        }
        onConfirm={() => {
          const next = confirmStatus;
          setConfirmStatus(null);
          if (next) void executeStatusChange(next);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteTurunan)}
        onOpenChange={(o) => {
          if (!o) setConfirmDeleteTurunan(null);
        }}
        title="Hapus Pertanyaan Turunan?"
        description={
          confirmDeleteTurunan
            ? `Hapus turunan "${confirmDeleteTurunan.teks}" beserta jawabannya?`
            : ""
        }
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={() => {
          const t = confirmDeleteTurunan;
          setConfirmDeleteTurunan(null);
          if (t) void handleDeleteTurunanConfirm(t);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteSpontan)}
        onOpenChange={(o) => {
          if (!o) setConfirmDeleteSpontan(null);
        }}
        title="Hapus Pertanyaan Spontan?"
        description="Pertanyaan spontan ini beserta jawabannya akan dihapus dari sesi."
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={() => {
          const sp = confirmDeleteSpontan;
          setConfirmDeleteSpontan(null);
          if (sp) void handleDeleteSpontanConfirm(sp);
        }}
      />
    </div>
  );
}
