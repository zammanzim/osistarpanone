-- =========================================================================
-- MIGRASI-ABSENSI-QR-V3
-- Rombak Absen QR Terpadu (1 Sesi = 1 QR/Link Statis, Tanpa Refresh 20 Detik)
--
-- Perubahan utama:
-- 1) Tanpa refresh 20 detik di sisi Operator maupun Kartu ID User:
--    - Setiap sesi QR langsung punya 1 `kode_publik` unik (URL `/absen/:kode`)
--      yang aktif selama `status = 'draft'`, dan otomatis mati saat publish/batal.
--    - Operator bisa acak ulang `kode_publik` kapan saja via `qr_absen_sesi_reset_kode`.
--    - Kartu ID pribadi user pakai token permanen `QR2|U|<uid>|<ver>|<hmac>`
--      berbasis `osis_users.qr_token_ver` (user bisa reset via `qr_absen_kartu_reset`).
--    - `qr_absen_scan_kartu` mendukung `QR2|U|...` (permanen) + fallback `QR1|U|...`.
-- 2) Penyatuan QR Biasa & Mode Meet:
--    - Default akses sesi baru: `allow_publik = false` (Wajib Login OSIS).
--    - Opsi `allow_publik = true`: Terbuka (tanpa login / lintas angkatan & tamu).
--    - Opsi `pin_publik`: berlaku di KEDUA mode akses (Wajib Login maupun Terbuka).
--    - `qr_absen_publik_info` & `qr_absen_publik_submit` menjadi pintu tunggal `/absen/:kode`:
--      * Saat `allow_publik = false` & belum login -> kembalikan `LOGIN_REQUIRED` (tanpa bocor roster).
--      * Saat `allow_publik = false` & sudah login -> validasi keanggotaan/panitia/angkatan di server.
--      * Dukung status lengkap: `hadir`, `izin`, `sakit`.
--      * Saat sesi `CLOSED`, tetap kembalikan `my_draft` bila peserta sudah tercatat.
-- 3) Keamanan & Efisiensi:
--    - `qr_absen_sesi_list` terima `p_target = 'all'` (ambil rutin+kegiatan+panitia dalam 1 RPC)
--      dan mengembalikan flag `v3: true`.
--    - `kode_publik` & `pin_publik` pada `qr_absen_sesi_list` HANYA dikirim ke operator
--      (pengurus biasa tidak bisa bypass scan QR dari daftar sesi).
--    - Operator juga menerima `draft` untuk sesi `published` (14 hari terakhir) agar
--      riwayat & tombol Salin Rekap WA tetap tersedia setelah publish.
--    - Perbaikan `auto_alpha` lintas angkatan (`tahun_roster IS NULL`) agar memakai
--      `osis_absensi_config.tahun_aktif` (fallback `angkatan_id` sesi).
--
-- Sifat: IDEMPOTEN (aman dijalankan ulang di Supabase SQL Editor).
-- =========================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ================= 1. KOLOM BARU & BACKFILL =================

ALTER TABLE public.osis_users
  ADD COLUMN IF NOT EXISTS qr_token_ver integer NOT NULL DEFAULT 1;

-- Helper pembuat kode pendek unik (tanpa huruf rancu 0/O/1/I/L), mis. ABS-7K4M
CREATE OR REPLACE FUNCTION public.qr_v2_gen_kode_publik()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_chars constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_code  text;
  v_i     integer;
  v_try   integer;
BEGIN
  FOR v_try IN 1..20 LOOP
    v_code := 'ABS-';
    FOR v_i IN 1..4 LOOP
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    END LOOP;
    IF NOT EXISTS (
      SELECT 1 FROM public.osis_absensi_qr_sesi WHERE upper(kode_publik) = v_code
    ) THEN
      RETURN v_code;
    END IF;
  END LOOP;
  RETURN 'ABS-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_v2_gen_kode_publik() FROM PUBLIC, anon, authenticated;

-- Pastikan semua sesi draft lama yang belum punya kode langsung punya kode unik
UPDATE public.osis_absensi_qr_sesi
   SET kode_publik = public.qr_v2_gen_kode_publik(),
       updated_at  = now()
 WHERE status = 'draft'
   AND (kode_publik IS NULL OR btrim(kode_publik) = '');

-- ================= 2. PERBAIKI AUTO-ALPHA DI PUBLISH INTERNAL =================

CREATE OR REPLACE FUNCTION public.qr_v2_publish_internal(
  p_sesi_id  bigint,
  p_actor_id bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sesi        public.osis_absensi_qr_sesi%ROWTYPE;
  v_draft       RECORD;
  v_ang_roster  bigint;
  v_row_ang     bigint;
  v_actor       bigint;
  v_inserted    integer;
  v_hadir       integer := 0;
  v_izin        integer := 0;
  v_sakit       integer := 0;
  v_alpha       integer := 0;
  v_alpha_auto  integer := 0;
  v_dilewati    integer := 0;
  v_ringkasan   jsonb;
  v_roster_rec  RECORD;
  v_cfg_tahun   integer[];
BEGIN
  SELECT * INTO v_sesi
    FROM public.osis_absensi_qr_sesi
   WHERE id = p_sesi_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  IF v_sesi.status = 'published' THEN
    RETURN jsonb_build_object('status', 'OK_SUDAH', 'ringkasan', v_sesi.ringkasan);
  END IF;

  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_BATAL');
  END IF;

  v_actor := COALESCE(p_actor_id, v_sesi.dibuat_oleh);

  IF v_sesi.target IN ('rutin', 'kegiatan') THEN
    v_ang_roster := v_sesi.angkatan_id;
    IF v_sesi.tahun_roster IS NOT NULL THEN
      SELECT a.id INTO v_ang_roster
        FROM public.angkatan a
       WHERE a.tahun = v_sesi.tahun_roster
       LIMIT 1;
      v_ang_roster := COALESCE(v_ang_roster, v_sesi.angkatan_id);
    END IF;

    FOR v_draft IN
      SELECT *
        FROM public.osis_absensi_qr_draft
       WHERE sesi_id = p_sesi_id
       ORDER BY scanned_at ASC, id ASC
    LOOP
      v_row_ang := v_ang_roster;
      IF v_draft.tahun IS NOT NULL THEN
        SELECT a.id INTO v_row_ang
          FROM public.angkatan a
         WHERE a.tahun = v_draft.tahun
         LIMIT 1;
        v_row_ang := COALESCE(v_row_ang, v_ang_roster);
      END IF;

      IF v_sesi.target = 'kegiatan' THEN
        INSERT INTO public.osis_absensi_kegiatan (
          tanggal, nama, status, alasan, kegiatan, created_by, angkatan_id
        ) VALUES (
          v_sesi.tanggal,
          left(btrim(v_draft.nama), 80),
          v_draft.status,
          left(COALESCE(v_draft.alasan, ''), 500),
          left(COALESCE(v_sesi.kegiatan, ''), 120),
          COALESCE(v_draft.scanned_by, v_actor),
          v_row_ang
        )
        ON CONFLICT (angkatan_id, tanggal, lower(nama)) DO NOTHING;
      ELSE
        INSERT INTO public.osis_absensi (
          tanggal, nama, status, alasan, kegiatan, created_by, angkatan_id
        ) VALUES (
          v_sesi.tanggal,
          left(btrim(v_draft.nama), 80),
          v_draft.status,
          left(COALESCE(v_draft.alasan, ''), 500),
          left(COALESCE(v_sesi.kegiatan, ''), 120),
          COALESCE(v_draft.scanned_by, v_actor),
          v_row_ang
        )
        ON CONFLICT (angkatan_id, tanggal, lower(nama)) DO NOTHING;
      END IF;

      GET DIAGNOSTICS v_inserted = ROW_COUNT;
      IF v_inserted > 0 THEN
        IF v_draft.status = 'hadir' THEN v_hadir := v_hadir + 1;
        ELSIF v_draft.status = 'izin' THEN v_izin := v_izin + 1;
        ELSIF v_draft.status = 'sakit' THEN v_sakit := v_sakit + 1;
        ELSE v_alpha := v_alpha + 1;
        END IF;
      ELSE
        v_dilewati := v_dilewati + 1;
      END IF;
    END LOOP;

    IF v_sesi.auto_alpha THEN
      v_cfg_tahun := NULL;
      IF v_sesi.tahun_roster IS NULL THEN
        SELECT c.tahun_aktif INTO v_cfg_tahun
          FROM public.osis_absensi_config c
         WHERE c.angkatan_id = v_sesi.angkatan_id
         LIMIT 1;
      END IF;

      FOR v_roster_rec IN
        SELECT DISTINCT ON (lower(btrim(a.nama)))
               left(btrim(a.nama), 80) AS nama_clean,
               a.tahun AS th,
               a.angkatan_id AS ang_id
          FROM public.anggota a
         WHERE btrim(COALESCE(a.nama, '')) <> ''
           AND (
             (v_sesi.tahun_roster IS NOT NULL AND a.tahun = v_sesi.tahun_roster)
             OR (
               v_sesi.tahun_roster IS NULL
               AND (
                 (v_cfg_tahun IS NOT NULL AND array_length(v_cfg_tahun, 1) > 0 AND a.tahun = ANY(v_cfg_tahun))
                 OR ((v_cfg_tahun IS NULL OR COALESCE(array_length(v_cfg_tahun, 1), 0) = 0) AND a.angkatan_id = v_sesi.angkatan_id)
               )
             )
           )
         ORDER BY lower(btrim(a.nama)), a.id DESC
      LOOP
        v_row_ang := COALESCE(v_roster_rec.ang_id, v_ang_roster);
        IF v_roster_rec.th IS NOT NULL THEN
          SELECT ang.id INTO v_row_ang
            FROM public.angkatan ang
           WHERE ang.tahun = v_roster_rec.th
           LIMIT 1;
          v_row_ang := COALESCE(v_row_ang, v_roster_rec.ang_id, v_ang_roster);
        END IF;

        IF v_sesi.target = 'kegiatan' THEN
          IF EXISTS (
            SELECT 1
              FROM public.osis_absensi_kegiatan ex
             WHERE ex.tanggal = v_sesi.tanggal
               AND ex.angkatan_id IN (v_row_ang, v_ang_roster, v_sesi.angkatan_id)
               AND lower(btrim(ex.nama)) = lower(v_roster_rec.nama_clean)
          ) THEN
            CONTINUE;
          END IF;

          INSERT INTO public.osis_absensi_kegiatan (
            tanggal, nama, status, alasan, kegiatan, created_by, angkatan_id
          ) VALUES (
            v_sesi.tanggal,
            v_roster_rec.nama_clean,
            'alpha',
            '',
            left(COALESCE(v_sesi.kegiatan, ''), 120),
            v_actor,
            v_row_ang
          )
          ON CONFLICT (angkatan_id, tanggal, lower(nama)) DO NOTHING;
        ELSE
          IF EXISTS (
            SELECT 1
              FROM public.osis_absensi ex
             WHERE ex.tanggal = v_sesi.tanggal
               AND ex.angkatan_id IN (v_row_ang, v_ang_roster, v_sesi.angkatan_id)
               AND lower(btrim(ex.nama)) = lower(v_roster_rec.nama_clean)
          ) THEN
            CONTINUE;
          END IF;

          INSERT INTO public.osis_absensi (
            tanggal, nama, status, alasan, kegiatan, created_by, angkatan_id
          ) VALUES (
            v_sesi.tanggal,
            v_roster_rec.nama_clean,
            'alpha',
            '',
            left(COALESCE(v_sesi.kegiatan, ''), 120),
            v_actor,
            v_row_ang
          )
          ON CONFLICT (angkatan_id, tanggal, lower(nama)) DO NOTHING;
        END IF;

        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_inserted > 0 THEN
          v_alpha_auto := v_alpha_auto + 1;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL THEN
    FOR v_draft IN
      SELECT *
        FROM public.osis_absensi_qr_draft
       WHERE sesi_id = p_sesi_id
       ORDER BY scanned_at ASC, id ASC
    LOOP
      UPDATE public.osis_absensi_panitia p
         SET status     = v_draft.status,
             alasan     = left(COALESCE(v_draft.alasan, ''), 200),
             checked_by = COALESCE(v_draft.scanned_by, v_actor),
             checked_at = v_draft.scanned_at,
             updated_at = now()
       WHERE (v_draft.panitia_id IS NOT NULL AND p.id = v_draft.panitia_id)
          OR (v_draft.panitia_id IS NULL
              AND p.acara_id = v_sesi.acara_id
              AND lower(btrim(p.nama)) = lower(btrim(v_draft.nama)));

      GET DIAGNOSTICS v_inserted = ROW_COUNT;
      IF v_inserted > 0 THEN
        IF v_draft.status = 'hadir' THEN v_hadir := v_hadir + 1;
        ELSIF v_draft.status = 'izin' THEN v_izin := v_izin + 1;
        ELSIF v_draft.status = 'sakit' THEN v_sakit := v_sakit + 1;
        ELSE v_alpha := v_alpha + 1;
        END IF;
      ELSE
        v_dilewati := v_dilewati + 1;
      END IF;
    END LOOP;

    IF v_sesi.auto_alpha THEN
      UPDATE public.osis_absensi_panitia
         SET status     = 'alpha',
             checked_by = v_actor,
             checked_at = now(),
             updated_at = now()
       WHERE acara_id = v_sesi.acara_id
         AND status = 'belum';
      GET DIAGNOSTICS v_alpha_auto = ROW_COUNT;
    END IF;

    UPDATE public.osis_absensi_acara
       SET updated_at = now()
     WHERE id = v_sesi.acara_id;
  END IF;

  v_ringkasan := jsonb_build_object(
    'hadir', v_hadir,
    'izin', v_izin,
    'sakit', v_sakit,
    'alpha', v_alpha + v_alpha_auto,
    'alpha_auto', v_alpha_auto,
    'dilewati', v_dilewati
  );

  UPDATE public.osis_absensi_qr_sesi
     SET status       = 'published',
         published_at = now(),
         published_by = p_actor_id,
         ringkasan    = v_ringkasan,
         updated_at   = now()
   WHERE id = p_sesi_id;

  RETURN jsonb_build_object(
    'status', 'OK',
    'sesi_id', p_sesi_id,
    'ringkasan', v_ringkasan
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_v2_publish_internal(bigint, bigint) FROM PUBLIC, anon, authenticated;

-- ================= 3. BUAT SESI (SELALU GENERATE KODE & DUKUNG PIN DI SEMUA MODE) =================

CREATE OR REPLACE FUNCTION public.qr_absen_sesi_buat(
  p_user_id      bigint,
  p_target       text,
  p_tanggal      date,
  p_kegiatan     text DEFAULT ''::text,
  p_publish_at   timestamptz DEFAULT NULL::timestamptz,
  p_auto_alpha   boolean DEFAULT false,
  p_tahun_roster integer DEFAULT NULL::integer,
  p_acara_id     bigint DEFAULT NULL::bigint,
  p_angkatan_id  bigint DEFAULT NULL::bigint,
  p_allow_publik boolean DEFAULT false,
  p_pin_publik   text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang      bigint;
  v_acara    public.osis_absensi_acara%ROWTYPE;
  v_pub      timestamptz;
  v_keg      text;
  v_tgl      date;
  v_peng     text;
  v_allow    boolean := COALESCE(p_allow_publik, false);
  v_kode     text;
  v_pin      text;
  v_sesi     public.osis_absensi_qr_sesi%ROWTYPE;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.osis_users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'absensi') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;

  p_target := lower(btrim(COALESCE(p_target, 'rutin')));
  IF p_target NOT IN ('rutin', 'panitia', 'kegiatan') THEN
    RETURN jsonb_build_object('status', 'ERR_TARGET');
  END IF;

  IF p_target = 'panitia' THEN
    IF p_acara_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_ACARA');
    END IF;
    SELECT * INTO v_acara FROM public.osis_absensi_acara WHERE id = p_acara_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('status', 'ERR_ACARA_NOT_FOUND');
    END IF;
    IF NOT public.qr_v2_operator_boleh(p_user_id, v_acara.angkatan_id) THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
    END IF;
    v_ang := v_acara.angkatan_id;
    v_tgl := v_acara.tanggal;
    v_keg := left(btrim(COALESCE(NULLIF(p_kegiatan, ''), v_acara.nama_acara, '')), 120);
    p_tahun_roster := NULL;
  ELSE
    IF p_tanggal IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_TANGGAL');
    END IF;
    IF p_angkatan_id IS NOT NULL AND public.qr_v2_operator_boleh(p_user_id, p_angkatan_id) THEN
      v_ang := p_angkatan_id;
    ELSE
      v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
    END IF;
    IF v_ang IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
    END IF;
    v_tgl := p_tanggal;
    v_keg := left(btrim(COALESCE(p_kegiatan, '')), 120);
    p_acara_id := NULL;
  END IF;

  v_pub := COALESCE(p_publish_at, now() + interval '30 minutes');
  IF v_pub <= now() + interval '30 seconds' THEN
    RETURN jsonb_build_object('status', 'ERR_WAKTU_LEWAT');
  END IF;
  IF v_pub > now() + interval '48 hours' THEN
    RETURN jsonb_build_object('status', 'ERR_WAKTU_LAMA');
  END IF;

  -- Sesi QR terpadu: selalu buat 1 kode QR/link tetap; PIN berlaku di semua mode akses
  v_kode := public.qr_v2_gen_kode_publik();
  v_pin  := NULLIF(left(upper(regexp_replace(COALESCE(p_pin_publik, ''), '[^A-Za-z0-9]', '', 'g')), 8), '');

  SELECT COALESCE(NULLIF(btrim(nama), ''), username, '') INTO v_peng
    FROM public.osis_users
   WHERE id = p_user_id;

  INSERT INTO public.osis_absensi_qr_sesi (
    target, angkatan_id, tahun_roster, acara_id, tanggal, kegiatan,
    auto_alpha, publish_at, status, dibuat_oleh, pengunggah,
    allow_publik, kode_publik, pin_publik
  ) VALUES (
    p_target, v_ang, p_tahun_roster, p_acara_id, v_tgl, v_keg,
    COALESCE(p_auto_alpha, false), v_pub, 'draft', p_user_id, COALESCE(v_peng, ''),
    v_allow, v_kode, v_pin
  )
  RETURNING * INTO v_sesi;

  RETURN jsonb_build_object(
    'status', 'OK',
    'sesi_id', v_sesi.id,
    'publish_at', v_sesi.publish_at,
    'allow_publik', v_sesi.allow_publik,
    'kode_publik', v_sesi.kode_publik,
    'pin_publik', v_sesi.pin_publik,
    'server_now', now()
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_sesi_buat(
  bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint, boolean, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_buat(
  bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint, boolean, text
) TO authenticated, service_role;

-- ================= 4. ATUR AKSES & PIN + RESET KODE SESI =================

CREATE OR REPLACE FUNCTION public.qr_absen_sesi_publik_atur(
  p_user_id      bigint,
  p_sesi_id      bigint,
  p_allow_publik boolean,
  p_pin_publik   text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sesi public.osis_absensi_qr_sesi%ROWTYPE;
  v_kode text;
  v_pin  text;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF p_user_id IS NULL OR NOT public.osis_bisa(p_user_id, 'absensi') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;

  SELECT * INTO v_sesi FROM public.osis_absensi_qr_sesi WHERE id = p_sesi_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.qr_v2_operator_boleh(p_user_id, v_sesi.angkatan_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;

  v_kode := v_sesi.kode_publik;
  IF v_kode IS NULL OR btrim(v_kode) = '' THEN
    v_kode := public.qr_v2_gen_kode_publik();
  END IF;

  -- PIN independen dari allow_publik (boleh dipakai di mode Wajib Login maupun Terbuka)
  v_pin := NULLIF(left(upper(regexp_replace(COALESCE(p_pin_publik, ''), '[^A-Za-z0-9]', '', 'g')), 8), '');

  UPDATE public.osis_absensi_qr_sesi
     SET allow_publik = COALESCE(p_allow_publik, false),
         kode_publik  = v_kode,
         pin_publik   = v_pin,
         updated_at   = now()
   WHERE id = p_sesi_id;

  RETURN jsonb_build_object(
    'status', 'OK',
    'allow_publik', COALESCE(p_allow_publik, false),
    'kode_publik', v_kode,
    'pin_publik', v_pin
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_sesi_publik_atur(bigint, bigint, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_publik_atur(bigint, bigint, boolean, text) TO authenticated, service_role;

-- Operator acak ulang kode QR/link sesi berjalan (hanguskan kode lama bila bocor)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_reset_kode(
  p_user_id bigint,
  p_sesi_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sesi public.osis_absensi_qr_sesi%ROWTYPE;
  v_kode text;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF p_user_id IS NULL OR NOT public.osis_bisa(p_user_id, 'absensi') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;

  SELECT * INTO v_sesi FROM public.osis_absensi_qr_sesi WHERE id = p_sesi_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.qr_v2_operator_boleh(p_user_id, v_sesi.angkatan_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;

  v_kode := public.qr_v2_gen_kode_publik();

  UPDATE public.osis_absensi_qr_sesi
     SET kode_publik = v_kode,
         updated_at  = now()
   WHERE id = p_sesi_id;

  RETURN jsonb_build_object(
    'status', 'OK',
    'kode_publik', v_kode,
    'server_now', now()
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_sesi_reset_kode(bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_reset_kode(bigint, bigint) TO authenticated, service_role;

-- ================= 5. LIST SESI TERPADU (1 RPC UNTUK SEMUA TARGET) =================

CREATE OR REPLACE FUNCTION public.qr_absen_sesi_list(
  p_user_id     bigint,
  p_target      text DEFAULT 'rutin'::text,
  p_angkatan_id bigint DEFAULT NULL::bigint,
  p_acara_id    bigint DEFAULT NULL::bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang       bigint;
  v_is_op     boolean := false;
  v_op_sesi   boolean := false;
  v_auto_cnt  integer := 0;
  v_user_ang  bigint;
  v_ident     RECORD;
  v_sesi_arr  jsonb := '[]'::jsonb;
  v_s         RECORD;
  v_draft_arr jsonb;
  v_saya_st   text;
  v_total_d   integer;
  v_target    text;
  v_limit     integer := 12;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.osis_users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  v_target := lower(btrim(COALESCE(p_target, 'rutin')));
  IF v_target IN ('', 'all') THEN
    v_target := 'all';
    v_limit := 24;
  ELSIF v_target NOT IN ('rutin', 'panitia', 'kegiatan') THEN
    v_target := 'rutin';
  END IF;

  v_auto_cnt := public.qr_absen_auto_publish();

  SELECT angkatan_id INTO v_user_ang FROM public.osis_users WHERE id = p_user_id;
  v_is_op := public.osis_bisa(p_user_id, 'absensi');
  v_ang := COALESCE(p_angkatan_id, v_user_ang);

  SELECT * INTO v_ident FROM public.qr_v2_resolve_identitas(p_user_id, NULL, v_ang) LIMIT 1;

  FOR v_s IN
    SELECT s.*,
           COALESCE(ac.nama_acara, '') AS nama_acara_ref,
           (SELECT count(*)::integer FROM public.osis_absensi_qr_draft d WHERE d.sesi_id = s.id) AS jml_draft,
           (SELECT count(*)::integer FROM public.osis_absensi_qr_draft d WHERE d.sesi_id = s.id AND d.status = 'hadir') AS jml_hadir,
           (SELECT count(*)::integer FROM public.osis_absensi_panitia p WHERE p.acara_id = s.acara_id) AS jml_panitia_total
      FROM public.osis_absensi_qr_sesi s
      LEFT JOIN public.osis_absensi_acara ac ON ac.id = s.acara_id
     WHERE (v_target = 'all' OR s.target = v_target)
       AND s.status IN ('draft', 'published')
       AND (p_acara_id IS NULL OR s.acara_id = p_acara_id)
       AND (
         v_ang IS NULL
         OR s.angkatan_id = v_ang
         OR public.qr_v2_user_boleh_sesi(s.angkatan_id, p_user_id, v_user_ang)
         OR (v_is_op AND public.qr_v2_operator_boleh(p_user_id, s.angkatan_id))
       )
       AND (
         s.status = 'draft'
         OR (v_is_op AND s.published_at >= now() - interval '14 days')
       )
     ORDER BY (s.status = 'draft') DESC,
              CASE WHEN s.status = 'draft' THEN s.publish_at END ASC NULLS LAST,
              COALESCE(s.published_at, s.created_at) DESC,
              s.id DESC
     LIMIT v_limit
  LOOP
    SELECT d.status INTO v_saya_st
      FROM public.osis_absensi_qr_draft d
     WHERE d.sesi_id = v_s.id
       AND (
         d.user_id = p_user_id
         OR (v_ident.nama IS NOT NULL AND lower(btrim(d.nama)) = lower(btrim(v_ident.nama)))
       )
     LIMIT 1;

    v_op_sesi := v_is_op AND public.qr_v2_operator_boleh(p_user_id, v_s.angkatan_id);

    IF v_op_sesi THEN
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', d.id,
            'nama', d.nama,
            'kelas', d.kelas,
            'tahun', d.tahun,
            'angkatan_label', COALESCE(d.angkatan_label, ''),
            'status', d.status,
            'alasan', d.alasan,
            'metode', d.metode,
            'user_id', d.user_id,
            'panitia_id', d.panitia_id,
            'scanned_at', d.scanned_at
          )
          ORDER BY d.scanned_at DESC, d.id DESC
        ),
        '[]'::jsonb
      )
      INTO v_draft_arr
      FROM public.osis_absensi_qr_draft d
      WHERE d.sesi_id = v_s.id;
    ELSE
      v_draft_arr := '[]'::jsonb;
    END IF;

    v_total_d := COALESCE(v_s.jml_draft, 0);

    v_sesi_arr := v_sesi_arr || jsonb_build_object(
      'id', v_s.id,
      'target', v_s.target,
      'angkatan_id', v_s.angkatan_id,
      'tahun_roster', v_s.tahun_roster,
      'acara_id', v_s.acara_id,
      'nama_acara', v_s.nama_acara_ref,
      'tanggal', v_s.tanggal,
      'kegiatan', v_s.kegiatan,
      'auto_alpha', v_s.auto_alpha,
      'publish_at', v_s.publish_at,
      'status', v_s.status,
      'published_at', v_s.published_at,
      'ringkasan', v_s.ringkasan,
      'pengunggah', v_s.pengunggah,
      'created_at', v_s.created_at,
      'allow_publik', COALESCE(v_s.allow_publik, false),
      'kode_publik', CASE WHEN v_op_sesi THEN v_s.kode_publik ELSE NULL END,
      'pin_publik', CASE WHEN v_op_sesi THEN v_s.pin_publik ELSE NULL END,
      'butuh_pin', (v_s.pin_publik IS NOT NULL AND btrim(v_s.pin_publik) <> ''),
      'jumlah', v_total_d,
      'jumlah_hadir', COALESCE(v_s.jml_hadir, 0),
      'panitia_total', COALESCE(v_s.jml_panitia_total, 0),
      'saya_status', v_saya_st,
      'draft', v_draft_arr
    );
  END LOOP;

  RETURN jsonb_build_object(
    'status', 'OK',
    'v3', true,
    'server_now', now(),
    'is_operator', v_is_op,
    'auto_published', v_auto_cnt,
    'sesi', v_sesi_arr
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_sesi_list(bigint, text, bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_list(bigint, text, bigint, bigint) TO authenticated, service_role;

-- ================= 6. DRAFT SET (LENGKAPI KELAS & ANGKATAN_LABEL) =================

CREATE OR REPLACE FUNCTION public.qr_absen_draft_set(
  p_user_id    bigint,
  p_sesi_id    bigint,
  p_nama       text,
  p_status     text DEFAULT 'hadir',
  p_alasan     text DEFAULT '',
  p_panitia_id bigint DEFAULT NULL,
  p_tahun      integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sesi    public.osis_absensi_qr_sesi%ROWTYPE;
  v_pan     public.osis_absensi_panitia%ROWTYPE;
  v_nama    text;
  v_kelas   text := '';
  v_ang_lbl text := '';
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_sesi FROM public.osis_absensi_qr_sesi WHERE id = p_sesi_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.qr_v2_operator_boleh(p_user_id, v_sesi.angkatan_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;

  v_nama := left(btrim(COALESCE(p_nama, '')), 80);
  IF v_nama = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
  END IF;

  p_status := lower(btrim(COALESCE(p_status, 'hadir')));
  IF p_status NOT IN ('hadir', 'izin', 'sakit', 'alpha') THEN
    RETURN jsonb_build_object('status', 'ERR_STATUS');
  END IF;

  IF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL THEN
    IF p_panitia_id IS NOT NULL THEN
      SELECT * INTO v_pan FROM public.osis_absensi_panitia
       WHERE id = p_panitia_id AND acara_id = v_sesi.acara_id;
    ELSE
      SELECT * INTO v_pan FROM public.osis_absensi_panitia
       WHERE acara_id = v_sesi.acara_id AND lower(btrim(nama)) = lower(v_nama)
       LIMIT 1;
    END IF;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('status', 'ERR_BUKAN_PANITIA');
    END IF;
    v_nama := v_pan.nama;
    v_kelas := COALESCE(v_pan.sie, '');
    p_panitia_id := v_pan.id;
    p_tahun := COALESCE(p_tahun, v_pan.tahun);
    SELECT COALESCE(ang.nama, '') INTO v_ang_lbl
      FROM public.angkatan ang WHERE ang.id = v_pan.angkatan_id LIMIT 1;
  ELSE
    p_panitia_id := NULL;
    p_tahun := COALESCE(p_tahun, v_sesi.tahun_roster);
    SELECT COALESCE(g.kelas, ''), COALESCE(ang.nama, '')
      INTO v_kelas, v_ang_lbl
      FROM public.anggota g
      LEFT JOIN public.angkatan ang ON ang.id = g.angkatan_id
     WHERE lower(btrim(g.nama)) = lower(v_nama)
       AND (p_tahun IS NULL OR g.tahun = p_tahun)
     ORDER BY g.id DESC
     LIMIT 1;
    v_kelas := COALESCE(v_kelas, '');
    v_ang_lbl := COALESCE(v_ang_lbl, '');
  END IF;

  INSERT INTO public.osis_absensi_qr_draft (
    sesi_id, panitia_id, nama, kelas, tahun, angkatan_label, status, alasan, metode, scanned_by, scanned_at
  ) VALUES (
    p_sesi_id, p_panitia_id, v_nama, v_kelas, p_tahun, v_ang_lbl, p_status,
    left(btrim(COALESCE(p_alasan, '')), 200), 'manual', p_user_id, now()
  )
  ON CONFLICT (sesi_id, lower(btrim(nama))) DO UPDATE SET
    status         = EXCLUDED.status,
    alasan         = EXCLUDED.alasan,
    kelas          = CASE WHEN btrim(COALESCE(osis_absensi_qr_draft.kelas, '')) = '' THEN EXCLUDED.kelas ELSE osis_absensi_qr_draft.kelas END,
    angkatan_label = CASE WHEN btrim(COALESCE(osis_absensi_qr_draft.angkatan_label, '')) = '' THEN EXCLUDED.angkatan_label ELSE osis_absensi_qr_draft.angkatan_label END,
    panitia_id     = COALESCE(EXCLUDED.panitia_id, osis_absensi_qr_draft.panitia_id),
    tahun          = COALESCE(EXCLUDED.tahun, osis_absensi_qr_draft.tahun),
    scanned_by     = p_user_id;

  RETURN jsonb_build_object('status', 'OK', 'nama', v_nama);
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_draft_set(bigint, bigint, text, text, text, bigint, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_draft_set(bigint, bigint, text, text, text, bigint, integer) TO authenticated, service_role;

-- ================= 7. KARTU ID PERMANEN (TANPA REFRESH 20 DETIK) =================

CREATE OR REPLACE FUNCTION public.qr_absen_kartu_token()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid    bigint;
  v_user   public.osis_users%ROWTYPE;
  v_ident  RECORD;
  v_ver    integer;
  v_pay    text;
  v_sig    text;
  v_ang_nm text := '';
BEGIN
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('status', 'ERR_BUKAN_OSIS');
  END IF;

  SELECT * INTO v_user FROM public.osis_users WHERE id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_BUKAN_OSIS');
  END IF;

  SELECT * INTO v_ident FROM public.qr_v2_resolve_identitas(v_uid, NULL, NULL) LIMIT 1;
  IF v_ident.nama IS NULL OR btrim(v_ident.nama) = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
  END IF;

  IF v_user.angkatan_id IS NOT NULL THEN
    SELECT COALESCE(nama, '') INTO v_ang_nm FROM public.angkatan WHERE id = v_user.angkatan_id;
  END IF;
  v_ang_nm := COALESCE(NULLIF(v_ang_nm, ''), NULLIF(v_user.angkatan, ''), '');

  v_ver := GREATEST(1, COALESCE(v_user.qr_token_ver, 1));
  v_pay := 'QR2|U|' || v_uid::text || '|' || v_ver::text;
  v_sig := public.qr_v2_sign(v_pay);

  RETURN jsonb_build_object(
    'status', 'OK',
    'token', v_pay || '|' || v_sig,
    'ver', v_ver,
    'nama', v_ident.nama,
    'kelas', COALESCE(v_ident.kelas, ''),
    'tahun', v_ident.tahun,
    'jabatan', COALESCE(v_user.jabatan, ''),
    'angkatan_nama', v_ang_nm,
    'di_roster', COALESCE(v_ident.di_roster, false),
    'server_now', now()
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_kartu_token() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_kartu_token() TO authenticated, service_role;

-- Reset Kartu ID pribadi (hanguskan kartu QR lama, buat versi baru)
CREATE OR REPLACE FUNCTION public.qr_absen_kartu_reset()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid bigint;
BEGIN
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('status', 'ERR_BUKAN_OSIS');
  END IF;

  UPDATE public.osis_users
     SET qr_token_ver = GREATEST(1, COALESCE(qr_token_ver, 1)) + 1
   WHERE id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_BUKAN_OSIS');
  END IF;

  RETURN public.qr_absen_kartu_token();
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_kartu_reset() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_kartu_reset() TO authenticated, service_role;

-- ================= 8. OPERATOR SCAN KARTU ID (QR2 PERMANEN + FALLBACK QR1) =================

CREATE OR REPLACE FUNCTION public.qr_absen_scan_kartu(
  p_user_id bigint,
  p_sesi_id bigint,
  p_token   text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_raw       text := btrim(COALESCE(p_token, ''));
  v_prefix    text;
  v_jenis     text;
  v_siswa_id  bigint;
  v_num       bigint;
  v_sig       text;
  v_pay       text;
  v_curr_slot bigint;
  v_sesi      public.osis_absensi_qr_sesi%ROWTYPE;
  v_siswa     public.osis_users%ROWTYPE;
  v_ident     RECORD;
  v_pan       public.osis_absensi_panitia%ROWTYPE;
  v_existing  public.osis_absensi_qr_draft%ROWTYPE;
  v_nama      text;
  v_kelas     text := '';
  v_tahun     integer;
  v_ang_lbl   text := '';
  v_pan_id    bigint := NULL;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.osis_users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'absensi') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;

  SELECT * INTO v_sesi FROM public.osis_absensi_qr_sesi WHERE id = p_sesi_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_SESI');
  END IF;
  IF NOT public.qr_v2_operator_boleh(p_user_id, v_sesi.angkatan_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;
  IF v_sesi.status = 'draft' AND v_sesi.publish_at <= now() THEN
    PERFORM public.qr_v2_publish_internal(v_sesi.id, NULL);
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;

  -- Format: QR2|U|<user_id>|<ver>|<sig> (permanen) atau fallback QR1|U|<user_id>|<slot>|<sig>
  v_prefix := split_part(v_raw, '|', 1);
  v_jenis  := split_part(v_raw, '|', 2);
  v_sig    := split_part(v_raw, '|', 5);
  IF v_prefix NOT IN ('QR2', 'QR1') OR v_jenis <> 'U' OR v_sig = '' OR split_part(v_raw, '|', 6) <> '' THEN
    IF v_prefix IN ('QR2', 'QR1') AND v_jenis = 'S' THEN
      RETURN jsonb_build_object('status', 'ERR_BUKAN_KARTU');
    END IF;
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  BEGIN
    v_siswa_id := split_part(v_raw, '|', 3)::bigint;
    v_num      := split_part(v_raw, '|', 4)::bigint;
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END;

  v_pay := v_prefix || '|U|' || v_siswa_id::text || '|' || v_num::text;
  IF v_sig IS DISTINCT FROM public.qr_v2_sign(v_pay) THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  SELECT * INTO v_siswa FROM public.osis_users WHERE id = v_siswa_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  IF v_prefix = 'QR2' THEN
    IF v_num <> GREATEST(1, COALESCE(v_siswa.qr_token_ver, 1)) THEN
      RETURN jsonb_build_object('status', 'ERR_KARTU_RESET', 'nama', v_siswa.nama);
    END IF;
  ELSE
    v_curr_slot := floor(extract(epoch FROM now()) / 20)::bigint;
    IF v_num < v_curr_slot - 1 OR v_num > v_curr_slot + 1 THEN
      RETURN jsonb_build_object('status', 'ERR_KEDALUWARSA');
    END IF;
  END IF;

  SELECT * INTO v_ident
    FROM public.qr_v2_resolve_identitas(v_siswa.id, v_sesi.tahun_roster, v_sesi.angkatan_id)
   LIMIT 1;
  v_nama  := left(btrim(COALESCE(v_ident.nama, v_siswa.nama, '')), 80);
  v_kelas := COALESCE(v_ident.kelas, '');
  v_tahun := v_ident.tahun;
  IF v_nama = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
  END IF;

  IF v_siswa.angkatan_id IS NOT NULL THEN
    SELECT COALESCE(nama, '') INTO v_ang_lbl FROM public.angkatan WHERE id = v_siswa.angkatan_id;
  END IF;
  v_ang_lbl := COALESCE(NULLIF(v_ang_lbl, ''), NULLIF(v_siswa.angkatan, ''), '');

  IF v_sesi.target = 'panitia' THEN
    SELECT * INTO v_pan
      FROM public.osis_absensi_panitia p
     WHERE p.acara_id = v_sesi.acara_id
       AND (
         lower(btrim(p.nama)) = lower(v_nama)
         OR lower(btrim(p.nama)) = lower(btrim(COALESCE(v_siswa.nama, '')))
         OR EXISTS (
           SELECT 1 FROM public.anggota a
            WHERE btrim(COALESCE(a.username, '')) <> ''
              AND lower(btrim(a.username)) = lower(btrim(COALESCE(v_siswa.username, '')))
              AND lower(btrim(a.nama)) = lower(btrim(p.nama))
         )
       )
     LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('status', 'ERR_BUKAN_PANITIA', 'nama', v_nama);
    END IF;
    v_nama   := v_pan.nama;
    v_tahun  := v_pan.tahun;
    v_pan_id := v_pan.id;
  ELSE
    IF NOT public.qr_v2_user_boleh_sesi(v_sesi.angkatan_id, v_siswa.id, v_siswa.angkatan_id) THEN
      RETURN jsonb_build_object('status', 'ERR_BEDA_ANGKATAN', 'nama', v_nama);
    END IF;
    IF v_sesi.tahun_roster IS NOT NULL AND v_tahun IS NOT NULL AND v_tahun <> v_sesi.tahun_roster THEN
      RETURN jsonb_build_object('status', 'ERR_BEDA_PERIODE', 'nama', v_nama, 'tahun_sesi', v_sesi.tahun_roster);
    END IF;
  END IF;

  SELECT * INTO v_existing
    FROM public.osis_absensi_qr_draft
   WHERE sesi_id = v_sesi.id
     AND lower(btrim(nama)) = lower(v_nama)
   LIMIT 1;

  IF FOUND THEN
    IF v_existing.status = 'hadir' THEN
      RETURN jsonb_build_object('status', 'OK_SUDAH', 'nama', v_nama, 'kelas', v_kelas);
    END IF;
    RETURN jsonb_build_object('status', 'ERR_BENTROK_DRAFT', 'nama', v_nama, 'draft_status', v_existing.status);
  END IF;

  INSERT INTO public.osis_absensi_qr_draft (
    sesi_id, user_id, panitia_id, nama, kelas, tahun, angkatan_label, status, alasan, metode, scanned_by, scanned_at
  ) VALUES (
    v_sesi.id, v_siswa.id, v_pan_id, v_nama, v_kelas, v_tahun, v_ang_lbl, 'hadir', '', 'scan_kartu', p_user_id, now()
  );

  RETURN jsonb_build_object(
    'status', 'OK',
    'nama', v_nama,
    'kelas', v_kelas,
    'jam', now()
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('status', 'OK_SUDAH', 'nama', v_nama, 'kelas', v_kelas);
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_scan_kartu(bigint, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_scan_kartu(bigint, bigint, text) TO authenticated, service_role;

-- ================= 9. PINTU TUNGGAL /absen/:kode (WAJIB LOGIN & TERBUKA) =================

CREATE OR REPLACE FUNCTION public.qr_absen_publik_info(
  p_kode      text,
  p_device_id text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kode          text := upper(btrim(COALESCE(p_kode, '')));
  v_dev           text := left(btrim(COALESCE(p_device_id, '')), 120);
  v_sesi          public.osis_absensi_qr_sesi%ROWTYPE;
  v_acara_nm      text := '';
  v_jml           integer := 0;
  v_jml_hdr       integer := 0;
  v_pan_total     integer := 0;
  v_uid           bigint;
  v_me            jsonb := NULL;
  v_my_draft      jsonb := NULL;
  v_ang_arr       jsonb := '[]'::jsonb;
  v_ros_arr       jsonb := '[]'::jsonb;
  v_u             public.osis_users%ROWTYPE;
  v_ident         RECORD;
  v_u_ang_nm      text := '';
  v_u_ang_th      integer;
  v_u_kelas       text := '';
  v_u_nama        text := '';
  v_u_draft       RECORD;
  v_dev_draft     RECORD;
  v_pan           public.osis_absensi_panitia%ROWTYPE;
  v_eligible      boolean := true;
  v_inelig_reason text := NULL;
  v_sesi_json     jsonb;
BEGIN
  IF v_kode = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  PERFORM public.qr_absen_auto_publish();

  SELECT * INTO v_sesi
    FROM public.osis_absensi_qr_sesi
   WHERE upper(kode_publik) = v_kode
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  IF v_sesi.acara_id IS NOT NULL THEN
    SELECT COALESCE(nama_acara, '') INTO v_acara_nm
      FROM public.osis_absensi_acara WHERE id = v_sesi.acara_id;
    SELECT count(*)::integer INTO v_pan_total
      FROM public.osis_absensi_panitia WHERE acara_id = v_sesi.acara_id;
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE status = 'hadir')::integer
    INTO v_jml, v_jml_hdr
    FROM public.osis_absensi_qr_draft
   WHERE sesi_id = v_sesi.id;

  -- Cek apakah user sedang login OSIS & apakah sudah pernah masuk draft sesi ini
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NOT NULL THEN
    SELECT * INTO v_u FROM public.osis_users WHERE id = v_uid;
    IF FOUND THEN
      SELECT * INTO v_ident
        FROM public.qr_v2_resolve_identitas(v_u.id, v_sesi.tahun_roster, v_sesi.angkatan_id)
       LIMIT 1;

      v_u_nama := COALESCE(NULLIF(btrim(v_ident.nama), ''), NULLIF(btrim(v_u.nama), ''), v_u.username);
      v_u_kelas := COALESCE(v_ident.kelas, '');
      v_u_ang_th := v_ident.tahun;

      IF v_u.angkatan_id IS NOT NULL THEN
        SELECT COALESCE(a.nama, ''), COALESCE(v_u_ang_th, a.tahun)
          INTO v_u_ang_nm, v_u_ang_th
          FROM public.angkatan a WHERE a.id = v_u.angkatan_id;
      END IF;
      v_u_ang_nm := COALESCE(NULLIF(v_u_ang_nm, ''), NULLIF(v_u.angkatan, ''), '');

      SELECT d.nama, d.kelas, d.tahun, d.angkatan_label, d.status, d.alasan, d.scanned_at
        INTO v_u_draft
        FROM public.osis_absensi_qr_draft d
       WHERE d.sesi_id = v_sesi.id
         AND (
           d.user_id = v_u.id
           OR lower(btrim(d.nama)) = lower(btrim(v_u_nama))
         )
       LIMIT 1;

      IF FOUND THEN
        v_my_draft := jsonb_build_object(
          'nama', v_u_draft.nama,
          'kelas', COALESCE(v_u_draft.kelas, ''),
          'tahun', v_u_draft.tahun,
          'angkatan_label', COALESCE(v_u_draft.angkatan_label, ''),
          'status', v_u_draft.status,
          'alasan', COALESCE(v_u_draft.alasan, ''),
          'scanned_at', v_u_draft.scanned_at
        );
      END IF;

      v_me := jsonb_build_object(
        'id', v_u.id,
        'nama', v_u_nama,
        'jabatan', COALESCE(v_u.jabatan, ''),
        'kelas', v_u_kelas,
        'angkatan_id', v_u.angkatan_id,
        'angkatan_nama', v_u_ang_nm,
        'tahun', v_u_ang_th
      );
    ELSE
      v_uid := NULL;
    END IF;
  END IF;

  -- Jika belum ketemu dari akun login & sesi terbuka, cek dari device_id
  IF v_my_draft IS NULL AND v_dev <> '' AND COALESCE(v_sesi.allow_publik, false) THEN
    SELECT d.nama, d.kelas, d.tahun, d.angkatan_label, d.status, d.alasan, d.scanned_at
      INTO v_dev_draft
      FROM public.osis_absensi_qr_draft d
     WHERE d.sesi_id = v_sesi.id AND d.device_id = v_dev
     LIMIT 1;
    IF FOUND THEN
      v_my_draft := jsonb_build_object(
        'nama', v_dev_draft.nama,
        'kelas', COALESCE(v_dev_draft.kelas, ''),
        'tahun', v_dev_draft.tahun,
        'angkatan_label', COALESCE(v_dev_draft.angkatan_label, ''),
        'status', v_dev_draft.status,
        'alasan', COALESCE(v_dev_draft.alasan, ''),
        'scanned_at', v_dev_draft.scanned_at
      );
    END IF;
  END IF;

  v_sesi_json := jsonb_build_object(
    'id', v_sesi.id,
    'kode_publik', v_sesi.kode_publik,
    'target', v_sesi.target,
    'angkatan_id', v_sesi.angkatan_id,
    'tahun_roster', v_sesi.tahun_roster,
    'kegiatan', v_sesi.kegiatan,
    'nama_acara', v_acara_nm,
    'tanggal', v_sesi.tanggal,
    'publish_at', v_sesi.publish_at,
    'published_at', v_sesi.published_at,
    'allow_publik', COALESCE(v_sesi.allow_publik, false),
    'butuh_pin', (v_sesi.pin_publik IS NOT NULL AND btrim(v_sesi.pin_publik) <> ''),
    'jumlah', v_jml,
    'jumlah_hadir', v_jml_hdr,
    'panitia_total', v_pan_total
  );

  -- Jika sesi sudah ditutup / dipublish / batal -> tetap sertakan bukti my_draft bila ada
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object(
      'status', 'CLOSED',
      'closed_reason', v_sesi.status,
      'server_now', now(),
      'sesi', v_sesi_json,
      'me', v_me,
      'my_draft', v_my_draft
    );
  END IF;

  -- Jika mode Wajib Login OSIS & user belum login -> minta login dulu (jangan bocorkan roster)
  IF NOT COALESCE(v_sesi.allow_publik, false) AND v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'LOGIN_REQUIRED',
      'server_now', now(),
      'sesi', v_sesi_json
    );
  END IF;

  -- Jika mode Wajib Login OSIS & user sudah login -> cek kelayakan (panitia / angkatan / periode)
  IF NOT COALESCE(v_sesi.allow_publik, false) AND v_uid IS NOT NULL THEN
    IF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL THEN
      SELECT * INTO v_pan
        FROM public.osis_absensi_panitia p
       WHERE p.acara_id = v_sesi.acara_id
         AND (
           lower(btrim(p.nama)) = lower(btrim(v_u_nama))
           OR lower(btrim(p.nama)) = lower(btrim(COALESCE(v_u.nama, '')))
           OR EXISTS (
             SELECT 1 FROM public.anggota a
              WHERE btrim(COALESCE(a.username, '')) <> ''
                AND lower(btrim(a.username)) = lower(btrim(COALESCE(v_u.username, '')))
                AND lower(btrim(a.nama)) = lower(btrim(p.nama))
           )
         )
       LIMIT 1;
      IF NOT FOUND THEN
        v_eligible := false;
        v_inelig_reason := 'ERR_BUKAN_PANITIA';
      END IF;
    ELSE
      IF NOT public.qr_v2_user_boleh_sesi(v_sesi.angkatan_id, v_u.id, v_u.angkatan_id) THEN
        v_eligible := false;
        v_inelig_reason := 'ERR_BEDA_ANGKATAN';
      ELSIF v_sesi.tahun_roster IS NOT NULL AND v_u_ang_th IS NOT NULL AND v_u_ang_th <> v_sesi.tahun_roster THEN
        v_eligible := false;
        v_inelig_reason := 'ERR_BEDA_PERIODE';
      END IF;
    END IF;

    RETURN jsonb_build_object(
      'status', 'OK',
      'server_now', now(),
      'sesi', v_sesi_json,
      'angkatan', '[]'::jsonb,
      'roster', '[]'::jsonb,
      'me', v_me,
      'my_draft', v_my_draft,
      'eligible', v_eligible,
      'ineligible_reason', v_inelig_reason
    );
  END IF;

  -- Mode Terbuka (allow_publik = true): kirim daftar angkatan & roster
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'nama', a.nama,
        'tahun', a.tahun
      )
      ORDER BY a.urutan DESC, a.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_ang_arr
  FROM public.angkatan a
  WHERE a.aktif = true;

  IF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'panitia_id', p.id,
          'nama', btrim(p.nama),
          'kelas', COALESCE(p.sie, ''),
          'jabatan', COALESCE(p.sie, ''),
          'tahun', p.tahun,
          'angkatan_id', p.angkatan_id,
          'angkatan_nama', COALESCE(ang.nama, 'Panitia'),
          'sudah_absen', EXISTS (
            SELECT 1 FROM public.osis_absensi_qr_draft d
             WHERE d.sesi_id = v_sesi.id
               AND (d.panitia_id = p.id OR lower(btrim(d.nama)) = lower(btrim(p.nama)))
          )
        )
        ORDER BY p.urutan ASC, lower(btrim(p.nama)) ASC
      ),
      '[]'::jsonb
    )
    INTO v_ros_arr
    FROM public.osis_absensi_panitia p
    LEFT JOIN public.angkatan ang ON ang.id = p.angkatan_id
    WHERE p.acara_id = v_sesi.acara_id
      AND btrim(COALESCE(p.nama, '')) <> '';
  ELSE
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'panitia_id', NULL,
          'nama', x.nama_clean,
          'kelas', x.kelas,
          'jabatan', x.jabatan,
          'tahun', x.tahun,
          'angkatan_id', x.angkatan_id,
          'angkatan_nama', x.angkatan_nama,
          'sudah_absen', EXISTS (
            SELECT 1 FROM public.osis_absensi_qr_draft d
             WHERE d.sesi_id = v_sesi.id
               AND lower(btrim(d.nama)) = lower(x.nama_clean)
          )
        )
        ORDER BY x.urutan DESC, lower(x.nama_clean) ASC
      ),
      '[]'::jsonb
    )
    INTO v_ros_arr
    FROM (
      SELECT DISTINCT ON (g.angkatan_id, lower(btrim(g.nama)))
             btrim(g.nama) AS nama_clean,
             COALESCE(g.kelas, '') AS kelas,
             COALESCE(g.jabatan, '') AS jabatan,
             COALESCE(g.tahun, a.tahun) AS tahun,
             g.angkatan_id,
             a.nama AS angkatan_nama,
             COALESCE(a.urutan, 0) AS urutan
        FROM public.anggota g
        JOIN public.angkatan a ON a.id = g.angkatan_id
       WHERE a.aktif = true
         AND btrim(COALESCE(g.nama, '')) <> ''
         AND (v_sesi.tahun_roster IS NULL OR COALESCE(g.tahun, a.tahun) = v_sesi.tahun_roster)
       ORDER BY g.angkatan_id, lower(btrim(g.nama)), g.id DESC
    ) x;
  END IF;

  RETURN jsonb_build_object(
    'status', 'OK',
    'server_now', now(),
    'sesi', v_sesi_json,
    'angkatan', v_ang_arr,
    'roster', v_ros_arr,
    'me', v_me,
    'my_draft', v_my_draft,
    'eligible', true,
    'ineligible_reason', NULL
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_publik_info(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_absen_publik_info(text, text) TO anon, authenticated, service_role;

-- Submit kehadiran dari pintu tunggal /absen/:kode (Wajib Login OSIS maupun Terbuka)
CREATE OR REPLACE FUNCTION public.qr_absen_publik_submit(
  p_kode           text,
  p_nama           text,
  p_kelas          text DEFAULT ''::text,
  p_tahun          integer DEFAULT NULL::integer,
  p_angkatan_label text DEFAULT ''::text,
  p_status         text DEFAULT 'hadir'::text,
  p_alasan         text DEFAULT ''::text,
  p_pin            text DEFAULT ''::text,
  p_device_id      text DEFAULT ''::text,
  p_panitia_id     bigint DEFAULT NULL::bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kode      text := upper(btrim(COALESCE(p_kode, '')));
  v_nama      text := left(btrim(COALESCE(p_nama, '')), 80);
  v_kelas     text := left(btrim(COALESCE(p_kelas, '')), 60);
  v_ang_lbl   text := left(btrim(COALESCE(p_angkatan_label, '')), 60);
  v_status    text := lower(btrim(COALESCE(p_status, 'hadir')));
  v_alasan    text := left(btrim(COALESCE(p_alasan, '')), 200);
  v_pin_in    text := upper(regexp_replace(COALESCE(p_pin, ''), '[^A-Za-z0-9]', '', 'g'));
  v_dev       text := left(btrim(COALESCE(p_device_id, '')), 120);
  v_tahun     integer := p_tahun;
  v_pan_id    bigint := p_panitia_id;
  v_uid       bigint;
  v_user      public.osis_users%ROWTYPE;
  v_ident     RECORD;
  v_pan       public.osis_absensi_panitia%ROWTYPE;
  v_sesi      public.osis_absensi_qr_sesi%ROWTYPE;
  v_existing  RECORD;
  v_inserted  public.osis_absensi_qr_draft%ROWTYPE;
  v_metode    text := 'link_publik';
  v_save_dev  text := NULL;
  v_save_uid  bigint := NULL;
BEGIN
  IF v_kode = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF v_status NOT IN ('hadir', 'izin', 'sakit') THEN
    v_status := 'hadir';
  END IF;
  IF v_status = 'hadir' THEN
    v_alasan := '';
  END IF;

  SELECT * INTO v_sesi
    FROM public.osis_absensi_qr_sesi
   WHERE upper(kode_publik) = v_kode
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  IF v_sesi.status = 'draft' AND v_sesi.publish_at IS NOT NULL AND now() >= v_sesi.publish_at THEN
    PERFORM public.qr_v2_publish_internal(v_sesi.id, NULL);
    RETURN jsonb_build_object('status', 'ERR_SESI_PUBLISHED');
  END IF;

  IF v_sesi.status = 'published' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_PUBLISHED');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;

  -- Validasi PIN sesi bila diaktifkan operator (berlaku di mode Wajib Login maupun Terbuka)
  IF v_sesi.pin_publik IS NOT NULL AND btrim(v_sesi.pin_publik) <> '' THEN
    IF v_pin_in <> upper(btrim(v_sesi.pin_publik)) THEN
      RETURN jsonb_build_object('status', 'ERR_PIN_SALAH');
    END IF;
  END IF;

  v_uid := public.osis_id_dari_auth();

  IF NOT COALESCE(v_sesi.allow_publik, false) THEN
    -- ===== MODE WAJIB LOGIN OSIS =====
    IF v_uid IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_LOGIN');
    END IF;
    SELECT * INTO v_user FROM public.osis_users WHERE id = v_uid;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('status', 'ERR_NO_LOGIN');
    END IF;

    SELECT * INTO v_ident
      FROM public.qr_v2_resolve_identitas(v_user.id, v_sesi.tahun_roster, v_sesi.angkatan_id)
     LIMIT 1;
    v_nama  := left(btrim(COALESCE(v_ident.nama, v_user.nama, '')), 80);
    v_kelas := COALESCE(v_ident.kelas, '');
    v_tahun := v_ident.tahun;
    IF v_nama = '' THEN
      RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
    END IF;

    IF v_user.angkatan_id IS NOT NULL THEN
      SELECT COALESCE(nama, ''), COALESCE(v_tahun, tahun)
        INTO v_ang_lbl, v_tahun
        FROM public.angkatan WHERE id = v_user.angkatan_id;
    END IF;
    v_ang_lbl := COALESCE(NULLIF(v_ang_lbl, ''), NULLIF(v_user.angkatan, ''), '');

    IF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL THEN
      SELECT * INTO v_pan
        FROM public.osis_absensi_panitia p
       WHERE p.acara_id = v_sesi.acara_id
         AND (
           lower(btrim(p.nama)) = lower(v_nama)
           OR lower(btrim(p.nama)) = lower(btrim(COALESCE(v_user.nama, '')))
           OR EXISTS (
             SELECT 1 FROM public.anggota a
              WHERE btrim(COALESCE(a.username, '')) <> ''
                AND lower(btrim(a.username)) = lower(btrim(COALESCE(v_user.username, '')))
                AND lower(btrim(a.nama)) = lower(btrim(p.nama))
           )
         )
       LIMIT 1;
      IF NOT FOUND THEN
        RETURN jsonb_build_object('status', 'ERR_BUKAN_PANITIA', 'nama', v_nama);
      END IF;
      v_nama   := v_pan.nama;
      v_kelas  := COALESCE(NULLIF(v_pan.sie, ''), v_kelas);
      v_tahun  := v_pan.tahun;
      v_pan_id := v_pan.id;
    ELSE
      IF NOT public.qr_v2_user_boleh_sesi(v_sesi.angkatan_id, v_user.id, v_user.angkatan_id) THEN
        RETURN jsonb_build_object('status', 'ERR_BEDA_ANGKATAN');
      END IF;
      IF v_sesi.tahun_roster IS NOT NULL AND v_tahun IS NOT NULL AND v_tahun <> v_sesi.tahun_roster THEN
        RETURN jsonb_build_object('status', 'ERR_BEDA_PERIODE', 'tahun_sesi', v_sesi.tahun_roster);
      END IF;
      v_pan_id := NULL;
    END IF;

    v_metode := 'scan_sesi';
    v_save_dev := NULL;
    v_save_uid := v_uid;
  ELSE
    -- ===== MODE TERBUKA (TANPA LOGIN / LINTAS ANGKATAN) =====
    IF length(v_nama) < 2 THEN
      RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
    END IF;

    -- Anti-spam 1 perangkat = 1 absen untuk submit publik
    IF v_dev <> '' THEN
      SELECT nama, kelas, tahun, status, alasan, angkatan_label, scanned_at
        INTO v_existing
        FROM public.osis_absensi_qr_draft
       WHERE sesi_id = v_sesi.id AND device_id = v_dev
       LIMIT 1;
      IF FOUND THEN
        RETURN jsonb_build_object(
          'status', 'OK_DEVICE_SUDAH',
          'nama', v_existing.nama,
          'kelas', COALESCE(v_existing.kelas, ''),
          'tahun', v_existing.tahun,
          'status_absen', v_existing.status,
          'alasan', COALESCE(v_existing.alasan, ''),
          'angkatan_label', COALESCE(v_existing.angkatan_label, ''),
          'scanned_at', v_existing.scanned_at
        );
      END IF;
    END IF;

    IF v_tahun IS NULL AND v_ang_lbl <> '' THEN
      SELECT a.tahun INTO v_tahun
        FROM public.angkatan a
       WHERE lower(btrim(a.nama)) = lower(v_ang_lbl)
       LIMIT 1;
    END IF;

    IF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL AND v_pan_id IS NULL THEN
      SELECT p.id INTO v_pan_id
        FROM public.osis_absensi_panitia p
       WHERE p.acara_id = v_sesi.acara_id
         AND lower(btrim(p.nama)) = lower(v_nama)
       LIMIT 1;
    END IF;

    -- Tautkan user_id hanya bila nama cocok dengan akun login (hindari salah klaim jika pakai "Bukan kamu?")
    IF v_uid IS NOT NULL THEN
      SELECT * INTO v_user FROM public.osis_users WHERE id = v_uid;
      IF FOUND THEN
        SELECT * INTO v_ident
          FROM public.qr_v2_resolve_identitas(v_user.id, v_sesi.tahun_roster, v_sesi.angkatan_id)
         LIMIT 1;
        IF lower(v_nama) IN (
          lower(btrim(COALESCE(v_user.nama, ''))),
          lower(btrim(COALESCE(v_ident.nama, '')))
        ) THEN
          v_save_uid := v_uid;
        END IF;
      END IF;
    END IF;

    v_metode := CASE WHEN v_save_uid IS NOT NULL THEN 'scan_sesi' ELSE 'link_publik' END;
    v_save_dev := NULLIF(v_dev, '');
  END IF;

  -- Cek duplikat nama di sesi yang sama
  SELECT nama, kelas, tahun, status, alasan, angkatan_label, scanned_at
    INTO v_existing
    FROM public.osis_absensi_qr_draft
   WHERE sesi_id = v_sesi.id AND lower(btrim(nama)) = lower(v_nama)
   LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'OK_SUDAH',
      'nama', v_existing.nama,
      'kelas', COALESCE(v_existing.kelas, ''),
      'tahun', v_existing.tahun,
      'status_absen', v_existing.status,
      'alasan', COALESCE(v_existing.alasan, ''),
      'angkatan_label', COALESCE(v_existing.angkatan_label, ''),
      'scanned_at', v_existing.scanned_at
    );
  END IF;

  INSERT INTO public.osis_absensi_qr_draft (
    sesi_id, user_id, panitia_id, nama, kelas, tahun, angkatan_label,
    status, alasan, metode, scanned_by, device_id
  ) VALUES (
    v_sesi.id, v_save_uid, v_pan_id, v_nama, v_kelas, v_tahun, v_ang_lbl,
    v_status, v_alasan, v_metode, v_uid, v_save_dev
  )
  RETURNING * INTO v_inserted;

  RETURN jsonb_build_object(
    'status', 'OK',
    'nama', v_inserted.nama,
    'kelas', COALESCE(v_inserted.kelas, ''),
    'tahun', v_inserted.tahun,
    'angkatan_label', COALESCE(v_inserted.angkatan_label, ''),
    'status_absen', v_inserted.status,
    'alasan', COALESCE(v_inserted.alasan, ''),
    'scanned_at', v_inserted.scanned_at,
    'kegiatan', v_sesi.kegiatan
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('status', 'OK_SUDAH', 'nama', v_nama);
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_publik_submit(
  text, text, text, integer, text, text, text, text, text, bigint
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_absen_publik_submit(
  text, text, text, integer, text, text, text, text, text, bigint
) TO anon, authenticated, service_role;

COMMIT;
