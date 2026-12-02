-- =========================================================================
-- MIGRASI-ABSENSI-QR-V2
-- Sistem Absen QR v2 (Rutin + Panitia) dengan alur Draft -> Auto-Publish:
-- 1) 2 Mode Scan:
--    - Mode 1 (Operator -> User): QR dinamis sesi berganti tiap 20 detik,
--      user scan via kamera di osis/absensi atau osis/absensi-panitia.
--    - Mode 2 (User -> Operator): Kartu QR pribadi dinamis tiap 20 detik,
--      operator scan via kamera di modal sesi draft.
-- 2) Alur Draft & Publish Terjadwal:
--    - Hasil scan masuk ke osis_absensi_qr_draft dulu (bukan langsung ke list).
--    - Operator bisa pantau live, tambah/ubah izin/sakit manual, hapus entri,
--      ubah jam publish, Publish Sekarang, atau Batalkan Draft.
--    - Toggle auto_alpha per sesi: ON = yang belum scan jadi Alpha saat publish,
--      OFF = cuma masukkan yang ada di draft.
--    - Auto-publish 2 lapis: pg_cron tiap 1 menit + otomatis dipicu saat halaman
--      memuat daftar sesi (instan saat countdown 00:00).
-- 3) Keamanan:
--    - Token HMAC-SHA256 stateless time-slot 20 dtk (masa tenggang ~20-40 dtk),
--      anti screenshot / titip absen, tanpa spam baris kartu di DB.
--    - Identitas user selalu dibaca server dari auth.uid() (wajib akun OSIS).
--    - RLS aktif penuh tanpa direct write; semua akses via RPC SECURITY DEFINER.
--
-- Sifat: IDEMPOTEN (aman dijalankan ulang di Supabase SQL Editor).
-- =========================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ================= 1. TABEL RAHASIA HMAC (1 BARIS, PRIVATE) =================
CREATE TABLE IF NOT EXISTS public.osis_qr_rahasia (
  id        integer PRIMARY KEY DEFAULT 1,
  rahasia   text NOT NULL,
  dibuat_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT osis_qr_rahasia_satu CHECK (id = 1)
);

ALTER TABLE public.osis_qr_rahasia ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.osis_qr_rahasia FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.osis_qr_rahasia TO service_role;

INSERT INTO public.osis_qr_rahasia (id, rahasia)
VALUES (1, encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (id) DO NOTHING;

-- ================= 2. TABEL SESI QR (DRAFT -> PUBLISHED / BATAL) =================
CREATE TABLE IF NOT EXISTS public.osis_absensi_qr_sesi (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target       text NOT NULL CHECK (target IN ('rutin', 'panitia')),
  angkatan_id  bigint NOT NULL REFERENCES public.angkatan (id) ON DELETE CASCADE,
  tahun_roster integer NULL,
  acara_id     bigint NULL REFERENCES public.osis_absensi_acara (id) ON DELETE CASCADE,
  tanggal      date NOT NULL,
  kegiatan     text NOT NULL DEFAULT '',
  auto_alpha   boolean NOT NULL DEFAULT false,
  publish_at   timestamptz NOT NULL,
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'batal')),
  published_at timestamptz NULL,
  published_by bigint NULL REFERENCES public.osis_users (id) ON DELETE SET NULL,
  ringkasan    jsonb NOT NULL DEFAULT '{}'::jsonb,
  dibuat_oleh  bigint NULL REFERENCES public.osis_users (id) ON DELETE SET NULL,
  pengunggah   text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_v2_sesi_lookup
  ON public.osis_absensi_qr_sesi (target, angkatan_id, status, publish_at DESC);

CREATE INDEX IF NOT EXISTS idx_qr_v2_sesi_draft_due
  ON public.osis_absensi_qr_sesi (publish_at)
  WHERE status = 'draft';

CREATE INDEX IF NOT EXISTS idx_qr_v2_sesi_acara
  ON public.osis_absensi_qr_sesi (acara_id)
  WHERE acara_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_qr_v2_sesi_dibuat_oleh
  ON public.osis_absensi_qr_sesi (dibuat_oleh)
  WHERE dibuat_oleh IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_qr_v2_sesi_published_by
  ON public.osis_absensi_qr_sesi (published_by)
  WHERE published_by IS NOT NULL;

ALTER TABLE public.osis_absensi_qr_sesi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.osis_absensi_qr_sesi FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.osis_absensi_qr_sesi TO service_role;

-- ================= 3. TABEL DRAFT ENTRI QR =================
CREATE TABLE IF NOT EXISTS public.osis_absensi_qr_draft (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sesi_id    bigint NOT NULL REFERENCES public.osis_absensi_qr_sesi (id) ON DELETE CASCADE,
  user_id    bigint NULL REFERENCES public.osis_users (id) ON DELETE SET NULL,
  panitia_id bigint NULL REFERENCES public.osis_absensi_panitia (id) ON DELETE CASCADE,
  nama       text NOT NULL,
  kelas      text NOT NULL DEFAULT '',
  tahun      integer NULL,
  status     text NOT NULL DEFAULT 'hadir' CHECK (status IN ('hadir', 'izin', 'sakit', 'alpha')),
  alasan     text NOT NULL DEFAULT '',
  metode     text NOT NULL DEFAULT 'scan_sesi' CHECK (metode IN ('scan_sesi', 'scan_kartu', 'manual')),
  scanned_by bigint NULL REFERENCES public.osis_users (id) ON DELETE SET NULL,
  scanned_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_v2_draft_unik
  ON public.osis_absensi_qr_draft (sesi_id, lower(btrim(nama)));

CREATE INDEX IF NOT EXISTS idx_qr_v2_draft_sesi_time
  ON public.osis_absensi_qr_draft (sesi_id, scanned_at DESC);

CREATE INDEX IF NOT EXISTS idx_qr_v2_draft_user
  ON public.osis_absensi_qr_draft (user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_qr_v2_draft_panitia
  ON public.osis_absensi_qr_draft (panitia_id)
  WHERE panitia_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_qr_v2_draft_scanned_by
  ON public.osis_absensi_qr_draft (scanned_by)
  WHERE scanned_by IS NOT NULL;

ALTER TABLE public.osis_absensi_qr_draft ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.osis_absensi_qr_draft FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.osis_absensi_qr_draft TO service_role;

-- ================= 4. HELPER INTERNAL (HMAC, AKSES, PUBLISH) =================

-- 4a) Hitung tanda tangan HMAC-SHA256 pendek (20 hex = 80 bit)
CREATE OR REPLACE FUNCTION public.qr_v2_sign(p_payload text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT left(
    encode(
      extensions.hmac(
        p_payload,
        (SELECT rahasia FROM public.osis_qr_rahasia WHERE id = 1),
        'sha256'
      ),
      'hex'
    ),
    20
  );
$function$;

-- 4b) Cek apakah operator boleh mengelola sesi QR ini
CREATE OR REPLACE FUNCTION public.qr_v2_operator_boleh(
  p_user_id bigint,
  p_angkatan_id bigint
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF p_user_id IS NULL OR p_angkatan_id IS NULL THEN
    RETURN false;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'absensi') THEN
    RETURN false;
  END IF;
  IF public.osis_boleh_angkatan(p_user_id, p_angkatan_id) THEN
    RETURN true;
  END IF;
  IF to_regprocedure('public.osis_absensi_boleh_angkatan(bigint,bigint)') IS NOT NULL THEN
    RETURN public.osis_absensi_boleh_angkatan(p_user_id, p_angkatan_id);
  END IF;
  RETURN false;
END;
$function$;

-- 4c) Cek apakah akun OSIS (user biasa) boleh ikut sesi QR rutin ini
CREATE OR REPLACE FUNCTION public.qr_v2_user_boleh_sesi(
  p_sesi_angkatan_id bigint,
  p_user_id bigint,
  p_user_ang_id bigint
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT
    p_user_ang_id IS NULL
    OR p_user_ang_id = p_sesi_angkatan_id
    OR public.osis_lintas_angkatan(p_user_id)
    OR EXISTS (
      SELECT 1
        FROM public.osis_absensi_config c
        JOIN public.angkatan au ON au.id = p_user_ang_id
       WHERE c.angkatan_id = p_sesi_angkatan_id
         AND au.tahun IS NOT NULL
         AND au.tahun = ANY(c.tahun_aktif)
    );
$function$;

-- 4d) Resolve identitas roster anggota dari osis_users.id
CREATE OR REPLACE FUNCTION public.qr_v2_resolve_identitas(
  p_user_id bigint,
  p_tahun_pref integer DEFAULT NULL,
  p_ang_pref bigint DEFAULT NULL
)
RETURNS TABLE (
  nama text,
  kelas text,
  tahun integer,
  anggota_ang_id bigint,
  di_roster boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user   public.osis_users%ROWTYPE;
  v_a      public.anggota%ROWTYPE;
  v_ketemu boolean := false;
BEGIN
  SELECT * INTO v_user FROM public.osis_users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Prioritas 1: cocok username di tabel anggota
  IF btrim(COALESCE(v_user.username, '')) <> '' THEN
    SELECT * INTO v_a
      FROM public.anggota a
     WHERE btrim(COALESCE(a.username, '')) <> ''
       AND lower(btrim(a.username)) = lower(btrim(v_user.username))
     ORDER BY
       (p_tahun_pref IS NOT NULL AND a.tahun = p_tahun_pref) DESC,
       (p_ang_pref IS NOT NULL AND a.angkatan_id = p_ang_pref) DESC,
       (v_user.angkatan_id IS NOT NULL AND a.angkatan_id = v_user.angkatan_id) DESC,
       a.tahun DESC NULLS LAST,
       a.id DESC
     LIMIT 1;
    v_ketemu := FOUND;
  END IF;

  -- Prioritas 2: cocok nama persis di tabel anggota
  IF NOT v_ketemu AND btrim(COALESCE(v_user.nama, '')) <> '' THEN
    SELECT * INTO v_a
      FROM public.anggota a
     WHERE lower(btrim(a.nama)) = lower(btrim(v_user.nama))
     ORDER BY
       (p_tahun_pref IS NOT NULL AND a.tahun = p_tahun_pref) DESC,
       (p_ang_pref IS NOT NULL AND a.angkatan_id = p_ang_pref) DESC,
       (v_user.angkatan_id IS NOT NULL AND a.angkatan_id = v_user.angkatan_id) DESC,
       a.tahun DESC NULLS LAST,
       a.id DESC
     LIMIT 1;
    v_ketemu := FOUND;
  END IF;

  IF v_ketemu THEN
    nama := left(btrim(COALESCE(v_a.nama, v_user.nama, '')), 80);
    kelas := btrim(COALESCE(v_a.kelas, ''));
    tahun := v_a.tahun;
    anggota_ang_id := v_a.angkatan_id;
    di_roster := true;
    RETURN NEXT;
    RETURN;
  END IF;

  nama := left(btrim(COALESCE(v_user.nama, v_user.full_name, v_user.username, '')), 80);
  kelas := '';
  tahun := NULL;
  anggota_ang_id := v_user.angkatan_id;
  di_roster := false;
  RETURN NEXT;
END;
$function$;

-- 4e) Publish 1 sesi draft -> masuk ke osis_absensi / osis_absensi_panitia (idempoten, row-locked)
CREATE OR REPLACE FUNCTION public.qr_v2_publish_internal(
  p_sesi_id bigint,
  p_actor_id bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sesi       public.osis_absensi_qr_sesi%ROWTYPE;
  v_draft      RECORD;
  v_ang_roster bigint;
  v_row_ang    bigint;
  v_actor      bigint;
  v_inserted   integer;
  v_hadir      integer := 0;
  v_izin       integer := 0;
  v_sakit      integer := 0;
  v_alpha      integer := 0;
  v_alpha_auto integer := 0;
  v_dilewati   integer := 0;
  v_ringkasan  jsonb;
  v_roster_rec RECORD;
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

  IF v_sesi.target = 'rutin' THEN
    -- Tentukan angkatan target sesuai tahun_roster (fallback angkatan sesi)
    v_ang_roster := v_sesi.angkatan_id;
    IF v_sesi.tahun_roster IS NOT NULL THEN
      SELECT a.id INTO v_ang_roster
        FROM public.angkatan a
       WHERE a.tahun = v_sesi.tahun_roster
       LIMIT 1;
      v_ang_roster := COALESCE(v_ang_roster, v_sesi.angkatan_id);
    END IF;

    -- Masukkan semua baris draft ke osis_absensi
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

    -- Jika toggle auto_alpha aktif: sisa roster yang belum tercatat -> Alpha
    IF v_sesi.auto_alpha THEN
      FOR v_roster_rec IN
        SELECT DISTINCT ON (lower(btrim(a.nama)))
               left(btrim(a.nama), 80) AS nama_clean,
               a.tahun AS th,
               a.angkatan_id AS ang_id
          FROM public.anggota a
         WHERE btrim(COALESCE(a.nama, '')) <> ''
           AND (
             (v_sesi.tahun_roster IS NOT NULL AND a.tahun = v_sesi.tahun_roster)
             OR (v_sesi.tahun_roster IS NULL AND a.angkatan_id = v_sesi.angkatan_id)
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

        -- Lewati jika nama ini sudah tercatat di angkatan sesi / angkatan target pada tanggal yang sama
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

        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_inserted > 0 THEN
          v_alpha_auto := v_alpha_auto + 1;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_sesi.target = 'panitia' AND v_sesi.acara_id IS NOT NULL THEN
    -- Update status panitia berdasarkan draft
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

    -- Jika toggle auto_alpha aktif: panitia yang masih 'belum' -> 'alpha'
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

-- 4f) Auto-publish semua sesi draft yang sudah jatuh tempo (dipanggil cron & RPC)
CREATE OR REPLACE FUNCTION public.qr_absen_auto_publish()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_id  bigint;
  v_cnt integer := 0;
BEGIN
  FOR v_id IN
    SELECT id
      FROM public.osis_absensi_qr_sesi
     WHERE status = 'draft'
       AND publish_at <= now()
     ORDER BY publish_at ASC
       FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM public.qr_v2_publish_internal(v_id, NULL);
    v_cnt := v_cnt + 1;
  END LOOP;
  RETURN v_cnt;
END;
$function$;

-- ================= 5. RPC PUBLIK UNTUK AUTHENTICATED OSIS =================

-- 5a) Ambil daftar sesi QR aktif & riwayat terbaru (sekalian auto-publish yang jatuh tempo)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_list(
  p_user_id     bigint,
  p_target      text DEFAULT 'rutin',
  p_angkatan_id bigint DEFAULT NULL,
  p_acara_id    bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang       bigint;
  v_is_op     boolean := false;
  v_auto_cnt  integer := 0;
  v_user_ang  bigint;
  v_ident     RECORD;
  v_sesi_arr  jsonb := '[]'::jsonb;
  v_s         RECORD;
  v_draft_arr jsonb;
  v_saya_st   text;
  v_total_d   integer;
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

  p_target := lower(btrim(COALESCE(p_target, 'rutin')));
  IF p_target NOT IN ('rutin', 'panitia') THEN
    p_target := 'rutin';
  END IF;

  -- Lapis instan: publish semua draft yang sudah sampai waktunya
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
     WHERE s.target = p_target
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
     ORDER BY (s.status = 'draft') DESC, s.publish_at ASC, s.id DESC
     LIMIT 12
  LOOP
    -- Cek apakah user login ini sudah masuk draft sesi ini
    SELECT d.status INTO v_saya_st
      FROM public.osis_absensi_qr_draft d
     WHERE d.sesi_id = v_s.id
       AND (
         d.user_id = p_user_id
         OR (v_ident.nama IS NOT NULL AND lower(btrim(d.nama)) = lower(btrim(v_ident.nama)))
       )
     LIMIT 1;

    IF v_is_op AND public.qr_v2_operator_boleh(p_user_id, v_s.angkatan_id) THEN
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', d.id,
            'nama', d.nama,
            'kelas', d.kelas,
            'tahun', d.tahun,
            'status', d.status,
            'alasan', d.alasan,
            'metode', d.metode,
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
      'jumlah', v_total_d,
      'jumlah_hadir', COALESCE(v_s.jml_hadir, 0),
      'panitia_total', COALESCE(v_s.jml_panitia_total, 0),
      'saya_status', v_saya_st,
      'draft', v_draft_arr
    );
  END LOOP;

  RETURN jsonb_build_object(
    'status', 'OK',
    'server_now', now(),
    'is_operator', v_is_op,
    'auto_published', v_auto_cnt,
    'sesi', v_sesi_arr
  );
END;
$function$;

-- 5b) Buat sesi QR draft baru (operator)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_buat(
  p_user_id     bigint,
  p_target      text,
  p_tanggal     date,
  p_kegiatan    text DEFAULT '',
  p_publish_at  timestamptz DEFAULT NULL,
  p_auto_alpha  boolean DEFAULT false,
  p_tahun_roster integer DEFAULT NULL,
  p_acara_id    bigint DEFAULT NULL,
  p_angkatan_id bigint DEFAULT NULL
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
  IF p_target NOT IN ('rutin', 'panitia') THEN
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

  SELECT COALESCE(NULLIF(btrim(nama), ''), username, '') INTO v_peng
    FROM public.osis_users
   WHERE id = p_user_id;

  INSERT INTO public.osis_absensi_qr_sesi (
    target, angkatan_id, tahun_roster, acara_id, tanggal, kegiatan,
    auto_alpha, publish_at, status, dibuat_oleh, pengunggah
  ) VALUES (
    p_target, v_ang, p_tahun_roster, p_acara_id, v_tgl, v_keg,
    COALESCE(p_auto_alpha, false), v_pub, 'draft', p_user_id, COALESCE(v_peng, '')
  )
  RETURNING * INTO v_sesi;

  RETURN jsonb_build_object(
    'status', 'OK',
    'sesi_id', v_sesi.id,
    'publish_at', v_sesi.publish_at,
    'server_now', now()
  );
END;
$function$;

-- 5c) Ubah jadwal publish / toggle auto_alpha / nama kegiatan sesi draft (operator)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_ubah(
  p_user_id    bigint,
  p_sesi_id    bigint,
  p_publish_at timestamptz DEFAULT NULL,
  p_auto_alpha boolean DEFAULT NULL,
  p_kegiatan   text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sesi public.osis_absensi_qr_sesi%ROWTYPE;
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

  IF p_publish_at IS NOT NULL THEN
    IF p_publish_at <= now() + interval '30 seconds' THEN
      RETURN jsonb_build_object('status', 'ERR_WAKTU_LEWAT');
    END IF;
    IF p_publish_at > now() + interval '48 hours' THEN
      RETURN jsonb_build_object('status', 'ERR_WAKTU_LAMA');
    END IF;
  END IF;

  UPDATE public.osis_absensi_qr_sesi
     SET publish_at = COALESCE(p_publish_at, publish_at),
         auto_alpha = COALESCE(p_auto_alpha, auto_alpha),
         kegiatan   = CASE WHEN p_kegiatan IS NOT NULL THEN left(btrim(p_kegiatan), 120) ELSE kegiatan END,
         updated_at = now()
   WHERE id = p_sesi_id;

  RETURN jsonb_build_object(
    'status', 'OK',
    'server_now', now()
  );
END;
$function$;

-- 5d) Ambil token QR dinamis Mode 1 (ganti tiap 20 detik, operator)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_token(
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
  v_slot bigint;
  v_sisa integer;
  v_pay  text;
  v_sig  text;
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

  IF v_sesi.status = 'draft' AND v_sesi.publish_at <= now() THEN
    PERFORM public.qr_v2_publish_internal(v_sesi.id, NULL);
    RETURN jsonb_build_object('status', 'ERR_SESI_PUBLISHED', 'server_now', now());
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP', 'server_now', now());
  END IF;

  v_slot := floor(extract(epoch FROM now()) / 20)::bigint;
  v_sisa := GREATEST(1, 20 - (floor(extract(epoch FROM now()))::bigint % 20))::integer;
  v_pay  := 'QR1|S|' || v_sesi.id::text || '|' || v_slot::text;
  v_sig  := public.qr_v2_sign(v_pay);

  RETURN jsonb_build_object(
    'status', 'OK',
    'token', v_pay || '|' || v_sig,
    'slot', v_slot,
    'sisa_detik', v_sisa,
    'publish_at', v_sesi.publish_at,
    'server_now', now()
  );
END;
$function$;

-- 5e) Publish sesi draft sekarang oleh operator (lebih awal dari jadwal)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_publish(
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

  RETURN public.qr_v2_publish_internal(p_sesi_id, p_user_id);
END;
$function$;

-- 5f) Batalkan / hapus sesi draft (tidak masuk ke list absen)
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_batal(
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

  DELETE FROM public.osis_absensi_qr_sesi WHERE id = p_sesi_id;
  RETURN jsonb_build_object('status', 'OK');
END;
$function$;

-- 5g) Operator tambah/ubah manual status 1 orang di dalam draft (hadir / izin / sakit / alpha)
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
  v_sesi public.osis_absensi_qr_sesi%ROWTYPE;
  v_pan  public.osis_absensi_panitia%ROWTYPE;
  v_nama text;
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
    p_panitia_id := v_pan.id;
    p_tahun := COALESCE(p_tahun, v_pan.tahun);
  ELSE
    p_panitia_id := NULL;
    p_tahun := COALESCE(p_tahun, v_sesi.tahun_roster);
  END IF;

  INSERT INTO public.osis_absensi_qr_draft (
    sesi_id, panitia_id, nama, tahun, status, alasan, metode, scanned_by, scanned_at
  ) VALUES (
    p_sesi_id, p_panitia_id, v_nama, p_tahun, p_status,
    left(btrim(COALESCE(p_alasan, '')), 200), 'manual', p_user_id, now()
  )
  ON CONFLICT (sesi_id, lower(btrim(nama))) DO UPDATE SET
    status     = EXCLUDED.status,
    alasan     = EXCLUDED.alasan,
    panitia_id = COALESCE(EXCLUDED.panitia_id, osis_absensi_qr_draft.panitia_id),
    tahun      = COALESCE(EXCLUDED.tahun, osis_absensi_qr_draft.tahun),
    scanned_by = p_user_id;

  RETURN jsonb_build_object('status', 'OK', 'nama', v_nama);
END;
$function$;

-- 5h) Operator hapus 1 orang dari draft (batal / salah scan)
CREATE OR REPLACE FUNCTION public.qr_absen_draft_hapus(
  p_user_id  bigint,
  p_draft_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_draft public.osis_absensi_qr_draft%ROWTYPE;
  v_sesi  public.osis_absensi_qr_sesi%ROWTYPE;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_draft FROM public.osis_absensi_qr_draft WHERE id = p_draft_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  SELECT * INTO v_sesi FROM public.osis_absensi_qr_sesi WHERE id = v_draft.sesi_id;
  IF NOT FOUND OR NOT public.qr_v2_operator_boleh(p_user_id, v_sesi.angkatan_id) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AKSES');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;

  DELETE FROM public.osis_absensi_qr_draft WHERE id = p_draft_id;
  RETURN jsonb_build_object('status', 'OK');
END;
$function$;

-- 5i) Mode 2 (Sisi User): ambil token Kartu QR pribadi dinamis (ganti tiap 20 detik, stateless!)
CREATE OR REPLACE FUNCTION public.qr_absen_kartu_token()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid   bigint;
  v_ident RECORD;
  v_slot  bigint;
  v_sisa  integer;
  v_pay   text;
  v_sig   text;
BEGIN
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('status', 'ERR_BUKAN_OSIS');
  END IF;

  SELECT * INTO v_ident FROM public.qr_v2_resolve_identitas(v_uid, NULL, NULL) LIMIT 1;
  IF v_ident.nama IS NULL OR btrim(v_ident.nama) = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
  END IF;

  v_slot := floor(extract(epoch FROM now()) / 20)::bigint;
  v_sisa := GREATEST(1, 20 - (floor(extract(epoch FROM now()))::bigint % 20))::integer;
  v_pay  := 'QR1|U|' || v_uid::text || '|' || v_slot::text;
  v_sig  := public.qr_v2_sign(v_pay);

  RETURN jsonb_build_object(
    'status', 'OK',
    'token', v_pay || '|' || v_sig,
    'nama', v_ident.nama,
    'kelas', COALESCE(v_ident.kelas, ''),
    'tahun', v_ident.tahun,
    'di_roster', COALESCE(v_ident.di_roster, false),
    'sisa_detik', v_sisa,
    'server_now', now()
  );
END;
$function$;

-- 5j) Mode 1 (Sisi User): user scan QR dinamis operator -> masuk ke draft sesi
CREATE OR REPLACE FUNCTION public.qr_absen_scan_sesi(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid       bigint;
  v_user      public.osis_users%ROWTYPE;
  v_raw       text := btrim(COALESCE(p_token, ''));
  v_prefix    text;
  v_jenis     text;
  v_sesi_id   bigint;
  v_slot      bigint;
  v_sig       text;
  v_pay       text;
  v_curr_slot bigint;
  v_sesi      public.osis_absensi_qr_sesi%ROWTYPE;
  v_ident     RECORD;
  v_pan       public.osis_absensi_panitia%ROWTYPE;
  v_existing  public.osis_absensi_qr_draft%ROWTYPE;
  v_nama      text;
  v_kelas     text := '';
  v_tahun     integer;
  v_pan_id    bigint := NULL;
BEGIN
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('status', 'ERR_BUKAN_OSIS');
  END IF;
  SELECT * INTO v_user FROM public.osis_users WHERE id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NO_LOGIN');
  END IF;

  -- Format wajib: QR1|S|<sesi_id>|<slot>|<sig>
  v_prefix := split_part(v_raw, '|', 1);
  v_jenis  := split_part(v_raw, '|', 2);
  v_sig    := split_part(v_raw, '|', 5);
  IF v_prefix <> 'QR1' OR v_jenis <> 'S' OR v_sig = '' OR split_part(v_raw, '|', 6) <> '' THEN
    IF v_prefix = 'QR1' AND v_jenis = 'U' THEN
      RETURN jsonb_build_object('status', 'ERR_BUKAN_QR_SESI');
    END IF;
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  BEGIN
    v_sesi_id := split_part(v_raw, '|', 3)::bigint;
    v_slot    := split_part(v_raw, '|', 4)::bigint;
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END;

  v_pay := 'QR1|S|' || v_sesi_id::text || '|' || v_slot::text;
  IF v_sig IS DISTINCT FROM public.qr_v2_sign(v_pay) THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  -- Verifikasi time-slot 20 detik (terima slot sekarang & 1 slot sebelumnya)
  v_curr_slot := floor(extract(epoch FROM now()) / 20)::bigint;
  IF v_slot < v_curr_slot - 1 OR v_slot > v_curr_slot + 1 THEN
    RETURN jsonb_build_object('status', 'ERR_KEDALUWARSA');
  END IF;

  SELECT * INTO v_sesi FROM public.osis_absensi_qr_sesi WHERE id = v_sesi_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_SESI');
  END IF;
  IF v_sesi.status = 'draft' AND v_sesi.publish_at <= now() THEN
    PERFORM public.qr_v2_publish_internal(v_sesi.id, NULL);
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
  END IF;
  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object('status', 'ERR_SESI_TUTUP');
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

  IF v_sesi.target = 'panitia' THEN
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
      RETURN jsonb_build_object('status', 'ERR_BUKAN_PANITIA');
    END IF;
    v_nama   := v_pan.nama;
    v_tahun  := v_pan.tahun;
    v_pan_id := v_pan.id;
  ELSE
    IF NOT public.qr_v2_user_boleh_sesi(v_sesi.angkatan_id, v_user.id, v_user.angkatan_id) THEN
      RETURN jsonb_build_object('status', 'ERR_BEDA_ANGKATAN');
    END IF;
    IF v_sesi.tahun_roster IS NOT NULL AND v_tahun IS NOT NULL AND v_tahun <> v_sesi.tahun_roster THEN
      RETURN jsonb_build_object('status', 'ERR_BEDA_PERIODE', 'tahun_sesi', v_sesi.tahun_roster);
    END IF;
  END IF;

  -- Cek apakah sudah ada di draft sesi ini
  SELECT * INTO v_existing
    FROM public.osis_absensi_qr_draft
   WHERE sesi_id = v_sesi.id
     AND lower(btrim(nama)) = lower(v_nama)
   LIMIT 1;

  IF FOUND THEN
    IF v_existing.status = 'hadir' THEN
      RETURN jsonb_build_object(
        'status', 'OK_SUDAH',
        'nama', v_nama,
        'kegiatan', v_sesi.kegiatan,
        'tanggal', v_sesi.tanggal,
        'publish_at', v_sesi.publish_at,
        'target', v_sesi.target
      );
    END IF;
    RETURN jsonb_build_object(
      'status', 'ERR_BENTROK_DRAFT',
      'nama', v_nama,
      'draft_status', v_existing.status
    );
  END IF;

  INSERT INTO public.osis_absensi_qr_draft (
    sesi_id, user_id, panitia_id, nama, kelas, tahun, status, alasan, metode, scanned_by, scanned_at
  ) VALUES (
    v_sesi.id, v_user.id, v_pan_id, v_nama, v_kelas, v_tahun, 'hadir', '', 'scan_sesi', v_user.id, now()
  );

  RETURN jsonb_build_object(
    'status', 'OK',
    'nama', v_nama,
    'kelas', v_kelas,
    'kegiatan', v_sesi.kegiatan,
    'tanggal', v_sesi.tanggal,
    'publish_at', v_sesi.publish_at,
    'target', v_sesi.target,
    'jam', now()
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object(
    'status', 'OK_SUDAH',
    'nama', v_nama,
    'kegiatan', v_sesi.kegiatan,
    'tanggal', v_sesi.tanggal,
    'publish_at', v_sesi.publish_at,
    'target', v_sesi.target
  );
END;
$function$;

-- 5k) Mode 2 (Sisi Operator): operator scan Kartu QR dinamis user -> masuk ke draft sesi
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
  v_slot      bigint;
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

  -- Format wajib: QR1|U|<user_id>|<slot>|<sig>
  v_prefix := split_part(v_raw, '|', 1);
  v_jenis  := split_part(v_raw, '|', 2);
  v_sig    := split_part(v_raw, '|', 5);
  IF v_prefix <> 'QR1' OR v_jenis <> 'U' OR v_sig = '' OR split_part(v_raw, '|', 6) <> '' THEN
    IF v_prefix = 'QR1' AND v_jenis = 'S' THEN
      RETURN jsonb_build_object('status', 'ERR_BUKAN_KARTU');
    END IF;
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  BEGIN
    v_siswa_id := split_part(v_raw, '|', 3)::bigint;
    v_slot     := split_part(v_raw, '|', 4)::bigint;
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END;

  v_pay := 'QR1|U|' || v_siswa_id::text || '|' || v_slot::text;
  IF v_sig IS DISTINCT FROM public.qr_v2_sign(v_pay) THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
  END IF;

  v_curr_slot := floor(extract(epoch FROM now()) / 20)::bigint;
  IF v_slot < v_curr_slot - 1 OR v_slot > v_curr_slot + 1 THEN
    RETURN jsonb_build_object('status', 'ERR_KEDALUWARSA');
  END IF;

  SELECT * INTO v_siswa FROM public.osis_users WHERE id = v_siswa_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_TOKEN');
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
    sesi_id, user_id, panitia_id, nama, kelas, tahun, status, alasan, metode, scanned_by, scanned_at
  ) VALUES (
    v_sesi.id, v_siswa.id, v_pan_id, v_nama, v_kelas, v_tahun, 'hadir', '', 'scan_kartu', p_user_id, now()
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

-- ================= 6. REVOKE & GRANT FUNGSI =================
-- Helper internal: hanya service_role (tidak bisa dipanggil langsung dari client)
REVOKE ALL ON FUNCTION public.qr_v2_sign(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qr_v2_operator_boleh(bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qr_v2_user_boleh_sesi(bigint, bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qr_v2_resolve_identitas(bigint, integer, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qr_v2_publish_internal(bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qr_absen_auto_publish() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.qr_absen_auto_publish() TO service_role;

-- RPC aplikasi: hanya authenticated & service_role
REVOKE ALL ON FUNCTION public.qr_absen_sesi_list(bigint, text, bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_sesi_buat(bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_sesi_ubah(bigint, bigint, timestamptz, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_sesi_token(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_sesi_publish(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_sesi_batal(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_draft_set(bigint, bigint, text, text, text, bigint, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_draft_hapus(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_kartu_token() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_scan_sesi(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.qr_absen_scan_kartu(bigint, bigint, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_list(bigint, text, bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_buat(bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_ubah(bigint, bigint, timestamptz, boolean, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_token(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_publish(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_batal(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_draft_set(bigint, bigint, text, text, text, bigint, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_draft_hapus(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_kartu_token() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_scan_sesi(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qr_absen_scan_kartu(bigint, bigint, text) TO authenticated, service_role;

-- ================= 7. JADWAL PG_CRON AUTO-PUBLISH (TIAP 1 MENIT, OPSIONAL AMAN) =================
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
  PERFORM cron.unschedule(jobid)
     FROM cron.job
    WHERE jobname = 'osis-absen-qr-auto-publish';
  PERFORM cron.schedule(
    'osis-absen-qr-auto-publish',
    '* * * * *',
    $cron$SELECT public.qr_absen_auto_publish();$cron$
  );
EXCEPTION WHEN OTHERS THEN
  -- Kalau pg_cron belum diizinkan di lingkungan tertentu, auto-publish tetap jalan via RPC sesi_list.
  NULL;
END $$;

COMMIT;
