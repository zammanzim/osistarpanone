import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  GraduationCap,
  Loader2,
  Pencil,
  Quote,
  RotateCcw,
  Save,
  School,
  Search,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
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
  key: string;
  orderNo: number;
  nama: string;
  jabatan: string;
  kategori: string;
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

function kategoriJabatan(jabatan: string): string {
  const raw = jabatan.trim();
  if (/ketua|wakil|sekretaris|bendahara|humas/i.test(raw)) return "BPH";
  return raw || "Pengurus";
}

function getInisial(nama: string): string {
  const parts = nama
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

function buildEditForm(d: PengurusRow): BioEditState {
  return {
    panggilan: valStr(d.panggilan || d.nama_panggilan),
    ttl: valStr(d.ttl || d.tempat_tanggal_lahir || d.tempat_lahir),
    kelas: valStr(d.kelas),
    visi: valStr(d.visi),
    misi: valStr(d.misi),
    motto: valStr(d.motto),
    wa: valStr(d.wa || d.whatsapp || d.no_wa),
    tiktok: valStr(d.tiktok),
    ig: valStr(d.ig || d.instagram),
  };
}

export default function PengurusPage() {
  const { user, isOsis, isSuper, bisa } = useAuth();
  const queryClient = useQueryClient();

  const [tahunAktif, setTahunAktif] = React.useState<number | null>(null);
  const [search, setSearch] = React.useState("");
  const [divisiFilter, setDivisiFilter] = React.useState("semua");
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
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

  // Reset filter bidang saat pindah periode
  React.useEffect(() => {
    setDivisiFilter("semua");
  }, [activeYear]);

  const kartuList = React.useMemo<PengurusCardItem[]>(() => {
    const rows = (pengurusQuery.data || [])
      .filter((a) => Number(a.tahun) === activeYear && valStr(a.nama))
      .sort((a, b) => (a.urutan || 99) - (b.urutan || 99));

    const jab = (a: PengurusRow) => String(a.jabatan || "");
    const isWakil = (a: PengurusRow) => /wakil/i.test(jab(a)) && /osis/i.test(jab(a));
    const isKetua = (a: PengurusRow) =>
      /ketua/i.test(jab(a)) && /osis/i.test(jab(a)) && !/wakil/i.test(jab(a));

    const raw: Array<Omit<PengurusCardItem, "orderNo">> = [];
    const terpakai = new Set<number>();
    const rowKetua = rows.find(isKetua);
    const rowWakil = rows.find(isWakil);

    if (rowKetua || rowWakil) {
      for (const a of [rowKetua, rowWakil]) {
        if (!a) continue;
        terpakai.add(a.id);
        const j = a.jabatan || "Anggota OSIS";
        raw.push({
          key: `p-${activeYear}-${a.id}`,
          nama: a.nama,
          jabatan: j,
          kategori: kategoriJabatan(j),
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
          raw.push({
            key: `l-${activeYear}-ketua`,
            nama: ketua,
            jabatan: "Ketua OSIS",
            kategori: "BPH",
            foto: pimp.ketua_foto || "",
            pimpinan: true,
            data: null,
          });
        }
        if (wakil) {
          raw.push({
            key: `l-${activeYear}-wakil`,
            nama: wakil,
            jabatan: "Wakil Ketua OSIS",
            kategori: "BPH",
            foto: pimp.wakil_foto || "",
            pimpinan: true,
            data: null,
          });
        }
      }
    }

    for (const a of rows) {
      if (terpakai.has(a.id)) continue;
      const j = a.jabatan || "Anggota OSIS";
      raw.push({
        key: `p-${activeYear}-${a.id}`,
        nama: a.nama,
        jabatan: j,
        kategori: kategoriJabatan(j),
        foto: a.foto || "",
        pimpinan: false,
        data: a,
      });
    }

    return raw.map((item, idx) => ({ ...item, orderNo: idx + 1 }));
  }, [pengurusQuery.data, pimpinanQuery.data, activeYear]);

  // Daftar chip kategori bidang (BPH duluan, lalu unik sesuai kemunculan)
  const kategoriChips = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const k of kartuList) {
      counts.set(k.kategori, (counts.get(k.kategori) || 0) + 1);
    }
    const entries = Array.from(counts.entries());
    entries.sort((a, b) => {
      if (a[0] === "BPH") return -1;
      if (b[0] === "BPH") return 1;
      return 0;
    });
    return entries;
  }, [kartuList]);

  const activeKategori =
    divisiFilter === "semua" || kategoriChips.some(([k]) => k === divisiFilter)
      ? divisiFilter
      : "semua";

  const trimmedQuery = search.trim().toLowerCase();

  const filteredCards = React.useMemo(() => {
    return kartuList.filter((k) => {
      if (activeKategori !== "semua" && k.kategori !== activeKategori) return false;
      if (!trimmedQuery) return true;
      const d = k.data;
      const hay = [
        k.nama,
        k.jabatan,
        k.kategori,
        valStr(d?.panggilan || d?.nama_panggilan),
        valStr(d?.kelas),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(trimmedQuery);
    });
  }, [kartuList, activeKategori, trimmedQuery]);

  const isDefaultView = activeKategori === "semua" && !trimmedQuery;
  const leaderCards = isDefaultView ? filteredCards.filter((k) => k.pimpinan) : [];
  const rosterCards = isDefaultView ? filteredCards.filter((k) => !k.pimpinan) : filteredCards;

  const myCard = React.useMemo(
    () => (milikId ? kartuList.find((k) => k.data?.id === milikId) || null : null),
    [kartuList, milikId],
  );

  // Selected card mengacu ke key unik agar tidak meleset saat refetch/filter
  const navPool = filteredCards.some((k) => k.key === selectedKey) ? filteredCards : kartuList;
  const selectedIdx = selectedKey ? navPool.findIndex((k) => k.key === selectedKey) : -1;
  const selectedCard = selectedIdx >= 0 ? navPool[selectedIdx] : null;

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

  const resetEditState = React.useCallback(() => {
    setEditing(false);
    setEditFile(null);
    setHapusFoto(false);
    setEditPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
  }, []);

  const closeModal = React.useCallback(() => {
    resetEditState();
    setSelectedKey(null);
  }, [resetEditState]);

  const openCard = (card: PengurusCardItem) => {
    resetEditState();
    setSelectedKey(card.key);
  };

  const navigateModal = React.useCallback(
    (delta: number) => {
      if (editing || navPool.length <= 1 || selectedIdx < 0) return;
      const nextIdx = (selectedIdx + delta + navPool.length) % navPool.length;
      resetEditState();
      setSelectedKey(navPool[nextIdx].key);
    },
    [editing, navPool, selectedIdx, resetEditState],
  );

  // Body scroll lock & Keyboard (Escape / ArrowLeft / ArrowRight)
  React.useEffect(() => {
    if (!selectedCard) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeModal();
        return;
      }
      if (editing) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") navigateModal(-1);
      if (e.key === "ArrowRight") navigateModal(1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [selectedCard, editing, closeModal, navigateModal]);

  const startEdit = (target?: PengurusCardItem | null) => {
    const card = target ?? selectedCard;
    if (!card || !bolehEdit(card) || !card.data) {
      toast.error("Kamu tidak boleh mengedit ini.");
      return;
    }
    setSelectedKey(card.key);
    setEditForm(buildEditForm(card.data));
    setEditFile(null);
    setHapusFoto(false);
    setEditPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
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
      toast.success("Biodata diperbarui!");
      resetEditState();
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

  const renderFoto = (
    card: PengurusCardItem,
    scope: string,
  ) => {
    const imgKey = `${scope}-${activeYear}-${card.key}-${card.foto}`;
    const st = loadedImgs[imgKey];
    if (!card.foto || st === "err") {
      return <span className="pg-fallback">{getInisial(card.nama)}</span>;
    }
    return (
      <>
        {!st && (
          <span className="pg-card-loading" aria-hidden="true">
            <span className="spinner" />
          </span>
        )}
        <img
          src={getFoto(card.foto)}
          alt={card.nama}
          loading="lazy"
          onLoad={() => setLoadedImgs((s) => ({ ...s, [imgKey]: "ok" }))}
          onError={() => setLoadedImgs((s) => ({ ...s, [imgKey]: "err" }))}
        />
      </>
    );
  };

  const hasActiveFilter = activeKategori !== "semua" || Boolean(trimmedQuery);
  const isLoadingInit =
    (pimpinanQuery.isLoading || pengurusQuery.isLoading) && kartuList.length === 0;
  const isErrorInit =
    (pimpinanQuery.isError || pengurusQuery.isError) && kartuList.length === 0;

  return (
    <section className="view active" data-view="pengurus">
      <div className="wrap pg-wrap">
        {/* Header Editorial */}
        <header className="pg-head">
          <div className="pg-head-copy">
            <div className="pg-kicker">Struktur Organisasi</div>
            <h1 className="pg-title">
              Pengurus <span>OSIS</span>
            </h1>
            <p className="pg-sub">
              Keluarga besar Pengurus OSIS Tarpan One periode{" "}
              <strong>
                {activeYear}/{activeYear + 1}
              </strong>{" "}
              —{" "}
              <strong>
                <span id="pengurusCount">{kartuList.length}</span> orang
              </strong>
              .
            </p>
          </div>
          {myCard && (
            <button
              type="button"
              className="pg-self-btn"
              onClick={() => startEdit(myCard)}
            >
              <Pencil size={15} strokeWidth={2.5} />
              <span>Edit Profil Saya</span>
            </button>
          )}
        </header>

        {/* Control Bar: Search + Periode + Chip Bidang */}
        <div className="pg-controls">
          <div className="pg-toolbar">
            <label className="pg-search" aria-label="Cari pengurus">
              <Search className="pg-search-icon" size={17} strokeWidth={2.6} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, panggilan, jabatan, atau kelas..."
              />
              {search && (
                <button
                  type="button"
                  className="pg-search-clear"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearch("")}
                >
                  <X size={14} strokeWidth={2.6} />
                </button>
              )}
            </label>

            <div className="pg-select-wrap">
              <Calendar className="pg-select-icon" size={16} strokeWidth={2.5} />
              <select
                id="pengurusPeriode"
                className="pg-select"
                aria-label="Pilih periode"
                value={activeYear}
                onChange={(e) => {
                  setTahunAktif(Number(e.target.value));
                  setSelectedKey(null);
                  resetEditState();
                }}
              >
                {daftarTahun.map((t) => (
                  <option key={t} value={t}>
                    Periode {t}/{t + 1}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {kategoriChips.length >= 2 && (
            <div className="pg-chips" role="tablist" aria-label="Filter bidang pengurus">
              <button
                type="button"
                role="tab"
                aria-selected={activeKategori === "semua"}
                className={`pg-chip${activeKategori === "semua" ? " is-active" : ""}`}
                onClick={() => setDivisiFilter("semua")}
              >
                <span>Semua</span>
                <span className="pg-chip-count">{kartuList.length}</span>
              </button>
              {kategoriChips.map(([kat, count]) => (
                <button
                  key={kat}
                  type="button"
                  role="tab"
                  aria-selected={activeKategori === kat}
                  className={`pg-chip${activeKategori === kat ? " is-active" : ""}`}
                  onClick={() => setDivisiFilter(kat)}
                >
                  <span>{kat}</span>
                  <span className="pg-chip-count">{count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Konten Utama */}
        {isLoadingInit ? (
          <div className="loading-block">
            <div className="spinner" />
            Memuat pengurus...
          </div>
        ) : isErrorInit ? (
          <div className="pg-empty">
            <Users size={28} strokeWidth={2.2} />
            <h3>Gagal memuat data pengurus</h3>
            <p>Periksa koneksi internetmu lalu coba muat ulang halaman.</p>
          </div>
        ) : kartuList.length === 0 ? (
          <div className="pg-empty">
            <Users size={28} strokeWidth={2.2} />
            <h3>Belum ada data pengurus</h3>
            <p>
              Data pengurus untuk periode {activeYear}/{activeYear + 1} belum tersedia.
            </p>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="pg-empty">
            <Search size={28} strokeWidth={2.2} />
            <h3>Pengurus tidak ditemukan</h3>
            <p>Tidak ada hasil yang cocok dengan pencarian atau filter bidang saat ini.</p>
            <button
              type="button"
              className="pg-reset-btn"
              onClick={() => {
                setSearch("");
                setDivisiFilter("semua");
              }}
            >
              <RotateCcw size={14} strokeWidth={2.5} />
              <span>Reset Filter</span>
            </button>
          </div>
        ) : (
          <>
            {/* Spotlight Pimpinan (Ketua & Wakil) */}
            {leaderCards.length > 0 && (
              <div className="pg-section">
                <div className="pg-section-head">
                  <div className="pg-section-title">
                    <span className="pg-section-dot" aria-hidden="true" />
                    <span>Pimpinan OSIS</span>
                  </div>
                  <span className="pg-section-meta">
                    Periode {activeYear}/{activeYear + 1}
                  </span>
                </div>
                <div className={`pg-leaders${leaderCards.length === 1 ? " is-single" : ""}`}>
                  {leaderCards.map((k) => {
                    const d = k.data;
                    const panggilan = valStr(d?.panggilan || d?.nama_panggilan);
                    const kelas = valStr(d?.kelas);
                    const quote = valStr(d?.motto) || valStr(d?.visi);
                    const isWakil = /wakil/i.test(k.jabatan);
                    const isMine = Boolean(milikId && d?.id === milikId);
                    const metaText = [kelas, panggilan ? `"${panggilan}"` : ""]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <button
                        type="button"
                        key={k.key}
                        className="pg-leader-card"
                        onClick={() => openCard(k)}
                      >
                        <div className="pg-leader-media">{renderFoto(k, "leader")}</div>
                        <div className="pg-leader-body">
                          <div className="pg-leader-badges">
                            <span className={`pg-role-pill${isWakil ? " is-wakil" : ""}`}>
                              <Sparkles size={11} strokeWidth={2.6} />
                              <span>{k.jabatan}</span>
                            </span>
                            {isMine && <span className="pg-self-badge">Saya</span>}
                          </div>
                          <h2 className="pg-leader-name">{k.nama}</h2>
                          {metaText && <p className="pg-leader-meta">{metaText}</p>}
                          {quote && <p className="pg-leader-quote">&ldquo;{quote}&rdquo;</p>}
                          <span className="pg-leader-cta">
                            <span>Lihat Profil</span>
                            <ArrowUpRight size={14} strokeWidth={2.8} />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Grid Roster Pengurus */}
            {rosterCards.length > 0 && (
              <div className="pg-section">
                <div className="pg-section-head">
                  <div className="pg-section-title">
                    <span className="pg-section-dot is-yellow" aria-hidden="true" />
                    <span>
                      {hasActiveFilter
                        ? activeKategori === "semua"
                          ? "Hasil Pencarian"
                          : activeKategori
                        : "Jajaran Pengurus"}
                    </span>
                  </div>
                  <span className="pg-section-meta">{rosterCards.length} orang</span>
                </div>
                <div className="pg-grid" id="pengurusList">
                  {rosterCards.map((k) => {
                    const no = String(k.orderNo).padStart(2, "0");
                    const d = k.data;
                    const kelas = valStr(d?.kelas);
                    const panggilan = valStr(d?.panggilan || d?.nama_panggilan);
                    const isMine = Boolean(milikId && d?.id === milikId);
                    const footText =
                      kelas || panggilan || `${activeYear}/${activeYear + 1}`;

                    return (
                      <button
                        type="button"
                        key={k.key}
                        className="pg-card"
                        onClick={() => openCard(k)}
                      >
                        <div className="pg-card-media">
                          <span className="pg-card-num">{no}</span>
                          {isMine && (
                            <span className="pg-self-badge pg-card-self">Saya</span>
                          )}
                          {renderFoto(k, "grid")}
                        </div>
                        <div className="pg-card-body">
                          <span className="pg-card-role">{k.jabatan}</span>
                          <h3 className="pg-card-name">{k.nama}</h3>
                          <div className="pg-card-foot">
                            <span className="pg-card-sub">{footText}</span>
                            <span className="pg-card-arrow" aria-hidden="true">
                              <ArrowUpRight size={13} strokeWidth={2.7} />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ===== MODAL BIODATA EDITORIAL ===== */}
      {selectedCard && (() => {
        const d = selectedCard.data;
        const panggilan = valStr(d?.panggilan || d?.nama_panggilan);
        const ttl = valStr(d?.ttl || d?.tempat_tanggal_lahir || d?.tempat_lahir);
        const kelas = valStr(d?.kelas);
        const visi = valStr(d?.visi);
        const misi = valStr(d?.misi);
        const motto = valStr(d?.motto);
        const ig = valStr(d?.ig || d?.instagram);
        const wa = valStr(d?.wa || d?.whatsapp || d?.no_wa);
        const tiktok = valStr(d?.tiktok);
        const lIg = linkIg(ig);
        const lWa = linkWa(wa);
        const lTt = linkTiktok(tiktok);
        const misiList = misi
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const no = String(selectedCard.orderNo).padStart(2, "0");

        const shownFotoSrc = editing
          ? hapusFoto
            ? ""
            : editPreviewUrl || (selectedCard.foto ? getFoto(selectedCard.foto) : "")
          : selectedCard.foto
            ? getFoto(selectedCard.foto)
            : "";

        const hasExtraBio = Boolean(panggilan || ttl || kelas || visi || misi || motto);
        const hasAnySocial = Boolean(lWa || lTt || lIg);
        const subParts = [
          panggilan ? `"${panggilan}"` : "",
          kelas,
          `Periode ${activeYear}/${activeYear + 1}`,
        ].filter(Boolean);

        return (
          <div className={`struktur-modal${editing ? " pg-editing" : ""}`} id="pengurusModal">
            <div className="struktur-modal-bg" onClick={closeModal} />
            <div className="struktur-modal-box pg-modal-box" role="dialog" aria-modal="true" aria-label={`Biodata ${selectedCard.nama}`}>
              <div className="struktur-head">
                <div className="pg-modal-head-left">
                  <h4>{editing ? "Edit Biodata" : "Biodata Pengurus"}</h4>
                  {navPool.length > 1 && (
                    <span className="pg-modal-counter">
                      {String(selectedIdx + 1).padStart(2, "0")} /{" "}
                      {String(navPool.length).padStart(2, "0")}
                    </span>
                  )}
                </div>

                <div className="pg-modal-head-btns">
                  {navPool.length > 1 && !editing && (
                    <div className="struktur-head-btns">
                      <button
                        type="button"
                        className="struktur-nav"
                        aria-label="Pengurus sebelumnya"
                        title="Sebelumnya (←)"
                        onClick={() => navigateModal(-1)}
                      >
                        <ChevronLeft size={16} strokeWidth={2.7} />
                      </button>
                      <button
                        type="button"
                        className="struktur-nav"
                        aria-label="Pengurus berikutnya"
                        title="Berikutnya (→)"
                        onClick={() => navigateModal(1)}
                      >
                        <ChevronRight size={16} strokeWidth={2.7} />
                      </button>
                    </div>
                  )}
                  {bolehEdit(selectedCard) && !editing && (
                    <button
                      type="button"
                      className="pg-modal-edit-btn"
                      aria-label="Edit biodata"
                      title="Edit biodata"
                      onClick={() => startEdit(selectedCard)}
                    >
                      <Pencil size={14} strokeWidth={2.6} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="struktur-close"
                    aria-label="Tutup"
                    onClick={closeModal}
                  >
                    <X size={18} strokeWidth={2.8} />
                  </button>
                </div>
              </div>

              <div className="struktur-modal-body" data-lenis-prevent>
                <div className="pg-modal-grid">
                  {/* Kolom kiri: Foto & Medsos */}
                  <aside className="pg-modal-aside">
                    <div className="pg-modal-photo-wrap">
                      <span className="pg-modal-no">{no}</span>
                      <div className="pg-modal-photo">
                        {shownFotoSrc ? (
                          <img src={shownFotoSrc} alt={selectedCard.nama} />
                        ) : (
                          <span className="pg-fallback">{getInisial(selectedCard.nama)}</span>
                        )}
                      </div>
                      {!editing && (
                        <span className="pg-modal-period-pill">
                          {activeYear}/{activeYear + 1}
                        </span>
                      )}
                      {editing && (
                        <>
                          <label className="pg-modal-cam" title="Ganti foto">
                            <Camera size={17} strokeWidth={2.4} />
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handlePickFoto}
                            />
                          </label>
                          {shownFotoSrc && (
                            <button
                              type="button"
                              className="pg-modal-del-photo"
                              title="Hapus foto"
                              aria-label="Hapus foto"
                              onClick={handleHapusFotoPreview}
                            >
                              <Trash2 size={16} strokeWidth={2.4} />
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {editing ? (
                      <div className="pg-modal-socials">
                        <label className="pg-social-input" aria-label="Nomor WhatsApp">
                          <i className="fa-brands fa-whatsapp" />
                          <input
                            maxLength={40}
                            placeholder="Nomor WA"
                            value={editForm.wa}
                            onChange={(e) => setEditForm((f) => ({ ...f, wa: e.target.value }))}
                          />
                        </label>
                        <label className="pg-social-input" aria-label="Username TikTok">
                          <i className="fa-brands fa-tiktok" />
                          <input
                            maxLength={120}
                            placeholder="Username TikTok"
                            value={editForm.tiktok}
                            onChange={(e) => setEditForm((f) => ({ ...f, tiktok: e.target.value }))}
                          />
                        </label>
                        <label className="pg-social-input" aria-label="Username Instagram">
                          <i className="fa-brands fa-instagram" />
                          <input
                            maxLength={120}
                            placeholder="Username Instagram"
                            value={editForm.ig}
                            onChange={(e) => setEditForm((f) => ({ ...f, ig: e.target.value }))}
                          />
                        </label>
                      </div>
                    ) : hasAnySocial ? (
                      <div className="pg-modal-socials">
                        {lWa && (
                          <a className="pg-social-link" href={lWa} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-whatsapp" />
                            <span>{wa}</span>
                          </a>
                        )}
                        {lTt && (
                          <a className="pg-social-link" href={lTt} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-tiktok" />
                            <span>{userTiktok(tiktok)}</span>
                          </a>
                        )}
                        {lIg && (
                          <a className="pg-social-link" href={lIg} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-instagram" />
                            <span>{userIg(ig)}</span>
                          </a>
                        )}
                      </div>
                    ) : null}
                  </aside>

                  {/* Kolom kanan: Biodata */}
                  <div className="pg-modal-main">
                    <div className="pg-modal-identity">
                      <p className="pg-modal-jab">{selectedCard.jabatan}</p>
                      <h3 className="pg-modal-name">{selectedCard.nama}</h3>
                      <p className="pg-modal-sub">{subParts.join(" · ")}</p>
                    </div>

                    {editing ? (
                      <>
                        <div className="pg-modal-tiles">
                          <div className="pg-modal-tile">
                            <User className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                            <div>
                              <label htmlFor="pgInPanggilan">Nama Panggilan</label>
                              <input
                                id="pgInPanggilan"
                                type="text"
                                className="pg-inline-input"
                                placeholder="Nama panggilan"
                                value={editForm.panggilan}
                                onChange={(e) =>
                                  setEditForm((f) => ({ ...f, panggilan: e.target.value }))
                                }
                              />
                            </div>
                          </div>
                          <div className="pg-modal-tile">
                            <Calendar className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                            <div>
                              <label htmlFor="pgInTtl">Tempat, Tanggal Lahir</label>
                              <input
                                id="pgInTtl"
                                type="text"
                                className="pg-inline-input"
                                placeholder="cth: Bandung, 12 Mei 2009"
                                value={editForm.ttl}
                                onChange={(e) =>
                                  setEditForm((f) => ({ ...f, ttl: e.target.value }))
                                }
                              />
                            </div>
                          </div>
                          <div className="pg-modal-tile">
                            <School className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                            <div>
                              <label htmlFor="pgInKelas">Kelas</label>
                              <input
                                id="pgInKelas"
                                type="text"
                                className="pg-inline-input"
                                placeholder="cth: XI RPL 1"
                                value={editForm.kelas}
                                onChange={(e) =>
                                  setEditForm((f) => ({ ...f, kelas: e.target.value }))
                                }
                              />
                            </div>
                          </div>
                          <div className="pg-modal-tile">
                            <GraduationCap className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                            <div>
                              <span>Periode</span>
                              <p>
                                {activeYear}/{activeYear + 1}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="pg-vm-box">
                          <h5>
                            <Quote size={14} strokeWidth={2.5} /> Motto
                          </h5>
                          <input
                            type="text"
                            className="pg-inline-input"
                            placeholder="Tulis motto hidup..."
                            value={editForm.motto}
                            onChange={(e) => setEditForm((f) => ({ ...f, motto: e.target.value }))}
                          />
                        </div>

                        <div className="pg-modal-vm">
                          <div className="pg-vm-box">
                            <h5>
                              <Compass size={14} strokeWidth={2.5} /> Visi
                            </h5>
                            <textarea
                              className="pg-inline-input"
                              rows={3}
                              placeholder="Tulis visi..."
                              value={editForm.visi}
                              onChange={(e) =>
                                setEditForm((f) => ({ ...f, visi: e.target.value }))
                              }
                            />
                          </div>
                          <div className="pg-vm-box">
                            <h5>
                              <Flag size={14} strokeWidth={2.5} /> Misi
                            </h5>
                            <textarea
                              className="pg-inline-input"
                              rows={4}
                              placeholder="Satu poin misi per baris..."
                              value={editForm.misi}
                              onChange={(e) =>
                                setEditForm((f) => ({ ...f, misi: e.target.value }))
                              }
                            />
                          </div>
                        </div>
                      </>
                    ) : !hasExtraBio ? (
                      <div className="pg-modal-empty">
                        Biodata lengkap belum diisi untuk periode ini.
                      </div>
                    ) : (
                      <>
                        {(panggilan || ttl || kelas) && (
                          <div className="pg-modal-tiles">
                            {panggilan && (
                              <div className="pg-modal-tile">
                                <User className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                                <div>
                                  <span>Panggilan</span>
                                  <p>{panggilan}</p>
                                </div>
                              </div>
                            )}
                            {ttl && (
                              <div className="pg-modal-tile">
                                <Calendar className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                                <div>
                                  <span>Tempat, Tanggal Lahir</span>
                                  <p>{ttl}</p>
                                </div>
                              </div>
                            )}
                            {kelas && (
                              <div className="pg-modal-tile">
                                <School className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                                <div>
                                  <span>Kelas</span>
                                  <p>{kelas}</p>
                                </div>
                              </div>
                            )}
                            <div className="pg-modal-tile">
                              <GraduationCap className="pg-modal-tile-icon" size={16} strokeWidth={2.4} />
                              <div>
                                <span>Periode</span>
                                <p>
                                  {activeYear}/{activeYear + 1}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {motto && (
                          <div className="pg-modal-motto">
                            <Quote className="pg-modal-motto-icon" size={18} strokeWidth={2.4} />
                            <p>&ldquo;{motto}&rdquo;</p>
                          </div>
                        )}

                        {(visi || misiList.length > 0) && (
                          <div
                            className={`pg-modal-vm${visi && misiList.length > 0 ? "" : " is-single"}`}
                          >
                            {visi && (
                              <div className="pg-vm-box">
                                <h5>
                                  <Compass size={14} strokeWidth={2.5} /> Visi
                                </h5>
                                <div className="pg-vm-surface">{visi}</div>
                              </div>
                            )}
                            {misiList.length > 0 && (
                              <div className="pg-vm-box">
                                <h5>
                                  <Flag size={14} strokeWidth={2.5} /> Misi
                                </h5>
                                <div className="pg-vm-surface">
                                  <ul className="pg-vm-list">
                                    {misiList.map((m, idx) => (
                                      <li key={idx}>{m}</li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {editing && (
                  <div className="pg-modal-actions" id="pgEditBar">
                    <button
                      type="button"
                      className="btn btn-white"
                      disabled={saving}
                      onClick={resetEditState}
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
                          <Loader2 size={15} className="animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <>
                          <Save size={15} strokeWidth={2.5} />
                          <span>Simpan</span>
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
