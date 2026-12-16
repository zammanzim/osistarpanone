// Konfigurasi publik OSIS TARPAN ONE (sinkron dengan assets/js/core/config.js).
export const APP_CONFIG = {
  PUBLIC_SITE_URL:
    import.meta.env.VITE_PUBLIC_SITE_URL || "https://osistarpanone.my.id",
  INTERNAL_APP_URL:
    import.meta.env.VITE_INTERNAL_APP_URL || "https://app.osistarpanone.my.id",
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
} as const;
