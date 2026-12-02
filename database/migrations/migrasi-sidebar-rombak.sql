-- =========================================================================
-- MIGRASI-SIDEBAR-ROMBAK — restrukturisasi grup sidebar_menu di site_content
-- NON-DESTRUKTIF & IDEMPOTEN:
-- 1) Pecah grup lama "Umum" (12 item) menjadi 3 grup ringkas:
--    - "Utama"           : Kalender, Agenda, Informasi, Anggota
--    - "Proker & Media"  : Program Bulanan, Program Tahunan, Poster
--    - "Rekrutmen & Tes" : Wawancara, Hasil Wawancara, Tes & Kuis
-- 2) Keluarkan item "profil" & "pengaturan" dari list tengah karena sudah
--    menetap di User Dock bawah sidebar.
-- 3) Pastikan "kalender" & "absensi-panitia" tersedia bila belum ada, serta
--    pertahankan grup custom buatan admin bila ada.
--
-- Cara pakai: Supabase SQL Editor > tempel > Run.
-- =========================================================================

BEGIN;

DO $$
DECLARE
  v_raw      text;
  v_arr      jsonb;
  v_default  jsonb := '[
    {"href":"index","label":"Dashboard","icon":"fa-solid fa-grip","super":false,"grup":"","populer":false},
    {"href":"kalender","label":"Kalender","icon":"fa-solid fa-calendar-check","super":false,"grup":"Utama","populer":true},
    {"href":"agenda","label":"Agenda","icon":"fa-solid fa-calendar-days","super":false,"grup":"Utama","populer":true},
    {"href":"informasi","label":"Informasi","icon":"fa-solid fa-bullhorn","super":false,"grup":"Utama","populer":false},
    {"href":"anggota","label":"Anggota","icon":"fa-solid fa-users","super":false,"grup":"Utama","populer":false},
    {"href":"program-bulanan","label":"Program Bulanan","icon":"fa-solid fa-calendar-week","super":false,"grup":"Proker & Media","populer":true},
    {"href":"program-tahunan","label":"Program Tahunan","icon":"fa-solid fa-calendar","super":false,"grup":"Proker & Media","populer":false},
    {"href":"poster","label":"Poster","icon":"fa-solid fa-newspaper","super":false,"grup":"Proker & Media","populer":false},
    {"href":"wawancara","label":"Wawancara","icon":"fa-solid fa-comments","super":false,"grup":"Rekrutmen & Tes","populer":false},
    {"href":"hasil-wawancara","label":"Hasil Wawancara","icon":"fa-solid fa-square-poll-vertical","super":false,"grup":"Rekrutmen & Tes","populer":false},
    {"href":"tes","label":"Tes & Kuis","icon":"fa-solid fa-clipboard-question","super":false,"grup":"Rekrutmen & Tes","populer":false},
    {"href":"absensi","label":"Absensi","icon":"fa-solid fa-clipboard-user","super":false,"grup":"Sekretaris","populer":false},
    {"href":"absensi-panitia","label":"Absen Panitia","icon":"fa-solid fa-user-check","super":false,"grup":"Sekretaris","populer":false},
    {"href":"notulensi","label":"Notulensi","icon":"fa-solid fa-clipboard-list","super":false,"grup":"Sekretaris","populer":false},
    {"href":"dokumen","label":"Dokumen","icon":"fa-solid fa-folder-open","super":false,"grup":"Sekretaris","populer":false},
    {"href":"keuangan","label":"Keuangan","icon":"fa-solid fa-wallet","super":false,"grup":"Bendahara","populer":false},
    {"href":"tabungan","label":"Tabungan","icon":"fa-solid fa-piggy-bank","super":false,"grup":"Bendahara","populer":true},
    {"href":"uang-kas","label":"Uang Kas","icon":"fa-solid fa-coins","super":false,"grup":"Bendahara","populer":true},
    {"href":"akses","label":"Akses","icon":"fa-solid fa-key","super":true,"grup":"Super Admin","populer":false},
    {"href":"users","label":"Akun OSIS","icon":"fa-solid fa-user-gear","super":true,"grup":"Super Admin","populer":false},
    {"href":"logs","label":"Logs","icon":"fa-solid fa-clock-rotate-left","super":true,"grup":"Super Admin","populer":false},
    {"href":"notifikasi","label":"Kirim Notifikasi","icon":"fa-solid fa-paper-plane","super":true,"grup":"Super Admin","populer":false}
  ]'::jsonb;
  v_out      jsonb;
BEGIN

  SELECT nilai INTO v_raw FROM public.site_content WHERE kunci = 'sidebar_menu';

  IF v_raw IS NULL OR btrim(v_raw) = '' THEN
    INSERT INTO public.site_content (kunci, nilai, updated_at)
    VALUES ('sidebar_menu', v_default::text, now())
    ON CONFLICT (kunci) DO UPDATE
      SET nilai = EXCLUDED.nilai,
          updated_at = now();
    RETURN;
  END IF;

  BEGIN
    v_arr := v_raw::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RETURN;
  END;

  IF jsonb_typeof(v_arr) <> 'array' OR jsonb_array_length(v_arr) = 0 THEN
    RETURN;
  END IF;

  -- Sisip kalender bila belum ada
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_arr) AS e(val)
    WHERE regexp_replace(lower(split_part(split_part(COALESCE(e.val->>'href', ''), '?', 1), '#', 1)), '^.*/|\.html?$', '', 'g') = 'kalender'
  ) THEN
    v_arr := jsonb_build_array(
      jsonb_build_object(
        'href', 'kalender',
        'label', 'Kalender',
        'icon', 'fa-solid fa-calendar-check',
        'super', false,
        'grup', 'Utama',
        'populer', true
      )
    ) || v_arr;
  END IF;

  -- Sisip absensi-panitia bila belum ada
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_arr) AS e(val)
    WHERE regexp_replace(lower(split_part(split_part(COALESCE(e.val->>'href', ''), '?', 1), '#', 1)), '^.*/|\.html?$', '', 'g') = 'absensi-panitia'
  ) THEN
    v_arr := v_arr || jsonb_build_array(
      jsonb_build_object(
        'href', 'absensi-panitia',
        'label', 'Absen Panitia',
        'icon', 'fa-solid fa-user-check',
        'super', false,
        'grup', 'Sekretaris',
        'populer', false
      )
    );
  END IF;

  WITH parsed AS (
    SELECT
      ord,
      btrim(COALESCE(val->>'href', '')) AS href,
      btrim(COALESCE(val->>'label', '')) AS label,
      COALESCE(NULLIF(btrim(COALESCE(val->>'icon', '')), ''), 'fa-solid fa-link') AS icon,
      COALESCE((val->>'super') IN ('true', '1', 't'), false) AS is_super,
      btrim(COALESCE(val->>'grup', '')) AS grup_raw,
      COALESCE((val->>'populer') IN ('true', '1', 't'), false) AS populer,
      regexp_replace(
        regexp_replace(lower(split_part(split_part(btrim(COALESCE(val->>'href', '')), '?', 1), '#', 1)), '^.*/', ''),
        '\.html?$', ''
      ) AS slug
    FROM jsonb_array_elements(v_arr) WITH ORDINALITY AS t(val, ord)
    WHERE jsonb_typeof(val) = 'object'
  ),
  mapped AS (
    SELECT
      ord,
      href,
      label,
      CASE
        WHEN slug = 'program-bulanan' AND icon = 'fa-solid fa-calendar-days' THEN 'fa-solid fa-calendar-week'
        ELSE icon
      END AS icon,
      is_super,
      CASE
        WHEN slug = 'index' THEN ''
        WHEN lower(grup_raw) = 'umum' THEN
          CASE
            WHEN slug IN ('program-bulanan', 'program-tahunan', 'poster') THEN 'Proker & Media'
            WHEN slug IN ('wawancara', 'hasil-wawancara', 'tes') THEN 'Rekrutmen & Tes'
            ELSE 'Utama'
          END
        ELSE grup_raw
      END AS grup,
      CASE
        WHEN slug = 'kalender' THEN true
        ELSE populer
      END AS populer,
      slug
    FROM parsed
    WHERE href <> ''
      AND label <> ''
      AND slug NOT IN ('profil', 'pengaturan')
  ),
  ordered AS (
    SELECT
      jsonb_build_object(
        'href', href,
        'label', label,
        'icon', icon,
        'super', (is_super OR lower(grup) = 'super admin'),
        'grup', grup,
        'populer', populer
      ) AS obj,
      CASE lower(grup)
        WHEN '' THEN 0
        WHEN 'utama' THEN 1
        WHEN 'proker & media' THEN 2
        WHEN 'rekrutmen & tes' THEN 3
        WHEN 'sekretaris' THEN 4
        WHEN 'bendahara' THEN 5
        WHEN 'super admin' THEN 99
        ELSE 50
      END AS grp_rank,
      MIN(ord) OVER (PARTITION BY lower(grup)) AS grp_first_ord,
      CASE
        WHEN lower(grup) = 'utama' THEN
          CASE slug WHEN 'kalender' THEN 1 WHEN 'agenda' THEN 2 WHEN 'informasi' THEN 3 WHEN 'anggota' THEN 4 ELSE 10 END
        ELSE 10
      END AS item_prio,
      ord
    FROM mapped
  )
  SELECT jsonb_agg(obj ORDER BY grp_rank, grp_first_ord, item_prio, ord)
    INTO v_out
    FROM ordered;

  IF v_out IS NOT NULL AND jsonb_typeof(v_out) = 'array' AND jsonb_array_length(v_out) BETWEEN 1 AND 30 THEN
    UPDATE public.site_content
       SET nilai = v_out::text,
           updated_at = now()
     WHERE kunci = 'sidebar_menu';
  END IF;
END $$;

COMMIT;
