-- =========================================================================
-- MIGRASI-HAPUS-ABSENSI-QR
-- Bersihkan seluruh skema Absen QR lama sebelum rombak ulang dari nol:
-- 1) Update fungsi public.angkatan_hapus agar tidak lagi ngecek osis_absensi_qr_sesi
-- 2) Drop 8 fungsi RPC & helper QR (qr_absen_*, osis_qr_sesi_boleh_user)
-- 3) Drop 4 kolom QR & index di public.osis_absensi (baris kehadiran tetap aman)
-- 4) Drop 3 tabel QR (osis_absensi_qr_kartu, osis_absensi_qr_sesi, osis_absensi_qr_rahasia)
--
-- Sifat: IDEMPOTEN (aman dijalankan ulang di Supabase SQL Editor).
-- =========================================================================

BEGIN;

-- 1) Update angkatan_hapus: lepas ketergantungan ke tabel osis_absensi_qr_sesi
CREATE OR REPLACE FUNCTION public.angkatan_hapus(p_user_id bigint, p_id bigint)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_admin text;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    p_user_id := public.osis_id_dari_auth();
    IF p_user_id IS NULL THEN RETURN 'ERR_NO_AUTH'; END IF;
  END IF;

  SELECT username INTO v_admin FROM public.osis_users WHERE id = p_user_id;
  IF NOT FOUND OR NOT public.osis_is_super(v_admin) THEN
    RETURN 'ERR_NO_AUTH';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.angkatan WHERE id = p_id) THEN
    RETURN 'ERR_NOT_FOUND';
  END IF;

  IF EXISTS (SELECT 1 FROM public.osis_users WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.anggota WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.osis_kas WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.osis_saldo_awal WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.osis_tabungan WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.osis_absensi WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.sekbid_agenda WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.program WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.rapat_notulensi WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.informasi WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.osis_dokumen WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.poster WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.wawancara_calon WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.wawancara_sesi WHERE angkatan_id = p_id)
     OR EXISTS (SELECT 1 FROM public.wawancara_pertanyaan WHERE angkatan_id = p_id) THEN
    RETURN 'ERR_DIPAKAI';
  END IF;

  DELETE FROM public.angkatan WHERE id = p_id;
  RETURN 'OK';
END;
$function$;

-- 2) Drop semua RPC & helper Absen QR lama
DROP FUNCTION IF EXISTS public.qr_absen_sesi_buat(bigint, date, text, integer, bigint);
DROP FUNCTION IF EXISTS public.qr_absen_sesi_buat(bigint, date, text, integer);
DROP FUNCTION IF EXISTS public.qr_absen_sesi_ambil(bigint, bigint);
DROP FUNCTION IF EXISTS public.qr_absen_sesi_ambil(bigint);
DROP FUNCTION IF EXISTS public.qr_absen_sesi_tutup(bigint, bigint);
DROP FUNCTION IF EXISTS public.qr_absen_info(text);
DROP FUNCTION IF EXISTS public.qr_absen_daftar(text, text);
DROP FUNCTION IF EXISTS public.qr_absen_kartu_ambil(integer);
DROP FUNCTION IF EXISTS public.qr_absen_catat(bigint, bigint, text);
DROP FUNCTION IF EXISTS public.osis_qr_sesi_boleh_user(bigint, bigint, bigint);

-- 3) Drop kolom & index khusus QR di osis_absensi (data absensi tetap utuh)
DROP INDEX IF EXISTS public.idx_absensi_sesi_qr;
ALTER TABLE public.osis_absensi
  DROP CONSTRAINT IF EXISTS osis_absensi_sesi_qr_id_fkey,
  DROP COLUMN IF EXISTS sesi_qr_id,
  DROP COLUMN IF EXISTS akun_mode,
  DROP COLUMN IF EXISTS akun_id,
  DROP COLUMN IF EXISTS sumber;

-- 4) Drop 3 tabel Absen QR lama
DROP TABLE IF EXISTS public.osis_absensi_qr_kartu;
DROP TABLE IF EXISTS public.osis_absensi_qr_sesi;
DROP TABLE IF EXISTS public.osis_absensi_qr_rahasia;

COMMIT;
