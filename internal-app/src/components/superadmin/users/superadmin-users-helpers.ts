import {
  PERMISSION_DEFS,
  type PermissionDef,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import {
  DEFAULT_JABATAN_AKSES_MAP,
  getJabatanAkses,
  type JabatanAksesMap,
} from "@/types/auth";
import type { OsisDropdownOption } from "@/components/osis/OsisDropdown";

export const PERM_GROUPS: Array<{
  id: PermissionDef["group"];
  label: string;
  tone: string;
}> = [
  {
    id: "inti",
    label: "Inti & Umum",
    tone: "bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]",
  },
  {
    id: "sekretaris",
    label: "Sekretaris",
    tone: "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]",
  },
  {
    id: "bendahara",
    label: "Bendahara",
    tone: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
  },
  {
    id: "web",
    label: "Edit Beranda Publik",
    tone: "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]",
  },
];

export const PERM_LABEL_MAP = new Map(
  PERMISSION_DEFS.map((p) => [p.key, p.label]),
);

/** Gabungan modul manual (osis_akses) + modul otomatis dari jabatan/sekbid yang tampil di daftar akses. */
export function getEffectiveVisibleHalaman(
  u: Pick<SuperAdminUserRow, "halaman" | "jabatan" | "sekbid_nama">,
  jabatanRules: JabatanAksesMap = DEFAULT_JABATAN_AKSES_MAP,
): { all: string[]; autoSet: Set<string> } {
  const autoVisible = getJabatanAkses(
    u.jabatan,
    u.sekbid_nama,
    jabatanRules,
  ).filter((k) => PERM_LABEL_MAP.has(k));
  const autoSet = new Set(autoVisible);
  const combined = new Set<string>([...autoVisible, ...u.halaman]);
  return { all: Array.from(combined), autoSet };
}

export type RoleFilter = "semua" | "super" | "berakses" | "standar";
export type StatusFilter = "semua" | "tertaut" | "siap_klaim" | "tanpa_pw";

export interface UserFormState {
  username: string;
  nama: string;
  jabatan: string;
  angkatan_id: string;
  password: string;
}

export interface AngkatanFormState {
  kode: string;
  nama: string;
  urutan: string;
  tahun: string;
  aktif: string;
}

export interface UserStats {
  total: number;
  superCount: number;
  linkedCount: number;
  aksesCount: number;
}

export interface AngkatanCounts {
  map: Map<string, number>;
  pembina: number;
}

export interface UserGroup {
  key: string;
  label: string;
  items: SuperAdminUserRow[];
}

export interface UserFilterParams {
  filterAng: string;
  filterRole: RoleFilter;
  filterStatus: StatusFilter;
  qNorm: string;
}

export const ROLE_FILTER_OPTIONS: OsisDropdownOption[] = [
  { value: "semua", label: "Semua Peran" },
  { value: "super", label: "Super Admin" },
  { value: "berakses", label: "Punya Akses Modul" },
  { value: "standar", label: "Standar / Belum Diatur" },
];

export const STATUS_FILTER_OPTIONS: OsisDropdownOption[] = [
  { value: "semua", label: "Semua Status" },
  { value: "tertaut", label: "Aktif (Tertaut Auth)" },
  { value: "siap_klaim", label: "Siap Klaim" },
  { value: "tanpa_pw", label: "Belum Ada Password" },
];

export function initialOf(nama: string): string {
  const parts = String(nama || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "?").toUpperCase();
}

export function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "Osis";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function angkatanRank(label: string): number | null {
  const m = String(label || "").match(/\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

export function computeUserStats(
  allUsers: SuperAdminUserRow[],
  jabatanRules: JabatanAksesMap = DEFAULT_JABATAN_AKSES_MAP,
): UserStats {
  const total = allUsers.length;
  const superCount = allUsers.filter((u) => u.is_super).length;
  const linkedCount = allUsers.filter((u) => u.tertaut).length;
  const aksesCount = allUsers.filter(
    (u) =>
      u.is_super || getEffectiveVisibleHalaman(u, jabatanRules).all.length > 0,
  ).length;
  return { total, superCount, linkedCount, aksesCount };
}

export function computeCountByAngkatan(
  allUsers: SuperAdminUserRow[],
): AngkatanCounts {
  const map = new Map<string, number>();
  let pembina = 0;
  for (const u of allUsers) {
    if (!u.angkatan_id) pembina++;
    else {
      const k = String(u.angkatan_id);
      map.set(k, (map.get(k) || 0) + 1);
    }
  }
  return { map, pembina };
}

export function filterSuperAdminUsers(
  allUsers: SuperAdminUserRow[],
  { filterAng, filterRole, filterStatus, qNorm }: UserFilterParams,
  jabatanRules: JabatanAksesMap = DEFAULT_JABATAN_AKSES_MAP,
): SuperAdminUserRow[] {
  return allUsers.filter((u) => {
    if (filterAng === "-1" && u.angkatan_id) return false;
    if (Number(filterAng) > 0 && Number(u.angkatan_id) !== Number(filterAng)) {
      return false;
    }
    if (filterRole === "super" && !u.is_super) return false;
    const effectivePerms = getEffectiveVisibleHalaman(u, jabatanRules).all;
    if (
      filterRole === "berakses" &&
      !(u.is_super || effectivePerms.length > 0)
    ) {
      return false;
    }
    if (filterRole === "standar" && (u.is_super || effectivePerms.length > 0)) {
      return false;
    }
    if (filterStatus === "tertaut" && !u.tertaut) return false;
    if (filterStatus === "siap_klaim" && (!u.siap_klaim || u.tertaut)) {
      return false;
    }
    if (filterStatus === "tanpa_pw" && (u.tertaut || u.siap_klaim)) {
      return false;
    }
    if (!qNorm) return true;
    const permLabels = effectivePerms
      .map((k) => PERM_LABEL_MAP.get(k) || k)
      .join(" ");
    return [
      u.nama,
      u.username,
      u.jabatan,
      u.sekbid_nama,
      u.angkatan,
      permLabels,
    ].some((v) => String(v || "").toLowerCase().includes(qNorm));
  });
}

export function groupUsersByAngkatan(
  visibleUsers: SuperAdminUserRow[],
): UserGroup[] {
  const grup = new Map<string, SuperAdminUserRow[]>();
  for (const u of visibleUsers) {
    const k = String(u.angkatan || "").trim();
    const arr = grup.get(k) || [];
    arr.push(u);
    grup.set(k, arr);
  }
  const keys = [...grup.keys()].sort((a, b) => {
    if (!a && b) return 1;
    if (!b && a) return -1;
    if (a.toUpperCase() === "PEMBINA" && b.toUpperCase() !== "PEMBINA") {
      return 1;
    }
    if (b.toUpperCase() === "PEMBINA" && a.toUpperCase() !== "PEMBINA") {
      return -1;
    }
    const na = angkatanRank(a);
    const nb = angkatanRank(b);
    if (na !== null && nb !== null && na !== nb) return nb - na;
    return a.localeCompare(b, "id");
  });
  return keys.map((key) => ({
    key,
    label: key || "Pembina / Tanpa Angkatan",
    items: grup.get(key) || [],
  }));
}
