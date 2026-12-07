-- =============================================================================
-- MIGRASI STABILISASI KEAMANAN (GRANTS + RLS) & INDEX PAGINATION
-- Target: Tabel OSIS di schema public (TIDAK menyentuh tabel aplikasi lain)
-- Idempotent & non-destruktif
-- =============================================================================

BEGIN;

-- 1. Hapus policy sisa rename tabel lama pada public.pengurus
--    (pengurus sudah punya pengurus_public_select untuk publik & pengurus_admin_all untuk service_role)
DROP POLICY IF EXISTS anggota_admin_all ON public.pengurus;
DROP POLICY IF EXISTS anggota_public_select ON public.pengurus;

-- 2. Bersihkan privilege berlebih (termasuk TRUNCATE/INSERT/UPDATE/DELETE)
--    pada 7 tabel OSIS yang seluruh write-nya melalui RPC SECURITY DEFINER
REVOKE ALL ON TABLE
  public.angkatan,
  public.osis_absensi_acara,
  public.osis_absensi_config,
  public.osis_absensi_kegiatan,
  public.osis_absensi_panitia,
  public.osis_kalender,
  public.wawancara_sesi_petugas
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.angkatan,
  public.osis_absensi_acara,
  public.osis_absensi_config,
  public.osis_absensi_kegiatan,
  public.osis_absensi_panitia,
  public.osis_kalender,
  public.wawancara_sesi_petugas
TO authenticated;

GRANT ALL ON TABLE
  public.angkatan,
  public.osis_absensi_acara,
  public.osis_absensi_config,
  public.osis_absensi_kegiatan,
  public.osis_absensi_panitia,
  public.osis_kalender,
  public.wawancara_sesi_petugas
TO service_role;

-- 3. Perketat SELECT RLS berbasis angkatan_id pada 3 tabel absensi
--    agar selaras dengan osis_absensi_config, osis_kalender, osis_kas, dan osis_tabungan
DROP POLICY IF EXISTS absensi_acara_osis_select ON public.osis_absensi_acara;
CREATE POLICY absensi_acara_osis_select
  ON public.osis_absensi_acara
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.osis_id_dari_auth()) IS NOT NULL
    AND (
      (SELECT public.osis_lintas_angkatan((SELECT public.osis_id_dari_auth())))
      OR angkatan_id = (SELECT public.osis_angkatan_dari_auth())
    )
  );

DROP POLICY IF EXISTS absensi_kegiatan_osis_select ON public.osis_absensi_kegiatan;
CREATE POLICY absensi_kegiatan_osis_select
  ON public.osis_absensi_kegiatan
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.osis_id_dari_auth()) IS NOT NULL
    AND (
      (SELECT public.osis_lintas_angkatan((SELECT public.osis_id_dari_auth())))
      OR angkatan_id = (SELECT public.osis_angkatan_dari_auth())
    )
  );

DROP POLICY IF EXISTS absensi_panitia_osis_select ON public.osis_absensi_panitia;
CREATE POLICY absensi_panitia_osis_select
  ON public.osis_absensi_panitia
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.osis_id_dari_auth()) IS NOT NULL
    AND (
      (SELECT public.osis_lintas_angkatan((SELECT public.osis_id_dari_auth())))
      OR angkatan_id = (SELECT public.osis_angkatan_dari_auth())
    )
  );

-- 4. Index komposit untuk Radar Online & pagination deterministik (>1000 baris)
CREATE INDEX IF NOT EXISTS idx_visitor_last_seen
  ON public.visitor (last_seen DESC);

CREATE INDEX IF NOT EXISTS idx_osis_absensi_ang_tgl_created_id
  ON public.osis_absensi (angkatan_id, tanggal DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_osis_absensi_kegiatan_ang_tgl_created_id
  ON public.osis_absensi_kegiatan (angkatan_id, tanggal DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_osis_absensi_panitia_ang_acara_urut_id
  ON public.osis_absensi_panitia (angkatan_id, acara_id DESC, urutan ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_sekbid_agenda_ang_tgl_created_id
  ON public.sekbid_agenda (angkatan_id, tanggal DESC, created_at DESC, id DESC);

COMMIT;
