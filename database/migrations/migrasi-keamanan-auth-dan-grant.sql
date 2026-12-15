-- =========================================================================
-- Migrasi Keamanan: Pangkas cari_osis_login + Revoke Grant Anon yang Bocor
--
-- Scope (aman, tanpa menyentuh helper yang dipakai RLS seperti
-- osis_id_dari_auth, osis_lintas_angkatan, osis_bisa):
-- 1. Pangkas output public.cari_osis_login(text):
--    - Hapus auth_id (UUID) dan field profil yang tidak perlu pra-login
--      (nama, jabatan, foto, bio, angkatan, angkatan_id, lintas_angkatan).
--    - Kembalikan hanya: id, username, auth_email, sudah_tertaut (boolean).
--    - auth_email tetap dikembalikan karena sebagian akun memakai email
--      kustom (<username>@osistarpanone.my.id), bukan fallback osis-<id>@.
--    - Kompatibel dengan internal-app/src/lib/auth-api.ts & assets/js/core/login.js.
-- 2. Revoke EXECUTE dari PUBLIC & anon untuk RPC internal yang masih punya
--    grant anon dari default privileges Supabase.
-- 3. Bersihkan grant tulis noise pada public.osis_user_preferences (tulis
--    hanya lewat RPC SECURITY DEFINER).
-- =========================================================================

-- 1. Pangkas respons anon pada cari_osis_login
CREATE OR REPLACE FUNCTION public.cari_osis_login(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_row jsonb;
BEGIN
  p_username := btrim(coalesce(p_username, ''));
  IF p_username = '' OR char_length(p_username) > 60 THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'id', u.id,
    'username', u.username,
    'auth_email', u.auth_email,
    'sudah_tertaut', (u.auth_id IS NOT NULL)
  )
  INTO v_row
  FROM public.osis_users u
  WHERE lower(btrim(u.username)) = lower(p_username)
  LIMIT 1;

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.cari_osis_login(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cari_osis_login(text) TO anon, authenticated, service_role;

-- 2. Revoke grant EXECUTE yang bocor ke anon / PUBLIC (fungsi internal)
-- Helper internal (hanya dipanggil dari RPC SECURITY DEFINER lain, bukan RLS)
REVOKE ALL ON FUNCTION public.osis_absensi_boleh_angkatan(bigint, bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.osis_absensi_boleh_angkatan(bigint, bigint)
  TO service_role;

REVOKE ALL ON FUNCTION public.qr_v2_gen_kode_publik()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qr_v2_gen_kode_publik()
  TO service_role;

-- RPC khusus pengguna OSIS login (tidak pernah dipanggil anon)
REVOKE ALL ON FUNCTION public.jabatan_akses_list()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jabatan_akses_list()
  TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.jabatan_akses_simpan(bigint, text, text[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jabatan_akses_simpan(bigint, text, text[])
  TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.qr_absen_sesi_buat(
  bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint, boolean, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_buat(
  bigint, text, date, text, timestamptz, boolean, integer, bigint, bigint, boolean, text
) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.qr_absen_sesi_publik_atur(bigint, bigint, boolean, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qr_absen_sesi_publik_atur(bigint, bigint, boolean, text)
  TO authenticated, service_role;

-- 3. Bersihkan grant tulis langsung yang tidak terpakai pada osis_user_preferences
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.osis_user_preferences
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.osis_user_preferences TO authenticated;
