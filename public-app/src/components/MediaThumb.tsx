import * as React from "react";
import { getFoto, getThumb, isVideoPath } from "@/lib/r2";

const OFFLINE_THUMB_SVG =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#efe9df"/><path d="M56 46h48v34H56z" fill="none" stroke="#8a7f78" stroke-width="4" stroke-linejoin="round"/><circle cx="71" cy="59" r="4" fill="#8a7f78"/><path d="M60 76l15-13 11 9 8-6 10 10" fill="none" stroke="#8a7f78" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  );

interface MediaThumbProps {
  path: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 1:1 padanan thumbBentoPath() dari db.js:
 * - Coba load thumbnail (-thumb.jpg) dulu agar hemat kuota
 * - Jika gambar gagal load thumb -> fallback ke full URL -> fallback SVG offline
 * - Jika video gagal load thumb -> fallback ke <video preload="metadata">
 * - Tampilkan badge .vid-play untuk video dan spinner .media-muat-loading saat muat
 */
export function MediaThumb({ path, alt = "", className = "", style }: MediaThumbProps) {
  const full = getFoto(path);
  const thumb = path ? getThumb(path) : full;
  const isVid = isVideoPath(full);

  const [loaded, setLoaded] = React.useState(false);
  const [src, setSrc] = React.useState<string>(() => (thumb && thumb !== full ? thumb : full));
  const [fallbackUsed, setFallbackUsed] = React.useState(false);
  const [videoFallback, setVideoFallback] = React.useState(() => isVid && (!thumb || thumb === full));

  React.useEffect(() => {
    const nextFull = getFoto(path);
    const nextThumb = path ? getThumb(path) : nextFull;
    const nextVid = isVideoPath(nextFull);
    setLoaded(false);
    setFallbackUsed(false);
    setVideoFallback(nextVid && (!nextThumb || nextThumb === nextFull));
    setSrc(nextThumb && nextThumb !== nextFull ? nextThumb : nextFull);
  }, [path]);

  // Timeout fallback untuk video metadata agar spinner tidak nyangkut
  React.useEffect(() => {
    if (!videoFallback || loaded) return;
    const t = window.setTimeout(() => setLoaded(true), 3500);
    return () => window.clearTimeout(t);
  }, [videoFallback, loaded]);

  const handleImgError = () => {
    if (isVid) {
      setVideoFallback(true);
      return;
    }
    if (!fallbackUsed && src !== full && navigator.onLine !== false) {
      setFallbackUsed(true);
      setSrc(full);
      return;
    }
    setLoaded(true);
    if (src !== OFFLINE_THUMB_SVG) {
      setSrc(OFFLINE_THUMB_SVG);
    }
  };

  return (
    <span
      className={`media-muat${loaded ? " sudah-muat" : ""}${className ? ` ${className}` : ""}`}
      style={{ display: "block", width: "100%", height: "100%", ...style }}
    >
      {videoFallback ? (
        <video
          src={`${full}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          onLoadedData={() => setLoaded(true)}
          onError={() => setLoaded(true)}
        />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={handleImgError}
        />
      )}
      {isVid && (
        <span className="vid-play" aria-hidden="true">
          <i className="fa-solid fa-play" />
        </span>
      )}
      <span className="media-muat-loading" aria-hidden="true">
        <span className="spinner" />
      </span>
    </span>
  );
}
