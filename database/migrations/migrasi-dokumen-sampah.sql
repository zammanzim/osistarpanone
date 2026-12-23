-- Migrasi: Tong Sampah (Soft Delete / Restore / Kosongkan Sampah) untuk Arsip Dokumen
-- Menambahkan kolom deleted_at, deleted_by, deleted_by_nama, deleted_with_folder_id
-- pada public.osis_dokumen_folder & public.osis_dokumen.
-- Catatan: deleted_with_folder_id IS NULL menandakan item dihapus langsung (tampil di root Sampah).
-- Jika suatu folder dihapus, seluruh turunan & dokumennya ikut ditandai deleted_with_folder_id = <root_folder_id>
-- sehingga saat dipulihkan, seluruh isi ikut kembali utuh bersama foldernya.

-- 1) Kolom soft-delete pada osis_dokumen_folder
ALTER TABLE public.osis_dokumen_folder
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS deleted_by bigint REFERENCES public.osis_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deleted_by_nama text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS deleted_with_folder_id bigint DEFAULT NULL;

-- 2) Kolom soft-delete pada osis_dokumen
ALTER TABLE public.osis_dokumen
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS deleted_by bigint REFERENCES public.osis_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deleted_by_nama text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS deleted_with_folder_id bigint DEFAULT NULL;

-- 3) Partial indexes agar query aktif & query Sampah tetap cepat
CREATE INDEX IF NOT EXISTS idx_osis_dokumen_folder_active
  ON public.osis_dokumen_folder (angkatan_id, acara_id, parent_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_osis_dokumen_folder_trash
  ON public.osis_dokumen_folder (angkatan_id, deleted_at DESC)
  WHERE deleted_at IS NOT NULL AND deleted_with_folder_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_osis_dokumen_folder_trash_root
  ON public.osis_dokumen_folder (deleted_with_folder_id)
  WHERE deleted_with_folder_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_osis_dokumen_active
  ON public.osis_dokumen (angkatan_id, acara_id, folder_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_osis_dokumen_trash
  ON public.osis_dokumen (angkatan_id, deleted_at DESC)
  WHERE deleted_at IS NOT NULL AND deleted_with_folder_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_osis_dokumen_trash_root
  ON public.osis_dokumen (deleted_with_folder_id)
  WHERE deleted_with_folder_id IS NOT NULL;

-- 4) RPC buang_dokumen_ke_sampah
CREATE OR REPLACE FUNCTION public.buang_dokumen_ke_sampah(
  p_user_id bigint,
  p_id bigint,
  p_nama_penghapus text DEFAULT ''
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id INTO v_ang
  FROM public.osis_dokumen
  WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  UPDATE public.osis_dokumen SET
    deleted_at = now(),
    deleted_by = p_user_id,
    deleted_by_nama = left(COALESCE(p_nama_penghapus, ''), 120),
    deleted_with_folder_id = NULL
  WHERE id = p_id;

  RETURN 'OK';
END;
$function$;

-- 5) RPC buang_folder_ke_sampah (recursive soft-delete folder + seluruh subfolder & dokumen)
CREATE OR REPLACE FUNCTION public.buang_folder_ke_sampah(
  p_user_id bigint,
  p_id bigint,
  p_nama_penghapus text DEFAULT ''
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_subtree bigint[];
  v_n_folders integer := 0;
  v_n_docs integer := 0;
  v_now timestamptz := now();
  v_actor_nama text := left(COALESCE(p_nama_penghapus, ''), 120);
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  SELECT angkatan_id INTO v_ang
  FROM public.osis_dokumen_folder
  WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  WITH RECURSIVE tree AS (
    SELECT id FROM public.osis_dokumen_folder WHERE id = p_id
    UNION ALL
    SELECT f.id
    FROM public.osis_dokumen_folder f
    INNER JOIN tree t ON f.parent_id = t.id
    WHERE f.deleted_at IS NULL
  )
  SELECT COALESCE(array_agg(id), ARRAY[]::bigint[]) INTO v_subtree FROM tree;

  -- Root folder ditandai deleted_with_folder_id = NULL
  UPDATE public.osis_dokumen_folder SET
    deleted_at = v_now,
    deleted_by = p_user_id,
    deleted_by_nama = v_actor_nama,
    deleted_with_folder_id = NULL,
    updated_at = v_now
  WHERE id = p_id;

  -- Subfolder turunan yang belum di Sampah ikut ditandai
  UPDATE public.osis_dokumen_folder SET
    deleted_at = v_now,
    deleted_by = p_user_id,
    deleted_by_nama = v_actor_nama,
    deleted_with_folder_id = p_id,
    updated_at = v_now
  WHERE id = ANY(v_subtree) AND id <> p_id AND deleted_at IS NULL;
  GET DIAGNOSTICS v_n_folders = ROW_COUNT;
  v_n_folders := v_n_folders + 1;

  -- Dokumen di subtree yang belum di Sampah ikut ditandai
  UPDATE public.osis_dokumen SET
    deleted_at = v_now,
    deleted_by = p_user_id,
    deleted_by_nama = v_actor_nama,
    deleted_with_folder_id = p_id
  WHERE folder_id = ANY(v_subtree) AND deleted_at IS NULL;
  GET DIAGNOSTICS v_n_docs = ROW_COUNT;

  RETURN jsonb_build_object(
    'status', 'OK',
    'trashed_folders', v_n_folders,
    'trashed_docs', v_n_docs
  );
END;
$function$;

-- 6) RPC pulihkan_dokumen
CREATE OR REPLACE FUNCTION public.pulihkan_dokumen(
  p_user_id bigint,
  p_id bigint
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_acara bigint;
  v_folder bigint;
  v_folder_ok boolean := false;
  v_acara_ok boolean := false;
  v_to_root boolean := false;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  SELECT angkatan_id, acara_id, folder_id
  INTO v_ang, v_acara, v_folder
  FROM public.osis_dokumen
  WHERE id = p_id AND deleted_at IS NOT NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  IF v_folder IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.osis_dokumen_folder
      WHERE id = v_folder AND deleted_at IS NULL
    ) INTO v_folder_ok;
    IF NOT v_folder_ok THEN
      v_folder := NULL;
      v_to_root := true;
    END IF;
  END IF;

  IF v_acara IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.osis_dokumen_acara WHERE id = v_acara
    ) INTO v_acara_ok;
    IF NOT v_acara_ok THEN
      v_acara := NULL;
      v_folder := NULL;
      v_to_root := true;
    END IF;
  END IF;

  UPDATE public.osis_dokumen SET
    deleted_at = NULL,
    deleted_by = NULL,
    deleted_by_nama = '',
    deleted_with_folder_id = NULL,
    acara_id = v_acara,
    folder_id = v_folder
  WHERE id = p_id;

  RETURN jsonb_build_object('status', 'OK', 'restored_to_root', v_to_root);
END;
$function$;

-- 7) RPC pulihkan_folder (restore folder beserta seluruh isi yang ikut terbuang bersamanya)
CREATE OR REPLACE FUNCTION public.pulihkan_folder(
  p_user_id bigint,
  p_id bigint
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_acara bigint;
  v_parent bigint;
  v_parent_ok boolean := false;
  v_acara_ok boolean := false;
  v_to_root boolean := false;
  v_n_folders integer := 0;
  v_n_docs integer := 0;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  SELECT angkatan_id, acara_id, parent_id
  INTO v_ang, v_acara, v_parent
  FROM public.osis_dokumen_folder
  WHERE id = p_id AND deleted_at IS NOT NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  IF v_parent IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.osis_dokumen_folder
      WHERE id = v_parent AND deleted_at IS NULL
    ) INTO v_parent_ok;
    IF NOT v_parent_ok THEN
      v_parent := NULL;
      v_to_root := true;
    END IF;
  END IF;

  IF v_acara IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.osis_dokumen_acara WHERE id = v_acara
    ) INTO v_acara_ok;
    IF NOT v_acara_ok THEN
      v_acara := NULL;
      v_parent := NULL;
      v_to_root := true;
    END IF;
  END IF;

  UPDATE public.osis_dokumen_folder SET
    deleted_at = NULL,
    deleted_by = NULL,
    deleted_by_nama = '',
    deleted_with_folder_id = NULL,
    acara_id = v_acara,
    parent_id = v_parent,
    updated_at = now()
  WHERE id = p_id;

  UPDATE public.osis_dokumen_folder SET
    deleted_at = NULL,
    deleted_by = NULL,
    deleted_by_nama = '',
    deleted_with_folder_id = NULL,
    acara_id = COALESCE(CASE WHEN v_acara_ok THEN acara_id ELSE NULL END, v_acara),
    updated_at = now()
  WHERE deleted_with_folder_id = p_id;
  GET DIAGNOSTICS v_n_folders = ROW_COUNT;
  v_n_folders := v_n_folders + 1;

  UPDATE public.osis_dokumen SET
    deleted_at = NULL,
    deleted_by = NULL,
    deleted_by_nama = '',
    deleted_with_folder_id = NULL,
    acara_id = COALESCE(CASE WHEN v_acara_ok THEN acara_id ELSE NULL END, v_acara)
  WHERE deleted_with_folder_id = p_id;
  GET DIAGNOSTICS v_n_docs = ROW_COUNT;

  RETURN jsonb_build_object(
    'status', 'OK',
    'restored_folders', v_n_folders,
    'restored_docs', v_n_docs,
    'restored_to_root', v_to_root
  );
END;
$function$;

-- 8) RPC kosongkan_sampah_dokumen (hapus permanen seluruh isi Sampah untuk angkatan & kembalikan file_paths R2)
CREATE OR REPLACE FUNCTION public.kosongkan_sampah_dokumen(
  p_user_id bigint,
  p_angkatan_id bigint DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_paths text[];
  v_n_docs integer := 0;
  v_n_folders integer := 0;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  IF p_angkatan_id IS NOT NULL AND p_angkatan_id > 0 THEN
    v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
    IF v_ang IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;

  IF v_ang IS NOT NULL THEN
    SELECT
      COALESCE(array_agg(file_path) FILTER (WHERE btrim(COALESCE(file_path, '')) <> ''), ARRAY[]::text[]),
      COUNT(*)::integer
    INTO v_paths, v_n_docs
    FROM public.osis_dokumen
    WHERE deleted_at IS NOT NULL AND angkatan_id = v_ang;

    DELETE FROM public.osis_dokumen WHERE deleted_at IS NOT NULL AND angkatan_id = v_ang;
    DELETE FROM public.osis_dokumen_folder WHERE deleted_at IS NOT NULL AND angkatan_id = v_ang;
    GET DIAGNOSTICS v_n_folders = ROW_COUNT;
  ELSE
    -- Hanya lintas-angkatan jika tidak filter angkatan
    IF NOT public.osis_lintas_angkatan(p_user_id) THEN
      v_ang := public.osis_target_angkatan(p_user_id, NULL);
      IF v_ang IS NULL THEN
        RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
      END IF;
      SELECT
        COALESCE(array_agg(file_path) FILTER (WHERE btrim(COALESCE(file_path, '')) <> ''), ARRAY[]::text[]),
        COUNT(*)::integer
      INTO v_paths, v_n_docs
      FROM public.osis_dokumen
      WHERE deleted_at IS NOT NULL AND angkatan_id = v_ang;

      DELETE FROM public.osis_dokumen WHERE deleted_at IS NOT NULL AND angkatan_id = v_ang;
      DELETE FROM public.osis_dokumen_folder WHERE deleted_at IS NOT NULL AND angkatan_id = v_ang;
      GET DIAGNOSTICS v_n_folders = ROW_COUNT;
    ELSE
      SELECT
        COALESCE(array_agg(file_path) FILTER (WHERE btrim(COALESCE(file_path, '')) <> ''), ARRAY[]::text[]),
        COUNT(*)::integer
      INTO v_paths, v_n_docs
      FROM public.osis_dokumen
      WHERE deleted_at IS NOT NULL;

      DELETE FROM public.osis_dokumen WHERE deleted_at IS NOT NULL;
      DELETE FROM public.osis_dokumen_folder WHERE deleted_at IS NOT NULL;
      GET DIAGNOSTICS v_n_folders = ROW_COUNT;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'status', 'OK',
    'deleted_folders', v_n_folders,
    'deleted_docs', v_n_docs,
    'file_paths', to_jsonb(COALESCE(v_paths, ARRAY[]::text[]))
  );
END;
$function$;

-- 9) Perbarui hapus_dokumen_folder agar juga membersihkan file_path yang deleted_with_folder_id = p_id
CREATE OR REPLACE FUNCTION public.hapus_dokumen_folder(
  p_user_id bigint,
  p_id bigint
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_subtree bigint[];
  v_paths text[];
  v_n_docs integer := 0;
  v_n_folders integer := 0;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN
      RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
    END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  SELECT angkatan_id INTO v_ang FROM public.osis_dokumen_folder WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ERR_NOT_FOUND');
  END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN
    RETURN jsonb_build_object('status', 'ERR_NO_AUTH');
  END IF;

  WITH RECURSIVE tree AS (
    SELECT id FROM public.osis_dokumen_folder WHERE id = p_id
    UNION
    SELECT f.id
    FROM public.osis_dokumen_folder f
    INNER JOIN tree t ON f.parent_id = t.id OR f.deleted_with_folder_id = t.id
  )
  SELECT COALESCE(array_agg(id), ARRAY[]::bigint[]) INTO v_subtree FROM tree;

  v_n_folders := COALESCE(array_length(v_subtree, 1), 0);

  SELECT
    COALESCE(array_agg(file_path) FILTER (WHERE btrim(COALESCE(file_path, '')) <> ''), ARRAY[]::text[]),
    COUNT(*)::integer
  INTO v_paths, v_n_docs
  FROM public.osis_dokumen
  WHERE folder_id = ANY(v_subtree) OR deleted_with_folder_id = ANY(v_subtree);

  DELETE FROM public.osis_dokumen
  WHERE folder_id = ANY(v_subtree) OR deleted_with_folder_id = ANY(v_subtree);
  DELETE FROM public.osis_dokumen_folder WHERE id = ANY(v_subtree);

  RETURN jsonb_build_object(
    'status', 'OK',
    'deleted_folders', v_n_folders,
    'deleted_docs', v_n_docs,
    'file_paths', to_jsonb(COALESCE(v_paths, ARRAY[]::text[]))
  );
END;
$function$;

-- 10) Guard RPC lama agar tidak bisa upload/pindah ke folder yang sedang di Sampah
CREATE OR REPLACE FUNCTION public.buat_dokumen_folder(
  p_user_id bigint,
  p_nama text,
  p_acara_id bigint DEFAULT NULL,
  p_parent_id bigint DEFAULT NULL,
  p_pengunggah text DEFAULT '',
  p_angkatan_id bigint DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  nid bigint;
  v_ang bigint;
  v_acara bigint := NULL;
  v_parent bigint := NULL;
  v_parent_acara bigint := NULL;
  v_clean_nama text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN -1; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN RETURN -1; END IF;
  v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
  IF v_ang IS NULL THEN RETURN -1; END IF;

  v_clean_nama := COALESCE(NULLIF(btrim(p_nama), ''), '');
  IF v_clean_nama = '' THEN RETURN -2; END IF;

  IF p_parent_id IS NOT NULL AND p_parent_id > 0 THEN
    SELECT id, acara_id INTO v_parent, v_parent_acara
    FROM public.osis_dokumen_folder
    WHERE id = p_parent_id AND angkatan_id = v_ang AND deleted_at IS NULL;
    IF NOT FOUND THEN RETURN -3; END IF;
    v_acara := v_parent_acara;
  ELSIF p_acara_id IS NOT NULL AND p_acara_id > 0 THEN
    SELECT id INTO v_acara
    FROM public.osis_dokumen_acara
    WHERE id = p_acara_id AND angkatan_id = v_ang;
    IF NOT FOUND THEN RETURN -3; END IF;
  END IF;

  INSERT INTO public.osis_dokumen_folder (
    nama, acara_id, parent_id, angkatan_id, created_by, pengunggah
  ) VALUES (
    left(v_clean_nama, 120),
    v_acara,
    v_parent,
    v_ang,
    p_user_id,
    left(COALESCE(p_pengunggah, ''), 120)
  ) RETURNING id INTO nid;

  RETURN nid;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_dokumen_folder(
  p_user_id bigint,
  p_id bigint,
  p_nama text,
  p_acara_id bigint DEFAULT NULL,
  p_parent_id bigint DEFAULT NULL,
  p_pindah boolean DEFAULT false
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_old_acara bigint;
  v_next_acara bigint := NULL;
  v_next_parent bigint := NULL;
  v_clean_nama text;
  v_in_cycle boolean := false;
  v_subtree bigint[];
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id, acara_id INTO v_ang, v_old_acara
  FROM public.osis_dokumen_folder
  WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  v_clean_nama := NULLIF(btrim(COALESCE(p_nama, '')), '');

  IF NOT COALESCE(p_pindah, false) THEN
    IF v_clean_nama IS NULL THEN RETURN 'ERR_NAMA'; END IF;
    UPDATE public.osis_dokumen_folder SET
      nama = left(v_clean_nama, 120),
      updated_at = now()
    WHERE id = p_id;
    RETURN 'OK';
  END IF;

  IF p_parent_id IS NOT NULL AND p_parent_id > 0 THEN
    IF p_parent_id = p_id THEN RETURN 'ERR_CYCLE'; END IF;

    SELECT acara_id INTO v_next_acara
    FROM public.osis_dokumen_folder
    WHERE id = p_parent_id AND angkatan_id = v_ang AND deleted_at IS NULL;
    IF NOT FOUND THEN RETURN 'ERR_FOLDER'; END IF;

    WITH RECURSIVE tree AS (
      SELECT id FROM public.osis_dokumen_folder WHERE id = p_id
      UNION ALL
      SELECT f.id
      FROM public.osis_dokumen_folder f
      INNER JOIN tree t ON f.parent_id = t.id
    )
    SELECT EXISTS (SELECT 1 FROM tree WHERE id = p_parent_id) INTO v_in_cycle;
    IF v_in_cycle THEN RETURN 'ERR_CYCLE'; END IF;

    v_next_parent := p_parent_id;
  ELSIF p_acara_id IS NOT NULL AND p_acara_id > 0 THEN
    SELECT id INTO v_next_acara
    FROM public.osis_dokumen_acara
    WHERE id = p_acara_id AND angkatan_id = v_ang;
    IF NOT FOUND THEN RETURN 'ERR_ACARA'; END IF;
    v_next_parent := NULL;
  ELSE
    v_next_acara := NULL;
    v_next_parent := NULL;
  END IF;

  UPDATE public.osis_dokumen_folder SET
    nama = left(COALESCE(v_clean_nama, nama), 120),
    acara_id = v_next_acara,
    parent_id = v_next_parent,
    updated_at = now()
  WHERE id = p_id;

  IF v_old_acara IS DISTINCT FROM v_next_acara THEN
    WITH RECURSIVE tree AS (
      SELECT id FROM public.osis_dokumen_folder WHERE id = p_id
      UNION ALL
      SELECT f.id
      FROM public.osis_dokumen_folder f
      INNER JOIN tree t ON f.parent_id = t.id
    )
    SELECT array_agg(id) INTO v_subtree FROM tree;

    UPDATE public.osis_dokumen_folder
    SET acara_id = v_next_acara, updated_at = now()
    WHERE id = ANY(v_subtree);

    UPDATE public.osis_dokumen
    SET acara_id = v_next_acara
    WHERE folder_id = ANY(v_subtree);
  END IF;

  RETURN 'OK';
END;
$function$;

CREATE OR REPLACE FUNCTION public.pindah_dokumen(
  p_user_id bigint,
  p_id bigint,
  p_acara_id bigint DEFAULT NULL,
  p_folder_id bigint DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_next_acara bigint := NULL;
  v_next_folder bigint := NULL;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id INTO v_ang
  FROM public.osis_dokumen
  WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  IF p_folder_id IS NOT NULL AND p_folder_id > 0 THEN
    SELECT id, acara_id INTO v_next_folder, v_next_acara
    FROM public.osis_dokumen_folder
    WHERE id = p_folder_id AND angkatan_id = v_ang AND deleted_at IS NULL;
    IF NOT FOUND THEN RETURN 'ERR_FOLDER'; END IF;
  ELSIF p_acara_id IS NOT NULL AND p_acara_id > 0 THEN
    SELECT id INTO v_next_acara
    FROM public.osis_dokumen_acara
    WHERE id = p_acara_id AND angkatan_id = v_ang;
    IF NOT FOUND THEN RETURN 'ERR_ACARA'; END IF;
    v_next_folder := NULL;
  ELSE
    v_next_acara := NULL;
    v_next_folder := NULL;
  END IF;

  UPDATE public.osis_dokumen SET
    acara_id = v_next_acara,
    folder_id = v_next_folder
  WHERE id = p_id;

  RETURN 'OK';
END;
$function$;

CREATE OR REPLACE FUNCTION public.buat_dokumen(
  p_user_id bigint,
  p_nama text,
  p_kategori text,
  p_tahun integer,
  p_divisi text,
  p_deskripsi text,
  p_file_path text,
  p_file_type text,
  p_mime text,
  p_ukuran_bytes bigint,
  p_pengunggah text,
  p_angkatan_id bigint DEFAULT NULL,
  p_acara_id bigint DEFAULT NULL,
  p_folder_id bigint DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  nid bigint;
  v_ang bigint;
  v_acara bigint := NULL;
  v_folder bigint := NULL;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN -1; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN RETURN -1; END IF;
  v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
  IF v_ang IS NULL THEN RETURN -1; END IF;

  p_nama := COALESCE(NULLIF(btrim(p_nama), ''), '');
  p_file_path := COALESCE(NULLIF(btrim(p_file_path), ''), '');
  IF p_nama = '' OR p_file_path = '' THEN RETURN -2; END IF;

  IF p_folder_id IS NOT NULL AND p_folder_id > 0 THEN
    SELECT id, acara_id INTO v_folder, v_acara
    FROM public.osis_dokumen_folder
    WHERE id = p_folder_id AND angkatan_id = v_ang AND deleted_at IS NULL;
    IF NOT FOUND THEN RETURN -4; END IF;
  ELSIF p_acara_id IS NOT NULL AND p_acara_id > 0 THEN
    SELECT id INTO v_acara
    FROM public.osis_dokumen_acara
    WHERE id = p_acara_id AND angkatan_id = v_ang;
    IF NOT FOUND THEN RETURN -3; END IF;
  END IF;

  INSERT INTO public.osis_dokumen (
    nama, kategori, tahun, divisi, deskripsi,
    file_path, file_type, mime, ukuran_bytes, pengunggah,
    created_by, angkatan_id, acara_id, folder_id
  ) VALUES (
    left(p_nama, 160),
    left(COALESCE(NULLIF(btrim(p_kategori), ''), 'Lainnya'), 40),
    COALESCE(p_tahun, EXTRACT(YEAR FROM CURRENT_DATE)::integer),
    left(COALESCE(p_divisi, ''), 80),
    left(COALESCE(p_deskripsi, ''), 1000),
    left(p_file_path, 300),
    left(COALESCE(p_file_type, 'lainnya'), 20),
    left(COALESCE(p_mime, ''), 100),
    GREATEST(COALESCE(p_ukuran_bytes, 0), 0),
    left(COALESCE(p_pengunggah, ''), 120),
    p_user_id, v_ang, v_acara, v_folder
  ) RETURNING id INTO nid;

  RETURN nid;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_dokumen(
  p_user_id bigint,
  p_id bigint,
  p_nama text,
  p_kategori text,
  p_tahun integer,
  p_divisi text,
  p_deskripsi text,
  p_file_path text,
  p_file_type text,
  p_mime text,
  p_ukuran_bytes bigint,
  p_pengunggah text,
  p_acara_id bigint DEFAULT NULL,
  p_folder_id bigint DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang bigint;
  v_next_acara bigint := NULL;
  v_next_folder bigint := NULL;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'dokumen') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id INTO v_ang
  FROM public.osis_dokumen
  WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  IF p_folder_id IS NOT NULL AND p_folder_id > 0 THEN
    SELECT id, acara_id INTO v_next_folder, v_next_acara
    FROM public.osis_dokumen_folder
    WHERE id = p_folder_id AND angkatan_id = v_ang AND deleted_at IS NULL;
    IF NOT FOUND THEN RETURN 'ERR_FOLDER'; END IF;
  ELSIF p_acara_id IS NOT NULL AND p_acara_id > 0 THEN
    SELECT id INTO v_next_acara
    FROM public.osis_dokumen_acara
    WHERE id = p_acara_id AND angkatan_id = v_ang;
    IF NOT FOUND THEN RETURN 'ERR_ACARA'; END IF;
    v_next_folder := NULL;
  END IF;

  UPDATE public.osis_dokumen SET
    nama = left(COALESCE(NULLIF(btrim(p_nama), ''), nama), 160),
    kategori = left(COALESCE(NULLIF(btrim(p_kategori), ''), kategori), 40),
    tahun = COALESCE(p_tahun, tahun),
    divisi = left(COALESCE(p_divisi, divisi), 80),
    deskripsi = left(COALESCE(p_deskripsi, deskripsi), 1000),
    file_path = left(COALESCE(NULLIF(btrim(p_file_path), ''), file_path), 300),
    file_type = left(COALESCE(NULLIF(btrim(p_file_type), ''), file_type), 20),
    mime = left(COALESCE(p_mime, mime), 100),
    ukuran_bytes = GREATEST(0, COALESCE(p_ukuran_bytes, ukuran_bytes)),
    pengunggah = left(COALESCE(p_pengunggah, pengunggah), 120),
    acara_id = v_next_acara,
    folder_id = v_next_folder
  WHERE id = p_id;

  RETURN 'OK';
END;
$function$;

-- 11) Hak akses eksekusi RPC baru
REVOKE ALL ON FUNCTION public.buang_dokumen_ke_sampah(bigint, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buang_folder_ke_sampah(bigint, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pulihkan_dokumen(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pulihkan_folder(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.kosongkan_sampah_dokumen(bigint, bigint) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.buang_dokumen_ke_sampah(bigint, bigint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.buang_folder_ke_sampah(bigint, bigint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pulihkan_dokumen(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pulihkan_folder(bigint, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.kosongkan_sampah_dokumen(bigint, bigint) TO authenticated, service_role;
