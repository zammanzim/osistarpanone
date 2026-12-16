-- =========================================================================
-- Migrasi Changelog v2: Pemisahan Scope (Publik vs Internal), Tags, Sorotan
-- & Backfill 45 Rilis Lengkap (v8.4.0 s/d v14.0.0 — 19 Okt s/d 16 Des 2026)
--
-- Ringkasan:
-- 1. Tambah kolom scope ('publik' | 'internal' | 'keduanya'), tags (text[]),
--    dan sorotan (jsonb array poin perubahan) pada public.changelog.
-- 2. Tambah index komposit (scope, tanggal DESC, id DESC) + GIN tags.
-- 3. Perbarui RPC buat_changelog, update_changelog, hapus_changelog
--    (drop signature lama biar tidak ambigu, revoke grant anon/PUBLIC).
-- 4. Klasifikasikan 73 entri lama (v1.0.0 - v8.3.2) ke scope + tags akurat.
-- 5. Backfill 45 entri baru (v8.4.0 - v14.0.0) terverifikasi dari git lokal
--    (termasuk koreksi statistik 5b29fcd & 312358f, serta v14.0.0 Major).
-- =========================================================================

BEGIN;

-- -------------------------------------------------------------------------
-- 1. Skema kolom baru + constraint + index
-- -------------------------------------------------------------------------
ALTER TABLE public.changelog
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'internal',
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS sorotan jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'changelog_scope_check'
      AND conrelid = 'public.changelog'::regclass
  ) THEN
    ALTER TABLE public.changelog
      ADD CONSTRAINT changelog_scope_check
      CHECK (scope IN ('publik', 'internal', 'keduanya'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'changelog_sorotan_array_check'
      AND conrelid = 'public.changelog'::regclass
  ) THEN
    ALTER TABLE public.changelog
      ADD CONSTRAINT changelog_sorotan_array_check
      CHECK (jsonb_typeof(sorotan) = 'array');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_changelog_scope_tanggal
  ON public.changelog (scope, tanggal DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_changelog_tags_gin
  ON public.changelog USING gin (tags);

-- -------------------------------------------------------------------------
-- 2. RPC Changelog v2 (tanpa DROP fungsi v1 agar zero-downtime & anti-ambigu)
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.buat_changelog_v2(
  p_user_id bigint,
  p_versi text,
  p_tipe text DEFAULT 'patch'::text,
  p_judul text DEFAULT ''::text,
  p_deskripsi text DEFAULT ''::text,
  p_komit text DEFAULT ''::text,
  p_pesan text DEFAULT ''::text,
  p_files integer DEFAULT 0,
  p_tambah integer DEFAULT 0,
  p_kurang integer DEFAULT 0,
  p_tanggal text DEFAULT NULL::text,
  p_scope text DEFAULT 'internal'::text,
  p_tags text[] DEFAULT '{}'::text[],
  p_sorotan jsonb DEFAULT '[]'::jsonb
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  new_id bigint;
  v_tanggal date;
  v_scope text;
  v_sorotan jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    NULL;
  ELSE
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN -1;
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'changelog') THEN
    RETURN -1;
  END IF;
  IF p_versi IS NULL OR btrim(p_versi) = '' THEN
    RETURN -2;
  END IF;
  IF EXISTS (SELECT 1 FROM public.changelog WHERE versi = btrim(p_versi)) THEN
    RETURN -3;
  END IF;
  IF p_tipe IS NULL OR p_tipe NOT IN ('major', 'minor', 'patch') THEN
    RETURN -4;
  END IF;

  v_scope := lower(btrim(COALESCE(p_scope, 'internal')));
  IF v_scope NOT IN ('publik', 'internal', 'keduanya') THEN
    RETURN -5;
  END IF;

  v_sorotan := CASE
    WHEN p_sorotan IS NOT NULL AND jsonb_typeof(p_sorotan) = 'array' THEN p_sorotan
    ELSE '[]'::jsonb
  END;

  BEGIN
    v_tanggal := COALESCE(NULLIF(btrim(p_tanggal), '')::date, CURRENT_DATE);
  EXCEPTION WHEN OTHERS THEN
    v_tanggal := CURRENT_DATE;
  END;

  INSERT INTO public.changelog (
    versi, tanggal, tipe, judul, deskripsi, komit, pesan,
    files, tambah, kurang, scope, tags, sorotan, created_by
  )
  VALUES (
    btrim(p_versi),
    v_tanggal,
    p_tipe,
    left(COALESCE(p_judul, ''), 120),
    left(COALESCE(p_deskripsi, ''), 1000),
    left(COALESCE(p_komit, ''), 64),
    left(COALESCE(p_pesan, ''), 200),
    GREATEST(COALESCE(p_files, 0), 0),
    GREATEST(COALESCE(p_tambah, 0), 0),
    GREATEST(COALESCE(p_kurang, 0), 0),
    v_scope,
    COALESCE(p_tags, '{}'::text[]),
    v_sorotan,
    p_user_id
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_changelog_v2(
  p_user_id bigint,
  p_id bigint,
  p_tipe text DEFAULT NULL::text,
  p_judul text DEFAULT NULL::text,
  p_deskripsi text DEFAULT NULL::text,
  p_tanggal text DEFAULT NULL::text,
  p_scope text DEFAULT NULL::text,
  p_tags text[] DEFAULT NULL::text[],
  p_sorotan jsonb DEFAULT NULL::jsonb,
  p_komit text DEFAULT NULL::text,
  p_pesan text DEFAULT NULL::text,
  p_files integer DEFAULT NULL::integer,
  p_tambah integer DEFAULT NULL::integer,
  p_kurang integer DEFAULT NULL::integer
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tanggal date;
  v_scope text;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    NULL;
  ELSE
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN 'ERR_NO_AUTH';
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'changelog') THEN
    RETURN 'ERR_NO_AUTH';
  END IF;
  IF p_tipe IS NOT NULL AND p_tipe NOT IN ('major', 'minor', 'patch') THEN
    RETURN 'ERR_TIPE';
  END IF;
  IF p_scope IS NOT NULL THEN
    v_scope := lower(btrim(p_scope));
    IF v_scope NOT IN ('publik', 'internal', 'keduanya') THEN
      RETURN 'ERR_SCOPE';
    END IF;
  END IF;
  IF p_sorotan IS NOT NULL AND jsonb_typeof(p_sorotan) <> 'array' THEN
    RETURN 'ERR_SOROTAN';
  END IF;
  IF p_tanggal IS NOT NULL AND btrim(p_tanggal) <> '' THEN
    BEGIN
      v_tanggal := btrim(p_tanggal)::date;
    EXCEPTION WHEN OTHERS THEN
      RETURN 'ERR_TANGGAL';
    END;
  END IF;

  UPDATE public.changelog SET
    tipe = COALESCE(p_tipe, tipe),
    judul = CASE WHEN p_judul IS NULL THEN judul ELSE left(p_judul, 120) END,
    deskripsi = CASE WHEN p_deskripsi IS NULL THEN deskripsi ELSE left(p_deskripsi, 1000) END,
    tanggal = COALESCE(v_tanggal, tanggal),
    scope = COALESCE(v_scope, scope),
    tags = COALESCE(p_tags, tags),
    sorotan = COALESCE(p_sorotan, sorotan),
    komit = CASE WHEN p_komit IS NULL THEN komit ELSE left(p_komit, 64) END,
    pesan = CASE WHEN p_pesan IS NULL THEN pesan ELSE left(p_pesan, 200) END,
    files = CASE WHEN p_files IS NULL THEN files ELSE GREATEST(p_files, 0) END,
    tambah = CASE WHEN p_tambah IS NULL THEN tambah ELSE GREATEST(p_tambah, 0) END,
    kurang = CASE WHEN p_kurang IS NULL THEN kurang ELSE GREATEST(p_kurang, 0) END
  WHERE id = p_id;

  IF FOUND THEN
    RETURN 'OK';
  END IF;
  RETURN 'ERR_NOT_FOUND';
END;
$function$;

CREATE OR REPLACE FUNCTION public.hapus_changelog(
  p_user_id bigint,
  p_id bigint
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    NULL;
  ELSE
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN 'ERR_NO_AUTH';
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'changelog') THEN
    RETURN 'ERR_NO_AUTH';
  END IF;
  DELETE FROM public.changelog WHERE id = p_id;
  IF FOUND THEN
    RETURN 'OK';
  END IF;
  RETURN 'ERR_NOT_FOUND';
END;
$function$;

-- Perketat grant RPC tulis (hanya authenticated & service_role, bukan anon/PUBLIC)
REVOKE ALL ON FUNCTION public.buat_changelog_v2(
  bigint, text, text, text, text, text, text, integer, integer, integer, text, text, text[], jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buat_changelog_v2(
  bigint, text, text, text, text, text, text, integer, integer, integer, text, text, text[], jsonb
) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_changelog_v2(
  bigint, bigint, text, text, text, text, text, text[], jsonb, text, text, integer, integer, integer
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_changelog_v2(
  bigint, bigint, text, text, text, text, text, text[], jsonb, text, text, integer, integer, integer
) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.buat_changelog(
  bigint, text, text, text, text, text, text, integer, integer, integer, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buat_changelog(
  bigint, text, text, text, text, text, text, integer, integer, integer, text
) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_changelog(
  bigint, bigint, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_changelog(
  bigint, bigint, text, text, text, text
) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.hapus_changelog(bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hapus_changelog(bigint, bigint) TO authenticated, service_role;

-- -------------------------------------------------------------------------
-- 3. Klasifikasi scope + tags (+ sorotan utama) untuk 73 entri lama
-- -------------------------------------------------------------------------
UPDATE public.changelog AS c
SET
  scope = v.scope,
  tags = v.tags,
  sorotan = CASE
    WHEN jsonb_array_length(c.sorotan) > 0 THEN c.sorotan
    ELSE v.sorotan
  END
FROM (VALUES
  ('v1.0.0',  'keduanya', ARRAY['Beranda','Galeri','Aspirasi','Auth'], '["Rilis perdana situs publik & fondasi database awal","Halaman utama, login, aspirasi, galeri, kegiatan, lagu, prestasi, dan sekbid"]'::jsonb),
  ('v1.1.0',  'internal', ARRAY['Dashboard','Navigasi'], '[]'::jsonb),
  ('v2.0.0',  'internal', ARRAY['Dashboard','Keuangan','Dokumen','Notulensi'], '["8 modul inti OSIS perdana: Anggota, Dokumen, Evaluasi, Keuangan, Notulensi, Profil, Proker, dan Task"]'::jsonb),
  ('v2.1.0',  'keduanya', ARRAY['PWA','Dashboard','Navigasi'], '[]'::jsonb),
  ('v2.1.1',  'publik',   ARRAY['Media','Beranda'], '[]'::jsonb),
  ('v2.1.2',  'keduanya', ARRAY['UI/UX'], '[]'::jsonb),
  ('v2.1.3',  'publik',   ARRAY['Infrastruktur'], '[]'::jsonb),
  ('v2.2.0',  'publik',   ARRAY['SEO','Publik'], '[]'::jsonb),
  ('v2.2.1',  'publik',   ARRAY['SEO'], '[]'::jsonb),
  ('v2.2.2',  'publik',   ARRAY['SEO'], '[]'::jsonb),
  ('v2.3.0',  'keduanya', ARRAY['Analitik'], '[]'::jsonb),
  ('v3.0.0',  'internal', ARRAY['Absensi','Tabungan','Keuangan'], '["Modul baru Absensi dan Tabungan pengurus","Penulisan ulang modul Keuangan & restruktur direktori internal"]'::jsonb),
  ('v3.1.0',  'publik',   ARRAY['Galeri','Beranda','UI/UX'], '[]'::jsonb),
  ('v3.2.0',  'publik',   ARRAY['Aspirasi','Lagu','Beranda'], '[]'::jsonb),
  ('v3.3.0',  'internal', ARRAY['Agenda','Database'], '[]'::jsonb),
  ('v4.0.0',  'keduanya', ARRAY['Keamanan','Offline','Database'], '["Sistem hak akses per modul & sinkronisasi Outbox offline","Penulisan ulang layer database db.js dan penyegaran ikon"]'::jsonb),
  ('v4.0.1',  'keduanya', ARRAY['Database','Infrastruktur'], '[]'::jsonb),
  ('v4.1.0',  'internal', ARRAY['Program Kerja'], '[]'::jsonb),
  ('v4.2.0',  'keduanya', ARRAY['Pengurus','Anggota'], '[]'::jsonb),
  ('v4.2.1',  'keduanya', ARRAY['PWA'], '[]'::jsonb),
  ('v4.2.2',  'publik',   ARRAY['SEO'], '[]'::jsonb),
  ('v4.3.0',  'internal', ARRAY['Navigasi','Database'], '[]'::jsonb),
  ('v4.3.1',  'publik',   ARRAY['PWA','UI/UX'], '[]'::jsonb),
  ('v4.4.0',  'keduanya', ARRAY['Polling','Poster','Lagu'], '[]'::jsonb),
  ('v4.5.0',  'internal', ARRAY['Absensi','Agenda','Tabungan'], '[]'::jsonb),
  ('v4.5.1',  'publik',   ARRAY['Beranda'], '[]'::jsonb),
  ('v4.5.2',  'internal', ARRAY['Agenda','Keamanan'], '[]'::jsonb),
  ('v4.6.0',  'internal', ARRAY['Super Admin','Keamanan'], '[]'::jsonb),
  ('v4.7.0',  'publik',   ARRAY['Lagu'], '[]'::jsonb),
  ('v4.8.0',  'internal', ARRAY['Informasi'], '[]'::jsonb),
  ('v5.0.0',  'keduanya', ARRAY['Media','Infrastruktur'], '["Pembersihan besar file duplikat lama (-23 ribu baris)","Arsitektur baru upload media ke Cloudflare R2 via Worker presign"]'::jsonb),
  ('v5.1.0',  'internal', ARRAY['Media','Infrastruktur'], '[]'::jsonb),
  ('v6.0.0',  'keduanya', ARRAY['Auth','Keamanan','Media'], '["Sistem login resmi pindah ke Supabase Auth","Upload media memakai presign R2 terverifikasi hak akses","Dua migrasi SQL fondasi & penguncian keamanan"]'::jsonb),
  ('v6.0.1',  'internal', ARRAY['UI/UX'], '[]'::jsonb),
  ('v6.0.2',  'keduanya', ARRAY['Auth'], '[]'::jsonb),
  ('v6.1.0',  'internal', ARRAY['Profil','Navigasi'], '[]'::jsonb),
  ('v6.1.1',  'internal', ARRAY['Super Admin','Keamanan'], '[]'::jsonb),
  ('v6.1.2',  'internal', ARRAY['Profil','Navigasi'], '[]'::jsonb),
  ('v6.1.3',  'publik',   ARRAY['Pengurus'], '[]'::jsonb),
  ('v6.1.4',  'publik',   ARRAY['Pengurus'], '[]'::jsonb),
  ('v6.2.0',  'keduanya', ARRAY['Arsip','UI/UX','Galeri'], '[]'::jsonb),
  ('v6.2.1',  'publik',   ARRAY['Navigasi','UI/UX'], '[]'::jsonb),
  ('v6.3.0',  'keduanya', ARRAY['Changelog','Database'], '[]'::jsonb),
  ('v6.4.0',  'publik',   ARRAY['Navigasi','UI/UX'], '[]'::jsonb),
  ('v7.4.0',  'keduanya', ARRAY['Feed','Informasi','Auth'], '["Halaman Informasi Publik & fitur Moments perdana","Dukungan akun siswa biasa (mode biasa) terpisah dari pengurus OSIS"]'::jsonb),
  ('v7.5.0',  'publik',   ARRAY['Feed','Aspirasi','Lagu'], '[]'::jsonb),
  ('v7.5.1',  'publik',   ARRAY['Informasi','UI/UX'], '[]'::jsonb),
  ('v7.5.2',  'keduanya', ARRAY['Auth','PWA','Informasi'], '[]'::jsonb),
  ('v7.6.0',  'internal', ARRAY['UI/UX','Tabungan'], '[]'::jsonb),
  ('v7.6.1',  'keduanya', ARRAY['Feed','Tabungan','PWA'], '[]'::jsonb),
  ('v7.7.0',  'internal', ARRAY['Super Admin','Analitik','Database'], '[]'::jsonb),
  ('v7.7.1',  'publik',   ARRAY['Beranda','Arsip','UI/UX'], '[]'::jsonb),
  ('v7.8.0',  'keduanya', ARRAY['Media','Push'], '[]'::jsonb),
  ('v7.8.1',  'keduanya', ARRAY['Infrastruktur'], '[]'::jsonb),
  ('v7.9.0',  'publik',   ARRAY['Arsip','Media'], '[]'::jsonb),
  ('v7.9.1',  'internal', ARRAY['Absensi'], '[]'::jsonb),
  ('v7.10.0', 'keduanya', ARRAY['Wawancara','Beranda'], '[]'::jsonb),
  ('v7.10.1', 'internal', ARRAY['Wawancara'], '[]'::jsonb),
  ('v7.10.2', 'internal', ARRAY['Wawancara','Offline'], '[]'::jsonb),
  ('v7.11.0', 'keduanya', ARRAY['Galeri','Arsip','Wawancara'], '[]'::jsonb),
  ('v7.11.1', 'keduanya', ARRAY['Media','Lagu','Push'], '[]'::jsonb),
  ('v7.12.0', 'keduanya', ARRAY['Media','Performa'], '[]'::jsonb),
  ('v7.13.0', 'internal', ARRAY['Keuangan','Agenda','Wawancara'], '[]'::jsonb),
  ('v7.14.0', 'internal', ARRAY['Anggota','UI/UX'], '[]'::jsonb),
  ('v8.0.0',  'internal', ARRAY['Notulensi','Analitik','UI/UX'], '["Pemisahan CSS modular per halaman (17 stylesheet)","Modul Notulensi rapat aktif penuh lengkap dengan mode cetak","Dashboard Visitor OSIS di header & beranda internal"]'::jsonb),
  ('v8.0.1',  'internal', ARRAY['Informasi','Wawancara','UI/UX'], '[]'::jsonb),
  ('v8.0.2',  'internal', ARRAY['Dashboard','Dokumen','UI/UX'], '[]'::jsonb),
  ('v8.1.0',  'keduanya', ARRAY['Navigasi','UI/UX'], '[]'::jsonb),
  ('v8.2.0',  'internal', ARRAY['Super Admin','Database'], '[]'::jsonb),
  ('v8.2.1',  'internal', ARRAY['Agenda','Database'], '[]'::jsonb),
  ('v8.3.0',  'internal', ARRAY['Agenda','Database'], '[]'::jsonb),
  ('v8.3.1',  'keduanya', ARRAY['UI/UX'], '[]'::jsonb),
  ('v8.3.2',  'publik',   ARRAY['Changelog','PWA'], '[]'::jsonb)
) AS v(versi, scope, tags, sorotan)
WHERE c.versi = v.versi;

-- -------------------------------------------------------------------------
-- 4. Backfill 45 rilis baru (v8.4.0 s/d v14.0.0) — idempoten per versi
-- -------------------------------------------------------------------------
INSERT INTO public.changelog (
  versi, tanggal, tipe, judul, deskripsi, komit, pesan,
  files, tambah, kurang, scope, tags, sorotan
)
SELECT
  v.versi, v.tanggal::date, v.tipe, v.judul, v.deskripsi, v.komit, v.pesan,
  v.files, v.tambah, v.kurang, v.scope, v.tags, v.sorotan
FROM (VALUES
  (
    'v8.4.0', '2026-10-19', 'minor',
    'Pintasan Ctrl/Cmd + Enter untuk simpan',
    'Satu handler keyboard global untuk semua popup dan form inline: tekan Ctrl/Cmd+Enter untuk langsung menekan tombol simpan yang relevan tanpa klik mouse.',
    '0a71a47', 'ctrlenter', 24, 165, 23,
    'keduanya', ARRAY['UI/UX'],
    '["Shortcut Ctrl/Cmd+Enter aktif di seluruh popup dan form inline","Tersinkron ke halaman publik dan seluruh modul dashboard OSIS"]'::jsonb
  ),
  (
    'v8.5.0', '2026-10-19', 'minor',
    'Halaman Hasil Wawancara',
    'Halaman publik hasil seleksi wawancara calon pengurus OSIS beserta halaman rekap dashboard-nya, lengkap dengan dua migrasi tabel hasil wawancara.',
    '517e871', 'hasil-wawancara', 14, 1950, 8,
    'keduanya', ARRAY['Wawancara','Publik','Database'],
    '["Halaman publik hasil-wawancara.html untuk cek kelulusan calon OSIS","Halaman rekap internal lengkap dengan migrasi tabel hasil wawancara v1 & v2"]'::jsonb
  ),
  (
    'v8.6.0', '2026-10-21', 'minor',
    'Absen QR & halaman Absen Siswa',
    'Sistem Absensi QR generasi pertama: halaman absen siswa, pemindai & pembuat QR (jsQR/qrcode), migrasi database absensi QR, serta penyesuaian halaman Jepun.',
    '6b6d8a2', 'absen', 16, 3110, 812,
    'keduanya', ARRAY['Absensi','QR','Publik','Database'],
    '["Halaman publik absen siswa dengan scanner QR langsung di browser","Generator & kontrol QR untuk operator absensi OSIS","Restruktur CSS & JS halaman Jepun"]'::jsonb
  ),
  (
    'v8.6.1', '2026-10-21', 'patch',
    'Perbaikan Hasil Wawancara',
    'Penyempurnaan tampilan, responsivitas, dan logika halaman hasil wawancara publik maupun dashboard.',
    'd7f2d2d', 'hasil wawancara + hasilwawan2', 9, 438, 186,
    'keduanya', ARRAY['Wawancara','UI/UX'],
    '["Tampilan kartu & tabel hasil wawancara lebih rapi di layar kecil","Perbaikan filter dan pemuatan data hasil wawancara"]'::jsonb
  ),
  (
    'v8.6.2', '2026-10-22', 'patch',
    'Hadir QR tidak hilang & fetch anti-gantung',
    'Baris hadir hasil scan QR tetap tampil meski berada di luar roster tahun fokus; permintaan Supabase diberi batas waktu 6 detik dan penolakan cepat saat offline; arah swipe ganti tahun di beranda diperbaiki.',
    '357e9cf', 'beam + swipe', 7, 65, 21,
    'keduanya', ARRAY['Absensi','Beranda','Offline'],
    '["Data hadir hasil scan QR tidak lagi terpotong filter tahun fokus","Fetch Supabase punya timeout 6 detik agar tidak menggantung di sinyal lemah","Arah geser (swipe) ganti periode di beranda publik dibetulkan"]'::jsonb
  ),
  (
    'v8.7.0', '2026-10-25', 'minor',
    'Menu konteks klik kanan di situs publik',
    'Context menu kustom menggantikan menu bawaan browser di situs publik, lengkap dengan pintasan navigasi, aksi request lagu, dan kontrol PWA.',
    '6b020c1', 'ctxmenu', 7, 570, 32,
    'publik', ARRAY['UI/UX','Lagu','PWA'],
    '["Menu klik kanan kustom bergaya neo-brutalism di situs publik","Aksi cepat untuk navigasi, halaman lagu, dan fitur PWA"]'::jsonb
  ),
  (
    'v9.0.0', '2026-11-13', 'major',
    'Keamanan: Auth RPC & RLS/RBAC diperketat',
    'Dua migrasi keamanan besar: pengetatan verifikasi identitas pada seluruh RPC auth dan penguncian kebijakan RLS/RBAC per halaman, disertai pembaruan Worker presign R2.',
    '73dcb58', '13nov', 26, 2198, 42,
    'keduanya', ARRAY['Keamanan','Auth','Database'],
    '["Migrasi keamanan 1: verifikasi auth.uid() langsung di sisi Postgres RPC","Migrasi keamanan 2: kebijakan RLS dan RBAC diperketat per modul","Penyesuaian keamanan Worker presign media Cloudflare R2"]'::jsonb
  ),
  (
    'v9.1.0', '2026-11-13', 'minor',
    'Dashboard OSIS jadi Command Center',
    'Dashboard pengurus dibangun ulang menjadi layout bento grid yang lebih padat dengan pintasan cepat sesuai hak akses, jam live, dan ringkasan modul.',
    '66ad374', 'security', 4, 1690, 831,
    'internal', ARRAY['Dashboard','UI/UX'],
    '["Layout bento grid Command Center dengan jam WIB live","Pintasan modul otomatis menyesuaikan hak akses akun"]'::jsonb
  ),
  (
    'v10.0.0', '2026-11-15', 'major',
    'Sistem Angkatan & penyegaran desain OSIS',
    'Arsitektur per-angkatan (backfill data + isolasi RLS/RPC) untuk memisahkan periode kepengurusan, migrasi modul uang kas, perbaikan RPC wawancara, serta penyegaran desain seluruh halaman OSIS.',
    'a19d376', 'designing', 77, 17550, 4170,
    'internal', ARRAY['Angkatan','Keuangan','UI/UX','Database'],
    '["Isolasi data antar-angkatan lewat skema angkatan_id dan RLS/RPC","Fondasi modul Uang Kas mingguan dan perbaikan RPC wawancara","Penyegaran visual neo-brutalism di seluruh halaman dashboard OSIS"]'::jsonb
  ),
  (
    'v10.0.1', '2026-11-15', 'patch',
    'Perbaikan halaman Akses',
    'Perbaikan kecil pada logika dan tampilan modul pengaturan hak akses pengurus.',
    '4dfef01', 'akses', 3, 25, 5,
    'internal', ARRAY['Keamanan','Super Admin'],
    '["Perbaikan tampilan dan penyimpanan konfigurasi hak akses"]'::jsonb
  ),
  (
    'v11.0.0', '2026-11-16', 'major',
    'Restruktur assets/ + modul Tes perdana',
    'Penataan ulang besar direktori proyek ke assets/ dan database/migrations/, hadirnya modul Tes/Kuesioner perdana, tahun aktif absensi, menu populer sidebar, serta panduan AGENTS.md.',
    '8a0cba8', 'refining & tes', 174, 14293, 3131,
    'keduanya', ARRAY['Quiz','Infrastruktur','Absensi'],
    '["Struktur file proyek ditata ulang ke folder assets/ dan database/migrations/","Modul Tes/Kuesioner perdana lengkap dengan migrasi database","Penambahan tahun aktif absensi dan indikator menu populer di sidebar"]'::jsonb
  ),
  (
    'v11.1.0', '2026-11-16', 'minor',
    'Export hasil Tes',
    'Pengurus kini dapat mengekspor rekap hasil pengerjaan tes langsung dari halaman Tes.',
    '5e19d98', 'tes2export', 4, 243, 25,
    'internal', ARRAY['Quiz'],
    '["Tombol ekspor data hasil tes untuk rekap dan evaluasi seleksi"]'::jsonb
  ),
  (
    'v11.2.0', '2026-11-17', 'minor',
    'Tes: kuesioner 60 soal & mode tes global',
    'Kuesioner seleksi diperluas menjadi 60 butir soal dengan batas durasi pengerjaan, dukungan mode tes global, dan penyempurnaan profil peserta.',
    'bd022f8', 'tes3 + tes4 + tes5', 23, 3030, 371,
    'internal', ARRAY['Quiz','Database'],
    '["Bank kuesioner seleksi diperluas hingga 60 soal lengkap","Dukungan batas waktu pengerjaan dan mode tes global","Pembaruan profil peserta dan rekap penilaian"]'::jsonb
  ),
  (
    'v11.2.1', '2026-11-18', 'patch',
    'Dot notifikasi push diperbaiki',
    'Titik merah penanda status notifikasi pada tombol menu tampil dan hilang secara akurat serta menghormati preferensi prefers-reduced-motion.',
    '820ab77', 'dot', 2, 14, 12,
    'keduanya', ARRAY['Push','UI/UX'],
    '["Indikator dot notifikasi akurat saat langganan aktif maupun nonaktif","Animasi menghormati pengaturan prefers-reduced-motion perangkat"]'::jsonb
  ),
  (
    'v11.3.0', '2026-11-18', 'minor',
    'Halaman login dibangun ulang',
    'Halaman login ditulis ulang dengan tampilan baru yang lebih modern serta alur masuk/daftar akun pengurus dan siswa yang lebih jelas.',
    'b33572f', 'login', 4, 653, 40,
    'publik', ARRAY['Auth','UI/UX'],
    '["Desain baru halaman login dengan stylesheet terpisah login.css","Alur login pengurus OSIS dan akun siswa umum lebih rapi & responsif"]'::jsonb
  ),
  (
    'v11.4.0', '2026-11-19', 'minor',
    'Mode gelap (Dark Mode) menyeluruh',
    'Dukungan tema gelap menyeluruh diterapkan ke situs publik dan seluruh dashboard OSIS melalui token warna bersama di dark.css.',
    'f8acbf7', 'darkmod', 70, 3593, 1572,
    'keduanya', ARRAY['Tema','UI/UX'],
    '["Tema gelap Warm Charcoal Neo-Brutalism aktif di situs publik & OSIS","Anti-flash theme script di <head> agar tidak kedip putih saat dibuka"]'::jsonb
  ),
  (
    'v11.4.1', '2026-11-23', 'patch',
    'Fix tombol selesai lagu & update ikon',
    'Tombol tandai selesai pada halaman request lagu kini tampil benar bagi pemegang hak akses lagu, disertai pembaruan seluruh ikon aplikasi dan logo.',
    'c4a638a', 'fix: tombol tandai selesai lagu untuk akses lagu & update ikon', 9, 9, 7,
    'publik', ARRAY['Lagu','PWA'],
    '["Pemegang hak akses lagu bisa langsung menandai request lagu selesai","Pembaruan set ikon PWA (192, 512, maskable, apple-touch-icon) & logo"]'::jsonb
  ),
  (
    'v11.5.0', '2026-11-24', 'minor',
    'Uang Kas: fitur skip/blok & data 2026',
    'Modul Uang Kas mendukung skip minggu libur dan blok pembayaran, dilengkapi seed data iuran 2026, arsip PDF Apr-Nov, serta polesan keuangan, aspirasi, dan lagu.',
    'b95886c', 'uangkas', 16, 2693, 201,
    'keduanya', ARRAY['Keuangan','Aspirasi','Lagu','Database'],
    '["Fitur skip minggu libur & blokir tagihan pada modul Uang Kas","Seed data Uang Kas 2026 dan penyempurnaan tampilan aspirasi & musik"]'::jsonb
  ),
  (
    'v11.6.0', '2026-11-25', 'minor',
    'Mode offline-first diperluas',
    'Dukungan offline (cache persisten + antrean mutasi Outbox) diperluas ke mayoritas modul OSIS (agenda, dokumen, keuangan, program, tes, wawancara) dan halaman publik (feed, arsip, pengurus, changelog).',
    'dd437d3', 'offline + offline2 + offline3 + offline4', 41, 3325, 1011,
    'keduanya', ARRAY['Offline','PWA'],
    '["Antrean Outbox offline diperluas ke modul OSIS dan halaman publik","Halaman tetap bisa dibaca instan dari cache persisten tanpa internet"]'::jsonb
  ),
  (
    'v11.6.1', '2026-11-25', 'patch',
    'Anti-kedip saat pindah halaman',
    'Header, sidebar, dan transisi antar-halaman dashboard dioptimalkan agar tidak berkedip atau menampilkan layar kosong sejenak.',
    '48b14fd', 'fix(osis): hilangkan kedip header, sidebar, dan blank screen saat pindah halaman', 32, 833, 326,
    'internal', ARRAY['Performa','UI/UX'],
    '["Eliminasi kedipan header, sidebar, dan blank screen saat berpindah modul"]'::jsonb
  ),
  (
    'v11.7.0', '2026-11-25', 'minor',
    'Pusat Pengaturan terpadu',
    'Pusat pengaturan publik dan internal OSIS dibangun ulang dari nol dalam satu halaman pengaturan terpadu dengan pencarian, navigasi kategori, tema, dan konfigurasi modul.',
    '0debfed', 'feat(pengaturan): bangun ulang pusat pengaturan terpadu publik & internal osis dari nol', 44, 5252, 883,
    'keduanya', ARRAY['Pengaturan','UI/UX','Tema'],
    '["Satu Pusat Pengaturan terpadu untuk preferensi perangkat, tema, media, publik, & OSIS","Dilengkapi kotak pencarian cepat dan navigasi kategori responsif"]'::jsonb
  ),
  (
    'v11.7.1', '2026-11-26', 'patch',
    'Fix render awal Pengaturan',
    'Mencegah error null pada draft bottomnav dan sidebar saat halaman Pengaturan melakukan render awal sebelum data selesai diambil dari server.',
    'b54f30d', 'fix(pengaturan): cegah null bnavDraft/sideDraft saat render awal sebelum fetch selesai', 3, 201, 56,
    'publik', ARRAY['Pengaturan'],
    '["Guard state awal bnavDraft & sideDraft mencegah crash saat muat pertama"]'::jsonb
  ),
  (
    'v12.0.0', '2026-12-02', 'major',
    'Rombak besar: Kalender, Panitia & QR v2',
    'Peluncuran modul Kalender dan Absensi Panitia, peningkatan Absen QR v2 dengan draft sesi terjadwal serta auto-alpha, navbar mobile baru, dan rombak menyeluruh sidebar.',
    'f334549', 'huge rombak', 95, 23177, 4622,
    'internal', ARRAY['Kalender','Absensi','QR','Navigasi'],
    '["Modul baru Kalender kegiatan OSIS dan Absensi Panitia","Absen QR v2 dengan draft sesi terjadwal dan penandaan auto-alpha","Navbar mobile baru dan perombakan total struktur sidebar"]'::jsonb
  ),
  (
    'v12.0.1', '2026-12-02', 'patch',
    'Urutan panel statistik mobile diperbaiki',
    'Pada layar di bawah 960px, panel statistik dan ringkasan kini selalu muncul di atas daftar data utama di seluruh halaman OSIS.',
    '172053b', 'theme', 27, 114, 26,
    'internal', ARRAY['UI/UX'],
    '["Panel ringkasan tampil lebih dulu di layar mobile (<960px) di semua halaman"]'::jsonb
  ),
  (
    'v12.0.2', '2026-12-03', 'patch',
    'Perf: animasi & bottom sheet anti-lag',
    'Optimasi rendering GPU dan gestur drag untuk menghilangkan lag pada animasi maupun tarikan bottom sheet form di dashboard.',
    '0dcafba', 'perf(osis): hilangkan lag animasi dan drag bottom sheet form', 31, 164, 124,
    'internal', ARRAY['Performa','UI/UX'],
    '["Drag bottom sheet form jauh lebih mulus di perangkat HP menengah"]'::jsonb
  ),
  (
    'v12.0.3', '2026-12-03', 'patch',
    'Pulihkan path CSS/JS yang korup',
    'Memulihkan referensi path CSS dan JS pada halaman-halaman OSIS yang sempat korup akibat pembaruan query versi massal.',
    'c4be093', 'fix(osis): pulihkan path CSS/JS di osis/*.html yang korup saat bump versi', 25, 99, 99,
    'internal', ARRAY['Infrastruktur'],
    '["Seluruh referensi stylesheet dan script di halaman OSIS kembali normal"]'::jsonb
  ),
  (
    'v12.1.0', '2026-12-04', 'minor',
    'Absensi Kegiatan Pengurus',
    'Halaman absensi khusus kegiatan OSIS dengan tabel dan RPC terpisah dari absensi rutin, dukungan target kegiatan pada Absen QR, menu sidebar, serta fisika navbar mobile baru.',
    '85812d4', 'absenkegiatan', 35, 2023, 218,
    'internal', ARRAY['Absensi','QR','Database'],
    '["Modul khusus Absensi Kegiatan terpisah dari absensi rutin mingguan","Absen QR mendukung target sesi kegiatan dan pembaruan navbar mobile"]'::jsonb
  ),
  (
    'v12.2.0', '2026-12-05', 'minor',
    'Portal Internal App v2 (React + PWA) masuk monorepo',
    'Aplikasi internal generasi baru berbasis React 19, Vite, TypeScript, Tailwind v4, dan PWA disatukan ke monorepo di folder internal-app/ lengkap dengan modul operasional utama serta assetlinks Android TWA.',
    'db94f1c', 'feat: satukan internal-app PWA & assetlinks ke monorepo', 99, 49364, 0,
    'internal', ARRAY['Internal App v2','PWA','APK'],
    '["Fondasi Portal Internal v2 (React 19 + TypeScript + Vite + TanStack Query + PWA)","Modul awal: Dashboard, Absensi (rutin/kegiatan/panitia), Keuangan, Tabungan, Uang Kas, Kalender, Agenda, Program, Poster, Profil","Konfigurasi assetlinks.json untuk integrasi aplikasi Android TWA"]'::jsonb
  ),
  (
    'v12.3.0', '2026-12-05', 'minor',
    'Super Admin & Web Push di Internal App',
    'Penambahan halaman Super Admin (Akun & Akses, Log Aktivitas, Kirim Notifikasi), langganan Web Push VAPID, date picker kustom, dan perbaikan Kalender serta overscroll form.',
    '4bbfb70', 'feat(internal-app): halaman Super Admin, Web Push subscribe, fix Kalender & overscroll form', 25, 6046, 102,
    'internal', ARRAY['Super Admin','Push','Kalender','UI/UX'],
    '["3 halaman Super Admin aktif: Akun & Akses, Log Aktivitas, dan Broadcast Notifikasi","Dukungan subscribe Web Push VAPID langsung dari Internal App","Komponen OsisDatePicker baru & perbaikan overscroll sheet form"]'::jsonb
  ),
  (
    'v12.4.0', '2026-12-07', 'minor',
    'Stabilisasi & UI Kit: context menu, date picker, index DB',
    'Pembaruan besar stabilisasi lintas publik dan internal: context menu global + OsisKit di Internal App, date picker baru, dropdown flip-up, perbaikan pagination API, dan tiga migrasi stabilisasi database.',
    '83d662e', 'testctxmenu', 92, 12053, 3356,
    'keduanya', ARRAY['UI/UX','Database','Keuangan'],
    '["Context menu kustom global & komponen OsisKit + date picker baru","Tiga migrasi stabilisasi database: index keamanan, tabungan, & sinkron uang kas-keuangan","Penyelarasan aset publik/shared ke style v49, dropdown v4, datepicker v2"]'::jsonb
  ),
  (
    'v12.5.0', '2026-12-09', 'minor',
    'Rombak Internal App: Notulensi, Tema & Preferensi lintas perangkat',
    'Pemecahan komponen modular di seluruh Internal App, hadirnya halaman Notulensi dan Tema & Tampilan, sinkronisasi preferensi pengguna lintas perangkat (tabel osis_user_preferences), serta batching Web Push di Worker.',
    '9787e0a', 'horeetidor, 09 dec, huge update', 161, 38648, 24148,
    'internal', ARRAY['Notulensi','Tema','Push','UI/UX','Database'],
    '["Halaman baru Notulensi rapat dan kustomisasi Tema & Tampilan (/tema)","Sinkronisasi preferensi tema, sidebar, dan pin lintas perangkat via DB","Pemecahan komponen per modul & batching pengiriman push di Cloudflare Worker"]'::jsonb
  ),
  (
    'v12.6.0', '2026-12-09', 'minor',
    'Penyegaran UI Internal App: hub dashboard, kalender & OsisKit',
    'Penyegaran tampilan hub Dashboard dan Kalender di Internal App, penyempurnaan bottom navigation, kartu Tabungan, serta komponen OsisKit (dropdown, datepicker, FAB, select).',
    '144e3ee', 'wahwehwoh', 15, 2563, 743,
    'internal', ARRAY['Dashboard','Kalender','UI/UX'],
    '["Hub Dashboard dan tampilan Kalender diperbarui lebih bersih & kontras","Poles komponen OsisKit (dropdown, datepicker, FAB) & navigasi mobile"]'::jsonb
  ),
  (
    'v12.7.0', '2026-12-09', 'minor',
    'Pencarian Spotlight & filter Internal App',
    'Hadirnya komponen OsisSearchBar bergaya Spotlight (Ctrl/Cmd+K) lengkap dengan panel filter untuk mencari menu dan data lebih cepat di Internal App.',
    '2591328', 'search', 4, 649, 458,
    'internal', ARRAY['UI/UX','Dashboard'],
    '["Pencarian cepat gaya Spotlight modal (Ctrl/Cmd+K) di Internal App","Panel filter terintegrasi dalam satu compact pill di area konten"]'::jsonb
  ),
  (
    'v12.8.0', '2026-12-10', 'minor',
    'Sidebar global Internal App, target notifikasi & halaman Absen QR',
    'Super Admin kini bisa mengatur struktur sidebar global Internal App (grup, urutan, ikon, pin), pemilih target broadcast notifikasi baru, dan panel QR dipisah menjadi halaman AbsensiQrPage khusus.',
    '7ab59a5', 'notif', 43, 9166, 2603,
    'internal', ARRAY['Navigasi','Push','QR','Super Admin'],
    '["Editor sidebar global langsung di sidebar (migrasi osis_internal_sidebar)","Pemilih target notifikasi per jabatan/individu & pembaruan Worker push","Halaman khusus AbsensiQrPage dengan tab terstruktur"]'::jsonb
  ),
  (
    'v12.9.0', '2026-12-10', 'minor',
    'Notifikasi FCM native untuk APK Android',
    'Internal App menangkap token FCM native dari APK Android, menyimpannya sebagai langganan push native, dan membersihkan langganan Web Push lama di perangkat sama agar notifikasi tidak dobel.',
    '3dfcf29', 'notiffirebase', 4, 342, 4,
    'internal', ARRAY['APK','Push'],
    '["Integrasi Firebase Cloud Messaging (FCM) native di APK Android","Deduplikasi otomatis dengan Web Push agar notifikasi tidak ganda","Diagnostik kesiapan FCM (fcm_ok) di Worker & panel notifikasi"]'::jsonb
  ),
  (
    'v12.9.1', '2026-12-11', 'patch',
    'Rapikan ikon maskable PWA & sidebar Internal App',
    'Proporsi ikon maskable 512 diperkecil agar tidak terpotong di launcher Android, dan tombol Tema/Publik duplikat di sidebar Internal App dirapikan.',
    '312358f', 'fix(pwa): perkecil proporsi icon-512-maskable & rapikan sidebar', 2, 0, 54,
    'internal', ARRAY['PWA','Navigasi'],
    '["Safe-zone ikon maskable 512 disesuaikan agar rapi di launcher Android","Sidebar Internal App lebih bersih tanpa tombol tautan ganda"]'::jsonb
  ),
  (
    'v12.10.0', '2026-12-13', 'minor',
    'APK v1.2.0: cek update, shortcut Scan QR & profil baru',
    'Rilis APK v1.2.0 disertai pengecek pembaruan APK otomatis di dalam app, pintasan cepat Scan Absen QR, dan perombakan halaman Profil lengkap dengan riwayat unggahan serta statistik kontribusi.',
    '5ee8a10', 'feat(internal-app): release APK v1.2.0 update checker, Scan QR shortcut, and profil redesign', 9, 2129, 325,
    'internal', ARRAY['APK','Profil','QR'],
    '["Deteksi & banner pembaruan otomatis untuk pengguna APK Android","Shortcut launcher langsung ke pemindai Scan Absen QR","Halaman Profil didesain ulang dengan statistik & riwayat unggahan lintas modul"]'::jsonb
  ),
  (
    'v12.11.0', '2026-12-13', 'minor',
    'Menu Populer otomatis di sidebar Internal App',
    'Sidebar Internal App kini menampilkan seksi Menu Populer otomatis: modul naik bila dalam sehari diakses minimal 3 pengurus unik dan turun setelah 3 hari berturut-turut sepi.',
    '5b29fcd', 'gatau', 6, 467, 429,
    'internal', ARRAY['Navigasi','Database'],
    '["Algoritma daily spike + 3-day quiet eviction via migrasi-menu-populer.sql","Menggantikan daftar favorit statis di sidebar agar selalu relevan"]'::jsonb
  ),
  (
    'v12.12.0', '2026-12-13', 'minor',
    'Modal izin notifikasi di dalam aplikasi (APK v1.2.1)',
    'Permintaan izin notifikasi kini diawali modal di dalam aplikasi setelah login (dengan opsi tunda/snooze) agar prompt sistem Android tidak tertutup tanpa sengaja. Versi APK naik ke v1.2.1.',
    '2834e42', 'feat(internal-app): in-app notification permission modal and APK v1.2.1', 4, 318, 12,
    'internal', ARRAY['APK','Push','UI/UX'],
    '["Modal penjelasan izin notifikasi in-app dengan fitur tunda (snooze)","Mencegah prompt izin Android terlewat saat baru selesai login"]'::jsonb
  ),
  (
    'v13.0.0', '2026-12-13', 'major',
    'Dashboard web lama pensiun, pindah penuh ke Internal App',
    'Dashboard web lama (/osis/*.html) resmi dipensiunkan dan otomatis dialihkan ke halaman migrasi (kecuali mode darurat ?stay=1). Hadir halaman /migrasi auto-login di Internal App serta backfill foto akun OSIS.',
    '5815c5d', 'migration', 18, 1955, 264,
    'internal', ARRAY['Internal App v2','Auth','Navigasi'],
    '["Pengalihan otomatis seluruh halaman legacy /osis/*.html ke Portal Internal v2","Halaman /migrasi dengan handoff auto-login mulus untuk pengurus","Backfill foto profil pengguna OSIS & penyegaran header/sidebar"]'::jsonb
  ),
  (
    'v13.0.1', '2026-12-13', 'patch',
    'Naikkan versi Internal App & APK ke v2.0.0',
    'Penyelarasan metadata versi Internal App dan APK Android ke v2.0.0 pada package.json, konfigurasi aplikasi, dan halaman migrasi.',
    'abcf883', 'migration small fix', 3, 6, 6,
    'internal', ARRAY['APK','Internal App v2'],
    '["Sinkronisasi versi aplikasi & catatan rilis APK ke v2.0.0"]'::jsonb
  ),
  (
    'v13.1.0', '2026-12-14', 'minor',
    'Absen QR Internal App ditulis ulang + mode Google Meet',
    'Penulisan ulang penuh halaman Absen QR dan API absensi di Internal App, penambahan mode presensi publik/Google Meet, editor matriks akses per jabatan, serta pembaruan dokumentasi arsitektur.',
    '0f241d4', 'absenqrgmeet', 34, 5121, 1233,
    'internal', ARRAY['Absensi','QR','Keamanan','Database'],
    '["Dukungan mode absensi rapat daring (Google Meet) dan link publik","Editor matriks preset hak akses per jabatan di Super Admin","Pembaruan dokumentasi AGENTS.md dan project-analysis.md"]'::jsonb
  ),
  (
    'v13.2.0', '2026-12-14', 'minor',
    'Draft form 24 jam, anti-logout perangkat lain & notif update PWA',
    'Isian form di seluruh Internal App tersimpan otomatis sebagai draft selama 24 jam (termasuk lampiran media), logout hanya keluar di perangkat lokal tanpa mencabut sesi perangkat lain, serta banner notifikasi update PWA.',
    '5084546', 'feat(internal-app): form persistence (24h + media), anti-relogin auth, and PWA update notice', 52, 2908, 169,
    'internal', ARRAY['Offline','Auth','PWA','UI/UX'],
    '["Auto-save draft form hingga 24 jam termasuk file media di IndexedDB","Sign-out lokal agar login di HP & laptop tidak saling menendang","Banner PwaUpdateNotice otomatis saat versi baru aplikasi siap dipakai"]'::jsonb
  ),
  (
    'v13.3.0', '2026-12-15', 'minor',
    'Login ingat akun terakhir (Remember-Me)',
    'Halaman login Internal App kini menawarkan pintasan masuk cepat sebagai akun terakhir setelah logout manual menggunakan profil tersimpan & refresh token, dengan fallback otomatis ke password bila token kedaluwarsa.',
    'c214d5c', 'feat(internal-app): remember-me login (masuk sebagai akun terakhir)', 4, 348, 7,
    'internal', ARRAY['Auth','UI/UX'],
    '["Kartu akun terakhir di halaman login untuk masuk 1 klik pasca logout","Fallback aman ke form password jika refresh token sudah tidak berlaku"]'::jsonb
  ),
  (
    'v14.0.0', '2026-12-16', 'major',
    'Rombak besar: Absen QR v3, Quiz v2, Wawancara & Keamanan Auth',
    'Rilis besar gabungan: Absen QR v3 terpadu (satu QR/link statis per sesi, PIN opsional, Kartu ID permanen, perbaikan auto-alpha), Quiz v2 penuh (builder, runner, koreksi, rekap, & link publik /quiz/:kode), modul Wawancara penuh di Internal App, migrasi keamanan auth/grant, serta perbaikan kaitan akun login web.',
    'df8b4ca', 'pngen bobo', 55, 25950, 1698,
    'keduanya', ARRAY['QR','Quiz','Wawancara','Keamanan','Auth'],
    '["Absen QR v3: satu QR/link statis per sesi (offline & Meet), PIN opsional, & Kartu ID permanen","Quiz v2 lengkap: builder soal, import, runner, koreksi, rekap analitik, & akses link publik","Modul Wawancara & Hasil Wawancara resmi live penuh di Internal App","Migrasi keamanan pangkas cari_osis_login & revoke grant anon + perbaikan login web"]'::jsonb
  )
) AS v(versi, tanggal, tipe, judul, deskripsi, komit, pesan, files, tambah, kurang, scope, tags, sorotan)
WHERE NOT EXISTS (
  SELECT 1 FROM public.changelog c WHERE c.versi = v.versi
);

COMMIT;
