import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(nominal: number | string | null | undefined): string {
  const n = Number(nominal || 0);
  if (!Number.isFinite(n)) return "Rp0";
  const neg = n < 0;
  const abs = Math.abs(Math.round(n));
  return (neg ? "-Rp" : "Rp") + abs.toLocaleString("id-ID");
}

export function initialsName(name: string | null | undefined): string {
  const clean = String(name || "").trim();
  if (!clean) return "OS";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
