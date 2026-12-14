import * as React from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { registerSW } from "virtual:pwa-register";
import { supabase } from "@/lib/supabase";

type Listener = (ready: boolean) => void;

let updateReady = false;
let initialized = false;
let userRequestedReload = false;
let reloaded = false;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;
const listeners = new Set<Listener>();

function markUpdateReady() {
  if (updateReady) return;
  updateReady = true;
  listeners.forEach((fn) => fn(true));
}

function triggerReloadOnce() {
  if (reloaded) return;
  reloaded = true;
  window.location.reload();
}

/**
 * Daftarkan Service Worker mode prompt (tanpa auto-reload paksa).
 * Saat versi baru tersedia, munculkan kotak update persisten di pojok kanan atas.
 */
export function initPwaUpdater(): void {
  if (initialized) return;
  initialized = true;

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Hanya reload bila user memang mengklik tombol Refresh
    if (userRequestedReload) {
      triggerReloadOnce();
    }
  });

  updateSWFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      markUpdateReady();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      swRegistration = registration;

      if (registration.waiting) {
        markUpdateReady();
      }

      let visTimer: number | null = null;
      const checkUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      };

      window.setInterval(checkUpdate, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (visTimer !== null) {
          window.clearTimeout(visTimer);
          visTimer = null;
        }
        if (document.visibilityState === "visible") {
          // Beri jeda 2.5 detik agar refresh token pasca-background rampung lebih dulu
          visTimer = window.setTimeout(() => {
            visTimer = null;
            checkUpdate();
          }, 2500);
        }
      });
    },
  });
}

async function applyPwaUpdate(): Promise<void> {
  // Pastikan antrean refresh token Supabase selesai dulu sebelum reload halaman
  await Promise.race([
    supabase.auth.getSession().catch(() => {}),
    new Promise((r) => window.setTimeout(r, 2500)),
  ]);

  userRequestedReload = true;

  const hasWaiting = Boolean(swRegistration?.waiting);
  if (hasWaiting) {
    try {
      swRegistration?.waiting?.postMessage({ type: "SKIP_WAITING" });
    } catch {
      // Abaikan jika gagal kirim pesan langsung
    }
  } else if (updateSWFn) {
    try {
      await updateSWFn(false);
    } catch {
      // Tetap lanjutkan reload via fallback timer
    }
  }

  if (!hasWaiting && !updateSWFn) {
    triggerReloadOnce();
    return;
  }

  // Fallback jika browser tidak memicu controllerchange dalam 1.8 detik
  window.setTimeout(() => {
    triggerReloadOnce();
  }, 1800);
}

/**
 * Kotak melayang persisten di pojok kanan atas saat update aplikasi siap.
 * Sengaja tanpa tombol "Nanti" dan tanpa tombol tutup (X).
 */
export function PwaUpdateNotice() {
  const [ready, setReady] = React.useState(updateReady);
  const [refreshing, setRefreshing] = React.useState(false);

  React.useEffect(() => {
    if (updateReady) setReady(true);
    const onChange: Listener = (next) => setReady(next);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  if (!ready) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="osis-view-enter fixed top-[calc(env(safe-area-inset-top,0px)+12px)] right-3 sm:top-4 sm:right-4 z-[140] w-[min(calc(100vw-24px),288px)] rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3 text-[var(--ink)] shadow-[5px_5px_0_var(--sh)] print:hidden"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]">
          <Sparkles className="h-4 w-4" strokeWidth={2.5} />
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-black leading-snug text-[var(--ink)]">
          Ada update baru nih, refresh aplikasinya!
        </p>
      </div>

      <button
        type="button"
        disabled={refreshing}
        onClick={() => {
          if (refreshing) return;
          setRefreshing(true);
          void applyPwaUpdate();
        }}
        className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 py-1.5 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none disabled:opacity-70 cursor-pointer"
      >
        {refreshing ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.6} />
            <span>Memperbarui...</span>
          </>
        ) : (
          <>
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={2.6} />
            <span>Refresh</span>
          </>
        )}
      </button>
    </div>
  );
}
