-- ============================================================================
-- MIGRASI: KONFIGURASI AMBANG BATAS RAPOR KEAKTIFAN (public.osis_rapor_config)
-- Menyimpan ambang batas skor status Rapor Keaktifan secara dinamis:
--   - min_aktif : batas minimal status Hijau / Aktif (default: 70)
--   - min_cukup : batas minimal status Kuning / Cukup (default: 50)
--   - skor < min_cukup otomatis Merah / Perlu Perhatian
--
-- Akses:
--   - SELECT / baca  : semua pengurus OSIS login (anon diblokir total)
--   - UPDATE / tulis : HANYA Super Admin & Pembina lewat RPC simpan_rapor_config()
--
-- Sifat: NON-DESTRUKTIF & IDEMPOTEN (aman dijalankan berulang kali).
-- Cara pakai: Supabase SQL Editor > tempel > Run.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.osis_rapor_config (
  id         text PRIMARY KEY DEFAULT 'default'
             CHECK (id = 'default'),
  min_aktif  integer NOT NULL DEFAULT 70
             CHECK (min_aktif BETWEEN 1 AND 100),
  min_cukup  integer NOT NULL DEFAULT 50
             CHECK (min_cukup BETWEEN 0 AND 99),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint REFERENCES public.osis_users(id) ON DELETE SET NULL,
  CONSTRAINT osis_rapor_config_order_chk CHECK (min_aktif > min_cukup)
);

COMMENT ON TABLE public.osis_rapor_config IS
  'Konfigurasi global ambang batas skor status Rapor Keaktifan (dikelola Super Admin & Pembina).';

CREATE INDEX IF NOT EXISTS idx_osis_rapor_config_updated_by
  ON public.osis_rapor_config (updated_by)
  WHERE updated_by IS NOT NULL;

INSERT INTO public.osis_rapor_config (id, min_aktif, min_cukup)
VALUES ('default', 70, 50)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- RLS & PERMISSIONS
-- ============================================================================
ALTER TABLE public.osis_rapor_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.osis_rapor_config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.osis_rapor_config TO authenticated;
GRANT ALL ON TABLE public.osis_rapor_config TO service_role;

DROP POLICY IF EXISTS osis_rapor_config_select_osis
  ON public.osis_rapor_config;

CREATE POLICY osis_rapor_config_select_osis
  ON public.osis_rapor_config
  FOR SELECT
  TO authenticated
  USING ((SELECT public.osis_id_dari_auth()) IS NOT NULL);

-- ============================================================================
-- RPC: simpan_rapor_config(p_user_id, p_min_aktif, p_min_cukup)
-- Hanya Super Admin & Pembina yang boleh mengubah ambang batas global.
-- Return: 'OK' | 'ERR_NO_AUTH' | 'ERR_AMBANG_TIDAK_VALID'
-- ============================================================================
CREATE OR REPLACE FUNCTION public.simpan_rapor_config(
  p_user_id   bigint,
  p_min_aktif integer,
  p_min_cukup integer
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid     bigint;
  v_allowed boolean := false;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    v_uid := p_user_id;
    v_allowed := true;
  ELSE
    v_uid := public.osis_id_dari_auth();
    IF v_uid IS NULL THEN
      RETURN 'ERR_NO_AUTH';
    END IF;

    SELECT (
      public.osis_lintas_angkatan(v_uid)
      OR EXISTS (
        SELECT 1
        FROM public.osis_users u
        WHERE u.id = v_uid
          AND upper(coalesce(u.jabatan, '')) LIKE '%PEMBINA%'
      )
    ) INTO v_allowed;
  END IF;

  IF NOT coalesce(v_allowed, false) THEN
    RETURN 'ERR_NO_AUTH';
  END IF;

  IF p_min_aktif IS NULL OR p_min_cukup IS NULL
     OR p_min_aktif < 1 OR p_min_aktif > 100
     OR p_min_cukup < 0 OR p_min_cukup > 99
     OR p_min_aktif <= p_min_cukup THEN
    RETURN 'ERR_AMBANG_TIDAK_VALID';
  END IF;

  INSERT INTO public.osis_rapor_config (id, min_aktif, min_cukup, updated_at, updated_by)
  VALUES ('default', p_min_aktif, p_min_cukup, now(), v_uid)
  ON CONFLICT (id) DO UPDATE SET
    min_aktif  = EXCLUDED.min_aktif,
    min_cukup  = EXCLUDED.min_cukup,
    updated_at = now(),
    updated_by = v_uid;

  RETURN 'OK';
END;
$function$;

REVOKE ALL ON FUNCTION public.simpan_rapor_config(bigint, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simpan_rapor_config(bigint, integer, integer) TO authenticated;

COMMIT;
