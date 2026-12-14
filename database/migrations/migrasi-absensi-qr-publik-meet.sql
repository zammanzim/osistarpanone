-- =========================================================================
-- Migrasi: Absensi QR Hybrid / Google Meet (Publik Tanpa Login + PIN Opsional)
-- - Tambah allow_publik, kode_publik, pin_publik di public.osis_absensi_qr_sesi
-- - Tambah device_id, angkatan_label & metode 'link_publik' di public.osis_absensi_qr_draft
-- - Update qr_absen_sesi_buat & qr_absen_sesi_list
-- - Tambah RPC qr_absen_sesi_publik_atur (operator), qr_absen_publik_info &
--   qr_absen_publik_submit (anon + authenticated, hanya aktif selama status='draft')
-- =========================================================================

ALTER TABLE public.osis_absensi_qr_sesi
  ADD COLUMN IF NOT EXISTS allow_publik boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS kode_publik text,
  ADD COLUMN IF NOT EXISTS pin_publik text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_v2_sesi_kode_publik
  ON public.osis_absensi_qr_sesi (upper(kode_publik))
  WHERE kode_publik IS NOT NULL;

ALTER TABLE public.osis_absensi_qr_draft
  ADD COLUMN IF NOT EXISTS device_id text,
  ADD COLUMN IF NOT EXISTS angkatan_label text NOT NULL DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_v2_draft_sesi_device
  ON public.osis_absensi_qr_draft (sesi_id, device_id)
  WHERE device_id IS NOT NULL AND btrim(device_id) <> '';

ALTER TABLE public.osis_absensi_qr_draft
  DROP CONSTRAINT IF EXISTS osis_absensi_qr_draft_metode_check;

ALTER TABLE public.osis_absensi_qr_draft
  ADD CONSTRAINT osis_absensi_qr_draft_metode_check
  CHECK (metode = ANY (ARRAY['scan_sesi'::text, 'scan_kartu'::text, 'manual'::text, 'link_publik'::text]));

-- Helper pembuat kode pendek unik (tanpa huruf rancu 0/O/1/I/L), mis. RPT-7K4M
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
    v_code := 'RPT-';
    FOR v_i IN 1..4 LOOP
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    END LOOP;
    IF NOT EXISTS (
      SELECT 1 FROM public.osis_absensi_qr_sesi WHERE upper(kode_publik) = v_code
    ) THEN
      RETURN v_code;
    END IF;
  END LOOP;
  RETURN 'RPT-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_v2_gen_kode_publik() FROM PUBLIC;

-- Update qr_absen_sesi_buat (hapus overload 9 arg agar tidak ambigu di PostgREST)
DROP FUNCTION IF EXISTS public.qr_absen_sesi_buat(
  bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint
);

CREATE OR REPLACE FUNCTION public.qr_absen_sesi_buat(
  p_user_id bigint,
  p_target text,
  p_tanggal date,
  p_kegiatan text DEFAULT ''::text,
  p_publish_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_auto_alpha boolean DEFAULT false,
  p_tahun_roster integer DEFAULT NULL::integer,
  p_acara_id bigint DEFAULT NULL::bigint,
  p_angkatan_id bigint DEFAULT NULL::bigint,
  p_allow_publik boolean DEFAULT false,
  p_pin_publik text DEFAULT NULL::text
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
  v_kode     text := NULL;
  v_pin      text := NULL;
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

  IF v_allow THEN
    v_kode := public.qr_v2_gen_kode_publik();
    v_pin := NULLIF(left(upper(regexp_replace(COALESCE(p_pin_publik, ''), '[^A-Za-z0-9]', '', 'g')), 8), '');
  END IF;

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
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_buat(
  bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint, boolean, text
) TO authenticated, service_role;

-- Update qr_absen_sesi_list agar menyertakan allow_publik, kode_publik, pin_publik (khusus operator) & angkatan_label
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_list(
  p_user_id bigint,
  p_target text DEFAULT 'rutin'::text,
  p_angkatan_id bigint DEFAULT NULL::bigint,
  p_acara_id bigint DEFAULT NULL::bigint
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
  IF p_target NOT IN ('rutin', 'panitia', 'kegiatan') THEN
    p_target := 'rutin';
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
      'kode_publik', v_s.kode_publik,
      'pin_publik', CASE WHEN v_op_sesi THEN v_s.pin_publik ELSE NULL END,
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

-- RPC operator: aktifkan/matikan Mode Meet & ubah PIN pada sesi draft yang sedang berjalan
CREATE OR REPLACE FUNCTION public.qr_absen_sesi_publik_atur(
  p_user_id bigint,
  p_sesi_id bigint,
  p_allow_publik boolean,
  p_pin_publik text DEFAULT NULL::text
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
  IF COALESCE(p_allow_publik, false) AND (v_kode IS NULL OR btrim(v_kode) = '') THEN
    v_kode := public.qr_v2_gen_kode_publik();
  END IF;

  IF COALESCE(p_allow_publik, false) THEN
    v_pin := NULLIF(left(upper(regexp_replace(COALESCE(p_pin_publik, ''), '[^A-Za-z0-9]', '', 'g')), 8), '');
  ELSE
    v_pin := NULL;
  END IF;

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

REVOKE ALL ON FUNCTION public.qr_absen_sesi_publik_atur(bigint, bigint, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_publik_atur(bigint, bigint, boolean, text) TO authenticated, service_role;

-- RPC publik (anon + authenticated): muat detail sesi aktif & daftar nama Jilid 3/4/5
CREATE OR REPLACE FUNCTION public.qr_absen_publik_info(
  p_kode text,
  p_device_id text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kode      text := upper(btrim(COALESCE(p_kode, '')));
  v_dev       text := left(btrim(COALESCE(p_device_id, '')), 120);
  v_sesi      public.osis_absensi_qr_sesi%ROWTYPE;
  v_acara_nm  text := '';
  v_jml       integer := 0;
  v_jml_hdr   integer := 0;
  v_uid       bigint;
  v_me        jsonb := NULL;
  v_my_draft  jsonb := NULL;
  v_ang_arr   jsonb := '[]'::jsonb;
  v_ros_arr   jsonb := '[]'::jsonb;
  v_u         RECORD;
  v_u_ang_nm  text;
  v_u_ang_th  integer;
  v_u_kelas   text;
  v_u_draft   RECORD;
  v_dev_draft RECORD;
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

  IF NOT COALESCE(v_sesi.allow_publik, false) THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_PUBLIC');
  END IF;

  IF v_sesi.acara_id IS NOT NULL THEN
    SELECT COALESCE(nama_acara, '') INTO v_acara_nm
      FROM public.osis_absensi_acara WHERE id = v_sesi.acara_id;
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE status = 'hadir')::integer
    INTO v_jml, v_jml_hdr
    FROM public.osis_absensi_qr_draft
   WHERE sesi_id = v_sesi.id;

  IF v_sesi.status <> 'draft' THEN
    RETURN jsonb_build_object(
      'status', 'CLOSED',
      'closed_reason', v_sesi.status,
      'server_now', now(),
      'sesi', jsonb_build_object(
        'id', v_sesi.id,
        'kode_publik', v_sesi.kode_publik,
        'target', v_sesi.target,
        'kegiatan', v_sesi.kegiatan,
        'nama_acara', v_acara_nm,
        'tanggal', v_sesi.tanggal,
        'published_at', v_sesi.published_at,
        'jumlah', v_jml,
        'jumlah_hadir', v_jml_hdr
      )
    );
  END IF;

  -- Cek apakah perangkat ini sudah absen di sesi ini
  IF v_dev <> '' THEN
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

  -- Cek apakah user sedang login sebagai pengurus OSIS
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NOT NULL THEN
    SELECT u.id, u.nama, u.username, u.jabatan, u.angkatan_id, u.angkatan
      INTO v_u
      FROM public.osis_users u
     WHERE u.id = v_uid;
    IF FOUND THEN
      SELECT a.nama, a.tahun INTO v_u_ang_nm, v_u_ang_th
        FROM public.angkatan a WHERE a.id = v_u.angkatan_id;
      SELECT g.kelas INTO v_u_kelas
        FROM public.anggota g
       WHERE lower(btrim(g.nama)) = lower(btrim(COALESCE(v_u.nama, '')))
         AND (v_u.angkatan_id IS NULL OR g.angkatan_id = v_u.angkatan_id)
       ORDER BY g.id DESC
       LIMIT 1;

      SELECT d.nama, d.kelas, d.tahun, d.angkatan_label, d.status, d.alasan, d.scanned_at
        INTO v_u_draft
        FROM public.osis_absensi_qr_draft d
       WHERE d.sesi_id = v_sesi.id
         AND (
           d.user_id = v_u.id
           OR lower(btrim(d.nama)) = lower(btrim(COALESCE(v_u.nama, '')))
         )
       LIMIT 1;

      IF FOUND AND v_my_draft IS NULL THEN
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
        'nama', COALESCE(NULLIF(btrim(v_u.nama), ''), v_u.username),
        'jabatan', COALESCE(v_u.jabatan, ''),
        'kelas', COALESCE(v_u_kelas, ''),
        'angkatan_id', v_u.angkatan_id,
        'angkatan_nama', COALESCE(NULLIF(v_u_ang_nm, ''), NULLIF(v_u.angkatan, ''), ''),
        'tahun', v_u_ang_th
      );
    END IF;
  END IF;

  -- Daftar angkatan aktif (Jilid 3, 4, 5, dst)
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

  -- Roster nama dari public.anggota (khusus angkatan aktif) atau panitia jika target = 'panitia'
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
       ORDER BY g.angkatan_id, lower(btrim(g.nama)), g.id DESC
    ) x;
  END IF;

  RETURN jsonb_build_object(
    'status', 'OK',
    'server_now', now(),
    'sesi', jsonb_build_object(
      'id', v_sesi.id,
      'kode_publik', v_sesi.kode_publik,
      'target', v_sesi.target,
      'angkatan_id', v_sesi.angkatan_id,
      'kegiatan', v_sesi.kegiatan,
      'nama_acara', v_acara_nm,
      'tanggal', v_sesi.tanggal,
      'publish_at', v_sesi.publish_at,
      'butuh_pin', (v_sesi.pin_publik IS NOT NULL AND btrim(v_sesi.pin_publik) <> ''),
      'jumlah', v_jml,
      'jumlah_hadir', v_jml_hdr
    ),
    'angkatan', v_ang_arr,
    'roster', v_ros_arr,
    'me', v_me,
    'my_draft', v_my_draft
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_publik_info(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_absen_publik_info(text, text) TO anon, authenticated, service_role;

-- RPC publik (anon + authenticated): kirim kehadiran dari link Meet / QR publik
CREATE OR REPLACE FUNCTION public.qr_absen_publik_submit(
  p_kode text,
  p_nama text,
  p_kelas text DEFAULT ''::text,
  p_tahun integer DEFAULT NULL::integer,
  p_angkatan_label text DEFAULT ''::text,
  p_status text DEFAULT 'hadir'::text,
  p_alasan text DEFAULT ''::text,
  p_pin text DEFAULT ''::text,
  p_device_id text DEFAULT ''::text,
  p_panitia_id bigint DEFAULT NULL::bigint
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
  v_uid       bigint;
  v_sesi      public.osis_absensi_qr_sesi%ROWTYPE;
  v_existing  RECORD;
  v_inserted  public.osis_absensi_qr_draft%ROWTYPE;
BEGIN
  IF v_kode = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF length(v_nama) < 2 THEN
    RETURN jsonb_build_object('status', 'ERR_NO_NAMA');
  END IF;
  IF v_status NOT IN ('hadir', 'izin') THEN
    v_status := 'hadir';
  END IF;

  SELECT * INTO v_sesi
    FROM public.osis_absensi_qr_sesi
   WHERE upper(kode_publik) = v_kode
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT COALESCE(v_sesi.allow_publik, false) THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_PUBLIC');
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

  -- Validasi PIN rapat bila diaktifkan operator
  IF v_sesi.pin_publik IS NOT NULL AND btrim(v_sesi.pin_publik) <> '' THEN
    IF v_pin_in <> upper(btrim(v_sesi.pin_publik)) THEN
      RETURN jsonb_build_object('status', 'ERR_PIN_SALAH');
    END IF;
  END IF;

  -- Anti-spam: 1 perangkat = 1 absen per sesi publik
  IF v_dev <> '' THEN
    SELECT nama, status, angkatan_label, scanned_at
      INTO v_existing
      FROM public.osis_absensi_qr_draft
     WHERE sesi_id = v_sesi.id AND device_id = v_dev
     LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'status', 'OK_DEVICE_SUDAH',
        'nama', v_existing.nama,
        'status_absen', v_existing.status,
        'angkatan_label', COALESCE(v_existing.angkatan_label, ''),
        'scanned_at', v_existing.scanned_at
      );
    END IF;
  END IF;

  -- Cek duplikat nama di sesi yang sama
  SELECT nama, status, angkatan_label, scanned_at
    INTO v_existing
    FROM public.osis_absensi_qr_draft
   WHERE sesi_id = v_sesi.id AND lower(btrim(nama)) = lower(v_nama)
   LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'OK_SUDAH',
      'nama', v_existing.nama,
      'status_absen', v_existing.status,
      'angkatan_label', COALESCE(v_existing.angkatan_label, ''),
      'scanned_at', v_existing.scanned_at
    );
  END IF;

  -- Resolusi tahun dari angkatan_label jika belum diisi (biar publish otomatis masuk ke angkatan tepat)
  IF v_tahun IS NULL AND v_ang_lbl <> '' THEN
    SELECT a.tahun INTO v_tahun
      FROM public.angkatan a
     WHERE lower(btrim(a.nama)) = lower(v_ang_lbl)
     LIMIT 1;
  END IF;

  -- Jika user sedang login OSIS, tautkan user_id
  v_uid := public.osis_id_dari_auth();

  INSERT INTO public.osis_absensi_qr_draft (
    sesi_id, user_id, panitia_id, nama, kelas, tahun, angkatan_label,
    status, alasan, metode, scanned_by, device_id
  ) VALUES (
    v_sesi.id, v_uid, p_panitia_id, v_nama, v_kelas, v_tahun, v_ang_lbl,
    v_status, v_alasan, 'link_publik', v_uid, NULLIF(v_dev, '')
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
END;
$function$;

REVOKE ALL ON FUNCTION public.qr_absen_publik_submit(
  text, text, text, integer, text, text, text, text, text, bigint
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_absen_publik_submit(
  text, text, text, integer, text, text, text, text, text, bigint
) TO anon, authenticated, service_role;
