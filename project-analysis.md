# Analisis Lengkap: OSIS TARPAN ONE

> Platform manajemen organisasi OSIS SMK Taruna Harapan 1 Cipatat — monorepo **Situs Publik & Legacy Vanilla JS** + **Portal Internal React/Vite PWA & Android TWA** + **Supabase** + **Cloudflare R2 & Worker**

- **Domain Publik:** `osistarpanone.my.id` (GitHub Pages)
- **Domain Internal App:** `app.osistarpanone.my.id` (Cloudflare Pages + Android TWA APK `id.my.osistarpanone.internal` v2.0.0 / `versionCode: 7`)
- **Terakhir disinkronkan:** 14 Desember 2026

---

## Ringkasan Umum

**OSIS TARPAN ONE** mengelola seluruh kebutuhan publik dan operasional pengurus OSIS dalam satu monorepo yang terdiri dari **tiga lapis klien** di atas satu backend bersama:

1. **Situs Publik (`index.html` + 7 halaman standalone)** — SPA hash-router (`12 view`: `home`, `pengurus`, `sekbid`, `galeri`, `feed`, `arsip`, `pelantikan`, `aspirasi`, `kontak`, `musik`, `informasi`, `pengaturan`) dan halaman standalone (`login.html`, `polling.html`, `hasil-wawancara.html`, `changelog.html`, `jepun.html`, `pengaturan.html`, `offline.html`). Dibangun dengan **vanilla HTML/CSS/JS tanpa build step**.
2. **Portal Internal OSIS v2 (`internal-app/`)** — aplikasi internal pengurus aktif berbasis **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + TanStack Query v5 + Radix UI + Vite PWA (`injectManifest`)** (`201` file TS/TSX = `72.281` baris, `16` file CSS = `5.250` baris), sekaligus dikemas sebagai **Android APK via TWA (Bubblewrap)** dengan notifikasi realtime **Web Push (VAPID) + FCM native Android**.
3. **Dashboard OSIS Legacy (`osis/*.html` — Frozen / Ditinggalkan)** — MPA vanilla lama (`25` halaman + `_template.html`). Sudah **tidak lagi dikembangkan** (hanya dibiarkan sebagai arsip/referensi lama; seluruh pengembangan internal OSIS berpusat di `internal-app/`).

---

## Arsitektur Sistem

```mermaid
flowchart TD
    subgraph PublicLegacy["Situs Publik & Legacy (GitHub Pages — osistarpanone.my.id)"]
        INDEX["Situs Publik SPA (index.html — 12 view)"]
        PUB["Standalone (login, polling, pengaturan, changelog, hasil-wawancara, jepun)"]
        OSIS_LEG["osis/*.html (Legacy/Frozen — arsip)"]
        SW_ROOT["sw.js (tarpan-v275, 145 precache) + outbox.js"]
    end

    subgraph InternalV2["Portal Internal v2 (Cloudflare Pages — app.osistarpanone.my.id)"]
        REACT["React 19 + Vite 6 + TS SPA (24 pages, 17 API)"]
        TWA["Android TWA APK v2.0.0 (id.my.osistarpanone.internal)"]
        SW_V2["internal-app/src/sw.ts (Workbox injectManifest + Push)"]
        QC["TanStack Query + localStorage SWR (query-cache.ts)"]
    end

    subgraph Backend["Backend & Infra Bersama"]
        SUPA["Supabase (PostgreSQL + Auth + RPC + RLS)"]
        R2["Cloudflare R2 (media.osistarpanone.my.id)"]
        WORKER["CF Worker (osis-media-presign.js — 1282 baris)"]
        CRON["Cron */30 menit (Pengingat Kalender)"]
        FCM["Web Push VAPID & FCM Native Android"]
    end

    INDEX --> SUPA
    PUB --> SUPA
    OSIS_LEG --> SUPA
    OSIS_LEG -->|"POST /presign"| WORKER
    SW_ROOT --> PublicLegacy

    TWA --> REACT
    REACT --> QC
    QC --> SUPA
    REACT -->|"POST /presign & /push-kirim"| WORKER
    SW_V2 --> InternalV2

    WORKER -->|"Validasi JWT & RBAC"| SUPA
    WORKER --> R2
    WORKER --> FCM
    CRON --> WORKER
```

---

## Tech Stack

| Layer | Situs Publik & Legacy (`root` & `osis/`) | Portal Internal v2 (`internal-app/`) |
|---|---|---|
| **Framework & Bahasa** | Vanilla HTML/CSS/JS (`74` file JS: `71` non-vendor = `69.107` baris + `3` vendor; `31` file CSS) | React 19.1, TypeScript 5.8, Vite 6.3, React Router 7 (`201` file TS/TSX = `72.281` baris; `16` CSS = `5.250` baris) |
| **Styling & UI** | CSS Neo-Brutalism (`style.css`, `dark.css`, `osis2.css`, Font Awesome 6.5) | Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI, Lucide React, Sonner, 15 stylesheet modular (`src/styles/`) |
| **State & Cache** | SWR `localStorage` (`osis_cache_v3_*` di `db.js`) + IndexedDB `osis_outbox` | TanStack Query v5 + sinkronisasi `localStorage` 0ms boot (`query-cache.ts`), 4 React Context |
| **PWA & Mobile** | `sw.js` (`tarpan-v275`, 145 entri `APP_SHELL`) + `manifest.webmanifest` | `vite-plugin-pwa` v2 (`injectManifest` dari `src/sw.ts`) + Android TWA APK (`twa/`, Bubblewrap v2.0.0) |
| **Hosting** | GitHub Pages (`osistarpanone.my.id`, push `main`) | Cloudflare Pages (`app.osistarpanone.my.id`, `_redirects` & `_headers`) + GitHub Releases (APK) |
| **Backend Bersama** | Supabase PostgreSQL + Auth + RPC `SECURITY DEFINER` + RLS + isolasi angkatan (`44` migrasi SQL) | Sama (berbagi database, auth, dan permission yang identik) |
| **Media & Notifikasi** | Cloudflare R2 (`media.osistarpanone.my.id`) via CF Worker SigV4 + Web Push VAPID | Sama + bridge **FCM native Android** di APK TWA & cron pengingat kalender |

---

## Struktur File Monorepo

```text
osistarpanone/
├── index.html                          # Situs publik SPA (2.755 baris, 12 view hash)
├── login.html                          # Login OSIS/Biasa + registrasi akun biasa
├── polling.html                        # E-voting Waketos
├── pengaturan.html                     # Pusat pengaturan perangkat, tema, cache & notif
├── hasil-wawancara.html                # Pengumuman hasil wawancara (publik)
├── changelog.html                      # Riwayat rilis (DB-driven)
├── jepun.html                          # Kuis huruf Jepang (standalone)
├── offline.html                        # Fallback offline PWA root
├── sw.js                               # Service Worker root (518 baris, tarpan-v275, 145 precache)
├── manifest.webmanifest                # Manifest PWA situs publik
├── CNAME                               # osistarpanone.my.id
├── AGENTS.md                           # Panduan kerja AI untuk monorepo
├── project-analysis.md                 # Dokumen analisis & peta arsitektur (file ini)
│
├── osis/                               # Dashboard OSIS Legacy (FROZEN — ditinggalkan, jangan diedit)
│   ├── _template.html, index.html, profil.html, migrasi.html
│   ├── kalender.html, agenda.html, informasi.html, anggota.html, poster.html
│   ├── program-bulanan.html, program-tahunan.html, notulensi.html, dokumen.html
│   ├── absensi.html, absensi-kegiatan.html, absensi-panitia.html
│   ├── keuangan.html, uang-kas.html, tabungan.html
│   ├── wawancara.html, hasil-wawancara.html, tes.html
│   └── users.html, akses.html, logs.html, notifikasi.html
│
├── assets/
│   ├── css/
│   │   ├── shared/                     # style.css (8.889), osis2.css (2.709), dark.css (1.059)
│   │   ├── public/                     # feed, hasil-wawancara, jepun, login, pengaturan, suara-musik (6 file)
│   │   └── osis/                       # 22 file CSS modul dashboard legacy
│   ├── js/
│   │   ├── core/                       # config.js, db.js (5.791), app.js, osis-auth.js, login.js
│   │   ├── shared/ui/                  # toast, notice, show-popup, dropdown, datepicker, context-menu, bottomnav, nav-atur
│   │   ├── shared/utilities/           # form-persist, site-edit, pengaturan (3.381), theme
│   │   ├── services/                   # upload, compress-video, visitor, aktivitas
│   │   ├── pwa/                        # pwa, outbox (1.816), push (939)
│   │   ├── public/                     # 15 modul situs publik & standalone
│   │   ├── osis/shell/                 # osis-sidebar (3.115), osis-header (1.400), osis-navbar (1.078), dashboard, osis-visitor
│   │   ├── osis/modules/               # 21 modul halaman dashboard legacy
│   │   ├── features/                   # evaluasi, formulir, form-publik, osis-menu, proker, task
│   │   └── vendor/                     # supabase.min.js, jsQR.min.js, qrcode.min.js
│   └── icons/, images/
│
├── internal-app/                       # Portal Internal OSIS v2 (React 19 + Vite 6 + TS + PWA)
│   ├── package.json                    # v2.0.0
│   ├── vite.config.ts                  # VitePWA injectManifest + manualChunks
│   ├── public/                         # _redirects, _headers, .well-known/assetlinks.json, icons, logo
│   ├── twa/                            # Project Android TWA / Bubblewrap (di-ignore Git!)
│   └── src/
│       ├── App.tsx                     # Router SPA + LIVE_PAGE_MAP + RequireAuth/RequireSuper
│       ├── sw.ts                       # Workbox SW + handler Web Push & notificationclick
│       ├── api/                        # 17 modul API Supabase & R2
│       ├── lib/                        # 14 utilitas inti (auth, config, r2, push, apk-update, query-cache, menu, dll)
│       ├── contexts/                   # AuthContext, ThemeContext, PreferencesContext, SidebarConfigContext
│       ├── hooks/                      # useAutoLoadMore, useOsisSplitScroll, useOverlayBackClose
│       ├── pages/                      # 24 halaman React
│       ├── components/                 # 134 komponen (osis/, layout/, ui/, dan 12 folder per-fitur)
│       ├── styles/                     # 15 file CSS modular + index.css
│       └── types/                      # auth.ts
│
├── database/migrations/                # 44 file migrasi SQL Supabase
├── worker/                             # Cloudflare Worker (osis-media-presign.js: 1.282 baris, wrangler.toml)
└── scripts/                            # 5 script CLI admin (Node.js)
```

---

## Portal Internal v2 (`internal-app/`)

### Status Migrasi Modul (`src/App.tsx` & `src/lib/menu.ts`)

- **Sudah Live (22 rute aktif):** Dashboard (`/`), Profil (`/profil`), Tema (`/tema`), Login (`/login`), Migrasi handoff (`/migrasi`), Kalender, Agenda, Informasi, Anggota, Program Bulanan, Program Tahunan, Poster, Absensi Rutin, Absensi Kegiatan, Absensi Panitia, Absensi QR standalone (`/absensi-qr`), Notulensi, Keuangan, Tabungan, Uang Kas, serta Super Admin Suite (`Users` + redirect `/akses` → `/users`, `Logs`, `Notifikasi`).
- **Masih `ModulePlaceholderPage` (4 modul):** `dokumen`, `wawancara`, `hasil-wawancara`, `tes` (menunggu giliran dibangun di `internal-app/`; `osis/` sudah frozen dan tidak lagi disentuh).

### Halaman (`internal-app/src/pages/` — 24 file)

| Halaman | File | Baris | Keterangan |
|---|---|---:|---|
| **Dashboard** | `DashboardPage.tsx` | 384 | Command center modular (`components/dashboard/`, 11 komponen), favorit, kutipan, kalender & ringkasan lintas modul |
| **Kalender** | `KalenderPage.tsx` | 792 | Gabungan jadwal, program & agenda; grid 3-bulan carousel live swipe (touch, mouse drag, & trackpad 2-jari) + range agenda 3 bulan |
| **Agenda** | `AgendaPage.tsx` | 759 | Default filter sekbid sendiri (bisa lihat lain), carousel filter sekbid di mobile tab 1, upload foto R2, prefill dari Kalender |
| **Informasi** | `InformasiPage.tsx` | 1.153 | Card Informasi Terbaru, daftar dikelompokkan per hari/tanggal, kartu resmi shareable (`?id=`), preview & CRUD |
| **Anggota** | `AnggotaPage.tsx` | 1.197 | Roster pengurus per periode tahun, filter kelas & jabatan, dropdown periode di tab pertama mobile |
| **Program Bulanan / Tahunan** | `ProgramBulananPage.tsx`, `ProgramTahunanPage.tsx` | 5 + 5 | Wrapper ke `components/program/ProgramBoard.tsx` (7 komponen), tampilan flat unboxed dengan header pemisah per bulan/tahun |
| **Poster** | `PosterPage.tsx` | 559 | Feed 1-kolom ala IG (unboxed, caption 4 baris, deskripsi kanan di desktop), modal detail split 2-kolom besar ala IG + menu `⋮` |
| **Absensi Rutin & Kegiatan** | `AbsensiPage.tsx`, `AbsensiKegiatanPage.tsx` | 5 + 5 | Wrapper ke `components/absensi/AbsensiManager.tsx` (28 komponen), kebab menu animasi di pojok kanan atas (`Edit Kegiatan`, `Edit Pengurus`, `Absen Langsung`, `Hapus`) |
| **Absensi Panitia** | `AbsensiPanitiaPage.tsx` | 1.201 | Checklist panitia per acara & Sie, paste multi-nama, integrasi QR |
| **Absensi QR** | `AbsensiQrPage.tsx` | 1.372 | Halaman QR standalone (shortcut TWA `Scan QR`), operator sesi QR, scan kamera (`jsqr` lazy chunk), & kartu QR |
| **Notulensi** | `NotulensiPage.tsx` | 659 | Card Notulensi Terbaru, daftar dikelompokkan per hari/tanggal, mode baca penuh (`?id=`), tindak lanjut, lampiran R2 & lightbox |
| **Keuangan** | `KeuanganPage.tsx` | 857 | Buku kas unboxed per transaksi dibagi per tanggal, lazy-load scroll, ringkasan kategori & chart rekap per bulan, bukti nota R2 |
| **Tabungan** | `TabunganPage.tsx` | 767 | Daftar penabung unboxed, accordion animasi 2-fase, maks 5 hari default + `Lihat semua`, auto-buka tabungan sendiri untuk user biasa, grafik ringkasan |
| **Uang Kas** | `UangKasPage.tsx` | 931 | Kas mingguan FIFO, progress bar 5-warna (0–100%), sheet detail 1-tap setor instan, edit catatan inline, `Skip Kas / Catat Manual / Selesai`, mode default milik sendiri + FAB toggle untuk user biasa |
| **Super Admin Users & Akses** | `SuperAdminUsersPage.tsx` | 727 | CRUD akun OSIS, matriks hak akses (`/akses` redirect ke sini), & kelola angkatan |
| **Super Admin Logs** | `SuperAdminLogsPage.tsx` | 827 | Monitor aktivitas & perangkat sedang online |
| **Super Admin Notifikasi** | `SuperAdminNotifikasiPage.tsx` | 969 | Broadcast Web Push (VAPID) + FCM native Android, preview, status perangkat & target |
| **Profil Saya** | `ProfilPage.tsx` | 1.832 | Identitas, foto profil R2, ganti username/password, status notifikasi HP, & info/cek update APK Android |
| **Tema & Tampilan** | `TemaPage.tsx` | 747 | Mode terang/gelap, preset warna aksen, pola latar (`patterns.css`), & preferensi UI |
| **Login & Migrasi** | `LoginPage.tsx`, `MigrasiPage.tsx` | 331 + 241 | Login pengurus (`osis_users`), self-heal auth link, & handoff token auto-login dari dashboard legacy (`osis/migrasi.html`) |
| **Placeholder** | `ModulePlaceholderPage.tsx` | 111 | Fallback untuk 4 modul yang belum dipindah (`dokumen`, `wawancara`, `hasil-wawancara`, `tes`) |

### API, Core Lib & Komponen Shared `internal-app/`

- **API (`src/api/` — 17 file):** `absensi.ts` (992), `uang-kas.ts` (701), `superadmin.ts` (555), `keuangan.ts` (541), `profil.ts` (531), `notulensi.ts` (329), `tabungan.ts` (314), `dashboard.ts` (284), `agenda.ts` (268), `sidebar.ts` (250), `kalender.ts` (197), `poster.ts` (136), `informasi.ts` (120), `preferences.ts` (114), `program.ts` (112), `visitor.ts` (99), `anggota.ts` (84).
- **Core Lib (`src/lib/` — 14 file):**
  - `push-api.ts` (628) — subscribe/unsubscribe Web Push VAPID, bridge token **FCM native Android** (`fcm-native`), kirim push manual.
  - `sidebar-config.ts` (534), `menu.ts` (479), `sidebar-icons.ts` (309) — konfigurasi menu & grup sidebar (sinkron `site_content`).
  - `r2.ts` (404) — kompresi gambar, auto-thumbnail `-thumb.jpg`, presigned upload/delete R2 via Worker.
  - `auth-api.ts` (256), `migrasi-handoff.ts` (78) — Supabase Auth, `akses_saya`, & handoff login lintas domain.
  - `route-preload.ts` (159), `query-cache.ts` (130), `apk-update.ts` (116), `aktivitas.ts` (80), `supabase.ts` (44), `config.ts` (35), `utils.ts` (22).
- **Komponen UI OSIS (`src/components/osis/` — 9 file):**
  - `OsisKit.tsx` (`OsisHero`, `OsisWorkspace`, mobile tabs non-sticky, `OsisPanel`, `OsisGoPill`), `OsisSheet.tsx` (bottom sheet / drawer form), `OsisDetailDialog.tsx`, `OsisDatePicker.tsx` (kalender 3-panel carousel touch/drag/trackpad 2-jari + clock-app vertical scroll wheel jam/menit), `OsisDropdown.tsx`, `OsisSearchBar.tsx`, `OsisFab.tsx`, `OsisContextMenu.tsx`, `OsisSkeleton.tsx`.
- **Layout (`src/components/layout/` — 10 file):** `AppShell`, `Sidebar` (+ `SidebarEditList`, `SidebarGroupSheet`, `SidebarItemSheet`), `Header`, `MobileBottomNav`, `SimulasiDialog`, `VisitorPopup`, `NotifPermissionModal`.
- **Bundle Splitting (`vite.config.ts`):** `vendor-react`, `vendor-supabase`, `vendor-query`, `vendor-ui`, `vendor-icons`, plus lazy-isolated `vendor-jsqr` dan `vendor-qrcode`.

---

## Sistem Autentikasi & Otorisasi

```mermaid
flowchart TD
    A["User buka aplikasi"] --> B{"Sudah login?"}
    B -- Tidak --> C["Redirect login.html / /login"]
    C --> D{"Login / Daftar"}
    D -->|"Login OSIS"| E["Cek osis_users by auth_id"]
    D -->|"Daftar Biasa"| F["Buat biasa_users (Siswa umum)"]
    E --> G["mode: osis (Dashboard + Publik)"]
    F --> H["mode: biasa (Fitur publik saja)"]
    G --> I{"Cek hak_akses (osis_akses)"}
    I -->|"super: true"| J["Full access + lintas angkatan + Simulasi Role"]
    I -->|"halaman tertentu"| K["Tulis sesuai permission & angkatan"]
    I -->|"Tidak ada akses"| L["Read-only / blokir tulis"]
```

| Aspek | Detail |
|---|---|
| **Akun OSIS** | Pengurus OSIS → tabel `osis_users` → email sintetis (`<username>@osistarpanone.my.id` / fallback `osis-<id>@osistarpanone.my.id`) |
| **Akun Biasa** | Siswa umum → tabel `biasa_users` → email sintetis `biasa-<id>@osistarpanone.my.id` (hanya fitur situs publik) |
| **Session & Boot** | Supabase Auth JWT + sinkronisasi cache lokal untuk render instan + background revalidation (`OsisAuth.syncAuth()` / `AuthContext`) |
| **RBAC & Guard** | Legacy: `OsisAuth.bisa()` / `OsisAuth.butuh()`; React: `useAuth().bisa()` / `butuh()` / `<RequireSuper>` — sumber `osis_akses` via RPC `akses_saya` |
| **Simulasi Role** | Super Admin dapat menguji tampilan sebagai role/sekbid/angkatan lain tanpa logout (`SimulasiDialog.tsx` / `osis-auth.js`) |
| **Handoff Migrasi** | `osis/migrasi.html` → `/migrasi` (`migrasi-handoff.ts`) untuk memindahkan sesi login pengurus dari domain utama ke `app.osistarpanone.my.id` |

---

## Modul Situs Publik & Legacy (`assets/js/` — 74 file JS, 31 file CSS)

Total kode JS non-vendor di root: **`71` file (`69.107` baris)** + `3` vendor minified (`supabase.min.js`, `jsQR.min.js`, `qrcode.min.js`).

### Dashboard Legacy (`assets/js/osis/` — 26 file, Frozen / Arsip Referensi)

- **Shell (`5` file):** `osis-sidebar.js` (3.115), `osis-header.js` (1.400), `osis-navbar.js` (1.078), `dashboard.js` (1.020), `osis-visitor.js` (354).
- **Modules (`21` file):** `wawancara.js` (3.065), `tes.js` (2.784), `absensi.js` (2.147), `absensi-qr.js` (1.794), `uang-kas.js` (1.755), `kalender.js` (1.676), `absensi-panitia.js` (1.616), `keuangan.js` (1.594), `agenda.js` (1.274), `tabungan.js` (1.218), `anggota.js` (937), `informasi.js` (867), `dokumen.js` (836), `notulensi.js` (828), `osis-users.js` (660), `program.js` (594), `profil.js` (529), `poster.js` (403), `akses.js` (372), `logs.js` (268), `notifikasi.js` (236).

### Situs Publik & Standalone (`assets/js/public/` — 15 file)

`arsip.js` (1.456), `feed.js` (1.081), `hasil-wawancara.js` (1.005), `informasi-view.js` (971), `pengurus.js` (932), `lagu.js` (779), `kegiatan.js` (762), `aspirasi.js` (719), `home.js` (718), `galeri.js` (615), `polling.js` (529), `prestasi.js` (495), `changelog.js` (434), `jepun.js` (326), `sekbid.js` (118).

### Core, Shared, Services, PWA & Features (`30` file non-vendor)

- **Core (`5`):** `db.js` (5.791 — CRUD RPC, SWR Cache v3, `DbScope`, kompresi gambar/thumb, presign R2), `osis-auth.js` (828), `app.js` (763), `login.js` (486), `config.js` (25).
- **Shared UI (`8`):** `datepicker.js` (1.097), `context-menu.js` (941), `show-popup.js` (880), `nav-atur.js` (501), `dropdown.js` (442), `bottomnav.js` (307), `notice.js` (192), `toast.js` (49).
- **Shared Utilities (`4`):** `pengaturan.js` (3.381), `site-edit.js` (1.171), `form-persist.js` (147), `theme.js` (88).
- **Services (`4`):** `compress-video.js` (816), `upload.js` (666), `visitor.js` (475), `aktivitas.js` (139).
- **PWA (`3`):** `outbox.js` (1.816), `push.js` (939), `pwa.js` (316).
- **Features arsip (`6`):** `formulir.js` (1.143), `evaluasi.js` (775), `proker.js` (694), `task.js` (519), `form-publik.js` (307), `osis-menu.js` (53).

---

## Database (Supabase PostgreSQL)

Seluruh perubahan skema terlacak dalam **`44` file migrasi SQL** di `database/migrations/` (termasuk keamanan auth/RLS, isolasi angkatan, absensi kegiatan/panitia/QR v2, kalender, notulensi, uang kas skip/blok & sinkronisasi keuangan, tes/kuesioner 60 soal, wawancara, preferensi user, dan sidebar internal).

| Domain | Tabel Utama (`public`) |
|---|---|
| **Auth, RBAC & Angkatan** | `osis_users`, `biasa_users`, `osis_akses`, `jabatan_akses`, `osis_super_admins`, `angkatan`, `periode`, `user_preferences` |
| **Pengurus & Anggota** | `pimpinan`, `pengurus`, `sekbid`, `anggota`, `pelantikan`, `pelantikan_minta` |
| **Absensi & QR** | `osis_absensi`, `osis_absensi_config`, `osis_absensi_qr_rahasia`, `osis_absensi_qr_sesi`, `osis_absensi_qr_kartu`, `osis_absensi_panitia*` |
| **Keuangan & Tabungan** | `osis_kas`, `osis_saldo_awal`, `osis_uang_kas_config`, `osis_uang_kas_setoran`, `osis_tabungan` |
| **Operasional OSIS** | `osis_kalender`, `sekbid_agenda`, `program`, `osis_dokumen`, `rapat_notulensi`, `informasi`, `poster` |
| **Wawancara & Tes** | `wawancara_calon`, `wawancara_pertanyaan`, `wawancara_sesi`, `wawancara_sesi_petugas`, `wawancara_jawaban`, `wawancara_urutan`, `wawancara_turunan`, `wawancara_dokumentasi`, `osis_tes*` |
| **Konten & Fitur Publik** | `gallery`, `arsip`, `kegiatan`, `prestasi`, `feed_posts`, `feed_likes`, `feed_comments`, `informasi_publik`, `aspirasi`, `lagu_requests`, `polling_kandidat`, `polling_suara`, `changelog`, `web_foto`, `site_content`, `pengaturan` |
| **Monitoring & Push** | `visitor`, `osis_visitor`, `aktivitas`, `push_subscriptions` |

> [!NOTE]
> Seluruh RPC penulisan wajib menyertakan `p_user_id` — PostgreSQL memverifikasi identitas `auth.uid()` dan hak akses di sisi server.

---

## Cloudflare Worker & R2 (`worker/osis-media-presign.js` — 1.282 baris)

- **Zero-dependency SigV4** menggunakan Web Crypto API untuk menerbitkan presigned URL `PUT`/`DELETE` langsung ke Cloudflare R2 (`media.osistarpanone.my.id`).
- **Validasi JWT & RBAC Supabase** per path/folder (`25` folder pada `FOLDER_BOLEH`, `11` tipe MIME pada `CONTENT_BOLEH`). Satu-satunya jalur publik tanpa login adalah `PUT` ke pola `formulir/f-<id>-<ts>.<ext>`.
- **Dual Push Engine:** mendukung **Web Push murni (VAPID ES256)** sekaligus **Firebase Cloud Messaging (FCM v1 OAuth2)** untuk perangkat Android TWA (`https://fcm-native.osistarpanone.internal/token/...`).
- **Cron Terjadwal (`*/30 * * * *` di `wrangler.toml`):** `jalankanCronKalender(env)` mengecek pengingat otomatis Kalender OSIS (H-1 malam, Hari-H pagi, & 1 jam sebelum mulai) lalu mengirim push ke target sekbid/pengurus terkait.

| Endpoint / Trigger | Method | Fungsi |
|---|---|---|
| `/presign` | `POST` | Terbitkan presigned URL `PUT` atau `DELETE` langsung ke Cloudflare R2 |
| `/push-kirim` | `POST` | Kirim notifikasi Web Push (VAPID) + FCM native ke target (`publik` / `osis` / `semua` / target kalender) |
| `/push-status` | `GET` | Cek status konfigurasi VAPID & FCM Worker, jumlah subscriber, serta daftar perangkat (khusus Super Admin) |
| `scheduled` | Cron `*/30 * * * *` | Pengingat otomatis jadwal Kalender OSIS |

---

## PWA, Offline-First & Android TWA

| Sisi | Mekanisme |
|---|---|
| **Situs Publik & Legacy (`sw.js`)** | Cache `tarpan-v275`, precache `145` entri `APP_SHELL`, navigasi network-first, aset lokal SWR, API Supabase network-only, plus **IndexedDB Outbox** (`assets/js/pwa/outbox.js`, `MAX_TRIES = 8`) & SWR cache `osis_cache_v3_*`. |
| **Portal Internal (`internal-app/src/sw.ts`)** | `vite-plugin-pwa` mode `injectManifest` (Workbox precache ber-hash otomatis, `skipWaiting` + `clientsClaim`), SPA fallback ke `/index.html` (kecuali `/.well-known/` & `/api/`), runtime cache Google Fonts & gambar R2 (maks 120 entri / 14 hari), handler `push` + `notificationclick`. |
| **Cache Instan 0ms (`query-cache.ts`)** | Hydrate & persist cache TanStack Query ke `localStorage` sebelum render pertama agar reload/buka app terasa instan. |
| **Android TWA APK (`internal-app/twa/`)** | Dibangun dengan Bubblewrap CLI (`id.my.osistarpanone.internal`, `app.osistarpanone.my.id`, Digital Asset Links di `public/.well-known/assetlinks.json`), versi `2.0.0` (`appVersionCode: 7`), mendukung app shortcuts (`Scan QR`, `Absensi`, `Kalender`, `Keuangan`), notifikasi FCM native, dan deteksi update APK otomatis (`apk-update.ts` → GitHub Releases). |

---

## Design System (Neo-Brutalism + Dark Mode)

- **Identitas Visual:** Border tebal `2.5–3px solid var(--bd)` / `var(--ink)`, hard offset shadow (`5px 5px 0 var(--sh)`), radius bento `22px`, tipografi **Outfit** (400–900).
- **Palet Inti:** Merah primer (`#e11d2e`), kuning aksen (`#ffd11a`), kertas hangat (`#fffdfa` / `#f5efea`), tinta gelap (`#1a1314`), hijau status (`#1a7f37`), plus token warna semantik (`--tone-red-*`, `--tone-blue-*`, `--tone-amber-*`, `--tone-green-*`, `--tone-purple-*`) yang otomatis beradaptasi di **Dark Mode** (`dark.css` di root & `src/styles/tokens.css` + `TemaPage.tsx` di `internal-app/`).
- **Stylesheet:**
  - Root (`31` file CSS): `shared/style.css` (8.889 baris), `shared/osis2.css` (2.709), `shared/dark.css` (1.059), `6` CSS publik, `22` CSS modul `osis/`.
  - `internal-app/` (`16` file CSS = `5.250` baris): `index.css` + `15` file modular di `src/styles/` (`tokens`, `base`, `patterns`, `animations`, `header`, `bottom-nav`, `workspace`, `search-filter`, `fab-sheet`, `detail-modal`, `dropdown`, `datepicker`, `context-menu`, `login`, `shared-modules`).

---

## Tools Admin (Node.js CLI — `scripts/`)

| Script | Fungsi |
|---|---|
| `scripts/migrasi-auth-bulk.mjs` | Migrasi akun lama → Supabase Auth, generate email sintetis |
| `scripts/reset-password.mjs` | Reset password via Supabase Admin API |
| `scripts/migrate-supabase-to-r2.mjs` | Pindahkan media dari bucket lama Supabase Storage ke Cloudflare R2 |
| `scripts/backfill-thumb.mjs` | Generate thumbnail `-thumb.jpg` untuk foto lama di R2 |
| `scripts/gen-vapid.cjs` | Generate keypair VAPID P-256 untuk Web Push |
