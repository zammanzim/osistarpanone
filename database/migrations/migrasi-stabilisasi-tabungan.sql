-- =========================================================================
-- MIGRASI-STABILISASI-TABUNGAN
-- Memperkuat integritas & performa public.osis_tabungan:
-- 1. Bersihkan privilege tabel (cabut REFERENCES/TRIGGER dari anon &
--    authenticated; hanya SELECT via RLS untuk authenticated).
-- 2. Tambah index komposit pagination deterministik (angkatan_id, tanggal
--    DESC, id DESC) & lookup saldo per orang (angkatan_id, lower(btrim(nama))).
-- 3. Guard saldo minus atomik (dengan advisory lock per penabung) di RPC
--    buat_tabungan (-5), update_tabungan ('ERR_SALDO_KURANG'), dan
--    hapus_tabungan ('ERR_SALDO_KURANG').
-- Sifat: IDEMPOTENT & NON-DESTRUKTIF. Aman dijalankan ulang.
-- =========================================================================

BEGIN;

-- ================= 1. BERSIHKAN PRIVILEGE TABEL =================
REVOKE ALL ON TABLE public.osis_tabungan FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.osis_tabungan TO authenticated;
GRANT ALL ON TABLE public.osis_tabungan TO service_role;

-- ================= 2. INDEX PAGINATION & LOOKUP SALDO =================
CREATE INDEX IF NOT EXISTS idx_osis_tabungan_ang_tgl_id
  ON public.osis_tabungan (angkatan_id, tanggal DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_osis_tabungan_ang_nama_norm
  ON public.osis_tabungan (angkatan_id, lower(btrim(nama)));

-- ================= 3. GUARD SALDO MINUS DI RPC TABUNGAN =================
CREATE OR REPLACE FUNCTION public.buat_tabungan(
  p_user_id     bigint,
  p_nama        text,
  p_tanggal     date,
  p_nominal     bigint,
  p_jenis       text DEFAULT 'masuk',
  p_angkatan_id bigint DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  nid     bigint;
  v_ang   bigint;
  v_key   text;
  v_saldo bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN -1; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'tabungan') THEN RETURN -1; END IF;
  v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
  IF v_ang IS NULL THEN RETURN -1; END IF;
  IF p_tanggal IS NULL THEN RETURN -2; END IF;

  p_nama := left(btrim(COALESCE(p_nama, '')), 80);
  IF p_nama = '' THEN RETURN -3; END IF;
  IF COALESCE(p_nominal, 0) <= 0 THEN RETURN -4; END IF;

  p_jenis := COALESCE(NULLIF(btrim(p_jenis), ''), 'masuk');
  IF p_jenis NOT IN ('masuk', 'keluar') THEN p_jenis := 'masuk'; END IF;

  v_key := lower(p_nama);
  PERFORM pg_advisory_xact_lock(hashtext('osis_tabungan:' || v_ang::text || ':' || v_key));

  IF p_jenis = 'keluar' THEN
    SELECT COALESCE(SUM(CASE WHEN jenis = 'keluar' THEN -nominal ELSE nominal END), 0)
      INTO v_saldo
      FROM public.osis_tabungan
     WHERE angkatan_id = v_ang
       AND lower(btrim(nama)) = v_key;
    IF v_saldo < p_nominal THEN RETURN -5; END IF;
  END IF;

  INSERT INTO public.osis_tabungan (nama, tanggal, nominal, jenis, created_by, angkatan_id)
  VALUES (p_nama, p_tanggal, p_nominal, p_jenis, p_user_id, v_ang)
  RETURNING id INTO nid;

  RETURN nid;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_tabungan(
  p_user_id bigint,
  p_id      bigint,
  p_nama    text,
  p_tanggal date,
  p_nominal bigint,
  p_jenis   text DEFAULT 'masuk'
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang          bigint;
  v_old_nama     text;
  v_k_old        text;
  v_k_new        text;
  v_k1           text;
  v_k2           text;
  v_saldo_new    bigint;
  v_saldo_old    bigint;
  v_delta        bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'tabungan') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id, nama INTO v_ang, v_old_nama
    FROM public.osis_tabungan WHERE id = p_id;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  IF p_tanggal IS NULL THEN RETURN 'ERR_NO_TANGGAL'; END IF;
  p_nama := left(btrim(COALESCE(p_nama, '')), 80);
  IF p_nama = '' THEN RETURN 'ERR_NO_NAMA'; END IF;
  IF COALESCE(p_nominal, 0) <= 0 THEN RETURN 'ERR_NOMINAL'; END IF;

  p_jenis := COALESCE(NULLIF(btrim(p_jenis), ''), 'masuk');
  IF p_jenis NOT IN ('masuk', 'keluar') THEN p_jenis := 'masuk'; END IF;

  v_k_old := lower(btrim(COALESCE(v_old_nama, '')));
  v_k_new := lower(p_nama);

  IF v_k_old = v_k_new THEN
    PERFORM pg_advisory_xact_lock(hashtext('osis_tabungan:' || v_ang::text || ':' || v_k_new));
  ELSE
    v_k1 := LEAST(v_k_old, v_k_new);
    v_k2 := GREATEST(v_k_old, v_k_new);
    PERFORM pg_advisory_xact_lock(hashtext('osis_tabungan:' || v_ang::text || ':' || v_k1));
    PERFORM pg_advisory_xact_lock(hashtext('osis_tabungan:' || v_ang::text || ':' || v_k2));
  END IF;

  v_delta := CASE WHEN p_jenis = 'keluar' THEN -p_nominal ELSE p_nominal END;

  SELECT COALESCE(SUM(CASE WHEN jenis = 'keluar' THEN -nominal ELSE nominal END), 0)
    INTO v_saldo_new
    FROM public.osis_tabungan
   WHERE angkatan_id = v_ang
     AND lower(btrim(nama)) = v_k_new
     AND id <> p_id;

  IF v_saldo_new + v_delta < 0 THEN
    RETURN 'ERR_SALDO_KURANG';
  END IF;

  IF v_k_old <> v_k_new AND v_k_old <> '' THEN
    SELECT COALESCE(SUM(CASE WHEN jenis = 'keluar' THEN -nominal ELSE nominal END), 0)
      INTO v_saldo_old
      FROM public.osis_tabungan
     WHERE angkatan_id = v_ang
       AND lower(btrim(nama)) = v_k_old
       AND id <> p_id;
    IF v_saldo_old < 0 THEN
      RETURN 'ERR_SALDO_KURANG';
    END IF;
  END IF;

  UPDATE public.osis_tabungan
     SET nama       = p_nama,
         tanggal    = p_tanggal,
         nominal    = p_nominal,
         jenis      = p_jenis,
         updated_at = now()
   WHERE id = p_id;

  RETURN 'OK';
END;
$function$;

CREATE OR REPLACE FUNCTION public.hapus_tabungan(
  p_user_id bigint,
  p_id      bigint
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang   bigint;
  v_nama  text;
  v_jenis text;
  v_key   text;
  v_sisa  bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'tabungan') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id, nama, jenis INTO v_ang, v_nama, v_jenis
    FROM public.osis_tabungan WHERE id = p_id;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  v_key := lower(btrim(COALESCE(v_nama, '')));
  PERFORM pg_advisory_xact_lock(hashtext('osis_tabungan:' || v_ang::text || ':' || v_key));

  IF COALESCE(v_jenis, 'masuk') <> 'keluar' AND v_key <> '' THEN
    SELECT COALESCE(SUM(CASE WHEN jenis = 'keluar' THEN -nominal ELSE nominal END), 0)
      INTO v_sisa
      FROM public.osis_tabungan
     WHERE angkatan_id = v_ang
       AND lower(btrim(nama)) = v_key
       AND id <> p_id;
    IF v_sisa < 0 THEN
      RETURN 'ERR_SALDO_KURANG';
    END IF;
  END IF;

  DELETE FROM public.osis_tabungan WHERE id = p_id;
  RETURN 'OK';
END;
$function$;

-- ================= 4. HAK EKSEKUSI RPC =================
REVOKE ALL ON FUNCTION public.buat_tabungan(bigint, text, date, bigint, text, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_tabungan(bigint, bigint, text, date, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.hapus_tabungan(bigint, bigint) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.buat_tabungan(bigint, text, date, bigint, text, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_tabungan(bigint, bigint, text, date, bigint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.hapus_tabungan(bigint, bigint) TO authenticated, service_role;

COMMIT;
