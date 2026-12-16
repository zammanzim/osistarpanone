import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getPengurus,
  getPengurusSaya,
  getPimpinan,
  updatePengurus,
  updatePengurusSendiri,
  type PengurusRow,
  type PimpinanRow,
} from "@/api/home";
import { useAuth } from "@/contexts/AuthContext";
import { extDariFile, getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

interface PengurusCardItem {
  nama: string;
  jabatan: string;
  foto: string;
  pimpinan: boolean;
  data: PengurusRow | null;
}

interface BioEditState {
  panggilan: string;
  ttl: string;
  kelas: string;
  visi: string;
  misi: string;
  motto: string;
  wa: string;
  tiktok: string;
  ig: string;
}

function namaAsli(n: string | null | undefined): string {
  const s = String(n ?? "").trim();
  const l = s.toLowerCase();
  if (!s || l === "belum ada" || l === "coming soon" || l === "-" || l === "--") return "";
  return s;
}

function linkIg(v: string): string {
  const s = v.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return "https://instagram.com/" + s.replace(/^@/, "");
}

function linkTiktok(v: string): string {
  const s = v.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return "https://tiktok.com/@" + s.replace(/^@/, "");
}

function linkWa(v: string): string {
  const digit = v.replace(/\D/g, "");
  if (!digit) return "";
  const no = digit.startsWith("0") ? "62" + digit.slice(1) : digit;
  return "https://wa.me/" + no;
}

function userIg(v: string): string {
  const s = v.trim();
  const m = s.match(/instagram\.com\/(@?[^/?#]+)/i);
  const u = m ? m[1] : s;
  return "@" + String(u).replace(/^@/, "");
}

function userTiktok(v: string): string {
  const s = v.trim();
  const m = s.match(/tiktok\.com\/(@?[^/?#]+)/i);
  const u = m ? m[1] : s;
  return "@" + String(u).replace(/^@/, "");
}

function valStr(v: unknown): string {
  return String(v ?? "").trim();
}

export default function PengurusPage() {
  const { user, isOsis, isSuper, bisa } = useAuth();
  const queryClient = useQueryClient();

  const [tahunAktif, setTahunAktif] = React.useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [editForm, setEditForm] = React.useState<BioEditState>({
    panggilan: "",
    ttl: "",
    kelas: "",
    visi: "",
    misi: "",
    motto: "",
    wa: "",
    tiktok: "",
    ig: "",
  });
  const [editFile, setEditFile] = React.useState<File | null>(null);
  const [editPreviewUrl, setEditPreviewUrl] = React.useState("");
  const [hapusFoto, setHapusFoto] = React.useState(false);
  const [loadedImgs, setLoadedImgs] = React.useState<Record<string, "ok" | "err">>({});

  const pimpinanQuery = useQuery<PimpinanRow[]>({
    queryKey: ["pimpinan"],
    queryFn: getPimpinan,
    staleTime: 5 * 60_000,
  });

  const pengurusQuery = useQuery<PengurusRow[]>({
    queryKey: ["pengurus"],
    queryFn: getPengurus,
    staleTime: 5 * 60_000,
  });

  const milikQuery = useQuery<PengurusRow | null>({
    queryKey: ["pengurus_saya", user?.id],
    queryFn: () => (user?.id ? getPengurusSaya(user.id) : Promise.resolve(null)),
    enabled: Boolean(isOsis && user?.id),
    staleTime: 5 * 60_000,
  });

  const milikId = milikQuery.data?.id ?? null;
  const superKuasa = isOsis && (isSuper || bisa("anggota"));

  const { daftarTahun, defaultTahun } = React.useMemo(() => {
    const semua = new Set<number>();
    const nyata = new Set<number>();
    for (const p of pimpinanQuery.data || []) {
      const t = Number(p.tahun);
      if (!Number.isFinite(t)) continue;
      semua.add(t);
      if (namaAsli(p.ketua_nama) || namaAsli(p.wakil_nama)) nyata.add(t);
    }
    for (const a of pengurusQuery.data || []) {
      const t = Number(a.tahun);
      if (!Number.isFinite(t)) continue;
      semua.add(t);
      if (valStr(a.nama)) nyata.add(t);
    }
    const list = Array.from(semua).sort((a, b) => b - a);
    if (!list.length) list.push(new Date().getFullYear());
    const nyataUrut = Array.from(nyata).sort((a, b) => b - a);
    return {
      daftarTahun: list,
      defaultTahun: nyataUrut.length ? nyataUrut[0] : list[0],
    };
  }, [pimpinanQuery.data, pengurusQuery.data]);

  const activeYear = tahunAktif && daftarTahun.includes(tahunAktif) ? tahunAktif : defaultTahun;

  const kartuList = React.useMemo<PengurusCardItem[]>(() => {
    const rows = (pengurusQuery.data || [])
      .filter((a) => Number(a.tahun) === activeYear && valStr(a.nama))
      .sort((a, b) => (a.urutan || 99) - (b.urutan || 99));

    const jab = (a: PengurusRow) => String(a.jabatan || "");
    const isWakil = (a: PengurusRow) => /wakil/i.test(jab(a)) && /osis/i.test(jab(a));
    const isKetua = (a: PengurusRow) =>
      /ketua/i.test(jab(a)) && /osis/i.test(jab(a)) && !/wakil/i.test(jab(a));

    const kartu: PengurusCardItem[] = [];
    const terpakai = new Set<number>();
    const rowKetua = rows.find(isKetua);
    const rowWakil = rows.find(isWakil);

    if (rowKetua || rowWakil) {
      for (const a of [rowKetua, rowWakil]) {
        if (!a) continue;
        terpakai.add(a.id);
        kartu.push({
          nama: a.nama,
          jabatan: a.jabatan || "Anggota OSIS",
          foto: a.foto || "",
          pimpinan: true,
          data: a,
        });
      }
    } else {
      const pimp = (pimpinanQuery.data || []).find((p) => Number(p.tahun) === activeYear);
      if (pimp) {
        const ketua = namaAsli(pimp.ketua_nama);
        const wakil = namaAsli(pimp.wakil_nama);
        if (ketua) {
          kartu.push({
            nama: ketua,
            jabatan: "Ketua OSIS",
            foto: pimp.ketua_foto || "",
            pimpinan: true,
            data: null,
          });
        }
        if (wakil) {
          kartu.push({
            nama: wakil,
            jabatan: "Wakil Ketua OSIS",
            foto: pimp.wakil_foto || "",
            pimpinan: true,
            data: null,
          });
        }
      }
    }

    for (const a of rows) {
      if (terpakai.has(a.id)) continue;
      kartu.push({
        nama: a.nama,
        jabatan: a.jabatan || "Anggota OSIS",
        foto: a.foto || "",
        pimpinan: false,
        data: a,
      });
    }
    return kartu;
  }, [pengurusQuery.data, pimpinanQuery.data, activeYear]);

  const selectedCard = selectedIndex !== null ? kartuList[selectedIndex] || null : null;

  const bolehEdit = (k: PengurusCardItem | null): boolean => {
    if (!k?.data?.id) return false;
    return k.data.id === milikId || superKuasa;
  };

  // Cleanup edit blob URL
  React.useEffect(() => {
    return () => {
      if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
    };
  }, [editPreviewUrl]);

  // Body scroll lock & Escape for modal
  React.useEffect(() => {
    if (!selectedCard) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditing(false);
        setSelectedIndex(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [selectedCard]);

  const closeModal = () => {
    setEditing(false);
    setEditFile(null);
    setHapusFoto(false);
    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
      setEditPreviewUrl("");
    }
    setSelectedIndex(null);
  };

  const startEdit = () => {
    if (!selectedCard || !bolehEdit(selectedCard) || !selectedCard.data) {
      toast.error("Kamu tidak boleh mengedit ini.");
      return;
    }
    const d = selectedCard.data;
    setEditForm({
      panggilan: valStr(d.panggilan || d.nama_panggilan),
      ttl: valStr(d.ttl || d.tempat_tanggal_lahir || d.tempat_lahir),
      kelas: valStr(d.kelas),
      visi: valStr(d.visi),
      misi: valStr(d.misi),
      motto: valStr(d.motto),
      wa: valStr(d.wa || d.whatsapp || d.no_wa),
      tiktok: valStr(d.tiktok),
      ig: valStr(d.ig || d.instagram),
    });
    setEditFile(null);
    setHapusFoto(false);
    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
      setEditPreviewUrl("");
    }
    setEditing(true);
  };

  const handlePickFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("File harus gambar.");
      return;
    }
    if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
    setEditFile(f);
    setHapusFoto(false);
    setEditPreviewUrl(URL.createObjectURL(f));
  };

  const handleHapusFotoPreview = () => {
    if (!window.confirm("Hapus foto profil ini?")) return;
    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
      setEditPreviewUrl("");
    }
    setEditFile(null);
    setHapusFoto(true);
    toast.info("Foto dihapus (tersimpan pas tekan Simpan)");
  };

  const handleSimpanEdit = async () => {
    if (!selectedCard?.data || !user?.id || !bolehEdit(selectedCard)) return;
    const d = selectedCard.data;
    const bersihMotto = editForm.motto.replace(/^"\s*|\s*"$/g, "").trim();
    const bio = {
      panggilan: editForm.panggilan.trim(),
      ttl: editForm.ttl.trim(),
      kelas: editForm.kelas.trim(),
      visi: editForm.visi.trim(),
      misi: editForm.misi.trim(),
      motto: bersihMotto,
      ig: editForm.ig.trim(),
      wa: editForm.wa.trim(),
      tiktok: editForm.tiktok.trim(),
    };

    const milikSendiri = d.id === milikId;
    const fotoAwal = d.foto || "";
    setSaving(true);
    try {
      let foto = fotoAwal;
      let fotoLamaBuang = "";
      if (editFile) {
        const ext = extDariFile(editFile, "jpg");
        const nextPath = `pengurus/pengurus-${d.tahun || activeYear}-${Date.now()}.${ext}`;
        await uploadMediaR2(editFile, nextPath);
        if (foto && foto !== nextPath) fotoLamaBuang = foto;
        foto = nextPath;
      } else if (hapusFoto) {
        if (foto) fotoLamaBuang = foto;
        foto = "";
      }

      if (milikSendiri) {
        await updatePengurusSendiri(user.id, d.id, { ...bio, foto });
      } else {
        await updatePengurus(user.id, d.id, {
          nama: "",
          jabatan: "",
          urutan: d.urutan ?? 99,
          foto,
          ...bio,
        });
      }

      if (fotoLamaBuang && fotoLamaBuang !== foto) {
        void hapusMediaR2(fotoLamaBuang).catch(() => {});
      }
      await queryClient.invalidateQueries({ queryKey: ["pengurus"] });
      toast.success("Biodatamu diperbarui!");
      setEditing(false);
      setEditFile(null);
      setHapusFoto(false);
      if (editPreviewUrl) {
        URL.revokeObjectURL(editPreviewUrl);
        setEditPreviewUrl("");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/BUKAN_MILIK|NO_AUTH/i.test(msg)) {
        toast.error("Kamu tidak boleh mengedit ini.");
      } else {
        toast.error("Gagal simpan: " + msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const renderModalTiles = (k: PengurusCardItem) => {
    const d = k.data || ({} as Partial<PengurusRow>);
    const panggilan = valStr(d.panggilan || d.nama_panggilan);
    const ttl = valStr(d.ttl || d.tempat_tanggal_lahir || d.tempat_lahir);
    const kelas = valStr(d.kelas);

    return (
      <>
        <div className="pg-pop-tile">
          <i className="fa-solid fa-user" />
          <div>
            <span>Nama Panggilan</span>
            {editing ? (
              <input
                type="text"
                className="admin-input"
                style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
                placeholder="Nama panggilan"
                value={editForm.panggilan}
                onChange={(e) => setEditForm((f) => ({ ...f, panggilan: e.target.value }))}
              />
            ) : panggilan ? (
              <p>{panggilan}</p>
            ) : (
              <p className="pg-belum">Belum diatur</p>
            )}
          </div>
        </div>

        <div className="pg-pop-tile">
          <i className="fa-solid fa-calendar-days" />
          <div>
            <span>Tempat, Tanggal Lahir</span>
            {editing ? (
              <input
                type="text"
                className="admin-input"
                style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
                placeholder="cth: Bandung, 12 Mei 2009"
                value={editForm.ttl}
                onChange={(e) => setEditForm((f) => ({ ...f, ttl: e.target.value }))}
              />
            ) : ttl ? (
              <p>{ttl}</p>
            ) : (
              <p className="pg-belum">Belum diatur</p>
            )}
          </div>
        </div>

        <div className="pg-pop-tile">
          <i className="fa-solid fa-graduation-cap" />
          <div>
            <span>Periode</span>
            <p>
              {activeYear}/{activeYear + 1}
            </p>
          </div>
        </div>

        <div className="pg-pop-tile">
          <i className="fa-solid fa-users" />
          <div>
            <span>Jabatan</span>
            <p>{k.jabatan}</p>
          </div>
        </div>

        <div className="pg-pop-tile">
          <i className="fa-solid fa-school" />
          <div>
            <span>Kelas</span>
            {editing ? (
              <input
                type="text"
                className="admin-input"
                style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
                placeholder="cth: XI RPL 1"
                value={editForm.kelas}
                onChange={(e) => setEditForm((f) => ({ ...f, kelas: e.target.value }))}
              />
            ) : kelas ? (
              <p>{kelas}</p>
            ) : (
              <p className="pg-belum">Belum diatur</p>
            )}
          </div>
        </div>
      </>
    );
  };

  return (
    <section className="view active" data-view="pengurus">
      <div className="wrap pengurus-wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Struktur Organisasi</div>
            <h2 className="sec-title">
              Pengurus <span className="red">OSIS</span>
            </h2>
            <p className="sec-sub">
              Keluarga besar Pengurus OSIS Tarpan One —{" "}
              <b>
                <span id="pengurusCount">{kartuList.length}</span> orang
              </b>
              .
            </p>
          </div>
          <div className="pengurus-bar">
            <label htmlFor="pengurusPeriode">
              <i className="fa-solid fa-calendar-days" /> Periode
            </label>
            <select
              id="pengurusPeriode"
              aria-label="Pilih periode"
              value={activeYear}
              onChange={(e) => setTahunAktif(Number(e.target.value))}
            >
              {daftarTahun.map((t) => (
                <option key={t} value={t}>
                  Periode {t}/{t + 1}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div id="pengurusList">
          {(pimpinanQuery.isLoading || pengurusQuery.isLoading) && kartuList.length === 0 ? (
            <div className="loading-block">
              <div className="spinner" />
              Memuat pengurus...
            </div>
          ) : (pimpinanQuery.isError || pengurusQuery.isError) && kartuList.length === 0 ? (
            <div className="loading-block">Gagal memuat data. Cek koneksi internet.</div>
          ) : kartuList.length === 0 ? (
            <div className="loading-block">
              Belum ada data pengurus periode {activeYear}/{activeYear + 1}.
            </div>
          ) : (
            kartuList.map((k, i) => {
              const inisial = String(k.nama || "?").trim().charAt(0).toUpperCase() || "?";
              const no = String(i + 1).padStart(2, "0");
              const d = k.data || ({} as Partial<PengurusRow>);
              const bioTiles = [
                {
                  label: "Panggilan",
                  val: valStr(d.panggilan || d.nama_panggilan),
                  icon: "fa-solid fa-user",
                },
                {
                  label: "TTL",
                  val: valStr(d.ttl || d.tempat_tanggal_lahir || d.tempat_lahir),
                  icon: "fa-solid fa-calendar-days",
                },
                { label: "Visi", val: valStr(d.visi), icon: "fa-solid fa-bullseye" },
                { label: "Misi", val: valStr(d.misi), icon: "fa-solid fa-flag" },
              ].filter((t) => Boolean(t.val));

              const imgKey = `pg-${activeYear}-${i}-${k.foto}`;
              const st = loadedImgs[imgKey];

              return (
                <article
                  key={`${activeYear}-${k.data?.id ?? i}-${k.nama}`}
                  className={`pg-card${k.pimpinan ? " pg-pimpinan" : ""}`}
                  onClick={() => {
                    setEditing(false);
                    setSelectedIndex(i);
                  }}
                >
                  <span className="pg-num">{no}</span>
                  <span className="pg-periode">
                    <i className="fa-solid fa-star" /> PENGURUS {activeYear}/{activeYear + 1}
                  </span>

                  <div className={`pg-foto media-muat mini${!k.foto || st ? " sudah-muat" : ""}`}>
                    {k.foto && st !== "err" ? (
                      <>
                        <img
                          src={getFoto(k.foto)}
                          alt={k.nama}
                          loading="lazy"
                          onLoad={() => setLoadedImgs((s) => ({ ...s, [imgKey]: "ok" }))}
                          onError={() => setLoadedImgs((s) => ({ ...s, [imgKey]: "err" }))}
                        />
                        <span className="media-muat-loading" aria-hidden="true">
                          <span className="spinner" />
                        </span>
                      </>
                    ) : (
                      <span className="pg-initial">{inisial}</span>
                    )}
                  </div>

                  <div className="pg-info">
                    <h3>{k.nama}</h3>
                    <p>{k.jabatan}</p>
                  </div>

                  {bioTiles.length > 0 && (
                    <div className="pg-bio">
                      {bioTiles.map((t) => (
                        <div className="pg-bio-item" key={t.label}>
                          <i className={t.icon} />
                          <div>
                            <span>{t.label}</span>
                            <p>{t.val}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="pg-more"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditing(false);
                      setSelectedIndex(i);
                    }}
                  >
                    LIHAT PROFIL LENGKAP <i className="fa-solid fa-arrow-right" />
                  </button>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* ===== BIODATA POPUP MODAL ===== */}
      {selectedCard && selectedIndex !== null && (() => {
        const d = selectedCard.data || ({} as Partial<PengurusRow>);
        const visi = valStr(d.visi);
        const misi = valStr(d.misi);
        const motto = valStr(d.motto);
        const ig = valStr(d.ig || d.instagram);
        const wa = valStr(d.wa || d.whatsapp || d.no_wa);
        const tiktok = valStr(d.tiktok);
        const lIg = linkIg(ig);
        const lWa = linkWa(wa);
        const lTt = linkTiktok(tiktok);
        const misiList = misi
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const inisial = String(selectedCard.nama || "?").trim().charAt(0).toUpperCase() || "?";
        const no = String(selectedIndex + 1).padStart(2, "0");

        const shownFotoSrc = editing
          ? hapusFoto
            ? ""
            : editPreviewUrl || (selectedCard.foto ? getFoto(selectedCard.foto) : "")
          : selectedCard.foto
            ? getFoto(selectedCard.foto)
            : "";

        return (
          <div className={`struktur-modal${editing ? " pg-editing" : ""}`} id="pengurusModal">
            <div className="struktur-modal-bg" onClick={closeModal} />
            <div className="struktur-modal-box pg-pop-box">
              <div className="struktur-head">
                <h4>Biodata Pengurus</h4>
                <div className="pg-head-btns">
                  {bolehEdit(selectedCard) && !editing && (
                    <button
                      type="button"
                      className="struktur-edit"
                      id="pgHeadEdit"
                      aria-label="Edit biodata"
                      title="Edit biodata"
                      onClick={startEdit}
                    >
                      <i className="fa-solid fa-pen" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="struktur-close"
                    aria-label="Tutup"
                    onClick={closeModal}
                  >
                    &times;
                  </button>
                </div>
              </div>

              <div className="struktur-modal-body" id="pgBody">
                <div className="pg-pop-top">
                  <div className="pg-pop-foto-wrap">
                    <span className="pg-pop-no">{no}</span>
                    <div className="pg-pop-foto media-muat mini sudah-muat">
                      {shownFotoSrc ? (
                        <img src={shownFotoSrc} alt={selectedCard.nama} />
                      ) : (
                        <span className="pg-initial">{inisial}</span>
                      )}
                    </div>

                    {editing && (
                      <>
                        <label id="pgEditCam" className="pg-edit-cam" title="Ganti foto">
                          <i className="fa-solid fa-camera" />
                          <input
                            type="file"
                            id="pgEditFile"
                            accept="image/*"
                            onChange={handlePickFoto}
                          />
                        </label>
                        {shownFotoSrc && (
                          <button
                            type="button"
                            id="pgEditDel"
                            className="pg-edit-del"
                            title="Hapus foto"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleHapusFotoPreview();
                            }}
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <div className="pg-pop-main">
                    <p className="pg-pop-jab">{selectedCard.jabatan}</p>
                    <h3 className="pg-pop-nama">{selectedCard.nama}</h3>
                    <p className="pg-pop-sub">Pengurus OSIS Tarpan One</p>
                    <div className="pg-pop-rule" />

                    {editing ? (
                      <div className="pg-pop-medsos">
                        <span className="pg-pop-sos-in">
                          <i className="fa-brands fa-whatsapp" />
                          <input
                            maxLength={40}
                            placeholder="Nomor WA"
                            value={editForm.wa}
                            onChange={(e) => setEditForm((f) => ({ ...f, wa: e.target.value }))}
                          />
                        </span>
                        <span className="pg-pop-sos-in">
                          <i className="fa-brands fa-tiktok" />
                          <input
                            maxLength={120}
                            placeholder="Username"
                            value={editForm.tiktok}
                            onChange={(e) => setEditForm((f) => ({ ...f, tiktok: e.target.value }))}
                          />
                        </span>
                        <span className="pg-pop-sos-in">
                          <i className="fa-brands fa-instagram" />
                          <input
                            maxLength={120}
                            placeholder="Username"
                            value={editForm.ig}
                            onChange={(e) => setEditForm((f) => ({ ...f, ig: e.target.value }))}
                          />
                        </span>
                      </div>
                    ) : lWa || lTt || lIg ? (
                      <div className="pg-pop-medsos">
                        {lWa && (
                          <a href={lWa} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-whatsapp" /> {wa}
                          </a>
                        )}
                        {lTt && (
                          <a href={lTt} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-tiktok" /> {userTiktok(tiktok)}
                          </a>
                        )}
                        {lIg && (
                          <a href={lIg} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-instagram" /> {userIg(ig)}
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="pg-pop-medsos">
                        <span className="pg-pop-off">
                          <i className="fa-brands fa-whatsapp" /> Belum diatur
                        </span>
                        <span className="pg-pop-off">
                          <i className="fa-brands fa-tiktok" /> Belum diatur
                        </span>
                        <span className="pg-pop-off">
                          <i className="fa-brands fa-instagram" /> Belum diatur
                        </span>
                      </div>
                    )}

                    <div className="pg-pop-tiles pg-pop-tiles-desktop">
                      {renderModalTiles(selectedCard)}
                    </div>
                  </div>
                </div>

                <div className="pg-pop-tiles pg-pop-tiles-mobile">
                  {renderModalTiles(selectedCard)}
                </div>

                <div className="pg-pop-vm">
                  <div className="pg-pop-vm-card">
                    <h5>
                      <i className="fa-solid fa-bullseye" /> VISI
                    </h5>
                    <div className="pg-pop-visi">
                      {editing ? (
                        <textarea
                          className="admin-input admin-textarea"
                          rows={3}
                          placeholder="Tulis visi..."
                          value={editForm.visi}
                          onChange={(e) => setEditForm((f) => ({ ...f, visi: e.target.value }))}
                        />
                      ) : visi ? (
                        <p>{visi}</p>
                      ) : (
                        <p className="pg-belum">Belum diatur</p>
                      )}
                    </div>
                  </div>

                  <div className="pg-pop-vm-card">
                    <h5>
                      <i className="fa-solid fa-flag" /> MISI
                    </h5>
                    <div className="pg-pop-misi">
                      {editing ? (
                        <textarea
                          className="admin-input admin-textarea"
                          rows={4}
                          placeholder="Satu poin misi per baris..."
                          value={editForm.misi}
                          onChange={(e) => setEditForm((f) => ({ ...f, misi: e.target.value }))}
                        />
                      ) : misiList.length > 0 ? (
                        <ul>
                          {misiList.map((m, idx) => (
                            <li key={idx}>{m}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="pg-belum">Belum diatur</p>
                      )}
                    </div>
                  </div>
                </div>

                {(motto || editing) && (
                  <div className="pg-pop-motto">
                    <i className="fa-solid fa-quote-left" />
                    {editing ? (
                      <input
                        type="text"
                        className="admin-input"
                        placeholder="Tulis motto..."
                        value={editForm.motto}
                        onChange={(e) => setEditForm((f) => ({ ...f, motto: e.target.value }))}
                      />
                    ) : (
                      <p>&ldquo;{motto}&rdquo;</p>
                    )}
                  </div>
                )}

                {editing && (
                  <div className="pg-edit-actions" id="pgEditBar">
                    <button
                      type="button"
                      className="btn btn-white"
                      disabled={saving}
                      onClick={() => setEditing(false)}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className="btn btn-red"
                      disabled={saving}
                      onClick={() => void handleSimpanEdit()}
                    >
                      {saving ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin" /> Menyimpan...
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-floppy-disk" /> Simpan
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
