import { APP_CONFIG } from "./config";
import { isNativeFcmApp } from "./push-api";

const APK_VERSION_CODE_KEY = "osis_apk_version_code";
const APK_DETECTED_KEY = "osis_apk_detected";
const APK_DISMISSED_PREFIX = "osis_apk_dismissed_v";
const TWA_REFERRER_PREFIX = "android-app://id.my.osistarpanone.internal";

/**
 * Tangkap #apk_v=<versionCode> dari LauncherActivity APK Android serta
 * referrer TWA, simpan ke localStorage, lalu bersihkan parameter apk_v dari URL.
 */
export function captureApkMetaFromLocation(): number | null {
  if (typeof window === "undefined") return null;
  try {
    if (document.referrer && document.referrer.startsWith(TWA_REFERRER_PREFIX)) {
      localStorage.setItem(APK_DETECTED_KEY, "1");
    }

    const rawHash = window.location.hash || "";
    if (rawHash && rawHash.includes("apk_v=")) {
      const stripped = rawHash.replace(/^#/, "");
      const parts = stripped.split("&").filter(Boolean);
      let foundCode: number | null = null;
      const rest: string[] = [];

      for (const p of parts) {
        if (p.startsWith("apk_v=")) {
          const parsed = Number.parseInt(
            decodeURIComponent(p.slice("apk_v=".length)).trim(),
            10,
          );
          if (Number.isInteger(parsed) && parsed > 0) {
            foundCode = parsed;
          }
        } else {
          rest.push(p);
        }
      }

      if (foundCode !== null) {
        localStorage.setItem(APK_VERSION_CODE_KEY, String(foundCode));
        localStorage.setItem(APK_DETECTED_KEY, "1");
        const nextHash = rest.length > 0 ? `#${rest.join("&")}` : "";
        const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
        window.history.replaceState(window.history.state, "", nextUrl);
        return foundCode;
      }
    }
  } catch {
    // Abaikan storage/history error
  }
  return getInstalledApkVersionCode();
}

export function getInstalledApkVersionCode(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = (localStorage.getItem(APK_VERSION_CODE_KEY) || "").trim();
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function isRunningInAndroidApk(): boolean {
  if (typeof window === "undefined") return false;
  if (getInstalledApkVersionCode() !== null) return true;
  if (isNativeFcmApp()) return true;
  try {
    if (localStorage.getItem(APK_DETECTED_KEY) === "1") return true;
    if (document.referrer && document.referrer.startsWith(TWA_REFERRER_PREFIX)) {
      return true;
    }
  } catch {
    // Abaikan
  }
  return false;
}

export function hasApkUpdateAvailable(): boolean {
  if (!isRunningInAndroidApk()) return false;
  const installed = getInstalledApkVersionCode();
  // APK pre-v1.2.0 belum mengirim apk_v di hash -> dianggap versi lama (< 5)
  if (installed === null) {
    return APP_CONFIG.APK_LATEST_VERSION_CODE >= 5;
  }
  return installed < APP_CONFIG.APK_LATEST_VERSION_CODE;
}

export function isApkUpdateDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      localStorage.getItem(
        `${APK_DISMISSED_PREFIX}${APP_CONFIG.APK_LATEST_VERSION_CODE}`,
      ) === "1"
    );
  } catch {
    return false;
  }
}

export function dismissApkUpdate(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      `${APK_DISMISSED_PREFIX}${APP_CONFIG.APK_LATEST_VERSION_CODE}`,
      "1",
    );
  } catch {
    // Abaikan
  }
}
