import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchDokumenAcaraList } from "@/api/dokumen";
import { useAuth } from "@/contexts/AuthContext";
import { buildAcaraSlugMaps } from "@/components/dokumen/drive/drive-slugs";
import { ShellBootSkeleton } from "@/components/osis/OsisSkeleton";

/**
 * Redirect backward-compat dari URL lama /dokumen/view/:id
 * ke URL bersih /drive/<slug-acara>.
 */
export function DokumenAcaraViewPage() {
  const navigate = useNavigate();
  const { id: rawId } = useParams<{ id?: string }>();
  const { angkatanAktif } = useAuth();
  const acaraId = rawId && /^\d+$/.test(rawId) ? Number(rawId) : null;

  const acaraQuery = useQuery({
    queryKey: ["dokumen-acara", angkatanAktif],
    queryFn: () => fetchDokumenAcaraList(angkatanAktif),
    enabled: acaraId != null,
  });

  React.useEffect(() => {
    if (!acaraId) {
      navigate("/drive", { replace: true });
      return;
    }
    if (acaraQuery.isPending) return;
    const list = acaraQuery.data || [];
    const { idToSlug } = buildAcaraSlugMaps(list);
    const slug = idToSlug.get(acaraId);
    navigate(slug ? `/drive/${slug}` : "/drive", { replace: true });
  }, [acaraId, acaraQuery.isPending, acaraQuery.data, navigate]);

  return <ShellBootSkeleton />;
}
