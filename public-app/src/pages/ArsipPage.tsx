import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buatArsip,
  getArsipCount,
  getArsipMinOrder,
  getArsipPage,
  hapusArsip,
  statusAksesPelantikan,
  updateArsip,
  type ArsipRow,
  type PelantikanStatus,
} from "@/api/galeri-arsip";
import {
  getMediaCaption,
  getMediaPath,
  isVideoFile,
  pilahMediaFiles,
} from "@/api/home";
import { LightboxModal, type LightboxSlide } from "@/components/LightboxModal";
import { MediaThumb } from "@/components/MediaThumb";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { extDariFile, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 6;
const BATAS_ALBUM = 4;
const BATAS_PREVIEW_DRAFT = 24;

interface DraftFile {
  file: File;
  url: string;
  isVideo: boolean;
}

interface ArsipDraft {
  judul: string;
  deskripsi: string;
  badge: string;
  files: DraftFile[];
}

export default function ArsipPage() {
  const { user, isOsis, bisa, butuh } = useAuth();
  const { editMode } = useSiteEdit();
  const queryClient = useQueryClient();

  const boleh = isOsis && bisa("kegiatan");
  const isEditText = editMode && boleh;

  const [page, setPage] = React.useState(1);
  const [bukaMap, setBukaMap] = React.useState<Record<number, boolean>>({});
  const [draft, setDraft] = React.useState<ArsipDraft | null>(null);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const draftBlockRef = React.useRef<HTMLDivElement>(null);

  const countQuery = useQuery<number>({
    queryKey: ["arsip_count"],
    queryFn: getArsipCount,
    staleTime: 2 * 60_000,
  });

  const rowsQuery = useQuery<ArsipRow[]>({
    queryKey: ["arsip_page", page],
    queryFn: () => getArsipPage(page, PER_PAGE),
    staleTime: 2 * 60_000,
  });

  const pelantikanStatusQuery = useQuery<PelantikanStatus>({
    queryKey: ["pelantikan_status", user?.auth_id, boleh],
    queryFn: async () => {
      if (boleh) return "owner";
      return statusAksesPelantikan(user?.auth_id);
    },
    staleTime: 60_000,
  });

  const total = countQuery.data ?? 0;
  const maxHal = Math.max(1, Math.ceil(total / PER_PAGE));
  const rows = rowsQuery.data || [];
  const vaultSt = pelantikanStatusQuery.data || "belum";

  // Clamp page if total shrank
  React.useEffect(() => {
    if (countQuery.data !== undefined && page > maxHal) {
      setPage(maxHal);
    }
  }, [countQuery.data, page, maxHal]);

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

  const goPage = (p: number) => {
    const next = Math.min(maxHal, Math.max(1, p));
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const refreshArsip = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["arsip_count"] }),
      queryClient.invalidateQueries({ queryKey: ["arsip_page"] }),
    ]);
  };

  const buatDraft = () => {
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
    const next: DraftFile[] = valid.map((f) => ({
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
      const minOrd = await getArsipMinOrder().catch(() => 99);
      const paths: Array<{ path: string; caption: string }> = [];
      for (let i = 0; i < draft.files.length; i++) {
        const f = draft.files[i].file;
        const ext = extDariFile(f, draft.files[i].isVideo ? "mp4" : "jpg");
        const path = `arsip/arsip-${user.id}-${Date.now()}-${i}.${ext}`;
        await uploadMediaR2(f, path);
        paths.push({ path, caption: "" });
      }
      await buatArsip(
        user.id,
        judul,
        draft.deskripsi.trim(),
        draft.badge.trim().slice(0, 12),
        paths,
        minOrd - 1,
      );
      toast.success("Arsip ditambah!");
      buangDraft();
      setPage(1);
      await refreshArsip();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan arsip");
      setSavingDraft(false);
    }
  };

  const handleUpdateText = async (
    item: ArsipRow,
    field: "judul" | "deskripsi" | "badge",
    raw: string,
  ) => {
    if (!user?.id || !boleh) return;
    let val = raw.trim();
    if (field === "badge" && val.length > 12) val = val.slice(0, 12);
    if (field === "judul" && !val) {
      toast.error("Judul gak boleh kosong");
      return;
    }
    if (val === String(item[field] || "").trim()) return;
    try {
      await updateArsip(
        user.id,
        item.id,
        field === "judul" ? val : item.judul,
        field === "deskripsi" ? val : item.deskripsi || "",
        field === "badge" ? val : item.badge || "",
        item.fotos,
        item.display_order ?? 99,
      );
      await refreshArsip();
      toast.success("Arsip tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan arsip");
    }
  };

  const handleUpdateCaption = async (
    item: ArsipRow,
    fotoIdx: number,
    caption: string,
  ) => {
    if (!user?.id || !boleh) return;
    const nextFotos = item.fotos.map((f, i) =>
      i === fotoIdx ? { path: getMediaPath(f), caption } : f,
    );
    try {
      await updateArsip(
        user.id,
        item.id,
        item.judul,
        item.deskripsi || "",
        item.badge || "",
        nextFotos,
        item.display_order ?? 99,
      );
      await refreshArsip();
      toast.success("Caption arsip tersimpan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan caption");
    }
  };

  const handleHapus = async (item: ArsipRow) => {
    if (!user?.id || !butuh("kegiatan")) return;
    if (!window.confirm("Hapus kegiatan ini? Fotonya ikut terhapus.")) return;
    try {
      await hapusArsip(user.id, item.id);
      for (const f of item.fotos || []) {
        const p = getMediaPath(f);
        if (p) void hapusMediaR2(p).catch(() => {});
      }
      await refreshArsip();
      toast.success("Arsip dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus arsip");
    }
  };

  const handleHapusFoto = async (item: ArsipRow, fotoIdx: number) => {
    if (!user?.id || !butuh("kegiatan")) return;
    const isLast = item.fotos.length === 1;
    const ok = window.confirm(
      isLast
        ? "Ini foto terakhir. Kegiatan akan otomatis terhapus. Lanjutkan?"
        : "Hapus foto ini?",
    );
    if (!ok) return;
    const removedPath = getMediaPath(item.fotos[fotoIdx]);
    try {
      const nextFotos = item.fotos.filter((_, i) => i !== fotoIdx);
      if (nextFotos.length === 0) {
        await hapusArsip(user.id, item.id);
        toast.success("Arsip terhapus (tidak ada foto)");
      } else {
        await updateArsip(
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
      await refreshArsip();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus foto");
    }
  };

  const flatSlides = React.useMemo(() => {
    const out: Array<LightboxSlide & { arsipId: number; fotoIdx: number }> = [];
    for (const k of rows) {
      for (let i = 0; i < (k.fotos || []).length; i++) {
        const p = getMediaPath(k.fotos[i]);
        if (!p) continue;
        out.push({
          arsipId: k.id,
          fotoIdx: i,
          src: p,
          judul: k.judul || "Arsip",
          caption: getMediaCaption(k.fotos[i]),
          oleh: k.pengunggah || "",
          onCaptionSave: boleh
            ? (nextCaption: string) => handleUpdateCaption(k, i, nextCaption)
            : undefined,
        });
      }
    }
    return out;
  }, [rows, boleh]);

  const openLightbox = (arsipId: number, fotoIdx: number) => {
    const idx = flatSlides.findIndex((s) => s.arsipId === arsipId && s.fotoIdx === fotoIdx);
    if (idx >= 0) setLightboxIdx(idx);
  };

  const vaultIcon =
    vaultSt === "pending"
      ? "fa-solid fa-hourglass-half"
      : vaultSt === "owner" || vaultSt === "setuju"
        ? "fa-solid fa-lock-open"
        : "fa-solid fa-lock";
  const vaultLabel =
    vaultSt === "pending" ? "Menunggu persetujuan" : "Lihat arsip pelantikan";

  return (
    <section className="view active" data-view="arsip">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Arsip</div>
            <h2 className="sec-title">
              Arsip <span className="red">Galeri</span>
            </h2>
            <p className="sec-sub">
              Semua dokumentasi kegiatan OSIS Tarpan One, halaman per halaman.
            </p>
            <Link className="vault-link" id="btnVaultBuka" to="/pelantikan">
              <i className={vaultIcon} /> <span id="btnVaultLabel">{vaultLabel}</span>{" "}
              <i className="fa-solid fa-chevron-right" />
            </Link>
          </div>

          {boleh && (
            <button
              type="button"
              className="btn btn-red"
              id="btnTambahArsip"
              onClick={buatDraft}
            >
              <i className="fa-solid fa-plus" /> Tambah
            </button>
          )}
        </div>

        <div className={`bento-stack${boleh ? " mode-osis" : ""}`} id="arsipGrid">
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

          {rowsQuery.isLoading && rows.length === 0 ? (
            <div className="loading-block">
              <div className="spinner" />
              Memuat arsip...
            </div>
          ) : rowsQuery.isError && rows.length === 0 ? (
            <div className="pesan-empty">
              <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat arsip. Cek koneksi.
              <br />
              <br />
              <button
                type="button"
                className="btn btn-red btn-sm"
                onClick={() => void rowsQuery.refetch()}
              >
                <i className="fa-solid fa-rotate-right" /> Coba Lagi
              </button>
            </div>
          ) : rows.length === 0 && !draft ? (
            <div className="pesan-empty">
              <i className="fa-solid fa-images" /> Belum ada arsip.
            </div>
          ) : (
            rows.map((item) => {
              const fotos = Array.isArray(item.fotos) ? item.fotos : [];
              const buka = Boolean(bukaMap[item.id]);
              const penuh = buka || fotos.length <= BATAS_ALBUM;
              const tampil = penuh ? fotos : fotos.slice(0, BATAS_ALBUM);
              const sisa = fotos.length - BATAS_ALBUM;

              return (
                <div className="bento-block" key={item.id} data-arsip-id={item.id}>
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
                            void handleUpdateText(
                              item,
                              "deskripsi",
                              e.currentTarget.textContent || "",
                            );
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
                        title="Hapus"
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
                    {tampil.map((f, idx) => {
                      const path = getMediaPath(f);
                      if (!path) return null;
                      return (
                        <div
                          key={`${item.id}-${idx}-${path}`}
                          className="item"
                          data-foto-idx={idx}
                          onClick={() => openLightbox(item.id, idx)}
                        >
                          <MediaThumb path={path} alt={item.judul || "Arsip"} />
                          {idx === 0 && (item.badge || isEditText) && (
                            <span
                              className="bento-badge"
                              contentEditable={isEditText}
                              suppressContentEditableWarning
                              spellCheck={false}
                              data-ph="BADGE"
                              onClick={(e) => {
                                if (isEditText) e.stopPropagation();
                              }}
                              onBlur={(e) => {
                                if (isEditText) {
                                  void handleUpdateText(
                                    item,
                                    "badge",
                                    e.currentTarget.textContent || "",
                                  );
                                }
                              }}
                            >
                              {item.badge || ""}
                            </span>
                          )}
                          {!penuh && idx === BATAS_ALBUM - 1 && sisa > 0 && (
                            <button
                              type="button"
                              className="album-lebih"
                              onClick={(e) => {
                                e.stopPropagation();
                                setBukaMap((m) => ({ ...m, [item.id]: true }));
                              }}
                            >
                              +{sisa} lainnya
                            </button>
                          )}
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
                      );
                    })}
                  </div>

                  {fotos.length > BATAS_ALBUM && (
                    <div className="album-foot">
                      <button
                        type="button"
                        className="btn btn-white btn-sm album-toggle"
                        onClick={() => setBukaMap((m) => ({ ...m, [item.id]: !m[item.id] }))}
                      >
                        {buka ? (
                          <>
                            <i className="fa-solid fa-chevron-up" /> Tutup
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-images" /> Lihat semua {fotos.length} foto
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="arsip-bar" id="arsipBar">
          <button
            type="button"
            className="btn btn-white btn-sm"
            disabled={page <= 1}
            onClick={() => goPage(page - 1)}
          >
            <i className="fa-solid fa-chevron-left" /> Prev
          </button>
          <span className="arsip-pageinfo">
            Hal <b>{page}</b> dari <b>{maxHal}</b> &bull; {total} kegiatan
          </span>
          <button
            type="button"
            className="btn btn-white btn-sm"
            disabled={page >= maxHal}
            onClick={() => goPage(page + 1)}
          >
            Next <i className="fa-solid fa-chevron-right" />
          </button>
        </div>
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
