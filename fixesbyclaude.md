# Audit Migrasi Internal OSIS (`osis/` → `internal-app/`)

> Dokumen audit menyeluruh untuk mencapai **tampilan 1:1 dengan `osis/` legacy** (Neo-Brutalism: border `2.5–3px solid var(--bd)`, hard shadow, radius bento `22px`, font Outfit, split-scroll 70/30, bottom-sheet, capsule bottom-nav) sekaligus **arsitektur sistem yang lebih cepat, aman, modular, dan tahan banting**.
>
> Hasil pengecekan langsung codebase pada **5 Desember 2026** (`tsc -p tsconfig.app.json --noEmit` lolos exit 0, belum ada test otomatis).

---

## 1. Ringkasan Status Migrasi

| Kategori | Jumlah | Status |
|---|---|---|
| Total modul internal legacy (`osis/*.html`, tanpa `_template.html`) | **24 modul** | — |
| Sudah punya halaman React + API (`internal-app/src/pages`) | **15 modul** | Live, tapi banyak gap visual 1:1, bug z-index, cache invalidation bolong, & fitur legacy belum kebawa |
| Belum dimigrasi (masih `ModulePlaceholderPage`) | **9 modul** | Notulensi, Dokumen, Akses, Akun OSIS (Users), Logs, Kirim Notifikasi, Hasil Wawancara, Wawancara, Tes & Kuis |
| Infrastruktur lintas-modul (PWA, Outbox, Push Subscribe, Split Angkatan, Draft Persist, Deploy) | **Belum siap** | Mayoritas masih kosong / bentrok dengan setup hosting utama |

---

## 2. P0 — Bug Kritis & Blocker Sistem (Wajib Beres Duluan)

Masalah di bawah ini bukan sekadar kosmetik — langsung bikin fitur rusak, data korup, atau proyek berisiko hilang.

### 2.1. Z-Index Layering Rusak: Dropdown `<Select>`, `<Dialog>`, `<ConfirmDialog>`, & `<Tooltip>` Tertutup di Belakang `OsisSheet`
- **Lokasi:**
  - `internal-app/src/index.css:933` → `.osis-sheet` memakai **`z-index: 60`**.
  - `internal-app/src/components/ui/select.tsx:39` → `SelectContent` memakai **`z-50`**.
  - `internal-app/src/components/ui/dialog.tsx:18,35` → `DialogOverlay` & `DialogContent` (termasuk `ConfirmDialog`) memakai **`z-50`**.
  - `internal-app/src/components/ui/dropdown-menu.tsx:19` & `tooltip.tsx:18` → memakai **`z-50`**.
- **Dampak Nyata:** Setiap `<Select>` di dalam `<OsisSheet>` membuka popup pilihannya **di belakang** sheet sehingga tidak terlihat / tidak bisa diklik. Terkonfirmasi terjadi di:
  - `KeuanganPage.tsx:1883,1907` (Kategori & Divisi di form transaksi).
  - `KalenderPage.tsx:1336,1361,1454,1480` (4 dropdown di form jadwal).
  - `ProgramBoard.tsx:1342,1396` (Sekbid & Status di form program).
  - `AbsensiManager.tsx:3042,3478,3653` (3 dropdown di sheet absensi).
  - Semua `<ConfirmDialog>` yang dipicu saat `OsisSheet` terbuka juga tampil di belakang sheet (padahal `OsisSheet.tsx:112,117` sudah berasumsi Radix Dialog berada di atasnya).
- **Perbaikan:** Tetapkan skala z-index terstruktur di satu tempat:
  - Header `z-30`, BottomNav `z-42`, FAB `z-45`, Mobile Sidebar Drawer `z-50`, **`OsisSheet` `z-[60]`**, **`Dialog` / `ConfirmDialog` `z-[70]`**, **`SelectContent` / `DropdownMenu` / `Tooltip` `z-[80]`**, **`MoreMenu` / `SearchPanel` `z-[85]`**, **`Sonner` Toaster `z-[95]`**.

### 2.2. `.gitignore` Mengabaikan Seluruh `internal-app/` + Strategi Deploy Bentrok
- **Lokasi:** `.gitignore:8` (working tree modified menambahkan `internal-app/`), `internal-app/public/_redirects` (`/* /index.html 200`), `internal-app/vite.config.ts`, `internal-app/dist/` (ada di disk).
- **Dampak:**
  - Kalau `internal-app/` dibiarkan di `.gitignore`, seluruh pekerjaan migrasi **tidak ter-track Git** dan rawan hilang!
  - `public/_redirects` adalah format **Cloudflare Pages / Netlify**, sedangkan situs utama `osistarpanone.my.id` di-host di **GitHub Pages** (yang tidak membaca `_redirects` dan butuh `404.html` fallback atau `HashRouter` jika di subpath `/osis/`).
  - Link lintas portal tidak konsisten: `KalenderPage.tsx:608` mengirim push URL `osis/kalender?id=...`, sementara `InformasiPage.tsx:108` menghasilkan `${window.location.origin}/informasi?id=...`.
- **Perbaikan:**
  - Hapus `internal-app/` dari `.gitignore` root; cukup ignore `internal-app/node_modules/` dan `internal-app/dist/` (di `internal-app/.gitignore` sendiri sudah ada).
  - Putuskan final hosting:
    1. **Opsi A (Disarankan — Subdomain terpisah di Cloudflare Pages, mis. `internal.osistarpanone.my.id`):** `_redirects` langsung jalan, `BrowserRouter` bersih, auto-build dari GitHub tanpa commit `dist/`. Perbaiki URL di `KalenderPage.tsx:608` & `push-api.ts:42` agar menunjuk URL absolut portal internal.
    2. **Opsi B (Subpath `osistarpanone.my.id/osis/` di GitHub Pages):** Tambah `base: "/osis/"` di `vite.config.ts`, `basename="/osis"` di `BrowserRouter`, buat GitHub Actions workflow untuk build + copy `index.html` → `404.html`, dan jangan commit `dist/` ke `main`.

### 2.3. `RequireAuth` Menghancurkan Boot Instan 0ms SWR Cache
- **Lokasi:** `internal-app/src/components/auth/RequireAuth.tsx:13-15`, `internal-app/src/contexts/AuthContext.tsx:75-97`.
- **Masalah:** `AuthContext` sudah meng-hydrate `user`, `aksesAsli`, dan `queryClient` secara sinkron dari `localStorage` saat boot (0ms). Namun `loading` dimulai dengan `true`, dan `RequireAuth` memblokir seluruh app dengan `<ShellBootSkeleton />` sampai `syncAuth()` selesai memanggil `getSession` + `getOsisUserByAuthId` + `aksesSaya` + `getAngkatanList` ke server.
- **Dampak:** Setiap reload selalu berkedip skeleton 300–800ms dan saat offline/jaringan lemot terasa lambat (di legacy `osis-auth.js:815`, shell & data cache langsung dirender sinkron dulu sementara `syncAuth()` revalidasi di background).
- **Perbaikan:** Di `RequireAuth`, kalau `isAuthenticated` sudah `true` dari cache lokal, **langsung render `{children}`** dan biarkan `syncAuth()` berjalan diam-diam di background (hanya tampilkan `<ShellBootSkeleton />` jika `!isAuthenticated && loading`).

### 2.4. Data Corruption di `KeuanganPage`: Edit Transaksi Menimpa `proker_id` & `agenda_id` Jadi `null`
- **Lokasi:** `internal-app/src/pages/KeuanganPage.tsx:543-544`.
- **Masalah:** Saat mutasi simpan transaksi (baik buat baru maupun edit), payload selalu mengirim `proker_id: null, agenda_id: null` alih-alih mempertahankan `editingItem?.proker_id ?? null` dan `editingItem?.agenda_id ?? null`.
- **Perbaikan:** Pertahankan nilai `editingItem?.proker_id ?? null` & `editingItem?.agenda_id ?? null` (atau sekalian hadirkan opsional picker Proker/Agenda di form Keuangan).

### 2.5. Toast Sonner Tabrakan dengan Capsule Bottom Navbar di HP
- **Lokasi:** `internal-app/src/components/ui/sonner.tsx:6`.
- **Masalah:** `<Sonner position="bottom-center" />` muncul tepat di atas / bertumpuk dengan `MobileBottomNav` (`bottom: 10px`, tinggi kapsul + tombol tengah kuning ~78px) pada layar `<1024px`.
- **Perbaikan:** Pindahkan ke `top-center` pada mobile (atau set `offset={{ bottom: "92px" }}` pada layar `<1024px`) dan samakan warna toast `info` ke kuning (`bg-[var(--yellow)] text-[var(--on-yellow)]`) seperti legacy `assets/js/shared/ui/toast.js`.

### 2.6. Print CSS `visibility: hidden` Menyisakan Halaman Kosong Saat Export PDF
- **Lokasi:** `internal-app/src/pages/KeuanganPage.tsx:642-655`, `internal-app/src/pages/TabunganPage.tsx:648-661`.
- **Masalah:** Menggunakan `body * { visibility: hidden !important; }` membuat seluruh tinggi halaman aplikasi tetap menempati layout cetak, sehingga hasil cetak / Save as PDF menghasilkan banyak halaman kosong di belakang laporan.
- **Perbaikan:** Pindahkan area print ke portal langsung di bawah `document.body` (`#osis-print-root`), lalu saat `@media print` gunakan `#root { display: none !important; } #osis-print-root { display: block !important; }`.

### 2.7. Cache Invalidation Bolong Lintas Modul
Data yang diubah di satu halaman tidak memperbarui halaman lain yang bergantung padanya (padahal `staleTime` = 2 menit):
- **`AbsensiManager.tsx`** (L1165, L1168, L1233, L1248, L1285, L1400, L1437, L1498, L1629) & **`AbsensiPanitiaPage.tsx`** → tidak invalidate `["dashboard"]`.
- **`KalenderPage.tsx`** (L484, L512, L527) → tidak invalidate `["dashboard"]`.
- **`AgendaPage.tsx`** (L542, L568) → tidak invalidate `["dashboard"]`.
- **`InformasiPage.tsx`** (L406, L436) → tidak invalidate `["dashboard"]`.
- **`AnggotaPage.tsx`** (L290, L310) → tidak invalidate `["dashboard"]`, `["tabungan"]`, `["uang-kas"]`, `["absensi"]`.
- **`ProgramBoard.tsx`** (L596, L623) → tidak invalidate `["kalender"]` (padahal Kalender menampilkan item Program Kerja!) dan `["dashboard"]`.
- **`PosterPage.tsx`** (L390, L418) → tidak invalidate `["dashboard"]`.
- **`ProfilPage.tsx`** (L140, L170) → `refreshAuth()` memperbarui context, tapi tidak invalidate `["dashboard"]` & `["anggota"]`.
- **`AuthContext.tsx`** (`setSimulasi` / `clearSimulasi`, L328-345) → tidak memanggil `queryClient.invalidateQueries()` saat simulasi mengubah `angkatan_id` atau `sekbid_id`.

### 2.8. Orphan File Leak di Cloudflare R2 Saat RPC Gagal
- **Lokasi:** `internal-app/src/api/agenda.ts:159-203`, `internal-app/src/api/profil.ts:16-30`.
- **Masalah:** File sudah ter-upload ke R2 dulu, lalu jika RPC `buat_agenda`, `update_agenda`, atau `update_osis_profil` melempar error, file R2 baru tidak dihapus kembali (berbeda dengan `keuangan.ts:484` dan `poster.ts:74` yang sudah punya rollback `hapusMediaR2`).
- **Perbaikan:** Bungkus panggilan RPC dalam `try/catch` dan panggil `hapusMediaR2` untuk semua path baru yang terlanjur terupload bila RPC gagal.

### 2.9. Tidak Ada Error Boundary, Scroll-to-Top Route, dan Dynamic `document.title`
- **Error Boundary:** `App.tsx` tidak membungkus `<Routes>` atau `<Outlet />` dengan React `ErrorBoundary`. Satu error tak terduga di satu modul akan membuat seluruh app blank putih tanpa tombol pulihkan.
- **Scroll Restoration:** `AppShell.tsx` tidak mereset `window.scrollTo(0, 0)` (dan scroll pane `.osis-main`/`.osis-side`) saat `location.pathname` berubah, sehingga halaman tujuan terbuka dalam posisi scroll bawah dari halaman sebelumnya.
- **Page Title:** `document.title` selalu stuck di `"Internal OSIS — OSIS TARPAN ONE"` (`index.html:14`). Harusnya otomatis mengikuti modul aktif (`${mod.label} — OSIS TARPAN ONE`) seperti legacy `osis/*.html`.

---

## 3. P1 — Gap Tampilan 1:1 Shell, Navigasi, Tema & Design System

User menginginkan tampilan **1:1 dengan legacy** (`assets/css/shared/style.css`, `osis2.css`, `dark.css`, `osis-sidebar.js`, `osis-navbar.js`, `osis-header.js`). Berikut semua penyimpangan visual & perilaku shell:

### 3.1. Sidebar (`Sidebar.tsx` vs `osis-sidebar.js` & `dark.css`)
- **Pin Favorit bukan Horizontal Icon Strip:** Di legacy (`osis-sidebar.js:798-821`, `dark.css:127-137`), bagian Favorit adalah strip ringkas berisi ikon-ikon kotak kecil (`.osis-pin-strip` + `.osis-pin-chip` dengan tooltip nama saat hover) di bawah search bar, sehingga **tidak memakan tempat vertikal**. Di `Sidebar.tsx:371-381`, Favorit dirender sebagai daftar `NavLink` penuh yang menduplikasi baris menu grup (membuat sidebar jadi sangat panjang dan redundan).
- **User HP Tidak Bisa Nge-Pin Modul Baru:** Di `Sidebar.tsx:230`, tombol pin memakai `opacity-0 group-hover:opacity-100`. Layar sentuh HP tidak punya state hover, jadi tombol pin untuk modul yang belum di-pin **tidak terlihat / tidak bisa diakses di HP**!
- **Tidak Auto-Open Grup Aktif:** Jika user menutup grup "Bendahara" lalu membuka `/keuangan` via pintasan/URL, grup "Bendahara" tetap tertutup (`osis-sidebar.js:667` `pastikanGrupAktifBuka` otomatis membukanya).
- **Tidak Sinkron dengan Config Server `sidebar_menu`:** Legacy (`osis-sidebar.js:17`) memuat susunan/nama/ikon/custom link dari tabel `site_content` kunci `sidebar_menu` dan punya **Mode Atur Menu** (drag & drop + undo + simpan via RPC `simpan_sidebar` untuk hak `bisa("site")`). Di React `SIDEBAR_MODULES` hardcoded di `menu.ts`.
- **Posisi Scroll Sidebar Tidak Tersimpan:** Legacy menyimpan `sessionStorage.osis_sidebar_scroll`.
- **User Dock Bawah Kurang Lengkap:** Legacy punya Profil, Beranda, Pengaturan, dan tombol Mode Atur Menu (bila `bisa("site")`). React cuma punya kartu Profil + tombol `Buka Situs Publik`.
- **Dark Mode Surface Chrome Beda:** Legacy `dark.css:30,103-110` membedakan warna chrome sidebar & top-nav (`--dm-chrome: #161418`) dan footer sidebar (`#131115`) dari kartu konten (`--surface: #1b191d`). Di React, Header dan Sidebar sama-sama pakai `bg-[var(--surface)]` sehingga kontras pemisahan chrome vs konten lebih datar.

### 3.2. Mobile Capsule Bottom Navbar (`MobileBottomNav.tsx` vs `osis-navbar.js`)
- **4 Tab Masih Hardcoded:** `MobileBottomNav.tsx:29-43` mengunci 4 tab ke `Dashboard`, `Kalender`, `Absensi`, `Keuangan`. Di legacy (`osis-navbar.js:103-157`), susunannya **dinamis**: `Dashboard` + **3 Pin Favorit pertama milik user** (otomatis update begitu user mengubah pin di sidebar!) lengkap dengan `SHORT_MAP` (`"program-bulanan": "Bulanan"`, `"absensi-panitia": "Panitia"`, `"absensi-kegiatan": "Kegiatan"`, `"hasil-wawancara": "Hasil"`, `"notifikasi": "Notif"`, `"users": "Akun"`).
- **Dead Code `matchPrefix`:** `MobileBottomNav.tsx:40` menulis `matchPrefix: "/absensi"` tetapi `activeTabKey` (L83-90) hanya mengecek exact match `p === "/absensi"`, sehingga `/absensi-kegiatan` dan `/absensi-panitia` jatuh ke tombol tengah (sebenarnya tepat jika ikut legacy, tapi `matchPrefix` jadi dead code yang membingungkan).
- **Proteksi Sentuh Hold-Scrub Kurang:** Legacy `osis-navbar.js:336-345` menambahkan `preventDefault` pada `contextmenu`, `selectstart`, `dragstart`, dan single-touch `touchstart` agar tidak memicu context menu OS / highlight teks / scroll halaman saat jari menahan & menggeser kapsul. `MobileBottomNav.tsx` belum memasangnya.
- **Breakpoint Beda:** Legacy memakai `<900px` (`osis-navbar.js`), React memakai `lg:hidden` (`<1024px`). Di tablet 900–1023px, perilaku desktop sidebar vs bottom nav jadi berbeda dari legacy.

### 3.3. Header & Menu Titik-Tiga (`Header.tsx` vs `osis-header.js`)
- **3 Menu Hilang di Titik-Tiga:**
  1. **Pengaturan** (`../pengaturan?from=osis` di `osis-header.js:140`).
  2. **Toggle Push Notification** (`#headerMorePush`, disuntik `push.js`, `osis-header.js:75`).
  3. **Install App (PWA)** (`#headerMoreInstall`, `osis-header.js:141`).
- **Key `localStorage` Tema Tidak Sinkron:** Legacy (`theme.js`, `osis-header.js:158`, `osis/index.html:6`) memakai **`tarpan_theme`**, sedangkan React (`index.html:18`, `ThemeContext.tsx:12`) memakai **`osis_theme`**. Jika satu origin, tema publik & internal tidak nyambung.
- **`<meta name="theme-color">` Tidak Di-update Saat Dark Mode:** `ThemeContext.tsx:15-24` tidak mengubah `meta[name="theme-color"]` ke `#111012` / `#16131b` saat dark mode (sehingga status bar HP Android/iOS tetap merah `#e11d2e` di dark mode).
- **Storage Key Auth/Pin/Collapse Beda Prefix:** `osis_internal_*` vs `osis_*` (perlu sadar kalau deploy di satu origin `osistarpanone.my.id/osis/`, login dari situs publik tidak otomatis terbaca kecuali `AuthContext` juga membaca fallback key atau session Supabase yang sama — catatan: Supabase session JWT sendiri memakai key bawaan `sb-eefdfaqcccgpfthdidzp-auth-token`, jadi session sama asal satu origin, tapi cache user/pin/angkatan/tema terpisah).

### 3.4. Mode Simulasi Role Super Admin (`SimulasiDialog.tsx` vs `osis-auth.js:534-808`)
- **Fitur Hilang di `SimulasiDialog.tsx`:**
  1. **Preset Cepat** (Kosongkan, Sekretaris, Bendahara, Publik/Media) — hilang.
  2. **Pilih Sekbid** (`sekbid_id` — padahal `AuthContext.tsx:123-138` sudah memproses `activeSimulasi.sekbid_id`!) — hilang, jadi super admin tidak bisa menguji tampilan/hak anggota sekbid tertentu di Agenda, Program, & Kalender.
  3. **Kunci ke Angkatan** (`angkatan_id` — padahal `AuthContext.tsx:139-140` sudah mendukungnya!) — hilang.
  4. **3 Mode Pill** (`Super Admin` / `OSIS Biasa` / `Pilih Hak`) dipangkas jadi 2.
- **Indikator Simulasi Hilang di HP:** Di `Header.tsx:215`, tombol indikator `Uji Aktif` memakai `hidden sm:inline-flex` — **pada layar `<640px` tidak ada indikator apa pun bahwa mode simulasi sedang aktif!** Di legacy (`osis-auth.js:534-550`), ada **Notice Bar kuning persisten** (`Notice.show("simulasi-role")`) yang selalu terlihat di desktop & HP, dan diklik untuk membuka dialog pengaturan simulasi (bukan langsung mematikan tanpa konfirmasi).

### 3.5. Fitur Lintas-Angkatan Split Accordion (`OsisAngkatanUi.renderSplit`) Hilang Total
- **Referensi Legacy:** `assets/js/osis/shell/osis-header.js:879-989`, dipakai di 6 modul: `anggota.js`, `informasi.js`, `poster.js`, `notulensi.js`, `dokumen.js`, `tes.js`.
- **Perilaku Legacy:** Item milik angkatan aktif tampil langsung di atas; item dari angkatan lain diringkas dalam tombol toggle `"Lihat N [item] angkatan lain (M angkatan)"` → membuka accordion `.ang-acc` per angkatan (read-only bagi non-lintas-angkatan).
- **Kondisi React Sekarang:** Semua API langsung hard-filter `.eq("angkatan_id", angkatanAktif)`, sehingga pengurus biasa sama sekali tidak bisa mengintip arsip Informasi / Poster / Anggota angkatan lain.
- **Perbaikan:** Buat komponen reusable `<OsisAngkatanSplit>` di `src/components/osis/OsisAngkatanSplit.tsx` dengan gaya 1:1 `.ang-other-box` + `.ang-acc` (dari `osis2.css:1561-1760`) untuk dipakai di 6 modul tersebut.

### 3.6. Penyimpangan Pola UI & Komponen Antar Halaman
- **Kontrol Filter Duplikat:** Di `TabunganPage.tsx:933-1036` dan `UangKasPage.tsx:1169-1260`, pilihan filter status dirender **dua kali** — di dalam popover `OsisSearchBar` sekaligus di deretan badge inline di bawahnya.
- **Aksi Utama Duplikat di Header Panel:** `OsisKit.tsx:27` dan `osis2.css:155-171` menetapkan tombol aksi utama halaman dikonsolidasikan di `OsisFab`, namun `TabunganPage.tsx:1045` masih memasang tombol `Catat` kuning duplikat di header panel.
- **Nested Scroll Bertabrakan dengan Split-Scroll Desktop:** `UangKasPage.tsx:1096` memasang `max-h-96 overflow-y-auto` pada panel `Prioritas Tunggakan` di dalam `.osis-side`. Di legacy (`osis2.css:794-806`), semua list di dalam `.osis-side` wajib `max-height: none; overflow-y: visible` pada `>=960px` agar seluruh pane kanan ikut split-scroll tunggal.
- **Warna Tailwind Hardcoded Mengganggu Konsistensi Token:** Beberapa halaman memakai warna mentah (`bg-sky-100`, `bg-indigo-100`, `bg-blue-100` di `UangKasPage.tsx:1825-1840`, `KalenderPage.tsx:669`) alih-alih token semantik `--tone-*` / `--dm-*` dari `dark.css`.

---

## 4. P2 — Audit Mendalam 1:1 Per Modul yang Sudah Live (15 Modul)

### 4.1. Dashboard (`DashboardPage.tsx` + `api/dashboard.ts` vs `osis/index.html` + `dashboard.js`)
Ini modul yang paling banyak deviasi visual & datanya dari legacy:
- **2 Panel Legacy HILANG Total:**
  1. **Panel "Absensi Terakhir"** (`osis/index.html:221-233`, `dashboard.js:791-817`): menampilkan tanggal sesi terakhir, rasio `N hadir · M tidak hadir`, 4 daftar pengurus tidak hadir + alasan/kegiatan + badge status (atau banner `✅ lengkap hadir!`).
  2. **Panel "Log & Arsip" Tab "Aktivitas"** (`osis/index.html:293-322`, `dashboard.js:977-1017`): timeline kronologis gabungan 6 aktivitas terbaru dari 8 modul (Info internal, Notulensi, Program, Agenda, Dokumen, Kas, Tabungan, Absensi) dalam 1 panel full-width (`bento-span-12`) bertab `Aktivitas | Dokumen`. Di React diganti jadi panel sempit `Dokumen Terbaru` (5 kolom) tanpa timeline Aktivitas.
- **Bug Perhitungan "Kehadiran Saya":**
  - `api/dashboard.ts:216` **tidak me-select kolom `akun_mode, akun_id`** dari `osis_absensi` (meski ada di TypeScript interface L53-54!) dan **tidak memanggil RPC `pengurus_saya`** (legacy `dashboard.js:89,200,346` mencocokkan `akun_id` + `anggota_saya` + `pengurus_saya` + `user.nama`). Akibatnya jika nama di tabel absensi beda ejaan dari `osis_users.nama`, kehadiran pribadi salah tampil (terbaca 100% hadir!).
- **Bug Badge & Prioritas "Inbox Siswa":**
  - `DashboardPage.tsx:1038,1053` menampilkan **total seluruh baris** pada badge Aspirasi & Lagu. Di legacy (`dashboard.js:904-910`), badge menghitung **jumlah PENDING** (belum dibalas / belum diputar) dan memprioritaskan item pending tampil duluan.
  - Kolom `is_private` pada `aspirasi` tidak di-select di `api/dashboard.ts:264`, sehingga badge merah `"Rahasia"` (`dashboard.js:920,929`) hilang.
- **Deviasi Panel Progres Program Kerja:**
  - Kotak ringkasan ke-4 di legacy (`dashboard.js:836`) adalah **`Rata-rata` (%)**, di React diganti `Rencana`.
  - Tidak ada sort prioritas `berjalan → rencana → selesai` (`dashboard.js:844-849`).
  - Header hanya 1 pill (`Proker →`), legacy punya 2 pill (`Bulanan` & `Tahunan`, `osis/index.html:243-244`).
  - Baris program tidak menampilkan status badge, tipe (`Bulanan/Tahunan`), nama Sekbid, dan nama `PJ` (`dashboard.js:860-867`).
- **Deviasi Panel Agenda & Notulensi:**
  - Agenda tidak memprioritaskan jadwal mendatang `>= hari ini` ascending (`dashboard.js:701-705`), hilang lokasi & badge status.
  - Tab Notulensi hilang badge counter jumlah (`#badgeNotulensi`), hilang jumlah `tindak_lanjut`, hilang status badge, dan klik item mengarah ke `/notulensi` tanpa `?id=${n.id}`.
- **Deviasi Banner Pengingat Kalender:**
  - `DashboardPage.tsx:234-240` lupa mengecek `sekbid.kategori === "BPH"` dalam `isBph` (`dashboard.js:471`).
  - Item `Hari Ini` tidak diurutkan berdasarkan jam & prioritas (`kalender` sebelum `program`, `dashboard.js:537`).
  - Saat kosong, legacy menampilkan bar compact dengan tombol kuning `+ Buka & Isi Kalender` (`dashboard.js:545-557`).
  - Header kolom Hari Ini kurang label tanggalnya (`Hari Ini (Senin, 5 Des)`), dan pill `Besok` tidak menampilkan jam (`Besok · 09:00`).
- **Deviasi Papan Informasi Internal:**
  - Hilang label waktu relatif (`5 mnt lalu`), chip meta berikon per field (`kepada`, `tanggal`, `jam`, `tempat`), dan badge `📌 Pengumuman Pengurus` (`dashboard.js:881-896`).
- **Deviasi Urutan & Layout Bento Grid (1:1 Visual):**
  - Legacy (`osis/index.html:171-323`): Row 1 = Agenda & Notulensi (6) + Keuangan (6); Row 2 = Absensi Terakhir (5) + Program Kerja (7); Row 3 = Papan Informasi (7) + Inbox Siswa (5); Row 4 = Log & Arsip (12).
  - React: Row 1 = Informasi (6) + Kas (6); Row 2 = Proker (5) + Agenda (7); Row 3 = Kotak Masuk (7) + Dokumen (5).
  - Jam WIB di Hero (`DashboardPage.tsx:428`) memakai kotak abu-abu dan format bulan singkat (`month: "short"`), legacy inline kanan tanpa kotak dengan `month: "long"`.
  - Quick links hanya 13 kandidat (legacy 20 kandidat termasuk Poster, Wawancara, Aspirasi, Lagu, Polling, Akun OSIS, Logs). Hak kendali `slice(0, 6)` memotong sisanya tanpa `+N lainnya`.
- **Masalah Sistem / Performa `api/dashboard.ts`:**
  - Menembak **17 query/RPC sekaligus** dalam satu key terisolasi `["dashboard", userId, angkatanAktif]`. Cache tidak terbagi dengan halaman modul (padahal TanStack Query sangat cocok untuk shared keys!), dan query `osis_tabungan` (L203) serta `osis_absensi` (L215) mengambil **seluruh isi tabel tanpa batas limit**!

### 4.2. Profil Saya (`ProfilPage.tsx` + `api/profil.ts` vs `osis/profil.html` + `profil.js`)
- **Urutan & Struktur Kolom Terbalik dari 1:1 Legacy:**
  - Legacy (`osis/profil.html:89-188`): `.prof-side` (kanan 30%) = Kartu **Akun & Hak Akses** + Kartu **Foto Profil**; `.prof-main` (kiri 70%) = **Identitas (Nama/Jabatan/Bio)** + **Ganti Username** + **Ganti Password**.
  - React (`ProfilPage.tsx:311-621`): `.osis-main` hanya Identitas+Foto, sementara `.osis-side` dijejali Akun + Ganti Username + Ganti Password. Akibatnya: di desktop form password jadi sempit di kolom 30%, dan **di HP (`order: 1` pada `.osis-side`) form Ganti Password muncul paling atas sebelum Identitas & Foto!**
- **Tombol Logout di Kartu Akun Hilang:** `#btnLogoutProfil` (`osis/profil.html:121`, `profil.js:27`) belum diport ke `ProfilPage.tsx`.
- **Bug Orphan R2 File:** Lihat P0 #2.8 (`api/profil.ts:16-30`).
- **Missing Cache Invalidation:** Tidak invalidate `["dashboard"]` / `["anggota"]` setelah update nama/foto.

### 4.3. Keuangan (`KeuanganPage.tsx` + `api/keuangan.ts` vs `osis/keuangan.html` + `keuangan.js`)
- **Bug Data Corruption (P0 #2.4):** `proker_id: null, agenda_id: null` menimpa relasi saat edit (`KeuanganPage.tsx:543-544`).
- **Bug Z-Index (P0 #2.1):** `<SelectContent>` Kategori & Divisi di dalam `<OsisSheet>` tertutup sheet (`KeuanganPage.tsx:1883,1907`).
- **Boros Egress (No Pagination):** `KeuanganPage.tsx:239` langsung memanggil `fetchSemuaKas(scope)` (loop sampai 10.000 baris) pada load awal, sementara `fetchKasPage` di `api/keuangan.ts` tidak dipakai langsung. Legacy (`keuangan.js:441-543`) memuat bertahap 60 baris dan baru fetch semua saat klik "Tampil Semua" atau Cetak/Export PDF.
- **Kartu KPI #4 Beda dari Legacy:** Legacy (`osis/keuangan.html:268`) menampilkan **`Selisih (masuk - keluar)`**; React menggantinya dengan `Bukti Nota`.
- **Aksi Export PDF Terpisah Hilang di FAB:** Legacy punya 3 aksi (Tambah, Export PDF dengan toast panduan `"Pilih 'Save as PDF' di dialog print"`, Cetak). React hanya punya 2 aksi.
- **Bug Print Blank Pages (P0 #2.6):** `visibility: hidden` di `KeuanganPage.tsx:642`.
- **Dead Code:** `fetchSaldoAwal` & `setSaldoAwal` di `api/keuangan.ts:384-411` belum punya UI (atau hapus jika memang tidak dipakai).
- **Fitur Offline/Draft Hilang:** Belum ada `FormPersist` dan `Outbox` offline.

### 4.4. Tabungan (`TabunganPage.tsx` + `api/tabungan.ts` vs `osis/tabungan.html` + `tabungan.js`)
Secara fungsional & UX (termasuk optimistic update `toggleCekMutation` dengan rollback!) sudah sangat solid. Gap yang tersisa:
- **Bug Print Blank Pages (P0 #2.6):** `visibility: hidden` di `TabunganPage.tsx:648-660`.
- **Duplikasi Kontrol UI:** Status chip filter tampil ganda (di `OsisSearchBar` & strip inline L974-1036), dan tombol `Catat` kuning di header panel (`L1045`) menduplikasi `OsisFab`.
- **Fitur Offline/Draft Hilang:** Belum ada `FormPersist` & `Outbox`.
- *(Usulan Upgrade Sistem)*: Tambahkan fitur **Export PDF / Rekap Semua Penabung** (saat ini legacy & React baru mendukung cetak per-orang).

### 4.5. Uang Kas (`UangKasPage.tsx` + `api/uang-kas.ts` vs `osis/uang-kas.html` + `uang-kas.js`)
Engine FIFO, tarif riwayat, minggu libur, skip per anggota, quick-pay, & sinkronisasi ke Keuangan sudah sangat akurat 1:1. Gap yang tersisa:
- **Scroll Bentrok Split-Scroll Desktop:** `UangKasPage.tsx:1096` memberi `max-h-96 overflow-y-auto` pada panel `Prioritas Tunggakan` di dalam `.osis-side`.
- **Posisi Dropdown `Periode Roster`:** `UangKasPage.tsx:851-877` menaruhnya di bar terpisah yang terasa mengambang antara Hero dan `.osis-cols` (seharusnya masuk ke filter bar / hero meta).
- **Duplikasi Chip Status Filter** (`UangKasPage.tsx:1169-1260`).
- **Hardcoded Tailwind Colors** pada badge status minggu (`L1825-1840`).
- **Fitur Offline/Draft Hilang:** Belum ada `Outbox` & `FormPersist`.
- *(Usulan Upgrade Sistem)*: Tambahkan tombol Cetak/Export Rekap Tunggakan & Matriks Mingguan.

### 4.6. Absensi Rutin & Absensi Kegiatan (`AbsensiManager.tsx` + `AbsensiQrPanel.tsx` + `api/absensi.ts`)
Engine absensi, tab Tidak Hadir vs Hadir, Absen Langsung, Config Tahun Aktif, dan QR v2 (BarcodeDetector + jsQR fallback + audio beep + vibrate + flip kamera + clock sync + auto-publish + rotasi 20 detik) sudah sangat lengkap. Gap yang tersisa:
- **Bug Z-Index (P0 #2.1):** 3 `<SelectContent>` di dalam `<OsisSheet>` (`AbsensiManager.tsx:3042,3478,3653`) tertutup sheet.
- **Cache Invalidation Bolong (P0 #2.7):** Tidak invalidate `["dashboard"]`.
- **Akses Cepat Kartu QR di FAB (Non-Operator):** Di `AbsensiManager.tsx:1737-1741`, non-operator hanya punya 1 aksi FAB (`Scan QR`); di legacy pengguna bisa langsung akses `Scan QR` atau `Kartu QR Saya` dengan 1 klik dari banner/aksi.
- **Monolith & Bundle Berat:**
  - `AbsensiManager.tsx` = **3.771 baris** (sulit dirawat).
  - `AbsensiQrPanel.tsx` = **2.463 baris**, menghasilkan chunk `223 KB` karena import statis `jsqr` & `qrcode` di top-level.
- **Fitur Offline/Draft Hilang:** Belum ada `FormPersist` & `Outbox` offline.

### 4.7. Absen Panitia (`AbsensiPanitiaPage.tsx` vs `osis/absensi-panitia.html` + `absensi-panitia.js`)
Sudah sangat matang (termasuk paste multi-nama di L1964, optimistik tap-status, filter Sie, query param `?acara=`, session storage acara aktif, integrasi `AbsensiQrBanner` & `AbsensiQrPanel`). Gap yang tersisa:
- Tidak invalidate `["dashboard"]` bila diperlukan, belum ada `FormPersist` & `Outbox`.
- Ukuran file 2.303 baris (bisa dipecah jadi komponen `AcaraFormSheet`, `PanitiaChecklist`, `SieBreakdownPanel`).

### 4.8. Kalender (`KalenderPage.tsx` + `api/kalender.ts` vs `osis/kalender.html` + `kalender.js`)
- **Bug Z-Index (P0 #2.1):** 4 `<SelectContent>` di dalam `<OsisSheet>` (`KalenderPage.tsx:1336,1361,1454,1480`).
- **Bug URL Push Notification:** `KalenderPage.tsx:608` mengirim `url: "osis/kalender?id=..."` (path legacy, tidak cocok jika portal internal di-host di root subdomain `/kalender?id=...`).
- **Cache Invalidation Bolong:** Tidak invalidate `["dashboard"]`.
- **Hardcoded Warna Tailwind:** `KalenderPage.tsx:669` memakai `bg-blue-100 text-blue-800` alih-alih `--tone-blue-*`.
- **Hilang `Outbox` & `FormPersist`**.

### 4.9. Agenda (`AgendaPage.tsx` + `api/agenda.ts` vs `osis/agenda.html` + `agenda.js`)
Visual 1:1 sudah sangat niat (~1.060 baris CSS khusus di `index.css:1973-3041`, termasuk Spotlight 1-foto, Bento Multi-Col, Compact List, Sekbid Rail, Kebab Menu animasi, prefill dari Kalender!). Gap yang tersisa:
- **Pagination Boros Egress:** `AgendaPage.tsx:174,241-249` menaikkan `limit` dengan `offset: 0` sehingga setiap load-more mengunduh ulang seluruh baris sebelumnya (legacy pakai `offset` + `IntersectionObserver` sentinel).
- **Bug Orphan R2 File (P0 #2.8):** `api/agenda.ts:159-203` tidak menghapus foto R2 baru bila RPC gagal.
- **Cache Invalidation Bolong:** Tidak invalidate `["dashboard"]`.
- **Hilang `Outbox` & `FormPersist`**.

### 4.10. Informasi (`InformasiPage.tsx` + `api/informasi.ts` vs `osis/informasi.html` + `informasi.js`)
Mode kartu resmi shareable (`?id=`), Salin Link, Salin Teks WA, Bagikan WA, dan Live Preview form sudah ada. Gap yang tersisa:
- **Hilang `OsisAngkatanUi.renderSplit` (P1 #3.5):** Pengurus tidak bisa melihat arsip pengumuman angkatan lain.
- **Link Shareable (`InformasiPage.tsx:108`):** `${window.location.origin}/informasi?id=${id}` — pastikan penerima link di grup WA (yang mungkin belum login di subdomain baru atau mengakses dari `osistarpanone.my.id`) diarahkan ke URL yang benar & punya alur redirect pasca-login (`LoginPage` sudah support `location.state.from`, tapi pastikan query `?id=...` ikut terbawa! Cek: `LoginPage.tsx:44` hanya membaca `.pathname` dan **MENGHAPUS `location.search`**!! Jadi kalau klik link `/informasi?id=42` saat belum login, setelah login akan dibuang ke `/informasi` tanpa `?id=42`!).
- **Cache Invalidation Bolong:** Tidak invalidate `["dashboard"]`.
- **Hilang `Outbox` & `FormPersist`**.

### 4.11. Anggota (`AnggotaPage.tsx` + `api/anggota.ts` vs `osis/anggota.html` + `anggota.js`)
Sudah sangat rapi (termasuk filter tingkat kelas, bar kelas & jabatan yang bisa diklik, dialog tambah periode tahun, detail modal). Gap yang tersisa:
- **Hilang `OsisAngkatanUi.renderSplit` (P1 #3.5)**.
- **Cache Invalidation Bolong:** Tidak invalidate `["dashboard"]`, `["tabungan"]`, `["uang-kas"]`, `["absensi"]`.
- **Hilang `Outbox` & `FormPersist`**.

### 4.12. Program Bulanan & Program Tahunan (`ProgramBoard.tsx` + `api/program.ts` vs `program.js`)
- **Bug Z-Index (P0 #2.1):** 2 `<SelectContent>` di dalam `<OsisSheet>` (`ProgramBoard.tsx:1342,1396`).
- **Cache Invalidation Bolong:** Tidak invalidate `["kalender"]` dan `["dashboard"]`.
- **Hilang `Outbox` & `FormPersist`**.

### 4.13. Poster (`PosterPage.tsx` + `api/poster.ts` vs `osis/poster.html` + `poster.js`)
Lightbox keyboard arrow, download, upload R2 + rollback R2 sudah oke. Gap yang tersisa:
- **Pagination Boros Egress:** Sama seperti Agenda (`limit` naik terus dengan `offset: 0` di `PosterPage.tsx:123,143-148`, tanpa `useInfiniteQuery`).
- **Hilang `OsisAngkatanUi.renderSplit` (P1 #3.5)**.
- **Cache Invalidation Bolong:** Tidak invalidate `["dashboard"]`.
- **Hilang `Outbox` & `FormPersist`**.

### 4.14. Login (`LoginPage.tsx` + `auth-api.ts` vs `login.html` + `login.js`)
Split Bento 1:1 sudah sangat bagus dan alur self-heal `migrasi_link_auth` identik dengan `login.js`. Gap yang tersisa:
- **Bug Redirect Kehilangan Query String:** `LoginPage.tsx:43-45` hanya menyimpan `location.state?.from?.pathname || "/"` — kehilangan `search` (`?id=42`, `?acara=5`, `?tgl=2026-12-05`) dan `hash`! Seharusnya `${from.pathname}${from.search || ""}${from.hash || ""}`.

---

## 5. P3 — Spesifikasi Lengkap 9 Modul Belum Dimigrasi

Semua 9 modul ini saat ini masih menampilkan `ModulePlaceholderPage`. Urutan rekomendasi pengerjaan: **Fase 3 (Sekretaris) → Fase 5 (Super Admin) → Fase 4 (Rekrutmen & Tes)**.

### Fase 3 — Lengkapi Sekretaris (Prioritas 1, ~Sedang)

#### 1. Notulensi (`/notulensi`)
- **Referensi Legacy:** `osis/notulensi.html`, `assets/js/osis/modules/notulensi.js` (45 KB), `assets/css/osis/notulensi.css` (11 KB).
- **Hak Akses:** `bisa("notulensi")` (read semua pengurus, tulis hanya yang berhak + angkatan cocok).
- **Tabel & RPC (`db.js`):**
  - Read: tabel `rapat_notulensi` (list paginasi 20/halaman + single `?id=`), tabel `sekbid`.
  - Write: `buat_notulensi`, `update_notulensi`, `hapus_notulensi` (semua kirim `p_user_id`), plus upload/hapus lampiran R2 (`uploadMediaR2` / `hapusMediaR2`).
- **Fitur & UI 1:1:**
  - Layout 70/30 (`.osis-cols`): Kanan 4 stat (`Total Rapat`, `Selesai`, `Belum TL`, `Rencana`) + panel filter pill status (`Semua`, `Selesai`, `Belum Tindak Lanjut`, `Rencana`, `Batal`); Kiri daftar notulensi + `OsisAngkatanSplit` + infinite scroll.
  - `OsisSearchBar` di header: cari + filter Divisi, Status, Tanggal.
  - **Mode Baca Penuh (`?id=<id>`)**: berubah jadi 1 kolom fokus (`.notulensi-view`, sembunyikan `.osis-side`), tampilkan kop rapat, daftar peserta, isi keputusan, tabel **Tindak Lanjut**, galeri lampiran, tombol `Salin Link`, `Cetak / Export PDF` (`window.print()` via print portal bersih), `Ubah`, `Hapus`.
  - **Form `OsisSheet`**: judul, tanggal, jam mulai–selesai, lokasi, divisi/sekbid, status, peserta, ringkasan/isi, **dynamic rows Tindak Lanjut** (tambah/hapus baris: tugas, PIC, tenggat, status), dan multi-upload lampiran R2.

#### 2. Dokumen (`/dokumen`)
- **Referensi Legacy:** `osis/dokumen.html`, `assets/js/osis/modules/dokumen.js` (44 KB), `assets/css/osis/dokumen.css` (15 KB).
- **Hak Akses:** `bisa("dokumen")`.
- **Tabel & RPC (`db.js`):**
  - Read: tabel `osis_dokumen` (paginasi 20/halaman), tabel `sekbid`.
  - Write: `buat_dokumen`, `update_dokumen`, `hapus_dokumen` + upload/hapus file R2 (PDF, Office, gambar, ZIP, cek `MAX_BYTES` + progress bar).
- **Fitur & UI 1:1:**
  - Layout 70/30: Kanan 4 stat (`Total`, `Bulan Ini`, `Proposal`, `LPJ`) + **Folder Grid Kategori** (`.folder-grid`, klik folder untuk filter kategori); Kiri bar jumlah hasil + **Toggle Grid / List View** + daftar kartu dokumen + `OsisAngkatanSplit` + infinite scroll.
  - `OsisSearchBar`: cari + filter Kategori, Tahun, Divisi, Urutkan.
  - **Modal Detail & Preview**: preview langsung PDF (`<iframe>`) & gambar (`<img>`), tombol Unduh, metadata ukuran/tipe/pengunggah, Edit, Hapus.
  - **Form `OsisSheet`**: drag-and-drop file ke R2, nama dokumen, kategori, divisi, catatan/deskripsi, rollback R2 bila RPC gagal.

---

### Fase 5 — Super Admin Suite (Prioritas 2, ~Ringan–Sedang, Membuka Manajemen Sistem)

#### 3. Akses / Matriks RBAC (`/akses`)
- **Referensi Legacy:** `osis/akses.html`, `assets/js/osis/modules/akses.js` (19 KB), `assets/css/osis/akses.css` (4 KB).
- **Hak Akses:** `superOnly` (`<RequireSuper>`).
- **RPC (`db.js`):** `akses_matriks`, `set_akses`, `set_super`, `angkatan_list`, `sekbid`.
- **Fitur & UI 1:1:**
  - Layout 70/30: Kanan filter angkatan & ringkasan jumlah super admin / total pengurus; Kiri kartu/matriks user pengurus dikelompokkan per angkatan.
  - **Detail / Edit Modal per User**: checklist hak halaman OSIS & Web Publik, dropdown Sekbid, toggle `Lintas Angkatan`, toggle `Super Admin` (dengan konfirmasi khusus saat status `is_super` berubah!), tombol `Prev/Next` + keyboard `ArrowLeft` / `ArrowRight` untuk berpindah cepat antar user.

#### 4. Akun OSIS & Kelola Angkatan (`/users`)
- **Referensi Legacy:** `osis/users.html`, `assets/js/osis/modules/osis-users.js` (32 KB).
- **Hak Akses:** `superOnly` (`<RequireSuper>`).
- **RPC (`db.js`):** `osis_user_list`, `tambah_osis_user`, `update_osis_user`, `hapus_osis_user`, **`angkatan_list`, `angkatan_simpan`, `angkatan_hapus`**, `sekbid`, `periode`.
- **Fitur & UI 1:1:**
  - **Manajemen Angkatan** (CRUD angkatan: kode, nama, tahun, urutan, status aktif/arsip — penting karena modul lain butuh ini untuk ganti periode angkatan!).
  - **CRUD Akun Pengurus OSIS**: daftar user per angkatan, badge status akun (`Tertaut` / `Siap Klaim` / `Belum`), dropdown jabatan dari `sekbid`, form tambah/edit akun & reset password awal, filter angkatan + cari.

#### 5. Logs Aktivitas & Online Monitor (`/logs`)
- **Referensi Legacy:** `osis/logs.html`, `assets/js/osis/modules/logs.js` (12 KB), `assets/css/osis/logs.css` (5 KB).
- **Hak Akses:** `superOnly` (`<RequireSuper>`).
- **RPC / Tabel (`db.js`):** RPC `aktivitas_list`, tabel `visitor` (untuk daftar perangkat online real-time, auto-polling interval + tombol Refresh).
- **Fitur & UI 1:1:**
  - Layout 70/30: Kanan 4 stat (`Online`, `Aksi Hari Ini`, `User Aktif Hari Ini`, `Dimuat`) + panel **Daftar Sedang Online** (hijau berdenyut `< 3 menit`); Kiri feed log aktivitas dengan paginasi `Muat Lebih Banyak`, label aksi manusiawi, waktu relatif + WIB.
  - `OsisSearchBar`: cari nama/halaman/detail + filter Jenis Aksi + filter Angkatan (Lintas / spesifik).

#### 6. Kirim Notifikasi Web Push (`/notifikasi`)
- **Referensi Legacy:** `osis/notifikasi.html`, `assets/js/osis/modules/notifikasi.js` (10 KB), `assets/css/osis/notifikasi.css` (3 KB).
- **Hak Akses:** `superOnly` (`<RequireSuper>`).
- **API:** `kirimPushManual()` di `internal-app/src/lib/push-api.ts` (endpoint Worker `PUSH_KIRIM_URL`), plus status subscribe lokal via Service Worker (butuh modul `push.ts` di P4).
- **Fitur & UI 1:1:**
  - Layout 70/30: Kiri form broadcast (Judul max 80 char + counter, Isi max 180 char + counter, URL tujuan + quick chips `/informasi`, `/kalender`, `#/aspirasi`, dll., pilihan target Audience: `OSIS` / `Publik` / `Semua`), **Live Notification Preview Card**, tombol `Tes di HP Ini` (uji lokal) & `Kirim ke Semua Target` (pakai `ConfirmDialog`) + banner hasil (`terkirim / total / gagal / dibersihkan`); Kanan kartu panduan & status dukungan Push browser.

---

### Fase 4 — Rekrutmen & Tes (Prioritas 3, Paling Kompleks)

#### 7. Hasil Wawancara (`/hasil-wawancara`)
- **Referensi Legacy:** `osis/hasil-wawancara.html`, `assets/js/public/hasil-wawancara.js` (45 KB, 1.005 baris), `assets/css/public/hasil-wawancara.css` (14 KB).
- **Hak Akses:** `bisa("wawancara")`.
- **RPC (`db.js`):** `wawancara_hasil_simpan`, `wawancara_hasil_publik`, `wawancara_template_simpan`, + read tabel calon/sesi/template/periode.
- **Fitur & UI 1:1:**
  - Rekap daftar calon & keputusan (Lulus / Tidak Lulus / Cadangan / Belum Diputus), toggle publikasi hasil ke halaman publik, editor template surat/pesan pengumuman kelulusan, pencarian & filter status, pratinjau kartu amplop/pengumuman per calon.

#### 8. Wawancara (`/wawancara`)
- **Referensi Legacy:** `osis/wawancara.html`, `assets/js/osis/modules/wawancara.js` (160 KB, 3.065 baris — modul terbesar!), `assets/css/osis/wawancara.css` (23 KB).
- **Hak Akses:** `bisa("wawancara")` + penugasan pewawancara per sesi (`bolehTulisSesi`).
- **RPC (`db.js` — 20 RPC!):**
  - Calon: `wawancara_calon_tambah`, `wawancara_calon_ubah`, `wawancara_calon_hapus`
  - Bank Pertanyaan & Urutan: `wawancara_pertanyaan_simpan`, `wawancara_pertanyaan_hapus`, `wawancara_pertanyaan_penting`, `wawancara_pertanyaan_salin`, `wawancara_urutan_pastikan`, `wawancara_urutan_atur`
  - Sesi & Multi-Pewawancara: `wawancara_sesi_pastikan`, `wawancara_sesi_petugas`, `wawancara_sesi_petugas_set`, `wawancara_sesi_status`, `wawancara_sesi_catatan`
  - Jawaban, Turunan, Spontan & Dokumentasi: `wawancara_jawaban_simpan`, `wawancara_turunan_tambah`, `wawancara_turunan_simpan`, `wawancara_turunan_hapus`, `wawancara_spontan_hapus`, `wawancara_dokumentasi_tambah`, `wawancara_dokumentasi_hapus`
- **Fitur & UI 1:1:**
  - Daftar calon + filter status & checkbox `Tugasku saja`, KPI 4 stat (Total / Berjalan / Selesai / dll.).
  - Pengelola Bank Pertanyaan (tambah/edit/hapus, tandai penting, salin antar angkatan, atur urutan).
  - **Ruang Sesi Wawancara Live**: multi-pewawancara dengan polling sinkronisasi, navigasi soal pakai `ArrowLeft`/`ArrowRight`/`Escape`, catat jawaban per pertanyaan, tambah pertanyaan turunan & pertanyaan spontan on-the-fly, catatan akhir sesi, unggah dokumentasi foto/audio ke R2, export rekap wawancara.
  - **Saran Arsitektur React:** Wajib dipecah ke folder `src/components/wawancara/` (minimal 5 komponen + `src/api/wawancara.ts`), JANGAN disatukan jadi 1 file 3.000 baris.

#### 9. Tes & Kuis (`/tes`)
- **Referensi Legacy:** `osis/tes.html`, `assets/js/osis/modules/tes.js` (118 KB, 2.784 baris), `assets/css/osis/tes.css` (17 KB).
- **Hak Akses:** `bisa("tes")` untuk manajemen/builder/koreksi; semua pengurus bisa mengerjakan tes aktif.
- **RPC (`db.js`):** `tes_daftar`, `tes_buka`, `simpan_tes`, `hapus_tes`, `submit_tes`, `tes_hasil_list`, `tes_hasil_detail`, `koreksi_tes`, `hapus_tes_hasil`.
- **Fitur & UI 1:1 (4 View Terpisah):**
  1. **View 1 — Daftar Tes:** Filter status & `Tes Saya`, `OsisAngkatanSplit`, status buka/tutup/selesai, jadwal & durasi.
  2. **View 2 — Mode Quiz (1 Pertanyaan per Layar):** Timer countdown, navigasi nomor soal, auto-save draft jawaban ke `localStorage` (`osis_tes_draft_v1_{uid}_{tesId}`), submit final.
  3. **View 3 — Builder Soal Custom:** Tambah/edit/reorder/hapus soal (Pilihan Ganda, Esai, bobot nilai, kunci jawaban, gambar soal R2, pengaturan timer & akses).
  4. **View 4 — Hasil & Koreksi:** Daftar nilai peserta, batch load detail jawaban (5 per batch), koreksi manual soal esai (`koreksi_tes`), tombol reset/hapus hasil peserta (`hapus_tes_hasil`), export rekap nilai.
  - **Saran Arsitektur React:** Pecah ke `src/components/tes/` (`TesListView`, `TesQuizRunner`, `TesBuilder`, `TesGradingView`) + `src/api/tes.ts`.

---

## 6. P4 — Infrastruktur & Upgrade Sistem ("Sistem Lebih Bagus dari Legacy")

Bagian ini yang membuat versi React bukan sekadar tiruan legacy, melainkan jauh lebih cepat, stabil, dan nyaman dipakai di HP & desktop.

### 6.1. PWA, Service Worker, & Offline-First Outbox
- **Kondisi Saat Ini:** Nol dukungan PWA di `internal-app/` (tidak ada `manifest.webmanifest`, tidak ada Service Worker, tidak ada `IndexedDB` outbox, tidak ada banner offline).
- **Target Upgrade:**
  - Pasang `vite-plugin-pwa` (Workbox precache otomatis dengan versioning hash — tidak perlu lagi manual bump `tarpan-vXX`!) + `manifest.webmanifest` + ikon PWA (`192px`, `512px`, `apple-touch-icon`).
  - Buat hook `usePwaInstall()` untuk memunculkan tombol **"Install App"** di Header titik-tiga (paritas `pwa.js`).
  - Buat layer **Offline Mutation Outbox** di `src/lib/outbox.ts` (IndexedDB via wrapper ringan + integrasi dengan TanStack Query `networkMode: "offlineFirst"` / mutasi queue) lengkap dengan indikator bar status offline & jumlah antrean pending + tombol "Sinkronkan Sekarang" saat online kembali.

### 6.2. Web Push Subscription Client (`src/lib/push.ts`)
- **Kondisi Saat Ini:** Baru ada `push-api.ts` (pengirim), belum ada mekanisme subscribe perangkat (`pushManager.subscribe` dengan `APP_CONFIG.VAPID_PUBLIC_KEY` + simpan subscription ke Supabase) dan belum ada handler `push` / `notificationclick` di Service Worker.
- **Target Upgrade:** Port alur subscribe/unsubscribe dari `assets/js/pwa/push.js` ke `src/lib/push.ts` + pasang toggle **"Notifikasi HP"** di Header titik-tiga dan Profil.

### 6.3. Global Draft Form Persist (`useFormPersist`)
- **Kondisi Saat Ini:** Tidak ada persistensi draft form di `OsisSheet` (legacy punya `assets/js/shared/utilities/form-persist.js`). Jika HP reload tab saat mengisi form panjang (Agenda, Notulensi, Keuangan, Wawancara), semua ketikan hilang.
- **Target Upgrade:** Buat custom hook `useFormPersist(key, state, setState, { enabled })` dengan debounce 400ms ke `localStorage`, auto-restore saat buka form baru, badge kecil `"Draft dipulihkan"` di `OsisSheet` + tombol bersihkan draft, dan auto-clear saat submit berhasil.

### 6.4. Arsitektur Cache & Query yang Lebih Cerdas
- **Shared Query Keys untuk Dashboard:** Pecah `fetchDashboardBundle` (17 query monolitik) menjadi query terpisah dengan key yang sama dengan halaman modul (`["sekbid"]`, `["periode"]`, `["kas", "ringkas", ...]`, `["kalender", "list", angkatanAktif]`, `["program", "list", angkatanAktif]`, dll.) + batasi query dashboard dengan `.limit(...)` / RPC ringkasan (jangan fetch full tabel `osis_tabungan` & `osis_absensi` tanpa limit!).
- **`useInfiniteQuery` untuk Daftar Panjang:** Ganti pola `limit += 24` (`offset: 0`) di `AgendaPage.tsx` dan `PosterPage.tsx`, serta load-10.000-baris di `KeuanganPage.tsx`, dengan `useInfiniteQuery` + `IntersectionObserver` sentinel agar hemat egress Supabase & tidak ada kedip saat load-more.
- **Sentralisasi Query Keys (`src/lib/query-keys.ts`):** Buat factory key + helper `invalidateRelated(queryClient, domain)` agar invalidation ke `["dashboard"]`, `["kalender"]`, `["kas"]`, dll. tidak pernah terlewat lagi.

### 6.5. Pipeline Media R2 & Optimasi Aset
- **Kompresi Video:** `r2.ts` baru mengompres gambar (`compressImage`), belum mengompres video (legacy punya `assets/js/services/compress-video.js`). Port atau tambahkan validasi ukuran & kompresi video sebelum upload R2.
- **Bug Ekstensi di `compressImage` (`r2.ts:172`):** Selalu mengubah nama file hasil kompres ke `.jpg` meskipun `targetType` bisa `image/webp`. Sesuaikan ekstensi dengan `targetType`.
- **Upload Thumbnail Non-Blocking:** Di `r2.ts:383`, `await unggahThumbR2(toUpload, key)` menahan selesainya submit form; sebaiknya jalankan paralel (`Promise.allSettled`) atau fire-and-forget terkontrol agar terasa lebih instan.
- **Optimasi `public/logo.png` (723 KB!):** File logo di `internal-app/public/logo.png` berukuran **723.6 KB** untuk tampil di ukuran 40×40px – 86×86px! Kompres/resize ke WebP/PNG ~25–40 KB (hemat ~680 KB pada setiap first load!).

### 6.6. Optimasi Bundle & Code Hygiene
- **Vendor Code-Splitting (`vite.config.ts`):** Saat ini `dist/assets/index-*.js` menumpuk jadi **817.9 KB** dalam 1 chunk utama. Tambahkan `build.rollupOptions.output.manualChunks` untuk memisahkan `react-vendor`, `supabase-vendor`, `tanstack-vendor`, `radix-vendor`.
- **Lazy-Load `jsqr` & `qrcode`:** Pindahkan `import jsQR from "jsqr"` di `AbsensiQrPanel.tsx:3` menjadi dynamic `await import("jsqr")` hanya saat scanner kamera benar-benar diaktifkan (memangkas chunk QR `223 KB` drastis).
- **Refactor File Monolitik:**
  - `AbsensiManager.tsx` (3.771 baris) → pecah ke `AbsensiStats`, `AbsensiRecordList`, `AbsensiFormSheet`, `AbsensiLangsungSheet`, `AbsensiConfigSheet`.
  - `AbsensiQrPanel.tsx` (2.463 baris) → pecah ke `QrCameraScanner`, `QrBanner`, `QrOperatorTab`, `QrKartuTab`.
  - `index.css` (3.041 baris) → pecah ke `styles/tokens.css`, `styles/shell.css`, `styles/sheet.css`, `styles/agenda.css`, dst. agar mudah dipelihara.
- **Keyboard Accessibility & Context Menu:** Evaluasi apakah fitur klik kanan / long-press `context-menu.js` (28 KB di legacy) masih dibutuhkan, atau cukup dengan menu kebab animasi yang konsisten di semua kartu.
- **Integrasi Pengaturan & Changelog:** Pastikan ada jalur mudah ke pusat Pengaturan (`../pengaturan?from=osis` atau di-port ke `/pengaturan`) serta akses halaman `/changelog` (ada di `SIM_HAL_OSIS`, belum ada di `menu.ts`).

---

## 7. Roadmap Eksekusi yang Disarankan

### Tahap 1 — Stabilisasi P0 (Cepat, Dampak Langsung Besar)
- [ ] Perbaiki z-index seluruh Radix primitives (`select.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `tooltip.tsx`) di atas `OsisSheet` (`z-[60]`).
- [ ] Perbaiki `RequireAuth.tsx` agar 0ms instant render dari cache lokal saat `isAuthenticated === true`.
- [ ] Perbaiki bug overwrite `proker_id`/`agenda_id` di `KeuanganPage.tsx:543-544`.
- [ ] Perbaiki `LoginPage.tsx:44` agar redirect mempertahankan `search` + `hash` (`?id=`, `?acara=`, `?tgl=`).
- [ ] Perbaiki posisi `Sonner` toast agar tidak tabrakan dengan `MobileBottomNav` di HP.
- [ ] Perbaiki Print CSS (`KeuanganPage`, `TabunganPage`) pakai print portal (`#osis-print-root`) biar tidak ada halaman kosong.
- [ ] Perbaiki orphan R2 file rollback di `api/agenda.ts` dan `api/profil.ts`.
- [ ] Pasang `ErrorBoundary`, `ScrollToTop`, dan dynamic `document.title` di `App.tsx` / `AppShell.tsx`.
- [ ] Buat `src/lib/query-keys.ts` dan tutup semua lubang `invalidateQueries` lintas modul.
- [ ] Bereskan `.gitignore` (jangan ignore `internal-app/`!) & finalisasi keputusan deploy (Cloudflare Pages subdomain vs GitHub Pages subpath + samakan URL push & link share).

### Tahap 2 — Polish Visual 1:1 Shell & Modul Live (P1 + P2)
- [ ] Samakan `Sidebar.tsx` 1:1: Pin Favorit jadi horizontal icon strip (`.osis-pin-strip`), tombol pin bisa diklik di HP tanpa hover, auto-open grup aktif, dark mode `--dm-chrome`, baca `site_content.sidebar_menu`.
- [ ] Samakan `MobileBottomNav.tsx` 1:1: 4 tab dinamis mengikuti 3 Pin Favorit user + `SHORT_MAP` + touch protection saat hold-scrub.
- [ ] Samakan `Header.tsx` & `ThemeContext.tsx`: sinkron key `tarpan_theme`, update `<meta name="theme-color">`, tambah item Pengaturan / Push Toggle / Install App.
- [ ] Lengkapi `SimulasiDialog.tsx` + Notice Bar kuning persisten di desktop & HP (tambah Preset Cepat, Sekbid, Kunci Angkatan, dan invalidate queries).
- [ ] Perbaiki `DashboardPage.tsx` 1:1: kembalikan panel **Absensi Terakhir** & **Log Aktivitas**, perbaiki hitung Kehadiran Saya (`akun_id` + `pengurus_saya`), perbaiki badge pending Inbox Siswa + `is_private`, samakan urutan bento & detail kartu Program/Agenda/Info, pecah 17 query jadi shared query keys.
- [ ] Perbaiki `ProfilPage.tsx` 1:1: tukar kembali posisi kolom `.osis-main` & `.osis-side` sesuai `osis/profil.html` + kembalikan tombol Logout.
- [ ] Buat komponen `<OsisAngkatanSplit>` (paritas `OsisAngkatanUi.renderSplit`) dan pasang di `Anggota`, `Informasi`, `Poster` (dan nanti `Notulensi`, `Dokumen`, `Tes`).
- [ ] Rapikan detail per halaman: KPI #4 `Selisih` & `Export PDF` & pagination di `KeuanganPage`; hapus duplikasi chip/tombol di `TabunganPage` & `UangKasPage`; hapus `max-h-96` di `UangKasPage` panel kanan; ubah `AgendaPage` & `PosterPage` ke `useInfiniteQuery`.

### Tahap 3 — Port 9 Modul yang Belum Ada (P3)
- [ ] **Fase 3 (Sekretaris):** `NotulensiPage` + `api/notulensi.ts`, `DokumenPage` + `api/dokumen.ts`.
- [ ] **Fase 5 (Super Admin):** `AksesPage`, `UsersPage` (termasuk CRUD Angkatan), `LogsPage`, `NotifikasiPage`.
- [ ] **Fase 4 (Rekrutmen & Tes):** `HasilWawancaraPage`, `WawancaraPage` (modular), `TesPage` (modular 4 view).

### Tahap 4 — Infrastruktur & Performa Kelas Produksi (P4)
- [ ] Pasang PWA (`vite-plugin-pwa` + `manifest.webmanifest`) + `src/lib/push.ts` (Web Push subscribe/unsubscribe).
- [ ] Bangun Offline Mutation Outbox (`IndexedDB`) + banner status sinkronisasi.
- [ ] Buat `useFormPersist` dan pasang di seluruh form `OsisSheet`.
- [ ] Optimasi aset & bundle: kompres `public/logo.png` (723 KB → <40 KB), tambah `manualChunks` di `vite.config.ts`, dynamic import `jsqr`, pecah file monolitik `AbsensiManager.tsx` & `AbsensiQrPanel.tsx`.
