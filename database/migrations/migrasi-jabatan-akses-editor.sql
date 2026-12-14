-- =========================================================================
-- Migrasi: Editor Akses Otomatis per Sekbid / Jabatan (public.jabatan_akses)
-- - Tambah RPC jabatan_akses_list() untuk baca aturan akses per sekbid/jabatan.
-- - Tambah RPC jabatan_akses_simpan(p_user_id, p_jabatan, p_halaman) khusus Super Admin.
-- - Perluas akses_saya() & osis_hak_jabatan() agar cocokkan baik jabatan persis
--   maupun nama sekbid hasil osis_sekbid_dari_jabatan(jabatan) (mis. "Sekbid Humas",
--   "Sekretaris 1", "IT", dll).
-- =========================================================================

CREATE OR REPLACE FUNCTION public.osis_hak_jabatan(p_jabatan text, p_halaman text)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_norm text := public.osis_norm_jabatan(p_jabatan);
  v_sekbid_id bigint := public.osis_sekbid_dari_jabatan(p_jabatan);
  v_sekbid_norm text := '';
BEGIN
  IF v_sekbid_id IS NOT NULL THEN
    SELECT public.osis_norm_jabatan(nama)
      INTO v_sekbid_norm
      FROM public.sekbid
     WHERE id = v_sekbid_id;
    v_sekbid_norm := COALESCE(v_sekbid_norm, '');
  END IF;

  RETURN EXISTS (
    SELECT 1
      FROM public.jabatan_akses j
     WHERE (
         j.jabatan = v_norm
         OR (v_sekbid_norm <> '' AND j.jabatan = v_sekbid_norm)
         OR (j.jabatan = 'sekbid' AND v_norm LIKE '%sekbid%')
       )
       AND p_halaman = ANY (j.halaman)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.akses_saya(p_user_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_username text;
  v_jabatan text;
  v_ang text;
  v_ang_id bigint;
  v_sekbid bigint;
  v_sekbid_nama text;
  v_sekbid_norm text := '';
  v_super boolean;
  v_lintas boolean;
  v_hal text[];
  v_jab text[];
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN
    NULL;
  ELSE
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT u.username, u.jabatan, COALESCE(a.nama, u.angkatan, ''), u.angkatan_id
    INTO v_username, v_jabatan, v_ang, v_ang_id
    FROM public.osis_users u
    LEFT JOIN public.angkatan a ON a.id = u.angkatan_id
   WHERE u.id = p_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'halaman', '[]'::jsonb, 'sekbid_id', NULL, 'sekbid_nama', NULL,
      'super', false, 'angkatan_id', NULL, 'angkatan', '', 'lintas_angkatan', false
    );
  END IF;

  v_sekbid := public.osis_sekbid_dari_jabatan(v_jabatan);
  IF v_sekbid IS NOT NULL THEN
    SELECT nama INTO v_sekbid_nama FROM public.sekbid WHERE id = v_sekbid;
    v_sekbid_norm := COALESCE(public.osis_norm_jabatan(v_sekbid_nama), '');
  END IF;

  v_super := public.osis_is_super(v_username);
  v_lintas := public.osis_lintas_angkatan(p_user_id);

  SELECT COALESCE(array_agg(DISTINCT halaman), '{}') INTO v_hal
    FROM public.osis_akses WHERE user_id = p_user_id;

  SELECT COALESCE(array_agg(DISTINCT h), '{}') INTO v_jab
    FROM public.jabatan_akses j, unnest(j.halaman) AS h
   WHERE j.jabatan = public.osis_norm_jabatan(v_jabatan)
      OR (v_sekbid_norm <> '' AND j.jabatan = v_sekbid_norm)
      OR (j.jabatan = 'sekbid' AND public.osis_norm_jabatan(v_jabatan) LIKE '%sekbid%');

  RETURN jsonb_build_object(
    'halaman', (SELECT COALESCE(jsonb_agg(DISTINCT x), '[]'::jsonb) FROM unnest(v_hal || v_jab) AS x),
    'sekbid_id', v_sekbid,
    'sekbid_nama', v_sekbid_nama,
    'super', v_super,
    'angkatan_id', v_ang_id,
    'angkatan', COALESCE(v_ang, ''),
    'lintas_angkatan', v_lintas
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.jabatan_akses_list()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    v_uid := public.osis_id_dari_auth();
    IF v_uid IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'jabatan', j.jabatan,
          'halaman', COALESCE(to_jsonb(j.halaman), '[]'::jsonb)
        )
        ORDER BY j.jabatan
      )
      FROM public.jabatan_akses j
    ),
    '[]'::jsonb
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.jabatan_akses_simpan(
  p_user_id bigint,
  p_jabatan text,
  p_halaman text[]
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_admin text;
  v_jab text;
  v_clean text[];
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN 'ERR_NO_AUTH';
    END IF;
  END IF;

  SELECT username INTO v_admin FROM public.osis_users WHERE id = p_user_id;
  IF NOT FOUND OR NOT public.osis_is_super(v_admin) THEN
    RETURN 'ERR_NO_AUTH';
  END IF;

  v_jab := public.osis_norm_jabatan(p_jabatan);
  IF v_jab = '' OR length(v_jab) > 80 THEN
    RETURN 'ERR_INVALID';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT btrim(h) ORDER BY btrim(h)), '{}')
    INTO v_clean
    FROM unnest(COALESCE(p_halaman, '{}'::text[])) AS h
   WHERE btrim(h) <> '';

  IF COALESCE(array_length(v_clean, 1), 0) = 0 THEN
    DELETE FROM public.jabatan_akses WHERE jabatan = v_jab;
  ELSE
    INSERT INTO public.jabatan_akses (jabatan, halaman)
    VALUES (v_jab, v_clean)
    ON CONFLICT (jabatan) DO UPDATE SET halaman = EXCLUDED.halaman;
  END IF;

  RETURN 'OK';
END;
$function$;

REVOKE ALL ON FUNCTION public.jabatan_akses_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.jabatan_akses_list() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.jabatan_akses_simpan(bigint, text, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.jabatan_akses_simpan(bigint, text, text[]) TO authenticated, service_role;
