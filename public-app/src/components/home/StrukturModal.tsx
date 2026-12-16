import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  hapusPengurus,
  labelTahun,
  simpanPimpinan,
  tambahPengurus,
  updatePengurus,
  type PengurusRow,
  type PimpinanRow,
} from "@/api/home";
import { LightboxModal, type LightboxSlide } from "@/components/LightboxModal";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { extDariFile, getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { initialsName } from "@/lib/utils";

interface StrukturModalProps {
  tahun: number;
  tahunList: number[];
  pimpinanMap: Record<string, PimpinanRow>;
  anggotaMap: Record<string, PengurusRow[]>;
  onSelectTahun: (next: number) => void;
  onClose: () => void;
}

const HINT_KEY = "angkatanSwipeHintOff";

function normStr(s: string | null | undefined): string {
  return String(s || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function StrukturModal({
  tahun,
  tahunList,
  pimpinanMap,
  anggotaMap,
  onSelectTahun,
  onClose,
}: StrukturModalProps) {
  const { user, isOsis } = useAuth();
  const { editMode } = useSiteEdit();
  const queryClient = useQueryClient();

  const isEdit = editMode && isOsis && Boolean(user?.id);
  const pimpinan = pimpinanMap[String(tahun)] || null;
  const rawAnggota = anggotaMap[String(tahun)] || [];

  const anggota = React.useMemo(() => {
    const namaPimp = [pimpinan?.ketua_nama, pimpinan?.wakil_nama].map(normStr).filter(Boolean);
    const jabPimp = ["ketua osis", "wakil ketua", "ketua", "wakil"];
    return rawAnggota.filter(
      (a) => !namaPimp.includes(normStr(a.nama)) && !jabPimp.includes(normStr(a.jabatan)),
    );
  }, [pimpinan, rawAnggota]);

  const [showHint, setShowHint] = React.useState(() => {
    try {
      return tahunList.length > 1 && localStorage.getItem(HINT_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);
  const [imgState, setImgState] = React.useState<Record<string, "loading" | "ok" | "err">>({});
  const [addingAnggota, setAddingAnggota] = React.useState(false);
  const [newNama, setNewNama] = React.useState("");
  const [newJabatan, setNewJabatan] = React.useState("");

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const fileTargetRef = React.useRef<
    | { kind: "pimpinan"; field: "foto_angkatan" | "ketua_foto" | "wakil_foto" }
    | { kind: "anggota"; row: PengurusRow }
    | null
  >(null);
  const swipeRef = React.useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // Reset image load state when switching year
  React.useEffect(() => {
    setImgState({});
    setAddingAnggota(false);
    setNewNama("");
    setNewJabatan("");
  }, [tahun]);

  const goYear = React.useCallback(
    (delta: number) => {
      if (tahunList.length < 2) return;
      const idx = tahunList.indexOf(tahun);
      if (idx < 0) return;
      const next = tahunList[(idx + delta + tahunList.length) % tahunList.length];
      onSelectTahun(next);
    },
    [tahun, tahunList, onSelectTahun],
  );

  // Body scroll lock & keyboard nav (paused when Lightbox is open above)
  React.useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (lightboxIdx !== null) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName))) {
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goYear(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goYear(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [lightboxIdx, onClose, goYear]);

  const fotoAngkatanPath = pimpinan?.foto_angkatan || `angkatan/foto-${tahun}.jpg`;

  const slides = React.useMemo<Array<LightboxSlide & { key: string }>>(() => {
    const base: Array<LightboxSlide & { key: string }> = [
      {
        key: "angkatan",
        src: fotoAngkatanPath,
        judul: `Angkatan ${tahun}`,
        caption: labelTahun(tahun),
      },
    ];
    if (pimpinan?.ketua_foto) {
      base.push({
        key: "ketua",
        src: pimpinan.ketua_foto,
        judul: "Ketua OSIS",
        caption: pimpinan.ketua_nama || "",
      });
    }
    if (pimpinan?.wakil_foto) {
      base.push({
        key: "wakil",
        src: pimpinan.wakil_foto,
        judul: "Wakil Ketua",
        caption: pimpinan.wakil_nama || "",
      });
    }
    for (const a of rawAnggota) {
      if (a.foto) {
        base.push({
          key: `anggota-${a.id}`,
          src: a.foto,
          judul: a.nama || "Anggota",
          caption: a.jabatan || "",
        });
      }
    }
    return base;
  }, [fotoAngkatanPath, pimpinan, rawAnggota, tahun]);

  const openPhoto = (key: string) => {
    const idx = slides.findIndex((s) => s.key === key);
    if (idx >= 0) setLightboxIdx(idx);
  };

  const refreshData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["pimpinan"] }),
      queryClient.invalidateQueries({ queryKey: ["pengurus"] }),
    ]);
  };

  const savePimpinanField = async (patch: Partial<PimpinanRow>) => {
    if (!user?.id) return;
    const next: PimpinanRow = {
      tahun,
      ketua_nama: pimpinan?.ketua_nama || "",
      wakil_nama: pimpinan?.wakil_nama || "",
      ketua_foto: pimpinan?.ketua_foto || "",
      wakil_foto: pimpinan?.wakil_foto || "",
      foto_angkatan: pimpinan?.foto_angkatan || "",
      ...patch,
    };
    try {
      await simpanPimpinan(user.id, next);
      await refreshData();
      toast.success("Data angkatan diperbarui!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan data pimpinan");
    }
  };

  const saveAnggotaField = async (row: PengurusRow, field: "nama" | "jabatan", value: string) => {
    if (!user?.id) return;
    const trimmed = value.trim();
    if (field === "nama" && !trimmed) {
      toast.error("Nama tidak boleh kosong");
      return;
    }
    if (trimmed === String(row[field] || "").trim()) return;
    try {
      await updatePengurus(user.id, row.id, {
        nama: field === "nama" ? trimmed : row.nama,
        jabatan: field === "jabatan" ? trimmed : row.jabatan || "",
        urutan: row.urutan ?? 99,
      });
      await refreshData();
      toast.success("Anggota diperbarui!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan anggota");
    }
  };

  const handleAddAnggota = async () => {
    if (!user?.id) return;
    const nama = newNama.trim();
    const jabatan = newJabatan.trim() || "Anggota OSIS";
    if (!nama) {
      toast.error("Nama anggota wajib diisi");
      return;
    }
    try {
      await tambahPengurus(user.id, {
        tahun,
        nama,
        jabatan,
        urutan: rawAnggota.length + 1,
      });
      setNewNama("");
      setNewJabatan("");
      setAddingAnggota(false);
      await refreshData();
      toast.success("Anggota ditambahkan!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah anggota");
    }
  };

  const handleDeleteAnggota = async (row: PengurusRow) => {
    if (!user?.id) return;
    if (!window.confirm(`Hapus ${row.nama} dari angkatan ${tahun}?`)) return;
    try {
      await hapusPengurus(user.id, row.id);
      if (row.foto) void hapusMediaR2(row.foto).catch(() => {});
      await refreshData();
      toast.success("Anggota dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus anggota");
    }
  };

  const triggerPickPhoto = (
    target:
      | { kind: "pimpinan"; field: "foto_angkatan" | "ketua_foto" | "wakil_foto" }
      | { kind: "anggota"; row: PengurusRow },
  ) => {
    fileTargetRef.current = target;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = fileTargetRef.current;
    if (!file || !target || !user?.id) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar.");
      return;
    }
    const ext = extDariFile(file, "jpg");
    const tid = toast.loading("Mengunggah foto...");
    try {
      if (target.kind === "pimpinan") {
        const oldPath = pimpinan?.[target.field] || "";
        const prefix =
          target.field === "foto_angkatan"
            ? `angkatan/foto-${tahun}-${Date.now()}.${ext}`
            : `angkatan/${target.field}-${tahun}-${Date.now()}.${ext}`;
        await uploadMediaR2(file, prefix);
        await savePimpinanField({ [target.field]: prefix });
        if (oldPath && oldPath !== prefix) void hapusMediaR2(oldPath).catch(() => {});
        toast.success("Foto diperbarui!", { id: tid });
      } else {
        const oldPath = target.row.foto || "";
        const nextPath = `pengurus/pengurus-${tahun}-${Date.now()}.${ext}`;
        await uploadMediaR2(file, nextPath);
        await updatePengurus(user.id, target.row.id, {
          nama: target.row.nama,
          jabatan: target.row.jabatan || "",
          urutan: target.row.urutan ?? 99,
          foto: nextPath,
        });
        if (oldPath && oldPath !== nextPath) void hapusMediaR2(oldPath).catch(() => {});
        await refreshData();
        toast.success("Foto anggota diperbarui!", { id: tid });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal upload foto", { id: tid });
    }
  };

  const handleDeletePimpinanPhoto = async (field: "foto_angkatan" | "ketua_foto" | "wakil_foto") => {
    const oldPath = pimpinan?.[field] || "";
    if (!oldPath) return;
    const label =
      field === "ketua_foto"
        ? "foto Ketua OSIS"
        : field === "wakil_foto"
          ? "foto Wakil Ketua OSIS"
          : "foto angkatan";
    if (!window.confirm(`Hapus ${label}?`)) return;
    await savePimpinanField({ [field]: "" });
    void hapusMediaR2(oldPath).catch(() => {});
  };

  const handleDeleteAnggotaPhoto = async (row: PengurusRow) => {
    if (!user?.id || !row.foto) return;
    if (!window.confirm("Hapus foto anggota ini?")) return;
    const oldPath = row.foto;
    try {
      await updatePengurus(user.id, row.id, {
        nama: row.nama,
        jabatan: row.jabatan || "",
        urutan: row.urutan ?? 99,
        foto: "",
      });
      void hapusMediaR2(oldPath).catch(() => {});
      await refreshData();
      toast.success("Foto anggota dihapus");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus foto");
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tahunList.length < 2) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('[contenteditable="true"], input, textarea, select, button, a, .foto-hint')) {
      return;
    }
    swipeRef.current = { x: e.clientX, y: e.clientY, active: true };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeRef.current.active) return;
    swipeRef.current.active = false;
    const dx = e.clientX - swipeRef.current.x;
    const dy = e.clientY - swipeRef.current.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      goYear(dx < 0 ? 1 : -1);
    }
  };

  return (
    <>
      <div className="struktur-modal" data-tahun={tahun}>
        <div className="struktur-modal-bg" onClick={onClose} />
        <div className="struktur-modal-box">
          {showHint && (
            <div className="foto-hint angkatan-hint" id="angkatanSwipeHint">
              <i className="fa-solid fa-arrows-left-right" />
              <span>Geser buat ganti angkatan</span>
              <button
                type="button"
                id="angkatanHintX"
                title="Tutup"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHint(false);
                  try {
                    localStorage.setItem(HINT_KEY, "1");
                  } catch {
                    // ignore
                  }
                }}
              >
                &times;
              </button>
            </div>
          )}

          <div className="struktur-head">
            <h4>
              {labelTahun(tahun)} ({tahun})
            </h4>
            <div className="struktur-head-btns">
              {tahunList.length > 1 && (
                <>
                  <button
                    className="struktur-nav"
                    type="button"
                    title="Angkatan sebelumnya"
                    aria-label="Angkatan sebelumnya"
                    onClick={(e) => {
                      e.stopPropagation();
                      goYear(-1);
                    }}
                  >
                    <i className="fa-solid fa-chevron-left" />
                  </button>
                  <button
                    className="struktur-nav"
                    type="button"
                    title="Angkatan berikutnya"
                    aria-label="Angkatan berikutnya"
                    onClick={(e) => {
                      e.stopPropagation();
                      goYear(1);
                    }}
                  >
                    <i className="fa-solid fa-chevron-right" />
                  </button>
                </>
              )}
              <button
                className="struktur-close"
                type="button"
                aria-label="Tutup"
                onClick={onClose}
              >
                &times;
              </button>
            </div>
          </div>

          <div
            className="struktur-modal-body"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
          >
            <div className="struktur-side">
              <div
                className={`struktur-foto media-muat media-muat-tinggi${imgState.angkatan ? " sudah-muat" : ""}`}
                style={{ position: "relative" }}
              >
                {imgState.angkatan !== "err" && (
                  <img
                    key={`ang-${tahun}-${fotoAngkatanPath}`}
                    src={getFoto(fotoAngkatanPath)}
                    alt={`Angkatan ${tahun}`}
                    loading="lazy"
                    draggable={false}
                    onClick={() => openPhoto("angkatan")}
                    onLoad={() => setImgState((s) => ({ ...s, angkatan: "ok" }))}
                    onError={() => setImgState((s) => ({ ...s, angkatan: "err" }))}
                  />
                )}
                <span className="media-muat-loading" aria-hidden="true">
                  <span className="spinner" />
                </span>
                {isEdit && (
                  <>
                    <button
                      type="button"
                      className="photo-edit-btn"
                      title="Ganti foto angkatan"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerPickPhoto({ kind: "pimpinan", field: "foto_angkatan" });
                      }}
                    >
                      <i className="fa-solid fa-camera" />
                    </button>
                    {pimpinan?.foto_angkatan && (
                      <button
                        type="button"
                        className="photo-del-btn"
                        title="Hapus foto angkatan"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeletePimpinanPhoto("foto_angkatan");
                        }}
                      >
                        <i className="fa-solid fa-trash-can" />
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="struktur-pimpinan">
                {/* KETUA */}
                <div className="pimp-card">
                  <div
                    className={`pimp-photo media-muat mini${!pimpinan?.ketua_foto || imgState.ketua ? " sudah-muat" : ""}`}
                    style={{ position: "relative" }}
                  >
                    {pimpinan?.ketua_foto && imgState.ketua !== "err" && (
                      <img
                        key={`ketua-${tahun}-${pimpinan.ketua_foto}`}
                        src={getFoto(pimpinan.ketua_foto)}
                        alt="Ketua OSIS"
                        draggable={false}
                        onClick={() => openPhoto("ketua")}
                        onLoad={() => setImgState((s) => ({ ...s, ketua: "ok" }))}
                        onError={() => setImgState((s) => ({ ...s, ketua: "err" }))}
                      />
                    )}
                    <span className="media-muat-loading" aria-hidden="true">
                      <span className="spinner" />
                    </span>
                    {isEdit && (
                      <>
                        <button
                          type="button"
                          className="photo-edit-btn"
                          title="Ganti foto Ketua OSIS"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerPickPhoto({ kind: "pimpinan", field: "ketua_foto" });
                          }}
                        >
                          <i className="fa-solid fa-camera" />
                        </button>
                        {pimpinan?.ketua_foto && (
                          <button
                            type="button"
                            className="photo-del-btn"
                            title="Hapus foto Ketua OSIS"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeletePimpinanPhoto("ketua_foto");
                            }}
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  <div className="pimp-info">
                    <b
                      key={`ketua-nama-${tahun}-${pimpinan?.ketua_nama || ""}`}
                      contentEditable={isEdit}
                      suppressContentEditableWarning
                      spellCheck={false}
                      onBlur={(e) => {
                        if (!isEdit) return;
                        const val = (e.currentTarget.textContent || "").trim();
                        if (val !== (pimpinan?.ketua_nama || "").trim()) {
                          void savePimpinanField({ ketua_nama: val });
                        }
                      }}
                    >
                      {pimpinan?.ketua_nama || (isEdit ? "" : "Belum Ada")}
                    </b>
                    <span>Ketua OSIS</span>
                  </div>
                </div>

                {/* WAKIL */}
                <div className="pimp-card">
                  <div
                    className={`pimp-photo media-muat mini${!pimpinan?.wakil_foto || imgState.wakil ? " sudah-muat" : ""}`}
                    style={{ position: "relative" }}
                  >
                    {pimpinan?.wakil_foto && imgState.wakil !== "err" && (
                      <img
                        key={`wakil-${tahun}-${pimpinan.wakil_foto}`}
                        src={getFoto(pimpinan.wakil_foto)}
                        alt="Wakil Ketua"
                        draggable={false}
                        onClick={() => openPhoto("wakil")}
                        onLoad={() => setImgState((s) => ({ ...s, wakil: "ok" }))}
                        onError={() => setImgState((s) => ({ ...s, wakil: "err" }))}
                      />
                    )}
                    <span className="media-muat-loading" aria-hidden="true">
                      <span className="spinner" />
                    </span>
                    {isEdit && (
                      <>
                        <button
                          type="button"
                          className="photo-edit-btn"
                          title="Ganti foto Wakil Ketua"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerPickPhoto({ kind: "pimpinan", field: "wakil_foto" });
                          }}
                        >
                          <i className="fa-solid fa-camera" />
                        </button>
                        {pimpinan?.wakil_foto && (
                          <button
                            type="button"
                            className="photo-del-btn"
                            title="Hapus foto Wakil Ketua"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeletePimpinanPhoto("wakil_foto");
                            }}
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  <div className="pimp-info">
                    <b
                      key={`wakil-nama-${tahun}-${pimpinan?.wakil_nama || ""}`}
                      contentEditable={isEdit}
                      suppressContentEditableWarning
                      spellCheck={false}
                      onBlur={(e) => {
                        if (!isEdit) return;
                        const val = (e.currentTarget.textContent || "").trim();
                        if (val !== (pimpinan?.wakil_nama || "").trim()) {
                          void savePimpinanField({ wakil_nama: val });
                        }
                      }}
                    >
                      {pimpinan?.wakil_nama || (isEdit ? "" : "Belum Ada")}
                    </b>
                    <span>Wakil Ketua</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="struktur-anggota">
              <div className="pembatas">Anggota</div>
              <div className="anggota-grid">
                {anggota.length === 0 && (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      fontSize: "0.75rem",
                      color: "var(--gray)",
                      fontWeight: 700,
                      marginBottom: isEdit ? 6 : 0,
                    }}
                  >
                    Belum ada data anggota tahun ini.
                  </div>
                )}

                {anggota.map((a) => (
                  <div className="anggota-chip" key={a.id} data-anggota-id={a.id}>
                    {isEdit && (
                      <button
                        type="button"
                        className="chip-x"
                        title="Hapus anggota"
                        aria-label="Hapus anggota"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteAnggota(a);
                        }}
                      >
                        &times;
                      </button>
                    )}

                    <div
                      className={`anggota-photo${a.foto ? "" : " kosong"}`}
                      style={{ cursor: a.foto ? "pointer" : undefined }}
                      onClick={(e) => {
                        if (!a.foto) return;
                        e.stopPropagation();
                        openPhoto(`anggota-${a.id}`);
                      }}
                    >
                      {a.foto && imgState[`a-${a.id}`] !== "err" ? (
                        <img
                          src={getFoto(a.foto)}
                          alt={a.nama || "Anggota"}
                          loading="lazy"
                          draggable={false}
                          onError={() => setImgState((s) => ({ ...s, [`a-${a.id}`]: "err" }))}
                        />
                      ) : (
                        <span className="anggota-inisial">{initialsName(a.nama)}</span>
                      )}

                      {isEdit && (
                        <>
                          <button
                            type="button"
                            className="anggota-cam"
                            title="Ganti foto"
                            aria-label="Ganti foto"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerPickPhoto({ kind: "anggota", row: a });
                            }}
                          >
                            <i className="fa-solid fa-camera" />
                          </button>
                          {a.foto && (
                            <button
                              type="button"
                              className="anggota-photo-del"
                              title="Hapus foto"
                              aria-label="Hapus foto"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteAnggotaPhoto(a);
                              }}
                            >
                              <i className="fa-solid fa-trash-can" />
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div className="anggota-info">
                      <b
                        contentEditable={isEdit}
                        suppressContentEditableWarning
                        spellCheck={false}
                        onBlur={(e) => {
                          if (isEdit) {
                            void saveAnggotaField(a, "nama", e.currentTarget.textContent || "");
                          }
                        }}
                      >
                        {a.nama}
                      </b>
                      <span
                        contentEditable={isEdit}
                        suppressContentEditableWarning
                        spellCheck={false}
                        onBlur={(e) => {
                          if (isEdit) {
                            void saveAnggotaField(a, "jabatan", e.currentTarget.textContent || "");
                          }
                        }}
                      >
                        {a.jabatan || ""}
                      </span>
                    </div>
                  </div>
                ))}

                {isEdit && !addingAnggota && (
                  <div
                    className="anggota-chip tambah"
                    style={{
                      borderStyle: "dashed",
                      cursor: "pointer",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--gray)",
                      minHeight: 56,
                    }}
                    onClick={() => setAddingAnggota(true)}
                  >
                    <span>
                      <i className="fa-solid fa-plus" /> Tambah anggota
                    </span>
                  </div>
                )}

                {isEdit && addingAnggota && (
                  <div
                    className="anggota-chip"
                    style={{
                      gridColumn: "1 / -1",
                      flexDirection: "column",
                      alignItems: "stretch",
                      gap: 6,
                      padding: 10,
                    }}
                  >
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Nama lengkap anggota"
                      value={newNama}
                      onChange={(e) => setNewNama(e.target.value)}
                      autoFocus
                    />
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Jabatan (cth: Sekbid IT)"
                      value={newJabatan}
                      onChange={(e) => setNewJabatan(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleAddAnggota();
                      }}
                    />
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        className="btn btn-white btn-sm"
                        onClick={() => setAddingAnggota(false)}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        onClick={() => void handleAddAnggota()}
                      >
                        <i className="fa-solid fa-check" /> Simpan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => void handleFileChange(e)}
      />

      {lightboxIdx !== null && slides.length > 0 && (
        <LightboxModal
          slides={slides}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </>
  );
}
