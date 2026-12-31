import type {
  InventarisKondisi,
  InventarisPinjamRow,
  InventarisRow,
} from "@/api/inventaris";
import { hariIniYmd } from "@/api/uang-kas";

export interface InventarisPinjamView extends InventarisPinjamRow {
  barangNama: string;
  barangKode: string;
  barangKategori: string;
  isTerlambat: boolean;
  hariTelat: number;
}

export interface InventarisItemView extends InventarisRow {
  sedangDipinjam: number;
  tersedia: number;
  bisaDipinjam: boolean;
  activeLoans: InventarisPinjamView[];
  allLoans: InventarisPinjamView[];
}

export interface InventarisStats {
  totalJenis: number;
  totalUnit: number;
  unitTersedia: number;
  unitDipinjam: number;
  pinjamAktifCount: number;
  terlambatCount: number;
  perKondisi: Record<InventarisKondisi, number>;
  activeLoansSorted: InventarisPinjamView[];
}

export function canManageInventaris(params: {
  isSuper: boolean;
  isLintasAngkatan: boolean;
  bisa: (modul: string) => boolean;
}): boolean {
  return (
    params.isSuper ||
    params.isLintasAngkatan ||
    params.bisa("inventaris") ||
    params.bisa("dokumen")
  );
}

function diffDaysFromYmd(fromYmd: string, toYmd: string): number {
  const a = new Date(`${fromYmd}T00:00:00`).getTime();
  const b = new Date(`${toYmd}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / (24 * 60 * 60 * 1000)));
}

export function kondisiMeta(kondisi: InventarisKondisi | string): {
  label: string;
  badgeClass: string;
  tone: "green" | "amber" | "red" | "ink";
} {
  switch (kondisi) {
    case "baik":
      return {
        label: "Baik",
        badgeClass:
          "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--bd)]",
        tone: "green",
      };
    case "rusak_ringan":
      return {
        label: "Rusak Ringan",
        badgeClass:
          "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--bd)]",
        tone: "amber",
      };
    case "rusak_berat":
      return {
        label: "Rusak Berat",
        badgeClass:
          "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] border-[var(--bd)]",
        tone: "red",
      };
    case "hilang":
      return {
        label: "Hilang",
        badgeClass:
          "bg-[var(--inv-bg)] text-[var(--inv-fg)] border-[var(--bd)]",
        tone: "ink",
      };
    default:
      return {
        label: "Baik",
        badgeClass:
          "bg-[var(--paper-2)] text-[var(--gray)] border-[var(--bd)]",
        tone: "ink",
      };
  }
}

export function pinjamStatusMeta(pinjam: InventarisPinjamView): {
  label: string;
  badgeClass: string;
} {
  if (pinjam.status === "dikembalikan") {
    return {
      label: "Dikembalikan",
      badgeClass:
        "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--bd)]",
    };
  }
  if (pinjam.isTerlambat) {
    return {
      label: `Telat ${pinjam.hariTelat} hr`,
      badgeClass:
        "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] border-[var(--bd)]",
    };
  }
  return {
    label: "Dipinjam",
    badgeClass:
      "bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--bd)]",
  };
}

export function enrichInventarisData(
  barangRows: InventarisRow[],
  pinjamRows: InventarisPinjamRow[],
): {
  barangViews: InventarisItemView[];
  pinjamViews: InventarisPinjamView[];
} {
  const today = hariIniYmd();
  const barangMap = new Map(barangRows.map((b) => [b.id, b]));

  const pinjamViews: InventarisPinjamView[] = pinjamRows.map((p) => {
    const brg = barangMap.get(p.barang_id);
    const isTerlambat =
      p.status === "dipinjam" &&
      Boolean(p.jatuh_tempo) &&
      p.jatuh_tempo < today;
    const hariTelat = isTerlambat ? diffDaysFromYmd(p.jatuh_tempo, today) : 0;
    return {
      ...p,
      barangNama: brg?.nama || "Barang dihapus",
      barangKode: brg?.kode || "",
      barangKategori: brg?.kategori || "",
      isTerlambat,
      hariTelat,
    };
  });

  const loansByBarang = new Map<number, InventarisPinjamView[]>();
  for (const pv of pinjamViews) {
    const arr = loansByBarang.get(pv.barang_id) || [];
    arr.push(pv);
    loansByBarang.set(pv.barang_id, arr);
  }

  const barangViews: InventarisItemView[] = barangRows.map((b) => {
    const allLoans = loansByBarang.get(b.id) || [];
    const activeLoans = allLoans.filter((l) => l.status === "dipinjam");
    const sedangDipinjam = activeLoans.reduce((s, l) => s + l.jumlah, 0);
    const tersedia = Math.max(0, b.jumlah_total - sedangDipinjam);
    const bisaDipinjam =
      tersedia > 0 && b.kondisi !== "rusak_berat" && b.kondisi !== "hilang";

    return {
      ...b,
      sedangDipinjam,
      tersedia,
      bisaDipinjam,
      activeLoans,
      allLoans,
    };
  });

  return { barangViews, pinjamViews };
}

export function computeInventarisStats(
  barangViews: InventarisItemView[],
  pinjamViews: InventarisPinjamView[],
): InventarisStats {
  const perKondisi: Record<InventarisKondisi, number> = {
    baik: 0,
    rusak_ringan: 0,
    rusak_berat: 0,
    hilang: 0,
  };

  let totalUnit = 0;
  let unitTersedia = 0;
  let unitDipinjam = 0;

  for (const b of barangViews) {
    totalUnit += b.jumlah_total;
    unitTersedia += b.tersedia;
    unitDipinjam += b.sedangDipinjam;
    if (b.kondisi in perKondisi) {
      perKondisi[b.kondisi]++;
    }
  }

  const activeLoansSorted = pinjamViews
    .filter((p) => p.status === "dipinjam")
    .sort((a, b) => a.jatuh_tempo.localeCompare(b.jatuh_tempo));

  const terlambatCount = activeLoansSorted.filter((p) => p.isTerlambat).length;

  return {
    totalJenis: barangViews.length,
    totalUnit,
    unitTersedia,
    unitDipinjam,
    pinjamAktifCount: activeLoansSorted.length,
    terlambatCount,
    perKondisi,
    activeLoansSorted,
  };
}
