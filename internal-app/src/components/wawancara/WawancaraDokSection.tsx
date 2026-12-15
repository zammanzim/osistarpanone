import * as React from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Film,
  Loader2,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  getDokumentasiUrl,
  type WawancaraDokumentasi,
} from "@/api/wawancara";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { fmtUkuranFile } from "@/components/wawancara/wawancara-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface WawancaraDokSectionProps {
  calonNama: string;
  dokumentasi: WawancaraDokumentasi[];
  editable: boolean;
  onUploadFiles: (files: File[], keterangan: string) => Promise<void>;
  onDeleteDok: (dok: WawancaraDokumentasi) => Promise<void>;
}

export function WawancaraDokSection({
  calonNama,
  dokumentasi,
  editable,
  onUploadFiles,
  onDeleteDok,
}: WawancaraDokSectionProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [keterangan, setKeterangan] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WawancaraDokumentasi | null>(null);

  // Voice Recorder state (MediaRecorder -> audio/webm ke R2)
  const [recording, setRecording] = React.useState(false);
  const [recSeconds, setRecSeconds] = React.useState(0);
  const mediaRecRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const timerRef = React.useRef<number | null>(null);
  const ketRef = React.useRef(keterangan);
  ketRef.current = keterangan;

  React.useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
        try {
          mediaRecRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0 || uploading) return;
    setUploading(true);
    try {
      await onUploadFiles(files, keterangan);
      setKeterangan("");
    } finally {
      setUploading(false);
    }
  }

  async function startRecording() {
    if (uploading || recording) return;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      toast.error("Browser ini tidak mendukung perekam suara langsung.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";
      const recorder = preferred
        ? new MediaRecorder(stream, { mimeType: preferred })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecording(false);
        const rawMime = (recorder.mimeType || "audio/webm").split(";")[0];
        const mime =
          rawMime === "audio/mp4" || rawMime === "audio/mpeg"
            ? rawMime
            : "audio/webm";
        const ext = mime === "audio/mp4" ? "m4a" : mime === "audio/mpeg" ? "mp3" : "webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        if (blob.size < 512) {
          toast.info("Rekaman terlalu singkat, dibatalkan.");
          return;
        }
        const file = new File([blob], `rekaman-${Date.now()}.${ext}`, {
          type: mime,
        });
        setUploading(true);
        try {
          const ket = ketRef.current.trim() || `Rekaman suara (${calonNama})`;
          await onUploadFiles([file], ket);
          setKeterangan("");
        } finally {
          setUploading(false);
        }
      };

      mediaRecRef.current = recorder;
      setRecSeconds(0);
      setRecording(true);
      recorder.start();
      timerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Tidak bisa akses mikrofon: ${err.message}`
          : "Izin mikrofon ditolak.",
      );
    }
  }

  function stopRecording() {
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      mediaRecRef.current.stop();
    }
  }

  const activeItem =
    lightboxIdx != null && dokumentasi[lightboxIdx] ? dokumentasi[lightboxIdx] : null;

  const fmtRec = `${String(Math.floor(recSeconds / 60)).padStart(2, "0")}:${String(recSeconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-3.5">
      {editable && (
        <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-3.5 space-y-3">
          <div className="space-y-1">
            <Label htmlFor="ww-dok-ket">Keterangan Dokumentasi (opsional)</Label>
            <Input
              id="ww-dok-ket"
              maxLength={300}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="cth: Sesi tanya jawab / Rekaman wawancara..."
              disabled={uploading}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={uploading || recording}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? "Mengupload..." : "Upload Foto / Video / Audio"}</span>
            </Button>

            {recording ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={stopRecording}
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span className="tabular">Stop & Simpan ({fmtRec})</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="yellow"
                size="sm"
                disabled={uploading}
                onClick={() => void startRecording()}
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Rekam Suara</span>
              </Button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/webm"
              multiple
              hidden
              onChange={(e) => void handleFileChange(e)}
            />
          </div>
        </div>
      )}

      {dokumentasi.length === 0 ? (
        <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-6 text-center text-xs font-bold text-[var(--gray)]">
          Belum ada foto, video, atau rekaman suara untuk sesi ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {dokumentasi.map((d, idx) => {
            const url = getDokumentasiUrl(d.file_path);
            const isVid = d.file_type === "video";
            const isAud = d.file_type === "audio";
            const defaultLbl = isAud ? "Rekaman Suara" : isVid ? "Video" : "Foto";
            return (
              <div
                key={d.id}
                className="group relative overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] shadow-[3px_3px_0_var(--sh)] flex flex-col"
              >
                {isAud ? (
                  <div className="flex flex-col items-center justify-center gap-2 bg-[var(--paper-2)] p-4 min-h-[120px]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
                      <Mic className="h-5 w-5" />
                    </div>
                    <audio src={url} controls preload="metadata" className="w-full h-9" />
                  </div>
                ) : isVid ? (
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="relative block h-36 w-full bg-black overflow-hidden cursor-pointer"
                  >
                    <video
                      src={url}
                      preload="metadata"
                      playsInline
                      muted
                      className="h-full w-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                    />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-black/65 text-white shadow-lg">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </span>
                    <Badge
                      variant="dark"
                      className="absolute left-2 top-2 text-[10px]"
                    >
                      <Film className="h-2.5 w-2.5" /> Video
                    </Badge>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="relative block h-36 w-full bg-[var(--paper-2)] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={url}
                      alt={d.keterangan || "Dokumentasi wawancara"}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <Badge
                      variant="dark"
                      className="absolute left-2 top-2 text-[10px]"
                    >
                      <Camera className="h-2.5 w-2.5" /> Foto
                    </Badge>
                  </button>
                )}

                <div className="flex items-start justify-between gap-2 p-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-black text-[var(--ink)]">
                      {d.keterangan || defaultLbl}
                    </div>
                    <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                      {[fmtUkuranFile(d.ukuran_bytes), d.pengunggah]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  {editable && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setDeleteTarget(d)}
                      title="Hapus dokumentasi"
                      className="shrink-0 text-[var(--red)] hover:bg-[var(--tone-red-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal via OsisDetailDialog */}
      <OsisDetailDialog
        open={Boolean(activeItem)}
        onOpenChange={(o) => {
          if (!o) setLightboxIdx(null);
        }}
        title={activeItem?.keterangan || `Dokumentasi · ${calonNama}`}
        subtitle={
          activeItem
            ? [
                `${(lightboxIdx ?? 0) + 1} / ${dokumentasi.length}`,
                fmtUkuranFile(activeItem.ukuran_bytes),
                activeItem.pengunggah ? `oleh ${activeItem.pengunggah}` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : ""
        }
        icon={activeItem?.file_type === "video" ? Film : activeItem?.file_type === "audio" ? Mic : Camera}
        iconTone="yellow"
        size="xl"
        footer={
          dokumentasi.length > 1 ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLightboxIdx((cur) =>
                    cur == null
                      ? 0
                      : (cur - 1 + dokumentasi.length) % dokumentasi.length,
                  )
                }
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLightboxIdx((cur) =>
                    cur == null ? 0 : (cur + 1) % dokumentasi.length,
                  )
                }
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : undefined
        }
      >
        {activeItem && (
          <div className="flex items-center justify-center rounded-[16px] border-2 border-[var(--bd)] bg-black/90 p-2 overflow-hidden">
            {activeItem.file_type === "video" ? (
              <video
                key={activeItem.id}
                src={getDokumentasiUrl(activeItem.file_path)}
                controls
                autoPlay
                playsInline
                className="max-h-[62vh] w-full rounded-[12px]"
              />
            ) : activeItem.file_type === "audio" ? (
              <div className="w-full p-6">
                <audio
                  key={activeItem.id}
                  src={getDokumentasiUrl(activeItem.file_path)}
                  controls
                  autoPlay
                  className="w-full"
                />
              </div>
            ) : (
              <img
                key={activeItem.id}
                src={getDokumentasiUrl(activeItem.file_path)}
                alt={activeItem.keterangan || "Dokumentasi wawancara"}
                className="max-h-[62vh] w-auto max-w-full rounded-[10px] object-contain"
              />
            )}
          </div>
        )}
      </OsisDetailDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title="Hapus Dokumentasi?"
        description="File foto/video/audio ini akan dihapus permanen dari sesi dan penyimpanan R2."
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={() => {
          if (deleteTarget) void onDeleteDok(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
