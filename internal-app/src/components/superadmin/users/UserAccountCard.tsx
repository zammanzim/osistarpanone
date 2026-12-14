import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Eye,
  FolderOpen,
  KeyRound,
  Loader2,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { SuperAdminUserRow } from "@/api/superadmin";
import type { JabatanAksesMap } from "@/types/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getEffectiveVisibleHalaman,
  initialOf,
  PERM_LABEL_MAP,
} from "./superadmin-users-helpers";

export interface UserAccountCardProps {
  item: SuperAdminUserRow;
  jabatanRules: JabatanAksesMap;
  isSelf: boolean;
  impersonatingId: number | null;
  onOpenAkses: (item: SuperAdminUserRow) => void;
  onImpersonate: (item: SuperAdminUserRow) => void;
  onEdit: (item: SuperAdminUserRow) => void;
  onDelete: (item: SuperAdminUserRow) => void;
}

export function UserAccountCard({
  item,
  jabatanRules,
  isSelf,
  impersonatingId,
  onOpenAkses,
  onImpersonate,
  onEdit,
  onDelete,
}: UserAccountCardProps) {
  const { all: effectivePerms, autoSet } = getEffectiveVisibleHalaman(
    item,
    jabatanRules,
  );
  const previewPerms = effectivePerms.slice(0, 4);
  const moreCount = Math.max(0, effectivePerms.length - previewPerms.length);

  return (
    <article
      className={cn(
        "flex flex-col justify-between gap-3 rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 shadow-[3.5px_3.5px_0_var(--sh)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5",
        item.is_super &&
          "border-[var(--bd)] ring-2 ring-[var(--yellow)]/60 ring-inset",
      )}
    >
      {/* Top: Avatar + Identity */}
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={cn(
            "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border-2 border-[var(--bd)] text-sm font-black shadow-[2px_2px_0_var(--sh)]",
            item.is_super
              ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
              : "bg-[var(--paper-2)] text-[var(--ink)]",
          )}
        >
          {initialOf(item.nama || item.username)}
          <span
            title={
              item.tertaut
                ? "Tertaut Auth (Aktif)"
                : item.siap_klaim
                  ? "Siap Klaim"
                  : "Belum Ada Password"
            }
            className={cn(
              "absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-[var(--surface)]",
              item.tertaut
                ? "bg-[#16a34a]"
                : item.siap_klaim
                  ? "bg-[var(--yellow)]"
                  : "bg-[var(--red)]",
            )}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="truncate text-[14.5px] font-black leading-tight text-[var(--ink)]">
              {item.nama || item.username}
            </h4>
            {item.is_super && (
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--inv-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--yellow)]">
                <Crown className="h-2.5 w-2.5" />
                Super
              </span>
            )}
            {isSelf && (
              <span className="rounded-full border border-[var(--bd)] bg-[var(--tone-blue-bg)] px-1.5 py-0.5 text-[9.5px] font-black text-[var(--tone-blue-fg)]">
                Kamu
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate text-xs font-bold text-[var(--gray)]">
            @{item.username}
            {item.jabatan ? ` · ${item.jabatan}` : ""}
          </div>

          {/* Status & Sekbid Chips */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {item.tertaut ? (
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--tone-green-fg)]">
                <CheckCircle2 className="h-2.5 w-2.5" />
                Aktif
              </span>
            ) : item.siap_klaim ? (
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--yellow)] px-2 py-0.5 text-[10px] font-black text-[var(--on-yellow)]">
                <KeyRound className="h-2.5 w-2.5" />
                Siap Klaim
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--tone-red-fg)]">
                <AlertTriangle className="h-2.5 w-2.5" />
                Belum Ada Password
              </span>
            )}

            {item.sekbid_nama && (
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                <FolderOpen className="h-2.5 w-2.5 shrink-0 text-[var(--red)]" />
                <span className="truncate">{item.sekbid_nama}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Ringkasan Hak Akses */}
      <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-2.5 py-2">
        {item.is_super ? (
          <div className="flex items-center gap-1.5 text-[11px] font-black text-[var(--ink)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
            <span>Kendali penuh semua modul + kelola Super Admin</span>
          </div>
        ) : effectivePerms.length === 0 ? (
          <div className="text-[11px] font-bold text-[var(--gray)]">
            Akses standar — belum ada modul khusus dicentang
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            {previewPerms.map((k) => {
              const isAuto = autoSet.has(k);
              return (
                <span
                  key={k}
                  title={
                    isAuto
                      ? `Otomatis dari jabatan ${item.jabatan || ""}`.trim()
                      : "Akses tambahan manual"
                  }
                  className={cn(
                    "rounded-md border border-[var(--bd)] px-1.5 py-0.5 text-[10px] font-extrabold",
                    isAuto
                      ? "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]"
                      : "bg-[var(--surface)] text-[var(--ink)]",
                  )}
                >
                  {PERM_LABEL_MAP.get(k) || k}
                </span>
              );
            })}
            {moreCount > 0 && (
              <span className="rounded-md border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-1.5 py-0.5 text-[10px] font-black text-[var(--tone-amber-fg)]">
                +{moreCount} modul
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <Button
          size="sm"
          variant="yellow"
          className="flex-1"
          onClick={() => onOpenAkses(item)}
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>
            Atur Akses
            {!item.is_super && effectivePerms.length > 0
              ? ` (${effectivePerms.length})`
              : ""}
          </span>
        </Button>

        <Button
          size="sm"
          variant="outline"
          disabled={isSelf || impersonatingId !== null}
          title={
            isSelf
              ? "Akun kamu sendiri"
              : `Lihat tampilan & akses sebagai ${item.nama || item.username}`
          }
          onClick={() => onImpersonate(item)}
        >
          {impersonatingId === item.id ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Eye className="h-3.5 w-3.5" />
          )}
        </Button>

        <Button
          size="sm"
          variant="outline"
          title="Edit data akun"
          onClick={() => onEdit(item)}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>

        <Button
          size="sm"
          variant="destructive"
          disabled={isSelf}
          title={isSelf ? "Tidak bisa menghapus akun sendiri" : "Hapus akun"}
          onClick={() => onDelete(item)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </article>
  );
}
