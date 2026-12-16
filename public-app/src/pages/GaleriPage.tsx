import * as React from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buatGallery,
  galeriUpdateFotos,
  galeriUpdateMeta,
  getGallery,
  hapusGallery,
  type GalleryRow,
} from "@/api/galeri-arsip";
import { isVideoFile, pilahMediaFiles } from "@/api/home";
import { LightboxModal, type LightboxSlide } from "@/components/LightboxModal";
import { MediaThumb } from "@/components/MediaThumb";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { extDariFile, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 12;
const BATAS_PREVIEW_DRAFT = 24;

interface DraftFileItem {
  file: File;
  url: string;
  isVideo: boolean;
}

interface GaleriDraft {
  judul: string;
  deskripsi: string;
  files: DraftFileItem[];
}

export default function GaleriPage() {
  const { user, isOsis, bisa, butuh } = useAuth();
  const { editMode } = useSiteEdit();
  const queryClient = useQueryClient();

  const boleh = isOsis && bisa("galeri");
  const isEditText = editMode && boleh;

  const [draft, setDraft] = React.useState<GaleriDraft | null>(null);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [lightboxState, setLightboxState] = React.useState<{
    item: GalleryRow;
    index: number;
  } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const draftBlockRef = React.useRef<HTMLDivElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery<GalleryRow[]>({
    queryKey: ["gallery"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getGallery(PER_PAGE, Number(pageParam)),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < PER_PAGE) return undefined;
      return allPages.reduce((sum, p) => sum + p.length, 0);
    },
    staleTime: 2 * 60_000,
  });

  const items = React.useMemo(() => {
    const seen = new Set<number>();
    const out: GalleryRow[] = [];
    for (const page of query.data?.pages || []) {
      for (const row of page) {
        if (!Array.isArray(row.fotos) || row.fotos.length === 0) continue;
        if (!seen.has(row.id)) {
          seen.add(row.id);
          out.push(row);
        }
      }
    }
    return out;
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

  // Cleanup preview blob URLs on unmount
  const draftRef = React.useRef(draft);
  draftRef.current = draft;
  React.useEffect(() => {
    return () => {
      for (const f of draftRef.current?.files || []) {
        URL.revokeObjectURL(f.url);
      }
    };
  }, []);

  const buatDraft = () => {
    if (!butuh("galeri")) return;
    if (draft) {
      draftBlockRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setDraft({ judul: "", deskripsi: "", files: [] });
    requestAnimationFrame(() => {
      draftBlockRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const buangDraft = () => {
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
    const next: DraftFileItem[] = valid.map((f) => ({
      file: f,
      url: URL.createObjectURL(f),
      isVideo: isVideoFile(f),
    }));
    setDraft((prev) => {
      if (!prev) return prev;
      const merged = [...prev.files, ...next];
      if (merged.length > BATAS_PREVIEW_DRAFT) {
        toast.info(
          `Preview dibatasi ${BATAS_PREVIEW_DRAFT} biar ringan, ${merged.length} tetap ke-upload semua`,
        );
      }
      return { ...prev, files: merged };
    });
  };

  const handleSimpanDraft = async () => {
    if (!user?.id || !butuh("galeri") || !draft) return;
    const judul = draft.judul.trim();
    if (!judul) {
      toast.error("Judul kegiatan diisi dulu yaa!");
      return;
    }
    if (draft.files.length === 0) {
      toast.error("Tambah minimal 1 foto/video dulu!");
      return;
    }
    setSavingDraft(true);
    try {
      const paths: string[] = [];
      for (let i = 0; i < draft.files.length; i++) {
        const f = draft.files[i].file;
        const ext = extDariFile(f, draft.files[i].isVideo ? "mp4" : "jpg");
        const path = `gallery/galeri-${user.id}-${Date.now()}-${i}.${ext}`;
        await uploadMediaR2(f, path);
        paths.push(path);
      }
      await buatGallery(user.id, judul, draft.deskripsi.trim(), paths);
      toast.success("Kegiatan berhasil dipublish!");
      buangDraft();
      await queryClient.invalidateQueries({ queryKey: ["gallery"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("-1") || msg === "ERR_NO_AUTH") {
        toast.error("Cuma akun OSIS yang bisa nambah galeri.");
      } else {
        toast.error("Gagal upload. Cek koneksi ya!");
      }
      setSavingDraft(false);
    }
  };

  const handleUpdateText = async (
    item: GalleryRow,
    field: "judul" | "deskripsi",
    raw: string,
  ) => {
    if (!user?.id || !boleh) return;
    const val = raw.trim();
    if (field === "judul" && !val) {
      toast.error("Judul gak boleh kosong");
      return;
    }
    if (val === String(item[field] || "").trim()) return;
    try {
      await galeriUpdateMeta(
        user.id,
        item.id,
        field === "judul" ? val : item.judul,
        field === "deskripsi" ? val : item.deskripsi || "",
      );
      await queryClient.invalidateQueries({ queryKey: ["gallery"] });
      toast.success(field === "deskripsi" ? "Deskripsi galeri tersimpan" : "Galeri tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan galeri");
    }
  };

  const handleHapus = async (item: GalleryRow) => {
    if (!user?.id || !butuh("galeri")) return;
    if (!window.confirm("Yakin hapus kegiatan ini? Fotonya ikut terhapus.")) return;
    try {
      await hapusGallery(user.id, item.id);
      for (const path of item.fotos || []) {
        if (path) void hapusMediaR2(path).catch(() => {});
      }
      await queryClient.invalidateQueries({ queryKey: ["gallery"] });
      toast.success("Kegiatan dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus galeri");
    }
  };

  const handleHapusFoto = async (item: GalleryRow, fotoIdx: number) => {
    if (!user?.id || !butuh("galeri")) return;
    const path = item.fotos[fotoIdx];
    const isLast = item.fotos.length === 1;
    const ok = window.confirm(
      isLast
        ? "Ini foto terakhir. Galeri akan otomatis terhapus. Lanjutkan?"
        : "Hapus foto ini?",
    );
    if (!ok) return;
    try {
      const nextFotos = item.fotos.filter((_, i) => i !== fotoIdx);
      if (nextFotos.length === 0) {
        await hapusGallery(user.id, item.id);
        toast.success("Galeri terhapus (tidak ada foto)");
      } else {
        await galeriUpdateFotos(user.id, item.id, nextFotos);
        toast.success("Foto dihapus");
      }
      if (path) void hapusMediaR2(path).catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ["gallery"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus foto");
    }
  };

  const activeLightboxSlides = React.useMemo<LightboxSlide[]>(() => {
    if (!lightboxState) return [];
    const { item } = lightboxState;
    return (item.fotos || []).map((path) => ({
      src: path,
      judul: item.judul || "Galeri",
      caption: item.deskripsi || "",
      oleh: item.pengunggah || "",
      onCaptionSave: boleh
        ? (nextDesk: string) => handleUpdateText(item, "deskripsi", nextDesk)
        : undefined,
    }));
  }, [lightboxState, boleh]);

  return (
    <section className="view active" data-view="galeri">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Galeri</div>
            <h2 className="sec-title">
              Dokumentasi <span className="red">Kegiatan</span>
            </h2>
            <p className="sec-sub">
              Momen-momen seru perjalanan OSIS Tarpan One, terekam abadi di sini.
            </p>
          </div>
        </div>

        <div className={`bento-stack${boleh ? " mode-osis" : ""}`} id="galGrid">
          {/* Inline draft block */}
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
                    const v = e.currentTarget.textContent || "";
                    setDraft((prev) => (prev ? { ...prev, judul: v } : prev));
                  }}
                />
                <p
                  className="draft-desk"
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck={false}
                  data-ph="Sub judul / deskripsi singkat..."
                  onInput={(e) => {
                    const v = e.currentTarget.textContent || "";
                    setDraft((prev) => (prev ? { ...prev, deskripsi: v } : prev));
                  }}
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
                    onClick={buangDraft}
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              </div>

              <div className="bento-grid">
                {draft.files.slice(0, BATAS_PREVIEW_DRAFT).map((fp, idx) => (
                  <div
                    key={`${fp.url}-${idx}`}
                    className={`item media-muat sudah-muat${fp.isVideo ? " is-video" : ""}`}
                  >
                    {fp.isVideo ? (
                      <>
                        <video src={fp.url} muted playsInline preload="none" />
                        <span className="vid-play" aria-hidden="true">
                          <i className="fa-solid fa-play" />
                        </span>
                      </>
                    ) : (
                      <img src={fp.url} alt="" loading="lazy" decoding="async" />
                    )}
                  </div>
                ))}
                {draft.files.length > BATAS_PREVIEW_DRAFT && (
                  <div
                    className="item"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      textAlign: "center",
                      fontWeight: 800,
                      fontSize: "0.9rem",
                    }}
                  >
                    +{draft.files.length - BATAS_PREVIEW_DRAFT} lainnya
                    <br />
                    <small style={{ fontWeight: 600 }}>tetap ke-upload</small>
                  </div>
                )}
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
              Memuat galeri...
            </div>
          ) : query.isError && items.length === 0 ? (
            <div className="pesan-empty">
              <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat galeri. Cek koneksi.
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
              <i className="fa-solid fa-images" /> Belum ada dokumentasi. Segera hadir!
            </div>
          ) : (
            items.map((item) => (
              <div className="bento-block" key={item.id} data-galeri-id={item.id}>
                <div className="bento-meta">
                  <h4
                    contentEditable={isEditText}
                    suppressContentEditableWarning
                    spellCheck={false}
                    data-ph="Judul Kegiatan"
                    onBlur={(e) => {
                      if (isEditText) {
                        void handleUpdateText(item, "judul", e.currentTarget.textContent || "");
                      }
                    }}
                  >
                    {item.judul}
                  </h4>
                  {(item.deskripsi || isEditText) && (
                    <p
                      contentEditable={isEditText}
                      suppressContentEditableWarning
                      spellCheck={false}
                      data-ph="Sub judul / deskripsi singkat..."
                      onBlur={(e) => {
                        if (isEditText) {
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
                  {boleh && (
                    <button
                      type="button"
                      className="icon-btn gal-del"
                      title="Hapus kegiatan"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleHapus(item);
                      }}
                    >
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  )}
                </div>

                <div className="bento-grid">
                  {(item.fotos || []).map((path, idx) => (
                    <div
                      key={`${item.id}-${idx}-${path}`}
                      className="item"
                      data-foto-idx={idx}
                      onClick={() => setLightboxState({ item, index: idx })}
                    >
                      <MediaThumb path={path} alt={item.judul || "Galeri"} />
                      {boleh && (
                        <button
                          type="button"
                          className="foto-del-btn"
                          title="Hapus foto/video"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleHapusFoto(item, idx);
                          }}
                        >
                          <i className="fa-solid fa-trash-can" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          {items.length > 0 && (
            <>
              <div style={{ textAlign: "center", padding: "12px 4px" }}>
                {query.hasNextPage ? (
                  <button
                    type="button"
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
                        <i className="fa-solid fa-angles-down" /> Muat lagi
                      </>
                    )}
                  </button>
                ) : (
                  <small style={{ color: "var(--gray)", fontWeight: 700 }}>
                    — Semua dokumentasi sudah dimuat —
                  </small>
                )}
              </div>
              <div ref={sentinelRef} id="galSentinel" style={{ height: 8 }} />
            </>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          id="galFileInput"
          accept="image/*,video/mp4,video/webm,video/quicktime"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            addDraftFiles(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
      </div>

      {boleh && (
        <button
          type="button"
          className="gal-fab"
          id="btnBukaUpload"
          title="Tambah galeri"
          aria-label="Tambah galeri"
          onClick={buatDraft}
        >
          <i className="fa-solid fa-plus" />
        </button>
      )}

      {lightboxState && activeLightboxSlides.length > 0 && (
        <LightboxModal
          slides={activeLightboxSlides}
          initialIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
        />
      )}
    </section>
  );
}
