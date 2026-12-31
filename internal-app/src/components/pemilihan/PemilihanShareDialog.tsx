import * as React from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  BarChart3,
} from "lucide-react";
import { toast } from "sonner";
import type { PemilihanSummary } from "@/api/pemilihan";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import {
  buildPublicHasilUrl,
  buildPublicPilihUrl,
} from "@/components/pemilihan/pemilihan-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface PemilihanShareDialogProps {
  event: Pick<PemilihanSummary, "id" | "kode" | "judul" | "status" | "boleh_lihat_hasil"> | null;
  onClose: () => void;
}

export function PemilihanShareDialog({
  event,
  onClose,
}: PemilihanShareDialogProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState("");
  const [copiedKey, setCopiedKey] = React.useState<string>("");

  const pilihUrl = React.useMemo(
    () => (event?.kode ? buildPublicPilihUrl(event.kode) : ""),
    [event?.kode],
  );
  const hasilUrl = React.useMemo(
    () => (event?.kode ? buildPublicHasilUrl(event.kode) : ""),
    [event?.kode],
  );

  React.useEffect(() => {
    if (!pilihUrl) {
      setQrDataUrl("");
      return;
    }
    let alive = true;
    QRCode.toDataURL(pilihUrl, {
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
  }, [pilihUrl]);

  async function copyText(val: string, key: string, label: string) {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(`${label} berhasil disalin!`);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  }

  function downloadQr() {
    if (!qrDataUrl || !event) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `qr-pemilihan-${event.kode.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <OsisDetailDialog
      open={Boolean(event)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="Bagikan Link Pemilihan"
      subtitle={event?.judul}
      icon={Share2}
      iconTone="yellow"
      size="md"
      footer={
        pilihUrl ? (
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
              <a href={pilihUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Bilik</span>
              </a>
            </Button>
          </div>
        ) : undefined
      }
    >
      {event && (
        <div className="space-y-4">
          {event.status === "draft" && (
            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] p-3 text-xs font-bold text-[var(--tone-amber-fg)]">
              Event masih berstatus Draft. Ubah status ke <b>Dibuka</b> di Control Room agar link publik bisa diakses pemilih.
            </div>
          )}

          <div className="flex flex-col items-center gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--paper-soft)] p-4">
            {qrDataUrl ? (
              <div className="rounded-[14px] border-[2.5px] border-[var(--bd)] bg-white p-2.5 shadow-[3px_3px_0_var(--sh)]">
                <img
                  src={qrDataUrl}
                  alt={`QR Pemilihan ${event.kode}`}
                  className="h-48 w-48 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-[14px] border-2 border-dashed border-[var(--line)] text-xs font-bold text-[var(--gray)]">
                Memuat QR...
              </div>
            )}
            <Badge className="font-mono text-xs tracking-wider">
              KODE: {event.kode}
            </Badge>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--card)] p-3">
              <div className="mb-1 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                Link Bilik Suara Publik
              </div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-[8px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5 text-xs font-bold">
                  {pilihUrl}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(pilihUrl, "pilih", "Link bilik suara")}
                >
                  {copiedKey === "pilih" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>

            <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--card)] p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Link Hasil Publik
                </span>
                <span className="text-[10.5px] font-extrabold text-[var(--gray)]">
                  {event.boleh_lihat_hasil ? "Terbuka" : "Masih terkunci"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-[8px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5 text-xs font-bold">
                  {hasilUrl}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(hasilUrl, "hasil", "Link hasil publik")}
                >
                  {copiedKey === "hasil" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </OsisDetailDialog>
  );
}
