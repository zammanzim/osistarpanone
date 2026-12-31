import * as React from "react";
import { ArrowUpRight, Maximize2, Trophy } from "lucide-react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buatPrestasi,
  getMediaCaption,
  getMediaPath,
  getPrestasi,
  hapusPrestasi,
  isVideoFile,
  isVideoOk,
  updatePrestasi,
  type PrestasiRow,
} from "@/api/home";
import { LightboxModal, type LightboxSlide } from "@/components/LightboxModal";
import { MediaThumb } from "@/components/MediaThumb";
import { useAuth } from "@/contexts/AuthContext";
import { EditableText } from "@/contexts/SiteEditContext";
import { extDariFile, getFoto, hapusMediaR2, isVideoPath, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 12;

function getPrestasiCaption(item: PrestasiRow): string {
  const first = Array.isArray(item.fotos) ? item.fotos[0] : undefined;
  const c = getMediaCaption(first);
  return c || item.caption || "";
}

export function PrestasiSection() {
  const { user, isOsis, bisa, butuh } = useAuth();
  const queryClient = useQueryClient();
  const bolehEdit = isOsis && bisa("prestasi");

  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [tagInput, setTagInput] = React.useState("");
  const [captionInput, setCaptionInput] = React.useState("");
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [dragOver, setDragOver] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery<PrestasiRow[]>({
    queryKey: ["prestasi"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getPrestasi(PER_PAGE, Number(pageParam)),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < PER_PAGE) return undefined;
      return allPages.reduce((sum, p) => sum + p.length, 0);
    },
    staleTime: 2 * 60_000,
  });

  const items = React.useMemo(() => {
    const seen = new Set<number>();
    const flat: PrestasiRow[] = [];
    for (const page of query.data?.pages || []) {
      for (const row of page) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          flat.push(row);
        }
      }
    }
    return flat;
  }, [query.data]);

  // Infinite scroll sentinel
  React.useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !query.hasNextPage || query.isFetchingNextPage) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((en) => en.isIntersecting)) {
          void query.fetchNextPage();
        }
      },
      { rootMargin: "240px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [query.hasNextPage, query.isFetchingNextPage, query.fetchNextPage]);

  // Cleanup preview blob URL
  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleUpdateTag = async (item: PrestasiRow, nextTag: string) => {
    if (!user?.id || !bolehEdit) return;
    const trimmed = nextTag.trim();
    if (!trimmed) {
      toast.error("Tag gak boleh kosong");
      return;
    }
    if (trimmed === (item.tag || "")) return;
    try {
      await updatePrestasi(
        user.id,
        item.id,
        trimmed,
        getPrestasiCaption(item),
        item.fotos,
        item.display_order ?? 99,
      );
      await queryClient.invalidateQueries({ queryKey: ["prestasi"] });
      toast.success("Tag prestasi tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan prestasi");
    }
  };

  const handleUpdateCaption = async (item: PrestasiRow, nextCaption: string) => {
    if (!user?.id || !bolehEdit) return;
    const fotos = Array.isArray(item.fotos) ? [...item.fotos] : [];
    if (fotos[0]) {
      const p = getMediaPath(fotos[0]);
      fotos[0] = { path: p, caption: nextCaption };
    }
    try {
      await updatePrestasi(
        user.id,
        item.id,
        item.tag || "",
        nextCaption,
        fotos,
        item.display_order ?? 99,
      );
      await queryClient.invalidateQueries({ queryKey: ["prestasi"] });
      toast.success("Caption prestasi tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan caption");
    }
  };

  const handleDelete = async (item: PrestasiRow) => {
    if (!user?.id || !butuh("prestasi")) return;
    if (!window.confirm("Hapus prestasi ini? Fotonya ikut terhapus.")) return;
    try {
      await hapusPrestasi(user.id, item.id);
      for (const f of item.fotos || []) {
        const p = getMediaPath(f);
        if (p) void hapusMediaR2(p).catch(() => {});
      }
      await queryClient.invalidateQueries({ queryKey: ["prestasi"] });
      toast.success("Prestasi dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus prestasi");
    }
  };

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    const okImg = Boolean(file.type && file.type.startsWith("image/"));
    const okVid = isVideoOk(file);
    if (!okImg && !okVid) {
      toast.error("File harus foto atau video (MP4/WEBM/MOV)");
      return;
    }
    if (okVid && file.size > 100 * 1024 * 1024) {
      toast.error("Video max 100MB biar ringan dibuka HP");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const closeForm = () => {
    setFormOpen(false);
    setTagInput("");
    setCaptionInput("");
    setPendingFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
    setDragOver(false);
    setSaving(false);
  };

  const handleSimpanForm = async () => {
    if (!user?.id || !butuh("prestasi")) return;
    if (!pendingFile) {
      toast.error("Pilih foto/video dulu");
      return;
    }
    setSaving(true);
    try {
      const isVid = isVideoFile(pendingFile);
      const ext = extDariFile(pendingFile, isVid ? "mp4" : "jpg");
      const path = `prestasi/prestasi-${user.id}-${Date.now()}.${ext}`;
      await uploadMediaR2(pendingFile, path);
      const minOrder = items.length
        ? Math.min(...items.map((p) => (Number.isFinite(Number(p.display_order)) ? Number(p.display_order) : 99)))
        : 99;
      await buatPrestasi(
        user.id,
        tagInput.trim(),
        captionInput.trim(),
        [{ path, caption: captionInput.trim() }],
        minOrder - 1,
      );
      await queryClient.invalidateQueries({ queryKey: ["prestasi"] });
      toast.success("Prestasi ditambah!");
      closeForm();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan prestasi");
      setSaving(false);
    }
  };

  const slides = React.useMemo<LightboxSlide[]>(() => {
    const out: LightboxSlide[] = [];
    for (const item of items) {
      const cover = getMediaPath(item.fotos?.[0]);
      if (!cover) continue;
      out.push({
        src: cover,
        judul: item.tag || "Prestasi",
        caption: getPrestasiCaption(item),
        oleh: item.pengunggah || "",
        onCaptionSave: bolehEdit
          ? (nextCaption: string) => handleUpdateCaption(item, nextCaption)
          : undefined,
      });
    }
    return out;
  }, [items, bolehEdit]);

  const current = items.find((item) => item.id === selectedId) ?? items[0];
  const cover = getMediaPath(current?.fotos?.[0]);
  const openLightboxForItem = (itemId: number) => {
    const validItems = items.filter((p) => Boolean(getMediaPath(p.fotos?.[0])));
    const idx = validItems.findIndex((p) => p.id === itemId);
    if (idx >= 0) setLightboxIdx(idx);
  };

  return (
    <section className="prestasi">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag" style={{ color: "var(--yellow)" }}>
              Pencapaian
            </div>
            <h2 className="sec-title">
              Prestasi <span className="red">OSIS</span>
            </h2>
          </div>
          {bolehEdit && (
            <button
              type="button"
              className="btn btn-red"
              id="btnTambahPrestasi"
              onClick={() => setFormOpen(true)}
            >
              <i className="fa-solid fa-plus" /> Tambah
            </button>
          )}
        </div>

        <div className={`prestasi-grid${bolehEdit ? " mode-osis" : ""}`} id="prestasiGrid">
          {query.isLoading && items.length === 0 ? (
            <div className="loading-block" style={{ gridColumn: "1 / -1" }}>
              <div className="spinner" />
              Memuat prestasi...
            </div>
          ) : query.isError && items.length === 0 ? (
            <div className="pesan-empty" style={{ gridColumn: "1 / -1", color: "#fff" }}>
              <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat prestasi.
              <br />
              <br />
              <button
                type="button"
                className="btn btn-red btn-sm"
                onClick={() => void query.refetch()}
              >
                <i className="fa-solid fa-rotate-right" /> Coba Lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="pesan-empty" style={{ gridColumn: "1 / -1", color: "#fff" }}>
              <i className="fa-solid fa-trophy" /> Belum ada prestasi.
            </div>
          ) : (
            <>
              <div className="prestasi-card" key={current.id} data-prestasi-id={current.id}>
                <button
                  className="award-open"
                  type="button"
                  disabled={!cover}
                  aria-label={`Perbesar ${current.tag || "prestasi"}`}
                  onClick={() => openLightboxForItem(current.id)}
                >
                  <MediaThumb path={cover} alt={getPrestasiCaption(current) || current.tag || "Prestasi"} />
                  {cover && !isVideoPath(cover) && (
                    <>
                      <img
                        className="award-photo"
                        src={getFoto(cover)}
                        loading="lazy"
                        decoding="async"
                        alt=""
                        onLoad={(e) => e.currentTarget.classList.add("loaded")}
                      />
                      <Maximize2 aria-hidden="true" />
                    </>
                  )}
                </button>
                {bolehEdit && (
                  <>
                    <span
                      className="prestasi-tag"
                      contentEditable
                      suppressContentEditableWarning
                      spellCheck={false}
                      onBlur={(e) => void handleUpdateTag(current, e.currentTarget.textContent || "")}
                    >
                      {current.tag || "Tag"}
                    </span>
                    <button type="button" className="foto-del-btn" title="Hapus foto" onClick={() => void handleDelete(current)}>
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </>
                )}
              </div>
              <div className="award-list" role="group" aria-label="Pilih prestasi">
                {items.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    aria-pressed={current.id === item.id}
                    onClick={() => current.id === item.id ? openLightboxForItem(item.id) : setSelectedId(item.id)}
                  >
                    <span className="award-thumb">
                      <MediaThumb path={getMediaPath(item.fotos?.[0])} alt="" className="mini" />
                    </span>
                    <span>{item.tag || getPrestasiCaption(item) || "Prestasi OSIS"}</span>
                    <ArrowUpRight aria-hidden="true" size={21} />
                  </button>
                ))}
                {query.hasNextPage && <div ref={sentinelRef} aria-hidden="true" style={{ height: 2 }} />}
              </div>
            </>
          )}

          {query.hasNextPage && (
            <div style={{ gridColumn: "1 / -1", textAlign: "center" }}>
              <button
                type="button"
                id="prestasiLagi"
                className="btn btn-white btn-sm"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" /> Memuat...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-rotate-right" /> Muat lagi
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="prestasi-banner">
          <Trophy aria-hidden="true" className="medal" />
          <div>
            <EditableText
              as="h4"
              editKey="prestasi_banner_title"
              fallback="Generasi Emas Penuh Aksi"
            />
            <EditableText
              as="p"
              editKey="prestasi_banner_desc"
              fallback="OSIS Taruna Harapan 1 Cipatat meraih penghargaan tingkat kabupaten."
            />
          </div>
        </div>
      </div>

      {/* Modal Tambah Prestasi */}
      {formOpen && (
        <div
          id="prestasiFormOverlay"
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeForm();
          }}
        >
          <div className="prestasi-form-box">
            <div className="form-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <i className="fa-solid fa-plus" /> Tambah Prestasi
              </span>
              <button type="button" className="icon-btn" title="Tutup" onClick={closeForm}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div
              className={`prestasi-drop${pendingFile ? " has-file" : ""}${dragOver ? " dragover" : ""}`}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragOver(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                pickFile(e.dataTransfer.files?.[0]);
              }}
            >
              {!pendingFile ? (
                <div className="prestasi-drop-inner">
                  <i className="fa-solid fa-cloud-arrow-up" />
                  <span>Klik atau drag foto/video ke sini</span>
                  <small>JPG/PNG/MP4 (foto otomatis compress)</small>
                </div>
              ) : isVideoFile(pendingFile) ? (
                <video
                  src={previewUrl}
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }}
                  muted
                  playsInline
                  loop
                  preload="metadata"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Preview"
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }}
                />
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              style={{ display: "none" }}
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            <div className="field" style={{ marginTop: 12 }}>
              <label>Tag kecil (judul kecil)</label>
              <input
                type="text"
                className="admin-input"
                placeholder="cth: Paskibra"
                maxLength={40}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Deskripsi (muncul di popup caption)</label>
              <textarea
                className="admin-input admin-textarea"
                placeholder="Deskripsi caption..."
                maxLength={200}
                rows={3}
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
              />
            </div>

            <div className="form-actions-row" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-white" onClick={closeForm}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn-red"
                disabled={saving}
                onClick={() => void handleSimpanForm()}
              >
                {saving ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" /> Simpan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightboxIdx !== null && slides.length > 0 && (
        <LightboxModal
          slides={slides}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </section>
  );
}
