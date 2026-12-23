import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBytes } from "../dokumen-helpers";
import type { DriveUploadItem } from "./drive-types";

export interface DriveUploadQueueProps {
  items: DriveUploadItem[];
  onDismiss: () => void;
}

export function DriveUploadQueue({ items, onDismiss }: DriveUploadQueueProps) {
  const [collapsed, setCollapsed] = React.useState(false);

  if (items.length === 0) return null;

  const activeCount = items.filter(
    (i) => i.status === "queued" || i.status === "uploading",
  ).length;
  const doneCount = items.filter((i) => i.status === "done").length;
  const errCount = items.filter((i) => i.status === "error").length;

  return (
    <div
      data-drive-no-marquee="1"
      className="fixed bottom-[150px] right-4 z-40 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)] lg:bottom-5 lg:right-5"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--bd)] bg-[var(--inv-bg)] px-3 py-2 text-[var(--inv-fg)]">
        <div className="flex min-w-0 items-center gap-2 text-xs font-black">
          {activeCount > 0 ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--yellow)]" />
          ) : errCount > 0 ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" />
          ) : (
            <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--yellow)]" />
          )}
          <span className="truncate">
            {activeCount > 0
              ? `Mengunggah ${activeCount} file...`
              : errCount > 0
                ? `${doneCount} selesai · ${errCount} gagal`
                : `${doneCount} unggahan selesai`}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Tampilkan daftar" : "Kecilkan daftar"}
            className="grid h-6 w-6 place-items-center rounded-md hover:bg-white/15 cursor-pointer"
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {activeCount === 0 && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup antrean unggahan"
              className="grid h-6 w-6 place-items-center rounded-md hover:bg-white/15 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="max-h-[240px] divide-y divide-[var(--line)] overflow-y-auto">
          {items.map((it) => (
            <div key={it.id} className="space-y-1 px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-[var(--ink)]">
                    {it.fileName}
                  </div>
                  <div className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                    {it.status === "error"
                      ? it.error || "Gagal diunggah"
                      : `${formatBytes(it.size)} · ke ${it.targetLabel}`}
                  </div>
                </div>
                <div className="shrink-0">
                  {it.status === "done" ? (
                    <CheckCircle2 className="h-4 w-4 text-[var(--green)]" />
                  ) : it.status === "error" ? (
                    <AlertCircle className="h-4 w-4 text-[var(--red)]" />
                  ) : it.status === "uploading" ? (
                    <span className="tabular text-[10.5px] font-black text-[var(--ink)]">
                      {it.progress}%
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-[var(--gray)]">
                      Antre
                    </span>
                  )}
                </div>
              </div>
              {(it.status === "uploading" || it.status === "queued") && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                  <div
                    className={cn(
                      "h-full rounded-full bg-[var(--yellow)] transition-[width] duration-150",
                      it.status === "queued" && "w-1/6 opacity-40",
                    )}
                    style={
                      it.status === "uploading"
                        ? { width: `${Math.max(4, it.progress)}%` }
                        : undefined
                    }
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
