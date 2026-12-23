import { Folder, RotateCcw, Trash2 } from "lucide-react";
import type {
  DokumenFolderRow,
  DokumenRow,
  DokumenTrashData,
} from "@/api/dokumen";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CardGridSkeleton } from "@/components/osis/OsisSkeleton";
import { formatBytes, kindMeta, rowKind } from "../dokumen-helpers";
import { daysSince, formatRelativeDate } from "./drive-types";

export interface DriveTrashViewProps {
  data: DokumenTrashData | undefined;
  isPending: boolean;
  isError: boolean;
  searchQuery: string;
  canManage: boolean;
  onRefetch: () => void;
  onRestoreFolder: (folder: DokumenFolderRow) => void;
  onRestoreDoc: (doc: DokumenRow) => void;
  onDeleteFolderForever: (folder: DokumenFolderRow, statsText: string) => void;
  onDeleteDocForever: (doc: DokumenRow) => void;
  onEmptyTrash: () => void;
}

export function DriveTrashView({
  data,
  isPending,
  isError,
  searchQuery,
  canManage,
  onRefetch,
  onRestoreFolder,
  onRestoreDoc,
  onDeleteFolderForever,
  onDeleteDocForever,
  onEmptyTrash,
}: DriveTrashViewProps) {
  if (isPending) {
    return <CardGridSkeleton count={3} cols={1} mediaAspect="none" />;
  }
  if (isError) {
    return (
      <div className="rounded-[14px] border-2 border-[var(--red)] bg-[var(--tone-red-bg)] p-6 text-center space-y-2.5">
        <p className="text-xs font-black text-[var(--tone-red-fg)]">
          Gagal memuat Sampah. Pastikan migrasi SQL Sampah sudah diterapkan.
        </p>
        <Button size="sm" onClick={onRefetch}>
          <RotateCcw className="h-3.5 w-3.5" />
          Coba Lagi
        </Button>
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const folders = (data?.folders || []).filter(
    (it) => !q || it.folder.nama.toLowerCase().includes(q),
  );
  const docs = (data?.docs || []).filter(
    (d) => !q || d.nama.toLowerCase().includes(q),
  );
  const totalRaw = (data?.folders.length || 0) + (data?.docs.length || 0);

  return (
    <div className="space-y-3">
      {/* Banner Sampah */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-[var(--tone-red-fg)]">
          <Trash2 className="h-4 w-4 shrink-0" />
          <span>
            Item di Sampah bisa dipulihkan kembali atau dihapus permanen
            {data && data.totalBytes > 0
              ? ` (${formatBytes(data.totalBytes)} terpakai)`
              : ""}
            .
          </span>
        </div>
        {canManage && totalRaw > 0 && (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={onEmptyTrash}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Kosongkan Sampah
          </Button>
        )}
      </div>

      {folders.length === 0 && docs.length === 0 ? (
        <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center space-y-2">
          <Trash2 className="mx-auto h-8 w-8 text-[var(--gray)]" />
          <div className="text-sm font-black text-[var(--ink)]">
            {q ? "Tidak ada item yang cocok di Sampah" : "Sampah kosong"}
          </div>
          <p className="text-xs font-semibold text-[var(--gray)]">
            Folder atau file yang dihapus akan muncul di sini dulu sebelum benar-benar dihapus dari R2.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] shadow-[3px_3px_0_var(--sh)]">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-2 text-[10.5px] font-black uppercase tracking-[0.06em] text-[var(--gray)] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_110px_80px_132px]">
            <span>Nama</span>
            <span className="hidden md:block">Dihapus oleh</span>
            <span className="hidden md:block">Waktu</span>
            <span className="hidden md:block md:text-right">Ukuran</span>
            <span className="text-right">Aksi</span>
          </div>

          <div className="divide-y divide-[var(--line)]">
            {folders.map(({ folder, childFolders, childDocs, totalBytes }) => {
              const parts: string[] = [];
              if (childFolders > 0) parts.push(`${childFolders} subfolder`);
              if (childDocs > 0) parts.push(`${childDocs} file`);
              const statsText = parts.join(" & ");
              const days = daysSince(folder.deleted_at);

              return (
                <div
                  key={`tf:${folder.id}`}
                  className="grid min-h-[50px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5 text-xs hover:bg-[var(--paper-2)]/70 md:min-h-[46px] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_110px_80px_132px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[var(--bd)]/50 bg-[var(--yellow)] text-[var(--on-yellow)] opacity-80">
                      <Folder className="h-4 w-4" strokeWidth={2.3} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold text-[var(--ink)]">
                        {folder.nama}
                      </div>
                      <div className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                        Folder{statsText ? ` · ${statsText}` : ""} · {days === 0 ? "Hari ini" : `${days} hari di sampah`}
                      </div>
                    </div>
                  </div>
                  <div className="hidden truncate text-[11.5px] font-semibold text-[var(--gray)] md:block">
                    {folder.deleted_by_nama || "-"}
                  </div>
                  <div className="hidden truncate text-[11.5px] font-semibold text-[var(--gray)] md:block">
                    {formatRelativeDate(folder.deleted_at)}
                  </div>
                  <div className="hidden text-right text-[11.5px] font-bold text-[var(--gray)] tabular md:block">
                    {totalBytes > 0 ? formatBytes(totalBytes) : "—"}
                  </div>
                  {canManage ? (
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onRestoreFolder(folder)}
                        title="Pulihkan folder & isi"
                        className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 text-[11px] font-black text-[var(--tone-green-fg)] hover:brightness-95 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span className="hidden sm:inline">Pulihkan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFolderForever(folder, statsText)}
                        title="Hapus permanen"
                        aria-label="Hapus permanen"
                        className="grid h-7 w-7 place-items-center rounded-[7px] border border-[var(--red)]/40 bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] hover:brightness-95 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div />
                  )}
                </div>
              );
            })}

            {docs.map((doc) => {
              const meta = kindMeta(rowKind(doc));
              const Icon = meta.icon;
              const days = daysSince(doc.deleted_at);

              return (
                <div
                  key={`td:${doc.id}`}
                  className="grid min-h-[50px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5 text-xs hover:bg-[var(--paper-2)]/70 md:min-h-[46px] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_110px_80px_132px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[var(--bd)]/40 opacity-80",
                        meta.tileClass,
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.3} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold text-[var(--ink)]">
                        {doc.nama}
                      </div>
                      <div className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                        {meta.shortLabel} · {formatBytes(doc.ukuran_bytes)} · {days === 0 ? "Hari ini" : `${days} hari di sampah`}
                      </div>
                    </div>
                  </div>
                  <div className="hidden truncate text-[11.5px] font-semibold text-[var(--gray)] md:block">
                    {doc.deleted_by_nama || "-"}
                  </div>
                  <div className="hidden truncate text-[11.5px] font-semibold text-[var(--gray)] md:block">
                    {formatRelativeDate(doc.deleted_at)}
                  </div>
                  <div className="hidden text-right text-[11.5px] font-bold text-[var(--gray)] tabular md:block">
                    {formatBytes(doc.ukuran_bytes)}
                  </div>
                  {canManage ? (
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onRestoreDoc(doc)}
                        title="Pulihkan dokumen"
                        className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[var(--bd)] bg-[var(--tone-green-bg)] px-2 text-[11px] font-black text-[var(--tone-green-fg)] hover:brightness-95 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span className="hidden sm:inline">Pulihkan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDocForever(doc)}
                        title="Hapus permanen"
                        aria-label="Hapus permanen"
                        className="grid h-7 w-7 place-items-center rounded-[7px] border border-[var(--red)]/40 bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] hover:brightness-95 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
