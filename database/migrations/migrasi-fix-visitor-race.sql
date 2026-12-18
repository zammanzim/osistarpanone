-- =========================================================================
-- MIGRASI-FIX-VISITOR-RACE
-- Perbaikan bug hitung ganda eksponensial (race condition) pada:
--   1. public.tambah_osis_visitor_unik (dashboard internal)
--   2. public.tambah_visitor_unik (2 overload — situs publik)
--   3. Pembersihan data korup di public.osis_visitor (Yusuf 65.197.002 -> 1,
--      Nizam 94.307 -> 74, berdasarkan hari aktif riil di public.aktivitas).
--
-- Akar masalah:
--   SELECT SUM(jumlah) lalu DELETE lalu INSERT ... ON CONFLICT DO UPDATE
--   tanpa lock per user_key. Saat 2 request paralel jalan bersamaan untuk
--   user yang sama (mis. pindah perangkat / double tab / StrictMode),
--   keduanya membaca v_old_jumlah yang sama, lalu transaksi kedua menambah
--   v_old_jumlah lagi di ON CONFLICT -> jumlah berlipat 2x per tabrakan.
--
-- Solusi:
--   1. pg_advisory_xact_lock per user_key/device_id di awal fungsi.
--   2. Atomic DELETE ... RETURNING jumlah dalam 1 CTE (bukan SELECT+DELETE).
--   3. Pertahankan waktu masuk paling awal saat gabung device di hari WIB sama.
--   4. Kembalikan ACL/GRANT yang persis sama dengan database aktif.
-- =========================================================================

-- 1) Fix public.tambah_osis_visitor_unik
CREATE OR REPLACE FUNCTION public.tambah_osis_visitor_unik(
  p_user_id  bigint,
  p_key      text,
  p_label    text DEFAULT ''::text,
  p_tipe     text DEFAULT ''::text,
  p_ua       text DEFAULT ''::text,
  p_resolusi text DEFAULT ''::text,
  p_name     text DEFAULT ''::text,
  p_user_key text DEFAULT ''::text,
  p_halaman  text DEFAULT ''::text,
  p_mode     text DEFAULT 'browser'::text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  total        bigint;
  hari_wib     date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_uid        bigint;
  v_ang        bigint;
  v_ukey       text := lower(btrim(COALESCE(p_user_key, '')));
  v_nama       text := btrim(COALESCE(p_name, ''));
  v_hal        text := btrim(COALESCE(p_halaman, ''));
  v_old_jumlah bigint := 0;
  v_old_masuk  timestamptz := NULL;
  v_mode       text := CASE WHEN lower(btrim(COALESCE(p_mode, ''))) = 'app' THEN 'app' ELSE 'browser' END;
  v_lock_key   text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN -1; END IF;
  END IF;
  v_uid := p_user_id;

  SELECT angkatan_id INTO v_ang FROM public.osis_users WHERE id = v_uid;
  IF NOT FOUND THEN RETURN -1; END IF;
  IF p_key IS NULL OR p_key = '' THEN RETURN 0; END IF;

  -- Serialisasi transaksi per pengurus (osis_user_id) supaya tidak ada
  -- race condition SELECT/DELETE/ON CONFLICT ganda saat pindah device/tab.
  v_lock_key := 'osis_visitor:uid:' || v_uid::text;
  PERFORM pg_advisory_xact_lock(hashtext(v_lock_key));

  IF v_ukey <> '' THEN
    WITH deleted AS (
      DELETE FROM public.osis_visitor
      WHERE device_id <> p_key
        AND (
          lower(btrim(user_key)) = v_ukey
          OR (COALESCE(btrim(user_key), '') = '' AND v_nama <> '' AND lower(btrim(name)) = lower(v_nama))
        )
      RETURNING jumlah, masuk, last_seen
    )
    SELECT
      COALESCE(SUM(jumlah), 0),
      MIN(CASE WHEN (last_seen AT TIME ZONE 'Asia/Jakarta')::date = hari_wib THEN masuk ELSE NULL END)
    INTO v_old_jumlah, v_old_masuk
    FROM deleted;
  END IF;

  INSERT INTO public.osis_visitor
    (device_id, osis_user_id, angkatan_id, jumlah, name, user_key, label, tipe, user_agent, resolusi, halaman, mode, masuk, last_seen)
  VALUES (
    p_key, v_uid, v_ang,
    CASE WHEN v_old_masuk IS NOT NULL THEN GREATEST(1, v_old_jumlah) ELSE 1 + v_old_jumlah END,
    v_nama, v_ukey,
    COALESCE(NULLIF(btrim(p_label), ''), 'Unknown'),
    COALESCE(NULLIF(btrim(p_tipe), ''), ''),
    COALESCE(NULLIF(btrim(p_ua), ''), ''),
    COALESCE(NULLIF(btrim(p_resolusi), ''), ''),
    v_hal, v_mode, COALESCE(v_old_masuk, now()), now()
  )
  ON CONFLICT (device_id) DO UPDATE SET
    osis_user_id = v_uid,
    angkatan_id = v_ang,
    jumlah = CASE
      WHEN (osis_visitor.last_seen AT TIME ZONE 'Asia/Jakarta')::date = hari_wib
        OR v_old_masuk IS NOT NULL
        THEN osis_visitor.jumlah + v_old_jumlah
      ELSE osis_visitor.jumlah + 1 + v_old_jumlah
    END,
    name = CASE WHEN v_nama <> '' THEN v_nama ELSE osis_visitor.name END,
    user_key = CASE WHEN v_ukey <> '' THEN v_ukey ELSE osis_visitor.user_key END,
    label = CASE WHEN COALESCE(NULLIF(btrim(p_label), ''), '') <> '' THEN btrim(p_label) ELSE osis_visitor.label END,
    tipe = CASE WHEN COALESCE(NULLIF(btrim(p_tipe), ''), '') <> '' THEN btrim(p_tipe) ELSE osis_visitor.tipe END,
    user_agent = CASE WHEN COALESCE(NULLIF(btrim(p_ua), ''), '') <> '' THEN btrim(p_ua) ELSE osis_visitor.user_agent END,
    resolusi = CASE WHEN COALESCE(NULLIF(btrim(p_resolusi), ''), '') <> '' THEN btrim(p_resolusi) ELSE osis_visitor.resolusi END,
    halaman = CASE WHEN v_hal <> '' THEN v_hal ELSE osis_visitor.halaman END,
    mode = v_mode,
    masuk = CASE
      WHEN (osis_visitor.last_seen AT TIME ZONE 'Asia/Jakarta')::date = hari_wib
        THEN LEAST(osis_visitor.masuk, COALESCE(v_old_masuk, osis_visitor.masuk))
      ELSE COALESCE(v_old_masuk, now())
    END,
    last_seen = now();

  SELECT COALESCE(SUM(jumlah), 0) INTO total
    FROM public.osis_visitor
   WHERE (v_ang IS NULL OR angkatan_id = v_ang);
  RETURN total;
END;
$function$;

REVOKE ALL ON FUNCTION public.tambah_osis_visitor_unik(bigint, text, text, text, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tambah_osis_visitor_unik(bigint, text, text, text, text, text, text, text, text, text) TO authenticated, service_role;

-- 2) Fix public.tambah_visitor_unik (overload 7-arg)
CREATE OR REPLACE FUNCTION public.tambah_visitor_unik(
  p_key      text,
  p_label    text DEFAULT ''::text,
  p_tipe     text DEFAULT ''::text,
  p_ua       text DEFAULT ''::text,
  p_resolusi text DEFAULT ''::text,
  p_name     text DEFAULT ''::text,
  p_user_key text DEFAULT ''::text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN public.tambah_visitor_unik(
    p_key, p_label, p_tipe, p_ua, p_resolusi, p_name, p_user_key, 'browser'
  );
END;
$function$;

-- 3) Fix public.tambah_visitor_unik (overload 8-arg)
CREATE OR REPLACE FUNCTION public.tambah_visitor_unik(
  p_key      text,
  p_label    text DEFAULT ''::text,
  p_tipe     text DEFAULT ''::text,
  p_ua       text DEFAULT ''::text,
  p_resolusi text DEFAULT ''::text,
  p_name     text DEFAULT ''::text,
  p_user_key text DEFAULT ''::text,
  p_mode     text DEFAULT 'browser'::text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  total        bigint;
  hari_wib     date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_ukey       text := lower(btrim(COALESCE(p_user_key, '')));
  v_nama       text := btrim(COALESCE(p_name, ''));
  v_old_jumlah bigint := 0;
  v_old_masuk  timestamptz := NULL;
  v_mode       text := CASE WHEN lower(btrim(COALESCE(p_mode, ''))) = 'app' THEN 'app' ELSE 'browser' END;
  v_lock_key   text;
BEGIN
  IF p_key IS NULL OR p_key = '' THEN
    RETURN 0;
  END IF;

  v_lock_key := 'visitor:' || COALESCE(NULLIF(v_ukey, ''), 'dev:' || p_key);
  PERFORM pg_advisory_xact_lock(hashtext(v_lock_key));

  IF v_ukey <> '' THEN
    WITH deleted AS (
      DELETE FROM public.visitor
      WHERE device_id <> p_key
        AND (
          lower(btrim(user_key)) = v_ukey
          OR (COALESCE(btrim(user_key), '') = '' AND v_nama <> '' AND lower(btrim(name)) = lower(v_nama))
        )
      RETURNING jumlah, masuk, last_seen
    )
    SELECT
      COALESCE(SUM(jumlah), 0),
      MIN(CASE WHEN (last_seen AT TIME ZONE 'Asia/Jakarta')::date = hari_wib THEN masuk ELSE NULL END)
    INTO v_old_jumlah, v_old_masuk
    FROM deleted;
  END IF;

  INSERT INTO public.visitor
    (device_id, jumlah, name, user_key, label, tipe, user_agent, resolusi, mode, masuk, last_seen)
  VALUES (
    p_key,
    CASE WHEN v_old_masuk IS NOT NULL THEN GREATEST(1, v_old_jumlah) ELSE 1 + v_old_jumlah END,
    v_nama, v_ukey,
    COALESCE(NULLIF(btrim(p_label), ''), 'Unknown'),
    COALESCE(NULLIF(btrim(p_tipe), ''), ''),
    COALESCE(NULLIF(btrim(p_ua), ''), ''),
    COALESCE(NULLIF(btrim(p_resolusi), ''), ''),
    v_mode,
    COALESCE(v_old_masuk, now()), now()
  )
  ON CONFLICT (device_id) DO UPDATE SET
    jumlah = CASE
      WHEN (visitor.last_seen AT TIME ZONE 'Asia/Jakarta')::date = hari_wib
        OR v_old_masuk IS NOT NULL
        THEN visitor.jumlah + v_old_jumlah
      ELSE visitor.jumlah + 1 + v_old_jumlah
    END,
    name = CASE WHEN v_nama <> '' THEN v_nama ELSE visitor.name END,
    user_key = CASE WHEN v_ukey <> '' THEN v_ukey ELSE visitor.user_key END,
    label = CASE WHEN COALESCE(NULLIF(btrim(p_label), ''), '') <> '' THEN btrim(p_label) ELSE visitor.label END,
    tipe = CASE WHEN COALESCE(NULLIF(btrim(p_tipe), ''), '') <> '' THEN btrim(p_tipe) ELSE visitor.tipe END,
    user_agent = CASE WHEN COALESCE(NULLIF(btrim(p_ua), ''), '') <> '' THEN btrim(p_ua) ELSE visitor.user_agent END,
    resolusi = CASE WHEN COALESCE(NULLIF(btrim(p_resolusi), ''), '') <> '' THEN btrim(p_resolusi) ELSE visitor.resolusi END,
    mode = v_mode,
    masuk = CASE
      WHEN (visitor.last_seen AT TIME ZONE 'Asia/Jakarta')::date = hari_wib
        THEN LEAST(visitor.masuk, COALESCE(v_old_masuk, visitor.masuk))
      ELSE COALESCE(v_old_masuk, now())
    END,
    last_seen = now();

  SELECT COALESCE(SUM(jumlah), 0) INTO total FROM public.visitor;
  RETURN total;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.tambah_visitor_unik(text, text, text, text, text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tambah_visitor_unik(text, text, text, text, text, text, text, text) TO anon, authenticated, service_role;

-- 4) Koreksi data korup di public.osis_visitor (diselaraskan dengan hari aktif riil di public.aktivitas)
UPDATE public.osis_visitor v
SET jumlah = GREATEST(
  1,
  COALESCE(
    (SELECT COUNT(DISTINCT (a.created_at AT TIME ZONE 'Asia/Jakarta')::date)::integer
       FROM public.aktivitas a
      WHERE a.user_key = v.user_key),
    1
  )
)
WHERE v.user_key IN ('osis:1', 'osis:52')
  AND v.jumlah > 1000;

-- Opsional (silakan uncomment jika ingin ikut merapikan data situs publik yang terdampak bug sama):
-- UPDATE public.visitor v
-- SET jumlah = GREATEST(
--   1,
--   COALESCE(
--     (SELECT COUNT(DISTINCT (a.created_at AT TIME ZONE 'Asia/Jakarta')::date)::integer
--        FROM public.aktivitas a
--       WHERE a.user_key = v.user_key),
--     1
--   )
-- )
-- WHERE v.user_key IN ('osis:47', 'osis:19', 'osis:4')
--   AND v.jumlah > 100;
