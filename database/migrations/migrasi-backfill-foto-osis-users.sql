-- ============================================================================
-- MIGRASI: BACKFILL FOTO PROFIL (public.pengurus -> public.osis_users.foto)
-- Menyalin path foto terbaru dari tabel pengurus ke osis_users.foto hanya untuk
-- akun yang foto-nya masih kosong (tidak menimpa foto custom dari /profil).
-- Prioritas pencocokan: username (exact case-insensitive) -> nama -> tahun terbaru.
-- Sifat: NON-DESTRUKTIF & IDEMPOTEN.
-- ============================================================================

WITH matched AS (
  SELECT DISTINCT ON (u.id)
    u.id AS user_id,
    btrim(p.foto) AS foto_pengurus
  FROM public.osis_users u
  JOIN public.pengurus p
    ON (
      p.username IS NOT NULL
      AND btrim(p.username) <> ''
      AND lower(btrim(p.username)) = lower(btrim(u.username))
    )
    OR (
      p.nama IS NOT NULL
      AND btrim(p.nama) <> ''
      AND lower(btrim(p.nama)) = lower(btrim(u.nama))
    )
  WHERE (u.foto IS NULL OR btrim(u.foto) = '')
    AND p.foto IS NOT NULL
    AND btrim(p.foto) <> ''
  ORDER BY
    u.id,
    CASE
      WHEN p.username IS NOT NULL
        AND btrim(p.username) <> ''
        AND lower(btrim(p.username)) = lower(btrim(u.username))
      THEN 1
      ELSE 2
    END ASC,
    p.tahun DESC NULLS LAST,
    p.id DESC
)
UPDATE public.osis_users u
SET foto = m.foto_pengurus
FROM matched m
WHERE u.id = m.user_id
  AND (u.foto IS NULL OR btrim(u.foto) = '');
