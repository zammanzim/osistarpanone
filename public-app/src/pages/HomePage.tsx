import * as React from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getPengurus,
  getPimpinan,
  getSekbid,
  hapusPengurus,
  hapusPimpinan,
  labelTahun,
  simpanPimpinan,
  type PengurusRow,
  type PimpinanRow,
} from "@/api/home";
import { KegiatanSection } from "@/components/home/KegiatanSection";
import { PrestasiSection } from "@/components/home/PrestasiSection";
import { StrukturModal } from "@/components/home/StrukturModal";
import { useAuth } from "@/contexts/AuthContext";
import { EditableText, useSiteEdit } from "@/contexts/SiteEditContext";
import { extDariFile, getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

interface ShellOutletContext {
  visitorTodayCount?: number;
}

const MAKNA_LOGO_ITEMS = [
  {
    area: "perisai",
    num: "01",
    titleKey: "logo_1_title",
    titleFallback: "Perisai",
    descKey: "logo_1_desc",
    descFallback: "Bentuk perisai melambangkan keteguhan dan perlindungan.",
    mdescKey: "logo_1_mdesc",
    mdescFallback: "Keteguhan dan perlindungan.",
  },
  {
    area: "osis",
    num: "02",
    titleKey: "logo_2_title",
    titleFallback: "Tulisan OSIS",
    descKey: "logo_2_desc",
    descFallback: "Identitas organisasi siswa intra sekolah.",
    mdescKey: "logo_2_mdesc",
    mdescFallback: "Identitas siswa.",
  },
  {
    area: "bintang",
    num: "03",
    titleKey: "logo_3_title",
    titleFallback: "Bintang",
    descKey: "logo_3_desc",
    descFallback: "Cita-cita, harapan, dan nilai yang menjadi pedoman.",
    mdescKey: "logo_3_mdesc",
    mdescFallback: "Cita-cita dan pedoman.",
  },
  {
    area: "padi",
    num: "04",
    titleKey: "logo_4_title",
    titleFallback: "Padi",
    descKey: "logo_4_desc",
    descFallback: "Kesejahteraan, kemakmuran, dan harapan untuk berkembang bersama.",
    mdescKey: "logo_4_mdesc",
    mdescFallback: "Kesejahteraan bersama.",
  },
  {
    area: "kapas",
    num: "05",
    titleKey: "logo_5_title",
    titleFallback: "Kapas",
    descKey: "logo_5_desc",
    descFallback: "Kesucian, kejujuran, dan kebersamaan.",
    mdescKey: "logo_5_mdesc",
    mdescFallback: "Suci, jujur, kompak.",
  },
  {
    area: "obor",
    num: "06",
    titleKey: "logo_6_title",
    titleFallback: "Obor",
    descKey: "logo_6_desc",
    descFallback: "Semangat, ilmu pengetahuan, dan penerangan.",
    mdescKey: "logo_6_mdesc",
    mdescFallback: "Semangat dan ilmu.",
  },
  {
    area: "sekolah",
    num: "07",
    titleKey: "logo_7_title",
    titleFallback: "Nama Sekolah",
    descKey: "logo_7_desc",
    descFallback: "SMK Taruna Harapan 1 Cipatat sebagai identitas dan asal organisasi.",
    mdescKey: "logo_7_mdesc",
    mdescFallback: "SMK Taruna Harapan 1 Cipatat.",
  },
  {
    area: "sayap",
    num: "08",
    titleKey: "logo_8_title",
    titleFallback: "Sayap",
    descKey: "logo_8_desc",
    descFallback:
      "Sepasang sayap melambangkan cita-cita tinggi, kebebasan berkarya, dan gerak dinamis untuk terbang meraih masa depan.",
    mdescKey: "logo_8_mdesc",
    mdescFallback: "Cita-cita tinggi dan gerak dinamis.",
  },
] as const;

export default function HomePage() {
  const outletCtx = useOutletContext<ShellOutletContext | null>();
  const { user, isOsis } = useAuth();
  const { editMode, getWebFotoUrl, pickWebFoto } = useSiteEdit();
  const queryClient = useQueryClient();

  const [activeTahun, setActiveTahun] = React.useState<number | null>(null);
  const [addTahunOpen, setAddTahunOpen] = React.useState(false);
  const [addTahunVal, setAddTahunVal] = React.useState("");
  const [yearImgState, setYearImgState] = React.useState<Record<number, "ok" | "err">>({});

  const yearPhotoInputRef = React.useRef<HTMLInputElement>(null);
  const pendingYearRef = React.useRef<number | null>(null);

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

  const sekbidQuery = useQuery({
    queryKey: ["sekbid"],
    queryFn: getSekbid,
    staleTime: 10 * 60_000,
  });

  const { pimpinanMap, anggotaMap, tahunList, labelRentang } = React.useMemo(() => {
    const pMap: Record<string, PimpinanRow> = {};
    const aMap: Record<string, PengurusRow[]> = {};
    const setTahun = new Set<number>();

    for (const p of pimpinanQuery.data || []) {
      const t = Number(p.tahun);
      if (Number.isFinite(t)) {
        pMap[String(t)] = p;
        setTahun.add(t);
      }
    }
    for (const a of pengurusQuery.data || []) {
      const t = Number(a.tahun);
      if (Number.isFinite(t)) {
        const k = String(t);
        if (!aMap[k]) aMap[k] = [];
        aMap[k].push(a);
        setTahun.add(t);
      }
    }
    const list = Array.from(setTahun).sort((a, b) => b - a);
    const min = list.length ? list[list.length - 1] : null;
    const maks = list.length ? list[0] : null;
    const rentang = list.length > 1 ? `${min}–${maks}` : maks ? String(maks) : "2010 — 2026";
    return { pimpinanMap: pMap, anggotaMap: aMap, tahunList: list, labelRentang: rentang };
  }, [pimpinanQuery.data, pengurusQuery.data]);

  const openAddTahun = () => {
    const usulan = tahunList.length ? Math.max(...tahunList) + 1 : new Date().getFullYear();
    setAddTahunVal(String(usulan));
    setAddTahunOpen(true);
  };

  const handleTambahAngkatan = async () => {
    if (!user?.id || !isOsis) {
      toast.error("Login OSIS dulu buat nambah angkatan.");
      return;
    }
    const tahun = Number.parseInt(addTahunVal, 10);
    if (!Number.isFinite(tahun) || tahun < 2000 || tahun > 2100) {
      toast.error("Tahun tidak valid (2000–2100).");
      return;
    }
    if (pimpinanMap[String(tahun)]) {
      toast.error(`Angkatan ${tahun} sudah ada.`);
      return;
    }
    try {
      await simpanPimpinan(user.id, {
        tahun,
        ketua_nama: "",
        wakil_nama: "",
        ketua_foto: "",
        wakil_foto: "",
        foto_angkatan: "",
      });
      await queryClient.invalidateQueries({ queryKey: ["pimpinan"] });
      setAddTahunOpen(false);
      toast.success(`Angkatan ${tahun} ditambahkan — klik card buat isi detail.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal nambah angkatan");
    }
  };

  const handleHapusAngkatan = async (tahun: number) => {
    if (!user?.id || !isOsis) {
      toast.error("Login OSIS dulu buat hapus angkatan.");
      return;
    }
    const key = String(tahun);
    const anggota = anggotaMap[key] || [];
    const ok = window.confirm(
      `Hapus angkatan ${tahun}${anggota.length ? ` beserta ${anggota.length} anggota` : ""}? Data tidak bisa dikembalikan.`,
    );
    if (!ok) return;
    const pimp = pimpinanMap[key];
    try {
      await hapusPimpinan(user.id, tahun);
      const res = await Promise.allSettled(
        anggota.filter((a) => a.id != null).map((a) => hapusPengurus(user.id, a.id)),
      );
      const gagal = res.filter((r) => r.status === "rejected").length;
      const paths = [
        pimp?.foto_angkatan,
        pimp?.ketua_foto,
        pimp?.wakil_foto,
        ...anggota.map((a) => a.foto),
      ];
      for (const p of paths) {
        if (p) void hapusMediaR2(p).catch(() => {});
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pimpinan"] }),
        queryClient.invalidateQueries({ queryKey: ["pengurus"] }),
      ]);
      if (gagal) {
        toast.error(`Angkatan ${tahun} dihapus, tapi ${gagal} anggota gagal dihapus.`);
      } else {
        toast.success(`Angkatan ${tahun} dihapus.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus angkatan");
    }
  };

  const handleYearPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const tahun = pendingYearRef.current;
    if (!file || !tahun || !user?.id) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus gambar.");
      return;
    }
    const pimp = pimpinanMap[String(tahun)];
    const oldPath = pimp?.foto_angkatan || "";
    const ext = extDariFile(file, "jpg");
    const nextPath = `angkatan/foto-${tahun}-${Date.now()}.${ext}`;
    const tid = toast.loading(`Mengunggah foto angkatan ${tahun}...`);
    try {
      await uploadMediaR2(file, nextPath);
      await simpanPimpinan(user.id, {
        tahun,
        ketua_nama: pimp?.ketua_nama || "",
        wakil_nama: pimp?.wakil_nama || "",
        ketua_foto: pimp?.ketua_foto || "",
        wakil_foto: pimp?.wakil_foto || "",
        foto_angkatan: nextPath,
      });
      if (oldPath && oldPath !== nextPath) void hapusMediaR2(oldPath).catch(() => {});
      setYearImgState((prev) => {
        const next = { ...prev };
        delete next[tahun];
        return next;
      });
      await queryClient.invalidateQueries({ queryKey: ["pimpinan"] });
      toast.success(`Foto angkatan ${tahun} diperbarui!`, { id: tid });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal upload foto", { id: tid });
    }
  };

  const logoSrc = getWebFotoUrl("logo1") || "/logo.png";
  const pembinaSrc = getWebFotoUrl("pembina");
  const visitorToday = outletCtx?.visitorTodayCount;
  const sekbidCount = sekbidQuery.data?.length || 15;

  const tickerItems = (
    <>
      <span>
        <i className="fa-solid fa-bolt" /> GENERASI EMAS PENUH AKSI{" "}
        <i className="fa-solid fa-bolt" />
      </span>
      <span className="red">MAKRAB OSIS 2026</span>
      <span className="yellow">PESAK — PENTAS SENI ANTAR KELAS</span>
      <span>TAKJILIN &amp; KEMAH TANGKAS 1.0</span>
      <span className="red">
        BERSATU KITA TEGUH <i className="fa-solid fa-hand-fist" />
      </span>
    </>
  );

  return (
    <section className="view active" data-view="home">
      {/* HERO */}
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-content">
            <span className="hero-badge">
              <i className="fa-solid fa-bolt" />{" "}
              <EditableText
                as="span"
                editKey="hero_badge"
                fallback="Est. 2010 — Satu Keluarga"
              />
            </span>
            <h1>
              <EditableText as="span" editKey="hero_line1" fallback="OSIS" />
              <br />
              <EditableText
                as="span"
                className="outline"
                editKey="hero_line2"
                fallback="TARPAN"
              />
              <br />
              <EditableText
                as="span"
                className="red"
                editKey="hero_line3"
                fallback="ONE"
              />
              <span className="sr-only">
                {" "}
                - SMK Taruna Harapan 1 Cipatat, Web OSIS Tarpan, Web OSIS Tarhap
              </span>
            </h1>
            <EditableText
              as="p"
              className="hero-tagline"
              editKey="hero_tagline"
              fallback="Organisasi kepemimpinan siswa yang berintegritas, beretika mulia, dan berdampak nyata untuk sekolah."
            />
            <div className="hero-cta">
              <Link to="/sekbid" className="btn btn-red">
                Lihat Sekbid →
              </Link>
              <Link to="/aspirasi" className="btn btn-white">
                Sampaikan Aspirasi
              </Link>
            </div>
            <div className="hero-chip">
              <span className="chip">
                <b id="chipTahun">{labelRentang}</b>&nbsp;Jejak Angkatan
              </span>
              <span className="chip">
                <b id="chipSekbid">{sekbidCount}</b>&nbsp;Seksi Bidang
              </span>
              <span className="chip">
                <b id="chipVisitor">
                  {visitorToday !== undefined ? visitorToday.toLocaleString("id-ID") : "-"}
                </b>
                &nbsp;Pengunjung Hari Ini
              </span>
            </div>
          </div>

          <div className="hero-logo">
            <img
              src={logoSrc}
              data-foto="logo1"
              alt="Logo OSIS Tarpan One - OSIS SMK Taruna Harapan 1 Cipatat"
            />
            {editMode && (
              <button
                type="button"
                className="photo-edit-btn"
                title="Ganti logo OSIS"
                onClick={() => pickWebFoto("logo1")}
              >
                <i className="fa-solid fa-camera" />
              </button>
            )}
          </div>
        </div>
        <div className="hero-stripes" />
      </section>

      {/* TICKER (duplikasi 2x agar seamless loop) */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track" id="tickerTrack">
          {tickerItems}
          {tickerItems}
        </div>
      </div>

      {/* VISI MISI */}
      <section className="visimisi">
        <div className="wrap">
          <div className="sec-head vm-sec-head">
            <div>
              <div className="sec-tag">Identitas Kami</div>
              <h2 className="sec-title">
                Visi &amp; <span className="red">Misi</span>
              </h2>
            </div>
            <span className="vm-head-pill">
              <i className="fa-solid fa-compass" /> 1 Visi · 4 Misi Utama
            </span>
          </div>

          <div className="vm-grid">
            <div className="vm-card visi">
              <i className="fa-solid fa-shield-halved vm-visi-wm" aria-hidden="true" />
              <div className="vm-visi-top">
                <div className="vm-visi-brand">
                  <span className="vm-visi-ico">
                    <i className="fa-solid fa-shield-halved" />
                  </span>
                  <div>
                    <span className="vm-visi-kicker">Arah &amp; Tujuan</span>
                    <h3>Visi Kami</h3>
                  </div>
                </div>
                <span className="vm-quote-mark" aria-hidden="true">
                  <i className="fa-solid fa-quote-right" />
                </span>
              </div>

              <div className="vm-visi-body">
                <span className="vm-visi-bar" aria-hidden="true" />
                <EditableText
                  as="p"
                  className="vm-visi-quote"
                  editKey="visi_text"
                  fallback="Menjadikan OSIS sebagai laboratorium kepemimpinan siswa yang berintegritas, beretika mulia, dan berdampak positif bagi sekolah dan masyarakat."
                />
              </div>

              <div className="vm-visi-foot">
                <div className="vm-pillars">
                  <span className="vm-pillar">
                    <i className="fa-solid fa-check" /> Integritas
                  </span>
                  <span className="vm-pillar">
                    <i className="fa-solid fa-star" /> Etika Mulia
                  </span>
                  <span className="vm-pillar">
                    <i className="fa-solid fa-bolt" /> Dampak Nyata
                  </span>
                </div>
                <Link className="vm-visi-link" to="/sekbid">
                  Jelajahi Program Sekbid <i className="fa-solid fa-arrow-right" />
                </Link>
              </div>
            </div>

            <div className="vm-misi-wrap">
              <div className="vm-misi-bar">
                <span className="vm-misi-kicker">
                  <i className="fa-solid fa-bullseye" /> Misi Organisasi
                </span>
                <span className="vm-misi-tag">4 Pilar Gerak</span>
              </div>

              <div className="misi-grid">
                <article className="misi-item">
                  <div className="misi-top">
                    <span className="misi-num">01</span>
                    <span className="misi-ico m-blue" aria-hidden="true">
                      <i className="fa-solid fa-crown" />
                    </span>
                  </div>
                  <EditableText as="h4" editKey="misi_1_title" fallback="Pembinaan Kepemimpinan" />
                  <EditableText
                    as="p"
                    editKey="misi_1_desc"
                    fallback="Menjadikan OSIS sebagai sarana pembinaan kepemimpinan siswa yang berlandaskan integritas dan etika mulia."
                  />
                </article>

                <article className="misi-item">
                  <div className="misi-top">
                    <span className="misi-num">02</span>
                    <span className="misi-ico m-amber" aria-hidden="true">
                      <i className="fa-solid fa-award" />
                    </span>
                  </div>
                  <EditableText
                    as="h4"
                    editKey="misi_2_title"
                    fallback="Tanggung Jawab & Disiplin"
                  />
                  <EditableText
                    as="p"
                    editKey="misi_2_desc"
                    fallback="Menumbuhkan sikap tanggung jawab, kedisiplinan, dan keteladanan dalam setiap peran dan aktivitas OSIS."
                  />
                </article>

                <article className="misi-item">
                  <div className="misi-top">
                    <span className="misi-num">03</span>
                    <span className="misi-ico m-green" aria-hidden="true">
                      <i className="fa-solid fa-sliders" />
                    </span>
                  </div>
                  <EditableText as="h4" editKey="misi_3_title" fallback="Tata Kelola Adaptif" />
                  <EditableText
                    as="p"
                    editKey="misi_3_desc"
                    fallback="Mewujudkan tata kelola OSIS yang adaptif, tertib administrasi, dan menjunjung keterbukaan di setiap prosesnya."
                  />
                </article>

                <article className="misi-item">
                  <div className="misi-top">
                    <span className="misi-num">04</span>
                    <span className="misi-ico m-red" aria-hidden="true">
                      <i className="fa-solid fa-lightbulb" />
                    </span>
                  </div>
                  <EditableText as="h4" editKey="misi_4_title" fallback="Program Kerja Inovatif" />
                  <EditableText
                    as="p"
                    editKey="misi_4_desc"
                    fallback="Menghadirkan program kerja yang inovatif, solutif, dan berdampak nyata bagi warga sekolah serta masyarakat."
                  />
                </article>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MAKNA LOGO */}
      <section className="logo-makna">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <div className="sec-tag">Identitas Kami</div>
              <h2 className="sec-title">
                Makna di Balik <span className="red">Logo OSIS</span>
              </h2>
              <EditableText
                as="p"
                className="sec-sub"
                editKey="logo_makna_desc"
                fallback="Setiap elemen dalam logo OSIS Tarpan One memiliki makna yang mencerminkan nilai, semangat, dan identitas organisasi."
              />
            </div>
          </div>

          <div className="logo-makna-grid">
            <div className="logo-makna-logo">
              <img
                src={logoSrc}
                data-foto="logo1"
                alt="Logo OSIS Tarpan One - SMK Taruna Harapan 1 Cipatat"
              />
            </div>

            {MAKNA_LOGO_ITEMS.map((item) => (
              <article key={item.area} className="logo-makna-card" data-area={item.area}>
                <span className="logo-makna-num">{item.num}</span>
                <div>
                  <EditableText
                    as="h4"
                    editKey={item.titleKey}
                    fallback={item.titleFallback}
                  />
                  <EditableText
                    as="p"
                    className="lm-t-full"
                    editKey={item.descKey}
                    fallback={item.descFallback}
                  />
                  <EditableText
                    as="p"
                    className="lm-t-short"
                    editKey={item.mdescKey}
                    fallback={item.mdescFallback}
                  />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* PEMBINA */}
      <section className="pembina-section">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <div className="sec-tag">Pembina</div>
              <h2 className="sec-title">
                Sang <span className="red">Pengayom</span>
              </h2>
            </div>
          </div>

          <div className="pembina-card">
            <div className="pembina-photo" style={{ position: "relative" }}>
              {pembinaSrc ? <img src={pembinaSrc} data-foto="pembina" alt="Pembina OSIS" /> : null}
              {editMode && (
                <button
                  type="button"
                  className="photo-edit-btn"
                  title="Ganti foto pembina"
                  onClick={() => pickWebFoto("pembina")}
                >
                  <i className="fa-solid fa-camera" />
                </button>
              )}
            </div>
            <div className="pembina-info">
              <span className="pembina-badge">PEMBINA OSIS</span>
              <EditableText as="h3" editKey="pembina_name" fallback="Robi Sanusi, S.E" />
              <EditableText
                as="p"
                className="pembina-jabatan"
                editKey="pembina_jabatan"
                fallback="Masa Jabatan: 2010 — 2026"
              />
              <div className="pembina-quote">
                <span className="mark">“</span>
                <EditableText
                  as="span"
                  editKey="pembina_quote"
                  fallback="Bersatu kita teguh, bercerai kita runtuh."
                />
                <span className="mark">”</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* JEJAK ORGANISASI */}
      <section className="wrap" style={{ paddingTop: 8 }}>
        <div className="sec-head">
          <div>
            <div className="sec-tag">Arsip</div>
            <h2 className="sec-title">
              Jejak <span className="red">Organisasi</span>
            </h2>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            <span className="chip" style={{ transform: "rotate(2deg)" }}>
              <b id="chipJejak">{labelRentang}</b>
            </span>
            {editMode && (
              <button
                type="button"
                className="btn btn-red btn-sm"
                id="btnTambahAngkatan"
                onClick={openAddTahun}
              >
                <i className="fa-solid fa-plus" /> Tambah
              </button>
            )}
          </div>
        </div>

        <div className="year-grid" id="yearGrid">
          {(pimpinanQuery.isLoading || pengurusQuery.isLoading) && tahunList.length === 0 ? (
            <div
              className="year-card"
              style={{ gridColumn: "1 / -1", aspectRatio: "auto", cursor: "default" }}
            >
              <div className="year-loading">
                <div className="spinner" />
                Memuat jejak organisasi...
              </div>
            </div>
          ) : (pimpinanQuery.isError || pengurusQuery.isError) && tahunList.length === 0 ? (
            <div
              className="year-card"
              style={{ gridColumn: "1 / -1", aspectRatio: "auto", cursor: "default" }}
            >
              <div className="year-loading">Gagal memuat data. Cek koneksi &amp; konfigurasi.</div>
            </div>
          ) : tahunList.length === 0 ? (
            <div className="pesan-empty" style={{ gridColumn: "1 / -1" }}>
              Belum ada data angkatan.
            </div>
          ) : (
            tahunList.map((thn, idx) => {
              const p = pimpinanMap[String(thn)];
              const foto = p?.foto_angkatan || `angkatan/foto-${thn}.jpg`;
              const era = thn >= 2023 ? "era-adiabi" : "era-angkatan";
              const st = yearImgState[thn];
              return (
                <div
                  key={thn}
                  className={`year-item ${era}`}
                  style={{ ["--i" as string]: idx }}
                >
                  <span className="year-dot" aria-hidden="true" />
                  <div
                    className={`year-card media-muat${st ? " sudah-muat" : ""}`}
                    style={{ position: "relative" }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Lihat angkatan ${thn}`}
                    onClick={() => setActiveTahun(thn)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveTahun(thn);
                      }
                    }}
                  >
                    {editMode && (
                      <>
                        <button
                          type="button"
                          className="year-del-btn"
                          title={`Hapus angkatan ${thn}`}
                          aria-label={`Hapus angkatan ${thn}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleHapusAngkatan(thn);
                          }}
                        >
                          &times;
                        </button>
                        <button
                          type="button"
                          className="photo-edit-btn"
                          title={`Ganti foto angkatan ${thn}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            pendingYearRef.current = thn;
                            if (yearPhotoInputRef.current) {
                              yearPhotoInputRef.current.value = "";
                              yearPhotoInputRef.current.click();
                            }
                          }}
                        >
                          <i className="fa-solid fa-camera" />
                        </button>
                      </>
                    )}

                    {st !== "err" && (
                      <img
                        src={getFoto(foto)}
                        alt={`Angkatan ${thn}`}
                        loading="lazy"
                        onLoad={() => setYearImgState((s) => ({ ...s, [thn]: "ok" }))}
                        onError={() => setYearImgState((s) => ({ ...s, [thn]: "err" }))}
                      />
                    )}
                    <span className="media-muat-loading" aria-hidden="true">
                      <span className="spinner" />
                    </span>

                    <div className="year-overlay">
                      <div className="year-bottom">
                        <div className="year-text">
                          <span className="year-num">{thn}</span>
                          <span className="year-label">{labelTahun(thn)}</span>
                        </div>
                        <span className="year-more">
                          Lihat selengkapnya{" "}
                          <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* PRESTASI */}
      <PrestasiSection />

      {/* KEGIATAN */}
      <KegiatanSection />

      {/* Hidden input ganti foto kartu angkatan */}
      <input
        ref={yearPhotoInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => void handleYearPhotoFile(e)}
      />

      {/* Modal Tambah Angkatan */}
      {addTahunOpen && (
        <div
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddTahunOpen(false);
          }}
        >
          <div className="prestasi-form-box" style={{ maxWidth: 380 }}>
            <div className="form-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <i className="fa-solid fa-plus" /> Tambah Angkatan
              </span>
              <button type="button" className="icon-btn" onClick={() => setAddTahunOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="field">
              <label>Tahun angkatan baru</label>
              <input
                type="number"
                className="admin-input"
                min={2000}
                max={2100}
                value={addTahunVal}
                onChange={(e) => setAddTahunVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleTambahAngkatan();
                }}
                autoFocus
              />
            </div>
            <div className="form-actions-row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-white"
                onClick={() => setAddTahunOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-red"
                onClick={() => void handleTambahAngkatan()}
              >
                <i className="fa-solid fa-check" /> Tambah
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Struktur Angkatan */}
      {activeTahun !== null && (
        <StrukturModal
          tahun={activeTahun}
          tahunList={tahunList}
          pimpinanMap={pimpinanMap}
          anggotaMap={anggotaMap}
          onSelectTahun={setActiveTahun}
          onClose={() => setActiveTahun(null)}
        />
      )}
    </section>
  );
}
