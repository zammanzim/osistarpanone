# AGENTS.md — OSIS TARPAN ONE

> Halo AI. Baca file ini dulu sebelum ngapa-ngapain. Repo ini monorepo: root itu web statis vanilla (tanpa build step), sementara `internal-app/` itu app React + Vite + TypeScript. Jangan sampai ketuker aturan keduanya.

## 1. Ini proyek apa

**OSIS TARPAN ONE** — platform web & aplikasi manajemen OSIS SMK Taruna Harapan 1 Cipatat.

Ada **dua sisi aktif** (+ 1 folder legacy yang sudah ditinggalkan):
1. **Situs Publik (`osistarpanone.my.id`)** — SPA hash-router di `index.html` (12 view: home, pengurus, galeri, feed, arsip, informasi, dll) + halaman standalone (`login.html`, `polling.html`, `hasil-wawancara.html`, `changelog.html`, `jepun.html`, `pengaturan.html`, `offline.html`). Stack: **vanilla HTML/CSS/JS murni, tanpa build step**. Hosting: **GitHub Pages** (push ke `main` = deploy).
2. **Portal Internal OSIS v2 (`internal-app/` → `app.osistarpanone.my.id`)** — aplikasi pengurus aktif (**React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + TanStack Query v5 + Radix UI + Vite PWA `injectManifest`**) sekaligus dibungkus jadi **Android APK via TWA** (`id.my.osistarpanone.internal`, Bubblewrap di `internal-app/twa/`). Hosting: **Cloudflare Pages**.
3. **Dashboard OSIS Legacy (`osis/*.html` — FROZEN / DITINGGALKAN)** — MPA vanilla lama (`25` halaman + `_template.html`). **JANGAN diapa-apain lagi** (jangan diedit, jangan ditambah fitur/halaman). Semua urusan dashboard internal dikerjain di `internal-app/` aja; `osis/` cuma boleh dibaca buat referensi fitur/RPC lama kalau butuh.

Backend bersama: **Supabase** (Postgres + Auth + RPC + RLS), **Cloudflare R2** untuk media via **Cloudflare Worker** (`worker/osis-media-presign.js` — R2 presign SigV4, Web Push VAPID + FCM native Android, & Cron pengingat kalender).

## 2. Struktur penting

```text
# Root — Situs Publik (vanilla, tanpa build)
index.html                              # SPA publik (12 view hash)
login.html, polling.html, pengaturan.html, changelog.html, hasil-wawancara.html, jepun.html, offline.html
osis/*.html                             # LEGACY / FROZEN — JANGAN diapa-apain lagi (baca buat referensi aja)
assets/css/shared/style.css             # Design system utama (neo-brutalism) + dark.css + osis2.css
assets/js/core/config.js                # URL Supabase + R2 + Worker + VAPID publik (baca ini dulu)
assets/js/core/db.js                    # Layer DB legacy (CRUD via RPC, SWR cache v3, presign R2)
assets/js/core/osis-auth.js             # Auth dual-tier + RBAC + angkatan + simulasi role
assets/js/pwa/outbox.js                 # Antrian mutasi offline IndexedDB (legacy)
assets/js/core/app.js                   # Router SPA publik
sw.js                                   # Service Worker root (versi tarpan-v275, bump tiap ubah precache)
manifest.webmanifest

# Portal Internal OSIS v2 (React + TS + Vite + PWA + TWA)
internal-app/
├── package.json                        # React 19, Vite 6, Tailwind v4, TanStack Query, Vite PWA (v2.0.0)
├── vite.config.ts                      # Config Vite, manualChunks, & VitePWA injectManifest
├── src/App.tsx                         # Router SPA + daftar LIVE_PAGE_MAP vs ModulePlaceholderPage
├── src/sw.ts                           # Service Worker internal-app (Workbox + Web Push)
├── src/lib/config.ts                   # Config publik + metadata versi APK terbaru
├── src/lib/menu.ts                     # Definisi grup & modul sidebar
├── src/api/*.ts                        # 17 modul API Supabase + R2
├── src/pages/*.tsx                     # 24 halaman (live: mayoritas modul; placeholder: dokumen, wawancara, hasil-wawancara, tes)
├── src/components/osis/                # Komponen UI OSIS (OsisKit, OsisSheet, OsisDetailDialog, OsisDatePicker, OsisDropdown, OsisSearchBar, OsisFab, OsisContextMenu)
├── src/styles/                         # 15 file CSS modular (tokens, workspace, datepicker, detail-modal, dll)
├── public/                             # _redirects, _headers, .well-known/assetlinks.json, icons
└── twa/                                # Project Android TWA/APK (di-ignore Git — JANGAN commit/baca keystore!)

# Backend & Tooling
worker/osis-media-presign.js            # CF Worker: /presign R2, /push-kirim (VAPID+FCM), /push-status, Cron kalender
worker/wrangler.toml                    # Config Worker + cron */30 * * * *
database/migrations/                    # 44 file migrasi SQL Supabase
scripts/*.mjs, *.cjs                    # Script CLI admin (Node)
```

Peta lengkap seluruh modul & arsitektur ada di `project-analysis.md`.

## 3. Cara jalanin & workflow

### A. Situs Publik (root)
- **Gak ada build step.** Jalanin lokal pakai server statis dari root repo, contoh: `python -m http.server 8000` atau Live Server VSCode.
- **Deploy** = commit + push ke `main` (GitHub Pages). Jangan bikin folder `dist/` di root.
- **PWA root (`sw.js`):** kalau nambah/rename file situs publik yang di-precache `sw.js`, langsung aja update `APP_SHELL` + wajib naikkan `VERSI` (`tarpan-vXXX`) biar user gak stuck di cache lama. Gak perlu tanya dulu.

### B. Portal Internal (`internal-app/`)
- Jalanin dev server: `cd internal-app` lalu `npm run dev` (port `5173`).
- **Verifikasi wajib tiap selesai edit:** jalankan `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`) dan `npm run build` (`tsc -b && vite build` — sekaligus build `dist/sw.js`).
- **Deploy:** Cloudflare Pages auto-build dari folder `internal-app/` (`_redirects` & `_headers` sudah di `public/`). Jangan commit `internal-app/dist/`.
- **PWA internal:** otomatis via `vite-plugin-pwa` (`injectManifest` dari `src/sw.ts`), gak perlu bump versi cache manual.

### C. Worker & Versi
- **Worker:** deploy manual via `cd worker && npx wrangler deploy` (tanya owner dulu sebelum deploy).
- **Gak ada unit test otomatis.** Verifikasi = typecheck + build (untuk `internal-app/`) atau `node --check` (untuk JS root), cek logika ulang, lalu cek di browser (console & network ke Supabase/R2).
- **Versi:** patch `vX.X.1` (fix kecil), minor `vX.1.0` (1 fitur/modul), major `vX.0.0` (breaking / restruktur / ganti auth). Tiap rilis catat ke tabel `changelog` di DB (halaman `/changelog`, hak `changelog`). Gak ada file changelog lokal — DB satu-satunya sumber.

## 4. Aturan kerja AI (wajib)

1. **Baca dulu baru ngomong.** Jangan nebak isi file. Pakai `read`/`grep` buat cek file asli sebelum jawab atau edit. Kalau belum baca, bilang belum baca.
2. **Sering konfirmasi.** Ini settingan owner: tiap langkah besar (ubah auth, ubah skema, hapus file, refactor >2 file yang belum diminta eksplisit, deploy) — berhenti, jelasin rencana, tanya setuju atau tidak. Jangan langsung gas.
3. **Edit kecil & presisi.** Pakai `edit` dengan target sekecil mungkin. Jangan rewrite 1 file gede kalau cuma ubah 5 baris. Jangan bikin file baru kalau edit file lama cukup.
4. **Verifikasi tiap selesai.**
   - Edit `internal-app/`: wajib lolos `npm run typecheck` + `npm run build`.
   - Edit JS root: minimal `node --check assets/js/.../namafile.js` + cek logika & import.
   - Klaim "beres" hanya kalau sudah dicek.
5. **Jangan halu URL / API.** Jangan karang endpoint, nama tabel, atau nama RPC. Cek `internal-app/src/api/`, `internal-app/src/lib/config.ts`, `assets/js/core/db.js`, `assets/js/core/config.js`, atau `database/migrations/` dulu.
6. **Bahasa:** jawab santai bahasa Indonesia (gaya owner: `gw` / `lu`), singkat, to-the-point. Komen kode juga singkat, jangan curhat di komen.

## 5. Batasan & safety (jangan dilanggar)

- **JANGAN sentuh / edit legacy `osis/`:** folder `osis/` (beserta `assets/js/osis/` dan `assets/css/osis/`) udah **ditinggalin / frozen**. Jangan diubah, difix, atau ditambahin fitur lagi — semua kerjaan dashboard internal masuk ke `internal-app/` (baca file `osis/` cuma kalau butuh referensi perilaku/RPC lama).
- **JANGAN sentuh / baca isi secret:** `.env`, `.env.*`, `worker/.dev.vars`, `opencode.json`, serta file kredensial/signing di `internal-app/twa/` (`.keystore`, `.jks`, `keystore-credentials*`, `google-services.json`). Kalau butuh config, baca `assets/js/core/config.js` atau `internal-app/src/lib/config.ts` aja (key publik, aman).
- **JANGAN commit secret atau build artifact:** key private, `service_role`, VAPID private, S3 secret, `FCM_SERVICE_ACCOUNT` hanya di Worker secret / env. Folder `internal-app/dist/`, `internal-app/twa/`, dan `internal-app/twa-tools/` tidak di-commit.
- **JANGAN edit vendor:** `assets/js/vendor/*` (`supabase.min.js`, `jsQR.min.js`, `qrcode.min.js`).
- **Hati-hati dengan file tulang punggung:** `assets/js/core/config.js`, `assets/js/core/db.js`, `assets/js/core/osis-auth.js`, `internal-app/src/lib/config.ts`, `internal-app/src/contexts/AuthContext.tsx`, `worker/`, `sw.js`, `internal-app/src/sw.ts`. Ubah hanya kalau diminta eksplisit + sudah konfirmasi. Pengecualian: precache di `sw.js` langsung aja, gak perlu konfirmasi.
- **Storage:** upload baru WAJIB via R2 presign (`R2_ENABLED = true`). Bucket Supabase `osis-media` itu LEGACY, cuma fallback baca, jangan dipakai buat upload baru.
- **CSS:** jaga design system neo-brutalism — border tebal `2.5-3px solid var(--bd)` / `var(--ink)`, hard shadow (`5px 5px 0 var(--sh)`), radius bento `22px`, font Outfit, dukung light & dark mode via CSS variables (`assets/css/shared/style.css` + `dark.css` di root; `internal-app/src/styles/tokens.css` di React). Jangan ganti palet seenaknya.
- **UI wajib pakai bawaan:**
  - **Situs publik (root):** toast (`toast.js`), notice (`notice.js`), modal (`show-popup.js`), dropdown (`dropdown.js`), datepicker (`datepicker.js`), draft form (`form-persist.js`).
  - **`internal-app/`:** `OsisSheet`, `OsisDetailDialog`, `OsisDropdown`, `OsisDatePicker`, `OsisSearchBar`, `OsisFab`, `OsisContextMenu`, `OsisKit`, `ConfirmDialog`, dan toast `sonner`. Jangan bikin modal / toast / alert sendiri.

## 6. Aturan database (Supabase)

- **Read bebas:** boleh `SELECT` / inspect tabel / cek skema via MCP Supabase kapan aja buat jawab pertanyaan.
- **Write wajib tanya dulu:** `INSERT`, `UPDATE`, `DELETE`, DDL (`CREATE/ALTER/DROP`), RPC yang nulis, atau merge branch — SELALU konfirmasi ke owner dulu, jelasin SQL-nya apa.
- **Jangan DDL langsung dari chat kalau bisa dihindari.** Prefer bikin file migrasi di `database/migrations/migrasi-xxx.sql` biar ketrack, terus owner yang apply.
- **Setiap RPC kirim `p_user_id`.** Itu pola auth di `db.js` & `internal-app/src/api/` — PostgreSQL yang verify permission. Jangan hapus parameter itu.
- **Auth dual-tier, jangan dicampur:**
  - Pengurus → `osis_users` → email sintetis (`<username>@osistarpanone.my.id` / `osis-<id>@osistarpanone.my.id`) → `mode: osis`.
  - Siswa umum → `biasa_users` → email sintetis `biasa-<id>@...` → `mode: biasa` (cuma fitur publik).
  - RBAC via `OsisAuth.bisa(halaman)` / `OsisAuth.butuh(halaman)` (legacy) atau `useAuth()` (`bisa` / `butuh` / `<RequireSuper>`) di `internal-app/`, sumber `osis_akses`. Jangan bypass guard ini.

## 7. Checklist sebelum bilang "selesai"

- [ ] File yang diubah sudah dibaca dulu & edit-nya minimal?
- [ ] Gak nyentuh folder legacy `osis/`?
- [ ] Gak ada secret / keystore yang kebaca atau ke-commit?
- [ ] Kalau edit `internal-app/`, `npm run typecheck` + `npm run build` sudah lolos?
- [ ] Kalau ubah precache `sw.js` root, versi `tarpan-vXXX` sudah naik?
- [ ] Kalau nambah halaman di `internal-app/`, guard RBAC + entri sidebar/router sudah ada?
- [ ] Kalau nambah tabel/kolom, file migrasi SQL sudah dibuat di `database/migrations/`?
- [ ] Kalau langkah besar, sudah konfirmasi ke owner dulu?
