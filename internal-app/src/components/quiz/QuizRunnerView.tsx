import * as React from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  LayoutList,
  Lightbulb,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  SquareStack,
  Timer,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  getQuizMediaUrl,
  type QuizLayoutMode,
  type QuizMatchingOpsi,
  type QuizMode,
  type QuizOpsiItem,
  type QuizPengaturan,
  type QuizSkalaOpsi,
  type QuizSoal,
} from "@/api/quiz";
import {
  acakArray,
  ekstrakAspekSoal,
  evaluasiInstantSoal,
  fmtAngka,
  fmtClock,
  formatKunciTeks,
  getDeadlineMs,
  hurufOpsi,
  isSoalTerjawab,
  tipeMeta,
} from "@/components/quiz/quiz-helpers";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface QuizRunnerDraft {
  answers: Record<string, unknown>;
  ragu: Record<string, boolean>;
  idx: number;
  orderIds: string[];
  startedAt: string;
  tabSwitchCount: number;
  updatedAt: number;
}

export function makeQuizRunnerDraftKey(
  scope: string,
  tesId: number,
): string {
  return `osis_quiz_runner_v2_${scope}_${tesId}`;
}

export function readQuizRunnerDraft(key: string | null): QuizRunnerDraft | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw) as QuizRunnerDraft;
    return p && typeof p === "object" && p.startedAt ? p : null;
  } catch {
    return null;
  }
}

export function clearQuizRunnerDraft(key: string | null): void {
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Abaikan error storage
  }
}

export interface QuizRunnerProps {
  tes: {
    id: number;
    judul: string;
    deskripsi: string;
    mode: QuizMode;
    pengaturan: QuizPengaturan;
  };
  rawSoal: QuizSoal[];
  serverNowIso?: string;
  draftStorageKey: string | null;
  previewMode?: boolean;
  submitting?: boolean;
  backLabel?: string;
  onBack: () => void;
  onSubmit: (payload: {
    jawaban: Record<string, unknown>;
    startedAt: string;
    tabSwitchCount: number;
  }) => Promise<void> | void;
}

export function QuizRunnerView({
  tes,
  rawSoal,
  serverNowIso,
  draftStorageKey,
  previewMode = false,
  submitting = false,
  backLabel = "Daftar Quiz",
  onBack,
  onSubmit,
}: QuizRunnerProps) {
  const cfg = tes.pengaturan;
  const allowInstantCheck =
    previewMode || (cfg.instant_feedback && cfg.tampil_kunci);

  // Hitung clock offset terhadap server
  const clockOffsetRef = React.useRef(0);
  React.useEffect(() => {
    if (serverNowIso) {
      const ms = new Date(serverNowIso).getTime();
      if (Number.isFinite(ms)) clockOffsetRef.current = ms - Date.now();
    }
  }, [serverNowIso]);

  // Inisialisasi soal (termasuk acak soal, acak opsi, dan acak urutan awal ordering/matching)
  const initialDraft = React.useMemo(
    () => (previewMode ? null : readQuizRunnerDraft(draftStorageKey)),
    [draftStorageKey, previewMode],
  );

  const soalList = React.useMemo<QuizSoal[]>(() => {
    let items = rawSoal.map((s) => {
      const copy: QuizSoal = { ...s };
      if (
        cfg.acak_opsi &&
        (copy.tipe === "pg" || copy.tipe === "multi") &&
        Array.isArray(copy.opsi)
      ) {
        copy.opsi = acakArray(copy.opsi);
      } else if (copy.tipe === "matching" && copy.opsi && !Array.isArray(copy.opsi)) {
        const m = copy.opsi as QuizMatchingOpsi;
        copy.opsi = {
          kiri: m.kiri || [],
          kanan: acakArray(m.kanan || []),
        };
      }
      return copy;
    });

    if (initialDraft?.orderIds?.length) {
      const byId = new Map(items.map((s, i) => [String(s.id ?? i), s]));
      const restored: QuizSoal[] = [];
      for (const oid of initialDraft.orderIds) {
        const hit = byId.get(String(oid));
        if (hit) {
          restored.push(hit);
          byId.delete(String(oid));
        }
      }
      byId.forEach((rest) => restored.push(rest));
      items = restored;
    } else if (cfg.acak_soal) {
      items = acakArray(items);
    }

    return items;
  }, [rawSoal, cfg.acak_opsi, cfg.acak_soal, initialDraft]);

  // Inisialisasi default jawaban untuk tipe 'ordering' (acak dari urutan asli agar tidak bocor kunci)
  const [answers, setAnswers] = React.useState<Record<string, unknown>>(() => {
    const base: Record<string, unknown> = initialDraft?.answers
      ? { ...initialDraft.answers }
      : {};
    for (let i = 0; i < soalList.length; i++) {
      const s = soalList[i];
      const sid = String(s.id ?? i);
      if (s.tipe === "ordering" && !Array.isArray(base[sid]) && Array.isArray(s.opsi)) {
        base[sid] = acakArray(s.opsi.map((o) => String(o.id)));
      }
    }
    return base;
  });

  const [ragu, setRagu] = React.useState<Record<string, boolean>>(
    () => (initialDraft?.ragu ? { ...initialDraft.ragu } : {}),
  );
  const [idx, setIdx] = React.useState<number>(() => {
    const i = initialDraft?.idx ?? 0;
    return i >= 0 && i < soalList.length ? i : 0;
  });
  const [startedAt] = React.useState<string>(
    () => initialDraft?.startedAt || new Date(Date.now() + clockOffsetRef.current).toISOString(),
  );
  const [tabSwitchCount, setTabSwitchCount] = React.useState<number>(
    () => Number(initialDraft?.tabSwitchCount || 0),
  );
  const [layout, setLayout] = React.useState<QuizLayoutMode>(cfg.layout || "focus");
  const [checkedMap, setCheckedMap] = React.useState<Record<string, boolean>>({});
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const autoSubmittedRef = React.useRef(false);

  // Simpan draft ke localStorage setiap ada perubahan
  React.useEffect(() => {
    if (previewMode || !draftStorageKey) return;
    try {
      const payload: QuizRunnerDraft = {
        answers,
        ragu,
        idx,
        orderIds: soalList.map((s, i) => String(s.id ?? i)),
        startedAt,
        tabSwitchCount,
        updatedAt: Date.now(),
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(payload));
    } catch {
      // Abaikan error storage
    }
  }, [answers, ragu, idx, soalList, startedAt, tabSwitchCount, previewMode, draftStorageKey]);

  // Anti-cheat deteksi pindah tab / minimize
  React.useEffect(() => {
    if (!cfg.anti_cheat || previewMode) return;
    const onVisChange = () => {
      if (document.hidden) {
        setTabSwitchCount((c) => {
          const next = c + 1;
          toast.warning(
            `Terdeteksi meninggalkan layar quiz (${next}x). Aktivitas ini tercatat di rekap panitia.`,
          );
          return next;
        });
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [cfg.anti_cheat, previewMode]);

  // Timer & auto-submit
  const deadlineMs = React.useMemo(
    () => (previewMode ? null : getDeadlineMs(cfg, startedAt)),
    [cfg, startedAt, previewMode],
  );

  React.useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now() + clockOffsetRef.current;
      setNowMs(now);
      if (
        deadlineMs !== null &&
        now >= deadlineMs &&
        !autoSubmittedRef.current &&
        !submitting
      ) {
        autoSubmittedRef.current = true;
        toast.info("Waktu habis! Jawaban otomatis dikumpulkan.");
        void onSubmit({ jawaban: answers, startedAt, tabSwitchCount });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [deadlineMs, submitting, onSubmit, answers, startedAt, tabSwitchCount]);

  // Keyboard shortcuts (hanya di Focus Mode)
  React.useEffect(() => {
    if (layout !== "focus") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmOpen || lightboxUrl) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || "";
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || target?.isContentEditable) {
        return;
      }
      const s = soalList[idx];
      if (!s) return;
      const sid = String(s.id ?? idx);

      if (e.key === "ArrowLeft" && idx > 0) {
        e.preventDefault();
        setIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight" && idx < soalList.length - 1) {
        e.preventDefault();
        setIdx((i) => Math.min(soalList.length - 1, i + 1));
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        setRagu((prev) => {
          const next = { ...prev };
          if (next[sid]) delete next[sid];
          else next[sid] = true;
          return next;
        });
      } else if (/^[1-9]$/.test(e.key)) {
        const num = Number(e.key);
        if (s.tipe === "pg" || s.tipe === "bobot") {
          const ops = Array.isArray(s.opsi) ? s.opsi : [];
          if (ops[num - 1]) {
            e.preventDefault();
            setAnswers((p) => ({ ...p, [sid]: String(ops[num - 1].id) }));
          }
        } else if (s.tipe === "multi") {
          const ops = Array.isArray(s.opsi) ? s.opsi : [];
          if (ops[num - 1]) {
            e.preventDefault();
            const oid = String(ops[num - 1].id);
            setAnswers((p) => {
              const cur = Array.isArray(p[sid]) ? (p[sid] as string[]).map(String) : [];
              const next = cur.includes(oid)
                ? cur.filter((x) => x !== oid)
                : [...cur, oid];
              return { ...p, [sid]: next };
            });
          }
        } else if (s.tipe === "bs" && (num === 1 || num === 2)) {
          e.preventDefault();
          setAnswers((p) => ({ ...p, [sid]: num === 1 ? "benar" : "salah" }));
        } else if (s.tipe === "skala") {
          const o = (s.opsi && !Array.isArray(s.opsi) ? s.opsi : {}) as Partial<QuizSkalaOpsi>;
          const min = Number(o.min ?? 1);
          const max = Number(o.max ?? 5);
          if (num >= min && num <= max) {
            e.preventDefault();
            setAnswers((p) => ({ ...p, [sid]: String(num) }));
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [layout, confirmOpen, lightboxUrl, soalList, idx]);

  const startMs = new Date(startedAt).getTime() || nowMs;
  const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const sisaSec = deadlineMs !== null ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)) : null;

  const dijawabCount = React.useMemo(
    () =>
      soalList.filter((s, i) => isSoalTerjawab(s, answers[String(s.id ?? i)])).length,
    [soalList, answers],
  );
  const raguCount = Object.keys(ragu).length;
  const pct = soalList.length ? Math.round((dijawabCount / soalList.length) * 100) : 0;

  function setAnswer(sid: string, value: unknown) {
    setAnswers((prev) => ({ ...prev, [sid]: value }));
  }

  function toggleRagu(sid: string) {
    setRagu((prev) => {
      const next = { ...prev };
      if (next[sid]) delete next[sid];
      else next[sid] = true;
      return next;
    });
  }

  function moveOrderingItem(sid: string, index: number, delta: number) {
    const cur = Array.isArray(answers[sid]) ? (answers[sid] as string[]).slice() : [];
    const target = index + delta;
    if (target < 0 || target >= cur.length) return;
    [cur[index], cur[target]] = [cur[target], cur[index]];
    setAnswer(sid, cur);
  }

  function handleRequestSubmit() {
    if (submitting) return;
    if (previewMode) {
      let autoScore = 0;
      let autoMax = 0;
      soalList.forEach((s, i) => {
        const sid = String(s.id ?? i);
        const ev = evaluasiInstantSoal(s, answers[sid]);
        if (ev.checked) {
          autoScore += ev.poin;
          autoMax += ev.maks;
        }
      });
      toast.success(
        `Pratinjau selesai! Terjawab ${dijawabCount}/${soalList.length} soal${autoMax > 0 ? ` · Estimasi skor objektif: ${fmtAngka(autoScore)}/${fmtAngka(autoMax)}` : ""}.`,
      );
      onBack();
      return;
    }

    const wajibKosong = soalList
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => s.wajib && !isSoalTerjawab(s, answers[String(s.id ?? i)]));

    if (wajibKosong.length > 0) {
      const nums =
        wajibKosong
          .slice(0, 5)
          .map((x) => `#${x.i + 1}`)
          .join(", ") +
        (wajibKosong.length > 5 ? ` (+${wajibKosong.length - 5} lagi)` : "");
      toast.error(`Ada ${wajibKosong.length} soal wajib yang belum diisi (${nums}).`);
      if (layout === "focus") {
        setIdx(wajibKosong[0].i);
      } else {
        document
          .getElementById(`quiz-soal-card-${wajibKosong[0].i}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    const notes: string[] = [];
    if (dijawabCount < soalList.length) {
      notes.push(`${soalList.length - dijawabCount} soal opsional masih kosong`);
    }
    if (raguCount > 0) {
      notes.push(`${raguCount} soal masih ditandai ragu-ragu`);
    }
    setConfirmText(
      `Kumpulkan jawaban "${tes.judul}" sekarang?\n` +
        `Terjawab: ${dijawabCount} dari ${soalList.length} soal.` +
        (notes.length ? `\nCatatan: ${notes.join(", ")}.` : "\nSemua soal sudah lengkap."),
    );
    setConfirmOpen(true);
  }

  function renderQuestionBody(s: QuizSoal, qIdx: number) {
    const sid = String(s.id ?? qIdx);
    const curVal = answers[sid];
    const info = tipeMeta(s.tipe);
    const isRagu = Boolean(ragu[sid]);
    const aspek = ekstrakAspekSoal(s);
    const mediaUrl = s.media_path ? getQuizMediaUrl(s.media_path) : "";
    const isChecked = Boolean(checkedMap[sid]);
    const fb = isChecked ? evaluasiInstantSoal(s, curVal) : null;

    return (
      <div
        id={`quiz-soal-card-${qIdx}`}
        key={sid}
        className={cn(
          "rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-6 shadow-[4px_4px_0_var(--sh)] space-y-4",
          isRagu && "ring-2 ring-[var(--yellow)] border-[var(--bd)]",
        )}
      >
        {/* Header Soal */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex h-7 items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] px-2.5 text-xs font-black text-[var(--yellow)]">
              Soal {qIdx + 1} / {soalList.length}
            </span>
            <Badge variant="outline">{info.label}</Badge>
            {aspek && <Badge variant="secondary">{aspek}</Badge>}
            {s.poin > 0 && <Badge variant="yellow">{fmtAngka(s.poin)} poin</Badge>}
            {s.wajib && <Badge variant="default">Wajib</Badge>}
          </div>

          <button
            type="button"
            onClick={() => toggleRagu(sid)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] border-2 px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer",
              isRagu
                ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
            )}
          >
            <Flag className="h-3 w-3" />
            <span>{isRagu ? "Ragu-ragu" : "Tandai Ragu"}</span>
          </button>
        </div>

        {/* Teks Pertanyaan */}
        <div className="space-y-2">
          <div className="whitespace-pre-wrap break-words text-[15px] sm:text-base font-extrabold leading-relaxed text-[var(--ink)]">
            {s.pertanyaan || "(Pertanyaan kosong)"}
          </div>
          <div className="text-xs font-semibold text-[var(--gray)]">{info.hint}</div>
        </div>

        {/* Media Gambar / Audio */}
        {mediaUrl && s.media_type === "image" && (
          <div className="overflow-hidden rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper-2)]">
            <button
              type="button"
              onClick={() => setLightboxUrl(mediaUrl)}
              className="block w-full cursor-zoom-in"
              title="Klik untuk memperbesar gambar"
            >
              <img
                src={mediaUrl}
                alt={`Lampiran soal ${qIdx + 1}`}
                className="mx-auto max-h-72 w-auto object-contain"
              />
            </button>
          </div>
        )}
        {mediaUrl && s.media_type === "audio" && (
          <div className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
              <Volume2 className="h-4 w-4" />
            </span>
            <audio controls src={mediaUrl} className="w-full h-9" />
          </div>
        )}

        {/* Input Jawaban per 9 Tipe Soal */}
        {(s.tipe === "pg" || s.tipe === "bobot") && (
          <div className="space-y-2.5">
            {(Array.isArray(s.opsi) ? s.opsi : []).map((o: QuizOpsiItem, oi: number) => {
              const oid = String(o.id ?? oi);
              const selected = String(curVal || "") === oid;
              const kode = s.tipe === "bobot" ? String(oi + 1) : hurufOpsi(oi);
              return (
                <button
                  key={oid}
                  type="button"
                  onClick={() => setAnswer(sid, oid)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-[14px] border-[2.5px] px-3.5 py-3 text-left transition-all cursor-pointer",
                    selected
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] text-xs font-black",
                      selected
                        ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                        : "bg-[var(--surface)] text-[var(--ink)]",
                    )}
                  >
                    {kode}
                  </span>
                  <span className="flex-1 whitespace-pre-wrap break-words text-sm font-bold leading-snug">
                    {o.teks}
                  </span>
                  {selected && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        )}

        {s.tipe === "multi" && (
          <div className="space-y-2.5">
            {(Array.isArray(s.opsi) ? s.opsi : []).map((o: QuizOpsiItem, oi: number) => {
              const oid = String(o.id ?? oi);
              const selectedSet = new Set(
                Array.isArray(curVal) ? (curVal as string[]).map(String) : [],
              );
              const selected = selectedSet.has(oid);
              return (
                <button
                  key={oid}
                  type="button"
                  onClick={() => {
                    const next = selected
                      ? Array.from(selectedSet).filter((x) => x !== oid)
                      : [...Array.from(selectedSet), oid];
                    setAnswer(sid, next);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-[14px] border-[2.5px] px-3.5 py-3 text-left transition-all cursor-pointer",
                    selected
                      ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] text-xs font-black",
                      selected
                        ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                        : "bg-[var(--surface)] text-[var(--ink)]",
                    )}
                  >
                    {selected ? <Check className="h-4 w-4" strokeWidth={3} /> : hurufOpsi(oi)}
                  </span>
                  <span className="flex-1 whitespace-pre-wrap break-words text-sm font-bold leading-snug">
                    {o.teks}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {s.tipe === "bs" && (() => {
          const ops =
            Array.isArray(s.opsi) && s.opsi.length >= 2
              ? s.opsi
              : [
                  { id: "benar", teks: "Benar" },
                  { id: "salah", teks: "Salah" },
                ];
          const lblBenar = ops.find((x) => x.id === "benar")?.teks || ops[0]?.teks || "Benar";
          const lblSalah = ops.find((x) => x.id === "salah")?.teks || ops[1]?.teks || "Salah";
          const v = String(curVal || "").toLowerCase();
          return (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAnswer(sid, "benar")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-[16px] border-[2.5px] p-4 text-sm font-black transition-all cursor-pointer",
                  v === "benar"
                    ? "border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] shadow-[3px_3px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                )}
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>{lblBenar}</span>
              </button>
              <button
                type="button"
                onClick={() => setAnswer(sid, "salah")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-[16px] border-[2.5px] p-4 text-sm font-black transition-all cursor-pointer",
                  v === "salah"
                    ? "border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[3px_3px_0_var(--sh)]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                )}
              >
                <XCircle className="h-5 w-5" />
                <span>{lblSalah}</span>
              </button>
            </div>
          );
        })()}

        {s.tipe === "isian" && (
          <Input
            type="text"
            maxLength={500}
            value={typeof curVal === "string" ? curVal : ""}
            placeholder={
              (!Array.isArray(s.opsi) && (s.opsi as { placeholder?: string })?.placeholder) ||
              "Ketik jawaban singkat di sini..."
            }
            onChange={(e) => setAnswer(sid, e.target.value)}
            className="h-11 text-sm font-bold"
          />
        )}

        {s.tipe === "essay" && (() => {
          const valStr = typeof curVal === "string" ? curVal : "";
          return (
            <div className="space-y-1.5">
              <Textarea
                rows={5}
                maxLength={8000}
                value={valStr}
                placeholder={
                  (!Array.isArray(s.opsi) && (s.opsi as { placeholder?: string })?.placeholder) ||
                  "Tulis uraian jawaban secara jelas dan lengkap..."
                }
                onChange={(e) => setAnswer(sid, e.target.value)}
                className="text-sm font-semibold leading-relaxed"
              />
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--gray)]">
                <span>Dinilai manual oleh pembuat quiz</span>
                <span className="tabular">{valStr.length} / 8000</span>
              </div>
            </div>
          );
        })()}

        {s.tipe === "skala" && (() => {
          const o = (s.opsi && !Array.isArray(s.opsi) ? s.opsi : {}) as Partial<QuizSkalaOpsi>;
          const min = Math.max(0, Number(o.min ?? 1) || 1);
          const max = Math.min(10, Math.max(min + 1, Number(o.max ?? 5) || 5));
          const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
          return (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {nums.map((n) => {
                  const sel = String(curVal ?? "") === String(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setAnswer(sid, String(n))}
                      className={cn(
                        "flex h-12 min-w-[46px] flex-1 items-center justify-center rounded-[13px] border-[2.5px] text-base font-black transition-all cursor-pointer",
                        sel
                          ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                          : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                      )}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              {(o.min_label || o.max_label) && (
                <div className="flex items-center justify-between text-xs font-bold text-[var(--gray)]">
                  <span>{o.min_label}</span>
                  <span>{o.max_label}</span>
                </div>
              )}
            </div>
          );
        })()}

        {s.tipe === "matching" && (() => {
          const m = (s.opsi && !Array.isArray(s.opsi)
            ? s.opsi
            : { kiri: [], kanan: [] }) as QuizMatchingOpsi;
          const pairMap: Record<string, string> =
            curVal && typeof curVal === "object" && !Array.isArray(curVal)
              ? (curVal as Record<string, string>)
              : {};
          const rightOptions = [
            { value: "", label: "— Pilih pasangan —" },
            ...(m.kanan || []).map((r, ri) => ({
              value: String(r.id),
              label: `${hurufOpsi(ri)}. ${r.teks}`,
            })),
          ];
          return (
            <div className="space-y-2.5">
              {(m.kiri || []).map((l, li) => (
                <div
                  key={l.id}
                  className="grid grid-cols-1 gap-2 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3 sm:grid-cols-[1fr_minmax(190px,260px)] sm:items-center"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-xs font-black text-[var(--on-yellow)]">
                      {li + 1}
                    </span>
                    <span className="text-sm font-bold text-[var(--ink)] break-words">
                      {l.teks}
                    </span>
                  </div>
                  <OsisDropdown
                    value={String(pairMap[l.id] || "")}
                    onChange={(v) =>
                      setAnswer(sid, { ...pairMap, [l.id]: v })
                    }
                    options={rightOptions}
                    searchable={false}
                    size="sm"
                    placeholder="— Pilih pasangan —"
                  />
                </div>
              ))}
            </div>
          );
        })()}

        {s.tipe === "ordering" && (() => {
          const ops = Array.isArray(s.opsi) ? s.opsi : [];
          const byId = new Map(ops.map((o) => [String(o.id), o]));
          const order: string[] = Array.isArray(curVal)
            ? (curVal as string[]).map(String)
            : ops.map((o) => String(o.id));
          return (
            <div className="space-y-2">
              {order.map((oid, oi) => {
                const item = byId.get(oid);
                if (!item) return null;
                return (
                  <div
                    key={oid}
                    className="flex items-center gap-2.5 rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] px-3 py-2.5 shadow-[2px_2px_0_var(--sh)]"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border-2 border-[var(--bd)] bg-[var(--inv-bg)] text-xs font-black text-[var(--yellow)]">
                      {oi + 1}
                    </span>
                    <span className="flex-1 text-sm font-bold text-[var(--ink)] break-words">
                      {item.teks}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        disabled={oi === 0}
                        onClick={() => moveOrderingItem(sid, oi, -1)}
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        disabled={oi === order.length - 1}
                        onClick={() => moveOrderingItem(sid, oi, 1)}
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Instant Feedback (Mode Kuis / Preview) */}
        {allowInstantCheck && s.tipe !== "essay" && s.tipe !== "bobot" && s.kunci && (
          <div className="space-y-2 pt-1">
            {!isChecked ? (
              <Button
                type="button"
                variant="yellow"
                size="sm"
                disabled={!isSoalTerjawab(s, curVal)}
                onClick={() => setCheckedMap((p) => ({ ...p, [sid]: true }))}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Cek Jawaban</span>
              </Button>
            ) : (
              fb && (
                <div
                  className={cn(
                    "rounded-[14px] border-2 border-[var(--bd)] p-3 text-xs font-bold space-y-1",
                    fb.benar
                      ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                      : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                  )}
                >
                  <div className="flex items-center gap-1.5 font-black">
                    {fb.benar ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    <span>
                      {fb.benar
                        ? `Benar! (+${fmtAngka(fb.poin)} poin)`
                        : `Belum tepat (${fmtAngka(fb.poin)} / ${fmtAngka(fb.maks)} poin)`}
                    </span>
                  </div>
                  {!fb.benar && formatKunciTeks(s) && (
                    <div className="text-[var(--ink)]">
                      Kunci: <b>{formatKunciTeks(s)}</b>
                    </div>
                  )}
                  {s.pembahasan && (
                    <div className="flex items-start gap-1.5 pt-0.5 text-[var(--ink)]">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
                      <span className="whitespace-pre-wrap">{s.pembahasan}</span>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {previewMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-4 py-2.5 text-xs font-black text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-4 w-4" />
            MODE PRATINJAU — Simulasi tampilan peserta (jawaban tidak disimpan ke database)
          </span>
          <Button type="button" variant="dark" size="sm" onClick={onBack}>
            Tutup Pratinjau
          </Button>
        </div>
      )}

      {/* Sticky Topbar */}
      <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-[18px] border-[3px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[4px_4px_0_var(--sh)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{backLabel}</span>
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-sm sm:text-base font-black text-[var(--ink)]">
              {tes.judul}
            </h2>
            <p className="text-[11px] font-bold text-[var(--gray)]">
              {dijawabCount} / {soalList.length} terjawab ({pct}%)
              {raguCount > 0 ? ` · ${raguCount} ragu` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layout Switcher */}
          <div className="inline-flex rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-0.5">
            <button
              type="button"
              onClick={() => setLayout("focus")}
              className={cn(
                "inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11px] font-black transition-colors cursor-pointer",
                layout === "focus"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
              title="1 soal per layar"
            >
              <SquareStack className="h-3 w-3" />
              <span className="hidden sm:inline">Fokus</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout("list")}
              className={cn(
                "inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11px] font-black transition-colors cursor-pointer",
                layout === "list"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
                  : "text-[var(--gray)] hover:text-[var(--ink)]",
              )}
              title="Tampilkan semua soal"
            >
              <LayoutList className="h-3 w-3" />
              <span className="hidden sm:inline">Semua</span>
            </button>
          </div>

          {cfg.anti_cheat && !previewMode && (
            <Badge
              variant={tabSwitchCount > 0 ? "default" : "outline"}
              title="Pantauan anti-cheat aktif"
            >
              <ShieldAlert className="h-3 w-3" />
              <span>Tab: {tabSwitchCount}</span>
            </Badge>
          )}

          <Badge variant="secondary" className="font-mono">
            <Timer className="h-3 w-3" />
            <span>{fmtClock(elapsedSec)}</span>
          </Badge>

          {sisaSec !== null && (
            <Badge
              variant={sisaSec <= 60 ? "default" : "yellow"}
              className={cn("font-mono", sisaSec <= 60 && "animate-pulse")}
            >
              <Clock className="h-3 w-3" />
              <span>Sisa {fmtClock(sisaSec)}</span>
            </Badge>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_290px] lg:items-start">
        <div className="space-y-4 min-w-0">
          {layout === "focus" ? (
            <>
              {soalList[idx] && renderQuestionBody(soalList[idx], idx)}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-4 py-3 shadow-[3px_3px_0_var(--sh)]">
                <Button
                  type="button"
                  variant="outline"
                  disabled={idx <= 0}
                  onClick={() => setIdx((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Sebelumnya</span>
                </Button>

                <span className="hidden sm:inline text-[11px] font-bold text-[var(--gray)]">
                  Shortcut: <b>←/→</b> pindah · <b>1–9</b> pilih · <b>F</b> ragu
                </span>

                {idx >= soalList.length - 1 ? (
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={handleRequestSubmit}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>{previewMode ? "Selesai Pratinjau" : "Kumpulkan"}</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => setIdx((i) => Math.min(soalList.length - 1, i + 1))}
                  >
                    <span>Berikutnya</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              {soalList.map((s, qIdx) => renderQuestionBody(s, qIdx))}
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="lg"
                  disabled={submitting}
                  onClick={handleRequestSubmit}
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {previewMode ? "Selesai Pratinjau" : "Kumpulkan Semua Jawaban"}
                  </span>
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Navigation Sidebar */}
        <aside className="rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--sh)] space-y-4 lg:sticky lg:top-20">
          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-black">
              <span className="text-[var(--gray)]">Progres</span>
              <span className="tabular text-[var(--ink)]">
                {dijawabCount}/{soalList.length} ({pct}%)
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  dijawabCount === soalList.length
                    ? "bg-[var(--green)]"
                    : "bg-[var(--yellow)]",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Grid Nomor Soal */}
          <div className="grid grid-cols-5 gap-1.5 max-h-[280px] overflow-y-auto pr-0.5">
            {soalList.map((s, i) => {
              const sid = String(s.id ?? i);
              const answered = isSoalTerjawab(s, answers[sid]);
              const isR = Boolean(ragu[sid]);
              const active = layout === "focus" && i === idx;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => {
                    if (layout === "focus") {
                      setIdx(i);
                    } else {
                      document
                        .getElementById(`quiz-soal-card-${i}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }
                  }}
                  className={cn(
                    "relative flex h-9 items-center justify-center rounded-[10px] border-2 text-xs font-black transition-all cursor-pointer",
                    active
                      ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
                      : isR
                        ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]"
                        : answered
                          ? "border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                          : "border-[var(--line)] bg-[var(--paper)] text-[var(--gray)] hover:border-[var(--bd)] hover:text-[var(--ink)]",
                  )}
                  title={`Soal #${i + 1}`}
                >
                  {i + 1}
                  {answered && (
                    <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--bd)] bg-[var(--green)] text-[8px] text-white">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-bold text-[var(--gray)]">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-3 w-3 rounded border border-[var(--bd)] bg-[var(--paper)]" />
              Kosong
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-3 w-3 rounded border border-[var(--bd)] bg-[var(--tone-green-bg)]" />
              Terjawab
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-3 w-3 rounded border border-[var(--bd)] bg-[var(--yellow)]" />
              Ragu-ragu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-3 w-3 rounded border border-[var(--bd)] bg-[var(--inv-bg)]" />
              Dibuka
            </span>
          </div>

          {cfg.anti_cheat && !previewMode && (
            <div className="flex items-start gap-2 rounded-[12px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-2.5 text-[11px] font-bold text-[var(--gray)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
              <span>Jangan pindah tab/aplikasi selama mengerjakan.</span>
            </div>
          )}

          <Button
            type="button"
            className="w-full"
            disabled={submitting}
            onClick={handleRequestSubmit}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>{previewMode ? "Selesai Pratinjau" : "Kumpulkan Jawaban"}</span>
          </Button>
        </aside>
      </div>

      {/* Confirm Submit Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Kumpulkan Jawaban?"
        description={confirmText}
        confirmLabel="Ya, Kumpulkan"
        variant="default"
        loading={submitting}
        onConfirm={async () => {
          setConfirmOpen(false);
          await onSubmit({ jawaban: answers, startedAt, tabSwitchCount });
        }}
      />

      {/* Lightbox Media Gambar */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/30 bg-black/60 text-white hover:bg-black cursor-pointer"
            aria-label="Tutup gambar"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Preview media soal"
            className="max-h-[90vh] max-w-[92vw] rounded-[14px] border-2 border-white/20 object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
