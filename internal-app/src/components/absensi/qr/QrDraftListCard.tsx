import * as React from "react";
import { Check, Pencil, Plus, Search, UserPlus, X } from "lucide-react";
import {
  cocokQuery,
  fmtJam,
  labelAbsensiStatus,
  normText,
  type AbsensiStatus,
  type QrDraftItem,
  type QrSesiItem,
} from "@/api/absensi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  metodeLabel,
  statusBadgeVariant,
  type QrRosterCandidate,
} from "../AbsensiQrShared";

export type QrParticipantTab = "masuk" | "belum";

export interface QrDraftListCardProps {
  sesiAktif: QrSesiItem;
  roster: QrRosterCandidate[];
  activeTab: QrParticipantTab;
  onActiveTabChange: (tab: QrParticipantTab) => void;
  busy: boolean;
  onSetDraftItem: (params: {
    nama: string;
    status: AbsensiStatus;
    alasan: string;
    panitiaId?: number | null;
    tahun?: number | null;
  }) => Promise<boolean>;
  onHapusDraft: (draftId: number) => Promise<void>;
}

/**
 * Panel Peserta Live untuk Operator:
 * - Tab "Masuk": daftar yang sudah masuk draft + inline edit status & alasan + hapus.
 * - Tab "Belum Absen": sisa roster yang belum masuk + 1-klik tandai Hadir/Izin/Sakit/Alpha.
 */
export function QrDraftListCard({
  sesiAktif,
  roster,
  activeTab,
  onActiveTabChange,
  busy,
  onSetDraftItem,
  onHapusDraft,
}: QrDraftListCardProps) {
  const [searchMasuk, setSearchMasuk] = React.useState("");
  const [searchBelum, setSearchBelum] = React.useState("");
  const [quickStatus, setQuickStatus] = React.useState<AbsensiStatus>("hadir");
  const [quickAlasan, setQuickAlasan] = React.useState("");

  // Inline editor untuk item yang sudah di draft
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editStatus, setEditStatus] = React.useState<AbsensiStatus>("hadir");
  const [editAlasan, setEditAlasan] = React.useState("");

  // Reset editor saat ganti sesi
  React.useEffect(() => {
    setEditingId(null);
    setSearchMasuk("");
    setSearchBelum("");
  }, [sesiAktif.id]);

  const sudahSet = React.useMemo(
    () => new Set((sesiAktif.draft || []).map((d) => normText(d.nama))),
    [sesiAktif.draft],
  );

  const belumAll = React.useMemo(
    () => roster.filter((r) => !sudahSet.has(normText(r.nama))),
    [roster, sudahSet],
  );

  const belumFiltered = React.useMemo(
    () =>
      belumAll
        .filter((r) => cocokQuery(`${r.nama} ${r.info}`, searchBelum))
        .slice(0, 40),
    [belumAll, searchBelum],
  );

  const masukFiltered = React.useMemo(() => {
    const rows = sesiAktif.draft || [];
    if (!searchMasuk.trim()) return rows;
    return rows.filter((d) =>
      cocokQuery(
        `${d.nama} ${d.kelas} ${d.angkatan_label || ""} ${d.status} ${d.alasan}`,
        searchMasuk,
      ),
    );
  }, [sesiAktif.draft, searchMasuk]);

  const canAddCustomNama = React.useMemo(() => {
    if (sesiAktif.target === "panitia") return false;
    const clean = searchBelum.trim();
    if (clean.length < 2) return false;
    if (sudahSet.has(normText(clean))) return false;
    return !belumAll.some((r) => normText(r.nama) === normText(clean));
  }, [sesiAktif.target, searchBelum, sudahSet, belumAll]);

  function openEditRow(d: QrDraftItem) {
    setEditingId(d.id);
    setEditStatus(d.status);
    setEditAlasan(d.alasan || "");
  }

  async function saveEditRow(d: QrDraftItem) {
    const ok = await onSetDraftItem({
      nama: d.nama,
      status: editStatus,
      alasan: editStatus === "hadir" ? "" : editAlasan.trim().slice(0, 200),
      panitiaId: d.panitia_id,
      tahun: d.tahun,
    });
    if (ok) setEditingId(null);
  }

  return (
    <div className="space-y-3">
      {/* Sub-tab Masuk vs Belum Absen */}
      <div className="grid grid-cols-2 gap-1 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] p-1">
        <button
          type="button"
          onClick={() => onActiveTabChange("masuk")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-[8px] px-2 py-1.5 text-[11px] font-black transition-all cursor-pointer",
            activeTab === "masuk"
              ? "bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
              : "text-[var(--gray)] hover:text-[var(--ink)]",
          )}
        >
          <span>Masuk</span>
          <span className="rounded-full bg-white/15 px-1.5 py-0.2 font-mono text-[10px]">
            {sesiAktif.draft.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onActiveTabChange("belum")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-[8px] px-2 py-1.5 text-[11px] font-black transition-all cursor-pointer",
            activeTab === "belum"
              ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
              : "text-[var(--gray)] hover:text-[var(--ink)]",
          )}
        >
          <span>Belum</span>
          <span className="rounded-full bg-black/10 px-1.5 py-0.2 font-mono text-[10px]">
            {belumAll.length}
          </span>
        </button>
      </div>

      {activeTab === "masuk" ? (
        <div className="space-y-2">
          {sesiAktif.draft.length >= 5 && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
              <Input
                value={searchMasuk}
                onChange={(e) => setSearchMasuk(e.target.value)}
                placeholder="Cari peserta masuk..."
                className="h-8 bg-[var(--surface)] pl-8 text-xs"
              />
            </div>
          )}

          {sesiAktif.draft.length === 0 ? (
            <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/60 px-4 py-7 text-center text-xs font-semibold text-[var(--gray)]">
              Belum ada peserta masuk. Tampilkan QR, bagikan link, atau tandai
              manual di tab <b>Belum</b>.
            </div>
          ) : masukFiltered.length === 0 ? (
            <div className="py-5 text-center text-xs font-semibold text-[var(--gray)]">
              Tidak ada peserta yang cocok dengan pencarian.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-0.5">
              {masukFiltered.map((d) => {
                const isEditing = editingId === d.id;
                return (
                  <div
                    key={d.id}
                    className={cn(
                      "rounded-[13px] border-2 bg-[var(--paper)] px-3 py-2 transition-colors",
                      isEditing
                        ? "border-[var(--bd)] bg-[var(--surface)] shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] hover:border-[var(--bd)]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[var(--ink)]">
                            {d.nama}
                          </span>
                          <Badge
                            variant={statusBadgeVariant(d.status)}
                            className="px-1.5 py-0 text-[10px]"
                          >
                            {labelAbsensiStatus(d.status)}
                          </Badge>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--gray)]">
                          {fmtJam(d.scanned_at)} · {metodeLabel(d.metode)}
                          {d.angkatan_label ? ` · ${d.angkatan_label}` : ""}
                          {d.kelas ? ` · ${d.kelas}` : ""}
                          {d.alasan && !isEditing ? ` · "${d.alasan}"` : ""}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant={isEditing ? "dark" : "outline"}
                          size="icon-sm"
                          disabled={busy}
                          onClick={() =>
                            isEditing ? setEditingId(null) : openEditRow(d)
                          }
                          title="Edit status & alasan"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={busy}
                          onClick={() => void onHapusDraft(d.id)}
                          title="Hapus dari draft"
                          className="text-[var(--red)] hover:text-[var(--red)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-2.5 space-y-2 border-t border-dashed border-[var(--line)] pt-2.5">
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            ["hadir", "izin", "sakit", "alpha"] as AbsensiStatus[]
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setEditStatus(st)}
                              className={cn(
                                "rounded-[8px] border-2 px-1.5 py-1 text-[10.5px] font-black transition-all cursor-pointer",
                                editStatus === st
                                  ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]"
                                  : "border-[var(--line)] bg-[var(--paper-2)] text-[var(--gray)] hover:border-[var(--bd)]",
                              )}
                            >
                              {labelAbsensiStatus(st)}
                            </button>
                          ))}
                        </div>
                        {editStatus !== "hadir" && (
                          <Input
                            value={editAlasan}
                            onChange={(e) => setEditAlasan(e.target.value)}
                            placeholder="Alasan / keterangan (opsional)..."
                            maxLength={200}
                            className="h-8 bg-[var(--paper-2)] text-xs"
                          />
                        )}
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => setEditingId(null)}
                          >
                            Batal
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2.5 text-[11px]"
                            disabled={busy}
                            onClick={() => void saveEditRow(d)}
                          >
                            <Check className="h-3 w-3" />
                            <span>Simpan</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ===== TAB BELUM ABSEN (ROSTER + TAMBAH MANUAL CEPAT) ===== */
        <div className="space-y-2.5">
          <div className="space-y-2 rounded-[13px] border-2 border-[var(--line)] bg-[var(--paper-2)] p-2.5">
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <Select
                value={quickStatus}
                onValueChange={(v) => setQuickStatus(v as AbsensiStatus)}
              >
                <SelectTrigger className="h-8 bg-[var(--surface)] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hadir">Tandai: Hadir</SelectItem>
                  <SelectItem value="izin">Tandai: Izin</SelectItem>
                  <SelectItem value="sakit">Tandai: Sakit</SelectItem>
                  <SelectItem value="alpha">Tandai: Alpha</SelectItem>
                </SelectContent>
              </Select>
              {quickStatus !== "hadir" ? (
                <Input
                  value={quickAlasan}
                  onChange={(e) => setQuickAlasan(e.target.value)}
                  placeholder="Alasan (opsional)"
                  maxLength={200}
                  className="h-8 bg-[var(--surface)] text-xs"
                />
              ) : (
                <div className="flex items-center px-1 text-[11px] font-semibold text-[var(--gray)]">
                  Klik nama buat langsung masuk draft
                </div>
              )}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gray)]" />
              <Input
                value={searchBelum}
                onChange={(e) => setSearchBelum(e.target.value)}
                placeholder="Cari nama yang belum absen..."
                data-no-enter-submit="1"
                className="h-8 bg-[var(--surface)] pl-8 text-xs"
              />
            </div>
          </div>

          <div className="max-h-[340px] space-y-1 overflow-y-auto pr-0.5">
            {canAddCustomNama && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void onSetDraftItem({
                    nama: searchBelum.trim(),
                    status: quickStatus,
                    alasan:
                      quickStatus === "hadir"
                        ? ""
                        : quickAlasan.trim().slice(0, 200),
                  }).then((ok) => {
                    if (ok) setSearchBelum("");
                  });
                }}
                className="flex w-full items-center justify-between rounded-[10px] border-2 border-dashed border-[var(--bd)] bg-[var(--yellow)]/25 px-2.5 py-2 text-left text-xs font-black transition-colors hover:bg-[var(--yellow)]/45 cursor-pointer disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <UserPlus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                  <span className="truncate">
                    Tambah &ldquo;{searchBelum.trim()}&rdquo;
                  </span>
                </span>
                <Badge
                  variant={statusBadgeVariant(quickStatus)}
                  className="ml-2 shrink-0 px-1.5 py-0 text-[10px]"
                >
                  {labelAbsensiStatus(quickStatus)}
                </Badge>
              </button>
            )}

            {belumFiltered.length === 0 ? (
              <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)]/50 px-3 py-6 text-center text-xs font-semibold text-[var(--gray)]">
                {belumAll.length === 0
                  ? "Mantap! Semua anggota di roster sudah masuk draft."
                  : "Tidak ada nama roster yang cocok."}
              </div>
            ) : (
              belumFiltered.map((r) => (
                <button
                  key={`${r.nama}-${r.tahun ?? "x"}`}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onSetDraftItem({
                      nama: r.nama,
                      status: quickStatus,
                      alasan:
                        quickStatus === "hadir"
                          ? ""
                          : quickAlasan.trim().slice(0, 200),
                      panitiaId: r.panitiaId,
                      tahun: r.tahun,
                    })
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:border-[var(--bd)] hover:bg-[var(--yellow)]/20 cursor-pointer disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Plus className="h-3.5 w-3.5 text-[var(--red)] shrink-0" />
                    <span className="truncate">{r.nama}</span>
                  </span>
                  {r.info && (
                    <span className="shrink-0 text-[10.5px] font-semibold text-[var(--gray)]">
                      {r.info}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
