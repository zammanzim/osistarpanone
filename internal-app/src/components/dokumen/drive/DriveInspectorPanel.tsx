import * as React from "react";
import {
  CalendarDays,
  Copy,
  Download,
  Eye,
  Folder,
  FolderInput,
  Info,
  Link2,
  MapPin,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import type {
  DokumenAcaraRow,
  DokumenFolderRow,
  DokumenRow,
} from "@/api/dokumen";
import { getFoto } from "@/lib/r2";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import {
  fmtTanggal,
  fmtTanggalLengkap,
  formatBytes,
  getFolderPathLabel,
  kategoriLabel,
  kindMeta,
  rowKind,
  type FolderStats,
} from "../dokumen-helpers";
import type { DriveEntry } from "./drive-types";

export interface DriveInspectorPanelProps {
  open: boolean;
  onClose: () => void;
  selectedEntries: DriveEntry[];
  activeAcara: DokumenAcaraRow | null;
  activeFolder: DokumenFolderRow | null;
  allFolders: DokumenFolderRow[];
  folderStatsMap: Map<number, FolderStats>;
  docsByAcara: Map<number, DokumenRow[]>;
  foldersByAcara: Map<number, DokumenFolderRow[]>;
  canManage: boolean;
  onPreviewDoc: (doc: DokumenRow) => void;
  onDownloadDoc: (doc: DokumenRow) => void | Promise<void>;
  onCopyLinkDoc: (doc: DokumenRow) => void;
  onEditDoc: (doc: DokumenRow) => void;
  onEditAcara: (acara: DokumenAcaraRow) => void;
  onRenameEntry: (entry: DriveEntry) => void;
  onMoveEntries: (entries: DriveEntry[]) => void;
  onDuplicateEntries: (entries: DriveEntry[]) => void;
  onDeleteEntries: (entries: DriveEntry[]) => void;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2 py-1.5 text-[11.5px]">
      <span className="shrink-0 font-bold text-[var(--gray)]">{label}</span>
      <span className="min-w-0 break-words text-right font-extrabold text-[var(--ink)]">
        {value || "-"}
      </span>
    </div>
  );
}

export function DriveInspectorPanel(props: DriveInspectorPanelProps) {
  const {
    open,
    onClose,
    selectedEntries,
    activeAcara,
    activeFolder,
    allFolders,
    folderStatsMap,
    docsByAcara,
    foldersByAcara,
    canManage,
    onPreviewDoc,
    onDownloadDoc,
    onCopyLinkDoc,
    onEditDoc,
    onEditAcara,
    onRenameEntry,
    onMoveEntries,
    onDuplicateEntries,
    onDeleteEntries,
  } = props;

  const [isDesktopXl, setIsDesktopXl] = React.useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : false,
  );
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const sync = () => setIsDesktopXl(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  if (!isDesktopXl && !open) return null;

  function renderContent() {
    if (selectedEntries.length > 1) {
      const totalBytes = selectedEntries.reduce(
        (sum, e) => sum + (e.kind === "doc" ? Number(e.row.ukuran_bytes || 0) : 0),
        0,
      );
      return (
        <div className="space-y-3">
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3 text-center">
            <div className="text-lg font-black text-[var(--ink)]">
              {selectedEntries.length} item dipilih
            </div>
            {totalBytes > 0 && (
              <div className="text-[11px] font-bold text-[var(--gray)]">
                Total file langsung: {formatBytes(totalBytes)}
              </div>
            )}
          </div>
          {canManage && (
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onMoveEntries(selectedEntries)}
              >
                <FolderInput className="h-3.5 w-3.5" />
                Pindah
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDuplicateEntries(selectedEntries)}
              >
                <Copy className="h-3.5 w-3.5" />
                Duplikat
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="col-span-2 text-[var(--tone-red-fg)] border-[var(--red)]/40"
                onClick={() => onDeleteEntries(selectedEntries)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Pindahkan ke Sampah
              </Button>
            </div>
          )}
        </div>
      );
    }

    const single = selectedEntries[0] ?? null;

    if (single?.kind === "doc") {
      const d = single.row;
      const kind = rowKind(d);
      const meta = kindMeta(kind);
      const Icon = meta.icon;
      const fileUrl = getFoto(d.file_path);
      const pathLabel = getFolderPathLabel(allFolders, d.folder_id);
      return (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--paper-2)]">
            {kind === "gambar" && fileUrl ? (
              <img
                src={fileUrl}
                alt={d.nama}
                className="h-36 w-full object-cover"
              />
            ) : (
              <div className="flex h-28 flex-col items-center justify-center gap-1.5">
                <span className="grid h-12 w-12 place-items-center rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)]">
                  <Icon className="h-6 w-6 text-[var(--ink)]" />
                </span>
                <span className="text-[10.5px] font-black uppercase text-[var(--gray)]">
                  {meta.shortLabel}
                </span>
              </div>
            )}
          </div>
          <div className="font-black text-sm leading-snug text-[var(--ink)] break-words">
            {d.nama}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              onClick={() => onPreviewDoc(d)}
            >
              <Eye className="h-3.5 w-3.5" />
              Pratinjau
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void onDownloadDoc(d)}
              title="Unduh"
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCopyLinkDoc(d)}
              title="Salin Link"
            >
              <Link2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
            <DetailRow label="Tipe" value={meta.label} />
            <DetailRow label="Kategori" value={kategoriLabel(d.kategori)} />
            <DetailRow label="Ukuran" value={formatBytes(d.ukuran_bytes)} />
            <DetailRow label="Divisi" value={d.divisi || "Umum"} />
            <DetailRow label="Tahun" value={String(d.tahun || "-")} />
            <DetailRow label="Lokasi" value={pathLabel || "Root"} />
            <DetailRow label="Pengunggah" value={d.pengunggah || "-"} />
            <DetailRow
              label="Diunggah"
              value={d.created_at ? fmtTanggal(d.created_at) : "-"}
            />
          </div>
          {d.deskripsi && (
            <p className="text-[11.5px] font-medium leading-relaxed text-[var(--gray)] whitespace-pre-wrap">
              {d.deskripsi}
            </p>
          )}
          {canManage && (
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEditDoc(d)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Info
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onMoveEntries([single])}
              >
                <FolderInput className="h-3.5 w-3.5" />
                Pindah
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDuplicateEntries([single])}
              >
                <Copy className="h-3.5 w-3.5" />
                Duplikat
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-[var(--tone-red-fg)] border-[var(--red)]/40"
                onClick={() => onDeleteEntries([single])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Sampah
              </Button>
            </div>
          )}
        </div>
      );
    }

    if (single?.kind === "folder" || (!single && activeFolder)) {
      const f = single?.kind === "folder" ? single.row : activeFolder!;
      const st = folderStatsMap.get(f.id) || {
        childFolders: 0,
        totalFolders: 0,
        totalDocs: 0,
        totalBytes: 0,
      };
      return (
        <div className="space-y-3">
          <div className="flex h-24 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--tone-amber-bg)]">
            <Folder
              className="h-12 w-12 text-[var(--tone-amber-fg)] fill-[var(--tone-amber-fg)]/15"
              strokeWidth={2}
            />
          </div>
          <div className="font-black text-sm text-[var(--ink)] break-words">
            {f.nama}
          </div>
          <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
            <DetailRow label="Subfolder" value={`${st.totalFolders} folder`} />
            <DetailRow label="Dokumen" value={`${st.totalDocs} file`} />
            <DetailRow label="Total Ukuran" value={formatBytes(st.totalBytes)} />
            <DetailRow
              label="Lokasi"
              value={getFolderPathLabel(allFolders, f.parent_id) || "Root"}
            />
            <DetailRow label="Dibuat oleh" value={f.pengunggah || "-"} />
            <DetailRow
              label="Dibuat"
              value={f.created_at ? fmtTanggal(f.created_at) : "-"}
            />
          </div>
          {canManage && single && (
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRenameEntry(single)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Nama
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onMoveEntries([single])}
              >
                <FolderInput className="h-3.5 w-3.5" />
                Pindah
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDuplicateEntries([single])}
              >
                <Copy className="h-3.5 w-3.5" />
                Duplikat
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-[var(--tone-red-fg)] border-[var(--red)]/40"
                onClick={() => onDeleteEntries([single])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Sampah
              </Button>
            </div>
          )}
        </div>
      );
    }

    if (single?.kind === "acara" || (!single && activeAcara)) {
      const a = single?.kind === "acara" ? single.row : activeAcara!;
      const aDocs = docsByAcara.get(a.id) || [];
      const aFolders = foldersByAcara.get(a.id) || [];
      const bytes = aDocs.reduce((s, d) => s + Number(d.ukuran_bytes || 0), 0);
      return (
        <div className="space-y-3">
          <div className="flex h-24 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--tone-blue-bg)]">
            <CalendarDays
              className="h-11 w-11 text-[var(--tone-blue-fg)]"
              strokeWidth={2}
            />
          </div>
          <div className="font-black text-sm text-[var(--ink)] break-words">
            {a.nama}
          </div>
          {a.deskripsi && (
            <p className="text-[11.5px] font-medium leading-relaxed text-[var(--gray)] whitespace-pre-wrap">
              {a.deskripsi}
            </p>
          )}
          <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
            <DetailRow
              label="Tanggal"
              value={a.tanggal ? fmtTanggalLengkap(a.tanggal) : "-"}
            />
            <DetailRow label="Lokasi" value={a.lokasi || "-"} />
            <DetailRow label="Divisi" value={a.divisi || "Umum"} />
            <DetailRow label="Tahun" value={String(a.tahun || "-")} />
            <DetailRow
              label="Isi"
              value={`${aFolders.length} folder · ${aDocs.length} file`}
            />
            <DetailRow label="Ukuran" value={formatBytes(bytes)} />
            <DetailRow label="Dibuat oleh" value={a.pengunggah || "-"} />
          </div>
          {canManage && (
            <div className="flex gap-1.5 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => onEditAcara(a)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Acara
              </Button>
              {single && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-[var(--tone-red-fg)] border-[var(--red)]/40"
                  onClick={() => onDeleteEntries([single])}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <MapPin className="h-7 w-7 text-[var(--gray)]" />
        <div className="text-xs font-black text-[var(--ink)]">
          Pilih file atau folder
        </div>
        <p className="text-[11px] font-semibold text-[var(--gray)]">
          Detail, pratinjau cepat, dan aksi akan muncul di sini.
        </p>
      </div>
    );
  }

  if (isDesktopXl) {
    return (
      <aside
        aria-label="Detail item"
        aria-hidden={!open}
        className={`drive-inspector-dock${open ? " is-open" : ""}`}
      >
        <div className="drive-inspector-dock-inner sticky top-[90px] flex max-h-[calc(100vh-108px)] flex-col overflow-hidden rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)]">
          <div className="flex items-center justify-between border-b-2 border-[var(--line)] px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
              <Info className="h-3.5 w-3.5 text-[var(--tone-blue-fg)]" />
              Detail
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel detail"
              className="grid h-6 w-6 place-items-center rounded-md text-[var(--gray)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3.5">{renderContent()}</div>
        </div>
      </aside>
    );
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="Detail Item"
      icon={Info}
      iconTone="blue"
      size="compact"
    >
      {renderContent()}
    </OsisSheet>
  );
}
