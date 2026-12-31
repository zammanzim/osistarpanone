import * as React from "react";
import { Link } from "react-router-dom";
import { Archive, ArrowUpRight, Asterisk, ChevronLeft, ChevronRight, Headphones, Images, LayoutGrid, MessageSquareText, Users } from "lucide-react";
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
import { getInformasiPublikList } from "@/api/komunitas";
import { KegiatanSection } from "@/components/home/KegiatanSection";
import { PrestasiSection } from "@/components/home/PrestasiSection";
import { StrukturModal } from "@/components/home/StrukturModal";
import { useAuth } from "@/contexts/AuthContext";
import { EditableText, FOTO_DEFAULT, useSiteEdit } from "@/contexts/SiteEditContext";
import { extDariFile, getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

// Jalur sorotan mengikuti logo Tarpan di bidang 100 × 100.
const MAKNA_LOGO_ITEMS = [
  {
    area: "perisai",
    num: "01",
    focus: "M50 1 Q33 9 2 8 Q0 30 5 47 Q13 80 50 99 Q87 80 95 47 Q100 30 98 8 Q67 9 50 1 Z",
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
    focus: "M17 10 Q17 8 19 8 H81 Q83 8 83 10 V29 Q83 31 81 31 H19 Q17 31 17 29 Z",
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
    focus: "M45.5 44.4 a4.5 4.5 0 1 0 9 0 a4.5 4.5 0 1 0 -9 0",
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
    focus: "M43 48 Q19 55 28 77 Q32 86 39 84 Q43 82 36 74 Q30 60 45 54 Z",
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
    focus: "M57 48 Q81 55 72 77 Q68 86 61 84 Q57 82 64 74 Q70 60 55 54 Z",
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
    focus: "M50 53 Q58 59 54 68 L54 79 L61 91 L50 95 L39 91 L46 79 L46 68 Q42 59 50 53 Z",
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
    focus: "M14 66 C20 24 80 24 86 66 L79 67 C74 33 26 33 21 67 Z",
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
    focus: "M35 62 Q40 64 45 65 L46 79 Q34 78 35 62 Z M65 62 Q60 64 55 65 L54 79 Q66 78 65 62 Z",
    titleKey: "logo_8_title",
    titleFallback: "Sayap",
    descKey: "logo_8_desc",
    descFallback:
      "Sepasang sayap melambangkan cita-cita tinggi, kebebasan berkarya, dan gerak dinamis untuk terbang meraih masa depan.",
    mdescKey: "logo_8_mdesc",
    mdescFallback: "Cita-cita tinggi dan gerak dinamis.",
  },
] as const;

function LogoMeaning({ logoSrc }: { logoSrc: string }) {
  const { editMode, getText, pickWebFoto } = useSiteEdit();
  const [index, setIndex] = React.useState(0);
  const selected = MAKNA_LOGO_ITEMS[index];
  const clipId = React.useId();

  return (
    <section className="logo-makna" aria-labelledby="logo-heading">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Identitas Kami</div>
            <h2 className="sec-title" id="logo-heading">
              Makna <span className="red">Logo OSIS</span>
            </h2>
            <EditableText
              as="p"
              className="sec-sub"
              editKey="logo_makna_desc"
              fallback="Pilih salah satu unsur untuk melihat letak dan maknanya."
            />
          </div>
        </div>
        <div className="logo-guide">
          <div className="logo-plate">
            <div className="logo-figure" data-part={selected.area}>
              <img src={logoSrc} data-foto="logo1" alt="Logo OSIS SMK Taruna Harapan 1 Cipatat" />
              <svg className="logo-focus" viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                  <clipPath id={clipId}><path d={selected.focus} /></clipPath>
                </defs>
                <image href={logoSrc} width="100" height="100" clipPath={`url(#${clipId})`} />
                <path d={selected.focus} fill="none" stroke="var(--yellow)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            {editMode && (
              <button type="button" className="photo-edit-btn" title="Ganti logo OSIS" onClick={() => pickWebFoto("logo1")}>
                <i className="fa-solid fa-camera" />
              </button>
            )}
          </div>
          <div className="logo-key">
            <div id="logo-detail" aria-live="polite" aria-atomic="true">
              <div className="logo-definition" key={selected.area}>
                <span className="logo-number">{selected.num}</span>
                <EditableText as="h3" editKey={selected.titleKey} fallback={selected.titleFallback} />
                <EditableText as="p" editKey={selected.descKey} fallback={selected.descFallback} />
                {editMode && (
                  <div className="logo-summary">
                    Ringkasan di tombol
                    <EditableText as="p" editKey={selected.mdescKey} fallback={selected.mdescFallback} />
                  </div>
                )}
              </div>
            </div>
            <div className="logo-choices" role="group" aria-label="Unsur logo">
              {MAKNA_LOGO_ITEMS.map((item, i) => (
                <button
                  key={item.area}
                  type="button"
                  aria-pressed={i === index}
                  aria-controls="logo-detail"
                  title={getText(item.mdescKey, item.mdescFallback)}
                  onClick={() => setIndex(i)}
                >
                  <span>{item.num}</span>{getText(item.titleKey, item.titleFallback)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const KABAR_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function HomeNews() {
  const { data = [], dataUpdatedAt, refetch } = useQuery({
    queryKey: ["informasi_publik", "beranda", KABAR_MAX_AGE],
    queryFn: () => getInformasiPublikList(3, 0, KABAR_MAX_AGE),
  });
  // Cek ulang cache saat beranda dibuka dan saat kabar pertama kedaluwarsa.
  const [checkedAt, setCheckedAt] = React.useState(Date.now);
  const now = Math.max(checkedAt, dataUpdatedAt);
  const recent = data.filter((item) => {
    const createdAt = Date.parse(item.created_at);
    return createdAt > now - KABAR_MAX_AGE && createdAt <= now;
  });
  const expiresAt = Math.min(...recent.map((item) => Date.parse(item.created_at))) + KABAR_MAX_AGE;

  React.useEffect(() => {
    if (!Number.isFinite(expiresAt)) return;
    const timer = window.setTimeout(() => {
      setCheckedAt(Date.now());
      void refetch();
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt, refetch]);

  if (!recent.length) return null;
  return (
    <section className="wrap home-news" aria-labelledby="home-news-title">
      <div className="sec-head">
        <h2 className="sec-title" id="home-news-title">Kabar <span className="red">Tarpan</span></h2>
        <Link to="/informasi" className="news-link">Semua info <ArrowUpRight size={18} /></Link>
      </div>
      {recent.map((item) => (
        <Link className="news-row" key={item.id} to={`/informasi?id=${encodeURIComponent(item.slug?.trim() || item.id)}`}>
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("id-ID", {
            day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
          })}</time>
          <strong>{item.judul}</strong>
          <ArrowUpRight aria-hidden="true" />
        </Link>
      ))}
    </section>
  );
}

export default function HomePage() {
  const { user, isOsis } = useAuth();
  const { editMode, photos, getWebFotoUrl, pickWebFoto } = useSiteEdit();
  const queryClient = useQueryClient();

  const [activeTahun, setActiveTahun] = React.useState<number | null>(null);
  const [addTahunOpen, setAddTahunOpen] = React.useState(false);
  const [addTahunVal, setAddTahunVal] = React.useState("");
  const [yearImgState, setYearImgState] = React.useState<Record<number, "ok" | "err">>({});
  const [jejakIdx, setJejakIdx] = React.useState(0);

  const yearPhotoInputRef = React.useRef<HTMLInputElement>(null);
  const pendingYearRef = React.useRef<number | null>(null);
  const jejakStripRef = React.useRef<HTMLDivElement>(null);
  const jejakRailRef = React.useRef<HTMLDivElement>(null);
  const jejakRafRef = React.useRef(0);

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

  const [failedLogo, setFailedLogo] = React.useState("");
  const [failedHero, setFailedHero] = React.useState({ left: false, right: false });
  const siteLogo = photos.logo1 === FOTO_DEFAULT.logo1 ? "/logo-osis.svg" : getWebFotoUrl("logo1");
  const logoSrc = siteLogo && siteLogo !== failedLogo ? siteLogo : "/logo.png";
  const pembinaSrc = getWebFotoUrl("pembina");
  const sekbidCount = sekbidQuery.data?.length;

  const defaultHeroPhotos = React.useMemo(() => {
    const urls: string[] = [];
    for (const thn of tahunList) {
      const p = pimpinanMap[String(thn)];
      const path = p?.foto_angkatan || `angkatan/foto-${thn}.jpg`;
      urls.push(getFoto(path));
      if (urls.length >= 2) break;
    }
    return urls;
  }, [tahunList, pimpinanMap]);

  const heroPhotoLeft = getWebFotoUrl("hero1") || defaultHeroPhotos[0] || "";
  const heroPhotoRight = getWebFotoUrl("hero2") || defaultHeroPhotos[1] || "";

  React.useEffect(() => {
    setFailedHero((prev) => (prev.left ? { ...prev, left: false } : prev));
  }, [heroPhotoLeft]);
  React.useEffect(() => {
    setFailedHero((prev) => (prev.right ? { ...prev, right: false } : prev));
  }, [heroPhotoRight]);

  React.useEffect(() => {
    if (tahunList.length > 0 && jejakIdx >= tahunList.length) {
      setJejakIdx(tahunList.length - 1);
    }
  }, [tahunList.length, jejakIdx]);

  React.useEffect(() => {
    const rail = jejakRailRef.current;
    const btn = rail?.querySelectorAll<HTMLButtonElement>(".jejak-rail-btn")[jejakIdx];
    if (!rail || !btn) return;
    const x = btn.offsetLeft;
    const w = btn.offsetWidth;
    if (x < rail.scrollLeft + 12 || x + w > rail.scrollLeft + rail.clientWidth - 12) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      rail.scrollTo({
        left: Math.max(0, x - (rail.clientWidth - w) / 2),
        behavior: reduced ? "instant" : "smooth",
      });
    }
  }, [jejakIdx, tahunList.length]);

  React.useEffect(() => () => {
    if (jejakRafRef.current) cancelAnimationFrame(jejakRafRef.current);
  }, []);

  const scrollToJejak = (idx: number) => {
    if (!tahunList.length) return;
    const next = Math.max(0, Math.min(tahunList.length - 1, idx));
    setJejakIdx(next);
    const strip = jejakStripRef.current;
    const slide = strip?.children[next] as HTMLElement | undefined;
    if (!strip || !slide) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({
      left: Math.max(0, slide.offsetLeft - 2),
      behavior: reduced ? "instant" : "smooth",
    });
  };

  const handleJejakScroll = () => {
    if (jejakRafRef.current) return;
    jejakRafRef.current = requestAnimationFrame(() => {
      jejakRafRef.current = 0;
      const strip = jejakStripRef.current;
      if (!strip || !strip.children.length) return;
      if (strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 8) {
        setJejakIdx(strip.children.length - 1);
        return;
      }
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < strip.children.length; i++) {
        const el = strip.children[i] as HTMLElement;
        const d = Math.abs(el.offsetLeft - strip.scrollLeft);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      setJejakIdx(best);
    });
  };

  const tickerItems = ["Generasi Emas Penuh Aksi", "SMK Taruna Harapan 1 Cipatat", "Bersatu Kita Teguh", "OSIS Tarpan One"];

  return (
    <section className="view active" data-view="home">
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-crest">
            <img className="crest-watermark" src={logoSrc} alt="" draggable={false} />
            {(heroPhotoLeft || editMode) && (
              <figure className="hero-float hero-float-left">
                {heroPhotoLeft && !failedHero.left && (
                  <img
                    src={heroPhotoLeft}
                    data-foto="hero1"
                    alt="Foto kebersamaan OSIS Tarpan One"
                    draggable={false}
                    onError={() => setFailedHero((prev) => ({ ...prev, left: true }))}
                  />
                )}
                {editMode && (
                  <button
                    type="button"
                    className="photo-edit-btn"
                    title="Ganti foto hero kiri"
                    onClick={() => pickWebFoto("hero1")}
                  >
                    <i className="fa-solid fa-camera" />
                  </button>
                )}
              </figure>
            )}
            <img
              className="crest-logo"
              src={logoSrc}
              data-foto="logo1"
              alt="Logo OSIS SMK Taruna Harapan 1 Cipatat"
              draggable={false}
              fetchPriority="high"
              onError={() => setFailedLogo(siteLogo)}
            />
            {(heroPhotoRight || editMode) && (
              <figure className="hero-float hero-float-right">
                {heroPhotoRight && !failedHero.right && (
                  <img
                    src={heroPhotoRight}
                    data-foto="hero2"
                    alt="Foto bareng pengurus OSIS Tarpan One"
                    draggable={false}
                    onError={() => setFailedHero((prev) => ({ ...prev, right: true }))}
                  />
                )}
                {editMode && (
                  <button
                    type="button"
                    className="photo-edit-btn"
                    title="Ganti foto hero kanan"
                    onClick={() => pickWebFoto("hero2")}
                  >
                    <i className="fa-solid fa-camera" />
                  </button>
                )}
              </figure>
            )}
          </div>
          <div className="hero-content">
            <h1>
              <span className="cover-line">
                <EditableText editKey="hero_line1" fallback="OSIS" />
              </span>{" "}
              <EditableText className="cover-red" editKey="hero_line2" fallback="TARPAN" />{" "}
              <span className="cover-line cover-yellow">
                <EditableText editKey="hero_line3" fallback="ONE" />
              </span>
              <span className="sr-only"> — SMK Taruna Harapan 1 Cipatat</span>
            </h1>
            <EditableText
              as="p"
              className="hero-tagline"
              editKey="hero_tagline"
              fallback="Organisasi kepemimpinan siswa yang berintegritas, beretika mulia, dan berdampak nyata untuk sekolah."
            />
            <div className="hero-cta">
              <Link to="/sekbid" className="btn btn-red">Lihat Sekbid <ArrowUpRight size={19} /></Link>
              <Link to="/aspirasi" className="btn btn-white"><MessageSquareText size={18} /> Sampaikan Aspirasi</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[...tickerItems, ...tickerItems].map((item, i) => (
            <span key={i}><Asterisk strokeWidth={3.5} />{item}</span>
          ))}
        </div>
      </div>

      <section className="wrap home-explore" aria-labelledby="home-explore-title">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Pintasan</div>
            <h2 className="sec-title" id="home-explore-title">
              Jelajah <span className="red">Tarpan</span>
            </h2>
          </div>
        </div>
        <nav className="home-links" aria-label="Jelajah Tarpan">
          <Link to="/galeri"><Images />Galeri<ArrowUpRight /></Link>
          <Link to="/arsip"><Archive />Arsip<ArrowUpRight /></Link>
          <Link to="/pengurus"><Users />Pengurus<ArrowUpRight /></Link>
          <Link to="/musik"><Headphones />Radio Tarpan<ArrowUpRight /></Link>
        </nav>
        <div className="home-explore-more">
          <button
            type="button"
            className="home-more-btn"
            aria-controls="navSheet"
            onClick={() => window.dispatchEvent(new CustomEvent("osis:open-more-sheet"))}
          >
            <LayoutGrid size={18} aria-hidden="true" />
            <span>Lihat menu lain</span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </div>
      </section>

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
                  {sekbidCount ? `Jelajahi ${sekbidCount} Sekbid` : "Jelajahi Sekbid"} <i className="fa-solid fa-arrow-right" />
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

      <HomeNews />
      <KegiatanSection />
      <PrestasiSection />

      <LogoMeaning logoSrc={logoSrc} />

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
      <section className="wrap jejak-section" aria-labelledby="jejak-title">
        <div className="sec-head jejak-head">
          <div>
            <div className="sec-tag">Arsip</div>
            <h2 className="sec-title" id="jejak-title">
              Jejak <span className="red">Organisasi</span>
            </h2>
          </div>
          <div className="jejak-head-right">
            <span className="chip">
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
            {tahunList.length > 1 && (
              <div className="jejak-arrows">
                <button
                  type="button"
                  className="jejak-arrow"
                  aria-label="Angkatan lebih baru"
                  disabled={jejakIdx <= 0}
                  onClick={() => scrollToJejak(jejakIdx - 1)}
                >
                  <ChevronLeft size={20} strokeWidth={2.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="jejak-arrow"
                  aria-label="Angkatan lebih lama"
                  disabled={jejakIdx >= tahunList.length - 1}
                  onClick={() => scrollToJejak(jejakIdx + 1)}
                >
                  <ChevronRight size={20} strokeWidth={2.75} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {(pimpinanQuery.isLoading || pengurusQuery.isLoading) && tahunList.length === 0 ? (
          <div className="jejak-state">
            <div className="spinner" />
            Memuat jejak organisasi...
          </div>
        ) : (pimpinanQuery.isError || pengurusQuery.isError) && tahunList.length === 0 ? (
          <div className="jejak-state">Gagal memuat data. Cek koneksi &amp; konfigurasi.</div>
        ) : tahunList.length === 0 ? (
          <div className="jejak-state">Belum ada data angkatan.</div>
        ) : (
          <>
            <div
              className="jejak-rail"
              ref={jejakRailRef}
              role="region"
              aria-label="Garis waktu tahun angkatan"
            >
              <div className="jejak-rail-track">
                {tahunList.map((thn, idx) => (
                  <button
                    key={thn}
                    type="button"
                    className={`jejak-rail-btn${thn >= 2023 ? " era-adiabi" : ""}${jejakIdx === idx ? " active" : ""}`}
                    aria-current={jejakIdx === idx ? "true" : undefined}
                    onClick={() => scrollToJejak(idx)}
                  >
                    {thn}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="jejak-strip"
              id="yearGrid"
              ref={jejakStripRef}
              onScroll={handleJejakScroll}
            >
              {tahunList.map((thn) => {
                const p = pimpinanMap[String(thn)];
                const anggotaCount = (anggotaMap[String(thn)] || []).length;
                const foto = p?.foto_angkatan || `angkatan/foto-${thn}.jpg`;
                const isAdiabi = thn >= 2023;
                const st = yearImgState[thn];
                const leaderParts: string[] = [];
                if (p?.ketua_nama?.trim()) leaderParts.push(`Ketua: ${p.ketua_nama.trim()}`);
                if (p?.wakil_nama?.trim()) leaderParts.push(`Wakil: ${p.wakil_nama.trim()}`);
                const subText = leaderParts.length
                  ? leaderParts.join(" · ")
                  : anggotaCount > 0
                    ? `${anggotaCount} pengurus terdaftar`
                    : "Klik untuk lihat struktur lengkap";
                return (
                  <article key={thn} className={`jejak-slide${isAdiabi ? " era-adiabi" : ""}`}>
                    <div
                      className={`jejak-photo media-muat${st ? " sudah-muat" : ""}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`Lihat struktur angkatan ${thn}`}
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

                      {st !== "err" ? (
                        <img
                          src={getFoto(foto)}
                          alt={`Angkatan ${thn}`}
                          loading="lazy"
                          onLoad={() => setYearImgState((s) => ({ ...s, [thn]: "ok" }))}
                          onError={() => setYearImgState((s) => ({ ...s, [thn]: "err" }))}
                        />
                      ) : (
                        <div className="jejak-photo-fallback">Foto angkatan {thn} belum tersedia</div>
                      )}
                      <span className="media-muat-loading" aria-hidden="true">
                        <span className="spinner" />
                      </span>
                    </div>

                    <div className="jejak-meta">
                      <div className="jejak-meta-main">
                        <div className="jejak-year-row">
                          <span className="jejak-year">{thn}</span>
                          <span className={`jejak-era${isAdiabi ? " era-adiabi" : ""}`}>
                            {labelTahun(thn)}
                          </span>
                        </div>
                        <p className="jejak-sub">{subText}</p>
                      </div>
                      <button
                        type="button"
                        className="jejak-more"
                        onClick={() => setActiveTahun(thn)}
                      >
                        Lihat struktur <ArrowUpRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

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
