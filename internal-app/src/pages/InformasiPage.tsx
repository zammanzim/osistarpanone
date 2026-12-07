import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Clock,
  Copy,
  Link2,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Pencil,
  Pin,
  Plus,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createInformasi,
  deleteInformasi,
  fetchInformasiById,
  fetchInformasiList,
  updateInformasi,
  type InformasiFormPayload,
  type InformasiRow,
} from "@/api/informasi";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { OsisHero, OsisPanel } from "@/components/osis/OsisKit";
import { bindContextMenu } from "@/components/osis/OsisContextMenu";
import { OsisDropdown } from "@/components/osis/OsisDropdown";
import { OsisFab } from "@/components/osis/OsisFab";
import { OsisSearchBar } from "@/components/osis/OsisSearchBar";
import { OsisSheet } from "@/components/osis/OsisSheet";
import {
  BroadcastDetailSkeleton,
  CardGridSkeleton,
} from "@/components/osis/OsisSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const EMPTY_FORM: InformasiFormPayload = {
  judul: "",
  subjudul: "",
  kepada: "",
  pembuka: "",
  tanggal: "",
  jam: "",
  tempat: "",
  bawaan: "",
  penutup: "",
};

function punyaJadwal(it: Partial<InformasiRow> | null | undefined): boolean {
  return Boolean(
    it &&
      (String(it.tanggal || "").trim() ||
        String(it.jam || "").trim() ||
        String(it.tempat || "").trim()),
  );
}

function fmtTerbit(iso: string | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const tgl = d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const jam = d
      .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
      .replace(":", ".");
    return `${tgl} pukul ${jam}`;
  } catch {
    return "";
  }
}

function fmtTerbitPendek(iso: string | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function linkUntuk(id: number): string {
  return `${window.location.origin}/informasi?id=${id}`;
}

function formatTeksWA(item: InformasiRow): string {
  const lines = [`📌 *${String(item.judul || "Informasi OSIS").trim()}*`];
  if (String(item.subjudul || "").trim()) {
    lines.push(`_${String(item.subjudul).trim()}_`);
  }
  if (String(item.kepada || "").trim()) {
    lines.push(`👥 Kepada: ${String(item.kepada).trim()}`);
  }
  if (String(item.pembuka || "").trim()) {
    lines.push("", String(item.pembuka).trim());
  }
  const detail: string[] = [];
  if (String(item.tanggal || "").trim()) {
    detail.push(`📅 Tanggal: ${String(item.tanggal).trim()}`);
  }
  if (String(item.jam || "").trim()) {
    detail.push(`⏰ Waktu: ${String(item.jam).trim()}`);
  }
  if (String(item.tempat || "").trim()) {
    detail.push(`📍 Tempat: ${String(item.tempat).trim()}`);
  }
  if (String(item.bawaan || "").trim()) {
    detail.push(`⚠️ Persiapan: ${String(item.bawaan).trim()}`);
  }
  if (detail.length) lines.push("", ...detail);
  if (String(item.penutup || "").trim()) {
    lines.push("", String(item.penutup).trim());
  }
  lines.push("", `🔗 Detail kartu: ${linkUntuk(item.id)}`);
  return lines.join("\n");
}

async function copyText(text: string, successMsg: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMsg);
  } catch {
    toast.error("Gagal menyalin ke clipboard.");
  }
}

function OfficialBroadcastCard({
  item,
  preview = false,
  canEdit = false,
  onEdit,
  onDelete,
}: {
  item: Partial<InformasiRow>;
  preview?: boolean;
  canEdit?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const judul =
    String(item.judul || "").trim() || (preview ? "Judul Pengumuman" : "Informasi");
  const hasGrid = Boolean(
    item.tanggal?.trim() ||
      item.jam?.trim() ||
      item.tempat?.trim() ||
      item.bawaan?.trim(),
  );

  return (
    <Card className="overflow-hidden border-[3px]">
      <div className="flex items-center justify-between border-b-[2.5px] border-[var(--bd)] bg-[var(--yellow)] px-5 py-2.5 text-[var(--on-yellow)]">
        <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
          <Pin className="h-3.5 w-3.5" />
          Pengumuman Kegiatan
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-[var(--red)]" />
          <span className="h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-white" />
          <span className="h-2.5 w-2.5 rounded-full border border-[var(--bd)] bg-[var(--ink)]" />
        </span>
      </div>

      <CardContent className="p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black leading-tight tracking-tight">
            {judul}
          </h2>
          {item.subjudul?.trim() && (
            <p className="mt-1 text-sm font-bold text-[var(--gray)]">
              ({item.subjudul.trim()})
            </p>
          )}
        </div>

        {item.kepada?.trim() && (
          <div className="inline-flex items-center gap-2 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-1.5 text-xs font-bold">
            <Users className="h-4 w-4 text-[var(--red)]" />
            <span>
              Kepada: <strong className="font-black">{item.kepada.trim()}</strong>
            </span>
          </div>
        )}

        {item.pembuka?.trim() && (
          <p className="whitespace-pre-line text-sm font-medium leading-relaxed">
            {item.pembuka.trim()}
          </p>
        )}

        {hasGrid && (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {item.tanggal?.trim() && (
              <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                  <span>Tanggal</span>
                </div>
                <div className="mt-1 text-sm font-extrabold">
                  {item.tanggal.trim()}
                </div>
              </div>
            )}
            {item.jam?.trim() && (
              <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  <Clock className="h-3.5 w-3.5 text-pink-600" />
                  <span>Waktu</span>
                </div>
                <div className="mt-1 text-sm font-extrabold">
                  {item.jam.trim()}
                </div>
              </div>
            )}
            {item.tempat?.trim() && (
              <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--green)]" />
                  <span>Tempat</span>
                </div>
                <div className="mt-1 text-sm font-extrabold">
                  {item.tempat.trim()}
                </div>
              </div>
            )}
            {item.bawaan?.trim() && (
              <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--gray)]">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  <span>Persiapan</span>
                </div>
                <div className="mt-1 text-sm font-extrabold">
                  {item.bawaan.trim()}
                </div>
              </div>
            )}
          </div>
        )}

        {item.penutup?.trim() && (
          <p className="whitespace-pre-line text-sm font-medium leading-relaxed">
            {item.penutup.trim()}
          </p>
        )}

        {!preview && item.id && (
          <div className="space-y-3 border-t-2 border-[var(--line)] pt-4">
            <div className="text-xs font-semibold text-[var(--gray)]">
              Diterbitkan {fmtTerbit(item.created_at)}{" "}
              {item.pengunggah ? `oleh ${item.pengunggah}` : ""} · OSIS TARPAN
              ONE
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() =>
                  void copyText(
                    linkUntuk(item.id!),
                    "Link tersalin, tinggal tempel di grup!",
                  )
                }
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Salin Link</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void copyText(
                    formatTeksWA(item as InformasiRow),
                    "Teks broadcast WA tersalin!",
                  )
                }
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Salin Teks WA</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const teks = encodeURIComponent(
                    `📌 [ ${item.judul || "Informasi OSIS"} ]\n${linkUntuk(item.id!)}`,
                  );
                  window.open(
                    `https://wa.me/?text=${teks}`,
                    "_blank",
                    "noopener,noreferrer",
                  );
                }}
              >
                <MessageCircle className="h-3.5 w-3.5 text-[var(--green)]" />
                <span>Bagikan WA</span>
              </Button>
              {canEdit && onEdit && (
                <Button variant="yellow" size="sm" onClick={onEdit}>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Ubah</span>
                </Button>
              )}
              {canEdit && onDelete && (
                <Button variant="destructive" size="sm" onClick={onDelete}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function InformasiPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, angkatanAktif, isLintasAngkatan, bisa, butuh } = useAuth();

  const canManage = bisa("informasi");
  const singleIdRaw = searchParams.get("id");
  const singleId =
    singleIdRaw && /^\d+$/.test(singleIdRaw) ? Number(singleIdRaw) : null;

  const [q, setQ] = React.useState("");
  const [jenis, setJenis] = React.useState<"semua" | "jadwal" | "umum">(
    "semua",
  );
  const [sort, setSort] = React.useState<"baru" | "lama" | "judul">("baru");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<InformasiRow | null>(
    null,
  );
  const [form, setForm] = React.useState<InformasiFormPayload>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = React.useState<InformasiRow | null>(
    null,
  );

  const listQuery = useQuery({
    queryKey: ["informasi", "list", angkatanAktif],
    queryFn: () => fetchInformasiList(angkatanAktif),
    enabled: !singleId,
  });

  const singleQuery = useQuery({
    queryKey: ["informasi", "item", singleId],
    queryFn: () => fetchInformasiById(singleId!),
    enabled: Boolean(singleId),
  });

  const canManageItem = React.useCallback(
    (item: InformasiRow | null | undefined) => {
      if (!canManage) return false;
      if (!item || isLintasAngkatan) return true;
      if (!item.angkatan_id || !angkatanAktif) return true;
      return Number(item.angkatan_id) === Number(angkatanAktif);
    },
    [canManage, isLintasAngkatan, angkatanAktif],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sesi tidak valid.");
      if (editingItem) {
        await updateInformasi({
          userId: user.id,
          id: editingItem.id,
          form,
        });
        return { id: editingItem.id, isNew: false };
      }
      const newId = await createInformasi({
        userId: user.id,
        angkatanId: angkatanAktif,
        form,
      });
      return { id: newId, isNew: true };
    },
    onSuccess: ({ id, isNew }) => {
      void queryClient.invalidateQueries({ queryKey: ["informasi"] });
      void aktivitasCatat(
        isNew ? "buat_informasi" : "update_informasi",
        "Informasi",
        form.judul,
        user,
      );
      toast.success(
        isNew
          ? "Informasi terbit! Link siap dibagikan."
          : "Informasi diperbarui!",
      );
      setFormOpen(false);
      setEditingItem(null);
      if (isNew && id > 0) {
        setSearchParams({ id: String(id) });
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: InformasiRow) => {
      if (!user) throw new Error("Sesi tidak valid.");
      await deleteInformasi({ userId: user.id, id: item.id });
      return item;
    },
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: ["informasi"] });
      void aktivitasCatat("hapus_informasi", "Informasi", item.judul, user);
      toast.success("Informasi dihapus.");
      setDeleteTarget(null);
      if (singleId === item.id) {
        setSearchParams({});
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    },
  });

  function openCreate() {
    if (!butuh("informasi")) return;
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(item: InformasiRow) {
    if (!butuh("informasi")) return;
    if (!canManageItem(item)) {
      toast.info("Informasi ini milik angkatan lain (hanya lihat).");
      return;
    }
    setEditingItem(item);
    setForm({
      judul: item.judul || "",
      subjudul: item.subjudul || "",
      kepada: item.kepada || "",
      pembuka: item.pembuka || "",
      tanggal: item.tanggal || "",
      jam: item.jam || "",
      tempat: item.tempat || "",
      bawaan: item.bawaan || "",
      penutup: item.penutup || "",
    });
    setFormOpen(true);
  }

  const allItems = listQuery.data || [];
  const filtered = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    const res = allItems.filter((it) => {
      if (jenis === "jadwal" && !punyaJadwal(it)) return false;
      if (jenis === "umum" && punyaJadwal(it)) return false;
      if (!query) return true;
      return [
        it.judul,
        it.subjudul,
        it.kepada,
        it.pembuka,
        it.penutup,
        it.tanggal,
        it.tempat,
        it.bawaan,
        it.pengunggah,
      ].some((v) => String(v || "").toLowerCase().includes(query));
    });

    res.sort((a, b) => {
      if (sort === "judul") {
        return String(a.judul || "").localeCompare(String(b.judul || ""), "id");
      }
      const ta = new Date(a.created_at || 0).getTime() || 0;
      const tb = new Date(b.created_at || 0).getTime() || 0;
      return sort === "lama" ? ta - tb : tb - ta;
    });
    return res;
  }, [allItems, q, jenis, sort]);

  const latestItem = allItems[0] || null;
  const scheduledItems = React.useMemo(
    () => allItems.filter((it) => Boolean(it.tanggal?.trim())).slice(0, 5),
    [allItems],
  );

  return (
    <div className="space-y-5">
      {singleId ? (
        /* ============ MODE SINGLE SHAREABLE (?id=) ============ */
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearchParams({})}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Semua Informasi</span>
            </Button>
            <Badge variant="yellow">
              <Share2 className="h-3 w-3" />
              Kartu Shareable
            </Badge>
          </div>

          {singleQuery.isLoading ? (
            <BroadcastDetailSkeleton />
          ) : !singleQuery.data ? (
            <Card>
              <CardContent className="p-8 text-center space-y-3">
                <p className="text-sm font-bold text-[var(--gray)]">
                  Informasi tidak ditemukan (mungkin sudah dihapus).
                </p>
                <Button variant="outline" onClick={() => setSearchParams({})}>
                  Kembali ke Daftar
                </Button>
              </CardContent>
            </Card>
          ) : (
            <OfficialBroadcastCard
              item={singleQuery.data}
              canEdit={canManageItem(singleQuery.data)}
              onEdit={() => openEdit(singleQuery.data!)}
              onDelete={() => setDeleteTarget(singleQuery.data!)}
            />
          )}
        </div>
      ) : (
        /* ============ MODE DAFTAR ============ */
        <>
          <OsisHero
            icon={Megaphone}
            iconTone="yellow"
            kicker="BROADCAST INTERNAL"
            title="Informasi & Pengumuman OSIS"
            subtitle="Pengumuman resmi pengurus — siap salin teks WA atau bagikan link kartu shareable."
          />

          <OsisFab
            actions={
              canManage
                ? [
                    {
                      id: "create-info",
                      label: "Buat Informasi",
                      icon: Plus,
                      primary: true,
                      onClick: openCreate,
                    },
                  ]
                : []
            }
          />

          {/* Top-Nav Integrated Search & Filter Drawer (disembunyikan saat mode ?id=) */}
          <OsisSearchBar
            value={q}
            onChange={setQ}
            placeholder="Cari judul, kepada, tempat, atau isi informasi..."
            filterTitle="Filter & Urutkan"
            activeFilterCount={(jenis !== "semua" ? 1 : 0) + (sort !== "baru" ? 1 : 0)}
            showReset={Boolean(q.trim() || jenis !== "semua" || sort !== "baru")}
            onReset={() => {
              setQ("");
              setJenis("semua");
              setSort("baru");
            }}
          >
            <div className="osis-sb-field full-row">
              <label>Jenis Pengumuman</label>
              <div className="osis-sb-pills">
                {(
                  [
                    ["semua", "Semua"],
                    ["jadwal", "Ada Jadwal"],
                    ["umum", "Umum"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`osis-sb-pill${jenis === val ? " on" : ""}`}
                    aria-pressed={jenis === val}
                    onClick={() => setJenis(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="osis-sb-field grow">
              <label htmlFor="infoFilterSort">Urutkan</label>
              <OsisDropdown
                id="infoFilterSort"
                size="sm"
                value={sort}
                onChange={(val) =>
                  setSort(val as "baru" | "lama" | "judul")
                }
                options={[
                  { value: "baru", label: "Terbaru" },
                  { value: "lama", label: "Terlama" },
                  { value: "judul", label: "Judul A–Z" },
                ]}
              />
            </div>
          </OsisSearchBar>

          <div className="osis-cols">
            {/* Kiri 70%: Daftar Pengumuman */}
            <section className="osis-main">
              {listQuery.isLoading ? (
                <CardGridSkeleton count={3} cols={1} mediaAspect="none" />
              ) : filtered.length === 0 ? (
                <Card>
                  <CardContent className="p-10 text-center space-y-2">
                    <Megaphone className="mx-auto h-10 w-10 text-[var(--gray)] opacity-60" />
                    <div className="text-base font-extrabold">
                      Belum ada informasi
                    </div>
                    <p className="text-xs font-semibold text-[var(--gray)]">
                      {q || jenis !== "semua"
                        ? "Tidak ada broadcast yang cocok dengan filter."
                        : "Buat pengumuman pertama agar pengurus mudah menyalin info."}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                filtered.map((it) => {
                  const scheduled = punyaJadwal(it);
                  const editable = canManageItem(it);
                  return (
                    <Card
                      key={it.id}
                      className="overflow-hidden"
                      {...bindContextMenu(() => ({
                        title: it.judul || "Informasi OSIS",
                        subtitle: it.kepada || fmtTerbitPendek(it.created_at),
                        badge: scheduled ? "Berjadwal" : "Info",
                        items: [
                          {
                            label: "Buka Pengumuman",
                            icon: BookOpen,
                            tone: "blue",
                            onSelect: () => setSearchParams({ id: String(it.id) }),
                          },
                          {
                            label: "Salin Teks Broadcast WA",
                            icon: Copy,
                            tone: "green",
                            onSelect: () =>
                              void copyText(
                                formatTeksWA(it),
                                "Teks broadcast WA tersalin!",
                              ),
                          },
                          {
                            label: "Salin Link",
                            icon: Link2,
                            onSelect: () =>
                              void copyText(linkUntuk(it.id), "Link tersalin!"),
                          },
                          { type: "separator" },
                          {
                            label: "Edit Informasi",
                            icon: Pencil,
                            tone: "yellow",
                            hidden: !editable,
                            onSelect: () => openEdit(it),
                          },
                          {
                            label: "Hapus Informasi",
                            icon: Trash2,
                            danger: true,
                            hidden: !editable,
                            onSelect: () => setDeleteTarget(it),
                          },
                        ],
                      }))}
                    >
                      <CardContent className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={scheduled ? "yellow" : "secondary"}>
                              {scheduled ? "Berjadwal" : "Pengumuman"}
                            </Badge>
                            {it.kepada && (
                              <Badge variant="outline">
                                <Users className="h-3 w-3" />
                                {it.kepada}
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs font-bold text-[var(--gray)]">
                            {fmtTerbitPendek(it.created_at)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSearchParams({ id: String(it.id) })}
                          className="block w-full text-left cursor-pointer group"
                        >
                          <h3 className="text-lg font-black group-hover:text-[var(--red)] transition-colors">
                            {it.judul}
                          </h3>
                          {it.subjudul && (
                            <p className="text-xs font-bold text-[var(--gray)]">
                              ({it.subjudul})
                            </p>
                          )}
                          {it.pembuka && (
                            <p className="mt-1.5 line-clamp-2 text-sm font-medium text-[var(--gray)]">
                              {it.pembuka}
                            </p>
                          )}
                        </button>

                        {scheduled && (
                          <div className="flex flex-wrap gap-2 text-xs font-bold">
                            {it.tanggal && (
                              <span className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1">
                                <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                                {it.tanggal}
                              </span>
                            )}
                            {it.jam && (
                              <span className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1">
                                <Clock className="h-3.5 w-3.5 text-pink-600" />
                                {it.jam}
                              </span>
                            )}
                            {it.tempat && (
                              <span className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1">
                                <MapPin className="h-3.5 w-3.5 text-[var(--green)]" />
                                {it.tempat}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--line)] pt-3">
                          <span className="text-[11px] font-bold text-[var(--gray)]">
                            {it.pengunggah ? `Oleh ${it.pengunggah}` : "OSIS TARPAN ONE"}
                          </span>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setSearchParams({ id: String(it.id) })
                              }
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>Buka</span>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void copyText(
                                  formatTeksWA(it),
                                  "Teks broadcast WA tersalin!",
                                )
                              }
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Teks WA</span>
                            </Button>
                            <Button
                              variant="outline"
                              size="icon-sm"
                              title="Salin Link"
                              onClick={() =>
                                void copyText(
                                  linkUntuk(it.id),
                                  "Link tersalin!",
                                )
                              }
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </Button>
                            {editable && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  title="Edit"
                                  onClick={() => openEdit(it)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  title="Hapus"
                                  className="text-[var(--red)]"
                                  onClick={() => setDeleteTarget(it)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </section>

            {/* Kanan 30%: Spotlight + Pengumuman Berjadwal */}
            <aside className="osis-side">
              <OsisPanel
                title="Broadcast Terbaru"
                icon={Megaphone}
                iconTone="red"
                variant="amber"
                action={
                  latestItem ? (
                    <Badge variant="yellow">
                      {fmtTerbitPendek(latestItem.created_at)}
                    </Badge>
                  ) : undefined
                }
              >
                  {latestItem ? (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        {latestItem.kepada && (
                          <div className="text-[11px] font-extrabold text-[var(--red)]">
                            {latestItem.kepada}
                          </div>
                        )}
                        <div className="text-base font-black leading-snug">
                          {latestItem.judul}
                        </div>
                        <p className="line-clamp-2 text-xs font-medium text-[var(--gray)]">
                          {[
                            latestItem.tanggal,
                            latestItem.jam,
                            latestItem.tempat,
                          ]
                            .filter(Boolean)
                            .join(" · ") ||
                            latestItem.pembuka ||
                            "Klik buka untuk membaca isi lengkap."}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          className="col-span-2"
                          onClick={() =>
                            setSearchParams({ id: String(latestItem.id) })
                          }
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Baca Kartu Lengkap</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void copyText(
                              linkUntuk(latestItem.id),
                              "Link tersalin!",
                            )
                          }
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>Link</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void copyText(
                              formatTeksWA(latestItem),
                              "Teks WA tersalin!",
                            )
                          }
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Teks WA</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[var(--gray)]">
                      Belum ada broadcast untuk disorot.
                    </p>
                  )}
              </OsisPanel>

              <OsisPanel
                title="Pengumuman Berjadwal"
                icon={CalendarCheck}
                iconTone="yellow"
                action={<Badge variant="secondary">{scheduledItems.length}</Badge>}
                contentClassName="space-y-2"
              >
                  {scheduledItems.length === 0 ? (
                    <p className="text-xs font-semibold text-[var(--gray)]">
                      Belum ada pengumuman bertanggal kegiatan.
                    </p>
                  ) : (
                    scheduledItems.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setSearchParams({ id: String(it.id) })}
                        className="flex w-full flex-col rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2 text-left shadow-[2px_2px_0_var(--sh)] transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
                      >
                        <span className="truncate text-xs font-black">
                          {it.judul}
                        </span>
                        <span className="truncate text-[11px] font-semibold text-[var(--gray)]">
                          {[it.tanggal, it.tempat].filter(Boolean).join(" · ")}
                        </span>
                      </button>
                    ))
                  )}
              </OsisPanel>
            </aside>
          </div>
        </>
      )}

      {/* Create / Edit Bottom Sheet with Live Preview */}
      <OsisSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        size="wide"
        title={editingItem ? "Ubah Informasi" : "Buat Informasi Baru"}
        subtitle="Isi detail pengumuman di kiri dan pantau pratinjau kartu secara langsung di kanan."
        icon={Megaphone}
        iconTone="yellow"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="informasi-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>{editingItem ? "Simpan Perubahan" : "Terbitkan"}</span>
            </Button>
          </>
        }
      >
        <form
          id="informasi-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.judul.trim()) {
              toast.error("Judul wajib diisi.");
              return;
            }
            saveMutation.mutate();
          }}
          className="space-y-5"
        >
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <div className="space-y-1.5">
                <Label htmlFor="inf-judul">Judul *</Label>
                <Input
                  id="inf-judul"
                  maxLength={80}
                  value={form.judul}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, judul: e.target.value }))
                  }
                  placeholder="cth. Kumpulan Rutin OSIS"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="inf-sub">Subjudul (opsional)</Label>
                  <Input
                    id="inf-sub"
                    maxLength={80}
                    value={form.subjudul}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, subjudul: e.target.value }))
                    }
                    placeholder="cth. Di dalam ruangan"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inf-kepada">Kepada</Label>
                  <Input
                    id="inf-kepada"
                    maxLength={200}
                    value={form.kepada}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, kepada: e.target.value }))
                    }
                    placeholder="cth. Seluruh pengurus OSIS"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="inf-tgl">Tanggal Kegiatan</Label>
                  <Input
                    id="inf-tgl"
                    maxLength={80}
                    value={form.tanggal}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, tanggal: e.target.value }))
                    }
                    placeholder="cth. Rabu, 23 Sept 2026"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inf-jam">Jam</Label>
                  <Input
                    id="inf-jam"
                    maxLength={80}
                    value={form.jam}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, jam: e.target.value }))
                    }
                    placeholder="cth. 15.00 WIB s.d Selesai"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="inf-tempat">Tempat</Label>
                  <Input
                    id="inf-tempat"
                    maxLength={200}
                    value={form.tempat}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, tempat: e.target.value }))
                    }
                    placeholder="cth. SMK Taruna Harapan 1"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inf-bawa">Persiapan / Bawaan</Label>
                  <Input
                    id="inf-bawa"
                    maxLength={200}
                    value={form.bawaan}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, bawaan: e.target.value }))
                    }
                    placeholder="cth. Buku catatan OSIS"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inf-pembuka">Pembuka</Label>
                <Textarea
                  id="inf-pembuka"
                  rows={3}
                  maxLength={2000}
                  value={form.pembuka}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, pembuka: e.target.value }))
                  }
                  placeholder="Selamat sore akang/teteh, izin menginformasikan..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inf-penutup">Penutup</Label>
                <Textarea
                  id="inf-penutup"
                  rows={2}
                  maxLength={2000}
                  value={form.penutup}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, penutup: e.target.value }))
                  }
                  placeholder="Dimohon hadir tepat waktu..."
                />
              </div>
            </div>

            <div className="space-y-2 lg:col-span-6">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--gray)]">
                Pratinjau Kartu Live
              </div>
              <OfficialBroadcastCard item={form} preview />
            </div>
          </div>
        </form>
      </OsisSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Informasi?"
        description={`Yakin hapus "${deleteTarget?.judul || "informasi ini"}"? Link share-nya juga tidak akan bisa dibuka lagi.`}
        confirmLabel="Ya, Hapus"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
