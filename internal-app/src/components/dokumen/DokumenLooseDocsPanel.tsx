import { FileText } from "lucide-react";
import type { DokumenRow } from "@/api/dokumen";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { DokumenDocCard } from "./DokumenDocCard";

export interface DokumenLooseDocsPanelProps {
  rows: DokumenRow[];
  downloadingId: number | null;
  canManageItem: (item: DokumenRow | null | undefined) => boolean;
  showEmpty?: boolean;
  isPending?: boolean;
  onEdit: (item: DokumenRow) => void;
  onDelete: (item: DokumenRow) => void;
  onDownload: (item: DokumenRow) => void | Promise<void>;
  onCopyLink: (item: DokumenRow) => void;
}

export function DokumenLooseDocsPanel({
  rows,
  downloadingId,
  canManageItem,
  showEmpty = false,
  isPending = false,
  onEdit,
  onDelete,
  onDownload,
  onCopyLink,
}: DokumenLooseDocsPanelProps) {
  if (isPending) {
    return (
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
          <FileText className="h-4 w-4 text-[var(--red)]" />
          <span>Dokumen Tanpa Acara</span>
        </div>
        <CardGridSkeleton count={2} cols={1} mediaAspect="none" />
      </section>
    );
  }

  if (rows.length === 0 && !showEmpty) return null;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-black text-[var(--ink)]">
          <FileText className="h-4 w-4 text-[var(--red)]" />
          <span>Dokumen Tanpa Acara</span>
          <Badge variant="outline">{rows.length}</Badge>
        </h3>
      </div>

      {rows.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <FileText className="mx-auto h-8 w-8 text-[var(--gray)]" />
          <div className="text-sm font-black text-[var(--ink)]">
            Belum ada dokumen tanpa acara
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Dokumen yang tidak dikaitkan ke acara akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((item) => (
            <DokumenDocCard
              key={item.id}
              item={item}
              canManage={canManageItem(item)}
              downloading={downloadingId === item.id}
              onEdit={onEdit}
              onDelete={onDelete}
              onDownload={onDownload}
              onCopyLink={onCopyLink}
            />
          ))}
        </div>
      )}
    </section>
  );
}
