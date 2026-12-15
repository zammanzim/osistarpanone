import * as React from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  QrCode,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import type { QuizSummary } from "@/api/quiz";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { buildPublicQuizUrl } from "@/components/quiz/quiz-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface QuizShareDialogProps {
  tes: QuizSummary | null;
  onClose: () => void;
}

export function QuizShareDialog({ tes, onClose }: QuizShareDialogProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState("");
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const shareUrl = React.useMemo(
    () => (tes?.kode_publik ? buildPublicQuizUrl(tes.kode_publik) : ""),
    [tes?.kode_publik],
  );

  React.useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl("");
      return;
    }
    let alive = true;
    QRCode.toDataURL(shareUrl, {
      width: 360,
      margin: 2,
      color: { dark: "#161112", light: "#ffffff" },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl("");
      });
    return () => {
      alive = false;
    };
  }, [shareUrl]);

  async function copyText(val: string, label: string) {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(`${label} berhasil disalin!`);
      if (val === shareUrl) {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 1800);
      }
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  }

  function downloadQr() {
    if (!qrDataUrl || !tes) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `qr-quiz-${(tes.kode_publik || tes.id).toString().toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <OsisDetailDialog
      open={Boolean(tes)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="Bagikan Link Publik Quiz"
      subtitle={tes?.judul}
      icon={Share2}
      iconTone="yellow"
      size="md"
      footer={
        shareUrl ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={downloadQr}
              disabled={!qrDataUrl}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Simpan QR</span>
            </Button>
            <Button asChild size="sm">
              <a href={shareUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Link</span>
              </a>
            </Button>
          </div>
        ) : undefined
      }
    >
      {tes && (
        <div className="space-y-4">
          {tes.status !== "aktif" && (
            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3 text-xs font-bold text-[var(--ink)]">
              Status quiz masih <b>{tes.status.toUpperCase()}</b>. Ubah ke{" "}
              <b>Aktif</b> di menu Edit supaya peserta publik bisa mengerjakan.
            </div>
          )}

          {/* QR Preview */}
          <div className="flex flex-col items-center justify-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-2)] p-4">
            {qrDataUrl ? (
              <div className="rounded-[16px] border-[2.5px] border-[var(--bd)] bg-white p-2.5 shadow-[4px_4px_0_var(--sh)]">
                <img
                  src={qrDataUrl}
                  alt={`QR Quiz ${tes.kode_publik}`}
                  className="h-48 w-48 sm:h-56 sm:w-56 block"
                />
              </div>
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-[16px] border-2 border-dashed border-[var(--line)]">
                <QrCode className="h-10 w-10 text-[var(--gray)]" />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge variant="dark" className="font-mono text-xs px-3 py-1">
                KODE: {tes.kode_publik}
              </Badge>
              {tes.pin_publik && (
                <Badge variant="yellow" className="font-mono text-xs px-3 py-1">
                  <KeyRound className="h-3 w-3" /> PIN: {tes.pin_publik}
                </Badge>
              )}
            </div>
          </div>

          {/* Link Copy Box */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
              Link Akses Peserta (Tanpa Login)
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 truncate rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-2 font-mono text-xs font-bold text-[var(--ink)]">
                {shareUrl}
              </div>
              <Button
                type="button"
                variant="yellow"
                size="sm"
                onClick={() => void copyText(shareUrl, "Link quiz")}
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedUrl ? "Disalin" : "Salin"}</span>
              </Button>
            </div>
          </div>

          {tes.pin_publik && (
            <div className="flex items-center justify-between gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5">
              <div className="text-xs font-bold text-[var(--gray)]">
                Bagikan PIN ini ke peserta saat quiz dimulai:
                <span className="ml-2 font-mono text-sm font-black text-[var(--ink)]">
                  {tes.pin_publik}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void copyText(tes.pin_publik || "", "PIN quiz")}
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Salin PIN</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </OsisDetailDialog>
  );
}
