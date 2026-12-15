# Rencana Perbaikan Keamanan Internal-App — OSIS TARPAN ONE (Revisi 2)

> **Status:** RENCANA — belum dieksekusi. Revisi 2 disusun 16 Desember 2026 setelah cross-check ulang ke kode `internal-app/` + inspeksi read-only DB Supabase (tidak ada kode/DB yang diubah).
>
> **Scope:** `internal-app/` + migrasi SQL di `database/migrations/`. Folder legacy `osis/` **frozen** — tidak diedit. Situs publik root hanya disentuh bila memang perlu (mis. `assets/js/core/login.js` / `db.js` sebagai konsumen RPC login).
>
> **Referensi aturan:** `AGENTS.md` (wajib baca dulu) dan `rencana-perbaikan-internal-app.md`. Kalau ada konflik, `AGENTS.md` yang menang.
>
> **Nomor baris** snapshot saat audit — cari nama fungsi/komponennya di kode terbaru sebelum mengedit.

---

## Ringkasan temuan (setelah cross-check)

| # | Temuan | Dampak nyata | Tingkat | Sumber |
|---|---|---|---|---|
| 1 | "Ingat saya" simpan `refresh_token` di localStorage; logout tidak cabut sesi server | Siapa pun di device bersama bisa masuk tanpa password lewat tombol "Masuk sebagai..." | 🔴 Tinggi | `AuthContext.tsx`, `remembered-account.ts`, `LoginPage.tsx` |
| 2 | QR absensi publik: roster dikirim ke anon **sebelum PIN**, kode `RPT-XXXX` pendek, error bisa dienumerasi | Privasi roster + absensi palsu/polusi draft | 🔴 Tinggi | `migrasi-absensi-qr-publik-meet.sql` (fungsi live), `AbsenPublikPage.tsx` |
| 3 | Grant `anon` masih aktif di beberapa RPC | Sebagian cuma noise (badan fungsi sudah guard), tapi `osis_absensi_boleh_angkatan` = oracle tanpa guard | 🟡 Sedang | DB live (`pg_proc`) |
| 4 | `cari_osis_login` bocorin profil + `auth_email`/`auth_id` ke anon | Enumerasi username + bocor email login kustom | 🟡 Sedang | `migrasi-angkatan-2-rls-rpc.sql`, `auth-api.ts`, `assets/js/core/login.js` |
| 5 | Draft form tersimpan 24 jam dan tidak dibersihkan saat logout | Isi form sensitif tersisa di device bersama | 🟢 Rendah–Sedang | `form-draft.ts`, `useFormDraft.ts` |
| 6 | `migrasi_link_auth` tidak cek email Auth pemanggil | Potensi klaim akun baru yang belum tertaut | 🟢 Rendah (saat ini 0 akun belum tertaut) | DB live, `migrasi-crud-osis-users.sql` |
| 7 | Data tabungan/uang kas/kas bisa dibaca semua pengurus satu angkatan lewat API | UI non-manager sudah filter "milik saya", tapi RLS masih kasih semua baris angkatan | 🟡 Sedang (policy) | `TabunganPage.tsx`, `UangKasPage.tsx`, `KeuanganPage.tsx`, `pg_policies` |
| 8 | Cache auth di localStorage bisa dipalsukan untuk lolos UI guard | UI palsu; data/aksi tetap dikunci JWT + RPC + RLS | ⚪ Info / skip | `AuthContext.tsx` |

**Kondisi DB live saat cross-check:**
- `86/86` akun `osis_users` sudah tertaut `auth_id`; `0` akun belum tertaut; **`0` baris punya `password` non-kosong** (kolom legacy sudah kosong semua).
- `57/86` akun memakai `auth_email` **bukan** pola `osis-<id>@osistarpanone.my.id`.
- `osis_id_dari_auth()` dipakai di **36** policy RLS; `osis_angkatan_dari_auth()` di **25** policy; `osis_lintas_angkatan()` di **25** policy; `osis_bisa()` di **3** policy.

---

## Koreksi penting vs Revisi 1 (JANGAN diikuti)

1. **Jangan revoke `osis_id_dari_auth()`, `osis_angkatan_dari_auth()`, `osis_lintas_angkatan()`, `osis_bisa()` dari `authenticated`.**
   RLS di Postgres berjalan dengan privilege pemanggil (`authenticated`), bukan owner fungsi. Fungsi-fungsi itu dipanggil langsung di puluhan policy — kalau di-revoke, query app bisa error `permission denied` dan app praktis mati.
2. **Jangan buang `auth_email` / `auth_id` dari `cari_osis_login` tanpa mengganti alur login.**
   `57` akun butuh `auth_email` kustom untuk `signInWithPassword`; `auth_id` dipakai `auth-api.ts` dan `assets/js/core/login.js` untuk membedakan "sudah tertaut → password salah" vs "belum tertaut → boleh `signUp` klaim". Kalau `auth_id` dihapus mentah-mentah, salah password bisa jatuh ke `signUp()` dan bikin akun yatim.
3. **Jangan blok route `/keuangan`, `/tabungan`, `/uang-kas` untuk non-bendahara.**
   Halaman itu memang punya mode read-only pribadi (`canManage = bisa(...)`); pengurus biasa membukanya untuk lihat saldo tabungan/uang kas sendiri, dan kartu Dashboard juga mengarah ke sana. Kalau mau memperketat data, batasi **scope data di server** (RPC/RLS), bukan memblokir route.
4. **Spoofing cache auth localStorage bukan isu server-side.** Semua aksi tetap lewat JWT + RPC + RLS. Jangan korbankan boot 0ms dari cache hanya untuk ini.
5. **`migrasi_link_auth` bukan prioritas sekarang.** Semua akun sudah tertaut dan password plaintext sudah kosong; cukup pencegahan untuk akun baru di kemudian hari.
6. **Temuan tambahan QR:** `qr_absen_publik_info` di DB live sama sekali tidak menerima parameter PIN; roster lengkap dikirim sebelum PIN diverifikasi. `pin_publik` cuma dipakai untuk menandai `butuh_pin: true`.

---

## Fase 1 — Perbaiki "Ingat saya" + logout (auth, wajib konfirmasi owner)

### Masalah
- `internal-app/src/contexts/AuthContext.tsx` (`logout`): kalau remember aktif dan ada refresh token, alur sengaja **tidak** memanggil `supabase.auth.signOut`, malah menyimpan token ke localStorage lalu reload ke `/login`.
- `internal-app/src/lib/remembered-account.ts`: `isRememberEnabled()` default aktif (`!== "0"`); `saveRememberedWithToken` menyimpan `refreshToken` plaintext.
- `internal-app/src/pages/LoginPage.tsx`: kalau `account.refreshToken` ada, tombol "Masuk sebagai ..." langsung resume tanpa password.

### Langkah (rekomendasi: hapus resume tanpa password)
1. `AuthContext.tsx`:
   - Hapus cabang khusus remember-di-logout yang skip `signOut`.
   - `logout` selalu: catat aktivitas → `clearLocal()` → `queryClient.clear()` → bersihkan draft (lihat Fase 2) → `await supabase.auth.signOut({ scope: "local" })` → (jika remember/simpan profil) `saveRememberedProfile(currentUser)` tanpa token → redirect `/login`.
   - Hapus `resumeRemembered` dari context/interface.
   - `login()` tetap boleh `saveRememberedProfile(nextUser)` saat remember aktif (cuma username/nama/jabatan, tanpa token).
2. `remembered-account.ts`:
   - Hapus `saveRememberedWithToken`, `dropRememberedToken`, dan field `refreshToken` dari tipe (atau baca sebagai `null` untuk kompatibilitas data lama lalu tulis ulang tanpa token).
   - Saat `readRememberedAccount()` menemukan data lama ber-token: buang token dari storage, jangan pernah dipakai.
   - Opsional: TTL profil tersimpan (mis. 30 hari) biar data lama otomatis hilang.
3. `LoginPage.tsx`:
   - Tetap tampilkan kartu "Selamat Datang Kembali" berisi nama/username.
   - Hapus tombol "Masuk sebagai" tanpa password & `handleResume`; **selalu** tampilkan form password (username pakai `account.username`).
   - Pertahankan tombol "Pakai akun lain" (`forgetRememberedAccount`).
4. Bersihkan helper yang tidak terpakai: `readStoredRefreshToken` / `clearStoredSupabaseSession` di `supabase.ts` bila tidak ada pemakai lain.
5. Catatan data lama: refresh token yang sudah terlanjur tersimpan di HP user tidak bisa "dicabut" tanpa memakainya atau lewat admin; minimal stop dipakai + hapus dari storage saat load/login berikutnya, dan token akan kedaluwarsa.

### Alternatif bila owner tetap mau "Masuk sebagai"
- Jadikan **opt-in eksplisit** (default off, checkbox tidak tercentang otomatis), beri TTL pendek (mis. 7 hari), dan tetap panggil `signOut` saat logout biasa. Ini mitigasi sebagian, bukan solusi penuh — rekomendasi tetap hapus resume tanpa password.

### Verifikasi
- Logout → localStorage tidak ada refresh token di `osis_remembered_account_v1`; panggilan `signOut` jalan; sesi server lama gagal di-refresh.
- Buka `/login` → tetap minta password meski kartu akun terakhir muncul.
- Test beda akun, remember on/off, offline.
- `cd internal-app && npm run typecheck && npm run build` lolos.

---

## Fase 2 — Bersihkan draft form saat logout

### Masalah
- `internal-app/src/lib/form-draft.ts` menyimpan teks di localStorage prefix `osis_form_draft_v1:` dan file di IndexedDB `osis_form_drafts_v1` (store `files`), TTL 24 jam.
- `clearLocal()` tidak menghapus draft; draft hanya kedaluwarsa sendiri setelah 24 jam.

### Langkah
1. Tambah `export async function clearAllFormDrafts(): Promise<void>` di `form-draft.ts`:
   - Hapus semua key localStorage yang diawali `osis_form_draft_v1:`.
   - Buat transaksi `readwrite` ke IndexedDB lalu `store.clear()`; resolve aman walau IndexedDB tidak tersedia.
2. Panggil `void clearAllFormDrafts()` di `logout` (satu alur logout hasil Fase 1), sebelum redirect.
   - Jangan taruh di semua `clearLocal()` bila tidak mau draft hilang saat token expired/error definitif; minimal wajib di logout manual. Opsional: bersihkan juga saat ganti akun (login dengan user berbeda).
3. Pastikan `PurgeExpiredFormDrafts` tetap jalan saat boot.

### Verifikasi
- Isi form (mis. Tabungan), tutup sheet tanpa simpan → draft muncul.
- Logout → localStorage key draft hilang; IndexedDB store `files` kosong (cek DevTools → Application).
- `npm run typecheck` + `npm run build` lolos.

---

## Fase 3 — Hardening QR Absensi Publik + revoke anon (1 migrasi SQL)

### Masalah
- `qr_v2_gen_kode_publik`: kode `RPT-` + 4 karakter dari 31 huruf (~923rb kombinasi), kolom `text` bebas sebenarnya.
- `qr_absen_publik_info` (live): tidak ada parameter PIN; roster (`anggota` aktif: nama, kelas, jabatan, tahun, angkatan) + daftar `angkatan` dikembalikan ke anon padahal sesi `butuh_pin` belum diverifikasi.
- `qr_absen_publik_submit`: PIN opsional kalau sesi dibuat tanpa PIN; nama bebas (perlu tetap ada input tamu untuk peserta luar DB, jangan dihapus).
- Error `ERR_NOT_FOUND` vs `ERR_NOT_PUBLIC` berbeda → bisa enumerasi sesi.
- Live DB: `anon_exec = true` pada `qr_v2_gen_kode_publik`, `qr_absen_sesi_buat`, `qr_absen_sesi_publik_atur`, `jabatan_akses_simpan`, `osis_absensi_boleh_angkatan` (kemungkinan dari default privilege Supabase — `REVOKE ... FROM PUBLIC` saja tidak cukup, harus eksplisit `FROM anon`).
- Frontend `AbsenPublikPage.tsx` memuat `qrAbsenPublikInfo(kode, deviceId)` langsung saat mount; belum ada langkah PIN terpisah.

### Langkah DB (file `database/migrations/migrasi-keamanan-3-qr-publik.sql`, owner yang apply)
1. **Kode lebih panjang:** ubah `qr_v2_gen_kode_publik()` jadi `RPT-` + 8 karakter (mis. 8 dari 31 → ~8,5×10¹¹ kombinasi); fallback `md5` 8 karakter. Sesi lama tetap valid.
2. **Sembunyikan roster sebelum PIN:** ubah signature `qr_absen_publik_info(p_kode text, p_device_id text DEFAULT '', p_pin text DEFAULT '')`:
   - Validasi PIN **sebelum** query roster. Kalau sesi punya `pin_publik` dan `p_pin` kosong/salah: return status `ERR_PIN_REQUIRED` / `ERR_PIN_SALAH` + metadata sesi minimal (`kode_publik`, `kegiatan`/`nama_acara`, `tanggal`, `target`, `butuh_pin`, `server_now`), `roster=[]`, `angkatan=[]`.
   - Roster + daftar angkatan hanya dihitung/dikirim setelah PIN valid.
   - Pertimbangkan juga menyembunyikan `me`/`my_draft`? `my_draft` milik device sendiri tidak sensitif; `me` hanya data akun login sendiri — boleh tetap.
   - Samakan error `ERR_NOT_FOUND` dan `ERR_NOT_PUBLIC` jadi satu status generik (mis. `ERR_NOT_FOUND`) + pesan UI generik.
3. **PIN default saat mode publik:** di `qr_absen_sesi_buat` dan `qr_absen_sesi_publik_atur`, saat `allow_publik = true` dan `p_pin_publik` kosong, generate PIN acak (mis. 6 karakter) dan return ke operator; opsional tetap izinkan operator mematikan PIN kalau memang perlu sesi tanpa PIN (keputusan owner).
4. **Submit publik:**
   - Tetap tolak bila sesi punya PIN dan PIN salah (sudah ada).
   - Batasi `p_status` untuk publik? Minimal `hadir`/`izin` tetap boleh dengan alasan; jangan sampai input tamu dihapus karena dipakai peserta luar DB. Tandai entri manual/tamu di draft/rekap (mis. tambah kolom/flag `is_tamu` atau `metode` yang jelas) supaya operator bisa membedakan.
   - Validasi `p_panitia_id` hanya untuk sesi target panitia + acara cocok; kalau tidak, null-kan (jangan percaya ID dari anon).
   - Rate limit sederhana (mis. via Worker/Edge atau tabel percobaan per device/kode) bila memungkinkan; minimal kode 8 karakter + PIN membuat brute force tidak praktis.
5. **Revoke grant (aman, setelah cek dependency):**
   - `REVOKE ALL ON FUNCTION public.qr_v2_gen_kode_publik() FROM PUBLIC, anon, authenticated;` (pastikan tidak dipanggil langsung dari client; kalau dipanggil dari fungsi SECURITY DEFINER lain tetap jalan).
   - `REVOKE EXECUTE ... FROM PUBLIC, anon;` untuk `qr_absen_sesi_buat`, `qr_absen_sesi_publik_atur`, `jabatan_akses_simpan` (tetap `GRANT` ke `authenticated, service_role`).
   - Untuk `osis_absensi_boleh_angkatan(p_user_id, p_row_angkatan_id)`: revoke dari anon + bungkus guard `IF coalesce(auth.role(),'') <> 'service_role' THEN p_user_id := public.osis_id_dari_auth(); END IF;` (cek dulu semua pemanggil/RPC yang memakainya).
   - **Jangan** revoke helper RLS (`osis_id_dari_auth`, `osis_angkatan_dari_auth`, `osis_lintas_angkatan`, `osis_bisa`).
   - Endpoint publik yang tetap boleh anon: `cari_osis_login` (setelah dipangkas di Fase 4), `qr_absen_publik_info`, `qr_absen_publik_submit`, dan RPC publik situs root — daftar ulang sebelum revoke massal.
6. Cek ulang dengan query `has_function_privilege('anon', oid, 'EXECUTE')` = false untuk fungsi target.

### Langkah frontend (`internal-app/`)
- `src/api/absensi.ts`: tambah parameter `p_pin` di `qrAbsenPublikInfo`, update tipe status (`ERR_PIN_REQUIRED`/`ERR_PIN_SALAH`).
- `AbsenPublikPage.tsx`: alur 2 tahap — panggil info tanpa PIN untuk dapat metadata `butuh_pin`; jika butuh PIN tampilkan form PIN dulu, baru panggil info dengan PIN untuk mendapat roster. Jangan masukkan PIN ke query key yang dipersist ke localStorage (atau tambahkan prefix `qr-publik` ke `SKIP_PREFIXES` di `query-cache.ts`).
- `AbsensiQrPage` / `QrActiveSessionView` / `AbsensiQrShared`: sesuaikan tampilan kode lebih panjang & PIN auto-generate; jangan hapus input manual tamu.
- Cek `pesanQr` untuk status baru.

### Verifikasi
- Anon tanpa PIN pada sesi ber-PIN → tidak dapat roster/angkatan; PIN benar → roster muncul.
- Submit tanpa PIN/salah PIN ditolak; submit tamu manual tetap bisa (dengan PIN) dan tertandai.
- Sesi internal/scan kartu tidak berubah.
- `npm run typecheck` + `npm run build` lolos; tes manual di 2 device/browser.

---

## Fase 4 — Pangkas `cari_osis_login` dengan aman (setelah keputusan owner)

### Masalah
- `cari_osis_login(p_username)` SECURITY DEFINER, `anon_exec = true`, mengembalikan `id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, lintas_angkatan, auth_id, auth_email`.
- Dipakai `internal-app/src/lib/auth-api.ts` dan `assets/js/core/db.js` + `assets/js/core/login.js`.

### Langkah
1. Pertahankan minimal field yang dipakai alur login: `id`, `username`, `auth_email`, `auth_id` (atau ganti `auth_id` jadi boolean `sudah_tertaut` + update **kedua** konsumen: `internal-app/src/lib/auth-api.ts` dan root `assets/js/core/login.js`).
2. Hapus field yang tidak perlu untuk anon: `foto`, `bio`, `jabatan`, `angkatan`, `angkatan_id`, `lintas_angkatan` (pastikan `getOsisUser` / `login.js` tidak memakainya sebelum login; profil lengkap diambil setelah login lewat `getOsisUserById`).
3. `auth_email` tetap perlu selama 57 akun pakai email kustom. Kalau owner mau hapus total, siapkan dulu proxy login (Edge Function/Worker) atau migrasi email Auth; jangan hapus duluan.
4. Tambahkan rate limit/enumerasi guard bila memungkinkan (mis. via Worker/Edge atau tabel hit) + pesan generik di UI.
5. Verifikasi login: akun email kustom, akun `osis-<id>@`, password salah (harus tetap "Password salah", bukan `signUp`), akun belum tertaut (jika ada di masa depan). Root `assets/js/core/login.js` juga diuji.

---

## Fase 5 — Scope data keuangan (policy, opsional / keputusan owner)

### Fakta
- `TabunganPage.tsx`, `UangKasPage.tsx`, `KeuanganPage.tsx` memakai `canManage = bisa("tabungan"|"uang-kas"|"keuangan")`; non-manager dapat tampilan read-only/pribadi (mis. "Tabungan Saya", "Uang Kas Saya", `hanyaSaya` default true).
- Tapi query `fetchTabunganList` / `fetchUangKasSetoran` / `fetchKas` mengambil baris satu angkatan; RLS `osis_tabungan`, `osis_uang_kas_setoran`, `osis_kas` cuma cek login OSIS + angkatan. Jadi pengurus biasa secara teknis masih bisa lihat semua baris lewat DevTools/API meskipun UI menyembunyikannya, dan halaman `/keuangan` bisa dibuka read-only.
- Sidebar saat ini hanya memfilter `superOnly`, bukan `permission`; ini konsisten dengan desain read-only.

### Pilihan
- **A (status quo terarah):** pertahankan route read-only; pastikan tombol manajemen sudah terkunci `canManage` + `butuh()` server-side (sudah). Anggap data satu angkatan memang boleh dilihat pengurus.
- **B (lebih ketat, butuh kerja server):** buat RPC baca khusus non-manager yang hanya mengembalikan baris milik sendiri / agregat, dan pertahankan RLS untuk manager. Jangan blok route sebelum RPC baru siap.
- **C:** blokir total non-manager dari modul uang — **tidak disarankan** karena memutus fitur saldo pribadi & kartu Dashboard.

---

## Fase 6 — Hardening kecil (rendah, bisa menyusul)

1. **`migrasi_link_auth`:** tambahkan cek `auth.users.email` milik `auth.uid()` cocok dengan `p_email` (case-insensitive) sebelum update `auth_id`, plus rate limit/audit. Kolom `osis_users.password` sudah kosong semua di live DB (86/86), jadi ini pencegahan akun baru.
2. **Grant noise:** `osis_user_preferences` masih grant INSERT/UPDATE/DELETE ke `authenticated` padahal policy hanya SELECT; revoke grant tulis langsung. `osis_users` masih grant SELECT beberapa kolom ke anon meski policy `TO authenticated`; revoke untuk kebersihan.
3. **Cache auth localStorage:** biarkan (info-only); pastikan tidak ada pengecekan keamanan baru yang cuma client-side tanpa RPC/RLS.
4. **`.env`/secret:** tidak ada service_role di frontend (sudah aman).

---

## Keputusan owner yang dibutuhkan

1. **Fase 1:** setuju hapus total "Masuk sebagai" tanpa password (disarankan), atau mau versi opt-in + TTL?
2. **Fase 3:** wajib PIN untuk semua sesi publik (auto-generate, disarankan) atau PIN tetap opsional?
3. **Fase 3:** input manual tamu tetap ada + ditandai — setuju?
4. **Fase 4:** boleh pangkas field profil `cari_osis_login`, dan pertahankan `auth_email`/`auth_id` dulu (disarankan) atau mau ganti `auth_id` jadi boolean + update root `login.js`?
5. **Fase 5:** pilih A / B / C untuk scope data keuangan.
6. **Migrasi SQL:** setuju dibuat file `database/migrations/migrasi-keamanan-3-qr-publik.sql` (owner yang review & apply)?

## Urutan eksekusi yang disarankan
1. Fase 1 (Remember-Me) + Fase 2 (draft cleanup) — murni frontend `internal-app/`, cepat, dampak langsung.
2. Fase 3 (QR publik + revoke anon) — 1 file migrasi SQL + update halaman publik/QR.
3. Fase 4 (pangkas `cari_osis_login`) — setelah keputusan owner, update internal-app + root login.js.
4. Fase 5/6 sesuai kebutuhan.

## Checklist eksekusi (per fase)
- [ ] Baca ulang `AGENTS.md` + cek kode terbaru (jangan percaya nomor baris buta).
- [ ] Tidak ada file legacy `osis/` yang berubah (`git status`).
- [ ] Tidak ada secret/keystore/`dist/`/`twa/` yang ikut ter-commit.
- [ ] `cd internal-app && npm run typecheck && npm run build` lolos untuk tiap perubahan kode internal-app.
- [ ] Edit JS root (`assets/js/...`) dicek minimal `node --check`.
- [ ] Uji manual di browser untuk alur yang disentuh (login/logout, QR publik, draft).
- [ ] Perubahan DB lewat file migrasi di `database/migrations/`; apply hanya setelah konfirmasi owner.
- [ ] Verifikasi ulang grant/guard via query read-only `pg_proc` + `has_function_privilege`.
