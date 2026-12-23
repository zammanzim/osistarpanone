import type { DokumenAcaraRow, DokumenFolderRow } from "@/api/dokumen";
import type { DriveScope } from "./drive-types";

/** Ubah nama menjadi slug URL yang bersih (tanpa ID atau karakter khusus). */
export function slugifyDriveSegment(raw: string | null | undefined): string {
  const s = String(raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return s || "item";
}

/**
 * Bangun map acaraId -> slug unik & slug -> acara.
 * Jika nama acara unik, slug murni tanpa ID/tahun.
 * Jika ada nama ganda, tambahkan -<tahun>, dan -<id> hanya jika masih tabrakan.
 */
export function buildAcaraSlugMaps(acaraList: DokumenAcaraRow[]) {
  const idToSlug = new Map<number, string>();
  const slugToAcara = new Map<string, DokumenAcaraRow>();
  const baseCounts = new Map<string, number>();

  for (const a of acaraList) {
    const base = slugifyDriveSegment(a.nama);
    baseCounts.set(base, (baseCounts.get(base) || 0) + 1);
  }

  for (const a of acaraList) {
    let base = slugifyDriveSegment(a.nama);
    if (base === "umum" || base === "sampah") {
      base = `acara-${base}`;
    }
    let slug = base;
    if ((baseCounts.get(base) || 0) > 1 && a.tahun) {
      slug = `${base}-${a.tahun}`;
    }
    if (slugToAcara.has(slug)) {
      slug = `${slug}-${a.id}`;
    }
    idToSlug.set(a.id, slug);
    slugToAcara.set(slug, a);
  }

  return { idToSlug, slugToAcara };
}

/**
 * Bangun slug unik antar folder saudara (sibling) di bawah parent + acara yang sama.
 */
export function buildFolderSlugMap(allFolders: DokumenFolderRow[]): Map<number, string> {
  const byParent = new Map<string, DokumenFolderRow[]>();
  for (const f of allFolders) {
    const key = `${f.acara_id ?? "u"}:${f.parent_id ?? "r"}`;
    const arr = byParent.get(key);
    if (arr) arr.push(f);
    else byParent.set(key, [f]);
  }

  const idToSlug = new Map<number, string>();
  for (const siblings of byParent.values()) {
    const sorted = [...siblings].sort((a, b) => a.id - b.id);
    const used = new Set<string>();
    const counts = new Map<string, number>();
    for (const f of sorted) {
      const base = slugifyDriveSegment(f.nama);
      counts.set(base, (counts.get(base) || 0) + 1);
    }
    for (const f of sorted) {
      const base = slugifyDriveSegment(f.nama);
      let slug = base;
      if ((counts.get(base) || 0) > 1 && used.has(slug)) {
        slug = `${base}-${f.id}`;
      }
      used.add(slug);
      idToSlug.set(f.id, slug);
    }
  }
  return idToSlug;
}

/** Bangun rantai slug folder dari root sampai folderId tertentu. */
export function buildFolderSlugTrail(
  allFolders: DokumenFolderRow[],
  folderSlugMap: Map<number, string>,
  folderId: number | null,
): string[] {
  if (!folderId) return [];
  const byId = new Map<number, DokumenFolderRow>();
  for (const f of allFolders) byId.set(f.id, f);
  const trail: string[] = [];
  const seen = new Set<number>();
  let cur = byId.get(folderId);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    const s = folderSlugMap.get(cur.id) || slugifyDriveSegment(cur.nama);
    trail.unshift(s);
    cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
  }
  return trail;
}

/** Bangun URL bersih /drive/... tanpa ID maupun query string. */
export function buildDriveUrl(params: {
  scope: DriveScope;
  acaraId?: number | null;
  folderId?: number | null;
  acaraSlugMap: Map<number, string>;
  folderSlugMap: Map<number, string>;
  allFolders: DokumenFolderRow[];
}): string {
  const { scope, acaraId, folderId, acaraSlugMap, folderSlugMap, allFolders } = params;
  if (scope === "sampah") return "/drive/sampah";
  if (scope === "umum") {
    const trail = buildFolderSlugTrail(allFolders, folderSlugMap, folderId ?? null);
    return trail.length > 0 ? `/drive/umum/${trail.join("/")}` : "/drive/umum";
  }
  if (scope === "acara" && acaraId) {
    const aSlug = acaraSlugMap.get(acaraId);
    if (!aSlug) return "/drive";
    const trail = buildFolderSlugTrail(allFolders, folderSlugMap, folderId ?? null);
    return trail.length > 0 ? `/drive/${aSlug}/${trail.join("/")}` : `/drive/${aSlug}`;
  }
  return "/drive";
}

export interface ResolvedDriveRoute {
  scope: DriveScope;
  acaraId: number | null;
  folderId: number | null;
  notFound: boolean;
}

/** Parse path `/drive/...` menjadi scope, acaraId, dan folderId aktif. */
export function resolveDriveRoute(params: {
  pathname: string;
  acaraList: DokumenAcaraRow[];
  allFolders: DokumenFolderRow[];
  acaraSlugMaps: { idToSlug: Map<number, string>; slugToAcara: Map<string, DokumenAcaraRow> };
  folderSlugMap: Map<number, string>;
  dataReady: boolean;
}): ResolvedDriveRoute {
  const { pathname, allFolders, acaraSlugMaps, folderSlugMap, dataReady } = params;
  const clean = pathname.replace(/^\/drive\/?/, "").replace(/\/+$/, "");
  if (!clean) {
    return { scope: "semua", acaraId: null, folderId: null, notFound: false };
  }
  const segs = clean.split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s).toLowerCase();
    } catch {
      return s.toLowerCase();
    }
  });

  if (segs[0] === "sampah") {
    return { scope: "sampah", acaraId: null, folderId: null, notFound: false };
  }

  const walkFolders = (
    acaraId: number | null,
    folderSegs: string[],
  ): { folderId: number | null; ok: boolean } => {
    let parentId: number | null = null;
    for (const seg of folderSegs) {
      const hit = allFolders.find((f) => {
        const sameAcara = acaraId
          ? Number(f.acara_id) === Number(acaraId)
          : !f.acara_id;
        if (!sameAcara) return false;
        if ((f.parent_id ?? null) !== parentId) return false;
        const fSlug = folderSlugMap.get(f.id) || slugifyDriveSegment(f.nama);
        return fSlug === seg || slugifyDriveSegment(f.nama) === seg;
      });
      if (!hit) return { folderId: null, ok: false };
      parentId = hit.id;
    }
    return { folderId: parentId, ok: true };
  };

  if (segs[0] === "umum") {
    const folderSegs = segs.slice(1);
    if (folderSegs.length === 0) {
      return { scope: "umum", acaraId: null, folderId: null, notFound: false };
    }
    if (!dataReady) {
      return { scope: "umum", acaraId: null, folderId: null, notFound: false };
    }
    const walked = walkFolders(null, folderSegs);
    return {
      scope: "umum",
      acaraId: null,
      folderId: walked.folderId,
      notFound: !walked.ok,
    };
  }

  if (!dataReady) {
    return { scope: "acara", acaraId: null, folderId: null, notFound: false };
  }

  const acaraHit = acaraSlugMaps.slugToAcara.get(segs[0]);
  if (!acaraHit) {
    return { scope: "semua", acaraId: null, folderId: null, notFound: true };
  }

  const folderSegs = segs.slice(1);
  if (folderSegs.length === 0) {
    return { scope: "acara", acaraId: acaraHit.id, folderId: null, notFound: false };
  }
  const walked = walkFolders(acaraHit.id, folderSegs);
  return {
    scope: "acara",
    acaraId: acaraHit.id,
    folderId: walked.folderId,
    notFound: !walked.ok,
  };
}
