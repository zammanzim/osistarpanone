-- ============================================================================
-- MIGRASI: RPC MENU POPULER (public.menu_populer_internal)
-- Algoritma Daily Spike + 3-Day Consecutive Quiet Eviction:
--   1. SYARAT MASUK : dalam 1 hari (WIB) dimasuki >= 3 pengurus unik berbeda
--                     (otomatis langsung naik ke Menu Populer di hari itu juga).
--   2. SYARAT LEPAS : jika 3 hari kalender berturut-turut (WIB) sepi
--                     (<= 1 pengurus unik/hari), otomatis LEPAS dari Menu Populer.
--   3. ANTI ZOMBIE  : event lama (mis. Tes & Kuis / Wawancara bulan lalu) yang
--                     sudah lepas tidak akan hidup lagi kecuali ada lonjakan
--                     harian baru (>= 3 pengurus unik dalam sehari).
--   4. RANKING      : diurutkan dari skor harian 7 hari terakhir dengan decay
--                     cepat (half-life 2 hari) + bonus aksi nyata + spike boost.
--
-- Akses:
--   - Khusus pengurus OSIS login (anon & PUBLIC diblokir total)
--   - Akun non-Super Admin otomatis tidak menerima modul Super Admin
--
-- Sifat: NON-DESTRUKTIF & IDEMPOTEN.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.menu_populer_internal(
  p_user_id bigint  DEFAULT NULL,
  p_limit   integer DEFAULT 8,
  p_days    integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid      bigint;
  v_is_super boolean := false;
  v_limit    integer := LEAST(15, GREATEST(1, COALESCE(p_limit, 8)));
  v_days     integer := LEAST(90, GREATEST(7, COALESCE(p_days, 30)));
  v_result   jsonb := '[]'::jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    v_uid := p_user_id;
    IF v_uid IS NOT NULL THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.osis_users u
        WHERE u.id = v_uid
          AND public.osis_is_super(u.username)
      ) INTO v_is_super;
    ELSE
      v_is_super := true;
    END IF;
  ELSE
    v_uid := public.osis_id_dari_auth();
    IF v_uid IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM public.osis_users u
      WHERE u.id = v_uid
        AND public.osis_is_super(u.username)
    ) INTO v_is_super;
  END IF;

  WITH today_ref AS (
    SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date AS today_wib
  ),
  mapped AS (
    SELECT
      CASE
        -- Prioritas 1: slug modul eksplisit di kolom detail (bawaan / custom c-*)
        WHEN detail ~ '^(c-[a-z0-9-]{1,30}|kalender|agenda|informasi|anggota|program-bulanan|program-tahunan|poster|wawancara|hasil-wawancara|tes|absensi|absensi-kegiatan|absensi-panitia|absensi-qr|notulensi|dokumen|keuangan|tabungan|uang-kas|users|logs|notifikasi)$'
          THEN lower(btrim(detail))
        -- Prioritas 2: nama halaman standar / legacy
        WHEN lower(btrim(halaman)) = 'kalender' THEN 'kalender'
        WHEN lower(btrim(halaman)) = 'agenda' THEN 'agenda'
        WHEN lower(btrim(halaman)) = 'informasi' THEN 'informasi'
        WHEN lower(btrim(halaman)) = 'anggota' THEN 'anggota'
        WHEN lower(btrim(halaman)) = 'program bulanan' THEN 'program-bulanan'
        WHEN lower(btrim(halaman)) = 'program tahunan' THEN 'program-tahunan'
        WHEN lower(btrim(halaman)) IN ('poster', 'arsip poster') THEN 'poster'
        WHEN lower(btrim(halaman)) = 'wawancara' THEN 'wawancara'
        WHEN lower(btrim(halaman)) = 'hasil wawancara' THEN 'hasil-wawancara'
        WHEN lower(btrim(halaman)) IN ('tes', 'tes & kuis') THEN 'tes'
        WHEN lower(btrim(halaman)) = 'absensi' THEN 'absensi'
        WHEN lower(btrim(halaman)) IN ('absen kegiatan', 'absensi kegiatan') THEN 'absensi-kegiatan'
        WHEN lower(btrim(halaman)) IN ('absen panitia', 'absensi panitia') THEN 'absensi-panitia'
        WHEN lower(btrim(halaman)) IN ('absen qr', 'absensi qr') THEN 'absensi-qr'
        WHEN lower(btrim(halaman)) = 'notulensi' THEN 'notulensi'
        WHEN lower(btrim(halaman)) = 'dokumen' THEN 'dokumen'
        WHEN lower(btrim(halaman)) = 'keuangan' THEN 'keuangan'
        WHEN lower(btrim(halaman)) = 'tabungan' THEN 'tabungan'
        WHEN lower(btrim(halaman)) = 'uang kas' THEN 'uang-kas'
        WHEN lower(btrim(halaman)) IN ('akun & akses', 'akun osis', 'akses') THEN 'users'
        WHEN lower(btrim(halaman)) IN ('log aktivitas', 'logs') THEN 'logs'
        WHEN lower(btrim(halaman)) IN ('kirim notifikasi', 'notifikasi') THEN 'notifikasi'
        -- Prioritas 3: fallback dari aksi nyata (termasuk log legacy halaman='Beranda')
        WHEN aksi LIKE '%kalender%' THEN 'kalender'
        WHEN aksi LIKE '%agenda%' THEN 'agenda'
        WHEN aksi LIKE '%informasi%' THEN 'informasi'
        WHEN aksi LIKE '%anggota%' THEN 'anggota'
        WHEN aksi LIKE '%program_bulanan%' THEN 'program-bulanan'
        WHEN aksi LIKE '%program_tahunan%' THEN 'program-tahunan'
        WHEN aksi LIKE '%poster%' THEN 'poster'
        WHEN aksi LIKE '%wawancara%' THEN 'wawancara'
        WHEN aksi LIKE '%tes%' THEN 'tes'
        WHEN aksi LIKE '%absensi_acara%' OR aksi LIKE '%panitia%' THEN 'absensi-panitia'
        WHEN aksi LIKE '%absen_qr%' OR aksi LIKE '%sesi_qr%' THEN 'absensi-qr'
        WHEN aksi LIKE '%absensi_kegiatan%' THEN 'absensi-kegiatan'
        WHEN aksi LIKE '%absensi%' THEN 'absensi'
        WHEN aksi LIKE '%notulensi%' THEN 'notulensi'
        WHEN aksi LIKE '%dokumen%' THEN 'dokumen'
        WHEN aksi LIKE '%uang_kas%' THEN 'uang-kas'
        WHEN aksi LIKE '%keuangan%' THEN 'keuangan'
        WHEN aksi LIKE '%tabungan%' THEN 'tabungan'
        WHEN aksi IN ('tambah_akun', 'ubah_akun', 'hapus_akun', 'ubah_akses') THEN 'users'
        WHEN aksi = 'push_broadcast' THEN 'notifikasi'
        ELSE NULL
      END AS module_id,
      user_key,
      (created_at AT TIME ZONE 'Asia/Jakarta')::date AS wib_day,
      (COALESCE(aksi, '') NOT IN ('buka_halaman', 'login', 'logout', '')) AS is_action,
      created_at
    FROM public.aktivitas
    WHERE user_key LIKE 'osis:%'
      AND created_at >= now() - make_interval(days => v_days)
  ),
  daily AS (
    SELECT
      module_id,
      wib_day,
      COUNT(DISTINCT user_key)::int AS d_users,
      COUNT(DISTINCT user_key) FILTER (WHERE is_action)::int AS d_action_users,
      max(created_at) AS last_at
    FROM mapped
    WHERE module_id IS NOT NULL
      AND (v_is_super OR module_id NOT IN ('users', 'logs', 'notifikasi'))
    GROUP BY module_id, wib_day
  ),
  -- Hari aktif (>= 2 pengurus unik/hari; 0 atau 1 orang = dianggap sepi)
  alive_days AS (
    SELECT module_id, wib_day, d_users
    FROM daily
    WHERE d_users >= 2
  ),
  -- Hitung jumlah hari sepi berturut-turut setelah tiap hari aktif
  alive_with_gap AS (
    SELECT
      a.module_id,
      a.wib_day,
      a.d_users,
      (
        COALESCE(
          LEAD(a.wib_day) OVER (PARTITION BY a.module_id ORDER BY a.wib_day),
          t.today_wib + 1
        ) - a.wib_day - 1
      )::int AS quiet_days_after
    FROM alive_days a
    CROSS JOIN today_ref t
  ),
  -- Titik lepas terakhir: terakhir kali modul sepi >= 3 hari berturut-turut
  last_eviction AS (
    SELECT
      module_id,
      MAX(wib_day) FILTER (WHERE quiet_days_after >= 3) AS evicted_after_day
    FROM alive_with_gap
    GROUP BY module_id
  ),
  -- Modul lolos bila punya lonjakan harian (>= 3 pengurus unik) SETELAH titik
  -- lepas terakhir, dan belum sepi 3 hari berturut-turut hingga hari ini.
  qualified AS (
    SELECT
      a.module_id,
      MAX(a.d_users)::int AS peak_daily_users,
      MAX(a.wib_day) AS last_alive_day,
      (t.today_wib - MAX(a.wib_day))::int AS idle_days
    FROM alive_with_gap a
    CROSS JOIN today_ref t
    LEFT JOIN last_eviction le ON le.module_id = a.module_id
    WHERE (le.evicted_after_day IS NULL OR a.wib_day > le.evicted_after_day)
    GROUP BY a.module_id, t.today_wib
    HAVING MAX(a.d_users) >= 3
       AND (t.today_wib - MAX(a.wib_day)) < 3
  ),
  recent_stats AS (
    SELECT
      q.module_id,
      q.peak_daily_users,
      q.idle_days,
      COALESCE(
        (
          SELECT COUNT(DISTINCT m.user_key)::int
          FROM mapped m
          CROSS JOIN today_ref t
          WHERE m.module_id = q.module_id
            AND m.wib_day = t.today_wib
        ),
        0
      ) AS today_users,
      COALESCE(
        (
          SELECT COUNT(DISTINCT m.user_key)::int
          FROM mapped m
          CROSS JOIN today_ref t
          WHERE m.module_id = q.module_id
            AND m.wib_day >= t.today_wib - 2
        ),
        0
      ) AS users_3d,
      COALESCE(
        (
          SELECT COUNT(*)::int
          FROM daily d
          CROSS JOIN today_ref t
          WHERE d.module_id = q.module_id
            AND d.wib_day >= t.today_wib - 6
        ),
        0
      ) AS active_days_7d,
      COALESCE(
        (
          SELECT COUNT(*) FILTER (WHERE d.d_action_users > 0)::int
          FROM daily d
          CROSS JOIN today_ref t
          WHERE d.module_id = q.module_id
            AND d.wib_day >= t.today_wib - 6
        ),
        0
      ) AS action_days_7d,
      (
        SELECT max(d.last_at)
        FROM daily d
        WHERE d.module_id = q.module_id
      ) AS last_used_at,
      round(
        COALESCE(
          (
            SELECT SUM(
              (d.d_users + 0.5 * d.d_action_users)
              * (1.0 + ln(GREATEST(1, d.d_users)))
              * (CASE WHEN d.d_users >= 3 THEN 2.0 ELSE 1.0 END)
              * power(0.5, GREATEST(0, (t.today_wib - d.wib_day)) / 2.0)
            )
            FROM daily d
            CROSS JOIN today_ref t
            WHERE d.module_id = q.module_id
              AND d.wib_day >= t.today_wib - 6
          ),
          0
        )::numeric,
        2
      ) AS score
    FROM qualified q
  ),
  ranked AS (
    SELECT *
    FROM recent_stats
    ORDER BY score DESC, today_users DESC, users_3d DESC, peak_daily_users DESC, last_used_at DESC
    LIMIT v_limit
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', r.module_id,
        'score', r.score,
        'unique_users', r.users_3d,
        'today_users', r.today_users,
        'peak_daily_users', r.peak_daily_users,
        'idle_days', r.idle_days,
        'active_days', r.active_days_7d,
        'action_days', r.action_days_7d,
        'last_used_at', r.last_used_at
      )
      ORDER BY r.score DESC, r.today_users DESC, r.users_3d DESC, r.peak_daily_users DESC, r.last_used_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM ranked r;

  RETURN jsonb_build_object(
    'items', v_result,
    'days', v_days
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.menu_populer_internal(bigint, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.menu_populer_internal(bigint, integer, integer) TO authenticated;
