# AGENTS.md — OSIS TARPAN ONE

> Halo AI. Baca file ini dulu sebelum ngapa-ngapain. Repo ini monorepo React + Vite + TypeScript dengan dua aplikasi aktif (`public-app/` dan `internal-app/`), ditambah Cloudflare Worker, migrasi Supabase, dan script CLI. Sudah tidak ada file `.html` / JS vanilla mentah di root maupun folder legacy `osis/`.

## 1. Ini proyek apa

**OSIS TARPAN ONE** — platform web & aplikasi manajemen OSIS SMK Taruna Harapan 1 Cipatat.

Ada **dua aplikasi aktif**:
1. **Situs Publik (`public-app/` → `osistarpanone.my.id`)** — SPA publik (beranda, pengurus, sekbid, galeri, feed, arsip, pelantikan, aspirasi, kontak, musik, informasi, login, changelog publik, polling, pengaturan situs publik). Stack: **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + TanStack Query v5 + React Router v7 + Vite PWA (`injectManifest`)**. Hosting: **Cloudflare Pages** (project `osistarpanone`, root directory `public-app`).
2. **Portal Internal OSIS v2 (`internal-app/` → `app.osistarpanone.my.id`)** — aplikasi pengurus aktif (**React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + TanStack Query v5 + Radix UI + Vite PWA `injectManifest`**) sekaligus dibungkus jadi **Android APK via TWA** (`id.my.osistarpanone.internal`, Bubblewrap di `internal-app/twa/`). Termasuk rute akses publik tanpa login: `/migrasi`, `/absen/:kode`, `/quiz/:kode`, dan `/hasil/:slug?/:action?` (pengumuman hasil wawancara). Hosting: **Cloudflare Pages** (project `osis-tarpan-app`, root directory `internal-app`).

Backend bersama: **Supabase** (Postgres + Auth + RPC + RLS), **Cloudflare R2** untuk media via **Cloudflare Worker** (`worker/osis-media-presign.js` — R2 presign SigV4, Web Push VAPID + FCM native Android, & Cron pengingat kalender).

## 2. Struktur penting

```text
# Situs Publik (React + TS + Vite + PWA) — osistarpanone.my.id
public-app/
├── package.json                        # React 19, Vite 6, Tailwind v4, TanStack Query, Vite PWA
├── vite.config.ts                      # Config Vite, manualChunks, & VitePWA injectManifest
├── src/App.tsx                         # Router SPA publik + HashRouteBridge + redirect .html lama
├── src/sw.ts                           # Service Worker public-app (Workbox)
├── src/lib/config.ts                   # Config publik (Supabase, R2, Worker, VAPID)
├── src/api/*.ts                        # Modul API publik (home, galeri-arsip, feed, komunitas, changelog, standalone)
├── src/pages/*.tsx                     # 15 halaman publik (Home, Pengurus, Sekbid, Galeri, Feed, Arsip, Pelantikan, Aspirasi, Kontak, Musik, Informasi, Login, Changelog, Polling, Pengaturan)
├── src/components/                     # PublicShell, StandaloneTopNav, BottomNav, LightboxModal, MediaThumb, ContextMenu, VisitorPopup, home/*
├── src/styles/                         # Design system neo-brutalism (style.css, feed, suara-musik, login, changelog, polling, pengaturan, dark.css)
└── public/                             # _redirects, _headers, robots.txt, sitemap.xml, icons

# Portal Internal OSIS v2 (React + TS + Vite + PWA + TWA) — app.osistarpanone.my.id
internal-app/
├── package.json                        # React 19, Vite 6, Tailwind v4, TanStack Query, Vite PWA (v2.0.0)
├── vite.config.ts                      # Config Vite, manualChunks, & VitePWA injectManifest
├── src/App.tsx                         # Router SPA internal + rute publik (/absen/:kode, /quiz/:kode, /hasil/:slug?/:action?)
├── src/sw.ts                           # Service Worker internal-app (Workbox + Web Push)
├── src/lib/config.ts                   # Config publik + metadata versi APK terbaru
├── src/lib/menu.ts                     # Definisi grup & modul sidebar
├── src/api/*.ts                        # Modul API Supabase + R2
├── src/pages/*.tsx                     # Halaman internal + halaman publik (AbsenPublikPage, QuizPublikPage, HasilWawancaraPublikPage)
├── src/components/osis/                # Komponen UI OSIS (OsisKit, OsisSheet, OsisDetailDialog, OsisDatePicker, OsisDropdown, OsisSearchBar, OsisFab, OsisContextMenu)
├── src/styles/                         # File CSS modular (tokens, workspace, datepicker, detail-modal, dll)
├── public/                             # _redirects, _headers, .well-known/assetlinks.json, icons
└── twa/                                # Project Android TWA/APK (di-ignore Git — JANGAN commit/baca keystore!)

# Backend & Tooling
.github/workflows/auto-changelog.yml    # GitHub Actions: auto-rilis changelog ke Supabase saat push/tag/manual
worker/osis-media-presign.js            # CF Worker: /presign R2, /push-kirim (VAPID+FCM), /push-status, Cron kalender
worker/wrangler.toml                    # Config Worker + cron */30 * * * *
database/migrations/                    # File migrasi SQL Supabase
scripts/auto-changelog.mjs              # Script zero-dep auto-changelog (support dry-run lokal)
scripts/*.mjs, *.cjs                    # Script CLI admin lain (Node)
```

Peta lengkap modul & arsitektur ada di `project-analysis.md`.

## 3. Cara jalanin & workflow

### A. Situs Publik (`public-app/`)
- Jalanin dev server: `cd public-app` lalu `npm run dev` (port `5174` / default Vite).
- **Verifikasi wajib tiap selesai edit:** jalankan `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`) dan `npm run build` (`tsc -b && vite build` — sekaligus build `dist/sw.js`).
- **Deploy:** Cloudflare Pages auto-build dari folder `public-app/` (`osistarpanone` → `osistarpanone.my.id`). Jangan commit `public-app/dist/`.
- **PWA publik:** otomatis via `vite-plugin-pwa` (`injectManifest` dari `src/sw.ts`), gak perlu bump versi cache manual.

### B. Portal Internal (`internal-app/`)
- Jalanin dev server: `cd internal-app` lalu `npm run dev` (port `5173`).
- **Verifikasi wajib tiap selesai edit:** jalankan `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`) dan `npm run build` (`tsc -b && vite build` — sekaligus build `dist/sw.js`).
- **Deploy:** Cloudflare Pages auto-build dari folder `internal-app/` (`osis-tarpan-app` → `app.osistarpanone.my.id`). Jangan commit `internal-app/dist/`.
- **PWA internal:** otomatis via `vite-plugin-pwa` (`injectManifest` dari `src/sw.ts`), gak perlu bump versi cache manual.

### C. Worker, Versi & Auto-Changelog
- **Shell lokal owner:** Windows PowerShell 5.1 (jangan pakai `&&`/`||` atau command Linux mentah; pakai `;` + cek `$LASTEXITCODE`).
- **Worker:** deploy manual via `cd worker && npx wrangler deploy` (tanya owner dulu sebelum deploy).
- **Gak ada unit test otomatis.** Verifikasi = `npm run typecheck` + `npm run build`, cek logika ulang, lalu cek di browser (console, light/dark mode, mobile viewport, & network ke Supabase/R2).
- **Versi & Auto-Changelog (GitHub Actions):**
  - Sumber tunggal changelog adalah tabel `public.changelog` di Supabase (`scope`: `publik`, `internal`, atau `keduanya`). Gak ada file changelog lokal.
  - Sudah ada pipeline otomatis di `.github/workflows/auto-changelog.yml` + `scripts/auto-changelog.mjs` yang langsung insert ke `public.changelog` tiap push ke `main`:
    - `fix:` / `perf:` / `revert:` → auto-bump **patch** (`vX.X.1`)
    - `feat:` → auto-bump **minor** (`vX.1.0`)
    - `feat!:` atau `BREAKING CHANGE:` → auto-bump **major** (`vX.0.0`)
    - `chore:` / `docs:` / `style:` / `ci:` / commit biasa / `[skip changelog]` → **auto-skip** (aman, tidak bikin Actions merah)
    - Tag `[changelog]` → paksa masuk changelog walau bukan `feat:`/`fix:`.
  - Untuk commit rilis, tulis pesan Conventional Commits bahasa Indonesia yang rapi + paragraf deskripsi singkat + bullet `- ...` di body (otomatis jadi `judul`, `deskripsi`, & `sorotan`).
  - **Jangan insert manual dobel ke DB** kalau commit-nya memang bakal memicu auto-changelog saat push. Preview lokal bisa lewat `node scripts/auto-changelog.mjs --mode manual --dry-run`.
  - Git tag `v*.*.*` juga memicu rilis (tag APK yang lebih kecil dari versi web terbaru otomatis di-skip), dan ada tombol manual **Run workflow** di GitHub Actions.

## 4. Aturan kerja AI (wajib)

1. **Baca dulu baru ngomong.** Jangan nebak isi file. Pakai `read`/`grep` buat cek file asli sebelum jawab atau edit. Kalau belum baca, bilang belum baca.
2. **Tahu kapan diskusi vs kapan langsung gas.**
   - **Saat langkah besar / berisiko** (ubah auth, ubah skema/tulis DB, hapus banyak file, refactor >2 file yang belum diminta eksplisit, deploy) → berhenti, jelasin rencana singkat, tunggu ACC.
   - **Saat owner nanya pendapat** (*"mending gimana"*, *"worth it gak"*): kasih pro/kontra **jujur** (termasuk minusnya, jangan yes-man) + **1 rekomendasi paling masuk akal**.
   - **Saat owner udah bilang *"gasss"* / *"kerjain"* atau nitip tugas:** eksekusi tuntas sampai build + QA beres, jangan bolak-balik berhenti nanya hal sepele.
3. **Prinsip 1:1 dulu saat migrasi/refactor.** Kalau owner minta pindahin halaman atau refactor teknis, jaga tampilan & perilaku **identik 1:1** dulu. Jangan ikut rombak desain kecuali owner eksplisit minta *"rapihin"* atau *"perbagus"*.
4. **Edit kecil, rapi & anti-kode-mati.** Pakai `edit` dengan target sekecil mungkin. Jangan rewrite 1 file gede kalau cuma ubah 5 baris. Kalau memindahkan fitur, rencanakan bersih-bersih zero-downtime (deploy baru dulu → pastikan live → baru hapus legacy) biar repo tetap bersih tanpa file mati.
5. **Clean URL & rute eksplisit.** Fitur/halaman baru pakai clean URL tanpa `.html` atau query berantakan (tetap jaga redirect backward-compat kalau menggantikan URL lama). Di `internal-app/`, catch-all `*` mengarah ke `NotFoundPage` (404), jadi tiap halaman/sub-route baru wajib didaftarkan eksplisit di `internal-app/src/App.tsx`.
6. **Verifikasi tiap selesai.**
   - Edit `public-app/` atau `internal-app/`: wajib lolos `npm run typecheck` + `npm run build`.
   - Perubahan UI: cek konsistensi light & dark mode + layout mobile, jangan sampai ada elemen dobel atau overflow.
   - Klaim "beres" hanya kalau sudah dicek.
7. **Jangan halu URL / API.** Jangan karang endpoint, nama tabel, atau nama RPC. Cek `public-app/src/api/`, `internal-app/src/api/`, `src/lib/config.ts`, atau `database/migrations/` dulu.
8. **Commit sadar Auto-Changelog.** Saat diminta commit & push, cek `git status` dulu (pastikan gak bawa file rahasia / perubahan nyasar), pilih prefix Conventional Commits yang pas (`feat:`/`fix:`/`perf:` vs `chore:`/`docs:`), dan tulis pesan bahasa Indonesia yang bersih supaya langsung rapi kalau masuk changelog otomatis.
9. **Bahasa:** jawab santai bahasa Indonesia (gaya owner: `gw` / `lu`), singkat, to-the-point, langsung ke inti tanpa basa-basi panjang. Komen kode juga singkat, jangan curhat di komen.

## 5. Batasan & safety (jangan dilanggar)

- **JANGAN sentuh / baca isi secret:** `.env`, `.env.*`, `worker/.dev.vars`, `opencode.json`, serta file kredensial/signing di `internal-app/twa/` (`.keystore`, `.jks`, `keystore-credentials*`, `google-services.json`). Kalau butuh config, baca `public-app/src/lib/config.ts` atau `internal-app/src/lib/config.ts` aja (key publik, aman).
- **JANGAN commit secret atau build artifact:** key private, `service_role`, VAPID private, S3 secret, `FCM_SERVICE_ACCOUNT` hanya di Worker secret / env. Folder `public-app/dist/`, `internal-app/dist/`, `internal-app/twa/`, dan `internal-app/twa-tools/` tidak di-commit.
- **Hati-hati dengan file tulang punggung:** `public-app/src/lib/config.ts`, `public-app/src/contexts/AuthContext.tsx`, `public-app/src/sw.ts`, `internal-app/src/lib/config.ts`, `internal-app/src/contexts/AuthContext.tsx`, `internal-app/src/sw.ts`, `worker/`. Ubah hanya kalau diminta eksplisit + sudah konfirmasi.
- **Storage:** upload baru WAJIB via R2 presign (`R2_ENABLED = true`). Bucket Supabase `osis-media` itu LEGACY, cuma fallback baca, jangan dipakai buat upload baru.
- **CSS:** jaga design system neo-brutalism — border tebal `2.5-3px solid var(--bd)` / `var(--ink)`, hard shadow (`5px 5px 0 var(--sh)`), radius bento `22px`, font Outfit, dukung light & dark mode via CSS variables (`public-app/src/styles/style.css` + `dark.css`; `internal-app/src/styles/tokens.css`). Di `public-app/src/index.css`, `dark.css` wajib selalu paling akhir. Jangan ganti palet seenaknya.
- **UI wajib pakai bawaan:**
  - **`public-app/`:** komponen bersama (`PublicShell`, `StandaloneTopNav`, `BottomNav`, `LightboxModal`, `MediaThumb`, `ContextMenu`) dan toast `sonner`.
  - **`internal-app/`:** `OsisSheet`, `OsisDetailDialog`, `OsisDropdown`, `OsisDatePicker`, `OsisSearchBar`, `OsisFab`, `OsisContextMenu`, `OsisKit`, `ConfirmDialog`, dan toast `sonner`. Jangan bikin modal / toast / alert sendiri.

## 6. Aturan database (Supabase)

- **Read bebas:** boleh `SELECT` / inspect tabel / cek skema via MCP Supabase kapan aja buat jawab pertanyaan.
- **Write wajib tanya dulu:** `INSERT`, `UPDATE`, `DELETE`, DDL (`CREATE/ALTER/DROP`), RPC yang nulis, atau merge branch — SELALU konfirmasi ke owner dulu, jelasin SQL-nya apa.
- **Jangan DDL langsung dari chat kalau bisa dihindari.** Prefer bikin file migrasi di `database/migrations/migrasi-xxx.sql` biar ketrack, terus owner yang apply.
- **Setiap RPC kirim `p_user_id`.** Itu pola auth di `public-app/src/api/` & `internal-app/src/api/` — PostgreSQL yang verify permission. Jangan hapus parameter itu.
- **Auth dual-tier, jangan dicampur:**
  - Pengurus → `osis_users` → email sintetis (`<username>@osistarpanone.my.id` / `osis-<id>@osistarpanone.my.id`) → `mode: osis`.
  - Siswa umum → `biasa_users` → email sintetis `biasa-<id>@...` → `mode: biasa` (cuma fitur publik).
  - RBAC via `useAuth()` (`bisa` / `butuh` / `<RequireSuper>`), sumber `osis_akses`. Jangan bypass guard ini.

## 7. Checklist sebelum bilang "selesai"

- [ ] File yang diubah sudah dibaca dulu & edit-nya minimal?
- [ ] Gak ada secret / keystore yang kebaca atau ke-commit?
- [ ] Kalau edit `public-app/` atau `internal-app/`, `npm run typecheck` + `npm run build` sudah lolos (plus cek light/dark mode & mobile kalau ubah UI)?
- [ ] Kalau nambah halaman/sub-route di `internal-app/`, guard RBAC + entri sidebar + rute eksplisit di `App.tsx` sudah ada (tidak jatuh ke 404)?
- [ ] Kalau nambah tabel/kolom, file migrasi SQL sudah dibuat di `database/migrations/`?
- [ ] Kalau diminta commit & push, prefix Conventional Commits (`feat:`/`fix:`/`chore:`) sudah sesuai kebutuhan auto-changelog?
- [ ] Kalau langkah besar / tulis DB, sudah konfirmasi ke owner dulu?
