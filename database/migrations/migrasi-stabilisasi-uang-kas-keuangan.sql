-- =========================================================================
-- MIGRASI-STABILISASI-UANG-KAS-KEUANGAN
-- Memperkuat hubungan & integritas data antara osis_uang_kas_setoran dan
-- osis_kas (Keuangan):
-- 1. Bersihkan privilege tabel (cabut TRUNCATE/TRIGGER/REFERENCES dari
--    authenticated & anon; hanya SELECT via RLS untuk authenticated).
-- 2. Tambah index komposit pagination deterministik di osis_kas.
-- 3. Pasang DB trigger AFTER INSERT OR UPDATE pada osis_uang_kas_setoran
--    sebagai single-source-of-truth auto-sync ke osis_kas (DELETE sudah
--    dilindungi FK ON DELETE CASCADE).
-- 4. Blokir kategori 'Uang Kas' manual pada RPC buat_kas (-4) &
--    update_kas ('ERR_KATEGORI_UANG_KAS') agar tidak nyaru dengan blok
--    sinkronisasi otomatis.
-- 5. Self-heal backfill bila ada baris yang belum sinkron.
-- Sifat: IDEMPOTENT & NON-DESTRUKTIF. Aman dijalankan ulang.
-- =========================================================================

BEGIN;

-- ================= 1. BERSIHKAN PRIVILEGE TABEL =================
REVOKE ALL ON TABLE
  public.osis_uang_kas_config,
  public.osis_uang_kas_setoran,
  public.osis_kas
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.osis_uang_kas_config,
  public.osis_uang_kas_setoran,
  public.osis_kas
  TO authenticated;

GRANT ALL ON TABLE
  public.osis_uang_kas_config,
  public.osis_uang_kas_setoran,
  public.osis_kas
  TO service_role;

-- ================= 2. INDEX PAGINATION DETERMINISTIK =================
CREATE INDEX IF NOT EXISTS idx_osis_kas_ang_tgl_created_id
  ON public.osis_kas (angkatan_id, tanggal DESC, created_at DESC, id DESC);

-- ================= 3. TRIGGER AUTO-SYNC UANG KAS -> OSIS_KAS =================
CREATE OR REPLACE FUNCTION public.sync_uang_kas_ke_osis_kas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  INSERT INTO public.osis_kas (
    jenis, tanggal, keterangan, kategori, nominal,
    divisi, pic, proker_id, catatan, bukti_path,
    created_by, pengunggah, angkatan_id, uang_kas_setoran_id
  ) VALUES (
    'masuk',
    NEW.tanggal,
    left('Uang Kas: ' || NEW.nama, 200),
    'Uang Kas',
    NEW.nominal,
    '',
    NEW.nama,
    NULL,
    COALESCE(NEW.catatan, ''),
    '',
    NEW.created_by,
    COALESCE(NEW.pengunggah, ''),
    NEW.angkatan_id,
    NEW.id
  )
  ON CONFLICT (uang_kas_setoran_id) DO UPDATE SET
    jenis       = 'masuk',
    tanggal     = EXCLUDED.tanggal,
    keterangan  = EXCLUDED.keterangan,
    kategori    = 'Uang Kas',
    nominal     = EXCLUDED.nominal,
    pic         = EXCLUDED.pic,
    catatan     = EXCLUDED.catatan,
    angkatan_id = EXCLUDED.angkatan_id,
    updated_at  = now();

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.sync_uang_kas_ke_osis_kas()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_uang_kas_ke_osis_kas ON public.osis_uang_kas_setoran;
CREATE TRIGGER trg_sync_uang_kas_ke_osis_kas
  AFTER INSERT OR UPDATE ON public.osis_uang_kas_setoran
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_uang_kas_ke_osis_kas();

-- ================= 4. RAPATKAN RPC UANG KAS (SYNC LEWAT TRIGGER) =================
CREATE OR REPLACE FUNCTION public.buat_uang_kas_setoran(
  p_user_id     bigint,
  p_nama        text,
  p_tanggal     date,
  p_nominal     bigint,
  p_catatan     text DEFAULT '',
  p_angkatan_id bigint DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  nid       bigint;
  v_ang     bigint;
  v_catatan text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN -1; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'uang-kas') THEN RETURN -1; END IF;

  v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
  IF v_ang IS NULL THEN RETURN -1; END IF;
  IF p_tanggal IS NULL THEN RETURN -2; END IF;

  p_nama := left(btrim(COALESCE(p_nama, '')), 80);
  IF p_nama = '' THEN RETURN -3; END IF;
  IF COALESCE(p_nominal, 0) <= 0 THEN RETURN -4; END IF;
  v_catatan := left(btrim(COALESCE(p_catatan, '')), 300);

  INSERT INTO public.osis_uang_kas_setoran (
    angkatan_id, nama, tanggal, nominal, catatan, created_by
  ) VALUES (
    v_ang, p_nama, p_tanggal, p_nominal, v_catatan, p_user_id
  ) RETURNING id INTO nid;

  RETURN nid;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_uang_kas_setoran(
  p_user_id bigint,
  p_id      bigint,
  p_nama    text,
  p_tanggal date,
  p_nominal bigint,
  p_catatan text DEFAULT ''
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang     bigint;
  v_catatan text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'uang-kas') THEN RETURN 'ERR_NO_AUTH'; END IF;

  SELECT angkatan_id INTO v_ang FROM public.osis_uang_kas_setoran WHERE id = p_id;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;

  IF p_tanggal IS NULL THEN RETURN 'ERR_NO_TANGGAL'; END IF;
  p_nama := left(btrim(COALESCE(p_nama, '')), 80);
  IF p_nama = '' THEN RETURN 'ERR_NO_NAMA'; END IF;
  IF COALESCE(p_nominal, 0) <= 0 THEN RETURN 'ERR_NOMINAL'; END IF;
  v_catatan := left(btrim(COALESCE(p_catatan, '')), 300);

  UPDATE public.osis_uang_kas_setoran
     SET nama       = p_nama,
         tanggal    = p_tanggal,
         nominal    = p_nominal,
         catatan    = v_catatan,
         updated_at = now()
   WHERE id = p_id;

  RETURN 'OK';
END;
$function$;

-- ================= 5. GUARD KATEGORI 'Uang Kas' DI RPC KEUANGAN =================
CREATE OR REPLACE FUNCTION public.buat_kas(
  p_user_id     bigint,
  p_jenis       text,
  p_tanggal     date,
  p_keterangan  text,
  p_kategori    text,
  p_nominal     bigint,
  p_divisi      text,
  p_pic         text,
  p_proker_id   bigint,
  p_agenda_id   bigint,
  p_catatan     text,
  p_bukti_path  text,
  p_angkatan_id bigint DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  nid   bigint;
  v_ang bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN -1; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'keuangan') THEN RETURN -1; END IF;
  v_ang := public.osis_target_angkatan(p_user_id, p_angkatan_id);
  IF v_ang IS NULL THEN RETURN -1; END IF;
  p_keterangan := COALESCE(NULLIF(btrim(p_keterangan), ''), '');
  IF p_keterangan = '' THEN RETURN -2; END IF;
  IF COALESCE(p_nominal, 0) <= 0 THEN RETURN -3; END IF;
  IF lower(btrim(COALESCE(p_kategori, ''))) = 'uang kas' THEN RETURN -4; END IF;
  p_jenis := COALESCE(NULLIF(btrim(p_jenis), ''), 'masuk');
  IF p_jenis NOT IN ('masuk', 'keluar') THEN p_jenis := 'masuk'; END IF;

  INSERT INTO public.osis_kas (
    jenis, tanggal, keterangan, kategori, nominal, divisi, pic,
    proker_id, catatan, bukti_path, created_by, angkatan_id
  ) VALUES (
    p_jenis, COALESCE(p_tanggal, CURRENT_DATE), left(p_keterangan, 200),
    left(COALESCE(p_kategori, ''), 60), p_nominal,
    left(COALESCE(p_divisi, ''), 80), left(COALESCE(p_pic, ''), 120),
    p_proker_id, left(COALESCE(p_catatan, ''), 1000),
    left(COALESCE(p_bukti_path, ''), 300), p_user_id, v_ang
  ) RETURNING id INTO nid;
  RETURN nid;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_kas(
  p_user_id    bigint,
  p_id         bigint,
  p_jenis      text,
  p_tanggal    date,
  p_keterangan text,
  p_kategori   text,
  p_nominal    bigint,
  p_divisi     text,
  p_pic        text,
  p_proker_id  bigint,
  p_agenda_id  bigint,
  p_catatan    text,
  p_bukti_path text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_ang   bigint;
  v_uk_id bigint;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;
  IF NOT public.osis_bisa(p_user_id, 'keuangan') THEN RETURN 'ERR_NO_AUTH'; END IF;
  SELECT angkatan_id, uang_kas_setoran_id INTO v_ang, v_uk_id
    FROM public.osis_kas WHERE id = p_id;
  IF NOT FOUND THEN RETURN 'ERR_NOT_FOUND'; END IF;
  IF NOT public.osis_boleh_angkatan(p_user_id, v_ang) THEN RETURN 'ERR_NO_AUTH'; END IF;
  IF v_uk_id IS NOT NULL THEN RETURN 'ERR_DARI_UANG_KAS'; END IF;
  IF p_nominal IS NOT NULL AND p_nominal <= 0 THEN RETURN 'ERR_NOMINAL'; END IF;
  IF lower(btrim(COALESCE(p_kategori, ''))) = 'uang kas' THEN
    RETURN 'ERR_KATEGORI_UANG_KAS';
  END IF;

  UPDATE public.osis_kas SET
    jenis       = CASE WHEN p_jenis IN ('masuk', 'keluar') THEN p_jenis ELSE jenis END,
    tanggal     = COALESCE(p_tanggal, tanggal),
    keterangan  = left(COALESCE(NULLIF(btrim(p_keterangan), ''), keterangan), 200),
    kategori    = left(COALESCE(p_kategori, kategori), 60),
    nominal     = COALESCE(p_nominal, nominal),
    divisi      = left(COALESCE(p_divisi, divisi), 80),
    pic         = left(COALESCE(p_pic, pic), 120),
    proker_id   = p_proker_id,
    catatan     = left(COALESCE(p_catatan, catatan), 1000),
    bukti_path  = left(COALESCE(p_bukti_path, bukti_path), 300),
    updated_at  = now()
  WHERE id = p_id;
  RETURN 'OK';
END;
$function$;

-- ================= 6. HAK EKSEKUSI RPC =================
REVOKE ALL ON FUNCTION public.buat_uang_kas_setoran(bigint, text, date, bigint, text, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_uang_kas_setoran(bigint, bigint, text, date, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buat_kas(bigint, text, date, text, text, bigint, text, text, bigint, bigint, text, text, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_kas(bigint, bigint, text, date, text, text, bigint, text, text, bigint, bigint, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.buat_uang_kas_setoran(bigint, text, date, bigint, text, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_uang_kas_setoran(bigint, bigint, text, date, bigint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.buat_kas(bigint, text, date, text, text, bigint, text, text, bigint, bigint, text, text, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_kas(bigint, bigint, text, date, text, text, bigint, text, text, bigint, bigint, text, text) TO authenticated, service_role;

-- ================= 7. SELF-HEAL BACKFILL (NO-OP BILA SUDAH SINKRON) =================
INSERT INTO public.osis_kas (
  jenis, tanggal, keterangan, kategori, nominal,
  divisi, pic, proker_id, catatan, bukti_path,
  created_by, pengunggah, angkatan_id, uang_kas_setoran_id
)
SELECT
  'masuk',
  s.tanggal,
  left('Uang Kas: ' || s.nama, 200),
  'Uang Kas',
  s.nominal,
  '',
  s.nama,
  NULL,
  COALESCE(s.catatan, ''),
  '',
  s.created_by,
  COALESCE(s.pengunggah, ''),
  s.angkatan_id,
  s.id
FROM public.osis_uang_kas_setoran s
LEFT JOIN public.osis_kas k ON k.uang_kas_setoran_id = s.id
WHERE k.id IS NULL
   OR k.nominal IS DISTINCT FROM s.nominal
   OR k.tanggal IS DISTINCT FROM s.tanggal
   OR k.angkatan_id IS DISTINCT FROM s.angkatan_id
   OR k.pic IS DISTINCT FROM s.nama
   OR COALESCE(k.catatan, '') IS DISTINCT FROM COALESCE(s.catatan, '')
   OR k.jenis IS DISTINCT FROM 'masuk'
   OR k.kategori IS DISTINCT FROM 'Uang Kas'
ON CONFLICT (uang_kas_setoran_id) DO UPDATE SET
  jenis       = 'masuk',
  tanggal     = EXCLUDED.tanggal,
  keterangan  = EXCLUDED.keterangan,
  kategori    = 'Uang Kas',
  nominal     = EXCLUDED.nominal,
  pic         = EXCLUDED.pic,
  catatan     = EXCLUDED.catatan,
  angkatan_id = EXCLUDED.angkatan_id,
  updated_at  = now();

COMMIT;
