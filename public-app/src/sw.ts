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

clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/\.well-known\//, /^\/api\//],
  }),
);

registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com" || url.origin === "https://cdnjs.cloudflare.com",
  new StaleWhileRevalidate({
    cacheName: "tarpan-pub-cdn-css",
  }),
);

registerRoute(
  ({ url }) => url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: "tarpan-pub-google-fonts",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
    ],
  }),
);

registerRoute(
  ({ request, url }) =>
    request.destination === "image" &&
    !url.hostname.endsWith(".supabase.co") &&
    !url.hostname.endsWith(".workers.dev"),
  new StaleWhileRevalidate({
    cacheName: "tarpan-pub-media-images",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 160,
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

self.addEventListener("push", (event) => {
  let data: Record<string, unknown> = {};
  try {
    data = event.data ? (event.data.json() as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  const judul = String(data.judul || "OSIS TARPAN ONE").slice(0, 80);
  const isi = String(data.isi || data.body || "Ada info baru.").slice(0, 180);
  const url = String(data.url || "/informasi").slice(0, 300);
  const tag = String(data.tag || `tarpan-pub-${Date.now()}`).slice(0, 80);
  event.waitUntil(
    self.registration.showNotification(judul, {
      body: isi,
      icon: "/icons/icon-192.png",
      badge: "/favicon-32.png",
      tag,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let raw = String((event.notification.data as { url?: string } | undefined)?.url || "/informasi");
  if (raw.startsWith("./#/")) raw = "/" + raw.slice(4);
  else if (raw.startsWith("#/")) raw = "/" + raw.slice(2);
  let targetUrl = self.location.origin + "/";
  try {
    targetUrl = new URL(raw, self.location.origin).href;
  } catch {
    targetUrl = self.location.origin + "/";
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("navigate" in client && "focus" in client) {
          return client.navigate(targetUrl).then(() => client.focus()).catch(() => client.focus());
        }
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});
