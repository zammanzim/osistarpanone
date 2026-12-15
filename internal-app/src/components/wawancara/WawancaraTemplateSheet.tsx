import * as React from "react";
import { FilePenLine, Loader2, RotateCcw, Save } from "lucide-react";
import {
  TPL_GAGAL_DEFAULT,
  TPL_LANJUT_DEFAULT,
  type WawancaraTemplates,
} from "@/api/wawancara";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface WawancaraTemplateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: WawancaraTemplates;
  saving: boolean;
  onSave: (tplLanjut: string, tplGagal: string) => Promise<void>;
}

export function WawancaraTemplateSheet({
  open,
  onOpenChange,
  templates,
  saving,
  onSave,
}: WawancaraTemplateSheetProps) {
  const [lanjut, setLanjut] = React.useState(templates.lanjut);
  const [gagal, setGagal] = React.useState(templates.gagal);

  React.useEffect(() => {
    if (!open) return;
    setLanjut(templates.lanjut);
    setGagal(templates.gagal);
  }, [open, templates]);

  async function handleSave() {
    if (saving) return;
    await onSave(lanjut, gagal);
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Template Surat Hasil Wawancara"
      subtitle="Dipakai di halaman internal maupun halaman pengumuman publik osistarpanone.my.id/hasil-wawancara."
      icon={FilePenLine}
      iconTone="yellow"
      size="wide"
      onSubmitShortcut={() => void handleSave()}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setLanjut(TPL_LANJUT_DEFAULT);
              setGagal(TPL_GAGAL_DEFAULT);
            }}
            disabled={saving}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Default</span>
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Simpan Template</span>
            </Button>
          </div>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-xs font-bold text-[var(--gray)]">
          Placeholder otomatis: <code className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 text-[var(--ink)]">{`{tanggal}`}</code> (tanggal wawancara calon) dan{" "}
          <code className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 text-[var(--ink)]">{`{kakasuh}`}</code> (daftar kakak asuh). Baris yang hanya berisi <b>LANJUT</b> atau <b>GAGAL</b> otomatis jadi stempel menonjol.
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="ww-tpl-lanjut">Pesan Hasil LANJUT</Label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => setLanjut((v) => `${v} {tanggal}`)}
              >
                + {`{tanggal}`}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => setLanjut((v) => `${v} {kakasuh}`)}
              >
                + {`{kakasuh}`}
              </Button>
            </div>
          </div>
          <Textarea
            id="ww-tpl-lanjut"
            rows={7}
            maxLength={4000}
            value={lanjut}
            onChange={(e) => setLanjut(e.target.value)}
            className="font-semibold text-xs sm:text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="ww-tpl-gagal">Pesan Hasil GAGAL</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px]"
              onClick={() => setGagal((v) => `${v} {tanggal}`)}
            >
              + {`{tanggal}`}
            </Button>
          </div>
          <Textarea
            id="ww-tpl-gagal"
            rows={7}
            maxLength={4000}
            value={gagal}
            onChange={(e) => setGagal(e.target.value)}
            className="font-semibold text-xs sm:text-sm"
          />
        </div>
      </div>
    </OsisSheet>
  );
}
