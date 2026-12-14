import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, RotateCcw, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DASH_QUOTES_MAX_CHARS, saveDashboardQuotes } from "@/api/dashboard";
import { useFormDraft } from "@/hooks/useFormDraft";
import { aktivitasCatat } from "@/lib/aktivitas";
import { makeDraftKey } from "@/lib/form-draft";
import { cn } from "@/lib/utils";
import type { OsisUser } from "@/types/auth";
import { FormDraftBanner } from "@/components/osis/FormDraftBanner";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SANTAI_QUOTES } from "./dashboard-helpers";

export interface DashboardQuotesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeQuotes: readonly string[];
  user: OsisUser | null;
}

export function DashboardQuotesSheet({
  open,
  onOpenChange,
  activeQuotes,
  user,
}: DashboardQuotesSheetProps) {
  const queryClient = useQueryClient();
  const [draftQuotes, setDraftQuotes] = React.useState<string[]>(() => [
    ...activeQuotes,
  ]);
  const [newQuoteInput, setNewQuoteInput] = React.useState("");

  React.useEffect(() => {
    if (!open) {
      setDraftQuotes([...activeQuotes]);
      setNewQuoteInput("");
    }
  }, [open, activeQuotes]);

  const quotesDraftKey = React.useMemo(
    () => makeDraftKey(user?.id, "dashboard-quotes", "edit"),
    [user?.id],
  );

  const quotesDraftData = React.useMemo(
    () => ({ draftQuotes, newQuoteInput }),
    [draftQuotes, newQuoteInput],
  );

  const {
    restored: quotesDraftRestored,
    savedAt: quotesDraftSavedAt,
    clearDraft: clearQuotesDraft,
  } = useFormDraft({
    draftKey: quotesDraftKey,
    active: open,
    data: quotesDraftData,
    onRestoreData: (saved) => {
      if (Array.isArray(saved.draftQuotes)) {
        setDraftQuotes(saved.draftQuotes);
      }
      if (typeof saved.newQuoteInput === "string") {
        setNewQuoteInput(saved.newQuoteInput);
      }
    },
  });

  function handleDiscardQuotesDraft() {
    clearQuotesDraft();
    setDraftQuotes([...activeQuotes]);
    setNewQuoteInput("");
    toast.info("Draft quotes dibuang.");
  }

  const saveQuotesMutation = useMutation({
    mutationFn: (quotes: string[]) =>
      saveDashboardQuotes({ userId: user!.id, quotes }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void aktivitasCatat(
        "ubah_quotes_dashboard",
        "Dashboard",
        `${saved.length} quotes santai`,
        user,
      );
      clearQuotesDraft();
      onOpenChange(false);
      toast.success(
        saved.length > 0
          ? `${saved.length} quotes santai disimpan untuk semua pengurus!`
          : "Quotes custom dikosongkan — kembali pakai quotes bawaan.",
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan quotes.",
      );
    },
  });

  function handleAddDraftQuote() {
    const clean = newQuoteInput.replace(/[\r\n]+/g, " ").trim();
    if (!clean) return;
    setDraftQuotes((prev) => [clean, ...prev]);
    setNewQuoteInput("");
  }

  function handleUpdateDraftQuote(idx: number, val: string) {
    setDraftQuotes((prev) => prev.map((q, i) => (i === idx ? val : q)));
  }

  function handleRemoveDraftQuote(idx: number) {
    setDraftQuotes((prev) => prev.filter((_, i) => i !== idx));
  }

  const draftCleaned = React.useMemo(
    () =>
      draftQuotes
        .map((q) => q.replace(/[\r\n]+/g, " ").trim())
        .filter(Boolean),
    [draftQuotes],
  );
  const draftCharCount = draftCleaned.join("\n").length;
  const draftOverLimit = draftCharCount > DASH_QUOTES_MAX_CHARS;

  function handleSaveQuotes() {
    if (!user?.id || saveQuotesMutation.isPending) return;
    if (draftOverLimit) {
      toast.error(
        `Total karakter terlalu panjang (maks ${DASH_QUOTES_MAX_CHARS.toLocaleString("id-ID")} karakter).`,
      );
      return;
    }
    saveQuotesMutation.mutate(draftCleaned);
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Edit Quotes Santai"
      subtitle="Tampil acak di bawah sapaan Dashboard semua pengurus saat tidak ada agenda hari ini / besok."
      icon={Sparkles}
      iconTone="yellow"
      badge={`${draftCleaned.length} Quotes`}
      badgeTone="info"
      onSubmitShortcut={handleSaveQuotes}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDraftQuotes([...SANTAI_QUOTES])}
            disabled={saveQuotesMutation.isPending}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset Bawaan</span>
          </Button>
          <Button
            type="button"
            onClick={handleSaveQuotes}
            disabled={saveQuotesMutation.isPending || draftOverLimit}
          >
            {saveQuotesMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Simpan Quotes</span>
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormDraftBanner
          visible={quotesDraftRestored}
          savedAt={quotesDraftSavedAt}
          onDiscard={handleDiscardQuotesDraft}
        />

        {/* Tambah quote baru */}
        <div className="flex items-center gap-2">
          <Input
            value={newQuoteInput}
            onChange={(e) => setNewQuoteInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddDraftQuote();
              }
            }}
            placeholder="Tulis quote santai baru lalu tekan Enter..."
            maxLength={220}
          />
          <Button
            type="button"
            variant="yellow"
            onClick={handleAddDraftQuote}
            disabled={!newQuoteInput.trim()}
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah</span>
          </Button>
        </div>

        {/* Meteran karakter batas DB */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
          <span className="text-[var(--gray)]">
            Kosongkan semua &amp; simpan untuk kembali ke quotes bawaan.
          </span>
          <span
            className={cn(
              "tabular font-black",
              draftOverLimit ? "text-[var(--red)]" : "text-[var(--gray)]",
            )}
          >
            {draftCharCount.toLocaleString("id-ID")} /{" "}
            {DASH_QUOTES_MAX_CHARS.toLocaleString("id-ID")} karakter
          </span>
        </div>

        {/* List quotes */}
        {draftQuotes.length === 0 ? (
          <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] px-4 py-6 text-center text-xs font-bold text-[var(--gray)]">
            Belum ada quote di daftar. Tambah di atas atau klik &ldquo;Reset
            Bawaan&rdquo;.
          </div>
        ) : (
          <div className="space-y-2">
            {draftQuotes.map((q, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="tabular w-6 shrink-0 text-center text-[11px] font-black text-[var(--gray)]">
                  {idx + 1}
                </span>
                <Input
                  value={q}
                  onChange={(e) => handleUpdateDraftQuote(idx, e.target.value)}
                  maxLength={220}
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDraftQuote(idx)}
                  title="Hapus quote"
                  aria-label="Hapus quote"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[2px_2px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </OsisSheet>
  );
}
