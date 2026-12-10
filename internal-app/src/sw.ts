/// <reference lib="webworker" />
import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

// Auto-update: langsung aktifkan SW baru agar pengguna TWA selalu dapat versi terbaru
self.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// SPA fallback ke /index.html — kecualikan /.well-known/ agar Digital Asset Links TWA selalu valid
registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/\.well-known\//, /^\/api\//],
  }),
);

// Cache Google Fonts
registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com",
  new StaleWhileRevalidate({
    cacheName: "osis-google-fonts-css",
  }),
);

registerRoute(
  ({ url }) => url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: "osis-google-fonts-files",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
    ],
  }),
);

// Cache gambar media R2 secara ringan (API Supabase & Worker tidak di-cache)
registerRoute(
  ({ request, url }) =>
    request.destination === "image" &&
    !url.hostname.endsWith(".supabase.co") &&
    !url.hostname.endsWith(".workers.dev"),
  new StaleWhileRevalidate({
    cacheName: "osis-media-images",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 120,
        maxAgeSeconds: 60 * 60 * 24 * 14,
      }),
    ],
  }),
);

self.addEventListener("message", (event) => {
  if (
    event.data === "SKIP_WAITING" ||
    (event.data && event.data.type === "SKIP_WAITING")
  ) {
    void self.skipWaiting();
  }
});

// Web Push: 1:1 dengan Worker /push-kirim ({ judul, isi, url, tag })
self.addEventListener("push", (event) => {
  let data: Record<string, unknown> = {};
  try {
    data = event.data ? (event.data.json() as Record<string, unknown>) : {};
  } catch {
    try {
      data = { isi: event.data ? event.data.text() : "" };
    } catch {
      data = {};
    }
  }

  const judul = String(data.judul || "OSIS TARPAN ONE").slice(0, 80);
  const isi = String(data.isi || data.body || "Ada info baru.").slice(0, 180);
  const url = String(data.url || "/informasi").slice(0, 300);
  const tag = String(data.tag || `tarpan-${Date.now()}`).slice(0, 80);

  const notifOptions: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
  } = {
    body: isi,
    icon: "/icons/icon-192.png",
    badge: "/favicon-32.png",
    tag,
    renotify: true,
    vibrate: [160, 80, 160],
    requireInteraction: false,
    data: { url },
  };

  event.waitUntil(self.registration.showNotification(judul, notifOptions));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawTarget = String(
    (event.notification.data as { url?: string } | undefined)?.url ||
      "/informasi",
  );
  // Normalisasi target legacy (mis. ./#/informasi atau /osis/agenda.html -> /agenda)
  let cleanTarget = rawTarget;
  if (cleanTarget.startsWith("./#/")) {
    cleanTarget = "/" + cleanTarget.slice(4);
  } else if (cleanTarget.startsWith("#/")) {
    cleanTarget = "/" + cleanTarget.slice(2);
  } else if (cleanTarget.startsWith("/osis/")) {
    cleanTarget = "/" + cleanTarget.slice(6).replace(/\.html$/i, "");
  }

  let targetUrl = self.location.origin + "/";
  try {
    targetUrl = new URL(cleanTarget, self.location.origin).href;
  } catch {
    targetUrl = self.location.origin + "/";
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ("navigate" in client && "focus" in client) {
            return client
              .navigate(targetUrl)
              .then(() => client.focus())
              .catch(() => client.focus());
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
