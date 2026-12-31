import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { getSekbid, type SekbidRow } from "@/api/home";
import { getFoto } from "@/lib/r2";
import { getLenis } from "@/lib/smooth-scroll";

function SekbidCard({ item }: { item: SekbidRow }) {
  const [failed, setFailed] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  return (
    <article className="sekbid-card" id={`bidang-${item.id}`} aria-labelledby={`nama-${item.id}`}>
      {item.foto && !failed ? (
        <div className="sekbid-foto">
          {!loaded && <span className="sekbid-foto-loading" aria-hidden="true"><span className="spinner" /></span>}
          <img
            src={encodeURI(getFoto(item.foto))}
            alt={`Foto ${item.nama}`}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </div>
      ) : (
        <div className="sekbid-foto-fallback">Foto belum tersedia</div>
      )}
      <div className="sekbid-info">
        <h2 id={`nama-${item.id}`}>{item.nama}</h2>
        {item.deskripsi && <p>{item.deskripsi}</p>}
      </div>
    </article>
  );
}

function SekbidDirectory({ items }: { items: SekbidRow[] }) {
  const [active, setActive] = React.useState(0);
  const root = React.useRef<HTMLDivElement>(null);
  const sidebar = React.useRef<HTMLDivElement>(null);
  const index = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const layout = root.current!;
    const menu = sidebar.current!;
    const rail = index.current!;
    const cards = list.current!.children;
    const header = document.querySelector(".top-nav") as HTMLElement | null;
    let frame = 0;

    function updateActive() {
      frame = 0;
      const top = window.matchMedia("(max-width: 800px)").matches
        ? rail.getBoundingClientRect().bottom
        : header?.getBoundingClientRect().bottom ?? 0;
      const marker = top + (window.innerHeight - top) * 0.42;
      let current = 0;
      for (let i = 1; i < cards.length; i++) {
        if (cards[i].getBoundingClientRect().top > marker) break;
        current = i;
      }
      setActive(current);
    }

    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(updateActive);
    }

    function measure() {
      layout.style.setProperty("--sekbid-top", `${header?.offsetHeight ?? 0}px`);
      layout.style.setProperty("--sekbid-sidebar", `${menu.offsetHeight}px`);
      layout.style.setProperty("--sekbid-nav", `${rail.offsetHeight}px`);
      scheduleUpdate();
    }

    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    observer.observe(menu);
    observer.observe(rail);
    measure();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", measure);
    };
  }, [items]);

  React.useLayoutEffect(() => {
    const rail = index.current!;
    const button = rail.children[active] as HTMLElement | undefined;
    if (!button) return;

    const alignSelection = () => {
      const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = button;
      rail.style.setProperty("--line-x", `${x}px`);
      rail.style.setProperty("--line-y", `${y + height - 7}px`);
      rail.style.setProperty("--line-width", `${width}px`);

      // Geser daftar nama saja, tanpa mengubah posisi halaman.
      if (x < rail.scrollLeft || x + width > rail.scrollLeft + rail.clientWidth) {
        rail.scrollLeft = x - (rail.clientWidth - width) / 2;
      }
      if (y < rail.scrollTop || y + height > rail.scrollTop + rail.clientHeight) {
        rail.scrollTop = y - (rail.clientHeight - height) / 2;
      }
    };

    alignSelection();
    const observer = new ResizeObserver(alignSelection);
    observer.observe(rail);
    observer.observe(button);
    return () => observer.disconnect();
  }, [active, items]);

  function jumpTo(i: number) {
    const card = list.current?.children[i] as HTMLElement | undefined;
    if (!card) return;
    // Pusatkan pilihan kalau dua bidang muat sekaligus di layar tinggi.
    const block = card.getBoundingClientRect().height < window.innerHeight / 2 ? "center" : "start";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = getLenis();
    if (lenis && !reduced) {
      const marginTop = parseFloat(getComputedStyle(card).scrollMarginTop) || 0;
      const offset =
        block === "center"
          ? -(window.innerHeight - card.getBoundingClientRect().height) / 2
          : -marginTop;
      lenis.scrollTo(card, { offset });
      return;
    }
    card.scrollIntoView({ block, behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <div className="sekbid-layout" ref={root}>
      <div className="sekbid-sidebar" ref={sidebar}>
        <header className="sekbid-intro">
          <div className="sekbid-kicker">Struktur Organisasi</div>
          <h1 className="sekbid-heading">Sekbid <span>&amp;</span> BPH</h1>
          <p>Penggerak roda organisasi OSIS Tarpan One dalam mewujudkan visi dan aksi nyata sekolah.</p>
        </header>
        <nav className="sekbid-index" ref={index} aria-label="Navigasi struktur organisasi">
          {items.map((item, i) => (
            <button
              type="button"
              key={item.id}
              aria-current={active === i ? "location" : undefined}
              aria-controls={`bidang-${item.id}`}
              onClick={() => jumpTo(i)}
            >
              {item.nama}
            </button>
          ))}
        </nav>
      </div>
      <div className="sekbid-list" ref={list}>
        {items.map((item) => (
          <SekbidCard key={`${item.id}-${item.foto}`} item={item} />
        ))}
      </div>
    </div>
  );
}

export default function SekbidPage() {
  const query = useQuery<SekbidRow[]>({
    queryKey: ["sekbid"],
    queryFn: getSekbid,
    staleTime: 10 * 60_000,
  });

  return (
    <section className="view active" data-view="sekbid">
      <div className="sekbid-wrap">
        {query.data?.length ? (
          <SekbidDirectory items={query.data} />
        ) : query.isLoading ? (
          <div className="loading-block">
            <div className="spinner" />
            Memuat seksi bidang...
          </div>
        ) : (
          <div className="loading-block">
            {query.isError ? "Gagal memuat data. Cek koneksi." : "Belum ada data pengurus."}
          </div>
        )}
      </div>
    </section>
  );
}
