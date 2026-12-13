import type { OsisUser } from "@/types/auth";
import { getDeviceId } from "./aktivitas";
import { APP_CONFIG } from "./config";
import { supabase } from "./supabase";

export type PushSubState = "aktif" | "mati" | "diblokir" | "tak-dukung";

const PUSH_CHANGE_EVENT = "osis-push-change";
const FCM_TOKEN_KEY = "osis_fcm_token";
const FCM_DISABLED_KEY = "osis_fcm_disabled";
const FCM_SYNCED_KEY = "osis_fcm_synced";
const APK_NOTIF_PERM_KEY = "osis_apk_notif_perm";
const NOTIF_PROMPT_SNOOZE_KEY = "osis_notif_prompt_snooze_until";
const FCM_NATIVE_PREFIX = "https://fcm-native.osistarpanone.internal/token/";

function emitPushChange() {
  try {
    window.dispatchEvent(new CustomEvent(PUSH_CHANGE_EVENT));
  } catch {
    // Abaikan
  }
}

/**
 * Tangkap #fcm_token=<token> yang dioper dari LauncherActivity APK Android,
 * simpan ke localStorage, lalu bersihkan dari URL agar tidak bocor ke history.
 */
export function captureFcmTokenFromLocation(): string {
  if (typeof window === "undefined") return "";
  try {
    const rawHash = window.location.hash || "";
    if (
      !rawHash ||
      (!rawHash.includes("fcm_token=") && !rawHash.includes("notif_perm="))
    ) {
      return localStorage.getItem(FCM_TOKEN_KEY) || "";
    }
    const stripped = rawHash.replace(/^#/, "");
    const parts = stripped.split("&").filter(Boolean);
    let foundToken = "";
    let foundNotifPerm: "1" | "0" | "" = "";
    let changedHash = false;
    const rest: string[] = [];
    for (const p of parts) {
      if (p.startsWith("fcm_token=")) {
        foundToken = decodeURIComponent(p.slice("fcm_token=".length)).trim();
        changedHash = true;
      } else if (p.startsWith("notif_perm=")) {
        const val = decodeURIComponent(p.slice("notif_perm=".length)).trim();
        if (val === "1" || val === "0") {
          foundNotifPerm = val;
        }
        changedHash = true;
      } else {
        rest.push(p);
      }
    }
    if (foundToken.length >= 20) {
      localStorage.setItem(FCM_TOKEN_KEY, foundToken);
    }
    if (foundNotifPerm) {
      localStorage.setItem(APK_NOTIF_PERM_KEY, foundNotifPerm);
    }
    if (changedHash) {
      const nextHash = rest.length > 0 ? `#${rest.join("&")}` : "";
      const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    }
    if (foundToken.length >= 20) return foundToken;
  } catch {
    // Abaikan storage/history error
  }
  try {
    return localStorage.getItem(FCM_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function getStoredFcmToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return (localStorage.getItem(FCM_TOKEN_KEY) || "").trim();
  } catch {
    return "";
  }
}

export function isNativeFcmApp(): boolean {
  return getStoredFcmToken().length >= 20;
}

/**
 * Cek apakah izin notifikasi OS pada APK Android sudah aktif.
 * Memprioritaskan Notification.permission (delegasi TWA real-time) dan fallback
 * ke flag notif_perm dari LauncherActivity (penting untuk Android <= 12 & restart).
 */
export function isNativeNotifPermissionGranted(): boolean {
  if (typeof window === "undefined") return false;
  if ("Notification" in window) {
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
  }
  try {
    return localStorage.getItem(APK_NOTIF_PERM_KEY) === "1";
  } catch {
    return false;
  }
}

export function snoozeNotifPermissionPrompt(hours = 24): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      NOTIF_PROMPT_SNOOZE_KEY,
      String(Date.now() + hours * 60 * 60 * 1000),
    );
  } catch {
    // Abaikan
  }
}

export function isNotifPermissionPromptSnoozed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = Number(localStorage.getItem(NOTIF_PROMPT_SNOOZE_KEY) || "0");
    return Number.isFinite(raw) && raw > Date.now();
  } catch {
    return false;
  }
}

/**
 * Apakah modal in-app "Aktifkan Notifikasi" layak ditampilkan setelah user login.
 * Tidak tampil jika sudah aktif, diblokir permanen di OS/browser, user sengaja
 * mematikan notif, atau sedang di-snooze.
 */
export function shouldShowInAppNotifPrompt(): boolean {
  if (typeof window === "undefined") return false;
  if (isNotifPermissionPromptSnoozed()) return false;

  if (isNativeFcmApp()) {
    if (isFcmOptedOut()) return false;
    if (isNativeNotifPermissionGranted()) return false;
    if ("Notification" in window && Notification.permission === "denied") {
      return false;
    }
    return true;
  }

  if (!isPushSupported()) return false;
  return Notification.permission === "default";
}

function isFcmOptedOut(): boolean {
  try {
    return localStorage.getItem(FCM_DISABLED_KEY) === "1";
  } catch {
    return false;
  }
}

async function persistFcmTokenToDb(
  token: string,
  user: OsisUser | null,
): Promise<void> {
  const endpoint = `${FCM_NATIVE_PREFIX}${token}`;
  const { data, error } = await supabase.rpc("simpan_push_sub", {
    p_endpoint: endpoint,
    p_p256dh: "FCM_NATIVE_ANDROID",
    p_auth: "fcm_v1",
    p_audience: "osis",
    p_user_key: osisUserKey(user),
    p_device_id: getDeviceId(),
  });
  if (error) throw error;
  if (data && data !== "OK") throw new Error(String(data));
}

async function cleanupLegacyWebPushOnThisDevice(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    const ep = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    if (ep) {
      await supabase.rpc("hapus_push_sub", { p_endpoint: ep });
    }
  } catch {
    // Abaikan error cleanup Web Push lama
  }
}

export function subscribePushStateChange(cb: () => void): () => void {
  window.addEventListener(PUSH_CHANGE_EVENT, cb);
  return () => window.removeEventListener(PUSH_CHANGE_EVENT, cb);
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    typeof APP_CONFIG.VAPID_PUBLIC_KEY === "string" &&
    APP_CONFIG.VAPID_PUBLIC_KEY.length > 20
  );
}

function base64UrlToUint8Array(b64url: string): Uint8Array<ArrayBuffer> {
  let b64 = String(b64url).replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bufToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getActiveSwRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing?.active) return existing;
  // Tunggu maksimal 4 detik agar tidak hang di dev server tanpa SW
  const ready = await Promise.race<ServiceWorkerRegistration | null>([
    navigator.serviceWorker.ready,
    new Promise((resolve) => window.setTimeout(() => resolve(null), 4000)),
  ]);
  if (!ready) {
    throw new Error(
      "Service Worker belum aktif. Buka lewat https://app.osistarpanone.my.id atau aplikasi APK.",
    );
  }
  return ready;
}

function osisUserKey(user: OsisUser | null): string {
  if (!user) return "";
  const id = String(user.id ?? user.username ?? "")
    .trim()
    .toLowerCase();
  return id ? `osis:${id}` : "";
}

async function persistPushSubToDb(
  sub: PushSubscription,
  user: OsisUser | null,
): Promise<void> {
  const p256dh = bufToBase64Url(sub.getKey("p256dh"));
  const auth = bufToBase64Url(sub.getKey("auth"));
  if (!p256dh || !auth) {
    throw new Error("Kunci enkripsi push tidak lengkap dari browser.");
  }
  const { data, error } = await supabase.rpc("simpan_push_sub", {
    p_endpoint: sub.endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_audience: "osis",
    p_user_key: osisUserKey(user),
    p_device_id: getDeviceId(),
  });
  if (error) throw error;
  if (data && data !== "OK") throw new Error(String(data));
}

export async function getPushSubscriptionState(): Promise<PushSubState> {
  const fcmTok = captureFcmTokenFromLocation();
  if (fcmTok.length >= 20) {
    if (isFcmOptedOut()) return "mati";
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "denied" &&
      localStorage.getItem(APK_NOTIF_PERM_KEY) !== "1"
    ) {
      return "diblokir";
    }
    if (!isNativeNotifPermissionGranted()) return "mati";
    try {
      return localStorage.getItem(FCM_SYNCED_KEY) === "1" ? "aktif" : "mati";
    } catch {
      return "aktif";
    }
  }
  if (!isPushSupported()) return "tak-dukung";
  try {
    if (Notification.permission === "denied") return "diblokir";
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return "mati";
    const sub = await reg.pushManager.getSubscription();
    return sub ? "aktif" : "mati";
  } catch {
    return "mati";
  }
}

export async function enablePushNotifications(
  user: OsisUser | null,
): Promise<void> {
  const fcmTok = captureFcmTokenFromLocation();
  if (fcmTok.length >= 20) {
    // Minta izin notifikasi Android 13+ lewat delegasi TWA (NotificationPermissionRequestActivity)
    if (!isNativeNotifPermissionGranted() && typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
      if (perm !== "granted") {
        emitPushChange();
        throw new Error(
          perm === "denied"
            ? "Izin notifikasi belum diberikan. Klik 'Izinkan' saat diminta atau aktifkan di Pengaturan HP → Aplikasi → OSIS TARPAN ONE → Notifikasi."
            : "Izin notifikasi belum aktif — coba klik sekali lagi lalu pilih Izinkan.",
        );
      }
      try {
        localStorage.setItem(APK_NOTIF_PERM_KEY, "1");
      } catch {
        // Abaikan
      }
    }
    await persistFcmTokenToDb(fcmTok, user);
    try {
      localStorage.removeItem(FCM_DISABLED_KEY);
      localStorage.removeItem(NOTIF_PROMPT_SNOOZE_KEY);
      localStorage.setItem(FCM_SYNCED_KEY, "1");
      localStorage.setItem(APK_NOTIF_PERM_KEY, "1");
    } catch {
      // Abaikan
    }
    // Bersihkan Web Push Chrome lama di HP yang sama agar tidak dobel notif
    await cleanupLegacyWebPushOnThisDevice();
    emitPushChange();
    return;
  }

  if (!isPushSupported()) {
    throw new Error(
      "Perangkat/browser ini belum mendukung Web Push. Di iPhone, tambahkan ke Layar Utama dulu.",
    );
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    emitPushChange();
    throw new Error(
      "Izin notifikasi ditolak. Aktifkan izin notifikasi di Pengaturan HP/browser.",
    );
  }
  const reg = await getActiveSwRegistration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(APP_CONFIG.VAPID_PUBLIC_KEY),
    });
  }
  await persistPushSubToDb(sub, user);
  try {
    localStorage.removeItem(NOTIF_PROMPT_SNOOZE_KEY);
  } catch {
    // Abaikan
  }
  emitPushChange();
}

export async function disablePushNotifications(): Promise<void> {
  const fcmTok = getStoredFcmToken();
  if (fcmTok.length >= 20) {
    try {
      localStorage.setItem(FCM_DISABLED_KEY, "1");
      localStorage.removeItem(FCM_SYNCED_KEY);
    } catch {
      // Abaikan
    }
    try {
      await supabase.rpc("hapus_push_sub", {
        p_endpoint: `${FCM_NATIVE_PREFIX}${fcmTok}`,
      });
    } catch {
      // Abaikan
    }
    await cleanupLegacyWebPushOnThisDevice();
    emitPushChange();
    return;
  }

  if (!isPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  const ep = sub?.endpoint || "";
  if (sub) {
    await sub.unsubscribe().catch(() => {});
  }
  if (ep) {
    try {
      await supabase.rpc("hapus_push_sub", { p_endpoint: ep });
    } catch {
      // Abaikan jika sudah terhapus
    }
  }
  emitPushChange();
}

/** Sinkronkan ulang subscription yang sudah aktif ke DB (mode OSIS + user_key terbaru). */
export async function syncExistingPushSubscription(
  user: OsisUser | null,
): Promise<void> {
  if (!user) return;
  const fcmTok = captureFcmTokenFromLocation();
  if (fcmTok.length >= 20) {
    if (isFcmOptedOut()) return;
    // Hanya auto-sync diam-diam kalau izin notifikasi OS memang sudah diizinkan
    if (!isNativeNotifPermissionGranted()) return;
    try {
      await persistFcmTokenToDb(fcmTok, user);
      localStorage.setItem(FCM_SYNCED_KEY, "1");
      await cleanupLegacyWebPushOnThisDevice();
      emitPushChange();
    } catch {
      // Silent background sync
    }
    return;
  }

  if (!isPushSupported()) return;
  if (Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      await persistPushSubToDb(sub, user);
    }
  } catch {
    // Silent background sync
  }
}

export interface PushKirimProgress {
  batch: number;
  terkirim: number;
  gagal: number;
  diproses: number;
  perkiraanTotal: number;
}

export interface PushKirimPayload {
  judul: string;
  isi: string;
  url?: string;
  audience?: "publik" | "osis" | "semua";
  only_super?: boolean;
  modul?: string;
  kalender_id?: number;
  target_user_ids?: number[];
  target_sekbid_ids?: number[];
  target_angkatan_id?: number | null;
  onProgress?: (progress: PushKirimProgress) => void;
}

export interface PushKirimResult {
  terkirim?: number;
  total?: number;
  gagal?: number;
  dibersihkan?: number;
  rincian?: Record<string, number>;
  selesai?: boolean;
  next_after_id?: number;
  sisa?: number;
  tag?: string;
  error?: string;
}

export interface PushStatusResult {
  vapid_public_ok?: boolean;
  vapid_private_ok?: boolean;
  fcm_ok?: boolean;
  kunci_cocok_frontend?: boolean | null;
  subscriber?: {
    total?: number;
    publik?: number;
    osis?: number;
    semua?: number;
    fcm_native?: number;
  };
  user_devices?: Record<string, number>;
  error?: string;
}

export async function fetchPushStatus(): Promise<PushStatusResult> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  if (!token) throw new Error("Sesi habis — login ulang dulu.");

  const base = String(APP_CONFIG.PUSH_KIRIM_URL || "").replace(
    /\/push-kirim\/?$/,
    "",
  );
  const url = `${base}/push-status?k=${encodeURIComponent(APP_CONFIG.VAPID_PUBLIC_KEY || "")}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  let body: PushStatusResult | null = null;
  try {
    body = (await res.json()) as PushStatusResult;
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw new Error(body?.error || `Server balas ${res.status}`);
  }
  return body || {};
}

const PUSH_BATCH_SIZE = 35;
const PUSH_MAX_BATCH = 100;

export async function kirimPushManual(
  payload: PushKirimPayload,
): Promise<PushKirimResult> {
  const judul = payload.judul.trim().slice(0, 80);
  const isi = payload.isi.trim().slice(0, 180);
  if (!judul || !isi) throw new Error("Judul dan isi notifikasi wajib diisi.");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  if (!token) throw new Error("Sesi habis — login ulang dulu.");

  const targetUrl = String(payload.url || "#/informasi").trim().slice(0, 300);
  const audience = payload.audience || "osis";
  const onlySuper = Boolean(payload.only_super);
  const modul = payload.modul || undefined;
  const kalenderId = payload.kalender_id ? Number(payload.kalender_id) : undefined;
  const targetUserIds =
    payload.target_user_ids && payload.target_user_ids.length > 0
      ? payload.target_user_ids
      : undefined;
  const targetSekbidIds =
    payload.target_sekbid_ids && payload.target_sekbid_ids.length > 0
      ? payload.target_sekbid_ids
      : undefined;
  const targetAngkatanId =
    payload.target_angkatan_id && payload.target_angkatan_id > 0
      ? payload.target_angkatan_id
      : undefined;
  const tag = `tarpan-${Date.now()}`;

  let afterId = 0;
  let total = 0;
  let terkirim = 0;
  let gagal = 0;
  let dibersihkan = 0;
  const rincian: Record<string, number> = {};

  for (let batch = 1; batch <= PUSH_MAX_BATCH; batch++) {
    const res = await fetch(APP_CONFIG.PUSH_KIRIM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        judul,
        isi,
        url: targetUrl,
        audience,
        only_super: onlySuper,
        modul,
        kalender_id: kalenderId,
        target_user_ids: targetUserIds,
        target_sekbid_ids: targetSekbidIds,
        target_angkatan_id: targetAngkatanId,
        after_id: afterId,
        batch_size: PUSH_BATCH_SIZE,
        tag,
      }),
    });

    let body: PushKirimResult | null = null;
    try {
      body = (await res.json()) as PushKirimResult;
    } catch {
      body = null;
    }

    if (!res.ok) {
      const errMsg = body?.error || `Gagal kirim push (${res.status})`;
      if (total > 0) {
        throw new Error(
          `Terhenti di batch ${batch} (${terkirim}/${total} HP sudah terkirim): ${errMsg}`,
        );
      }
      throw new Error(errMsg);
    }

    const b = body || {};
    total += Number(b.total || 0);
    terkirim += Number(b.terkirim || 0);
    gagal += Number(b.gagal || 0);
    dibersihkan += Number(b.dibersihkan || 0);
    if (b.rincian && typeof b.rincian === "object") {
      for (const [k, v] of Object.entries(b.rincian)) {
        rincian[k] = (rincian[k] || 0) + Number(v || 0);
      }
    }

    const sisa = Math.max(0, Number(b.sisa || 0));
    payload.onProgress?.({
      batch,
      terkirim,
      gagal,
      diproses: total,
      perkiraanTotal: total + sisa,
    });

    if (b.selesai !== false) break;
    const nextAfterId = Number(b.next_after_id || 0);
    if (!Number.isFinite(nextAfterId) || nextAfterId <= afterId) break;
    afterId = nextAfterId;
  }

  return { total, terkirim, gagal, dibersihkan, rincian, selesai: true, tag };
}
