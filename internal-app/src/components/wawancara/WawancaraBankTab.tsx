import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ListPlus,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { WawancaraPertanyaan } from "@/api/wawancara";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisPanel } from "@/components/osis/OsisKit";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AngkatanItem } from "@/types/auth";
import { cn } from "@/lib/utils";

interface WawancaraBankTabProps {
  pertanyaan: WawancaraPertanyaan[];
  canManage: boolean;
  angkatanList: AngkatanItem[];
  angkatanAktif: number | null;
  busy: boolean;
  onAddOne: (teks: string) => Promise<void>;
  onAddBulk: (lines: string[]) => Promise<void>;
  onUpdateText: (item: WawancaraPertanyaan, teksBaru: string) => Promise<void>;
  onReorder: (ordered: WawancaraPertanyaan[]) => Promise<void>;
  onTogglePenting: (item: WawancaraPertanyaan) => Promise<void>;
  onDelete: (item: WawancaraPertanyaan) => Promise<void>;
  onCopyFromAngkatan: (dariAngkatanId: number) => Promise<void>;
}

export function WawancaraBankTab({
  pertanyaan,
  canManage,
  angkatanList,
  angkatanAktif,
  busy,
  onAddOne,
  onAddBulk,
  onUpdateText,
  onReorder,
  onTogglePenting,
  onDelete,
  onCopyFromAngkatan,
}: WawancaraBankTabProps) {
  const [newText, setNewText] = React.useState("");
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editingText, setEditingText] = React.useState("");
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkRaw, setBulkRaw] = React.useState("");
  const [copyFromId, setCopyFromId] = React.useState("");
  const [confirmCopyOpen, setConfirmCopyOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<WawancaraPertanyaan | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const utama = React.useMemo(
    () =>
      pertanyaan
        .filter((p) => !p.parent_id && p.aktif !== false)
        .sort((a, b) => a.urutan - b.urutan || a.id - b.id),
    [pertanyaan],
  );

  const pentingCount = React.useMemo(
    () => utama.filter((p) => p.penting).length,
    [utama],
  );

  const otherAngkatan = React.useMemo(
    () => angkatanList.filter((a) => Number(a.id) !== Number(angkatanAktif)),
    [angkatanList, angkatanAktif],
  );

  React.useEffect(() => {
    if (!copyFromId && otherAngkatan.length > 0) {
      setCopyFromId(String(otherAngkatan[0].id));
    }
  }, [copyFromId, otherAngkatan]);

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const t = newText.trim();
    if (!t || submitting) return;
    setSubmitting(true);
    try {
      await onAddOne(t);
      setNewText("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEdit(item: WawancaraPertanyaan) {
    const t = editingText.trim();
    if (!t || t === item.teks) {
      setEditingId(null);
      return;
    }
    setSubmitting(true);
    try {
      await onUpdateText(item, t);
      setEditingId(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMove(idx: number, delta: number) {
    const target = idx + delta;
    if (target < 0 || target >= utama.length || submitting) return;
    const next = utama.slice();
    [next[idx], next[target]] = [next[target], next[idx]];
    setSubmitting(true);
    try {
      await onReorder(next);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBulkSubmit() {
    const lines = bulkRaw
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*)/, "").trim())
      .filter(Boolean);
    if (lines.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      await onAddBulk(lines);
      setBulkRaw("");
      setBulkOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  const bulkPreviewCount = React.useMemo(
    () =>
      bulkRaw
        .split(/\r?\n/)
        .map((s) => s.replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*)/, "").trim())
        .filter(Boolean).length,
    [bulkRaw],
  );

  const selectedAngkatanName =
    otherAngkatan.find((a) => String(a.id) === copyFromId)?.nama || "angkatan terpilih";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Header + Quick Add */}
      <OsisPanel
        title={`Bank Pertanyaan Master (${utama.length})`}
        subtitle={`Pertanyaan utama dipakai semua calon (susunannya bisa disesuaikan per calon). ${pentingCount} ditandai paling penting.`}
        icon={ListPlus}
        iconTone="purple"
        action={
          canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBulkOpen(true)}
            >
              <ListPlus className="h-3.5 w-3.5" />
              <span>Tambah Massal</span>
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-4">
          {canManage && (
            <form onSubmit={(e) => void handleQuickAdd(e)} className="flex flex-col gap-2 sm:flex-row">
              <Input
                maxLength={500}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Tulis pertanyaan utama baru, lalu tekan Enter..."
                className="flex-1 font-semibold"
              />
              <Button
                type="submit"
                disabled={submitting || busy || !newText.trim()}
                className="shrink-0"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Tambah</span>
              </Button>
            </form>
          )}

          {/* Salin dari Angkatan Lain */}
          {canManage && otherAngkatan.length > 0 && (
            <div className="flex flex-col gap-2.5 rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs font-bold text-[var(--gray)]">
                Mau pakai daftar pertanyaan angkatan sebelumnya?
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-48 sm:w-56">
                  <OsisDropdown
                    value={copyFromId}
                    onChange={setCopyFromId}
                    searchable={false}
                    options={otherAngkatan.map((a) => ({
                      value: String(a.id),
                      label: `${a.nama}${a.aktif === false ? " (Arsip)" : ""}`,
                    }))}
                  />
                </div>
                <Button
                  type="button"
                  variant="yellow"
                  size="sm"
                  disabled={!copyFromId || busy || submitting}
                  onClick={() => setConfirmCopyOpen(true)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin</span>
                </Button>
              </div>
            </div>
          )}

          {/* Daftar Pertanyaan */}
          {utama.length === 0 ? (
            <div className="rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] p-8 text-center space-y-2">
              <div className="text-sm font-black text-[var(--ink)]">
                Belum ada pertanyaan master
              </div>
              <p className="text-xs font-semibold text-[var(--gray)]">
                {canManage
                  ? "Tambahkan pertanyaan di kolom atas, pakai Tambah Massal, atau salin dari angkatan sebelumnya."
                  : "Minta admin wawancara menambahkan bank pertanyaan terlebih dahulu."}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {utama.map((p, idx) => {
                const isEditing = editingId === p.id;
                return (
                  <div
                    key={p.id}
                    className={cn(
                      "flex flex-col gap-2.5 rounded-[16px] border-[2.5px] p-3 transition-all sm:flex-row sm:items-center",
                      p.penting
                        ? "border-[var(--red)] bg-[#fff7f7] dark:bg-[#2a1518]"
                        : "border-[var(--bd)] bg-[var(--paper)]",
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] text-xs font-black tabular",
                          p.penting
                            ? "bg-[var(--red)] text-white"
                            : "bg-[var(--surface)] text-[var(--ink)]",
                        )}
                      >
                        {idx + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                              maxLength={500}
                              autoFocus
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void handleSaveEdit(p);
                                } else if (e.key === "Escape") {
                                  setEditingId(null);
                                }
                              }}
                              className="flex-1"
                            />
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                disabled={submitting || !editingText.trim()}
                                onClick={() => void handleSaveEdit(p)}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Simpan</span>
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                onClick={() => setEditingId(null)}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="text-sm font-bold leading-snug text-[var(--ink)] break-words">
                              {p.teks}
                            </div>
                            {p.penting && (
                              <Badge variant="default" className="text-[10px]">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                Paling Penting
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {canManage && !isEditing && (
                      <div className="flex shrink-0 items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={idx === 0 || submitting || busy}
                          onClick={() => void handleMove(idx, -1)}
                          title="Geser ke atas"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={idx === utama.length - 1 || submitting || busy}
                          onClick={() => void handleMove(idx, 1)}
                          title="Geser ke bawah"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant={p.penting ? "yellow" : "outline"}
                          size="icon-sm"
                          disabled={busy || submitting}
                          onClick={() => void onTogglePenting(p)}
                          title={
                            p.penting
                              ? "Cabut tanda paling penting"
                              : "Tandai paling penting"
                          }
                        >
                          <Star
                            className={cn(
                              "h-3.5 w-3.5",
                              p.penting && "fill-current text-[var(--red)]",
                            )}
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={busy || submitting}
                          onClick={() => {
                            setEditingId(p.id);
                            setEditingText(p.teks);
                          }}
                          title="Edit pertanyaan"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={busy || submitting}
                          onClick={() => setDeleteTarget(p)}
                          title="Hapus pertanyaan"
                          className="text-[var(--red)] hover:bg-[var(--tone-red-bg)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </OsisPanel>

      {/* Sheet Tambah Massal */}
      <OsisSheet
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        title="Tambah Pertanyaan Massal"
        subtitle="Tempel daftar pertanyaan (1 baris = 1 pertanyaan). Nomor urut di awal baris otomatis dibersihkan."
        icon={ListPlus}
        iconTone="yellow"
        badge={`${bulkPreviewCount} baris`}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBulkOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={submitting || bulkPreviewCount === 0}
              onClick={() => void handleBulkSubmit()}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>Tambahkan {bulkPreviewCount} Pertanyaan</span>
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <Label htmlFor="ww-bulk-tanya">Daftar Pertanyaan (1 baris per soal)</Label>
          <Textarea
            id="ww-bulk-tanya"
            rows={10}
            value={bulkRaw}
            onChange={(e) => setBulkRaw(e.target.value)}
            placeholder={
              "1. Ceritakan motivasi kamu mendaftar OSIS!\n2. Bagaimana cara kamu membagi waktu antara belajar dan organisasi?\n3. Sekbid mana yang paling kamu minati dan kenapa?"
            }
          />
          <p className="text-[11px] font-bold text-[var(--gray)]">
            Terdeteksi {bulkPreviewCount} pertanyaan siap ditambahkan ke bank master angkatan aktif.
          </p>
        </div>
      </OsisSheet>

      {/* Konfirmasi Salin Angkatan */}
      <ConfirmDialog
        open={confirmCopyOpen}
        onOpenChange={setConfirmCopyOpen}
        title="Salin Pertanyaan Master?"
        description={`Salin pertanyaan dari "${selectedAngkatanName}" ke angkatan aktif sekarang? Pertanyaan yang teksnya sama otomatis dilewati (tidak dobel).`}
        confirmLabel="Salin Sekarang"
        onConfirm={() => {
          setConfirmCopyOpen(false);
          const id = Number(copyFromId);
          if (id > 0) void onCopyFromAngkatan(id);
        }}
      />

      {/* Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title="Hapus Pertanyaan Utama?"
        description={
          deleteTarget
            ? `Hapus "${deleteTarget.teks}"? Turunan & jawaban sesi yang tercatat untuk pertanyaan ini ikut terhapus.`
            : ""
        }
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={() => {
          if (deleteTarget) void onDelete(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
