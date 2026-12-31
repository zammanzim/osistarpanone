import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "prompt",
      injectRegister: false,
      includeAssets: [
        "favicon-32.png",
        "logo.png",
        "logo-osis.svg",
        "logo-sekolah.svg",
        "icons/icon-192.png",
        "icons/icon-512.png",
        "icons/icon-512-maskable.png",
        "icons/apple-touch-icon.png",
      ],
      manifest: {
        id: "/",
        name: "OSIS TARPAN ONE — Internal Pengurus",
        short_name: "OSIS TARPAN ONE",
        description:
          "Aplikasi internal pengurus OSIS SMK Taruna Harapan 1 Cipatat: agenda, keuangan, kas, tabungan, absensi, kalender, dan program kerja.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        background_color: "#fffdfa",
        theme_color: "#e11d2e",
        lang: "id",
        dir: "ltr",
        categories: ["education", "productivity"],
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icons/icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        shortcuts: [
          {
            name: "Scan Absen QR",
            short_name: "Scan QR",
            url: "/absensi-qr/scan",
            icons: [
              {
                src: "/icons/icon-192.png",
                sizes: "192x192",
                type: "image/png",
              },
            ],
          },
          {
            name: "Absensi",
            short_name: "Absensi",
            url: "/absensi",
            icons: [
              {
                src: "/icons/icon-192.png",
                sizes: "192x192",
                type: "image/png",
              },
            ],
          },
          {
            name: "Kalender",
            short_name: "Kalender",
            url: "/kalender",
            icons: [
              {
                src: "/icons/icon-192.png",
                sizes: "192x192",
                type: "image/png",
              },
            ],
          },
          {
            name: "Keuangan",
            short_name: "Keuangan",
            url: "/keuangan",
            icons: [
              {
                src: "/icons/icon-192.png",
                sizes: "192x192",
                type: "image/png",
              },
            ],
          },
        ],
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          // Biarkan library QR tetap terisolasi di chunk lazy dinamisnya
          if (id.includes("/jsqr/") || id.includes("\\jsqr\\")) return "vendor-jsqr";
          if (
            id.includes("/qrcode/") ||
            id.includes("\\qrcode\\") ||
            id.includes("/dijkstrajs/") ||
            id.includes("\\dijkstrajs\\") ||
            id.includes("/encode-utf8/") ||
            id.includes("\\encode-utf8\\")
          ) {
            return "vendor-qrcode";
          }
          if (
            id.includes("/react/") ||
            id.includes("\\react\\") ||
            id.includes("/react-dom/") ||
            id.includes("\\react-dom\\") ||
            id.includes("/scheduler/") ||
            id.includes("\\scheduler\\") ||
            id.includes("/react-router") ||
            id.includes("\\react-router")
          ) {
            return "vendor-react";
          }
          if (id.includes("@supabase")) return "vendor-supabase";
          if (id.includes("@tanstack")) return "vendor-query";
          if (id.includes("lucide-react")) return "vendor-icons";
          if (
            id.includes("@radix-ui") ||
            id.includes("sonner") ||
            id.includes("class-variance-authority") ||
            id.includes("tailwind-merge") ||
            id.includes("/clsx/") ||
            id.includes("\\clsx\\")
          ) {
            return "vendor-ui";
          }
        },
      },
    },
  },
  server: {
    port: 5173,
  },
});
