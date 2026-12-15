-- =========================================================================
-- MIGRASI-QUIZ-V2 — Upgrade Tes & Kuis OSIS menjadi Quiz v2 (Internal + Publik)
-- Sifat: NON-DESTRUKTIF, idempoten, dibungkus BEGIN..COMMIT.
-- Prasyarat: migrasi-tes.sql & migrasi-tes-global.sql sudah terpasang.
--
-- Perubahan utama:
--   1. osis_tes: tambah mode ('ujian'|'kuis'|'kuesioner'), allow_publik,
--      kode_publik (unik, mis. QZ-7K4M), pin_publik
--   2. osis_tes_soal: tambah bagian, media_path, media_type; perluas tipe soal
--      menjadi 9 tipe (+ 'matching', 'ordering')
--   3. osis_tes_hasil: user_id nullable untuk peserta publik, tambah sumber,
--      peserta_nama, peserta_kelas, peserta_info, device_id, tab_switch_count,
--      lulus (hasil evaluasi KKM), riwayat (log percobaan)
--   4. Helper privat tes_gen_kode_publik() & tes_hitung_skor() (grading 9 tipe)
--   5. Update RPC: tes_daftar, tes_buka, simpan_tes, submit_tes, koreksi_tes,
--      tes_hasil_list, tes_hasil_detail
--   6. RPC baru: duplikat_tes, tes_leaderboard,
--      quiz_publik_info, quiz_publik_submit, quiz_publik_hasil (anon + auth)
--
-- Cara pakai: Supabase SQL Editor > tempel seluruh file > Run.
-- =========================================================================

BEGIN;

-- ================= 1. ALTER TABEL OSIS_TES =================
ALTER TABLE public.osis_tes
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'ujian',
  ADD COLUMN IF NOT EXISTS allow_publik boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS kode_publik text,
  ADD COLUMN IF NOT EXISTS pin_publik text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'osis_tes_mode_check'
       AND conrelid = 'public.osis_tes'::regclass
  ) THEN
    ALTER TABLE public.osis_tes
      ADD CONSTRAINT osis_tes_mode_check
      CHECK (mode IN ('ujian', 'kuis', 'kuesioner'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_osis_tes_kode_publik
  ON public.osis_tes (upper(kode_publik))
  WHERE kode_publik IS NOT NULL AND btrim(kode_publik) <> '';

-- ================= 2. ALTER TABEL OSIS_TES_SOAL =================
ALTER TABLE public.osis_tes_soal
  ADD COLUMN IF NOT EXISTS bagian text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS media_path text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT '';

DO $$
DECLARE
  v_con text;
BEGIN
  FOR v_con IN
    SELECT c.conname
      FROM pg_constraint c
     WHERE c.conrelid = 'public.osis_tes_soal'::regclass
       AND c.contype = 'c'
       AND pg_get_constraintdef(c.oid) ILIKE '%tipe%'
  LOOP
    EXECUTE format('ALTER TABLE public.osis_tes_soal DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;

  ALTER TABLE public.osis_tes_soal
    ADD CONSTRAINT osis_tes_soal_tipe_check
    CHECK (tipe IN ('pg', 'multi', 'bs', 'isian', 'essay', 'skala', 'bobot', 'matching', 'ordering'));

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'osis_tes_soal_media_type_check'
       AND conrelid = 'public.osis_tes_soal'::regclass
  ) THEN
    ALTER TABLE public.osis_tes_soal
      ADD CONSTRAINT osis_tes_soal_media_type_check
      CHECK (media_type IN ('', 'image', 'audio'));
  END IF;
END $$;

-- ================= 3. ALTER TABEL OSIS_TES_HASIL =================
ALTER TABLE public.osis_tes_hasil
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.osis_tes_hasil
  ADD COLUMN IF NOT EXISTS sumber text NOT NULL DEFAULT 'internal',
  ADD COLUMN IF NOT EXISTS peserta_nama text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS peserta_kelas text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS peserta_info text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS device_id text,
  ADD COLUMN IF NOT EXISTS tab_switch_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lulus boolean,
  ADD COLUMN IF NOT EXISTS riwayat jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'osis_tes_hasil_sumber_check'
       AND conrelid = 'public.osis_tes_hasil'::regclass
  ) THEN
    ALTER TABLE public.osis_tes_hasil
      ADD CONSTRAINT osis_tes_hasil_sumber_check
      CHECK (sumber IN ('internal', 'publik'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'osis_tes_hasil_identitas_check'
       AND conrelid = 'public.osis_tes_hasil'::regclass
  ) THEN
    ALTER TABLE public.osis_tes_hasil
      ADD CONSTRAINT osis_tes_hasil_identitas_check
      CHECK (user_id IS NOT NULL OR btrim(peserta_nama) <> '');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'osis_tes_hasil_riwayat_check'
       AND conrelid = 'public.osis_tes_hasil'::regclass
  ) THEN
    ALTER TABLE public.osis_tes_hasil
      ADD CONSTRAINT osis_tes_hasil_riwayat_check
      CHECK (jsonb_typeof(riwayat) = 'array');
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_osis_tes_hasil_tes_pub_dev_nama
  ON public.osis_tes_hasil (tes_id, device_id, lower(btrim(peserta_nama)))
  WHERE user_id IS NULL
    AND device_id IS NOT NULL
    AND btrim(device_id) <> '';

CREATE INDEX IF NOT EXISTS idx_osis_tes_hasil_tes_device
  ON public.osis_tes_hasil (tes_id, device_id)
  WHERE device_id IS NOT NULL AND btrim(device_id) <> '';

-- Perbaiki RLS policy lama pada osis_tes_soal & osis_tes_hasil (referensi kolom global)
DROP POLICY IF EXISTS osis_tes_soal_select_policy ON public.osis_tes_soal;
CREATE POLICY osis_tes_soal_select_policy ON public.osis_tes_soal
  FOR SELECT TO authenticated
  USING (
    (SELECT public.osis_id_dari_auth()) IS NOT NULL
    AND (SELECT public.osis_bisa((SELECT public.osis_id_dari_auth()), 'tes'))
    AND (
      (SELECT public.osis_lintas_angkatan((SELECT public.osis_id_dari_auth())))
      OR angkatan_id = (SELECT public.osis_angkatan_dari_auth())
    )
  );

DROP POLICY IF EXISTS osis_tes_hasil_select_policy ON public.osis_tes_hasil;
CREATE POLICY osis_tes_hasil_select_policy ON public.osis_tes_hasil
  FOR SELECT TO authenticated
  USING (
    (SELECT public.osis_id_dari_auth()) IS NOT NULL
    AND (
      user_id = (SELECT public.osis_id_dari_auth())
      OR (SELECT public.osis_bisa((SELECT public.osis_id_dari_auth()), 'tes'))
    )
    AND (
      (SELECT public.osis_lintas_angkatan((SELECT public.osis_id_dari_auth())))
      OR angkatan_id = (SELECT public.osis_angkatan_dari_auth())
      OR user_id = (SELECT public.osis_id_dari_auth())
    )
  );

-- ================= 4. HELPER PRIVAT =================
CREATE OR REPLACE FUNCTION public.tes_gen_kode_publik()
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
  FOR v_try IN 1..25 LOOP
    v_code := 'QZ-';
    FOR v_i IN 1..4 LOOP
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    END LOOP;
    IF NOT EXISTS (
      SELECT 1 FROM public.osis_tes WHERE upper(kode_publik) = v_code
    ) THEN
      RETURN v_code;
    END IF;
  END LOOP;
  RETURN 'QZ-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
END;
$function$;

REVOKE ALL ON FUNCTION public.tes_gen_kode_publik() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tes_gen_kode_publik() TO service_role;

-- Mesin penilaian server-side terpadu untuk semua 9 tipe soal
CREATE OR REPLACE FUNCTION public.tes_hitung_skor(
  p_tes_id  bigint,
  p_jawaban jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_soal         record;
  v_ans          jsonb;
  v_ans_str      text;
  v_ans_arr      text[];
  v_key_str      text;
  v_key_arr      text[];
  v_terima_arr   text[];
  v_hit          integer;
  v_wrong        integer;
  v_tot_key      integer;
  v_parsial      boolean;
  v_poin         numeric(10,2);
  v_maks_opsi    numeric(10,2);
  v_ok           boolean;
  v_skor_auto    numeric(10,2) := 0;
  v_skor_maks    numeric(10,2) := 0;
  v_has_manual   boolean := false;
  v_clean_jwb    jsonb := '{}'::jsonb;
  v_penilaian    jsonb := '{}'::jsonb;
  v_pair_obj     jsonb;
  v_pair_clean   jsonb;
  v_pair_rec     record;
  v_idx          integer;
BEGIN
  IF p_jawaban IS NULL OR jsonb_typeof(p_jawaban) <> 'object' THEN
    p_jawaban := '{}'::jsonb;
  END IF;

  FOR v_soal IN
    SELECT * FROM public.osis_tes_soal
     WHERE tes_id = p_tes_id
     ORDER BY urutan ASC, id ASC
  LOOP
    v_ans := p_jawaban -> (v_soal.id::text);
    v_poin := 0;
    v_ok := NULL;

    IF v_soal.tipe = 'pg' THEN
      IF jsonb_typeof(v_ans) IN ('string', 'number') THEN
        v_ans_str := btrim(v_ans #>> '{}');
      ELSE
        v_ans_str := '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_str));
      v_key_str := btrim(COALESCE(v_soal.kunci->>'id', ''));
      IF v_key_str <> '' AND v_soal.poin > 0 THEN
        v_ok := (v_ans_str <> '' AND v_ans_str = v_key_str);
        v_poin := CASE WHEN v_ok THEN v_soal.poin ELSE 0 END;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSIF v_soal.tipe = 'bobot' THEN
      IF jsonb_typeof(v_ans) IN ('string', 'number') THEN
        v_ans_str := btrim(v_ans #>> '{}');
      ELSE
        v_ans_str := '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_str));

      v_maks_opsi := 0;
      IF jsonb_typeof(v_soal.opsi) = 'array' THEN
        SELECT COALESCE(max(
          CASE WHEN COALESCE(el->>'poin', '') ~ '^\d+(\.\d+)?$' THEN (el->>'poin')::numeric ELSE 0 END
        ), 0)
          INTO v_maks_opsi
          FROM jsonb_array_elements(v_soal.opsi) AS el;
        SELECT COALESCE((
          SELECT CASE WHEN COALESCE(el->>'poin', '') ~ '^\d+(\.\d+)?$' THEN (el->>'poin')::numeric ELSE 0 END
            FROM jsonb_array_elements(v_soal.opsi) AS el
           WHERE el->>'id' = v_ans_str
           LIMIT 1
        ), 0)
          INTO v_poin;
      END IF;
      v_maks_opsi := GREATEST(v_soal.poin, v_maks_opsi);
      IF v_maks_opsi > 0 THEN
        v_skor_maks := v_skor_maks + v_maks_opsi;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_maks_opsi, 'benar', NULL, 'manual', false)
      );

    ELSIF v_soal.tipe = 'multi' THEN
      v_ans_arr := '{}'::text[];
      IF jsonb_typeof(v_ans) = 'array' THEN
        SELECT COALESCE(array_agg(DISTINCT btrim(x)), '{}'::text[])
          INTO v_ans_arr
          FROM jsonb_array_elements_text(v_ans) AS x
         WHERE btrim(x) <> '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_arr));

      v_key_arr := '{}'::text[];
      IF jsonb_typeof(v_soal.kunci->'ids') = 'array' THEN
        SELECT COALESCE(array_agg(DISTINCT btrim(x)), '{}'::text[])
          INTO v_key_arr
          FROM jsonb_array_elements_text(v_soal.kunci->'ids') AS x
         WHERE btrim(x) <> '';
      END IF;
      v_tot_key := COALESCE(array_length(v_key_arr, 1), 0);

      IF v_tot_key > 0 AND v_soal.poin > 0 THEN
        SELECT count(*) INTO v_hit FROM unnest(v_ans_arr) AS a WHERE a = ANY(v_key_arr);
        SELECT count(*) INTO v_wrong FROM unnest(v_ans_arr) AS a WHERE NOT (a = ANY(v_key_arr));
        v_parsial := COALESCE((v_soal.kunci->>'parsial')::boolean, true);
        v_ok := (v_hit = v_tot_key AND v_wrong = 0);
        IF v_ok THEN
          v_poin := v_soal.poin;
        ELSIF v_parsial THEN
          v_poin := round(v_soal.poin * GREATEST(0::numeric, (v_hit - v_wrong)::numeric / v_tot_key::numeric), 2);
        ELSE
          v_poin := 0;
        END IF;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSIF v_soal.tipe = 'bs' THEN
      IF jsonb_typeof(v_ans) = 'boolean' THEN
        v_ans_str := CASE WHEN (v_ans)::text = 'true' THEN 'benar' ELSE 'salah' END;
      ELSIF jsonb_typeof(v_ans) IN ('string', 'number') THEN
        v_ans_str := lower(btrim(v_ans #>> '{}'));
      ELSE
        v_ans_str := '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_str));
      v_key_str := lower(btrim(COALESCE(v_soal.kunci->>'nilai', '')));
      IF v_key_str IN ('benar', 'salah') AND v_soal.poin > 0 THEN
        v_ok := (v_ans_str = v_key_str);
        v_poin := CASE WHEN v_ok THEN v_soal.poin ELSE 0 END;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSIF v_soal.tipe = 'isian' THEN
      IF jsonb_typeof(v_ans) IN ('string', 'number') THEN
        v_ans_str := left(btrim(v_ans #>> '{}'), 500);
      ELSE
        v_ans_str := '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_str));

      v_terima_arr := '{}'::text[];
      IF jsonb_typeof(v_soal.kunci->'terima') = 'array' THEN
        SELECT COALESCE(array_agg(DISTINCT lower(regexp_replace(btrim(x), '\s+', ' ', 'g'))), '{}'::text[])
          INTO v_terima_arr
          FROM jsonb_array_elements_text(v_soal.kunci->'terima') AS x
         WHERE btrim(x) <> '';
      END IF;

      IF COALESCE(array_length(v_terima_arr, 1), 0) > 0 AND v_soal.poin > 0 THEN
        v_key_str := lower(regexp_replace(v_ans_str, '\s+', ' ', 'g'));
        v_ok := (v_key_str <> '' AND v_key_str = ANY(v_terima_arr));
        v_poin := CASE WHEN v_ok THEN v_soal.poin ELSE 0 END;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSIF v_soal.tipe = 'skala' THEN
      IF jsonb_typeof(v_ans) IN ('string', 'number') AND (v_ans #>> '{}') ~ '^-?\d+$' THEN
        v_ans_str := (v_ans #>> '{}');
      ELSE
        v_ans_str := '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_str));
      v_key_str := btrim(COALESCE(v_soal.kunci->>'nilai', ''));
      IF v_key_str <> '' AND v_soal.poin > 0 THEN
        v_ok := (v_ans_str = v_key_str);
        v_poin := CASE WHEN v_ok THEN v_soal.poin ELSE 0 END;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSIF v_soal.tipe = 'matching' THEN
      v_pair_clean := '{}'::jsonb;
      IF jsonb_typeof(v_ans) = 'object' THEN
        FOR v_pair_rec IN SELECT key, value FROM jsonb_each_text(v_ans) LOOP
          IF btrim(COALESCE(v_pair_rec.key, '')) <> '' AND btrim(COALESCE(v_pair_rec.value, '')) <> '' THEN
            v_pair_clean := v_pair_clean || jsonb_build_object(btrim(v_pair_rec.key), btrim(v_pair_rec.value));
          END IF;
        END LOOP;
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, v_pair_clean);

      v_pair_obj := CASE
        WHEN jsonb_typeof(v_soal.kunci->'pasangan') = 'object' THEN v_soal.kunci->'pasangan'
        ELSE '{}'::jsonb
      END;
      v_tot_key := 0;
      v_hit := 0;
      FOR v_pair_rec IN SELECT key, value FROM jsonb_each_text(v_pair_obj) LOOP
        IF btrim(COALESCE(v_pair_rec.key, '')) <> '' AND btrim(COALESCE(v_pair_rec.value, '')) <> '' THEN
          v_tot_key := v_tot_key + 1;
          IF COALESCE(v_pair_clean ->> btrim(v_pair_rec.key), '') = btrim(v_pair_rec.value) THEN
            v_hit := v_hit + 1;
          END IF;
        END IF;
      END LOOP;

      IF v_tot_key > 0 AND v_soal.poin > 0 THEN
        v_parsial := COALESCE((v_soal.kunci->>'parsial')::boolean, true);
        v_ok := (v_hit = v_tot_key);
        IF v_ok THEN
          v_poin := v_soal.poin;
        ELSIF v_parsial AND v_hit > 0 THEN
          v_poin := round((v_soal.poin * v_hit::numeric) / v_tot_key::numeric, 2);
        ELSE
          v_poin := 0;
        END IF;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSIF v_soal.tipe = 'ordering' THEN
      v_ans_arr := '{}'::text[];
      IF jsonb_typeof(v_ans) = 'array' THEN
        SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
          INTO v_ans_arr
          FROM jsonb_array_elements_text(v_ans) AS x
         WHERE btrim(x) <> '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_arr));

      v_key_arr := '{}'::text[];
      IF jsonb_typeof(v_soal.kunci->'urutan') = 'array' THEN
        SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
          INTO v_key_arr
          FROM jsonb_array_elements_text(v_soal.kunci->'urutan') AS x
         WHERE btrim(x) <> '';
      END IF;
      v_tot_key := COALESCE(array_length(v_key_arr, 1), 0);

      IF v_tot_key > 0 AND v_soal.poin > 0 THEN
        v_hit := 0;
        FOR v_idx IN 1..v_tot_key LOOP
          IF v_idx <= COALESCE(array_length(v_ans_arr, 1), 0)
             AND v_ans_arr[v_idx] = v_key_arr[v_idx] THEN
            v_hit := v_hit + 1;
          END IF;
        END LOOP;
        v_parsial := COALESCE((v_soal.kunci->>'parsial')::boolean, true);
        v_ok := (v_hit = v_tot_key AND COALESCE(array_length(v_ans_arr, 1), 0) = v_tot_key);
        IF v_ok THEN
          v_poin := v_soal.poin;
        ELSIF v_parsial AND v_hit > 0 THEN
          v_poin := round((v_soal.poin * v_hit::numeric) / v_tot_key::numeric, 2);
        ELSE
          v_poin := 0;
        END IF;
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_auto := v_skor_auto + v_poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', v_poin, 'maks', v_soal.poin, 'benar', v_ok, 'manual', false)
      );

    ELSE
      -- essay: koreksi manual
      IF jsonb_typeof(v_ans) = 'string' THEN
        v_ans_str := left(v_ans #>> '{}', 8000);
      ELSIF jsonb_typeof(v_ans) = 'number' THEN
        v_ans_str := v_ans #>> '{}';
      ELSE
        v_ans_str := '';
      END IF;
      v_clean_jwb := v_clean_jwb || jsonb_build_object(v_soal.id::text, to_jsonb(v_ans_str));
      IF v_soal.poin > 0 THEN
        v_has_manual := true;
        v_skor_maks := v_skor_maks + v_soal.poin;
      END IF;
      v_penilaian := v_penilaian || jsonb_build_object(
        v_soal.id::text,
        jsonb_build_object('poin', 0, 'maks', v_soal.poin, 'benar', NULL, 'manual', true, 'catatan', '')
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'jawaban', v_clean_jwb,
    'penilaian', v_penilaian,
    'skor_auto', v_skor_auto,
    'skor_maks', v_skor_maks,
    'has_manual', v_has_manual
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.tes_hitung_skor(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tes_hitung_skor(bigint, jsonb) TO service_role;

-- ================= 5. UPDATE RPC INTERNAL =================
CREATE OR REPLACE FUNCTION public.tes_daftar(
  p_user_id     bigint,
  p_angkatan_id bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kelola boolean := false;
  v_lintas boolean := false;
  v_ang    bigint;
  v_res    jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF p_angkatan_id IS NOT NULL AND NOT public.osis_boleh_angkatan(p_user_id, p_angkatan_id) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  v_kelola := public.osis_bisa(p_user_id, 'tes');
  v_lintas := public.osis_lintas_angkatan(p_user_id);
  SELECT angkatan_id INTO v_ang FROM public.osis_users WHERE id = p_user_id;

  IF NOT v_lintas AND v_ang IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_res
    FROM (
      SELECT
        t.id,
        t.angkatan_id,
        t.global,
        t.mode,
        t.allow_publik,
        t.kode_publik,
        CASE WHEN v_kelola THEN t.pin_publik ELSE NULL END AS pin_publik,
        (t.pin_publik IS NOT NULL AND btrim(t.pin_publik) <> '') AS butuh_pin,
        t.judul,
        t.deskripsi,
        t.kategori,
        t.status,
        t.pengaturan,
        t.created_by,
        t.pengunggah,
        t.created_at,
        t.updated_at,
        (SELECT count(*)::int FROM public.osis_tes_soal s WHERE s.tes_id = t.id) AS soal_count,
        (SELECT COALESCE(sum(s.poin), 0) FROM public.osis_tes_soal s WHERE s.tes_id = t.id) AS poin_maks,
        CASE WHEN v_kelola THEN
          (SELECT count(*)::int FROM public.osis_tes_hasil h WHERE h.tes_id = t.id)
        ELSE NULL END AS peserta_count,
        CASE WHEN v_kelola THEN
          (SELECT count(*)::int FROM public.osis_tes_hasil h WHERE h.tes_id = t.id AND h.sumber = 'publik')
        ELSE NULL END AS peserta_publik_count,
        CASE WHEN v_kelola THEN
          (SELECT count(*)::int FROM public.osis_tes_hasil h WHERE h.tes_id = t.id AND h.status = 'menunggu_koreksi')
        ELSE NULL END AS menunggu_koreksi_count,
        (
          SELECT jsonb_build_object(
            'id', h.id,
            'status', h.status,
            'skor_total', CASE
              WHEN v_kelola OR COALESCE((t.pengaturan->>'tampil_nilai')::boolean, true) THEN h.skor_total
              ELSE NULL
            END,
            'skor_maks', h.skor_maks,
            'lulus', CASE
              WHEN v_kelola OR COALESCE((t.pengaturan->>'tampil_nilai')::boolean, true) THEN h.lulus
              ELSE NULL
            END,
            'percobaan_ke', h.percobaan_ke,
            'tab_switch_count', h.tab_switch_count,
            'mulai_at', h.mulai_at,
            'selesai_at', h.selesai_at
          )
          FROM public.osis_tes_hasil h
          WHERE h.tes_id = t.id AND h.user_id = p_user_id
          LIMIT 1
        ) AS saya_hasil
      FROM public.osis_tes t
      WHERE (
        t.global = true
        OR (v_lintas AND (p_angkatan_id IS NULL OR t.angkatan_id = p_angkatan_id))
        OR (NOT v_lintas AND t.angkatan_id = v_ang)
      )
        AND (v_kelola OR t.status IN ('aktif', 'ditutup'))
      ORDER BY
        CASE t.status WHEN 'aktif' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END,
        t.created_at DESC,
        t.id DESC
    ) q;

  RETURN v_res;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tes_buka(
  p_user_id    bigint,
  p_tes_id     bigint,
  p_untuk_edit boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tes           public.osis_tes%ROWTYPE;
  v_hasil         public.osis_tes_hasil%ROWTYPE;
  v_has_hasil     boolean := false;
  v_kelola        boolean := false;
  v_tampil_nilai  boolean := true;
  v_tampil_kunci  boolean := false;
  v_instant_fb    boolean := false;
  v_show_kunci    boolean := false;
  v_soal          jsonb;
  v_hasil_json    jsonb := NULL;
  v_tes_json      jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_tes FROM public.osis_tes WHERE id = p_tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  v_kelola := public.osis_bisa(p_user_id, 'tes');
  IF p_untuk_edit AND NOT v_kelola THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;
  IF p_untuk_edit THEN
    IF NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  ELSE
    IF NOT v_tes.global AND NOT COALESCE(v_tes.allow_publik, false) AND NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;
  IF v_tes.status = 'draft' AND NOT v_kelola THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  SELECT * INTO v_hasil
    FROM public.osis_tes_hasil
   WHERE tes_id = p_tes_id AND user_id = p_user_id
   LIMIT 1;
  v_has_hasil := FOUND;

  v_tampil_nilai := COALESCE((v_tes.pengaturan->>'tampil_nilai')::boolean, true);
  v_tampil_kunci := COALESCE((v_tes.pengaturan->>'tampil_kunci')::boolean, false);
  v_instant_fb   := COALESCE((v_tes.pengaturan->>'instant_feedback')::boolean, false);
  v_show_kunci   := p_untuk_edit OR (v_has_hasil AND v_tampil_kunci) OR (v_instant_fb AND v_tampil_kunci);

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_soal
    FROM (
      SELECT
        s.id,
        s.tes_id,
        s.urutan,
        s.tipe,
        s.bagian,
        s.pertanyaan,
        s.media_path,
        s.media_type,
        CASE
          WHEN NOT v_show_kunci AND s.tipe = 'bobot' AND jsonb_typeof(s.opsi) = 'array' THEN
            COALESCE((SELECT jsonb_agg(el - 'poin') FROM jsonb_array_elements(s.opsi) AS el), '[]'::jsonb)
          ELSE s.opsi
        END AS opsi,
        s.poin,
        s.wajib,
        CASE WHEN v_show_kunci THEN s.kunci ELSE NULL END AS kunci,
        CASE WHEN v_show_kunci THEN s.pembahasan ELSE NULL END AS pembahasan
      FROM public.osis_tes_soal s
      WHERE s.tes_id = p_tes_id
      ORDER BY s.urutan ASC, s.id ASC
    ) q;

  IF v_has_hasil THEN
    v_hasil_json := jsonb_build_object(
      'id', v_hasil.id,
      'tes_id', v_hasil.tes_id,
      'user_id', v_hasil.user_id,
      'sumber', v_hasil.sumber,
      'jawaban', v_hasil.jawaban,
      'penilaian', CASE WHEN v_kelola OR v_tampil_kunci THEN v_hasil.penilaian ELSE '{}'::jsonb END,
      'skor_otomatis', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.skor_otomatis ELSE NULL END,
      'skor_manual', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.skor_manual ELSE NULL END,
      'skor_total', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.skor_total ELSE NULL END,
      'skor_maks', v_hasil.skor_maks,
      'lulus', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.lulus ELSE NULL END,
      'status', v_hasil.status,
      'catatan_koreksi', v_hasil.catatan_koreksi,
      'percobaan_ke', v_hasil.percobaan_ke,
      'tab_switch_count', v_hasil.tab_switch_count,
      'riwayat', v_hasil.riwayat,
      'mulai_at', v_hasil.mulai_at,
      'selesai_at', v_hasil.selesai_at
    );
  END IF;

  v_tes_json := to_jsonb(v_tes) || jsonb_build_object(
    'pin_publik', CASE WHEN v_kelola THEN v_tes.pin_publik ELSE NULL END,
    'butuh_pin', (v_tes.pin_publik IS NOT NULL AND btrim(v_tes.pin_publik) <> '')
  );

  RETURN jsonb_build_object(
    'server_now', now(),
    'tes', v_tes_json,
    'soal', v_soal,
    'saya_hasil', v_hasil_json
  );
END;
$function$;

-- Hapus overload lama simpan_tes agar PostgREST selalu 1 canonical signature
DROP FUNCTION IF EXISTS public.simpan_tes(bigint, bigint, text, text, text, text, jsonb, jsonb, bigint, boolean);

CREATE OR REPLACE FUNCTION public.simpan_tes(
  p_user_id      bigint,
  p_id           bigint DEFAULT NULL,
  p_judul        text DEFAULT '',
  p_deskripsi    text DEFAULT '',
  p_kategori     text DEFAULT '',
  p_status       text DEFAULT 'draft',
  p_pengaturan   jsonb DEFAULT '{}'::jsonb,
  p_soal         jsonb DEFAULT NULL,
  p_angkatan_id  bigint DEFAULT NULL,
  p_global       boolean DEFAULT false,
  p_mode         text DEFAULT 'ujian',
  p_allow_publik boolean DEFAULT false,
  p_pin_publik   text DEFAULT NULL,
  p_kode_publik  text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang          bigint;
  v_tes_id       bigint;
  v_judul        text;
  v_deskripsi    text;
  v_kategori     text;
  v_status       text;
  v_mode         text;
  v_global       boolean;
  v_allow_pub    boolean;
  v_kode_pub     text;
  v_existing_kd  text;
  v_pin_pub      text;
  v_cfg          jsonb;
  v_durasi       integer;
  v_buka_at      timestamptz;
  v_tutup_at     timestamptz;
  v_kkm          numeric(5,2);
  v_maks_coba    integer;
  v_boleh_ulang  boolean;
  v_mode_ulang   text;
  v_layout       text;
  v_el           jsonb;
  v_ord          integer;
  v_soal_id      bigint;
  v_new_id       bigint;
  v_tipe         text;
  v_bagian       text;
  v_tanya        text;
  v_media_path   text;
  v_media_type   text;
  v_opsi         jsonb;
  v_kunci        jsonb;
  v_poin         numeric(8,2);
  v_wajib        boolean;
  v_bahas        text;
  v_keep_ids     bigint[] := '{}'::bigint[];
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'tes') THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  v_judul := left(COALESCE(NULLIF(btrim(p_judul), ''), 'Tanpa judul'), 180);
  v_deskripsi := left(btrim(COALESCE(p_deskripsi, '')), 2000);
  v_kategori := left(btrim(COALESCE(p_kategori, '')), 60);
  v_status := lower(btrim(COALESCE(p_status, 'draft')));
  IF v_status NOT IN ('draft', 'aktif', 'ditutup') THEN
    v_status := 'draft';
  END IF;

  v_mode := lower(btrim(COALESCE(p_mode, 'ujian')));
  IF v_mode NOT IN ('ujian', 'kuis', 'kuesioner') THEN
    v_mode := 'ujian';
  END IF;

  v_global := COALESCE(p_global, false);
  v_allow_pub := COALESCE(p_allow_publik, false);
  v_pin_pub := NULLIF(left(upper(regexp_replace(COALESCE(p_pin_publik, ''), '[^A-Za-z0-9]', '', 'g')), 8), '');

  -- Sanitasi kode publik kustom (opsional, 3..24 char A-Z0-9-)
  v_kode_pub := NULLIF(
    left(upper(regexp_replace(COALESCE(p_kode_publik, ''), '[^A-Za-z0-9-]', '', 'g')), 24),
    ''
  );
  IF v_kode_pub IS NOT NULL AND length(v_kode_pub) < 3 THEN
    RETURN jsonb_build_object('error', 'ERR_KODE_INVALID');
  END IF;

  IF p_pengaturan IS NULL OR jsonb_typeof(p_pengaturan) <> 'object' THEN
    p_pengaturan := '{}'::jsonb;
  END IF;

  v_durasi := 0;
  IF COALESCE(p_pengaturan->>'durasi_menit', '') ~ '^\d+$' THEN
    v_durasi := GREATEST(0, LEAST(1440, (p_pengaturan->>'durasi_menit')::integer));
  END IF;

  v_buka_at := NULL;
  IF NULLIF(btrim(COALESCE(p_pengaturan->>'buka_at', '')), '') IS NOT NULL THEN
    BEGIN
      v_buka_at := (p_pengaturan->>'buka_at')::timestamptz;
    EXCEPTION WHEN others THEN
      v_buka_at := NULL;
    END;
  END IF;

  v_tutup_at := NULL;
  IF NULLIF(btrim(COALESCE(p_pengaturan->>'tutup_at', '')), '') IS NOT NULL THEN
    BEGIN
      v_tutup_at := (p_pengaturan->>'tutup_at')::timestamptz;
    EXCEPTION WHEN others THEN
      v_tutup_at := NULL;
    END;
  END IF;

  v_kkm := 0;
  IF COALESCE(p_pengaturan->>'kkm', '') ~ '^\d+(\.\d+)?$' THEN
    v_kkm := GREATEST(0::numeric, LEAST(100::numeric, (p_pengaturan->>'kkm')::numeric));
  END IF;

  v_maks_coba := NULL;
  IF COALESCE(p_pengaturan->>'maks_percobaan', '') ~ '^\d+$' THEN
    v_maks_coba := GREATEST(0, LEAST(99, (p_pengaturan->>'maks_percobaan')::integer));
  END IF;
  IF v_maks_coba IS NULL THEN
    v_boleh_ulang := COALESCE((p_pengaturan->>'boleh_ulang')::boolean, true);
    v_maks_coba := CASE WHEN v_boleh_ulang THEN 0 ELSE 1 END;
  ELSE
    v_boleh_ulang := (v_maks_coba <> 1);
  END IF;

  v_mode_ulang := lower(btrim(COALESCE(p_pengaturan->>'mode_skor_ulang', 'terakhir')));
  IF v_mode_ulang NOT IN ('terakhir', 'tertinggi') THEN
    v_mode_ulang := 'terakhir';
  END IF;

  v_layout := lower(btrim(COALESCE(p_pengaturan->>'layout', 'focus')));
  IF v_layout NOT IN ('focus', 'list') THEN
    v_layout := 'focus';
  END IF;

  v_cfg := jsonb_build_object(
    'durasi_menit',       v_durasi,
    'buka_at',            CASE WHEN v_buka_at IS NOT NULL THEN to_char(v_buka_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') ELSE NULL END,
    'tutup_at',           CASE WHEN v_tutup_at IS NOT NULL THEN to_char(v_tutup_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') ELSE NULL END,
    'kkm',                v_kkm,
    'maks_percobaan',     v_maks_coba,
    'mode_skor_ulang',    v_mode_ulang,
    'layout',             v_layout,
    'acak_soal',          COALESCE((p_pengaturan->>'acak_soal')::boolean, false),
    'acak_opsi',          COALESCE((p_pengaturan->>'acak_opsi')::boolean, false),
    'boleh_ulang',        v_boleh_ulang,
    'tampil_nilai',       COALESCE((p_pengaturan->>'tampil_nilai')::boolean, true),
    'tampil_kunci',       COALESCE((p_pengaturan->>'tampil_kunci')::boolean, false),
    'instant_feedback',   COALESCE((p_pengaturan->>'instant_feedback')::boolean, false),
    'tampil_leaderboard', COALESCE((p_pengaturan->>'tampil_leaderboard')::boolean, false),
    'anti_cheat',         COALESCE((p_pengaturan->>'anti_cheat')::boolean, false),
    'publik_wajib_kelas', COALESCE((p_pengaturan->>'publik_wajib_kelas')::boolean, true),
    'publik_wajib_info',  COALESCE((p_pengaturan->>'publik_wajib_info')::boolean, false),
    'publik_label_info',  left(btrim(COALESCE(p_pengaturan->>'publik_label_info', '')), 40)
  );

  IF p_id IS NOT NULL AND p_id > 0 THEN
    SELECT angkatan_id, kode_publik INTO v_ang, v_existing_kd
      FROM public.osis_tes WHERE id = p_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
    END IF;
    IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;

    IF v_kode_pub IS NULL THEN
      v_kode_pub := v_existing_kd;
    END IF;
    IF v_allow_pub AND (v_kode_pub IS NULL OR btrim(v_kode_pub) = '') THEN
      v_kode_pub := public.tes_gen_kode_publik();
    END IF;
    IF v_kode_pub IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.osis_tes WHERE upper(kode_publik) = upper(v_kode_pub) AND id <> p_id
    ) THEN
      RETURN jsonb_build_object('error', 'ERR_KODE_TAKEN');
    END IF;

    UPDATE public.osis_tes
       SET judul        = v_judul,
           deskripsi    = v_deskripsi,
           kategori     = v_kategori,
           status       = v_status,
           global       = v_global,
           mode         = v_mode,
           allow_publik = v_allow_pub,
           kode_publik  = v_kode_pub,
           pin_publik   = v_pin_pub,
           pengaturan   = v_cfg,
           updated_at   = now()
     WHERE id = p_id;
    v_tes_id := p_id;
  ELSE
    v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
    IF v_ang IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;

    IF v_allow_pub AND (v_kode_pub IS NULL OR btrim(v_kode_pub) = '') THEN
      v_kode_pub := public.tes_gen_kode_publik();
    END IF;
    IF v_kode_pub IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.osis_tes WHERE upper(kode_publik) = upper(v_kode_pub)
    ) THEN
      RETURN jsonb_build_object('error', 'ERR_KODE_TAKEN');
    END IF;

    INSERT INTO public.osis_tes (
      angkatan_id, global, mode, allow_publik, kode_publik, pin_publik,
      judul, deskripsi, kategori, status, pengaturan, created_by
    ) VALUES (
      v_ang, v_global, v_mode, v_allow_pub, v_kode_pub, v_pin_pub,
      v_judul, v_deskripsi, v_kategori, v_status, v_cfg, p_user_id
    ) RETURNING id INTO v_tes_id;
  END IF;

  IF p_soal IS NOT NULL THEN
    IF jsonb_typeof(p_soal) <> 'array' THEN
      RETURN jsonb_build_object('error', 'ERR_SOAL_INVALID');
    END IF;

    v_ord := 0;
    FOR v_el IN SELECT * FROM jsonb_array_elements(p_soal) LOOP
      CONTINUE WHEN jsonb_typeof(v_el) <> 'object';
      v_ord := v_ord + 1;

      v_tipe := lower(btrim(COALESCE(v_el->>'tipe', 'pg')));
      IF v_tipe NOT IN ('pg', 'multi', 'bs', 'isian', 'essay', 'skala', 'bobot', 'matching', 'ordering') THEN
        v_tipe := 'pg';
      END IF;

      v_bagian := left(btrim(COALESCE(v_el->>'bagian', '')), 80);
      v_tanya := left(COALESCE(v_el->>'pertanyaan', ''), 4000);
      v_media_path := left(btrim(COALESCE(v_el->>'media_path', '')), 300);
      v_media_type := lower(btrim(COALESCE(v_el->>'media_type', '')));
      IF v_media_path = '' OR v_media_type NOT IN ('image', 'audio') THEN
        IF v_media_path = '' THEN v_media_type := ''; END IF;
        IF v_media_type NOT IN ('', 'image', 'audio') THEN v_media_type := ''; END IF;
      END IF;

      v_opsi := COALESCE(v_el->'opsi', '[]'::jsonb);
      IF v_tipe IN ('pg', 'multi', 'bs', 'bobot', 'ordering') THEN
        IF jsonb_typeof(v_opsi) <> 'array' THEN v_opsi := '[]'::jsonb; END IF;
      ELSE
        IF jsonb_typeof(v_opsi) <> 'object' THEN v_opsi := '{}'::jsonb; END IF;
      END IF;

      v_kunci := CASE
        WHEN jsonb_typeof(v_el->'kunci') = 'object' THEN v_el->'kunci'
        ELSE '{}'::jsonb
      END;

      v_poin := 10;
      IF COALESCE(v_el->>'poin', '') ~ '^\d+(\.\d+)?$' THEN
        v_poin := GREATEST(0::numeric, LEAST(10000::numeric, (v_el->>'poin')::numeric));
      END IF;
      IF v_tipe = 'bobot' AND jsonb_typeof(v_opsi) = 'array' THEN
        SELECT COALESCE(MAX(
          CASE WHEN COALESCE(o->>'poin', '') ~ '^\d+(\.\d+)?$' THEN GREATEST(0::numeric, (o->>'poin')::numeric) ELSE 0 END
        ), 0)
          INTO v_poin
          FROM jsonb_array_elements(v_opsi) AS o;
      END IF;

      v_wajib := COALESCE((v_el->>'wajib')::boolean, true);
      v_bahas := left(COALESCE(v_el->>'pembahasan', ''), 4000);

      v_soal_id := NULL;
      IF COALESCE(v_el->>'id', '') ~ '^\d+$' THEN
        v_soal_id := (v_el->>'id')::bigint;
      END IF;

      IF v_soal_id IS NOT NULL THEN
        UPDATE public.osis_tes_soal
           SET urutan     = v_ord * 10,
               tipe       = v_tipe,
               bagian     = v_bagian,
               pertanyaan = v_tanya,
               media_path = v_media_path,
               media_type = v_media_type,
               opsi       = v_opsi,
               kunci      = v_kunci,
               poin       = v_poin,
               wajib      = v_wajib,
               pembahasan = v_bahas,
               updated_at = now()
         WHERE id = v_soal_id AND tes_id = v_tes_id
         RETURNING id INTO v_new_id;

        IF v_new_id IS NOT NULL THEN
          v_keep_ids := array_append(v_keep_ids, v_new_id);
          CONTINUE;
        END IF;
      END IF;

      INSERT INTO public.osis_tes_soal (
        tes_id, angkatan_id, urutan, tipe, bagian, pertanyaan,
        media_path, media_type, opsi, kunci, poin, wajib, pembahasan
      ) VALUES (
        v_tes_id, v_ang, v_ord * 10, v_tipe, v_bagian, v_tanya,
        v_media_path, v_media_type, v_opsi, v_kunci, v_poin, v_wajib, v_bahas
      ) RETURNING id INTO v_new_id;

      v_keep_ids := array_append(v_keep_ids, v_new_id);
    END LOOP;

    DELETE FROM public.osis_tes_soal
     WHERE tes_id = v_tes_id
       AND NOT (id = ANY(v_keep_ids));
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_tes_id,
    'kode_publik', v_kode_pub
  );
END;
$function$;

-- Duplikat Quiz (1 klik -> draft baru lengkap dengan seluruh soal)
CREATE OR REPLACE FUNCTION public.duplikat_tes(
  p_user_id    bigint,
  p_tes_id     bigint,
  p_judul_baru text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_src    public.osis_tes%ROWTYPE;
  v_ang    bigint;
  v_new_id bigint;
  v_judul  text;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'tes') THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  SELECT * INTO v_src FROM public.osis_tes WHERE id = p_tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  IF NOT v_src.global AND NOT public.osis_boleh_angkatan(p_user_id, v_src.angkatan_id) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  v_ang := public.osis_target_angkatan(p_user_id, v_src.angkatan_id);
  IF v_ang IS NULL THEN v_ang := v_src.angkatan_id; END IF;

  v_judul := left(
    COALESCE(NULLIF(btrim(p_judul_baru), ''), v_src.judul || ' (Salinan)'),
    180
  );

  INSERT INTO public.osis_tes (
    angkatan_id, global, mode, allow_publik, kode_publik, pin_publik,
    judul, deskripsi, kategori, status, pengaturan, created_by
  ) VALUES (
    v_ang, v_src.global, v_src.mode, false, NULL, NULL,
    v_judul, v_src.deskripsi, v_src.kategori, 'draft', v_src.pengaturan, p_user_id
  ) RETURNING id INTO v_new_id;

  INSERT INTO public.osis_tes_soal (
    tes_id, angkatan_id, urutan, tipe, bagian, pertanyaan,
    media_path, media_type, opsi, kunci, poin, wajib, pembahasan
  )
  SELECT
    v_new_id, v_ang, s.urutan, s.tipe, s.bagian, s.pertanyaan,
    s.media_path, s.media_type, s.opsi, s.kunci, s.poin, s.wajib, s.pembahasan
  FROM public.osis_tes_soal s
  WHERE s.tes_id = p_tes_id
  ORDER BY s.urutan ASC, s.id ASC;

  RETURN jsonb_build_object('ok', true, 'id', v_new_id);
END;
$function$;

-- Submit internal (drop overload 4 param lama -> canonical 5 param)
DROP FUNCTION IF EXISTS public.submit_tes(bigint, bigint, jsonb, timestamptz);

CREATE OR REPLACE FUNCTION public.submit_tes(
  p_user_id    bigint,
  p_tes_id     bigint,
  p_jawaban    jsonb DEFAULT '{}'::jsonb,
  p_mulai_at   timestamptz DEFAULT NULL,
  p_tab_switch integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tes          public.osis_tes%ROWTYPE;
  v_old          public.osis_tes_hasil%ROWTYPE;
  v_has_old      boolean := false;
  v_kelola       boolean := false;
  v_tampil_nilai boolean := true;
  v_buka_at      timestamptz;
  v_tutup_at     timestamptz;
  v_mulai_at     timestamptz;
  v_kkm          numeric(5,2) := 0;
  v_maks_coba    integer := 0;
  v_mode_ulang   text := 'terakhir';
  v_calc         jsonb;
  v_skor_auto    numeric(10,2);
  v_skor_maks    numeric(10,2);
  v_has_manual   boolean;
  v_status_hasil text;
  v_lulus        boolean := NULL;
  v_riwayat      jsonb := '[]'::jsonb;
  v_dur_old      integer;
  v_hasil_id     bigint;
  v_keep_old     boolean := false;
  v_tab_sw       integer := GREATEST(0, LEAST(9999, COALESCE(p_tab_switch, 0)));
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_tes FROM public.osis_tes WHERE id = p_tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  IF NOT v_tes.global AND NOT COALESCE(v_tes.allow_publik, false) AND NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  v_kelola := public.osis_bisa(p_user_id, 'tes');
  IF v_tes.status <> 'aktif' THEN
    RETURN jsonb_build_object('error', 'ERR_TES_TUTUP');
  END IF;

  IF NULLIF(btrim(COALESCE(v_tes.pengaturan->>'buka_at', '')), '') IS NOT NULL THEN
    BEGIN
      v_buka_at := (v_tes.pengaturan->>'buka_at')::timestamptz;
    EXCEPTION WHEN others THEN v_buka_at := NULL;
    END;
    IF v_buka_at IS NOT NULL AND now() < v_buka_at THEN
      RETURN jsonb_build_object('error', 'ERR_BELUM_BUKA');
    END IF;
  END IF;

  IF NULLIF(btrim(COALESCE(v_tes.pengaturan->>'tutup_at', '')), '') IS NOT NULL THEN
    BEGIN
      v_tutup_at := (v_tes.pengaturan->>'tutup_at')::timestamptz;
    EXCEPTION WHEN others THEN v_tutup_at := NULL;
    END;
    IF v_tutup_at IS NOT NULL AND now() > v_tutup_at + interval '2 minutes' THEN
      RETURN jsonb_build_object('error', 'ERR_BATAS_WAKTU');
    END IF;
  END IF;

  v_tampil_nilai := COALESCE((v_tes.pengaturan->>'tampil_nilai')::boolean, true);
  IF COALESCE(v_tes.pengaturan->>'kkm', '') ~ '^\d+(\.\d+)?$' THEN
    v_kkm := GREATEST(0::numeric, LEAST(100::numeric, (v_tes.pengaturan->>'kkm')::numeric));
  END IF;
  IF COALESCE(v_tes.pengaturan->>'maks_percobaan', '') ~ '^\d+$' THEN
    v_maks_coba := GREATEST(0, LEAST(99, (v_tes.pengaturan->>'maks_percobaan')::integer));
  ELSE
    v_maks_coba := CASE WHEN COALESCE((v_tes.pengaturan->>'boleh_ulang')::boolean, true) THEN 0 ELSE 1 END;
  END IF;
  v_mode_ulang := lower(btrim(COALESCE(v_tes.pengaturan->>'mode_skor_ulang', 'terakhir')));

  SELECT * INTO v_old
    FROM public.osis_tes_hasil
   WHERE tes_id = p_tes_id AND user_id = p_user_id
   LIMIT 1;
  v_has_old := FOUND;

  IF v_has_old AND v_maks_coba > 0 AND v_old.percobaan_ke >= v_maks_coba THEN
    RETURN jsonb_build_object('error', 'ERR_SUDAH_MENGERJAKAN');
  END IF;

  v_calc := public.tes_hitung_skor(p_tes_id, p_jawaban);
  v_skor_auto := COALESCE((v_calc->>'skor_auto')::numeric, 0);
  v_skor_maks := COALESCE((v_calc->>'skor_maks')::numeric, 0);
  v_has_manual := COALESCE((v_calc->>'has_manual')::boolean, false);
  v_status_hasil := CASE WHEN v_has_manual THEN 'menunggu_koreksi' ELSE 'selesai' END;
  IF NOT v_has_manual AND v_kkm > 0 AND v_skor_maks > 0 THEN
    v_lulus := ((v_skor_auto / v_skor_maks) * 100 >= v_kkm);
  END IF;

  v_mulai_at := CASE WHEN p_mulai_at IS NULL THEN NULL ELSE LEAST(p_mulai_at, now()) END;

  IF v_has_old THEN
    v_dur_old := CASE
      WHEN v_old.mulai_at IS NOT NULL THEN GREATEST(0, EXTRACT(EPOCH FROM (v_old.selesai_at - v_old.mulai_at))::integer)
      ELSE NULL
    END;
    v_riwayat := COALESCE(v_old.riwayat, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'percobaan_ke', v_old.percobaan_ke,
        'skor_total', v_old.skor_total,
        'skor_maks', v_old.skor_maks,
        'status', v_old.status,
        'lulus', v_old.lulus,
        'durasi_detik', v_dur_old,
        'tab_switch_count', v_old.tab_switch_count,
        'selesai_at', v_old.selesai_at
      )
    );
    IF jsonb_array_length(v_riwayat) > 20 THEN
      SELECT COALESCE(jsonb_agg(el), '[]'::jsonb) INTO v_riwayat
        FROM (SELECT el FROM jsonb_array_elements(v_riwayat) WITH ORDINALITY AS t(el, ord)
              ORDER BY ord DESC LIMIT 20) sub;
    END IF;

    -- Jika mode tertinggi & tidak ada essay & skor lama lebih tinggi, simpan percobaan baru ke riwayat tapi pertahankan skor tertinggi
    IF v_mode_ulang = 'tertinggi' AND NOT v_has_manual AND v_old.status = 'selesai' AND v_old.skor_total > v_skor_auto THEN
      v_keep_old := true;
    END IF;

    IF v_keep_old THEN
      UPDATE public.osis_tes_hasil
         SET percobaan_ke = v_old.percobaan_ke + 1,
             riwayat      = v_riwayat,
             updated_at   = now()
       WHERE id = v_old.id
       RETURNING id INTO v_hasil_id;
    ELSE
      UPDATE public.osis_tes_hasil
         SET jawaban          = v_calc->'jawaban',
             penilaian        = v_calc->'penilaian',
             skor_otomatis    = v_skor_auto,
             skor_manual      = 0,
             skor_total       = v_skor_auto,
             skor_maks        = v_skor_maks,
             status           = v_status_hasil,
             lulus            = v_lulus,
             catatan_koreksi  = '',
             dikoreksi_oleh   = NULL,
             percobaan_ke     = v_old.percobaan_ke + 1,
             tab_switch_count = v_tab_sw,
             riwayat          = v_riwayat,
             mulai_at         = v_mulai_at,
             selesai_at       = now(),
             updated_at       = now()
       WHERE id = v_old.id
       RETURNING id INTO v_hasil_id;
    END IF;
  ELSE
    INSERT INTO public.osis_tes_hasil (
      tes_id, angkatan_id, user_id, sumber, jawaban, penilaian,
      skor_otomatis, skor_manual, skor_total, skor_maks,
      status, lulus, catatan_koreksi, dikoreksi_oleh, percobaan_ke,
      tab_switch_count, riwayat, mulai_at, selesai_at, updated_at
    ) VALUES (
      p_tes_id, v_tes.angkatan_id, p_user_id, 'internal',
      v_calc->'jawaban', v_calc->'penilaian',
      v_skor_auto, 0, v_skor_auto, v_skor_maks,
      v_status_hasil, v_lulus, '', NULL, 1,
      v_tab_sw, '[]'::jsonb, v_mulai_at, now(), now()
    ) RETURNING id INTO v_hasil_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'hasil_id', v_hasil_id,
    'status', v_status_hasil,
    'tampil_nilai', v_tampil_nilai,
    'skor_total', CASE WHEN v_kelola OR v_tampil_nilai THEN CASE WHEN v_keep_old THEN v_old.skor_total ELSE v_skor_auto END ELSE NULL END,
    'skor_maks', CASE WHEN v_keep_old THEN v_old.skor_maks ELSE v_skor_maks END,
    'lulus', CASE WHEN v_kelola OR v_tampil_nilai THEN CASE WHEN v_keep_old THEN v_old.lulus ELSE v_lulus END ELSE NULL END,
    'pertahankan_tertinggi', v_keep_old
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.tes_hasil_list(
  p_user_id bigint,
  p_tes_id  bigint
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tes public.osis_tes%ROWTYPE;
  v_res jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'tes') THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  SELECT * INTO v_tes FROM public.osis_tes WHERE id = p_tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  IF NOT v_tes.global AND NOT COALESCE(v_tes.allow_publik, false) AND NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_res
    FROM (
      SELECT
        h.id,
        h.tes_id,
        h.user_id,
        h.sumber,
        CASE
          WHEN h.user_id IS NOT NULL THEN COALESCE(NULLIF(btrim(u.nama), ''), u.username, 'Pengurus #' || h.user_id)
          ELSE COALESCE(NULLIF(btrim(h.peserta_nama), ''), 'Peserta Publik')
        END AS nama,
        COALESCE(u.username, '') AS username,
        COALESCE(u.jabatan, '') AS jabatan,
        COALESCE(h.peserta_kelas, '') AS kelas,
        COALESCE(h.peserta_info, '') AS peserta_info,
        COALESCE(h.device_id, '') AS device_id,
        h.skor_otomatis,
        h.skor_manual,
        h.skor_total,
        h.skor_maks,
        h.lulus,
        h.status,
        h.catatan_koreksi,
        h.percobaan_ke,
        h.tab_switch_count,
        h.riwayat,
        h.mulai_at,
        h.selesai_at,
        h.jawaban,
        h.penilaian
      FROM public.osis_tes_hasil h
      LEFT JOIN public.osis_users u ON u.id = h.user_id
      WHERE h.tes_id = p_tes_id
      ORDER BY h.skor_total DESC, h.selesai_at ASC, h.id ASC
    ) q;

  RETURN v_res;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tes_hasil_detail(
  p_user_id  bigint,
  p_hasil_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_hasil        public.osis_tes_hasil%ROWTYPE;
  v_tes          public.osis_tes%ROWTYPE;
  v_kelola       boolean := false;
  v_tampil_nilai boolean := true;
  v_tampil_kunci boolean := false;
  v_show_kunci   boolean := false;
  v_peserta      jsonb;
  v_soal         jsonb;
  v_tes_json     jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_hasil FROM public.osis_tes_hasil WHERE id = p_hasil_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  SELECT * INTO v_tes FROM public.osis_tes WHERE id = v_hasil.tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  v_kelola := public.osis_bisa(p_user_id, 'tes');
  IF NOT v_kelola AND (v_hasil.user_id IS NULL OR v_hasil.user_id <> p_user_id) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  IF v_hasil.user_id = p_user_id THEN
    IF NOT v_tes.global AND NOT COALESCE(v_tes.allow_publik, false) AND NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  ELSE
    IF NOT v_tes.global AND NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  v_tampil_nilai := COALESCE((v_tes.pengaturan->>'tampil_nilai')::boolean, true);
  v_tampil_kunci := COALESCE((v_tes.pengaturan->>'tampil_kunci')::boolean, false);
  v_show_kunci := v_kelola OR v_tampil_kunci;

  IF v_hasil.user_id IS NOT NULL THEN
    SELECT jsonb_build_object(
      'id', u.id,
      'sumber', v_hasil.sumber,
      'nama', COALESCE(NULLIF(btrim(u.nama), ''), u.username, 'Pengurus'),
      'username', COALESCE(u.username, ''),
      'jabatan', COALESCE(u.jabatan, ''),
      'kelas', COALESCE(v_hasil.peserta_kelas, ''),
      'info', COALESCE(v_hasil.peserta_info, '')
    )
      INTO v_peserta
      FROM public.osis_users u
     WHERE u.id = v_hasil.user_id;
  ELSE
    v_peserta := jsonb_build_object(
      'id', NULL,
      'sumber', 'publik',
      'nama', COALESCE(NULLIF(btrim(v_hasil.peserta_nama), ''), 'Peserta Publik'),
      'username', '',
      'jabatan', '',
      'kelas', COALESCE(v_hasil.peserta_kelas, ''),
      'info', COALESCE(v_hasil.peserta_info, '')
    );
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_soal
    FROM (
      SELECT
        s.id,
        s.tes_id,
        s.urutan,
        s.tipe,
        s.bagian,
        s.pertanyaan,
        s.media_path,
        s.media_type,
        CASE
          WHEN NOT v_show_kunci AND s.tipe = 'bobot' AND jsonb_typeof(s.opsi) = 'array' THEN
            COALESCE((SELECT jsonb_agg(el - 'poin') FROM jsonb_array_elements(s.opsi) AS el), '[]'::jsonb)
          ELSE s.opsi
        END AS opsi,
        s.poin,
        s.wajib,
        CASE WHEN v_show_kunci THEN s.kunci ELSE NULL END AS kunci,
        CASE WHEN v_show_kunci THEN s.pembahasan ELSE NULL END AS pembahasan
      FROM public.osis_tes_soal s
      WHERE s.tes_id = v_tes.id
      ORDER BY s.urutan ASC, s.id ASC
    ) q;

  v_tes_json := to_jsonb(v_tes) || jsonb_build_object(
    'pin_publik', CASE WHEN v_kelola THEN v_tes.pin_publik ELSE NULL END,
    'butuh_pin', (v_tes.pin_publik IS NOT NULL AND btrim(v_tes.pin_publik) <> '')
  );

  RETURN jsonb_build_object(
    'tes', v_tes_json,
    'peserta', COALESCE(v_peserta, jsonb_build_object('id', v_hasil.user_id, 'sumber', v_hasil.sumber, 'nama', 'Peserta')),
    'soal', v_soal,
    'hasil', jsonb_build_object(
      'id', v_hasil.id,
      'tes_id', v_hasil.tes_id,
      'user_id', v_hasil.user_id,
      'sumber', v_hasil.sumber,
      'jawaban', v_hasil.jawaban,
      'penilaian', CASE WHEN v_kelola OR v_tampil_kunci THEN v_hasil.penilaian ELSE '{}'::jsonb END,
      'skor_otomatis', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.skor_otomatis ELSE NULL END,
      'skor_manual', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.skor_manual ELSE NULL END,
      'skor_total', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.skor_total ELSE NULL END,
      'skor_maks', v_hasil.skor_maks,
      'lulus', CASE WHEN v_kelola OR v_tampil_nilai THEN v_hasil.lulus ELSE NULL END,
      'status', v_hasil.status,
      'catatan_koreksi', v_hasil.catatan_koreksi,
      'percobaan_ke', v_hasil.percobaan_ke,
      'tab_switch_count', v_hasil.tab_switch_count,
      'riwayat', v_hasil.riwayat,
      'mulai_at', v_hasil.mulai_at,
      'selesai_at', v_hasil.selesai_at
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.koreksi_tes(
  p_user_id  bigint,
  p_hasil_id bigint,
  p_koreksi  jsonb DEFAULT '{}'::jsonb,
  p_catatan  text DEFAULT '',
  p_selesai  boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_hasil       public.osis_tes_hasil%ROWTYPE;
  v_tes         public.osis_tes%ROWTYPE;
  v_soal        record;
  v_penilaian   jsonb;
  v_item        jsonb;
  v_kitem       jsonb;
  v_poin        numeric(10,2);
  v_cat         text;
  v_manual      boolean;
  v_benar       boolean;
  v_skor_auto   numeric(10,2) := 0;
  v_skor_manual numeric(10,2) := 0;
  v_skor_maks   numeric(10,2) := 0;
  v_status      text;
  v_kkm         numeric(5,2) := 0;
  v_lulus       boolean := NULL;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF NOT public.osis_bisa(p_user_id, 'tes') THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  SELECT * INTO v_hasil FROM public.osis_tes_hasil WHERE id = p_hasil_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  SELECT * INTO v_tes FROM public.osis_tes WHERE id = v_hasil.tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  IF NOT v_tes.global AND NOT COALESCE(v_tes.allow_publik, false) AND NOT public.osis_boleh_angkatan(p_user_id, v_tes.angkatan_id) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  IF p_koreksi IS NULL OR jsonb_typeof(p_koreksi) <> 'object' THEN
    p_koreksi := '{}'::jsonb;
  END IF;

  v_penilaian := COALESCE(v_hasil.penilaian, '{}'::jsonb);

  FOR v_soal IN
    SELECT * FROM public.osis_tes_soal
     WHERE tes_id = v_tes.id
     ORDER BY urutan ASC, id ASC
  LOOP
    v_item := COALESCE(v_penilaian -> (v_soal.id::text), '{}'::jsonb);
    v_manual := COALESCE((v_item->>'manual')::boolean, v_soal.tipe = 'essay');
    v_poin := 0;
    IF COALESCE(v_item->>'poin', '') ~ '^\d+(\.\d+)?$' THEN
      v_poin := (v_item->>'poin')::numeric;
    END IF;
    v_cat := COALESCE(v_item->>'catatan', '');
    v_benar := CASE
      WHEN v_item->>'benar' = 'true' THEN true
      WHEN v_item->>'benar' = 'false' THEN false
      ELSE NULL
    END;

    v_kitem := p_koreksi -> (v_soal.id::text);
    IF jsonb_typeof(v_kitem) = 'object' THEN
      v_manual := true;
      IF COALESCE(v_kitem->>'poin', '') ~ '^\d+(\.\d+)?$' THEN
        v_poin := GREATEST(0::numeric, LEAST(v_soal.poin, (v_kitem->>'poin')::numeric));
      END IF;
      v_cat := left(btrim(COALESCE(v_kitem->>'catatan', v_cat)), 500);
      v_benar := CASE
        WHEN v_soal.poin > 0 AND v_poin >= v_soal.poin THEN true
        WHEN v_soal.poin > 0 AND v_poin = 0 THEN false
        ELSE NULL
      END;
    END IF;

    v_penilaian := v_penilaian || jsonb_build_object(
      v_soal.id::text,
      jsonb_build_object(
        'poin', v_poin,
        'maks', v_soal.poin,
        'benar', v_benar,
        'manual', v_manual,
        'catatan', v_cat
      )
    );

    IF v_soal.poin > 0 THEN
      IF v_soal.tipe = 'essay' OR v_manual THEN
        v_skor_maks := v_skor_maks + v_soal.poin;
        v_skor_manual := v_skor_manual + v_poin;
      ELSE
        IF v_benar IS NOT NULL OR v_soal.tipe = 'bobot' THEN
          v_skor_maks := v_skor_maks + v_soal.poin;
          v_skor_auto := v_skor_auto + v_poin;
        END IF;
      END IF;
    END IF;
  END LOOP;

  v_status := CASE WHEN COALESCE(p_selesai, true) THEN 'selesai' ELSE 'menunggu_koreksi' END;
  IF COALESCE(v_tes.pengaturan->>'kkm', '') ~ '^\d+(\.\d+)?$' THEN
    v_kkm := GREATEST(0::numeric, LEAST(100::numeric, (v_tes.pengaturan->>'kkm')::numeric));
  END IF;
  IF v_status = 'selesai' AND v_kkm > 0 AND v_skor_maks > 0 THEN
    v_lulus := (((v_skor_auto + v_skor_manual) / v_skor_maks) * 100 >= v_kkm);
  END IF;

  UPDATE public.osis_tes_hasil
     SET penilaian       = v_penilaian,
         skor_otomatis   = v_skor_auto,
         skor_manual     = v_skor_manual,
         skor_total      = v_skor_auto + v_skor_manual,
         skor_maks       = v_skor_maks,
         status          = v_status,
         lulus           = v_lulus,
         catatan_koreksi = left(btrim(COALESCE(p_catatan, '')), 1000),
         dikoreksi_oleh  = p_user_id,
         updated_at      = now()
   WHERE id = p_hasil_id;

  RETURN jsonb_build_object(
    'ok', true,
    'id', p_hasil_id,
    'skor_total', v_skor_auto + v_skor_manual,
    'skor_maks', v_skor_maks,
    'lulus', v_lulus,
    'status', v_status
  );
END;
$function$;

-- Leaderboard aman (hanya nama, kelas/jabatan, skor, durasi)
CREATE OR REPLACE FUNCTION public.tes_leaderboard(
  p_user_id bigint,
  p_tes_id  bigint
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tes    public.osis_tes%ROWTYPE;
  v_kelola boolean := false;
  v_res    jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_tes FROM public.osis_tes WHERE id = p_tes_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  v_kelola := public.osis_bisa(p_user_id, 'tes');
  IF NOT v_kelola AND NOT COALESCE((v_tes.pengaturan->>'tampil_leaderboard')::boolean, false) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_res
    FROM (
      SELECT
        h.id,
        h.sumber,
        (h.user_id = p_user_id) AS is_me,
        CASE
          WHEN h.user_id IS NOT NULL THEN COALESCE(NULLIF(btrim(u.nama), ''), u.username, 'Pengurus')
          ELSE COALESCE(NULLIF(btrim(h.peserta_nama), ''), 'Peserta')
        END AS nama,
        CASE
          WHEN h.user_id IS NOT NULL THEN COALESCE(NULLIF(btrim(u.jabatan), ''), 'Pengurus OSIS')
          ELSE COALESCE(NULLIF(btrim(h.peserta_kelas), ''), 'Umum')
        END AS sub_label,
        h.skor_total,
        h.skor_maks,
        h.lulus,
        h.status,
        CASE
          WHEN h.mulai_at IS NOT NULL THEN GREATEST(0, EXTRACT(EPOCH FROM (h.selesai_at - h.mulai_at))::integer)
          ELSE NULL
        END AS durasi_detik,
        h.selesai_at
      FROM public.osis_tes_hasil h
      LEFT JOIN public.osis_users u ON u.id = h.user_id
      WHERE h.tes_id = p_tes_id
      ORDER BY
        h.skor_total DESC,
        CASE WHEN h.mulai_at IS NOT NULL THEN EXTRACT(EPOCH FROM (h.selesai_at - h.mulai_at)) ELSE 9999999 END ASC,
        h.selesai_at ASC
      LIMIT 50
    ) q;

  RETURN v_res;
END;
$function$;

-- ================= 6. RPC PUBLIK (ANON + AUTHENTICATED) =================
CREATE OR REPLACE FUNCTION public.quiz_publik_info(
  p_kode      text,
  p_device_id text DEFAULT '',
  p_pin       text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kode          text := upper(btrim(COALESCE(p_kode, '')));
  v_dev           text := left(btrim(COALESCE(p_device_id, '')), 120);
  v_pin_in        text := upper(regexp_replace(COALESCE(p_pin, ''), '[^A-Za-z0-9]', '', 'g'));
  v_tes           public.osis_tes%ROWTYPE;
  v_butuh_pin     boolean := false;
  v_pin_valid     boolean := true;
  v_buka_at       timestamptz := NULL;
  v_tutup_at      timestamptz := NULL;
  v_tampil_nilai  boolean := true;
  v_tampil_kunci  boolean := false;
  v_instant_fb    boolean := false;
  v_show_kunci    boolean := false;
  v_soal_count    integer := 0;
  v_poin_maks     numeric(10,2) := 0;
  v_soal          jsonb := '[]'::jsonb;
  v_uid           bigint;
  v_u             record;
  v_me            jsonb := NULL;
  v_my_results    jsonb := '[]'::jsonb;
  v_leaderboard   jsonb := '[]'::jsonb;
  v_status_akses  text := 'OK';
BEGIN
  IF v_kode = '' THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  SELECT * INTO v_tes
    FROM public.osis_tes
   WHERE upper(kode_publik) = v_kode
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;

  IF NOT COALESCE(v_tes.allow_publik, false) THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_PUBLIC');
  END IF;

  SELECT count(*)::int, COALESCE(sum(poin), 0)
    INTO v_soal_count, v_poin_maks
    FROM public.osis_tes_soal
   WHERE tes_id = v_tes.id;

  IF NULLIF(btrim(COALESCE(v_tes.pengaturan->>'buka_at', '')), '') IS NOT NULL THEN
    BEGIN v_buka_at := (v_tes.pengaturan->>'buka_at')::timestamptz;
    EXCEPTION WHEN others THEN v_buka_at := NULL;
    END;
  END IF;
  IF NULLIF(btrim(COALESCE(v_tes.pengaturan->>'tutup_at', '')), '') IS NOT NULL THEN
    BEGIN v_tutup_at := (v_tes.pengaturan->>'tutup_at')::timestamptz;
    EXCEPTION WHEN others THEN v_tutup_at := NULL;
    END;
  END IF;

  IF v_tes.status <> 'aktif' THEN
    v_status_akses := 'CLOSED';
  ELSIF v_buka_at IS NOT NULL AND now() < v_buka_at THEN
    v_status_akses := 'NOT_STARTED';
  ELSIF v_tutup_at IS NOT NULL AND now() >= v_tutup_at THEN
    v_status_akses := 'CLOSED';
  END IF;

  v_butuh_pin := (v_tes.pin_publik IS NOT NULL AND btrim(v_tes.pin_publik) <> '');
  IF v_butuh_pin THEN
    v_pin_valid := (v_pin_in <> '' AND upper(btrim(v_tes.pin_publik)) = v_pin_in);
  END IF;

  v_tampil_nilai := COALESCE((v_tes.pengaturan->>'tampil_nilai')::boolean, true);
  v_tampil_kunci := COALESCE((v_tes.pengaturan->>'tampil_kunci')::boolean, false);
  v_instant_fb   := COALESCE((v_tes.pengaturan->>'instant_feedback')::boolean, false);
  v_show_kunci   := (v_instant_fb AND v_tampil_kunci);

  -- Deteksi akun pengurus OSIS jika sedang login
  v_uid := public.osis_id_dari_auth();
  IF v_uid IS NOT NULL THEN
    SELECT u.id, u.nama, u.username, u.jabatan, u.angkatan
      INTO v_u
      FROM public.osis_users u
     WHERE u.id = v_uid;
    IF FOUND THEN
      v_me := jsonb_build_object(
        'id', v_u.id,
        'nama', COALESCE(NULLIF(btrim(v_u.nama), ''), v_u.username),
        'jabatan', COALESCE(v_u.jabatan, ''),
        'angkatan', COALESCE(v_u.angkatan, '')
      );
    END IF;
  END IF;

  -- Riwayat hasil di perangkat ini / akun ini untuk quiz ini
  IF v_uid IS NOT NULL OR v_dev <> '' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
      INTO v_my_results
      FROM (
        SELECT
          h.id,
          h.sumber,
          CASE WHEN h.user_id IS NOT NULL THEN COALESCE(v_me->>'nama', 'Pengurus') ELSE h.peserta_nama END AS nama,
          h.peserta_kelas AS kelas,
          h.status,
          CASE WHEN v_tampil_nilai THEN h.skor_total ELSE NULL END AS skor_total,
          h.skor_maks,
          CASE WHEN v_tampil_nilai THEN h.lulus ELSE NULL END AS lulus,
          h.percobaan_ke,
          h.mulai_at,
          h.selesai_at
        FROM public.osis_tes_hasil h
        WHERE h.tes_id = v_tes.id
          AND (
            (v_uid IS NOT NULL AND h.user_id = v_uid)
            OR (v_dev <> '' AND h.user_id IS NULL AND h.device_id = v_dev)
          )
        ORDER BY h.selesai_at DESC
        LIMIT 10
      ) q;
  END IF;

  -- Hanya kirim daftar soal jika status OK dan PIN valid (atau tanpa PIN)
  IF v_status_akses = 'OK' AND v_pin_valid THEN
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
      INTO v_soal
      FROM (
        SELECT
          s.id,
          s.tes_id,
          s.urutan,
          s.tipe,
          s.bagian,
          s.pertanyaan,
          s.media_path,
          s.media_type,
          CASE
            WHEN NOT v_show_kunci AND s.tipe = 'bobot' AND jsonb_typeof(s.opsi) = 'array' THEN
              COALESCE((SELECT jsonb_agg(el - 'poin') FROM jsonb_array_elements(s.opsi) AS el), '[]'::jsonb)
            ELSE s.opsi
          END AS opsi,
          s.poin,
          s.wajib,
          CASE WHEN v_show_kunci THEN s.kunci ELSE NULL END AS kunci,
          CASE WHEN v_show_kunci THEN s.pembahasan ELSE NULL END AS pembahasan
        FROM public.osis_tes_soal s
        WHERE s.tes_id = v_tes.id
        ORDER BY s.urutan ASC, s.id ASC
      ) q;
  END IF;

  -- Leaderboard publik jika diaktifkan
  IF COALESCE((v_tes.pengaturan->>'tampil_leaderboard')::boolean, false) AND v_pin_valid THEN
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
      INTO v_leaderboard
      FROM (
        SELECT
          h.id,
          h.sumber,
          ((v_uid IS NOT NULL AND h.user_id = v_uid) OR (v_dev <> '' AND h.user_id IS NULL AND h.device_id = v_dev)) AS is_me,
          CASE
            WHEN h.user_id IS NOT NULL THEN COALESCE(NULLIF(btrim(u.nama), ''), u.username, 'Pengurus')
            ELSE COALESCE(NULLIF(btrim(h.peserta_nama), ''), 'Peserta')
          END AS nama,
          CASE
            WHEN h.user_id IS NOT NULL THEN COALESCE(NULLIF(btrim(u.jabatan), ''), 'Pengurus OSIS')
            ELSE COALESCE(NULLIF(btrim(h.peserta_kelas), ''), 'Umum')
          END AS sub_label,
          h.skor_total,
          h.skor_maks,
          h.lulus,
          h.status,
          CASE
            WHEN h.mulai_at IS NOT NULL THEN GREATEST(0, EXTRACT(EPOCH FROM (h.selesai_at - h.mulai_at))::integer)
            ELSE NULL
          END AS durasi_detik,
          h.selesai_at
        FROM public.osis_tes_hasil h
        LEFT JOIN public.osis_users u ON u.id = h.user_id
        WHERE h.tes_id = v_tes.id
        ORDER BY
          h.skor_total DESC,
          CASE WHEN h.mulai_at IS NOT NULL THEN EXTRACT(EPOCH FROM (h.selesai_at - h.mulai_at)) ELSE 9999999 END ASC,
          h.selesai_at ASC
        LIMIT 30
      ) q;
  END IF;

  RETURN jsonb_build_object(
    'status', v_status_akses,
    'server_now', now(),
    'butuh_pin', v_butuh_pin,
    'pin_valid', v_pin_valid,
    'tes', jsonb_build_object(
      'id', v_tes.id,
      'kode_publik', v_tes.kode_publik,
      'mode', v_tes.mode,
      'judul', v_tes.judul,
      'deskripsi', v_tes.deskripsi,
      'kategori', v_tes.kategori,
      'status', v_tes.status,
      'pengaturan', v_tes.pengaturan,
      'soal_count', v_soal_count,
      'poin_maks', v_poin_maks
    ),
    'soal', v_soal,
    'me', v_me,
    'my_results', v_my_results,
    'leaderboard', v_leaderboard
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.quiz_publik_submit(
  p_kode       text,
  p_nama       text DEFAULT '',
  p_kelas      text DEFAULT '',
  p_info       text DEFAULT '',
  p_pin        text DEFAULT '',
  p_device_id  text DEFAULT '',
  p_jawaban    jsonb DEFAULT '{}'::jsonb,
  p_mulai_at   timestamptz DEFAULT NULL,
  p_tab_switch integer DEFAULT 0,
  p_pakai_akun boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kode          text := upper(btrim(COALESCE(p_kode, '')));
  v_nama          text := left(btrim(COALESCE(p_nama, '')), 80);
  v_kelas         text := left(btrim(COALESCE(p_kelas, '')), 60);
  v_info          text := left(btrim(COALESCE(p_info, '')), 120);
  v_pin_in        text := upper(regexp_replace(COALESCE(p_pin, ''), '[^A-Za-z0-9]', '', 'g'));
  v_dev           text := left(btrim(COALESCE(p_device_id, '')), 120);
  v_tab_sw        integer := GREATEST(0, LEAST(9999, COALESCE(p_tab_switch, 0)));
  v_tes           public.osis_tes%ROWTYPE;
  v_uid           bigint := NULL;
  v_buka_at       timestamptz := NULL;
  v_tutup_at      timestamptz := NULL;
  v_tampil_nilai  boolean := true;
  v_kkm           numeric(5,2) := 0;
  v_maks_coba     integer := 0;
  v_mode_ulang    text := 'terakhir';
  v_old           public.osis_tes_hasil%ROWTYPE;
  v_has_old       boolean := false;
  v_calc          jsonb;
  v_skor_auto     numeric(10,2);
  v_skor_maks     numeric(10,2);
  v_has_manual    boolean;
  v_status_hasil  text;
  v_lulus         boolean := NULL;
  v_mulai_at      timestamptz;
  v_riwayat       jsonb := '[]'::jsonb;
  v_dur_old       integer;
  v_hasil_id      bigint;
  v_keep_old      boolean := false;
BEGIN
  IF v_kode = '' THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  SELECT * INTO v_tes
    FROM public.osis_tes
   WHERE upper(kode_publik) = v_kode
   LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  IF NOT COALESCE(v_tes.allow_publik, false) THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_PUBLIC');
  END IF;

  IF v_tes.status <> 'aktif' THEN
    RETURN jsonb_build_object('error', 'ERR_TES_TUTUP');
  END IF;

  IF v_tes.pin_publik IS NOT NULL AND btrim(v_tes.pin_publik) <> '' THEN
    IF v_pin_in = '' OR upper(btrim(v_tes.pin_publik)) <> v_pin_in THEN
      RETURN jsonb_build_object('error', 'ERR_PIN_SALAH');
    END IF;
  END IF;

  IF NULLIF(btrim(COALESCE(v_tes.pengaturan->>'buka_at', '')), '') IS NOT NULL THEN
    BEGIN v_buka_at := (v_tes.pengaturan->>'buka_at')::timestamptz;
    EXCEPTION WHEN others THEN v_buka_at := NULL;
    END;
    IF v_buka_at IS NOT NULL AND now() < v_buka_at THEN
      RETURN jsonb_build_object('error', 'ERR_BELUM_BUKA');
    END IF;
  END IF;

  IF NULLIF(btrim(COALESCE(v_tes.pengaturan->>'tutup_at', '')), '') IS NOT NULL THEN
    BEGIN v_tutup_at := (v_tes.pengaturan->>'tutup_at')::timestamptz;
    EXCEPTION WHEN others THEN v_tutup_at := NULL;
    END;
    IF v_tutup_at IS NOT NULL AND now() > v_tutup_at + interval '2 minutes' THEN
      RETURN jsonb_build_object('error', 'ERR_BATAS_WAKTU');
    END IF;
  END IF;

  -- Jika user pengurus OSIS memilih submit dengan akun sendiri
  IF COALESCE(p_pakai_akun, false) THEN
    v_uid := public.osis_id_dari_auth();
    IF v_uid IS NOT NULL THEN
      RETURN public.submit_tes(v_uid, v_tes.id, p_jawaban, p_mulai_at, v_tab_sw);
    END IF;
  END IF;

  IF length(v_nama) < 2 THEN
    RETURN jsonb_build_object('error', 'ERR_NAMA_KOSONG');
  END IF;

  IF COALESCE((v_tes.pengaturan->>'publik_wajib_kelas')::boolean, true) AND v_kelas = '' THEN
    RETURN jsonb_build_object('error', 'ERR_KELAS_KOSONG');
  END IF;

  IF v_dev = '' THEN
    v_dev := 'anon-' || substr(md5(lower(v_nama) || '|' || lower(v_kelas) || '|' || clock_timestamp()::text), 1, 16);
  END IF;

  v_tampil_nilai := COALESCE((v_tes.pengaturan->>'tampil_nilai')::boolean, true);
  IF COALESCE(v_tes.pengaturan->>'kkm', '') ~ '^\d+(\.\d+)?$' THEN
    v_kkm := GREATEST(0::numeric, LEAST(100::numeric, (v_tes.pengaturan->>'kkm')::numeric));
  END IF;
  IF COALESCE(v_tes.pengaturan->>'maks_percobaan', '') ~ '^\d+$' THEN
    v_maks_coba := GREATEST(0, LEAST(99, (v_tes.pengaturan->>'maks_percobaan')::integer));
  ELSE
    v_maks_coba := CASE WHEN COALESCE((v_tes.pengaturan->>'boleh_ulang')::boolean, true) THEN 0 ELSE 1 END;
  END IF;
  v_mode_ulang := lower(btrim(COALESCE(v_tes.pengaturan->>'mode_skor_ulang', 'terakhir')));

  SELECT * INTO v_old
    FROM public.osis_tes_hasil
   WHERE tes_id = v_tes.id
     AND user_id IS NULL
     AND device_id = v_dev
     AND lower(btrim(peserta_nama)) = lower(v_nama)
   LIMIT 1;
  v_has_old := FOUND;

  IF v_has_old AND v_maks_coba > 0 AND v_old.percobaan_ke >= v_maks_coba THEN
    RETURN jsonb_build_object('error', 'ERR_SUDAH_MENGERJAKAN');
  END IF;

  v_calc := public.tes_hitung_skor(v_tes.id, p_jawaban);
  v_skor_auto := COALESCE((v_calc->>'skor_auto')::numeric, 0);
  v_skor_maks := COALESCE((v_calc->>'skor_maks')::numeric, 0);
  v_has_manual := COALESCE((v_calc->>'has_manual')::boolean, false);
  v_status_hasil := CASE WHEN v_has_manual THEN 'menunggu_koreksi' ELSE 'selesai' END;
  IF NOT v_has_manual AND v_kkm > 0 AND v_skor_maks > 0 THEN
    v_lulus := ((v_skor_auto / v_skor_maks) * 100 >= v_kkm);
  END IF;
  v_mulai_at := CASE WHEN p_mulai_at IS NULL THEN NULL ELSE LEAST(p_mulai_at, now()) END;

  IF v_has_old THEN
    v_dur_old := CASE
      WHEN v_old.mulai_at IS NOT NULL THEN GREATEST(0, EXTRACT(EPOCH FROM (v_old.selesai_at - v_old.mulai_at))::integer)
      ELSE NULL
    END;
    v_riwayat := COALESCE(v_old.riwayat, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'percobaan_ke', v_old.percobaan_ke,
        'skor_total', v_old.skor_total,
        'skor_maks', v_old.skor_maks,
        'status', v_old.status,
        'lulus', v_old.lulus,
        'durasi_detik', v_dur_old,
        'tab_switch_count', v_old.tab_switch_count,
        'selesai_at', v_old.selesai_at
      )
    );
    IF jsonb_array_length(v_riwayat) > 20 THEN
      SELECT COALESCE(jsonb_agg(el), '[]'::jsonb) INTO v_riwayat
        FROM (SELECT el FROM jsonb_array_elements(v_riwayat) WITH ORDINALITY AS t(el, ord)
              ORDER BY ord DESC LIMIT 20) sub;
    END IF;
    IF v_mode_ulang = 'tertinggi' AND NOT v_has_manual AND v_old.status = 'selesai' AND v_old.skor_total > v_skor_auto THEN
      v_keep_old := true;
    END IF;

    IF v_keep_old THEN
      UPDATE public.osis_tes_hasil
         SET percobaan_ke  = v_old.percobaan_ke + 1,
             peserta_kelas = v_kelas,
             peserta_info  = v_info,
             riwayat       = v_riwayat,
             updated_at    = now()
       WHERE id = v_old.id
       RETURNING id INTO v_hasil_id;
    ELSE
      UPDATE public.osis_tes_hasil
         SET peserta_kelas    = v_kelas,
             peserta_info     = v_info,
             jawaban          = v_calc->'jawaban',
             penilaian        = v_calc->'penilaian',
             skor_otomatis    = v_skor_auto,
             skor_manual      = 0,
             skor_total       = v_skor_auto,
             skor_maks        = v_skor_maks,
             status           = v_status_hasil,
             lulus            = v_lulus,
             catatan_koreksi  = '',
             dikoreksi_oleh   = NULL,
             percobaan_ke     = v_old.percobaan_ke + 1,
             tab_switch_count = v_tab_sw,
             riwayat          = v_riwayat,
             mulai_at         = v_mulai_at,
             selesai_at       = now(),
             updated_at       = now()
       WHERE id = v_old.id
       RETURNING id INTO v_hasil_id;
    END IF;
  ELSE
    INSERT INTO public.osis_tes_hasil (
      tes_id, angkatan_id, user_id, sumber,
      peserta_nama, peserta_kelas, peserta_info, device_id,
      jawaban, penilaian,
      skor_otomatis, skor_manual, skor_total, skor_maks,
      status, lulus, catatan_koreksi, dikoreksi_oleh, percobaan_ke,
      tab_switch_count, riwayat, mulai_at, selesai_at, updated_at
    ) VALUES (
      v_tes.id, v_tes.angkatan_id, NULL, 'publik',
      v_nama, v_kelas, v_info, v_dev,
      v_calc->'jawaban', v_calc->'penilaian',
      v_skor_auto, 0, v_skor_auto, v_skor_maks,
      v_status_hasil, v_lulus, '', NULL, 1,
      v_tab_sw, '[]'::jsonb, v_mulai_at, now(), now()
    ) RETURNING id INTO v_hasil_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'hasil_id', v_hasil_id,
    'status', v_status_hasil,
    'tampil_nilai', v_tampil_nilai,
    'skor_total', CASE WHEN v_tampil_nilai THEN CASE WHEN v_keep_old THEN v_old.skor_total ELSE v_skor_auto END ELSE NULL END,
    'skor_maks', CASE WHEN v_keep_old THEN v_old.skor_maks ELSE v_skor_maks END,
    'lulus', CASE WHEN v_tampil_nilai THEN CASE WHEN v_keep_old THEN v_old.lulus ELSE v_lulus END ELSE NULL END,
    'pertahankan_tertinggi', v_keep_old
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.quiz_publik_hasil(
  p_kode      text,
  p_hasil_id  bigint,
  p_device_id text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kode          text := upper(btrim(COALESCE(p_kode, '')));
  v_dev           text := left(btrim(COALESCE(p_device_id, '')), 120);
  v_tes           public.osis_tes%ROWTYPE;
  v_hasil         public.osis_tes_hasil%ROWTYPE;
  v_uid           bigint;
  v_tampil_nilai  boolean := true;
  v_tampil_kunci  boolean := false;
  v_peserta       jsonb;
  v_soal          jsonb;
BEGIN
  SELECT * INTO v_tes FROM public.osis_tes WHERE upper(kode_publik) = v_kode LIMIT 1;
  IF NOT FOUND OR NOT COALESCE(v_tes.allow_publik, false) THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  SELECT * INTO v_hasil FROM public.osis_tes_hasil WHERE id = p_hasil_id AND tes_id = v_tes.id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'ERR_NOT_FOUND');
  END IF;

  v_uid := public.osis_id_dari_auth();
  IF v_hasil.user_id IS NOT NULL THEN
    IF v_uid IS NULL OR v_hasil.user_id <> v_uid THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
    SELECT jsonb_build_object(
      'id', u.id, 'sumber', v_hasil.sumber,
      'nama', COALESCE(NULLIF(btrim(u.nama), ''), u.username, 'Pengurus'),
      'username', COALESCE(u.username, ''),
      'jabatan', COALESCE(u.jabatan, ''),
      'kelas', COALESCE(v_hasil.peserta_kelas, ''),
      'info', COALESCE(v_hasil.peserta_info, '')
    ) INTO v_peserta FROM public.osis_users u WHERE u.id = v_hasil.user_id;
  ELSE
    IF v_dev = '' OR COALESCE(v_hasil.device_id, '') <> v_dev THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
    v_peserta := jsonb_build_object(
      'id', NULL, 'sumber', 'publik',
      'nama', COALESCE(NULLIF(btrim(v_hasil.peserta_nama), ''), 'Peserta Publik'),
      'username', '', 'jabatan', '',
      'kelas', COALESCE(v_hasil.peserta_kelas, ''),
      'info', COALESCE(v_hasil.peserta_info, '')
    );
  END IF;

  v_tampil_nilai := COALESCE((v_tes.pengaturan->>'tampil_nilai')::boolean, true);
  v_tampil_kunci := COALESCE((v_tes.pengaturan->>'tampil_kunci')::boolean, false);

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_soal
    FROM (
      SELECT
        s.id, s.tes_id, s.urutan, s.tipe, s.bagian, s.pertanyaan,
        s.media_path, s.media_type,
        CASE
          WHEN NOT v_tampil_kunci AND s.tipe = 'bobot' AND jsonb_typeof(s.opsi) = 'array' THEN
            COALESCE((SELECT jsonb_agg(el - 'poin') FROM jsonb_array_elements(s.opsi) AS el), '[]'::jsonb)
          ELSE s.opsi
        END AS opsi,
        s.poin, s.wajib,
        CASE WHEN v_tampil_kunci THEN s.kunci ELSE NULL END AS kunci,
        CASE WHEN v_tampil_kunci THEN s.pembahasan ELSE NULL END AS pembahasan
      FROM public.osis_tes_soal s
      WHERE s.tes_id = v_tes.id
      ORDER BY s.urutan ASC, s.id ASC
    ) q;

  RETURN jsonb_build_object(
    'tes', jsonb_build_object(
      'id', v_tes.id,
      'kode_publik', v_tes.kode_publik,
      'mode', v_tes.mode,
      'judul', v_tes.judul,
      'deskripsi', v_tes.deskripsi,
      'kategori', v_tes.kategori,
      'status', v_tes.status,
      'pengaturan', v_tes.pengaturan
    ),
    'peserta', v_peserta,
    'soal', v_soal,
    'hasil', jsonb_build_object(
      'id', v_hasil.id,
      'tes_id', v_hasil.tes_id,
      'user_id', v_hasil.user_id,
      'sumber', v_hasil.sumber,
      'jawaban', v_hasil.jawaban,
      'penilaian', CASE WHEN v_tampil_kunci THEN v_hasil.penilaian ELSE '{}'::jsonb END,
      'skor_otomatis', CASE WHEN v_tampil_nilai THEN v_hasil.skor_otomatis ELSE NULL END,
      'skor_manual', CASE WHEN v_tampil_nilai THEN v_hasil.skor_manual ELSE NULL END,
      'skor_total', CASE WHEN v_tampil_nilai THEN v_hasil.skor_total ELSE NULL END,
      'skor_maks', v_hasil.skor_maks,
      'lulus', CASE WHEN v_tampil_nilai THEN v_hasil.lulus ELSE NULL END,
      'status', v_hasil.status,
      'catatan_koreksi', v_hasil.catatan_koreksi,
      'percobaan_ke', v_hasil.percobaan_ke,
      'tab_switch_count', v_hasil.tab_switch_count,
      'riwayat', v_hasil.riwayat,
      'mulai_at', v_hasil.mulai_at,
      'selesai_at', v_hasil.selesai_at
    )
  );
END;
$function$;

-- ================= 7. HAK EKSEKUSI RPC =================
REVOKE ALL ON FUNCTION public.tes_daftar(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tes_buka(bigint, bigint, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.simpan_tes(bigint, bigint, text, text, text, text, jsonb, jsonb, bigint, boolean, text, boolean, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.duplikat_tes(bigint, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_tes(bigint, bigint, jsonb, timestamptz, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tes_hasil_list(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tes_hasil_detail(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.koreksi_tes(bigint, bigint, jsonb, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tes_leaderboard(bigint, bigint) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.tes_daftar(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tes_buka(bigint, bigint, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.simpan_tes(bigint, bigint, text, text, text, text, jsonb, jsonb, bigint, boolean, text, boolean, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.duplikat_tes(bigint, bigint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_tes(bigint, bigint, jsonb, timestamptz, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tes_hasil_list(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tes_hasil_detail(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.koreksi_tes(bigint, bigint, jsonb, text, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tes_leaderboard(bigint, bigint) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.quiz_publik_info(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.quiz_publik_submit(text, text, text, text, text, text, jsonb, timestamptz, integer, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.quiz_publik_hasil(text, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.quiz_publik_info(text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.quiz_publik_submit(text, text, text, text, text, text, jsonb, timestamptz, integer, boolean) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.quiz_publik_hasil(text, bigint, text) TO anon, authenticated, service_role;

COMMIT;
