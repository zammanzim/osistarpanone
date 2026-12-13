// Konfigurasi publik OSIS TARPAN ONE (sinkron dengan assets/js/core/config.js).
// Semua nilai di bawah adalah key/URL publik — secret tetap di Cloudflare Worker.

export const APP_CONFIG = {
  PUBLIC_SITE_URL:
    import.meta.env.VITE_PUBLIC_SITE_URL || "https://osistarpanone.my.id",
  SUPABASE_URL:
    import.meta.env.VITE_SUPABASE_URL ||
    "https://eefdfaqcccgpfthdidzp.supabase.co",
  SUPABASE_ANON_KEY:
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVlZmRmYXFjY2NncGZ0aGRpZHpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1NzU1NzEsImV4cCI6MjEwMTE1MTU3MX0.QupX_C_jOzgsTkDmr678gD_vEJUPpYfzKKAeY6Hrod0",
  STORAGE_BUCKET: "osis-media",
  R2_PUBLIC_BASE:
    import.meta.env.VITE_R2_PUBLIC_BASE || "https://media.osistarpanone.my.id",
  R2_PRESIGN_URL:
    import.meta.env.VITE_R2_PRESIGN_URL ||
    "https://osis-media-presign.nizzcuy.workers.dev/presign",
  R2_ENABLED: true,
  AUTH_EMAIL_DOMAIN:
    import.meta.env.VITE_AUTH_EMAIL_DOMAIN || "osistarpanone.my.id",
  VAPID_PUBLIC_KEY:
    import.meta.env.VITE_VAPID_PUBLIC_KEY ||
    "BMhwL_JnB_g5zvGW013uuoxgWBYLKn6ChyGnD54M2nTiDQ7gYwVfZ8VjeAsm8WeNL1cKCpSfzytW1JmvSXDYAVM",
  PUSH_KIRIM_URL:
    import.meta.env.VITE_PUSH_KIRIM_URL ||
    "https://osis-media-presign.nizzcuy.workers.dev/push-kirim",
  APK_LATEST_VERSION_CODE: 7,
  APK_LATEST_VERSION_NAME: "2.0.0",
  APK_RELEASE_NOTES:
    "Rilis besar OSIS TARPAN ONE v2.0.0 — aplikasi baru, notifikasi realtime FCM, shortcut Scan Absen QR, dan auto-login migrasi.",
  APK_DOWNLOAD_URL:
    import.meta.env.VITE_APK_DOWNLOAD_URL ||
    "https://github.com/zammanzim/osistarpanone/releases/latest/download/OSIS-TARPAN-ONE.apk",
} as const;
