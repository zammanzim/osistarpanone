import * as React from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buatKegiatan,
  getKegiatan,
  getMediaCaption,
  getMediaPath,
  hapusKegiatan,
  isVideoFile,
  pilahMediaFiles,
  updateKegiatan,
  type KegiatanRow,
} from "@/api/home";
import { LightboxModal, type LightboxSlide } from "@/components/LightboxModal";
import { MediaThumb } from "@/components/MediaThumb";
import { useAuth } from "@/contexts/AuthContext";
import { extDariFile, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 12;

interface DraftFilePreview {
  file: File;
  url: string;
  isVideo: boolean;
}

interface KegiatanDraft {
  judul: string;
  deskripsi: string;
  badge: string;
  files: DraftFilePreview[];
}

export function KegiatanSection() {
  const { user, isOsis, bisa, butuh } = useAuth();
  const queryClient = useQueryClient();
  const bolehEdit = isOsis && bisa("kegiatan");

  const [draft, setDraft] = React.useState<KegiatanDraft | null>(null);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const draftBlockRef = React.useRef<HTMLDivElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery<KegiatanRow[]>({
    queryKey: ["kegiatan"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getKegiatan(PER_PAGE, Number(pageParam)),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < PER_PAGE) return undefined;
      return allPages.reduce((sum, p) => sum + p.length, 0);
    },
    staleTime: 2 * 60_000,
  });

  const items = React.useMemo(() => {
    const seen = new Set<number>();
    const flat: KegiatanRow[] = [];
    for (const page of query.data?.pages || []) {
      for (const row of page) {
        if (!Array.isArray(row.fotos) || row.fotos.length === 0) continue;
        if (!seen.has(row.id)) {
          seen.add(row.id);
          flat.push(row);
        }
      }
    }
    return flat.sort((a, b) => {
      const oa = Number.isFinite(Number(a.display_order)) ? Number(a.display_order) : 99;
      const ob = Number.isFinite(Number(b.display_order)) ? Number(b.display_order) : 99;
      if (oa !== ob) return oa - ob;
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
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

  // Cleanup draft blob URLs on unmount
  const draftRef = React.useRef(draft);
  draftRef.current = draft;
  React.useEffect(() => {
    return () => {
      for (const f of draftRef.current?.files || []) {
        URL.revokeObjectURL(f.url);
      }
    };
  }, []);

  const openDraft = () => {
    if (!butuh("kegiatan")) return;
    if (draft) {
      draftBlockRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setDraft({ judul: "", deskripsi: "", badge: "", files: [] });
    requestAnimationFrame(() => {
      draftBlockRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const discardDraft = () => {
    for (const f of draft?.files || []) {
      URL.revokeObjectURL(f.url);
    }
    setDraft(null);
    setSavingDraft(false);
  };

  const addDraftFiles = (files: File[]) => {
    if (!draft) return;
    const { valid, tolakTipe, tolakBesar } = pilahMediaFiles(files);
    if (tolakTipe > 0) toast.error(`${tolakTipe} file bukan foto/video, dilewati`);
    if (tolakBesar > 0) toast.error(`${tolakBesar} video >100MB, dilewati`);
    if (!valid.length) {
      if (!files.length || (!tolakTipe && !tolakBesar)) {
        toast.error("File harus foto atau video");
      }
      return;
    }
    const nextPreviews: DraftFilePreview[] = valid.map((f) => ({
      file: f,
      url: URL.createObjectURL(f),
      isVideo: isVideoFile(f),
    }));
    setDraft((prev) => (prev ? { ...prev, files: [...prev.files, ...nextPreviews] } : prev));
  };

  const handleSimpanDraft = async () => {
    if (!user?.id || !butuh("kegiatan") || !draft) return;
    const judul = draft.judul.trim();
    if (!judul) {
      toast.error("Judul wajib diisi");
      return;
    }
    if (draft.files.length === 0) {
      toast.error("Tambah minimal 1 foto/video");
      return;
    }
    setSavingDraft(true);
    try {
      const paths: Array<{ path: string; caption: string }> = [];
      for (let i = 0; i < draft.files.length; i++) {
        const f = draft.files[i].file;
        const ext = extDariFile(f, draft.files[i].isVideo ? "mp4" : "jpg");
        const path = `kegiatan/kegiatan-${user.id}-${Date.now()}-${i}.${ext}`;
        await uploadMediaR2(f, path);
        paths.push({ path, caption: "" });
      }
      const minOrder = items.length
        ? Math.min(...items.map((k) => (Number.isFinite(Number(k.display_order)) ? Number(k.display_order) : 99)))
        : 99;
      await buatKegiatan(
        user.id,
        judul,
        draft.deskripsi.trim(),
        draft.badge.trim().slice(0, 12),
        paths,
        minOrder - 1,
      );
      toast.success("Kegiatan ditambah!");
      discardDraft();
      await queryClient.invalidateQueries({ queryKey: ["kegiatan"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan kegiatan");
      setSavingDraft(false);
    }
  };

  const handleUpdateText = async (
    item: KegiatanRow,
    field: "judul" | "deskripsi" | "badge",
    rawVal: string,
  ) => {
    if (!user?.id || !bolehEdit) return;
    let value = rawVal.trim();
    if (field === "badge" && value.length > 12) value = value.slice(0, 12);
    if (field === "judul" && !value) {
      toast.error("Judul gak boleh kosong");
      return;
    }
    if (value === String(item[field] || "").trim()) return;
    try {
      await updateKegiatan(
        user.id,
        item.id,
        field === "judul" ? value : item.judul,
        field === "deskripsi" ? value : item.deskripsi || "",
        field === "badge" ? value : item.badge || "",
        item.fotos,
        item.display_order ?? 99,
      );
      await queryClient.invalidateQueries({ queryKey: ["kegiatan"] });
      toast.success("Kegiatan tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan kegiatan");
    }
  };

  const handleUpdateFotoCaption = async (
    item: KegiatanRow,
    fotoIdx: number,
    caption: string,
  ) => {
    if (!user?.id || !bolehEdit) return;
    const nextFotos = item.fotos.map((f, i) =>
      i === fotoIdx ? { path: getMediaPath(f), caption } : f,
    );
    try {
      await updateKegiatan(
        user.id,
        item.id,
        item.judul,
        item.deskripsi || "",
        item.badge || "",
        nextFotos,
        item.display_order ?? 99,
      );
      await queryClient.invalidateQueries({ queryKey: ["kegiatan"] });
      toast.success("Caption kegiatan tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan caption");
    }
  };

  const handleDeleteBlock = async (item: KegiatanRow) => {
    if (!user?.id || !butuh("kegiatan")) return;
    if (!window.confirm("Hapus kegiatan ini? Fotonya ikut terhapus.")) return;
    try {
      await hapusKegiatan(user.id, item.id);
      for (const f of item.fotos || []) {
        const p = getMediaPath(f);
        if (p) void hapusMediaR2(p).catch(() => {});
      }
      await queryClient.invalidateQueries({ queryKey: ["kegiatan"] });
      toast.success("Kegiatan dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus kegiatan");
    }
  };

  const handleDeleteFoto = async (item: KegiatanRow, fotoIdx: number) => {
    if (!user?.id || !butuh("kegiatan")) return;
    const isLast = item.fotos.length === 1;
    const msg = isLast
      ? "Ini foto terakhir. Kegiatan akan otomatis terhapus. Lanjutkan?"
      : "Hapus foto ini?";
    if (!window.confirm(msg)) return;
    const removedPath = getMediaPath(item.fotos[fotoIdx]);
    try {
      const nextFotos = item.fotos.filter((_, i) => i !== fotoIdx);
      if (nextFotos.length === 0) {
        await hapusKegiatan(user.id, item.id);
        toast.success("Kegiatan terhapus (tidak ada foto)");
      } else {
        await updateKegiatan(
          user.id,
          item.id,
          item.judul,
          item.deskripsi || "",
          item.badge || "",
          nextFotos,
          item.display_order ?? 99,
        );
        toast.success("Foto dihapus");
      }
      if (removedPath) void hapusMediaR2(removedPath).catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ["kegiatan"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus foto");
    }
  };

  // Flat gallery across all loaded kegiatan blocks (matches kegiatan.js)
  const flatSlides = React.useMemo(() => {
    const out: Array<LightboxSlide & { kegiatanId: number; fotoIdx: number }> = [];
    for (const k of items) {
      for (let i = 0; i < (k.fotos || []).length; i++) {
        const p = getMediaPath(k.fotos[i]);
        if (!p) continue;
        out.push({
          kegiatanId: k.id,
          fotoIdx: i,
          src: p,
          judul: k.judul || "Kegiatan",
          caption: getMediaCaption(k.fotos[i]),
          oleh: k.pengunggah || "",
          onCaptionSave: bolehEdit
            ? (nextCaption: string) => handleUpdateFotoCaption(k, i, nextCaption)
            : undefined,
        });
      }
    }
    return out;
  }, [items, bolehEdit]);

  const openLightbox = (kegiatanId: number, fotoIdx: number) => {
    const idx = flatSlides.findIndex(
      (s) => s.kegiatanId === kegiatanId && s.fotoIdx === fotoIdx,
    );
    if (idx >= 0) setLightboxIdx(idx);
  };

  return (
    <section className="kegiatan wrap">
      <div className="sec-head">
        <div>
          <div className="sec-tag">Kilas Balik</div>
          <h2 className="sec-title">
            Dokumentasi <span className="red">Kegiatan</span>
          </h2>
        </div>
        {bolehEdit && (
          <button
            type="button"
            className="btn btn-red"
            id="btnTambahKegiatan"
            onClick={openDraft}
          >
            <i className="fa-solid fa-plus" /> Tambah
          </button>
        )}
      </div>

      <div className={`bento-stack${bolehEdit ? " mode-osis" : ""}`} id="kegiatanGrid">
        {/* Inline Draft */}
        {draft && (
          <div className="bento-block draft" ref={draftBlockRef}>
            <div className="bento-meta">
              <h4
                className="draft-judul"
                contentEditable
                suppressContentEditableWarning
                spellCheck={false}
                data-ph="Judul Kegiatan"
                onInput={(e) => {
                  const val = e.currentTarget.textContent || "";
                  setDraft((prev) => (prev ? { ...prev, judul: val } : prev));
                }}
              />
              <p
                className="draft-desk"
                contentEditable
                suppressContentEditableWarning
                spellCheck={false}
                data-ph="Sub judul / deskripsi singkat..."
                onInput={(e) => {
                  const val = e.currentTarget.textContent || "";
                  setDraft((prev) => (prev ? { ...prev, deskripsi: val } : prev));
                }}
              />
              <input
                type="text"
                className="admin-input draft-badge"
                placeholder="Badge (cth: MAKRAB)"
                maxLength={12}
                value={draft.badge}
                onChange={(e) =>
                  setDraft((prev) => (prev ? { ...prev, badge: e.target.value } : prev))
                }
              />
              <div className="gal-actions">
                <button
                  type="button"
                  className="icon-btn gal-save"
                  title="Simpan kegiatan"
                  disabled={savingDraft}
                  onClick={() => void handleSimpanDraft()}
                >
                  <i className={savingDraft ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-check"} />
                </button>
                <button
                  type="button"
                  className="icon-btn gal-del"
                  title="Buang draft"
                  disabled={savingDraft}
                  onClick={discardDraft}
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
            </div>

            <div className="bento-grid">
              {draft.files.map((fp, idx) => (
                <div
                  key={`${fp.url}-${idx}`}
                  className={`item media-muat sudah-muat${fp.isVideo ? " is-video" : ""}`}
                >
                  {fp.isVideo ? (
                    <>
                      <video src={fp.url} muted playsInline preload="metadata" />
                      <span className="vid-play" aria-hidden="true">
                        <i className="fa-solid fa-play" />
                      </span>
                    </>
                  ) : (
                    <img src={fp.url} alt="" />
                  )}
                </div>
              ))}
              <div
                className={`up-slot${dragOver ? " dragover" : ""}`}
                title="Tambah foto/video (bisa banyak sekaligus)"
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
                  addDraftFiles(Array.from(e.dataTransfer.files || []));
                }}
              >
                <i className="fa-solid fa-plus" />
              </div>
            </div>
          </div>
        )}

        {query.isLoading && items.length === 0 ? (
          <div className="loading-block">
            <div className="spinner" />
            Memuat kegiatan...
          </div>
        ) : query.isError && items.length === 0 ? (
          <div className="pesan-empty">
            <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat kegiatan.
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
        ) : items.length === 0 && !draft ? (
          <div className="pesan-empty">
            <i className="fa-solid fa-images" /> Belum ada kegiatan.
          </div>
        ) : (
          items.map((item) => (
            <article className="bento-block album" key={item.id} data-kegiatan-id={item.id}>
              <div className="bento-meta">
                <div className="album-heading">
                  <h3
                    contentEditable={bolehEdit}
                    suppressContentEditableWarning
                    spellCheck={false}
                    data-ph="Judul Kegiatan"
                    onBlur={(e) => {
                      if (bolehEdit) {
                        void handleUpdateText(item, "judul", e.currentTarget.textContent || "");
                      }
                    }}
                  >
                    {item.judul}
                  </h3>
                  {(item.badge || bolehEdit) && (
                    <span
                      className="bento-badge"
                      contentEditable={bolehEdit}
                      suppressContentEditableWarning
                      spellCheck={false}
                      data-ph="BADGE"
                      onBlur={(e) => {
                        if (bolehEdit) {
                          void handleUpdateText(item, "badge", e.currentTarget.textContent || "");
                        }
                      }}
                    >
                      {item.badge || ""}
                    </span>
                  )}
                </div>
                {(item.deskripsi || bolehEdit) && (
                  <p
                    contentEditable={bolehEdit}
                    suppressContentEditableWarning
                    spellCheck={false}
                    data-ph="Sub judul / deskripsi singkat..."
                    onBlur={(e) => {
                      if (bolehEdit) {
                        void handleUpdateText(item, "deskripsi", e.currentTarget.textContent || "");
                      }
                    }}
                  >
                    {item.deskripsi || ""}
                  </p>
                )}
                {item.pengunggah ? (
                  <div>
                    <span className="oleh-label">&middot; oleh {item.pengunggah}</span>
                  </div>
                ) : null}
                {bolehEdit && (
                  <button
                    type="button"
                    className="icon-btn gal-del"
                    title="Hapus"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteBlock(item);
                    }}
                  >
                    <i className="fa-solid fa-trash-can" />
                  </button>
                )}
              </div>

              <div className="bento-grid">
                {item.fotos.slice(0, bolehEdit ? undefined : 4).map((f, idx) => {
                  const path = getMediaPath(f);
                  return (
                    <div
                      key={`${item.id}-${idx}-${path}`}
                      className="item"
                      data-foto-idx={idx}
                    >
                      <button
                        type="button"
                        className="album-open"
                        aria-label={`Buka ${item.judul}, media ${idx + 1} dari ${item.fotos.length}`}
                        onClick={() => openLightbox(item.id, idx)}
                      >
                        <MediaThumb path={path} alt={getMediaCaption(f) || item.judul} className="mini" />
                        {!bolehEdit && idx === 3 && item.fotos.length > 4 && (
                          <span className="album-more">+{item.fotos.length - 4}</span>
                        )}
                      </button>
                      {bolehEdit && (
                        <button
                          type="button"
                          className="foto-del-btn"
                          title="Hapus foto/video"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteFoto(item, idx);
                          }}
                        >
                          <i className="fa-solid fa-trash-can" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          ))
        )}

        <div ref={sentinelRef} id="kegiatanSentinel" aria-hidden="true" style={{ height: 2 }} />
        {query.hasNextPage && (
          <div style={{ textAlign: "center", margin: "6px 0 2px" }}>
            <button
              type="button"
              id="kegiatanLagi"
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

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          addDraftFiles(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />

      {lightboxIdx !== null && flatSlides.length > 0 && (
        <LightboxModal
          slides={flatSlides}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </section>
  );
}
