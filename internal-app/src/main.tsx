import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initPwaUpdater } from "./components/layout/PwaUpdateNotice";
import { captureApkMetaFromLocation } from "./lib/apk-update";
import { captureMigrasiHandoffFromLocation } from "./lib/migrasi-handoff";
import { captureFcmTokenFromLocation } from "./lib/push-api";
import "./index.css";
import App from "./App";

// Tangkap token FCM native, versi APK & handoff migrasi sebelum router berjalan
captureFcmTokenFromLocation();
captureApkMetaFromLocation();
captureMigrasiHandoffFromLocation();

// Daftarkan SW mode prompt (munculkan kotak update kanan atas, tanpa auto-reload paksa)
initPwaUpdater();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
