import * as React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getFoto, isVideoPath } from "@/lib/r2";

export interface LightboxSlide {
  src: string;
  judul?: string;
  caption?: string;
  oleh?: string;
  isVideo?: boolean;
  onCaptionSave?: (nextCaption: string) => void | Promise<void>;
}

interface LightboxModalProps {
  slides: LightboxSlide[];
  initialIndex: number;
  onClose: () => void;
}

const SWIPE_HINT_KEY = "fotoSwipeHintOff";

export function LightboxModal({ slides, initialIndex, onClose }: LightboxModalProps) {
  const { isOsis } = useAuth();
  const [idx, setIdx] = React.useState(() =>
    Math.max(0, Math.min(slides.length - 1, initialIndex)),
  );
  const [showHint, setShowHint] = React.useState(() => {
    try {
      return slides.length > 1 && localStorage.getItem(SWIPE_HINT_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const [imgLoaded, setImgLoaded] = React.useState(false);

  const captionRef = React.useRef<HTMLSpanElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const swipeRef = React.useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const current = slides[idx];
  const canEditCaption = Boolean(current?.onCaptionSave && isOsis);

  const flushCaption = React.useCallback(() => {
    if (!canEditCaption || !captionRef.current || !current?.onCaptionSave) return;
    const next = (captionRef.current.textContent || "").trim();
    if (next !== (current.caption || "").trim()) {
      void current.onCaptionSave(next);
    }
  }, [canEditCaption, current]);

  const go = React.useCallback(
    (delta: number) => {
      if (slides.length <= 1) return;
      flushCaption();
      setImgLoaded(false);
      setIdx((prev) => (prev + delta + slides.length) % slides.length);
    },
    [slides.length, flushCaption],
  );

  const handleClose = React.useCallback(() => {
    flushCaption();
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // ignore
      }
    }
    onClose();
  }, [flushCaption, onClose]);

  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
      } else if (e.key === "ArrowLeft") {
        if ((e.target as HTMLElement | null)?.isContentEditable) return;
        e.preventDefault();
        go(-1);
      } else if (e.key === "ArrowRight") {
        if ((e.target as HTMLElement | null)?.isContentEditable) return;
        e.preventDefault();
        go(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [handleClose, go]);

  // Auto-play video (coba dengan suara dulu, fallback muted)
  React.useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
    });
  }, [idx]);

  if (!current) return null;

  const resolvedSrc = getFoto(current.src);
  const isVid = current.isVideo ?? isVideoPath(current.src);
  const judul = current.judul || "Dokumentasi";
  const caption = current.caption || "";

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (slides.length <= 1) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest("button, a, input, textarea, [contenteditable='true'], .foto-hint, .foto-caption, video")) {
      return;
    }
    swipeRef.current = { x: e.clientX, y: e.clientY, active: true };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeRef.current.active) return;
    swipeRef.current.active = false;
    const dx = e.clientX - swipeRef.current.x;
    const dy = e.clientY - swipeRef.current.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      go(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div className="struktur-modal foto-modal open">
      <div className="struktur-modal-bg" onClick={handleClose} />
      <div className="struktur-modal-box foto-only">
        <div className="struktur-head">
          <h4>
            {judul}
            {slides.length > 1 ? ` (${idx + 1}/${slides.length})` : ""}
          </h4>
          <div className="struktur-head-btns">
            {slides.length > 1 && (
              <>
                <button
                  className="struktur-nav"
                  type="button"
                  onClick={() => go(-1)}
                  title="Sebelumnya"
                  aria-label="Foto sebelumnya"
                >
                  <i className="fa-solid fa-chevron-left" />
                </button>
                <button
                  className="struktur-nav"
                  type="button"
                  onClick={() => go(1)}
                  title="Berikutnya"
                  aria-label="Foto berikutnya"
                >
                  <i className="fa-solid fa-chevron-right" />
                </button>
              </>
            )}
            <button
              className="struktur-close"
              type="button"
              onClick={handleClose}
              aria-label="Tutup"
            >
              &times;
            </button>
          </div>
        </div>

        <div
          className="foto-pop"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          {showHint && (
            <div className="foto-hint" id="fotoSwipeHint">
              <i className="fa-solid fa-arrows-left-right" />
              <span>Geser buat pindah foto</span>
              <button
                type="button"
                id="fotoHintX"
                title="Tutup"
                onClick={() => {
                  setShowHint(false);
                  try {
                    localStorage.setItem(SWIPE_HINT_KEY, "1");
                  } catch {
                    // ignore
                  }
                }}
              >
                &times;
              </button>
            </div>
          )}

          <div className="foto-media" style={{ width: "100%" }}>
            {isVid ? (
              <video
                ref={videoRef}
                key={resolvedSrc}
                src={resolvedSrc}
                controls
                playsInline
                preload="metadata"
              />
            ) : (
              <span
                className={`media-muat media-muat-tinggi${imgLoaded ? " sudah-muat" : ""}`}
                style={{ width: "100%" }}
              >
                <img
                  key={resolvedSrc}
                  src={resolvedSrc}
                  alt={judul}
                  draggable={false}
                  onLoad={() => setImgLoaded(true)}
                  onError={() => setImgLoaded(true)}
                />
                <span className="media-muat-loading" aria-hidden="true">
                  <span className="spinner" />
                </span>
              </span>
            )}
          </div>

          {current.oleh ? (
            <div className="foto-oleh" id="fotoOleh">
              Diupload oleh {current.oleh}
            </div>
          ) : null}

          {(caption || canEditCaption) && (
            <div className="foto-caption">
              <span
                ref={captionRef}
                key={`${idx}-${caption}`}
                className="foto-caption-pill"
                contentEditable={canEditCaption}
                suppressContentEditableWarning
                spellCheck={false}
                onBlur={flushCaption}
              >
                {caption || (canEditCaption ? "Tambah caption..." : "")}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
