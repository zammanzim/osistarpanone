import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { captureApkMetaFromLocation } from "./lib/apk-update";
import { captureMigrasiHandoffFromLocation } from "./lib/migrasi-handoff";
import { captureFcmTokenFromLocation } from "./lib/push-api";
import "./index.css";
import App from "./App";

// Tangkap token FCM native, versi APK & handoff migrasi sebelum router berjalan
captureFcmTokenFromLocation();
captureApkMetaFromLocation();
captureMigrasiHandoffFromLocation();

// Auto-update Service Worker untuk PWA & Android TWA (cek update tiap balik foreground / 30 menit)
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  let hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !reloaded) {
      reloaded = true;
      window.location.reload();
    }
    hadController = true;
  });

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      };
      window.setInterval(checkUpdate, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") checkUpdate();
      });
    },
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
