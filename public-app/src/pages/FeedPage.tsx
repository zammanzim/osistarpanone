import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  feedKomenHapus,
  feedKomenList,
  feedKomenTambah,
  feedLikeToggle,
  feedPostBuat,
  feedPostHapus,
  feedPostSatu,
  feedPostsList,
  feedShareCat,
  type FeedKategori,
  type FeedKomenRow,
  type FeedPostRow,
} from "@/api/feed";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat, userKeyOf } from "@/lib/aktivitas";
import { extDariFile, getFoto, getThumb, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 8;

const KATEGORI_LIST: Array<{
  id: FeedKategori;
  label: string;
  icon: string;
  desc: string;
}> = [
  { id: "aib", label: "Aib", icon: "fa-solid fa-eye-slash", desc: "Momen aib" },
  { id: "serius", label: "Serius", icon: "fa-solid fa-star", desc: "Beneran" },
  { id: "kocak", label: "Kocak", icon: "fa-solid fa-face-laugh-squint", desc: "Kekocakan" },
];

type FeedItemWithMeta = FeedPostRow & { _r: number; _pin?: boolean };

function katOf(it: FeedPostRow): FeedKategori {
  const k = String(it.kategori || "aib").toLowerCase();
  if (k === "serius" || k === "kocak" || k === "aib") return k;
  return "aib";
}

function fmtWaktuFeed(iso: string): string {
  try {
    const t = new Date(iso).getTime();
    if (!t) return "";
    const diff = Date.now() - t;
    if (diff < 0) return "baru aja";
    const m = Math.floor(diff / 60000);
    if (m < 1) return "baru aja";
    if (m < 60) return `${m} mnt lalu`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} jam lalu`;
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function fmtSize(byte: number): string {
  if (byte < 1024) return `${byte} B`;
  if (byte < 1024 * 1024) return `${(byte / 1024).toFixed(0)} KB`;
  return `${(byte / (1024 * 1024)).toFixed(1)} MB`;
}

function suaraMau(): boolean {
  try {
    return localStorage.getItem("feed_suara") === "1";
  } catch {
    return false;
  }
}

function suaraSet(on: boolean) {
  try {
    localStorage.setItem("feed_suara", on ? "1" : "0");
  } catch {
    // ignore
  }
}

function putarOtomatis(): boolean {
  try {
    return localStorage.getItem("feed_autoplay") !== "0";
  } catch {
    return true;
  }
}

function FeedImage({ mediaKey, caption }: { mediaKey: string; caption?: string | null }) {
  const full = getFoto(mediaKey);
  const thumb = getThumb(mediaKey);
  const [src, setSrc] = React.useState(thumb || full);
  const [fb, setFb] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    setSrc(thumb || full);
    setFb(false);
    setLoaded(false);
  }, [thumb, full]);

  return (
    <div className="feed-media">
      <span className={`media-muat media-muat-tinggi${loaded ? " sudah-muat" : ""}`} style={{ width: "100%" }}>
        <img
          src={src}
          alt={caption || "Postingan feed"}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!fb && src !== full && navigator.onLine !== false) {
              setFb(true);
              setSrc(full);
            } else {
              setLoaded(true);
            }
          }}
        />
        <span className="media-muat-loading" aria-hidden="true">
          <span className="spinner" />
        </span>
      </span>
    </div>
  );
}

export default function FeedPage() {
  const [searchParams] = useSearchParams();
  const { user, isOsis, isSuper } = useAuth();
  const userKey = userKeyOf(user);
  const isLoggedIn = Boolean(user && (user.mode === "osis" || user.mode === "biasa"));

  const [items, setItems] = React.useState<FeedItemWithMeta[]>([]);
  const [filterKat, setFilterKat] = React.useState<"semua" | FeedKategori>("semua");
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [habis, setHabis] = React.useState(false);
  const [flashId, setFlashId] = React.useState<number | null>(null);

  // Comments state
  const [komenBuka, setKomenBuka] = React.useState<Record<number, boolean>>({});
  const [komenCache, setKomenCache] = React.useState<Record<number, FeedKomenRow[]>>({});
  const [komenLoading, setKomenLoading] = React.useState<Record<number, boolean>>({});
  const [komenInput, setKomenInput] = React.useState<Record<number, string>>({});

  // Upload modal state
  const [formOpen, setFormOpen] = React.useState(false);
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [pendingKind, setPendingKind] = React.useState<"photo" | "video">("photo");
  const [pendingKat, setPendingKat] = React.useState<FeedKategori>("aib");
  const [captionInput, setCaptionInput] = React.useState("");
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [dragOver, setDragOver] = React.useState(false);
  const [posting, setPosting] = React.useState(false);

  // Refs for single-video autoplay engine
  const feedListRef = React.useRef<HTMLDivElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);
  const playingVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const selectTimerRef = React.useRef<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const offsetRef = React.useRef(0);
  const loadingRef = React.useRef(false);

  const deepLinkId = React.useMemo(() => {
    const raw = searchParams.get("id");
    const n = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [searchParams]);

  // ===== Single-video autoplay engine (1:1 feed.js) =====
  const sinkronIkonMute = (card: Element | null, video: HTMLVideoElement) => {
    const ic = card?.querySelector(".feed-mute i");
    if (ic) ic.className = video.muted ? "fa-solid fa-volume-xmark" : "fa-solid fa-volume-high";
  };

  const pastikanSrc = (video: HTMLVideoElement) => {
    if (video.getAttribute("src")) return;
    const ds = video.getAttribute("data-src");
    if (ds) {
      video.src = ds;
      try {
        video.load();
      } catch {
        // ignore
      }
    }
  };

  const jedaVideo = React.useCallback((card: Element | null, video: HTMLVideoElement) => {
    try {
      video.pause();
    } catch {
      // ignore
    }
    if (playingVideoRef.current === video) playingVideoRef.current = null;
    if (card) {
      card.classList.remove("playing");
      const ic = card.querySelector(".feed-play i");
      if (ic) ic.className = "fa-solid fa-play";
    }
  }, []);

  const jedaSemua = React.useCallback(() => {
    const root = feedListRef.current;
    if (!root) return;
    root.querySelectorAll("video").forEach((v) => {
      try {
        v.pause();
      } catch {
        // ignore
      }
    });
    playingVideoRef.current = null;
    root.querySelectorAll(".feed-card.playing").forEach((c) => {
      c.classList.remove("playing");
      const ic = c.querySelector(".feed-play i");
      if (ic) ic.className = "fa-solid fa-play";
    });
  }, []);

  const putarVideo = React.useCallback((card: Element | null, video: HTMLVideoElement) => {
    if (playingVideoRef.current && playingVideoRef.current !== video) {
      const prev = playingVideoRef.current;
      try {
        prev.pause();
      } catch {
        // ignore
      }
      const prevCard = prev.closest(".feed-card");
      if (prevCard) {
        prevCard.classList.remove("playing");
        const icPrev = prevCard.querySelector(".feed-play i");
        if (icPrev) icPrev.className = "fa-solid fa-play";
      }
    }
    playingVideoRef.current = video;
    if (suaraMau() && video.muted) video.muted = false;
    sinkronIkonMute(card, video);
    video
      .play()
      .then(() => {
        if (playingVideoRef.current !== video) {
          try {
            video.pause();
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (!video.muted) {
          video.muted = true;
          sinkronIkonMute(card, video);
          video
            .play()
            .then(() => {
              if (playingVideoRef.current !== video) {
                try {
                  video.pause();
                } catch {
                  // ignore
                }
              }
            })
            .catch(() => {});
        }
      });
    if (card) {
      card.classList.add("playing");
      const ic = card.querySelector(".feed-play i");
      if (ic) ic.className = "fa-solid fa-pause";
    }
  }, []);

  const pilihVideoAktif = React.useCallback(() => {
    const root = feedListRef.current;
    if (!root) return;
    if (document.hidden || navigator.onLine === false || !putarOtomatis()) {
      jedaSemua();
      return;
    }
    const tengah = window.innerHeight / 2;
    let terbaik: { card: Element; video: HTMLVideoElement } | null = null;
    let skorTerbaik = Infinity;

    root.querySelectorAll(".feed-card").forEach((card) => {
      const video = card.querySelector("video");
      if (!video) return;
      const box = card.getBoundingClientRect();
      if (!box.height || box.bottom <= 0 || box.top >= window.innerHeight) return;
      const tampak = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
      if (tampak < box.height * 0.4) return;
      const skor = Math.abs((box.top + box.bottom) / 2 - tengah);
      if (skor < skorTerbaik) {
        skorTerbaik = skor;
        terbaik = { card, video };
      }
    });

    root.querySelectorAll(".feed-card").forEach((card) => {
      const video = card.querySelector("video");
      if (!video) return;
      if (terbaik && video === terbaik.video) {
        pastikanSrc(video);
        putarVideo(terbaik.card, video);
      } else {
        jedaVideo(card, video);
      }
    });
  }, [jedaSemua, jedaVideo, putarVideo]);

  const jadwalPilihVideo = React.useCallback(() => {
    if (selectTimerRef.current !== null) return;
    selectTimerRef.current = window.setTimeout(() => {
      selectTimerRef.current = null;
      pilihVideoAktif();
    }, 80);
  }, [pilihVideoAktif]);

  // Pause all videos on unmount or tab hide
  React.useEffect(() => {
    const onVis = () => {
      if (document.hidden) jedaSemua();
      else jadwalPilihVideo();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      if (selectTimerRef.current !== null) window.clearTimeout(selectTimerRef.current);
      jedaSemua();
    };
  }, [jedaSemua, jadwalPilihVideo]);

  // ===== Load feed posts =====
  const muat = React.useCallback(
    async (awal: boolean) => {
      if (loadingRef.current) return;
      if (!awal && habis) return;
      loadingRef.current = true;
      if (awal) {
        setLoading(true);
        setErrorMsg("");
        setHabis(false);
        offsetRef.current = 0;
        setKomenCache({});
      } else {
        setLoadingMore(true);
      }
      try {
        const rows = await feedPostsList(PER_PAGE, awal ? 0 : offsetRef.current, userKey);
        const mapped: FeedItemWithMeta[] = rows.map((r) => ({ ...r, _r: Math.random() }));
        if (awal) {
          setItems(mapped);
          offsetRef.current = mapped.length;
        } else {
          setItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const next = [...prev];
            for (const m of mapped) {
              if (!seen.has(m.id)) {
                seen.add(m.id);
                next.push(m);
              }
            }
            offsetRef.current = next.length;
            return next;
          });
        }
        if (rows.length < PER_PAGE) setHabis(true);
      } catch (err) {
        if (awal) {
          setErrorMsg(err instanceof Error ? err.message : "Gagal memuat feed. Cek koneksi.");
        } else {
          toast.error("Gagal muat lanjutan feed.");
        }
      } finally {
        loadingRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [habis, userKey],
  );

  React.useEffect(() => {
    void muat(true);
  }, [userKey]);

  // Deep link (?id=N)
  React.useEffect(() => {
    if (!deepLinkId || loading) return;
    let cancelled = false;
    async function jump() {
      const exists = items.some((x) => x.id === deepLinkId);
      if (!exists) {
        try {
          const satu = await feedPostSatu(deepLinkId, userKey);
          if (satu && !cancelled) {
            setItems((prev) => [
              { ...satu, _r: Math.random(), _pin: true },
              ...prev.filter((x) => x.id !== satu.id),
            ]);
          } else if (!cancelled) {
            toast.error("Postingan tidak ketemu.");
            return;
          }
        } catch {
          return;
        }
      }
      requestAnimationFrame(() => {
        const card = feedListRef.current?.querySelector(`.feed-card[data-feed-id="${deepLinkId}"]`);
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
        setFlashId(deepLinkId);
        window.setTimeout(() => setFlashId(null), 2200);
      });
    }
    void jump();
    return () => {
      cancelled = true;
    };
  }, [deepLinkId, loading]);

  // Sorted & filtered display list (1:1 feed.js)
  const displayedItems = React.useMemo(() => {
    const filtered =
      filterKat === "semua" ? items : items.filter((it) => katOf(it) === filterKat);
    const BARU = 24 * 3600 * 1000;
    const skrg = Date.now();
    const isFresh = (it: FeedItemWithMeta) => {
      const t = new Date(it.created_at).getTime();
      return Boolean(t && skrg - t < BARU);
    };
    return [...filtered].sort((a, b) => {
      if (a._pin && b._pin) return 0;
      if (a._pin) return -1;
      if (b._pin) return 1;
      const fa = isFresh(a);
      const fb = isFresh(b);
      if (fa && fb) return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (fa) return -1;
      if (fb) return 1;
      return a._r - b._r;
    });
  }, [items, filterKat]);

  // IntersectionObserver for video cards & bottom sentinel
  React.useEffect(() => {
    const root = feedListRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        let needVideoCheck = false;
        for (const en of entries) {
          if (en.target === sentinelRef.current) {
            if (en.isIntersecting && !habis) {
              void muat(false);
            }
            continue;
          }
          if (en.target.querySelector("video")) needVideoCheck = true;
        }
        if (needVideoCheck) jadwalPilihVideo();
      },
      { rootMargin: "100px 0px 100px 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    root.querySelectorAll(".feed-card").forEach((c) => io.observe(c));
    if (sentinelRef.current) io.observe(sentinelRef.current);
    jadwalPilihVideo();

    return () => io.disconnect();
  }, [displayedItems, habis, muat, jadwalPilihVideo]);

  // Cleanup upload preview blob URL
  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleTogglePlay = (postId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const card = feedListRef.current?.querySelector(`.feed-card[data-feed-id="${postId}"]`) || null;
    const video = card?.querySelector("video") || null;
    if (!video) return;
    pastikanSrc(video);
    if (video.paused) putarVideo(card, video);
    else jedaVideo(card, video);
  };

  const handleToggleMute = (postId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const card = feedListRef.current?.querySelector(`.feed-card[data-feed-id="${postId}"]`) || null;
    const video = card?.querySelector("video") || null;
    if (!video) return;
    video.muted = !video.muted;
    suaraSet(!video.muted);
    sinkronIkonMute(card, video);
    if (!video.paused && !video.muted) {
      video.play().catch(() => {
        video.muted = true;
        sinkronIkonMute(card, video);
      });
    }
  };

  const handleLike = async (post: FeedItemWithMeta) => {
    if (!userKey) {
      toast.error("Gagal like, muat ulang dulu.");
      return;
    }
    const prevLiked = Boolean(post.liked);
    const prevCount = post.like_count || 0;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    setItems((prev) =>
      prev.map((x) =>
        x.id === post.id ? { ...x, liked: nextLiked, like_count: nextCount } : x,
      ),
    );
    try {
      const serverCount = await feedLikeToggle(post.id, userKey);
      setItems((prev) =>
        prev.map((x) => (x.id === post.id ? { ...x, like_count: serverCount } : x)),
      );
      if (nextLiked) void aktivitasCatat("like_feed", "Feed", `postingan #${post.id}`, user);
    } catch {
      setItems((prev) =>
        prev.map((x) =>
          x.id === post.id ? { ...x, liked: prevLiked, like_count: prevCount } : x,
        ),
      );
      toast.error("Gagal like. Cek koneksi.");
    }
  };

  const handleToggleKomen = async (postId: number) => {
    const nextOpen = !komenBuka[postId];
    setKomenBuka((prev) => ({ ...prev, [postId]: nextOpen }));
    if (nextOpen && !komenCache[postId]) {
      setKomenLoading((prev) => ({ ...prev, [postId]: true }));
      try {
        const rows = await feedKomenList(postId, 20, 0);
        setKomenCache((prev) => ({ ...prev, [postId]: rows }));
      } catch {
        setKomenCache((prev) => ({ ...prev, [postId]: [] }));
      } finally {
        setKomenLoading((prev) => ({ ...prev, [postId]: false }));
      }
    }
  };

  const handleKirimKomen = async (postId: number) => {
    const teks = String(komenInput[postId] || "").trim().slice(0, 300);
    if (!teks) {
      toast.error("Komentarnya diisi dulu.");
      return;
    }
    if (!isLoggedIn || !user) {
      toast.error("Login dulu buat komen.");
      return;
    }
    const nama = (user.nama || user.username || "Anonim").trim().slice(0, 80);
    try {
      await feedKomenTambah(postId, userKey, nama, teks);
      setKomenInput((prev) => ({ ...prev, [postId]: "" }));
      const rows = await feedKomenList(postId, 20, 0);
      setKomenCache((prev) => ({ ...prev, [postId]: rows }));
      setItems((prev) =>
        prev.map((x) => (x.id === postId ? { ...x, comment_count: rows.length } : x)),
      );
      void aktivitasCatat("komen_feed", "Feed", teks.slice(0, 80), user);
    } catch {
      toast.error("Gagal kirim komentar.");
    }
  };

  const handleHapusKomen = async (postId: number, komenId: number) => {
    if (!window.confirm("Hapus komentar ini?")) return;
    try {
      await feedKomenHapus(isOsis && user?.id ? user.id : 0, userKey, komenId);
      const rows = await feedKomenList(postId, 20, 0);
      setKomenCache((prev) => ({ ...prev, [postId]: rows }));
      setItems((prev) =>
        prev.map((x) => (x.id === postId ? { ...x, comment_count: rows.length } : x)),
      );
      toast.success("Komentar dihapus.");
    } catch {
      toast.error("Gagal hapus komentar.");
    }
  };

  const handleShare = async (post: FeedItemWithMeta) => {
    const url = `${window.location.origin}/feed?id=${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Feed OSIS TARPAN ONE",
          text: post.caption || "Lihat postingan OSIS!",
          url,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.success("Tautan disalin!");
      }
    } catch {
      // user cancelled share
    }
    void feedShareCat(post.id);
    setItems((prev) =>
      prev.map((x) => (x.id === post.id ? { ...x, share_count: (x.share_count || 0) + 1 } : x)),
    );
    void aktivitasCatat("share_feed", "Feed", `postingan #${post.id}`, user);
  };

  const handleHapusPost = async (post: FeedItemWithMeta) => {
    if (!isOsis || !user?.id) return;
    if (!window.confirm("Hapus postingan ini? Medianya ikut terhapus.")) return;
    try {
      await feedPostHapus(user.id, post.id);
      if (post.media_key) void hapusMediaR2(post.media_key).catch(() => {});
      setItems((prev) => prev.filter((x) => x.id !== post.id));
      toast.success("Postingan dihapus.");
      void aktivitasCatat("hapus_feed", "Feed", `postingan #${post.id}`, user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal hapus postingan");
    }
  };

  const handlePickFile = (file: File | undefined) => {
    if (!file) return;
    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (!isImg && !isVid) {
      toast.error("File harus foto atau video");
      return;
    }
    if (isVid && file.size > 100 * 1024 * 1024) {
      toast.error("Video max ±100MB biar ringan dibuka HP");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPendingKind(isVid ? "video" : "photo");
    setPreviewUrl(URL.createObjectURL(file));
  };

  const closeForm = () => {
    setFormOpen(false);
    setPendingFile(null);
    setPendingKind("photo");
    setPendingKat("aib");
    setCaptionInput("");
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
    setDragOver(false);
    setPosting(false);
  };

  const handleSimpanForm = async () => {
    if (!isOsis || !user?.id) return;
    const caption = captionInput.trim();
    if (!pendingFile) {
      toast.error("Pilih foto/video dulu");
      return;
    }
    if (!caption) {
      toast.error("Caption diisi dulu");
      return;
    }
    setPosting(true);
    try {
      const ext = extDariFile(pendingFile, pendingKind === "video" ? "mp4" : "jpg");
      const path = `feed/feed-${user.id}-${Date.now()}.${ext}`;
      const tid = toast.loading("Mengupload media...");
      await uploadMediaR2(pendingFile, path);
      await feedPostBuat(user.id, {
        media_type: pendingKind,
        media_key: path,
        thumb_key: "",
        caption,
        kategori: pendingKat,
      });
      toast.success("Postingan terbit!", { id: tid });
      void aktivitasCatat("upload_feed", "Feed", `${pendingKind} ${pendingKat}`, user);
      closeForm();
      await muat(true);
      window.scrollTo(0, 0);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal posting");
      setPosting(false);
    }
  };

  return (
    <section className="view active" data-view="feed">
      <div className="wrap feed-wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Scrolling Seru</div>
            <h2 className="sec-title">
              Feed <span className="red">OSIS</span>
            </h2>
            <p className="sec-sub">
              Scroll santai foto &amp; video Tarpan One. Urutan diacak tiap dibuka, postingan baru
              selalu di atas!
            </p>
          </div>
          <button
            type="button"
            className="btn btn-red"
            id="btnFeedRefresh"
            title="Muat ulang"
            onClick={() => void muat(true)}
          >
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>

        <div className="feed-filter" id="feedFilter">
          <button
            type="button"
            className={`feed-chip${filterKat === "semua" ? " on" : ""}`}
            onClick={() => setFilterKat("semua")}
          >
            <i className="fa-solid fa-layer-group" /> Semua
          </button>
          {KATEGORI_LIST.map((k) => (
            <button
              key={k.id}
              type="button"
              className={`feed-chip${filterKat === k.id ? " on" : ""}`}
              onClick={() => setFilterKat(k.id)}
            >
              <i className={k.icon} /> {k.label}
            </button>
          ))}
        </div>

        <div className="feed-list" id="feedList" ref={feedListRef}>
          {loading && items.length === 0 ? (
            <div className="loading-block">
              <div className="spinner" />
              Memuat feed...
            </div>
          ) : errorMsg && items.length === 0 ? (
            <div className="pesan-empty">
              <i className="fa-solid fa-triangle-exclamation" /> {errorMsg}
              <br />
              <br />
              <button type="button" className="btn btn-red btn-sm" onClick={() => void muat(true)}>
                <i className="fa-solid fa-rotate-right" /> Coba Lagi
              </button>
            </div>
          ) : displayedItems.length === 0 ? (
            filterKat !== "semua" && items.length > 0 ? (
              <div className="pesan-empty">
                <i className="fa-solid fa-filter" /> Belum ada postingan {filterKat}.
                <br />
                <br />
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => setFilterKat("semua")}
                >
                  Tampilkan semua
                </button>
              </div>
            ) : (
              <div className="pesan-empty">
                <i className="fa-solid fa-images" /> Belum ada postingan. Jadilah yang pertama!
              </div>
            )
          ) : (
            <>
              {displayedItems.map((it) => {
                const kat = katOf(it);
                const katInfo = KATEGORI_LIST.find((k) => k.id === kat) || KATEGORI_LIST[0];
                const canDel =
                  isSuper || (isOsis && user?.id && String(it.created_by) === String(user.id));
                const isOpenKomen = Boolean(komenBuka[it.id]);
                const komens = komenCache[it.id] || [];
                const inisial = (String(it.pengunggah || "?").trim().charAt(0) || "?").toUpperCase();

                return (
                  <article
                    key={it.id}
                    className={`feed-card${flashId === it.id ? " flash" : ""}`}
                    data-feed-id={it.id}
                  >
                    <div className="feed-head">
                      <span className="feed-avatar">{inisial}</span>
                      <div className="feed-who">
                        <b>{it.pengunggah || "OSIS"}</b>
                        <small>{fmtWaktuFeed(it.created_at)}</small>
                      </div>
                      <span className={`feed-kat feed-kat-${katInfo.id}`}>
                        <i className={katInfo.icon} /> {katInfo.label}
                      </span>
                      {canDel && (
                        <button
                          type="button"
                          className="feed-del"
                          title="Hapus postingan"
                          onClick={() => void handleHapusPost(it)}
                        >
                          <i className="fa-solid fa-trash-can" />
                        </button>
                      )}
                    </div>

                    {it.media_type === "video" ? (
                      <div className="feed-media" onClick={(e) => handleTogglePlay(it.id, e)}>
                        <video
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          poster={getThumb(it.media_key)}
                          data-src={getFoto(it.media_key)}
                        />
                        <span className="feed-play">
                          <i className="fa-solid fa-play" />
                        </span>
                        <button
                          type="button"
                          className="feed-mute"
                          title="Suara"
                          onClick={(e) => handleToggleMute(it.id, e)}
                        >
                          <i className="fa-solid fa-volume-xmark" />
                        </button>
                      </div>
                    ) : (
                      <FeedImage mediaKey={it.media_key} caption={it.caption} />
                    )}

                    <div className="feed-aksi">
                      <button
                        type="button"
                        className={`feed-btn${it.liked ? " on" : ""}`}
                        title="Suka"
                        onClick={() => void handleLike(it)}
                      >
                        <i className="fa-solid fa-heart" />
                        <span>{it.like_count || 0}</span>
                      </button>
                      <button
                        type="button"
                        className="feed-btn"
                        title="Komentar"
                        onClick={() => void handleToggleKomen(it.id)}
                      >
                        <i className="fa-solid fa-comment" />
                        <span>{it.comment_count || 0}</span>
                      </button>
                      <button
                        type="button"
                        className="feed-btn"
                        title="Bagikan"
                        onClick={() => void handleShare(it)}
                      >
                        <i className="fa-solid fa-share-nodes" />
                        <span>{it.share_count || 0}</span>
                      </button>
                    </div>

                    {it.caption ? (
                      <p className="feed-caption">
                        <b>{it.pengunggah || "OSIS"}</b> {it.caption}
                      </p>
                    ) : null}

                    {isOpenKomen && (
                      <div className="feed-kbox" id={`feedKbox-${it.id}`}>
                        {komenLoading[it.id] ? (
                          <div className="feed-komen-loading">
                            <i className="fa-solid fa-spinner fa-spin" /> Memuat komentar...
                          </div>
                        ) : (
                          <>
                            <div className="feed-komen-list">
                              {komens.length === 0 ? (
                                <div className="feed-komen-empty">
                                  Belum ada komentar. Jadilah yang pertama!
                                </div>
                              ) : (
                                komens.map((k) => {
                                  const bisaHapus =
                                    (userKey && String(k.user_key) === String(userKey)) || isOsis;
                                  const kInit =
                                    (String(k.nama || "?").trim().charAt(0) || "?").toUpperCase();
                                  return (
                                    <div className="feed-komen" key={k.id} data-komen-id={k.id}>
                                      <span className="feed-komen-avatar">{kInit}</span>
                                      <div className="feed-komen-body">
                                        <b>{k.nama || "Anonim"}</b>
                                        <p>{k.teks}</p>
                                      </div>
                                      {bisaHapus && (
                                        <button
                                          type="button"
                                          className="feed-komen-del"
                                          title="Hapus komentar"
                                          onClick={() => void handleHapusKomen(it.id, k.id)}
                                        >
                                          <i className="fa-solid fa-trash-can" />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>

                            {isLoggedIn ? (
                              <div className="feed-komen-form">
                                <input
                                  type="text"
                                  maxLength={300}
                                  placeholder="Tulis komentar..."
                                  autoComplete="off"
                                  value={komenInput[it.id] || ""}
                                  onChange={(e) =>
                                    setKomenInput((prev) => ({ ...prev, [it.id]: e.target.value }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") void handleKirimKomen(it.id);
                                  }}
                                />
                                <button
                                  type="button"
                                  title="Kirim"
                                  onClick={() => void handleKirimKomen(it.id)}
                                >
                                  <i className="fa-solid fa-paper-plane" />
                                </button>
                              </div>
                            ) : (
                              <Link
                                to="/login"
                                className="feed-komen-login"
                                onClick={() => {
                                  try {
                                    sessionStorage.setItem("osis_login_back", "/feed");
                                  } catch {
                                    // ignore
                                  }
                                }}
                              >
                                Login dulu buat komen
                              </Link>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {habis ? (
                <div className="feed-end">— Udah paling bawah nih! —</div>
              ) : (
                <div className="feed-loading" id="feedSentinel" ref={sentinelRef}>
                  <div className="spinner" /> {loadingMore ? "Memuat..." : "Gulir untuk muat lagi"}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* FAB Upload (terbuka untuk semua akun OSIS) */}
      {isOsis && (
        <button
          type="button"
          className="gal-fab"
          id="btnTambahFeed"
          title="Buat postingan"
          aria-label="Buat postingan"
          onClick={() => setFormOpen(true)}
        >
          <i className="fa-solid fa-plus" />
        </button>
      )}

      {/* Modal Upload Feed */}
      {formOpen && (
        <div
          id="feedFormOverlay"
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeForm();
          }}
        >
          <div className="prestasi-form-box">
            <div
              className="form-head"
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
            >
              <span>
                <i className="fa-solid fa-plus" /> Postingan Baru
              </span>
              <button type="button" className="icon-btn" title="Tutup" onClick={closeForm}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div
              className={`prestasi-drop${pendingFile ? " has-file" : ""}${dragOver ? " dragover" : ""}`}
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
                handlePickFile(e.dataTransfer.files?.[0]);
              }}
            >
              {!pendingFile ? (
                <div className="prestasi-drop-inner">
                  <i className="fa-solid fa-cloud-arrow-up" />
                  <span>Klik atau drag foto/video ke sini</span>
                  <small>JPG/PNG/WEBP/MP4/WEBM (foto otomatis compress)</small>
                </div>
              ) : pendingKind === "video" ? (
                <video
                  src={previewUrl}
                  style={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain", borderRadius: 12 }}
                  muted
                  playsInline
                  loop
                  autoPlay
                  preload="metadata"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Preview"
                  style={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain", borderRadius: 12 }}
                />
              )}
            </div>

            {pendingFile && (
              <div className="feed-filemeta">
                <i className={pendingKind === "video" ? "fa-solid fa-clapperboard" : "fa-solid fa-image"} />
                <b>{pendingFile.name}</b>
                <span>
                  {fmtSize(pendingFile.size)} &middot; {pendingKind === "video" ? "Video" : "Foto"}
                </span>
                <small>Ketuk pratinjau buat ganti</small>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              style={{ display: "none" }}
              onChange={(e) => {
                handlePickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            <div className="field" style={{ marginTop: 12 }}>
              <label>Kategori</label>
              <div className="feed-kat-pick">
                {KATEGORI_LIST.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    className={`feed-kat-pick-btn${pendingKat === k.id ? " on" : ""}`}
                    title={k.desc}
                    onClick={() => setPendingKat(k.id)}
                  >
                    <i className={k.icon} /> {k.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label>Caption</label>
              <textarea
                className="admin-input admin-textarea"
                placeholder="Tulis caption..."
                maxLength={500}
                rows={3}
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
              />
            </div>

            <div className="form-actions-row" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-white" onClick={closeForm}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn-red"
                disabled={posting}
                onClick={() => void handleSimpanForm()}
              >
                {posting ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" /> Memposting...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" /> Posting
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
