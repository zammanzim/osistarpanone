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

export function initPwaUpdater(): void {
  if (initialized) return;
  initialized = true;
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (userRequestedReload) triggerReloadOnce();
  });

  updateSWFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      markUpdateReady();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      swRegistration = registration;
      if (registration.waiting) markUpdateReady();
      const checkUpdate = () => {
        if (navigator.onLine) void registration.update().catch(() => {});
      };
      window.setInterval(checkUpdate, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          window.setTimeout(checkUpdate, 2500);
        }
      });
    },
  });
}

async function applyPwaUpdate(): Promise<void> {
  await Promise.race([
    supabase.auth.getSession().catch(() => {}),
    new Promise((r) => window.setTimeout(r, 2500)),
  ]);
  userRequestedReload = true;
  if (swRegistration?.waiting) {
    try {
      swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
    } catch {
      // ignore
    }
  } else if (updateSWFn) {
    try {
      await updateSWFn(false);
    } catch {
      // ignore
    }
  } else {
    triggerReloadOnce();
    return;
  }
  window.setTimeout(triggerReloadOnce, 1800);
}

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
      className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] right-3 sm:top-4 sm:right-4 z-[9999] w-[min(calc(100vw-24px),288px)] rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--white)] p-3 text-[var(--ink)] shadow-[5px_5px_0_var(--sh)]"
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border-2 border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]">
          <Sparkles className="h-4 w-4" strokeWidth={2.5} />
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-black leading-snug text-[var(--ink)]">
          Ada update baru nih, refresh situsnya!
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
        className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 py-1.5 text-xs font-black text-[var(--on-yellow)] shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer"
      >
        {refreshing ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Memperbarui...</span>
          </>
        ) : (
          <>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </>
        )}
      </button>
    </div>
  );
}
