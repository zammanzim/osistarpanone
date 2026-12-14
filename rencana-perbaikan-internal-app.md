# Rencana Perbaikan Internal-App — OSIS TARPAN ONE

> **Status:** RENCANA — belum dieksekusi. Dokumen ini dibuat 14 Desember 2026 dari hasil inspeksi kode `internal-app/` (bukan situs publik root, bukan legacy `osis/`).
>
> **Scope:** `internal-app/` saja. Folder legacy `osis/` **frozen** — tidak diedit sama sekali, hanya boleh dibaca buat referensi perilaku/RPC lama kalau porting modul.
>
> **Prinsip tiap langkah:**
> - Edit kecil & presisi, satu fase per rangkaian commit.
> - UI pakai komponen bawaan (`Card`, `Button`, `OsisSheet`, `OsisDetailDialog`, `ConfirmDialog`, toast `sonner`) — tidak bikin modal/alert sendiri.
> - Pola backend tidak diubah: setiap RPC tetap kirim `p_user_id`, `cekOk`/`cekId` tetap dipakai.
> - Verifikasi wajib tiap fase selesai: `npm run typecheck` **dan** `npm run build` di `internal-app/` harus lolos. Klaim "beres" hanya kalau sudah dicek.
> - Nomor baris di dokumen ini adalah posisi saat inspeksi (14 Des 2026) — bisa bergeser, pakai sebagai penunjuk bukan patokan kaku.

---

## Catatan untuk model executor

Dokumen ini adalah hasil investigasi. Pembagian tugasnya: **investigator** bertugas membaca kode, memverifikasi klaim, dan menulis rencana seperti dokumen ini; **executor** (model lain) yang menerapkan perubahan kode dari rencana ini. Halaman ini sengaja ditulis supaya executor bisa langsung kerja tanpa mengulang investigasi.

- **Baca `AGENTS.md` dulu** sebelum menyentuh apa pun — aturan repo (monorepo root vanilla vs `internal-app/` React/Vite/TS, legacy `osis/` frozen, larangan secret/keystore, UI bawaan, verifikasi) mengikat semua fase di dokumen ini. Kalau ada konflik antara dokumen ini dan `AGENTS.md`, `AGENTS.md` yang menang.
- **Jangan menebak tiga keputusan owner** di bagian "Keputusan owner yang masih terbuka" (policy view Fase 1B, hide placeholder Fase 1C, gating ESLint Fase 2B). Tanyakan ke owner sebelum fase terkait dikerjakan; fase lain yang tidak bergantung pada keputusan itu boleh jalan duluan sesuai urutan.
- **Urutan kerja:** Fase 1 → Fase 2 → Fase 3 → Fase 4. Di dalam Fase 3 mulai dari OsisDatePicker (risiko terendah), AbsensiManager paling terakhir. Satu file/klaster per langkah, commit kecil per fase supaya regresi mudah dilacak dan di-rollback.
- **Definisi selesai per fase:** semua item fase tersebut terimplementasi, `npm run typecheck` dan `npm run build` lolos di `internal-app/`, perilaku di browser sudah dicek manual untuk halaman yang disentuh, dan tidak ada file legacy `osis/` maupun artifact (`dist/`, `twa/`, keystore) yang ikut berubah/ter-commit. Laporkan bukti cek ini ke owner, jangan klaim "beres" tanpa bukti.
- **Nomor baris** di dokumen ini adalah snapshot investigasi 14 Desember 2026. Sebelum mengedit, cari nama fungsi/komponennya di kode terbaru — jangan percaya nomor baris buta-butaan.
- Bila saat eksekusi ternyata kondisi kode berbeda dari yang tertulis di sini (mis. pola `bisa()`/`butuh()` sudah berubah), **berhenti dan laporkan ke owner/investigator**, jangan improvise mengarang pola baru. Rencana yang basi harus direvisi, bukan diakali.

---

## Konteks temuan

Hasil rating inspeksi kode `internal-app/` (217 file src, ±73.000 baris TS/TSX/CSS, React 19 + TS strict + Vite 6 + Tailwind v4 + TanStack Query + Workbox PWA + TWA):

| Aspek | Skor | Catatan |
|---|---:|---|
| Arsitektur | 8/10 | `api/` 17 modul, `components/` per domain, lazy route per halaman. |
| Kelengkapan fitur | 8/10 | 18 dari 22 modul sidebar live; 4 masih placeholder. |
| Disiplin kode | 8,5/10 | TS `strict`, `any` ±2, `console.log` 0, TODO 3. `typecheck` lolos saat inspeksi. |
| Testing & lint | 2/10 | Nol test, nol ESLint — satu-satunya gerbang otomatis typecheck. |
| Security | 7/10 | Guard route per-modul belum enforced; lihat Fase 1B. |
| Performa & PWA | 8/10 | Chunking bagus; tidak ada ErrorBoundary; offline baru sebatas baca cache. |
| Maintainability | 7/10 | God component masih ada di beberapa file raksasa. |

Empat kelompok perbaikan di bawah diurutkan dari yang paling murah/berdampak.

---

## Fase 1 — Quick wins (efek langsung, risiko rendah)

### 1A. ErrorBoundary per route

**Masalah sekarang**

- `internal-app/src/components/layout/AppShell.tsx:214` hanya ada satu `<React.Suspense fallback={<PageRouteSkeleton />}>` yang membungkus `<Outlet />` untuk **semua** halaman.
- Tidak ada `ErrorBoundary`/`componentDidCatch` sama sekali di `src/` (hasil grep: 0).
- Akibatnya kalau chunk lazy gagal dimuat — misalnya habis deploy (hash chunk berubah), SW di `src/main.tsx` me-reload halaman saat `controllerchange`, atau sinyal hilang saat pindah halaman — error naik sampai ke root dan pengguna melihat white screen. Sidebar ikut mati.

**Langkah perbaikan**

1. Buat file baru `internal-app/src/components/layout/RouteErrorBoundary.tsx`:
   - Class component standar React dengan `getDerivedStateFromError` + `componentDidCatch`.
   - Props: `resetKey: string` dan `children`.
   - Fallback UI memakai `Card`/`CardHeader`/`CardTitle`/`CardContent` + `Button` dari `@/components/ui/*` (sudah ada, jangan bikin komponen baru): judul "Halaman gagal dimuat", teks singkat, tombol **Muat ulang** (`window.location.reload()`) dan **Ke Dashboard** (`<Link to="/">`). Pola visual mengikuti kartu kunci di `RequireSuper` (`src/components/auth/RequireAuth.tsx`) supaya konsisten.
2. Pasang di `AppShell.tsx` mengelilingi Suspense + Outlet yang sekarang:
   - `<RouteErrorBoundary resetKey={location.pathname}>` — `useLocation` sudah dipakai di file itu.
   - `resetKey` per path penting: pengguna pindah ke halaman lain lalu balik ke halaman yang error, boundary ke-reset dan loader mencoba fetch chunk lagi. Retry ini didukung `preloadRoute()` di `src/lib/route-preload.ts:103-105` yang sudah menghapus path dari `preloaded` set saat gagal, jadi percobaan berikutnya tidak terblokir cache loader yang basi.
3. Halaman `login` dan `migrasi` di `src/App.tsx:78,86` juga dibungkus boundary yang sama (masing-masing satu `React.Suspense` existing dipertahankan di dalamnya).
4. Jangan pasang satu boundary raksasa di level `<Routes>` — error satu halaman tidak boleh mematikan shell/sidebar.

**Verifikasi**

- `npm run typecheck` + `npm run build` lolos.
- Manual: DevTools → Network → block request chunk satu modul (atau matikan jaringan setelah halaman termuat) → navigasi ke modul itu → harus muncul kartu error dengan tombol, bukan white screen → nyalakan jaringan → klik Muat ulang harus pulih.

**Keputusan owner:** tidak ada. Ini murni penambahan jaring pengaman.

---

### 1B. Route permission guard untuk modul sensitif uang

**Kondisi sekarang (bukan bug, tapi keputusan policy)**

- Pola akses di app ini saat ini **by design** "semua pengurus yang login boleh melihat, yang tidak punya hak hanya read-only":
  - Hampir semua halaman memakai `const canManage = bisa("<halaman>")` untuk menyembunyikan aksi edit — contoh: `UangKasPage.tsx:80`, `TabunganPage.tsx:61`, `KeuanganPage.tsx:61`, `AnggotaPage.tsx:81`, `InformasiPage.tsx:371`.
  - Semua jalur mutasi dijaga `butuh("<halaman>")` yang menampilkan toast error bila ditolak (`src/contexts/AuthContext.tsx:402-409`).
  - `bisa()` (AuthContext:393-400) mengecek akses **efektif** termasuk mode simulasi super-admin: `akses.super` → true, atau `akses.halaman` mengandung nama halaman / `"*"`.
  - Sidebar tidak memfilter permission sama sekali; hanya `superOnly` yang dikunci di mode edit (grep `bisa` di `Sidebar.tsx`: tidak ada).
  - Field `permission` di definisi modul (`src/lib/menu.ts:47`, mis. `keuangan` baris 334, `tabungan` 345, `uang-kas` 357) diteruskan ke item resolved (`src/lib/sidebar-config.ts:351`) tetapi **tidak dipakai untuk gating route** — route di `src/App.tsx:111-128` hanya dibungkus `RequireSuper` untuk modul `superOnly`, sisanya terbuka untuk semua user login.
- Perlindungan tulis akhir tetap di RPC Postgres (`p_user_id` + `cekOk`/`ERR_NO_AUTH`). Yang belum terjaga adalah **visibilitas data bacaan** modul keuangan bila user login membuka URL langsung.

**Langkah perbaikan (menunggu keputusan owner di bawah)**

1. Tambah `RequirePermission` di `src/components/auth/RequireAuth.tsx`, mengikuti pola `RequireSuper` yang sudah ada di file yang sama:
   - Props: `permission: string`, `children`.
   - Bila `!isSuper && !bisa(permission)` → tampilkan kartu kunci yang sama seperti `RequireSuper` (judul bisa diganti "Tidak punya akses halaman ini"), plus tombol **Matikan Mode Simulasi** bila `isSimulasi` (reuse `clearSimulasi`, sama seperti RequireSuper).
   - Bila boleh → render `children` seperti biasa.
2. Pasang di loop route `src/App.tsx:111-128`:
   - Modul `superOnly` tetap `RequireSuper` (perubahan nol untuk users/logs/notifikasi).
   - Modul dengan `permission` terisi dibungkus `RequirePermission permission={mod.permission}`.
   - Dashboard (`/`), profil (`/profil`), tema (`/tema`) tetap hanya `RequireAuth` — tidak ada entry permission-nya memang.
   - Mapping permission tidak perlu diubah: program-bulanan & program-tahunan sama-sama `program` (`menu.ts:194,206`), empat route absensi sama-sama `absensi` (`menu.ts:265-299`) — guard per-route tetap bekerja dengan mapping yang ada.
3. Sidebar (`src/components/layout/Sidebar.tsx`): item resolved sudah membawa `permission` — untuk modul yang `!bisa()`, tampilkan item terkunci (ikon gembok) atau sembunyikan, dipilih owner. Filter read-only yang ada di page (`canManage`) tidak diubah; guard ini hanya menambah lapisan di depan route.

**Keputusan owner yang dibutuhkan sebelum fase ini dikerjakan:**

- [ ] **Opsi A (disarankan):** blokir view hanya untuk modul sensitif uang — `keuangan`, `tabungan`, `uang-kas`. Modul lain tetap read-only seperti sekarang.
- [ ] **Opsi B:** blokir view untuk semua modul yang punya `permission` (semua kecuali dashboard/profil/tema). Konsekuensinya pengurus tanpa hak sama sekali tidak bisa melihat, mis. agenda/kalender — perlu dipastikan bukan breaking perubahan cara kerja yang dimaksud pola lama.
- [ ] **Opsi C:** tidak mengubah policy view (read-only untuk semua tetap), fase ini dibatalkan; cukup pastikan audit mutasi `butuh()` sudah lengkap (pola sekarang sudah konsisten).

Catatan simulasi: karena `bisa()` membaca akses efektif, super-admin yang sedang simulasi mode read-only/custom tanpa hak modul tersebut akan ikut terkunci di halaman itu. Ini konsisten dan diinginkan.

---

### 1C. Sembunyikan 4 modul placeholder dari menu + route

**Masalah sekarang**

- Route sidebar di-generate dari `SIDEBAR_MODULES` (`src/App.tsx:111`). Empat modul tidak ada di `LIVE_PAGE_MAP` (`App.tsx:29-48`) sehingga jatuh ke `ModulePlaceholderPage` yang menampilkan kartu "Route & guard RBAC modul ini sudah siap… akan di-port pada Fase X" (`src/pages/ModulePlaceholderPage.tsx:88-95`):
  - `wawancara` (`menu.ts:224-233`)
  - `hasil-wawancara` (`menu.ts:235-244`)
  - `tes` (`menu.ts:246-255`)
  - `dokumen` (`menu.ts:315-324`)
- Pengurus bisa mengklik menu ini dan mendarat di halaman placeholder — membingungkan dan terlihat belum jadi.

**Langkah perbaikan (jangka pendek, sebelum porting di Fase 4)**

1. Tambah field opsional `live?: boolean` pada interface `MenuItemDef` (`src/lib/menu.ts:40-52`), isi `live: false` pada 4 entry di atas. Entry tetap tinggal di definisi modul supaya metadata fase/referensi legacy tidak hilang.
2. Di `src/App.tsx:111`, saring loop: hanya modul dengan `live !== false` yang dibuatkan `<Route>`. (Direct URL ke 4 path itu akan jatuh ke `path="*"` → redirect ke `/`, sama seperti route tidak dikenal lainnya.)
3. Di resolver sidebar (`src/lib/sidebar-config.ts`, titik pass-through `permission` baris 351/443/521), item dengan `live: false` ditandai `hidden` pada resolved item (mekanisme `hidden` sudah didukung resolver, lihat baris 334) sehingga tidak tampil di sidebar normal. Mode edit sidebar tetap boleh melihatnya bila resolver memang menampilkannya di sana — efeknya cukup dibatasi ke tampilan normal.
4. `ModulePlaceholderPage` **tidak dihapus** — nanti dipakai lagi bila ada modul baru yang rout-nya dibuat sebelum implementasinya.

**Alternatif yang lebih kasar (tidak disarankan):** hapus 4 entry dari `SIDEBAR_MODULES` sekaligus. Route + menu hilang dalam satu edit, tapi metadata fase dan legacyFile hilang dan harus diketik ulang saat porting.

**Keputusan owner:** setuju menu disembunyikan sementara, atau biarkan placeholder terlihat sebagai penanda progres migrasi?

**Porting asli keempat modul adalah Fase 4** (di bawah), bukan bagian fix cepat ini.

---

## Fase 2 — Fondasi test & lint (mulai dari logika uang)

**Masalah sekarang**

- `internal-app/package.json` hanya punya script `dev`, `build`, `preview`, `typecheck`. Tidak ada test runner, tidak ada ESLint (tidak ada config eslint di root `internal-app/`), tidak ada file `*.test.*`/`*.spec.*` sama sekali.
- Untuk ±73.000 baris kode, satu-satunya gerbang otomatis adalah `tsc`. Logika perhitungan uang yang paling berisiko (FIFO uang kas, tarif historis) tidak punya regresi test.

### 2A. Vitest untuk pure logic

**Langkah perbaikan**

1. `cd internal-app` lalu `npm i -D vitest` (mode `node` dulu — pure logic di bawah tidak butuh DOM/jsdom).
2. File baru `internal-app/vitest.config.ts`: `test: { environment: "node", include: ["src/**/*.test.ts"] }`. Config terpisah dari `vite.config.ts` supaya manualChunks/PWA tidak ikut termuat di test.
3. Tambah script di `package.json`: `"test": "vitest run"`, `"test:watch": "vitest"`. Script `build` **tidak diubah** (tetap `tsc -b && vite build` sesuai aturan repo) — test dijalankan manual/terpisah sampai owner memutuskan mau digate ke build.
4. File test pertama — semua menargetkan fungsi murni yang sudah ter-export, tanpa mock Supabase:

   | File test | Target | Kasus yang diuji (minimal) |
   |---|---|---|
   | `src/api/uang-kas.test.ts` | `hitungProgres` (uang-kas.ts:256), `tarifPada` (:241), `seninDari` (:114), `normalConfig` (:165), `skipInfoDari` (:227), `tambahHari`/`parseYmd`/`fmtYmd` (:96-113) | Status lunas/cicil/nunggak/dimuka untuk skenario anggota campuran; tarif berubah di tengah periode (memakai riwayat tarif); minggu libur ter-skip; normalisasi config kosong/rusak kembali ke default; round-trip parse↔format tanggal termasuk lompat bulan/tahun. Pakai `vi.setSystemTime` untuk `hariIniYmd` agar deterministik. |
   | `src/types/auth.test.ts` | `getJabatanAkses` (:100), `resolveEffectiveHalaman` (:119), `normJabatanKey` (:89) | Bendahara dapat keuangan/tabungan/uang-kas; sekretaris dapat daftarnya; jabatan "Sekbid …" menerima aturan sekbid; halaman eksplisit tidak hilang setelah digabung aturan jabatan; nama jabatan dengan spasi/kapital berlebih dinormalisasi. |
   | `src/lib/supabase.test.ts` | `cekOk` / `cekId` (`src/lib/supabase.ts:16-32`) | `"OK"` lolos; `"ERR_NO_AUTH"` melempar pesan ramah; id numerik positif lolos & ter-parse; `-1` ditolak; nilai kosong/ganjil melempar pesan gagal simpan. |

5. Test komponen (kanvas tanggal, sheet, dsb.) **belum** di fase ini — butuh jsdom/testing-library dan itu fase lanjutan setelah fondasi pure logic terbukti jalan.

**Verifikasi:** `npm run test` hijau, lalu `npm run typecheck` + `npm run build` tetap lolos (file `*.test.ts` ikut ter-include oleh `tsconfig.app.json` yang `include: ["src"]` — karena `vitest` sudah terinstall, tipe importnya tersedia; bila `tsc` mengeluh, opsi fallback-nya tambah `exclude` khusus test di `tsconfig.app.json`, diputuskan saat eksekusi berdasarkan error yang muncul).

### 2B. ESLint bertahap (jangan langsung digate)

**Langkah perbaikan**

1. `npm i -D eslint typescript-eslint eslint-plugin-react-hooks globals`.
2. File baru `internal-app/eslint.config.js` (flat config): preset `tseslint.configs.recommended` + `react-hooks` rules. Belum ada aturan gaya agresif (formatting diselesaikan prettier belakangan, di luar scope dokumen ini).
3. Tambah script `"lint": "eslint src"`.
4. Rollout per direktori, **error-only** dulu, perlakuan berbeda per area:
   - `src/lib`, `src/api`, `src/contexts`, `src/types` — perbaiki sampai bersih, ini yang digate manual sebelum merge fase.
   - `src/pages`, `src/components` — jalankan sekali, catat jumlah warning/error sebagai baseline, perbaiki bertahap ikut perubahan file yang disentuh (aturan praktis: file yang diubah wajib tidak menambah pelanggaran baru).
5. Integrasi ke `build`: **belum**. Owner memutuskan setelah baseline pages/components bersih apakah `lint` digabung ke script build atau tetap gate terpisah.

**Risiko:** run pertama di 217 file nyaris pasti menghasilkan banyak temuan (unused vars sudah dijaga `noUnusedLocals` tsc, jadi yang tersisa kemungkinan didominasi react-hooks deps di god component — justru itu gunanya. Jangan mencoba membereskan semuanya dalam satu commit besar; itu melanggar prinsip edit kecil.

---

## Fase 3 — Pecah god component (satu file per langkah, urut risiko terendah)

Prinsip umum: state tetap tinggal di orchestrator (page/manager), komponen hasil pecahan bersifat presentational dan menerima props. Tidak membuat context baru khusus pecahan. Tiap file selesai dipecah → `npm run typecheck` + `npm run build` dulu, baru lanjut, supaya regresi terlokalisasi per langkah.

### 3A. `OsisDatePicker` (1.720 baris) — kerjain pertama

Struktur sekarang (`src/components/osis/OsisDatePicker.tsx`):

| Blok | Baris ± | Isi | Tujuan pecahan |
|---|---:|---|---|
| Konstanta + helper tanggal murni | 31–263 | `pad2`, `parseTanggal`, `parseWaktu`, `parseNilai`, `formatIsoTanggal/Waktu`, `formatLabel`, `bandingTanggal`, `tanggalDalamBatas`, `shiftYearMonth`, `buildDayCellsForMonth` | `src/lib/date-utils.ts` (export semua yang dipakai picker; tanpa JSX) |
| `TimeWheel` | 264–570 | Komponen roda jam/wheel dengan drag state sendiri | `src/components/osis/OsisTimeWheel.tsx`, props minimal (`nilai`, `onChange`, batas) |
| Picker utama | 571–akhir | State `open/mode/viewY/viewM/jam`, popover, grid kalender | Tetap di `OsisDatePicker.tsx`, target sisa ±600 baris |

Setelah ekstraksi, fungsi-fungsi di `lib/date-utils.ts` langsung bisa diunit-test (tambah `src/lib/date-utils.test.ts`: parse/format round-trip semua `jenis`, `buildDayCellsForMonth` untuk bulan 28/29/30/31 hari dan batas min/max, `shiftYearMonth` lintas tahun). Pemakai picker di seluruh app tidak berubah karena API publik `OsisDatePicker` tetap sama.

### 3B. `ProfilPage` (1.751 baris)

Belum ada folder `components/profil/` sama sekali; semua section dan ±20 `useState` menumpuk di satu komponen (`src/pages/ProfilPage.tsx:156`). Klaster state yang teridentifikasi:

| Klaster | State (baris ±) | Pecahan yang diusulkan |
|---|---|---|
| Tab & galeri upload | `activeTab`, `uploadFilter`, `selectedUpload`, `slideIdx`, `copiedUser` (176–184) | `components/profil/ProfilUploadsTab.tsx` |
| Edit profil & avatar | `editSheetOpen`, `avatarZoomOpen`, `nama/bio/username`, `pendingFile/pendingUrl`, `fotoDihapus`, `dragOver` (181–194) | `components/profil/ProfilEditSheet.tsx` (sheet edit + zoom avatar) |
| Ganti password | `pwLama/pwBaru/pwKonfirm`, `showPw`, `savingPw` (195–206) | `components/profil/ProfilPasswordCard.tsx` |
| Statistik | `bundleQuery` (222) + helper `fmtRpCompact`, `absensiColorClass`, `absensiBarBg`, `mapProfilError` (120–155) | `components/profil/ProfilStatsSection.tsx` + helper format ke `components/profil/profil-format.ts` |

Query (`bundleQuery`, mutasi simpan) tetap di page sebagai orkestrator; komponen pecahan menerima data + callback lewat props. Page target: komposer ±500–600 baris.

### 3C. `Sidebar` (±1.460 baris) — opsional, setelah 3A/3B

File `src/components/layout/Sidebar.tsx` ikut besar karena mode edit sidebar (resolver item, tambah menu, grup). Bila dikerjakan: pisahkan bagian **edit mode** (blok di sekitar penanda `lockedSuper`/resolver baris ±406–568) ke `SidebarEditPanel.tsx` di folder yang sama, sidebar normal tinggal render list. Diurutkan setelah ProfilPage karena pola pecahannya sama dan risikonya menyentuh navigasi utama.

---

## Fase 4 — Jangka panjang: AbsensiManager & porting 4 modul

### 4A. `AbsensiManager` (1.656 baris) — kerjain terakhir di kelompok pecah

Dia sudah menjadi orkestrator untuk 28 file di `src/components/absensi/`, tetapi menahan ±30 state dalam 4 klaster (`src/components/absensi/AbsensiManager.tsx`):

| Klaster | State (baris ±) | Pecahan yang diusulkan |
|---|---|---|
| List, filter, rekap | `viewTab`, `q`, `filterStatus`, `filterTanggal`, `rekapSort`, `selectedTahunFokus` (135–165) | `AbsensiRekapTable.tsx` + terima state filterring dari props |
| Form draft absensi | `formOpen/formMode`, `formTanggal`, `formKegiatan`, `formSearch`, `formRows`, `savingForm`, confirm kosongkan/hapus hari (166–181) | `AbsensiFormSheet.tsx` + hook `useAbsensiFormState` di folder `components/absensi/` |
| Mode input langsung | `langsungOpen/Tanggal/Kegiatan/Search/ActiveIdx/Busy`, `confirmSelesaiLangsung`, `selesaiProgress` (184–194) | `AbsensiLangsungPanel.tsx` + hook `useAbsensiLangsungState` |
| Pengaturan | `settingOpen` + dst (197+) | `AbsensiSettingsSheet.tsx` |

Satu klaster per commit dengan typecheck+build di antaranya. Klaster form adalah yang paling berisiko (draft rows adalah sumber data mutasi), jadi urutannya: rekap → settings → langsung → form draft.

Catatan offline: `internal-app` saat ini **tidak punya** mutation outbox IndexedDB (grep `indexedDB`/`persistQueryClient` di src: tidak ada). Ketahanan offline sekarang sebatas query cache localStorage (baca) + cache SW. Bila input absensi di lapangan harus tetap jalan saat offline, itu fitur baru terpisah (antrean lokal + sync saat online meniru pola outbox legacy) — di luar scope pecah file ini, perlu keputusan owner tersendiri.

### 4B. Porting 4 modul placeholder — urut termurah ke termahal

Untuk tiap modul, pola portingnya sama (mengacu modul live yang sudah ada):

1. `src/api/<modul>.ts` — bungkus RPC/select Supabase lama, pola sama dengan `src/api/` lain (kirim `p_user_id`, pakai `cekOk`/`cekId` dari `src/lib/supabase.ts`). Referensi perilaku & nama RPC dibaca dari `assets/js/core/db.js` dan migrasi SQL — **legacy `osis/` + `assets/js/osis/` hanya dibaca, tidak diedit**.
2. `src/pages/<Modul>Page.tsx` — pakai komponen bawaan (`OsisSheet`, `OsisDetailDialog`, `OsisSearchBar`, `OsisFab`).
3. Daftarkan loader baru di `src/lib/route-preload.ts` (objek `loaders` + `LazyPages`) dan preload idle bila perlu.
4. Tambah entry ke `LIVE_PAGE_MAP` di `src/App.tsx` dan set `live: true` (atau hapus flag) di `src/lib/menu.ts`. Field `permission` dan `phase` sudah terisi untuk keempatnya — tidak perlu ubah definisi menu selain flag live.
5. Upload media apa pun wajib jalur R2 presign yang sudah ada (`src/lib/r2.ts`), bukan bucket Supabase legacy.

Urutannya:

| Urutan | Modul | Perkiraan | Alasan |
|---|---|---|---|
| 1 | **Dokumen** | Sedang (±1 API + 1 page) | CRUD arsip + upload R2 + preview PDF/gambar; presign tinggal reuse `lib/r2.ts`. Referensi legacy `osis/dokumen.html` + modul JS lamanya. |
| 2 | **Hasil Wawancara** | Sedang | Halaman rekap read-heavy; logika tampilan sudah ada versi publiknya di root (`hasil-wawancara.html` + modul JS-nya) yang bisa jadi referensi struktur data. |
| 3 | **Tes** | Sedang–berat | Manajemen soal/sesi/penilaian — ada state sesi dan timer yang tidak ada di modul lain. |
| 4 | **Wawancara** | Berat — fase tersendiri | Multi-pewawancara, 8 tabel terkait (`wawancara_calon/sesi/sesi_petugas/jawaban/urutan/turunan/dokumentasi` + pertanyaan), modul legacy lamanya ±2.900 baris JS. Kerjakan paling akhir dan sebaiknya dipecah jadi sub-tahap sendiri dengan rencana terpisah. |

---

## Di luar scope dokumen ini

- Situs publik root (`index.html`, `sw.js` root, dst) — tidak disentuh sama sekali oleh rencana ini.
- Legacy `osis/` + `assets/js/osis/` + `assets/css/osis/` — frozen, tidak diedit/difix/ditambah fitur. Baca-saja untuk referensi RPC.
- Perubahan skema DB / RPC / RLS — bila audit Fase 1B menyimpulkan perlu, itu pekerjaan database terpisah: buat file migrasi di `database/migrations/` dan konfirmasi owner sebelum apply. Dokumen ini tidak mengusulkan SQL apa pun.
- Mutation outbox offline (poin 4A catatan) — fitur baru, bukan bagian pecah file.
- Formatting/prettier dan gate lint ke build — keputusan owner setelah baseline Fase 2B terlihat.

---

## Keputusan owner yang masih terbuka

1. **Fase 1B policy view:** blokir hanya modul uang (Opsi A), blokir semua modul ber-permission (Opsi B), atau status quo read-only (Opsi C)?
2. **Fase 1C:** setuju 4 modul placeholder disembunyikan dari menu+route sampai di-port?
3. **Fase 2B:** ESLint cukup sebagai gate manual, atau setelah baseline bersih mau digabung ke script `build`?

## Checklist eksekusi (per fase)

- [ ] Keputusan owner untuk fase terkait sudah didapat (Fase 1B/1C).
- [ ] `npm run typecheck` lolos.
- [ ] `npm run build` lolos (sekaligus memastikan `dist/sw.js` ter-build).
- [ ] Cek manual di browser: console bersih, network ke Supabase/R2 normal untuk halaman yang disentuh.
- [ ] Tidak ada file legacy `osis/` yang berubah (cek `git status` sebelum commit).
- [ ] Tidak ada secret/keystore/`dist/` yang ikut ter-commit.
