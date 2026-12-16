import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buatPelantikan,
  daftarMintaPelantikan,
  getPelantikan,
  hapusPelantikan,
  mintaAksesPelantikan,
  normalizePelantikanStatus,
  putusMintaPelantikan,
  statusAksesPelantikan,
  updatePelantikan,
  type ArsipRow,
  type PelantikanMintaRow,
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
import { extDariFile, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 6;
const BATAS_ALBUM = 4;
const BATAS_PREVIEW_DRAFT = 24;

interface DraftFile {
  file: File;
  url: string;
  isVideo: boolean;
}

interface PelantikanDraft {
  judul: string;
  deskripsi: string;
  badge: string;
  files: DraftFile[];
}

export default function PelantikanPage() {
  const navigate = useNavigate();
  const { user, isOsis, bisa, butuh } = useAuth();
  const queryClient = useQueryClient();

  const isOwner = isOsis && bisa("kegiatan");

  const [page, setPage] = React.useState(1);
  const [alasan, setAlasan] = React.useState("");
  const [sendingReq, setSendingReq] = React.useState(false);
  const [reqModalOpen, setReqModalOpen] = React.useState(false);
  const [bukaMap, setBukaMap] = React.useState<Record<number, boolean>>({});
  const [draft, setDraft] = React.useState<PelantikanDraft | null>(null);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const draftBlockRef = React.useRef<HTMLDivElement>(null);

  const statusQuery = useQuery<PelantikanStatus>({
    queryKey: ["pelantikan_status", user?.auth_id, isOwner],
    queryFn: async () => {
      if (isOwner) return "owner";
      return statusAksesPelantikan(user?.auth_id);
    },
    staleTime: 30_000,
  });

  const status = statusQuery.data;
  const hasAccess = status === "owner" || status === "setuju";

  const contentQuery = useQuery<{ total: number; rows: ArsipRow[] }>({
    queryKey: ["pelantikan_rows", page, user?.auth_id],
    queryFn: () => getPelantikan(page, PER_PAGE, user?.auth_id),
    enabled: hasAccess,
    staleTime: 60_000,
  });

  const mintaQuery = useQuery<PelantikanMintaRow[]>({
    queryKey: ["pelantikan_minta", user?.id],
    queryFn: () => (user?.id ? daftarMintaPelantikan(user.id) : Promise.resolve([])),
    enabled: Boolean(isOwner && user?.id),
    staleTime: 30_000,
  });

  const rows = contentQuery.data?.rows || [];
  const total = contentQuery.data?.total || 0;
  const maxHal = Math.max(1, Math.ceil(total / PER_PAGE));
  const pendingCount = (mintaQuery.data || []).filter(
    (r) => normalizePelantikanStatus(r.status) === "pending",
  ).length;

  // Cleanup draft blob URLs
  const draftRef = React.useRef(draft);
  draftRef.current = draft;
  React.useEffect(() => {
    return () => {
      for (const f of draftRef.current?.files || []) {
        URL.revokeObjectURL(f.url);
      }
    };
  }, []);

  // Escape closes request modal
  React.useEffect(() => {
    if (!reqModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setReqModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [reqModalOpen]);

  const keLogin = () => {
    try {
      sessionStorage.setItem("osis_login_back", "/pelantikan");
    } catch {
      // ignore
    }
    navigate("/login");
  };

  const handleKirimMinta = async () => {
    const trimmed = alasan.trim();
    if (!trimmed) {
      toast.error("Tulis alasan singkat dulu");
      return;
    }
    setSendingReq(true);
    try {
      const hasil = await mintaAksesPelantikan(trimmed, user?.auth_id);
      const norm = normalizePelantikanStatus(hasil);
      if (norm === "owner" || norm === "setuju") {
        toast.success("Kamu sudah diizinkan — selamat melihat!");
      } else {
        toast.success("Permintaan terkirim. Tombol arsip ikut berubah jadi Menunggu.");
      }
      setAlasan("");
      await queryClient.invalidateQueries({ queryKey: ["pelantikan_status"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal kirim permintaan");
    } finally {
      setSendingReq(false);
    }
  };

  const handlePutus = async (mintaId: number, setuju: boolean) => {
    if (!user?.id || !isOwner) return;
    try {
      await putusMintaPelantikan(user.id, mintaId, setuju);
      toast.success(setuju ? "Akses diizinkan" : "Akses ditolak/dicabut");
      await queryClient.invalidateQueries({ queryKey: ["pelantikan_minta"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status");
    }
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
    if (!valid.length) return;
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
      const paths: Array<{ path: string; caption: string }> = [];
      for (let i = 0; i < draft.files.length; i++) {
        const f = draft.files[i].file;
        const ext = extDariFile(f, draft.files[i].isVideo ? "mp4" : "jpg");
        const path = `pelantikan/pel-${user.id}-${Date.now()}-${i}.${ext}`;
        await uploadMediaR2(f, path);
        paths.push({ path, caption: "" });
      }
      const minOrder = rows.length
        ? Math.min(...rows.map((r) => (Number.isFinite(Number(r.display_order)) ? Number(r.display_order) : 99)))
        : 99;
      await buatPelantikan(
        user.id,
        judul,
        draft.deskripsi.trim(),
        draft.badge.trim().slice(0, 12),
        paths,
        minOrder - 1,
      );
      toast.success("Foto pelantikan ditambah!");
      buangDraft();
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ["pelantikan_rows"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal simpan");
      setSavingDraft(false);
    }
  };

  const handleHapus = async (item: ArsipRow) => {
    if (!user?.id || !butuh("kegiatan")) return;
    if (!window.confirm("Hapus kegiatan ini? Fotonya ikut terhapus.")) return;
    try {
      await hapusPelantikan(user.id, item.id);
      for (const f of item.fotos || []) {
        const p = getMediaPath(f);
        if (p) void hapusMediaR2(p).catch(() => {});
      }
      await queryClient.invalidateQueries({ queryKey: ["pelantikan_rows"] });
      toast.success("Dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus");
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
        await hapusPelantikan(user.id, item.id);
        toast.success("Kegiatan terhapus (tidak ada foto)");
      } else {
        await updatePelantikan(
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
      await queryClient.invalidateQueries({ queryKey: ["pelantikan_rows"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus foto");
    }
  };

  const flatSlides = React.useMemo(() => {
    const out: Array<LightboxSlide & { pelId: number; fotoIdx: number }> = [];
    for (const k of rows) {
      for (let i = 0; i < (k.fotos || []).length; i++) {
        const p = getMediaPath(k.fotos[i]);
        if (!p) continue;
        out.push({
          pelId: k.id,
          fotoIdx: i,
          src: p,
          judul: k.judul || "Pelantikan",
          caption: getMediaCaption(k.fotos[i]),
          oleh: k.pengunggah || "",
        });
      }
    }
    return out;
  }, [rows]);

  const openLightbox = (pelId: number, fotoIdx: number) => {
    const idx = flatSlides.findIndex((s) => s.pelId === pelId && s.fotoIdx === fotoIdx);
    if (idx >= 0) setLightboxIdx(idx);
  };

  const penjelasanCard = (
    <div className="vault-card vault-info">
      <div className="vault-ico">
        <i className="fa-solid fa-circle-info" />
      </div>
      <div className="vault-txt">
        <b>Arsip foto &amp; video pelantikan — akses terbatas</b>
        <ul>
          <li>
            Halaman ini berisi dokumentasi <b>pelantikan &amp; penyematan pengurus OSIS</b>.
          </li>
          <li>
            Hanya <b>orang tertentu yang punya akses</b> yang bisa buka, agar tidak disalahgunakan
            (disebar tanpa izin, diedit, dsb).
          </li>
          <li>
            Butuh melihat? Minta akses ke <b>pemilik arsip</b> dengan alasan yang jelas.
          </li>
        </ul>
      </div>
    </div>
  );

  return (
    <section className="view active" data-view="pelantikan">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Ruang Khusus</div>
            <h2 className="sec-title">
              Foto <span className="red">Pelantikan</span>
            </h2>
            <p className="sec-sub">
              Dokumentasi pelantikan &amp; penyematan pengurus OSIS. Bersifat sensitif — wajib izin
              pemilik arsip.
            </p>
          </div>
          <Link className="btn btn-white" to="/arsip">
            <i className="fa-solid fa-arrow-left" /> Arsip
          </Link>
        </div>

        <div id="pelantikanGate">
          {statusQuery.isLoading ? (
            <div className="loading-block">
              <div className="spinner" />
              Memeriksa akses...
            </div>
          ) : status === "butuh_login" ? (
            <>
              {penjelasanCard}
              <div className="vault-card">
                <div className="vault-ico">
                  <i className="fa-solid fa-right-to-bracket" />
                </div>
                <div className="vault-txt">
                  <b>Ruang ini khusus — login dulu</b>
                  <p>Daftar / masuk sebagai akun biasa, baru bisa minta akses ke pemilik arsip.</p>
                </div>
                <button type="button" className="btn btn-red btn-sm" onClick={keLogin}>
                  <i className="fa-solid fa-right-to-bracket" /> Login / Daftar
                </button>
              </div>
            </>
          ) : status === "pending" ? (
            <>
              {penjelasanCard}
              <div className="vault-card">
                <div className="vault-ico">
                  <i className="fa-solid fa-hourglass-half" />
                </div>
                <div className="vault-txt">
                  <b>Menunggu persetujuan</b>
                  <p>Permintaanmu sudah masuk. Pemilik arsip lagi ngecek — cek lagi nanti ya.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => void statusQuery.refetch()}
                >
                  <i className="fa-solid fa-rotate-right" /> Cek Lagi
                </button>
              </div>
            </>
          ) : status === "belum" || status === "tolak" ? (
            <>
              {penjelasanCard}
              <div className="vault-card" style={{ alignItems: "flex-start" }}>
                <div className="vault-ico">
                  <i className="fa-solid fa-key" />
                </div>
                <div className="vault-txt">
                  <b>Minta akses ke pemilik arsip</b>
                  <p>
                    Halo <b>{user?.nama || user?.username || "kamu"}</b> — tulis alasan singkat
                    (mis. &ldquo;alumni 2019, mau nostalgia&rdquo; / &ldquo;butuh buat LPJ&rdquo;).
                  </p>
                  {status === "tolak" && (
                    <p>
                      <b style={{ color: "var(--red)" }}>
                        Pengajuan terakhirmu ditolak — coba tulis alasan yang lebih jelas.
                      </b>
                    </p>
                  )}
                  <div className="field" style={{ marginTop: 8 }}>
                    <label htmlFor="pelantikanAlasan">Alasan minta akses</label>
                    <textarea
                      id="pelantikanAlasan"
                      className="admin-input"
                      rows={3}
                      maxLength={200}
                      placeholder="Tulis alasanmu..."
                      value={alasan}
                      onChange={(e) => setAlasan(e.target.value)}
                    />
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn-red btn-sm"
                      disabled={sendingReq}
                      onClick={() => void handleKirimMinta()}
                    >
                      {sendingReq ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin" /> Mengirim...
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-paper-plane" /> Kirim Permintaan
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : status === "owner" ? (
            <div className="vault-card">
              <div className="vault-ico">
                <i className="fa-solid fa-crown" />
              </div>
              <div className="vault-txt">
                <b>Kamu pemilik arsip</b>
                <p>Langsung bisa lihat + ACC permintaan masuk di bawah.</p>
              </div>
            </div>
          ) : (
            <div className="vault-card">
              <div className="vault-ico">
                <i className="fa-solid fa-lock-open" />
              </div>
              <div className="vault-txt">
                <b>Akses disetujui</b>
                <p>Selamat melihat ya!</p>
              </div>
            </div>
          )}
        </div>

        {/* Owner Bar */}
        {isOwner && (
          <div className="vault-ownerbar" id="pelantikanOwnerBar">
            <button type="button" className="btn btn-red btn-sm" onClick={buatDraft}>
              <i className="fa-solid fa-plus" /> Tambah
            </button>
            <button
              type="button"
              className="btn btn-white btn-sm"
              onClick={() => {
                setReqModalOpen(true);
                void mintaQuery.refetch();
              }}
            >
              <i className="fa-solid fa-inbox" /> Permintaan masuk{" "}
              <span id="pelantikanOwnerCount">{pendingCount > 0 ? `(${pendingCount})` : ""}</span>
            </button>
          </div>
        )}

        {/* Gallery Content (if authorized) */}
        {hasAccess && (
          <>
            <div className={`bento-stack${isOwner ? " mode-osis" : ""}`} id="pelantikanGrid">
              {isOwner && draft && (
                <div className="bento-block draft" ref={draftBlockRef}>
                  <div className="bento-meta">
                    <h4
                      className="draft-judul"
                      contentEditable
                      suppressContentEditableWarning
                      spellCheck={false}
                      data-ph="Judul (cth: Pelantikan 2025)"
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
                      data-ph="Keterangan singkat..."
                      onInput={(e) => {
                        const v = e.currentTarget.textContent || "";
                        setDraft((prev) => (prev ? { ...prev, deskripsi: v } : prev));
                      }}
                    />
                    <input
                      type="text"
                      className="admin-input draft-badge"
                      placeholder="Badge (cth: 2025)"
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
                        title="Simpan"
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
                    <div
                      className="up-slot"
                      title="Tambah foto/video (bisa banyak sekaligus)"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <i className="fa-solid fa-plus" />
                    </div>
                  </div>
                </div>
              )}

              {contentQuery.isLoading && rows.length === 0 ? (
                <div className="loading-block">
                  <div className="spinner" />
                  Memuat foto pelantikan...
                </div>
              ) : contentQuery.isError && rows.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat pelantikan.
                  <br />
                  <br />
                  <button
                    type="button"
                    className="btn btn-red btn-sm"
                    onClick={() => void contentQuery.refetch()}
                  >
                    <i className="fa-solid fa-rotate-right" /> Coba Lagi
                  </button>
                </div>
              ) : rows.length === 0 && !draft ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-images" /> Belum ada foto pelantikan di ruang ini.
                </div>
              ) : (
                rows.map((item) => {
                  const fotos = Array.isArray(item.fotos) ? item.fotos : [];
                  const buka = Boolean(bukaMap[item.id]);
                  const penuh = buka || fotos.length <= BATAS_ALBUM;
                  const tampil = penuh ? fotos : fotos.slice(0, BATAS_ALBUM);
                  const sisa = fotos.length - BATAS_ALBUM;

                  return (
                    <div className="bento-block" key={item.id} data-vault-id={item.id}>
                      <div className="bento-meta">
                        <h4>{item.judul}</h4>
                        {item.deskripsi ? <p>{item.deskripsi}</p> : null}
                        {isOwner && (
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
                              onClick={() => openLightbox(item.id, idx)}
                            >
                              <MediaThumb path={path} alt={item.judul || "Pelantikan"} />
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
                              {isOwner && (
                                <button
                                  type="button"
                                  className="foto-del-btn"
                                  title="Hapus foto"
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

            {rows.length > 0 && (
              <div className="arsip-bar" id="pelantikanBar">
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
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
                  onClick={() => {
                    setPage((p) => Math.min(maxHal, p + 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Next <i className="fa-solid fa-chevron-right" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Permintaan Masuk (Owner only) */}
      {reqModalOpen && isOwner && (
        <div
          className="vault-modal open"
          id="pelantikanReqModal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReqModalOpen(false);
          }}
        >
          <div className="vault-modal-inner">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <b style={{ fontSize: "1rem" }}>
                <i className="fa-solid fa-inbox" style={{ color: "var(--red)" }} /> Permintaan akses
              </b>
              <button
                type="button"
                className="icon-btn"
                title="Tutup"
                onClick={() => setReqModalOpen(false)}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div id="pelantikanReqList">
              {mintaQuery.isLoading ? (
                <div className="loading-block">
                  <div className="spinner" />
                  Memuat...
                </div>
              ) : (mintaQuery.data || []).length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-inbox" /> Belum ada yang minta akses.
                </div>
              ) : (
                (mintaQuery.data || []).map((r) => {
                  const st = normalizePelantikanStatus(r.status);
                  return (
                    <div className="vault-req" key={r.id}>
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <span className="nm">{r.nama || "-"}</span>
                        <span className="sub">
                          @{r.username || "-"} &bull; {r.tipe === "osis" ? "OSIS" : "akun biasa"}{" "}
                          &bull; {String(r.alasan || "").slice(0, 80)}
                        </span>
                      </div>
                      <span className={`st ${st}`}>
                        {st === "pending" ? "nunggu" : st === "setuju" ? "diizinkan" : "ditolak"}
                      </span>
                      {st === "pending" ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-red btn-sm"
                            onClick={() => void handlePutus(r.id, true)}
                          >
                            <i className="fa-solid fa-check" /> Izinkan
                          </button>
                          <button
                            type="button"
                            className="btn btn-white btn-sm"
                            onClick={() => void handlePutus(r.id, false)}
                          >
                            Tolak
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-white btn-sm"
                          onClick={() => void handlePutus(r.id, st !== "setuju")}
                        >
                          {st === "setuju" ? "Cabut" : "Izinkan"}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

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
