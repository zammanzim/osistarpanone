-- ============================================================================
-- MIGRASI: TABEL PREFERENSI PENGGUNA (public.osis_user_preferences)
-- Menyimpan preferensi lintas perangkat per pengurus OSIS:
--   - menu_favorit : daftar pin menu favorit (Sidebar & Dashboard, maks 6)
--   - tema         : mode, preset warna, pola background, glow, radius, font, motion
--   - sidebar      : collapsed rail, closedGroups
--   - dashboard    : prefScope (pribadi/global), prokerScope (sekbid/global)
--   - extra        : jsonb fleksibel untuk preferensi fitur-fitur mendatang
-- Sifat: NON-DESTRUKTIF (CREATE TABLE IF NOT EXISTS + CREATE OR REPLACE).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.osis_user_preferences (
  user_id      bigint PRIMARY KEY REFERENCES public.osis_users(id) ON DELETE CASCADE,
  menu_favorit text[] DEFAULT NULL,
  tema         jsonb  NOT NULL DEFAULT '{}'::jsonb,
  sidebar      jsonb  NOT NULL DEFAULT '{}'::jsonb,
  dashboard    jsonb  NOT NULL DEFAULT '{}'::jsonb,
  extra        jsonb  NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT osis_user_preferences_tema_obj
    CHECK (jsonb_typeof(tema) = 'object'),
  CONSTRAINT osis_user_preferences_sidebar_obj
    CHECK (jsonb_typeof(sidebar) = 'object'),
  CONSTRAINT osis_user_preferences_dashboard_obj
    CHECK (jsonb_typeof(dashboard) = 'object'),
  CONSTRAINT osis_user_preferences_extra_obj
    CHECK (jsonb_typeof(extra) = 'object'),
  CONSTRAINT osis_user_preferences_pins_max
    CHECK (menu_favorit IS NULL OR coalesce(array_length(menu_favorit, 1), 0) <= 6)
);

COMMENT ON TABLE public.osis_user_preferences IS
  'Preferensi UI & fitur per pengurus OSIS (menu favorit, tema, sidebar, dashboard, extra).';

-- ============================================================================
-- RLS & PERMISSIONS
-- ============================================================================
ALTER TABLE public.osis_user_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.osis_user_preferences FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.osis_user_preferences TO authenticated;

DROP POLICY IF EXISTS osis_user_preferences_select_own
  ON public.osis_user_preferences;

CREATE POLICY osis_user_preferences_select_own
  ON public.osis_user_preferences
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT public.osis_id_dari_auth())
    OR EXISTS (
      SELECT 1
      FROM public.osis_users u
      WHERE u.id = (SELECT public.osis_id_dari_auth())
        AND public.osis_is_super(u.username)
    )
  );

-- ============================================================================
-- RPC 1: preferensi_saya(p_user_id)
-- Membaca preferensi akun login (atau akun target khusus Super Admin saat Mode Uji).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.preferensi_saya(p_user_id bigint DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_caller_id bigint;
  v_target_id bigint;
  v_is_super  boolean := false;
  v_row       public.osis_user_preferences%ROWTYPE;
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN
    v_target_id := p_user_id;
  ELSE
    v_caller_id := public.osis_id_dari_auth();
    IF v_caller_id IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM public.osis_users u
      WHERE u.id = v_caller_id
        AND public.osis_is_super(u.username)
    ) INTO v_is_super;

    IF v_is_super AND p_user_id IS NOT NULL THEN
      v_target_id := p_user_id;
    ELSE
      v_target_id := v_caller_id;
    END IF;
  END IF;

  IF v_target_id IS NULL THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  SELECT * INTO v_row
  FROM public.osis_user_preferences
  WHERE user_id = v_target_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'user_id', v_target_id,
      'menu_favorit', NULL,
      'tema', '{}'::jsonb,
      'sidebar', '{}'::jsonb,
      'dashboard', '{}'::jsonb,
      'extra', '{}'::jsonb,
      'updated_at', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'user_id', v_row.user_id,
    'menu_favorit', CASE
      WHEN v_row.menu_favorit IS NULL THEN NULL
      ELSE to_jsonb(v_row.menu_favorit)
    END,
    'tema', COALESCE(v_row.tema, '{}'::jsonb),
    'sidebar', COALESCE(v_row.sidebar, '{}'::jsonb),
    'dashboard', COALESCE(v_row.dashboard, '{}'::jsonb),
    'extra', COALESCE(v_row.extra, '{}'::jsonb),
    'updated_at', v_row.updated_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.preferensi_saya(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preferensi_saya(bigint) TO authenticated;

-- ============================================================================
-- RPC 2: simpan_preferensi_saya(p_user_id, p_patch)
-- Atomic partial upsert preferensi akun sendiri (tidak bisa ubah akun lain).
-- Mendukung key di p_patch:
--   - menu_favorit : array slug (maks 6) atau null (reset ke default bawaan)
--   - tema         : jsonb object (merge, atau '{}' / null untuk reset)
--   - sidebar      : jsonb object (merge, atau '{}' / null untuk reset)
--   - dashboard    : jsonb object (merge, atau '{}' / null untuk reset)
--   - extra        : jsonb object (merge, atau '{}' / null untuk reset)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.simpan_preferensi_saya(
  p_user_id bigint,
  p_patch   jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid           bigint;
  v_cur           public.osis_user_preferences%ROWTYPE;
  v_has_row       boolean := false;
  v_pins          text[];
  v_tema          jsonb;
  v_sidebar       jsonb;
  v_dashboard     jsonb;
  v_extra         jsonb;
  v_raw_pins      jsonb;
  v_elem          text;
  v_clean_pins    text[] := ARRAY[]::text[];
  v_sub           jsonb;
  v_saved         public.osis_user_preferences%ROWTYPE;
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN
    v_uid := p_user_id;
  ELSE
    v_uid := public.osis_id_dari_auth();
    IF v_uid IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.osis_users WHERE id = v_uid
  ) THEN
    RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
  END IF;

  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN
    RETURN jsonb_build_object('error', 'ERR_PATCH_INVALID');
  END IF;

  IF octet_length(p_patch::text) > 8192 THEN
    RETURN jsonb_build_object('error', 'ERR_PAYLOAD_TOO_LARGE');
  END IF;

  SELECT * INTO v_cur
  FROM public.osis_user_preferences
  WHERE user_id = v_uid;
  v_has_row := FOUND;

  v_pins      := CASE WHEN v_has_row THEN v_cur.menu_favorit ELSE NULL END;
  v_tema      := CASE WHEN v_has_row THEN COALESCE(v_cur.tema, '{}'::jsonb) ELSE '{}'::jsonb END;
  v_sidebar   := CASE WHEN v_has_row THEN COALESCE(v_cur.sidebar, '{}'::jsonb) ELSE '{}'::jsonb END;
  v_dashboard := CASE WHEN v_has_row THEN COALESCE(v_cur.dashboard, '{}'::jsonb) ELSE '{}'::jsonb END;
  v_extra     := CASE WHEN v_has_row THEN COALESCE(v_cur.extra, '{}'::jsonb) ELSE '{}'::jsonb END;

  -- 1. menu_favorit
  IF p_patch ? 'menu_favorit' THEN
    v_raw_pins := p_patch->'menu_favorit';
    IF v_raw_pins IS NULL OR jsonb_typeof(v_raw_pins) = 'null' THEN
      v_pins := NULL;
    ELSIF jsonb_typeof(v_raw_pins) = 'array' THEN
      v_clean_pins := ARRAY[]::text[];
      FOR v_elem IN
        SELECT btrim(value)
        FROM jsonb_array_elements_text(v_raw_pins) AS t(value)
      LOOP
        IF v_elem ~ '^[a-z0-9-]{1,32}$'
           AND NOT (v_elem = ANY(v_clean_pins))
           AND coalesce(array_length(v_clean_pins, 1), 0) < 6 THEN
          v_clean_pins := array_append(v_clean_pins, v_elem);
        END IF;
      END LOOP;
      v_pins := v_clean_pins;
    ELSE
      RETURN jsonb_build_object('error', 'ERR_PINS_INVALID');
    END IF;
  END IF;

  -- 2. tema
  IF p_patch ? 'tema' THEN
    v_sub := p_patch->'tema';
    IF v_sub IS NULL OR jsonb_typeof(v_sub) = 'null' OR v_sub = '{}'::jsonb THEN
      v_tema := '{}'::jsonb;
    ELSIF jsonb_typeof(v_sub) = 'object' THEN
      v_tema := v_tema || v_sub;
    ELSE
      RETURN jsonb_build_object('error', 'ERR_TEMA_INVALID');
    END IF;
  END IF;

  -- 3. sidebar
  IF p_patch ? 'sidebar' THEN
    v_sub := p_patch->'sidebar';
    IF v_sub IS NULL OR jsonb_typeof(v_sub) = 'null' OR v_sub = '{}'::jsonb THEN
      v_sidebar := '{}'::jsonb;
    ELSIF jsonb_typeof(v_sub) = 'object' THEN
      v_sidebar := v_sidebar || v_sub;
    ELSE
      RETURN jsonb_build_object('error', 'ERR_SIDEBAR_INVALID');
    END IF;
  END IF;

  -- 4. dashboard
  IF p_patch ? 'dashboard' THEN
    v_sub := p_patch->'dashboard';
    IF v_sub IS NULL OR jsonb_typeof(v_sub) = 'null' OR v_sub = '{}'::jsonb THEN
      v_dashboard := '{}'::jsonb;
    ELSIF jsonb_typeof(v_sub) = 'object' THEN
      v_dashboard := v_dashboard || v_sub;
    ELSE
      RETURN jsonb_build_object('error', 'ERR_DASHBOARD_INVALID');
    END IF;
  END IF;

  -- 5. extra
  IF p_patch ? 'extra' THEN
    v_sub := p_patch->'extra';
    IF v_sub IS NULL OR jsonb_typeof(v_sub) = 'null' OR v_sub = '{}'::jsonb THEN
      v_extra := '{}'::jsonb;
    ELSIF jsonb_typeof(v_sub) = 'object' THEN
      v_extra := v_extra || v_sub;
    ELSE
      RETURN jsonb_build_object('error', 'ERR_EXTRA_INVALID');
    END IF;
  END IF;

  INSERT INTO public.osis_user_preferences (
    user_id, menu_favorit, tema, sidebar, dashboard, extra, updated_at
  )
  VALUES (
    v_uid, v_pins, v_tema, v_sidebar, v_dashboard, v_extra, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    menu_favorit = EXCLUDED.menu_favorit,
    tema         = EXCLUDED.tema,
    sidebar      = EXCLUDED.sidebar,
    dashboard    = EXCLUDED.dashboard,
    extra        = EXCLUDED.extra,
    updated_at   = now()
  RETURNING * INTO v_saved;

  RETURN jsonb_build_object(
    'status', 'OK',
    'data', jsonb_build_object(
      'user_id', v_saved.user_id,
      'menu_favorit', CASE
        WHEN v_saved.menu_favorit IS NULL THEN NULL
        ELSE to_jsonb(v_saved.menu_favorit)
      END,
      'tema', v_saved.tema,
      'sidebar', v_saved.sidebar,
      'dashboard', v_saved.dashboard,
      'extra', v_saved.extra,
      'updated_at', v_saved.updated_at
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.simpan_preferensi_saya(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simpan_preferensi_saya(bigint, jsonb) TO authenticated;
