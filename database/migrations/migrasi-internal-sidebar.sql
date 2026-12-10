-- ============================================================================
-- MIGRASI: KONFIGURASI GLOBAL SIDEBAR INTERNAL (public.osis_internal_sidebar)
-- Menyimpan susunan menu sidebar global untuk portal React internal-app:
--   - groups      : urutan, nama, ikon Lucide, warna badge, superOnly
--   - items       : urutan modul bawaan (rename/hide/pindah grup) & menu custom
--   - defaultPins : seed default menu favorit untuk pengurus baru (maks 6)
--
-- Akses:
--   - SELECT / baca  : semua pengurus OSIS yang login (anon diblokir total)
--   - UPDATE / tulis : HANYA Super Admin lewat RPC simpan_internal_sidebar()
--
-- Sifat: NON-DESTRUKTIF & IDEMPOTEN (aman dijalankan berulang kali).
-- Cara pakai: Supabase SQL Editor > tempel > Run.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.osis_internal_sidebar (
  id         text PRIMARY KEY DEFAULT 'default'
             CHECK (id = 'default'),
  config     jsonb NOT NULL DEFAULT '{}'::jsonb
             CHECK (jsonb_typeof(config) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint REFERENCES public.osis_users(id) ON DELETE SET NULL
);

COMMENT ON TABLE public.osis_internal_sidebar IS
  'Konfigurasi global sidebar portal internal-app (dikelola Super Admin, dibaca semua pengurus OSIS).';

CREATE INDEX IF NOT EXISTS idx_osis_internal_sidebar_updated_by
  ON public.osis_internal_sidebar (updated_by);

-- ============================================================================
-- RLS & PERMISSIONS
-- ============================================================================
ALTER TABLE public.osis_internal_sidebar ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.osis_internal_sidebar FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.osis_internal_sidebar TO authenticated;

DROP POLICY IF EXISTS osis_internal_sidebar_select_osis
  ON public.osis_internal_sidebar;

CREATE POLICY osis_internal_sidebar_select_osis
  ON public.osis_internal_sidebar
  FOR SELECT
  TO authenticated
  USING ((SELECT public.osis_id_dari_auth()) IS NOT NULL);

-- ============================================================================
-- RPC 1: ambil_internal_sidebar(p_user_id)
-- Membaca konfigurasi global sidebar internal-app untuk pengurus OSIS login.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.ambil_internal_sidebar(
  p_user_id bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid bigint;
  v_row public.osis_internal_sidebar%ROWTYPE;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    v_uid := p_user_id;
  ELSE
    v_uid := public.osis_id_dari_auth();
    IF v_uid IS NULL THEN
      RETURN jsonb_build_object('error', 'ERR_NO_AUTH');
    END IF;
  END IF;

  SELECT * INTO v_row
  FROM public.osis_internal_sidebar
  WHERE id = 'default';

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'config', '{}'::jsonb,
      'updated_at', NULL,
      'updated_by', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'config', COALESCE(v_row.config, '{}'::jsonb),
    'updated_at', v_row.updated_at,
    'updated_by', v_row.updated_by
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.ambil_internal_sidebar(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ambil_internal_sidebar(bigint) TO authenticated;

-- ============================================================================
-- RPC 2: simpan_internal_sidebar(p_user_id, p_config)
-- Menyimpan konfigurasi global sidebar internal-app (khusus Super Admin).
-- Kirim NULL atau '{}' untuk mengembalikan ke susunan bawaan.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.simpan_internal_sidebar(
  p_user_id bigint,
  p_config  jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid          bigint;
  v_is_super     boolean := false;
  v_clean        jsonb := '{}'::jsonb;
  v_groups       jsonb;
  v_items        jsonb;
  v_pins         jsonb;
  v_grp          jsonb;
  v_item         jsonb;
  v_clean_groups jsonb := '[]'::jsonb;
  v_clean_items  jsonb := '[]'::jsonb;
  v_clean_pins   jsonb := '[]'::jsonb;
  v_group_ids    text[] := ARRAY[]::text[];
  v_item_ids     text[] := ARRAY[]::text[];
  v_pin_ids      text[] := ARRAY[]::text[];
  v_gid          text;
  v_gname        text;
  v_gicon        text;
  v_gtone        text;
  v_gsuper       boolean;
  v_iid          text;
  v_ikind        text;
  v_igroup       text;
  v_ilabel       text;
  v_idesc        text;
  v_iicon        text;
  v_ipath        text;
  v_iext         boolean;
  v_ihidden      boolean;
  v_isuper       boolean;
  v_pin          text;
  v_saved        public.osis_internal_sidebar%ROWTYPE;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    v_uid := p_user_id;
    v_is_super := true;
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

  IF NOT v_is_super THEN
    RETURN jsonb_build_object('error', 'ERR_SUPER_ONLY');
  END IF;

  -- Reset ke bawaan jika p_config NULL atau object kosong
  IF p_config IS NULL OR jsonb_typeof(p_config) = 'null' OR p_config = '{}'::jsonb THEN
    v_clean := '{}'::jsonb;
  ELSE
    IF jsonb_typeof(p_config) <> 'object' THEN
      RETURN jsonb_build_object('error', 'ERR_CONFIG_INVALID');
    END IF;

    IF octet_length(p_config::text) > 32768 THEN
      RETURN jsonb_build_object('error', 'ERR_PAYLOAD_TOO_LARGE');
    END IF;

    v_groups := p_config->'groups';
    v_items  := p_config->'items';

    IF v_groups IS NULL OR jsonb_typeof(v_groups) <> 'array'
       OR jsonb_array_length(v_groups) < 1
       OR jsonb_array_length(v_groups) > 20 THEN
      RETURN jsonb_build_object('error', 'ERR_GROUPS_INVALID');
    END IF;

    IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array'
       OR jsonb_array_length(v_items) < 1
       OR jsonb_array_length(v_items) > 60 THEN
      RETURN jsonb_build_object('error', 'ERR_ITEMS_INVALID');
    END IF;

    -- 1. Validasi & sanitasi grup
    FOR v_grp IN SELECT * FROM jsonb_array_elements(v_groups) LOOP
      IF jsonb_typeof(v_grp) <> 'object' THEN
        RETURN jsonb_build_object('error', 'ERR_GROUPS_INVALID');
      END IF;

      v_gid   := lower(btrim(COALESCE(v_grp->>'id', '')));
      v_gname := btrim(COALESCE(v_grp->>'name', ''));
      v_gicon := lower(btrim(COALESCE(v_grp->>'icon', 'layers')));
      v_gtone := lower(btrim(COALESCE(v_grp->>'tone', 'slate')));
      v_gsuper := COALESCE((v_grp->>'superOnly') IN ('true', '1', 't'), false);

      IF v_gid !~ '^[a-z0-9-]{1,32}$' OR v_gname = '' OR char_length(v_gname) > 40 THEN
        RETURN jsonb_build_object('error', 'ERR_GROUP_FIELD_INVALID');
      END IF;
      IF v_gid = ANY(v_group_ids) THEN
        RETURN jsonb_build_object('error', 'ERR_GROUP_DUPLICATE');
      END IF;
      IF v_gicon !~ '^[a-z0-9-]{1,40}$' THEN
        v_gicon := 'layers';
      END IF;
      IF v_gtone NOT IN ('red', 'orange', 'purple', 'blue', 'green', 'ink', 'amber', 'pink', 'teal', 'slate') THEN
        v_gtone := 'slate';
      END IF;

      v_group_ids := array_append(v_group_ids, v_gid);
      v_clean_groups := v_clean_groups || jsonb_build_object(
        'id', v_gid,
        'name', v_gname,
        'icon', v_gicon,
        'tone', v_gtone,
        'superOnly', v_gsuper
      );
    END LOOP;

    -- 2. Validasi & sanitasi item menu
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_items) LOOP
      IF jsonb_typeof(v_item) <> 'object' THEN
        RETURN jsonb_build_object('error', 'ERR_ITEMS_INVALID');
      END IF;

      v_iid     := lower(btrim(COALESCE(v_item->>'id', '')));
      v_ikind   := lower(btrim(COALESCE(v_item->>'kind', 'builtin')));
      v_igroup  := lower(btrim(COALESCE(v_item->>'groupId', '')));
      v_ilabel  := NULLIF(btrim(COALESCE(v_item->>'label', '')), '');
      v_idesc   := NULLIF(btrim(COALESCE(v_item->>'description', '')), '');
      v_iicon   := NULLIF(lower(btrim(COALESCE(v_item->>'icon', ''))), '');
      v_ipath   := NULLIF(btrim(COALESCE(v_item->>'path', '')), '');
      v_iext    := COALESCE((v_item->>'external') IN ('true', '1', 't'), false);
      v_ihidden := COALESCE((v_item->>'hidden') IN ('true', '1', 't'), false);
      v_isuper  := COALESCE((v_item->>'superOnly') IN ('true', '1', 't'), false);

      IF v_iid !~ '^[a-z0-9-]{1,32}$' THEN
        RETURN jsonb_build_object('error', 'ERR_ITEM_ID_INVALID');
      END IF;
      IF v_iid = ANY(v_item_ids) THEN
        RETURN jsonb_build_object('error', 'ERR_ITEM_DUPLICATE');
      END IF;
      IF v_ikind NOT IN ('builtin', 'custom') THEN
        RETURN jsonb_build_object('error', 'ERR_ITEM_KIND_INVALID');
      END IF;
      IF NOT (v_igroup = ANY(v_group_ids)) THEN
        v_igroup := v_group_ids[1];
      END IF;

      IF v_ilabel IS NOT NULL AND char_length(v_ilabel) > 48 THEN
        RETURN jsonb_build_object('error', 'ERR_ITEM_LABEL_TOO_LONG');
      END IF;
      IF v_idesc IS NOT NULL AND char_length(v_idesc) > 140 THEN
        v_idesc := left(v_idesc, 140);
      END IF;
      IF v_iicon IS NOT NULL AND v_iicon !~ '^[a-z0-9-]{1,40}$' THEN
        v_iicon := NULL;
      END IF;

      IF v_ikind = 'custom' THEN
        IF v_ilabel IS NULL OR v_ipath IS NULL THEN
          RETURN jsonb_build_object('error', 'ERR_CUSTOM_ITEM_REQUIRED');
        END IF;
        IF char_length(v_ipath) > 300 THEN
          RETURN jsonb_build_object('error', 'ERR_ITEM_PATH_TOO_LONG');
        END IF;
        -- Hanya izinkan path internal (/..., bukan //...) atau URL http(s):// tanpa spasi
        IF v_ipath ~ '^//' OR v_ipath !~* '^(/[^[:space:]]*|https?://[^[:space:]]+)$' THEN
          RETURN jsonb_build_object('error', 'ERR_ITEM_PATH_UNSAFE');
        END IF;
        IF v_ipath ~* '^https?://' THEN
          v_iext := true;
        END IF;
      ELSE
        -- Modul bawaan tidak perlu override path dari client
        v_ipath := NULL;
        v_iext  := false;
      END IF;

      v_item_ids := array_append(v_item_ids, v_iid);
      v_clean_items := v_clean_items || jsonb_strip_nulls(jsonb_build_object(
        'id', v_iid,
        'kind', v_ikind,
        'groupId', v_igroup,
        'label', v_ilabel,
        'description', v_idesc,
        'icon', v_iicon,
        'path', v_ipath,
        'external', CASE WHEN v_ikind = 'custom' THEN v_iext ELSE NULL END,
        'hidden', CASE WHEN v_ihidden THEN true ELSE NULL END,
        'superOnly', CASE WHEN v_isuper THEN true ELSE NULL END
      ));
    END LOOP;

    -- 3. Opsional: defaultPins (maks 6)
    v_pins := p_config->'defaultPins';
    IF v_pins IS NOT NULL AND jsonb_typeof(v_pins) = 'array' THEN
      FOR v_pin IN
        SELECT lower(btrim(value))
        FROM jsonb_array_elements_text(v_pins) AS t(value)
      LOOP
        IF v_pin ~ '^[a-z0-9-]{1,32}$'
           AND (v_pin = ANY(v_item_ids))
           AND NOT (v_pin = ANY(v_pin_ids))
           AND coalesce(array_length(v_pin_ids, 1), 0) < 6 THEN
          v_pin_ids := array_append(v_pin_ids, v_pin);
          v_clean_pins := v_clean_pins || to_jsonb(v_pin);
        END IF;
      END LOOP;
    END IF;

    v_clean := jsonb_build_object(
      'v', 1,
      'groups', v_clean_groups,
      'items', v_clean_items
    );
    IF jsonb_array_length(v_clean_pins) > 0 THEN
      v_clean := v_clean || jsonb_build_object('defaultPins', v_clean_pins);
    END IF;
  END IF;

  INSERT INTO public.osis_internal_sidebar (id, config, updated_at, updated_by)
  VALUES ('default', v_clean, now(), v_uid)
  ON CONFLICT (id) DO UPDATE SET
    config     = EXCLUDED.config,
    updated_at = now(),
    updated_by = EXCLUDED.updated_by
  RETURNING * INTO v_saved;

  RETURN jsonb_build_object(
    'status', 'OK',
    'data', jsonb_build_object(
      'config', v_saved.config,
      'updated_at', v_saved.updated_at,
      'updated_by', v_saved.updated_by
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.simpan_internal_sidebar(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simpan_internal_sidebar(bigint, jsonb) TO authenticated;

COMMIT;
