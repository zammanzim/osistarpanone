import * as React from "react";
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { OsisSheet } from "@/components/osis/OsisSheet";
import {
  downloadQuizImportCsvTemplate,
  parseCsvQuizImport,
  parseJsonQuizImport,
  parseQuickTextImport,
  tipeMeta,
  type BuilderSoalItem,
} from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ImportTab = "text" | "csv" | "json";

const SAMPLE_QUICK_TEXT = `1. Kepanjangan dari OSIS adalah...
Bagian: AD/ART
A. Organisasi Siswa Intra Sekolah
B. Organisasi Sekolah Indonesia Satu
C. Organisasi Siswa Indonesia
D. Organisasi Studi Intra Sekolah
Kunci: A
Poin: 10
Pembahasan: OSIS merupakan singkatan dari Organisasi Siswa Intra Sekolah.

2. Rapat evaluasi wajib memiliki notulensi.
Tipe: bs
Kunci: benar
Poin: 5`;

interface QuizImportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (items: BuilderSoalItem[]) => void;
}

export function QuizImportSheet({
  open,
  onOpenChange,
  onImport,
}: QuizImportSheetProps) {
  const [tab, setTab] = React.useState<ImportTab>("text");
  const [raw, setRaw] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);

  const previewResult = React.useMemo<{
    items: BuilderSoalItem[];
    error: string;
  }>(() => {
    const trimmed = raw.trim();
    if (!trimmed) return { items: [], error: "" };
    try {
      if (tab === "text") return { items: parseQuickTextImport(trimmed), error: "" };
      if (tab === "csv") return { items: parseCsvQuizImport(trimmed), error: "" };
      return { items: parseJsonQuizImport(trimmed), error: "" };
    } catch (err) {
      return {
        items: [],
        error: err instanceof Error ? err.message : "Format tidak valid.",
      };
    }
  }, [raw, tab]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const txt = await f.text();
      setRaw(txt);
      if (f.name.toLowerCase().endsWith(".json")) setTab("json");
      else if (f.name.toLowerCase().endsWith(".csv")) setTab("csv");
    } catch {
      toast.error("Gagal membaca file.");
    }
  }

  function handleApply() {
    if (previewResult.items.length === 0) {
      toast.error("Belum ada soal valid yang terbaca.");
      return;
    }
    onImport(previewResult.items);
    toast.success(`${previewResult.items.length} soal berhasil ditambahkan ke builder!`);
    setRaw("");
    onOpenChange(false);
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Import Soal Massal"
      subtitle="Tempel teks cepat, CSV, atau JSON untuk menambah banyak soal sekaligus."
      icon={Upload}
      iconTone="blue"
      size="wide"
      footer={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            disabled={previewResult.items.length === 0}
            onClick={handleApply}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Tambahkan {previewResult.items.length} Soal</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
            {(
              [
                ["text", "Teks Cepat", FileText],
                ["csv", "CSV", FileSpreadsheet],
                ["json", "JSON", FileCode2],
              ] as const
            ).map(([k, lbl, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-xs font-black transition-colors cursor-pointer",
                  tab === k
                    ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                    : "text-[var(--gray)] hover:text-[var(--ink)]",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{lbl}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === "text" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRaw(SAMPLE_QUICK_TEXT)}
              >
                Isi Contoh
              </Button>
            )}
            {tab === "csv" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadQuizImportCsvTemplate}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Template CSV</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Pilih File</span>
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv,.json"
              className="hidden"
              onChange={(e) => void handleFileSelect(e)}
            />
          </div>
        </div>

        {/* Guide Box */}
        <div className="rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-3 text-xs font-semibold leading-relaxed text-[var(--gray)]">
          {tab === "text" ? (
            <>
              Pisahkan tiap soal dengan <b>1 baris kosong</b>. Pakai{" "}
              <code>A.</code>–<code>D.</code> untuk pilihan (tulis{" "}
              <code>Kunci: A</code> atau tanda <code>*</code> di akhir opsi
              benar), <code>Kunci: A,C</code> untuk Pilih &gt;1,{" "}
              <code>Tipe: bs</code>, <code>Kunci: kata1|kata2</code> untuk
              isian, atau tanpa kunci untuk essay. Opsional:{" "}
              <code>Bagian: ...</code>, <code>Poin: 10</code>,{" "}
              <code>Pembahasan: ...</code>.
            </>
          ) : tab === "csv" ? (
            <>
              Kolom header CSV:{" "}
              <code>
                tipe, bagian, pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d,
                kunci, poin, pembahasan
              </code>
              . Klik <b>Template CSV</b> untuk unduh contoh siap pakai di Excel.
            </>
          ) : (
            <>
              Tempel array JSON objek soal (format{" "}
              <code>
                [{"{"}"tipe":"pg","pertanyaan":"...","opsi":[...],"kunci":
                {"{"}...{"}"},"poin":10{"}"}]
              </code>
              ) atau objek dengan field <code>soal</code>.
            </>
          )}
        </div>

        <Textarea
          rows={10}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={
            tab === "text"
              ? "Tempel soal berformat teks cepat di sini..."
              : tab === "csv"
                ? "Tempel isi CSV atau klik Pilih File..."
                : "Tempel JSON soal atau klik Pilih File..."
          }
          className="font-mono text-xs leading-relaxed"
        />

        {/* Preview */}
        {previewResult.error ? (
          <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] p-3 text-xs font-bold text-[var(--tone-red-fg)]">
            Error parsing: {previewResult.error}
          </div>
        ) : previewResult.items.length > 0 ? (
          <div className="space-y-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)]/40 p-3">
            <div className="text-xs font-black text-[var(--tone-green-fg)]">
              Terbaca {previewResult.items.length} soal siap diimport:
            </div>
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {previewResult.items.slice(0, 10).map((s, i) => (
                <div
                  key={s.key}
                  className="flex items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                >
                  <Badge variant="dark">#{i + 1}</Badge>
                  <Badge variant="outline">{tipeMeta(s.tipe).shortLabel}</Badge>
                  <span className="truncate font-bold text-[var(--ink)]">
                    {s.pertanyaan}
                  </span>
                  <span className="ml-auto shrink-0 font-black text-[var(--gray)]">
                    {s.poin}p
                  </span>
                </div>
              ))}
              {previewResult.items.length > 10 && (
                <div className="text-[11px] font-bold text-[var(--gray)]">
                  ...dan {previewResult.items.length - 10} soal lainnya.
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </OsisSheet>
  );
}
