import * as React from "react";

const INTRO_KEY = "tarpan_intro_seen";
const INTRO_DURATION_MS = 2000;
const FADE_OUT_MS = 280;
const BOT_UA_RE = /bot|crawl|spider|slurp|lighthouse|pagespeed|googleother|bingpreview/i;

declare global {
  interface Window {
    __TARPAN_BOOT_TS?: number;
  }
}

function shouldShowFirstVisitIntro(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage.getItem(INTRO_KEY) === "1") return false;
  } catch {
    return false;
  }
  if (BOT_UA_RE.test(navigator.userAgent || "")) return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  return true;
}

/**
 * Intro loading 2 detik khusus kunjungan pertama per sesi browser (sessionStorage).
 * Konten halaman tetap dirender di belakangnya sehingga langsung siap saat fade-out.
 */
export function FirstVisitSplash() {
  const [visible, setVisible] = React.useState<boolean>(() => {
    const show = shouldShowFirstVisitIntro();
    if (show) {
      try {
        window.sessionStorage.setItem(INTRO_KEY, "1");
      } catch {
        // Abaikan bila storage dibatasi
      }
    }
    return show;
  });
  const [closing, setClosing] = React.useState(false);
  const [progress, setProgress] = React.useState(8);

  const dismiss = React.useCallback(() => {
    setClosing((prev) => (prev ? prev : true));
  }, []);

  React.useEffect(() => {
    if (!visible) return;

    const now = Date.now();
    const rawStart = typeof window.__TARPAN_BOOT_TS === "number" ? window.__TARPAN_BOOT_TS : now;
    // Pastikan sisa durasi tetap proporsional meski JS lambat dimuat
    const startTs = now - rawStart > INTRO_DURATION_MS - 350 ? now - 250 : rawStart;

    let rafId = 0;
    let done = false;

    const tick = () => {
      const elapsed = Date.now() - startTs;
      const ratio = Math.min(1, Math.max(0, elapsed / INTRO_DURATION_MS));
      // Kurva ease-out kubik halus agar bar terasa responsif
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      setProgress(Math.max(8, Math.round(eased * 100)));

      if (ratio >= 1) {
        done = true;
        setClosing(true);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      if (!done) window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
    };
  }, [visible, dismiss]);

  React.useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(() => setVisible(false), FADE_OUT_MS);
    return () => window.clearTimeout(t);
  }, [closing]);

  if (!visible) return null;

  const statusText =
    progress < 45
      ? "Menyiapkan halaman..."
      : progress < 88
        ? "Memuat konten OSIS..."
        : "Siap dibuka!";

  return (
    <div
      className={`pub-intro${closing ? " is-closing" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Memuat OSIS TARPAN ONE"
      onClick={dismiss}
    >
      <div className="pub-intro-card" onClick={(e) => e.stopPropagation()}>
        <div className="pub-skel-stripe" aria-hidden="true" />
        <div className="pub-intro-body">
          <div className="pub-intro-logo">
            <img src="/logo.png" alt="Logo OSIS TARPAN ONE" width={48} height={48} />
          </div>
          <p className="pub-intro-title">OSIS TARPAN ONE</p>
          <span className="pub-intro-sub">SMK Taruna Harapan 1 Cipatat</span>

          <div className="pub-intro-track" aria-hidden="true">
            <div className="pub-intro-fill" style={{ width: `${progress}%` }} />
          </div>

          <div className="pub-intro-meta">
            <span>{statusText}</span>
            <span className="pub-intro-pct">{progress}%</span>
          </div>
        </div>
      </div>

      <button type="button" className="pub-intro-skip" onClick={dismiss}>
        Lewati
      </button>
    </div>
  );
}
