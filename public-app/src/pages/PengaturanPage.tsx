import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  cekStatusPolling,
  getPollingJudul,
  getSemuaPengaturan,
  setPollingStatus,
  simpanPengaturan,
} from "@/api/standalone";
import {
  ALL_PUBLIC_ROUTES,
  DEFAULT_BOTTOMNAV,
  type BottomNavConfig,
  type BottomNavItem,
} from "@/components/BottomNav";
import { StandaloneTopNav } from "@/components/StandaloneTopNav";
import { useAuth } from "@/contexts/AuthContext";
import { FOTO_DEFAULT, useSiteEdit } from "@/contexts/SiteEditContext";
import { useTheme } from "@/contexts/ThemeContext";
import { modeAkses } from "@/lib/aktivitas";
import { APP_CONFIG } from "@/lib/config";
import { clearQueryCacheStorage } from "@/lib/query-cache";
import { getFoto } from "@/lib/r2";
import { cekOk, getDeviceId, supabase } from "@/lib/supabase";

const SITE_DEFAULTS: Record<string, string> = {
  hero_badge: "Est. 2010 — Satu Keluarga",
  hero_line1: "OSIS",
  hero_line2: "TARPAN",
  hero_line3: "ONE",
  hero_tagline:
    "Organisasi kepemimpinan siswa yang berintegritas, beretika mulia, dan berdampak nyata untuk sekolah.",
  pembina_name: "Robi Sanusi, S.E",
  pembina_jabatan: "Masa Jabatan: 2010 — 2026",
  pembina_quote: "Bersatu kita teguh, bercerai kita runtuh.",
  prestasi_banner_title: "Generasi Emas Penuh Aksi",
  prestasi_banner_desc:
    "OSIS Taruna Harapan 1 Cipatat meraih penghargaan tingkat kabupaten.",
  footer_version: "v14.1.0",
  visi_text:
    "Menjadikan OSIS sebagai laboratorium kepemimpinan siswa yang berintegritas, beretika mulia, dan berdampak positif bagi sekolah dan masyarakat.",
  misi_1_title: "Pembinaan Kepemimpinan",
  misi_1_desc:
    "Menjadikan OSIS sebagai sarana pembinaan kepemimpinan siswa yang berlandaskan integritas dan etika mulia.",
  misi_2_title: "Tanggung Jawab & Disiplin",
  misi_2_desc:
    "Menumbuhkan sikap tanggung jawab, kedisiplinan, dan keteladanan dalam setiap peran dan aktivitas OSIS.",
  misi_3_title: "Tata Kelola Adaptif",
  misi_3_desc:
    "Mewujudkan tata kelola OSIS yang adaptif, tertib administrasi, dan menjunjung keterbukaan di setiap prosesnya.",
  misi_4_title: "Program Kerja Inovatif",
  misi_4_desc:
    "Menghadirkan program kerja yang inovatif, solutif, dan berdampak nyata bagi warga sekolah serta masyarakat.",
  logo_makna_desc:
    "Setiap elemen dalam logo OSIS Tarpan One memiliki makna yang mencerminkan nilai, semangat, dan identitas organisasi.",
  logo_1_title: "Perisai",
  logo_1_desc: "Bentuk perisai melambangkan keteguhan dan perlindungan.",
  logo_1_mdesc: "Keteguhan dan perlindungan.",
  logo_2_title: "Tulisan OSIS",
  logo_2_desc: "Identitas organisasi siswa intra sekolah.",
  logo_2_mdesc: "Identitas siswa.",
  logo_3_title: "Bintang",
  logo_3_desc: "Cita-cita, harapan, dan nilai yang menjadi pedoman.",
  logo_3_mdesc: "Cita-cita dan pedoman.",
  logo_4_title: "Padi",
  logo_4_desc: "Kesejahteraan, kemakmuran, dan harapan untuk berkembang bersama.",
  logo_4_mdesc: "Kesejahteraan bersama.",
  logo_5_title: "Kapas",
  logo_5_desc: "Kesucian, kejujuran, dan kebersamaan.",
  logo_5_mdesc: "Suci, jujur, kompak.",
  logo_6_title: "Obor",
  logo_6_desc: "Semangat, ilmu pengetahuan, dan penerangan.",
  logo_6_mdesc: "Semangat dan ilmu.",
  logo_7_title: "Nama Sekolah",
  logo_7_desc: "SMK Taruna Harapan 1 Cipatat sebagai identitas dan asal organisasi.",
  logo_7_mdesc: "SMK Taruna Harapan 1 Cipatat.",
  logo_8_title: "Sayap",
  logo_8_desc:
    "Sepasang sayap melambangkan cita-cita tinggi, kebebasan berkarya, dan gerak dinamis untuk terbang meraih masa depan.",
  logo_8_mdesc: "Cita-cita tinggi dan gerak dinamis.",
  kontak_ig_url: "https://instagram.com/osis_smktarpanone",
  kontak_ig_handle: "@osis_smktarpanone",
  kontak_tt_url: "https://tiktok.com/@osis_tarpan",
  kontak_tt_handle: "@osis_tarpan",
  kontak_yt_url: "https://youtube.com/@osisrinyuhtarpanone",
  kontak_yt_handle: "OSIS Rinyuh Tarpan One",
  kontak_wa_url: "https://whatsapp.com/channel/0029VavIK3L5a23uXQChYz02",
  kontak_wa_handle: "Saluran Resmi",
  kontak_email_url: "mailto:osisrinyuh10@gmail.com",
  kontak_email_handle: "osisrinyuh10@gmail.com",
  musik_rule_1_title: "Lagu Harus Sopan",
  musik_rule_1_desc:
    "Pastikan lagu yang direquest tidak mengandung kata-kata kasar, unsur seksual, penghinaan, atau konten tidak pantas lainnya yang tidak sesuai dengan lingkungan sekolah.",
  musik_rule_2_title: "Pemilihan Lagu",
  musik_rule_2_desc: "Lagu dipilih acak, yang lagi trend di pilih duluan.",
  musik_rule_3_title: "Masa Expired",
  musik_rule_3_desc:
    "Lagu yang udah tenggelam 3+ hari gabakal di play, karna banyak yang requestnya.",
  musik_rule_note_tag: "Catatan",
  musik_rule_note:
    "Mohon maaf kalo lagu yang direquest ga selalu bisa diputer, kuota jam istirahat terbatas.",
};

const KUOTA_ASPIRASI: Array<[string, string]> = [
  ["1", "1x / hari (Ketat)"],
  ["2", "2x / hari"],
  ["3", "3x / hari"],
  ["5", "5x / hari"],
  ["10", "10x / hari"],
  ["0", "Tanpa Batas Harian"],
];

const KUOTA_LAGU: Array<[string, string]> = [
  ["1", "1 lagu / hari (Standar)"],
  ["2", "2 lagu / hari"],
  ["3", "3 lagu / hari"],
  ["5", "5 lagu / hari"],
  ["10", "10 lagu / hari"],
  ["0", "Tanpa Batas Harian"],
];

const SOCIALS: Array<[string, string, string]> = [
  ["ig", "Instagram", "fa-brands fa-instagram"],
  ["tt", "TikTok", "fa-brands fa-tiktok"],
  ["yt", "YouTube", "fa-brands fa-youtube"],
  ["wa", "Saluran WhatsApp", "fa-brands fa-whatsapp"],
  ["email", "Email Resmi", "fa-solid fa-envelope"],
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type CatId =
  | "semua"
  | "akun"
  | "tampilan"
  | "aplikasi"
  | "fitur-publik"
  | "konten-web"
  | "nav-publik";

function fmtBytes(n: number): string {
  const b = Number(n) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function measureLocalStorage() {
  let cacheBytes = 0;
  let cacheCount = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i) || "";
      const val = localStorage.getItem(k) || "";
      if (
        k.startsWith("osis_cache_") ||
        k.startsWith("public_rq_cache") ||
        k === "changelog_cache" ||
        k === "changelog_publik_cache_v2" ||
        k === "cache_papan_info"
      ) {
        cacheCount += 1;
        cacheBytes += val.length * 2;
      }
    }
  } catch {
    // ignore
  }
  return { cacheBytes, cacheCount };
}

function readBoolPref(key: string, defaultVal: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return defaultVal;
    return v === "1";
  } catch {
    return defaultVal;
  }
}

export default function PengaturanPage() {
  const queryClient = useQueryClient();
  const { user, akses, isOsis, isBiasa, isSuper, isSimulasi, bisa, logout } = useAuth();
  const { isDark, setTheme } = useTheme();
  const { texts, photos, getWebFotoUrl, saveText, uploadWebFoto } = useSiteEdit();

  const canFiturPublik = bisa("aspirasi") || bisa("lagu") || bisa("polling") || bisa("site");
  const canSite = bisa("site");

  const [activeCat, setActiveCat] = React.useState<CatId>("akun");
  const [searchQ, setSearchQ] = React.useState("");

  // Local device preferences
  const [feedAutoplay, setFeedAutoplay] = React.useState(() => readBoolPref("feed_autoplay", true));
  const [feedSuara, setFeedSuara] = React.useState(() => readBoolPref("feed_suara", false));

  // PWA & Storage info
  const [swReady, setSwReady] = React.useState(false);
  const [installEvt, setInstallEvt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [storageInfo, setStorageInfo] = React.useState<{
    usage: number;
    quota: number;
    cacheBytes: number;
    cacheCount: number;
  }>(() => ({ usage: 0, quota: 0, ...measureLocalStorage() }));

  // Site content form drafts
  const [polJudulDraft, setPolJudulDraft] = React.useState("");
  const [siteDrafts, setSiteDrafts] = React.useState<Record<string, string>>({});
  const [savingGroup, setSavingGroup] = React.useState<string>("");
  const [subOpen, setSubOpen] = React.useState<Record<string, boolean>>({
    misi_1: true,
    logo_1: true,
    soc_ig: true,
    rule_1: true,
  });

  // Photo upload ref
  const photoInputRef = React.useRef<HTMLInputElement>(null);
  const photoKeyRef = React.useRef<string>("");

  // BottomNav builder state
  const [bnavDraft, setBnavDraft] = React.useState<BottomNavConfig>(DEFAULT_BOTTOMNAV);
  const [bnavEditKey, setBnavEditKey] = React.useState<string | null>(null);
  const [bnavEditItem, setBnavEditItem] = React.useState<BottomNavItem | null>(null);
  const [savingBnav, setSavingBnav] = React.useState(false);

  // Server queries (hanya jalan kalau punya hak terkait)
  const pengaturanQuery = useQuery<Record<string, string>>({
    queryKey: ["pengaturan_semua"],
    queryFn: getSemuaPengaturan,
    enabled: canFiturPublik,
    staleTime: 60_000,
  });

  const polStatusQuery = useQuery<"BUKA" | "TUTUP">({
    queryKey: ["polling_status"],
    queryFn: cekStatusPolling,
    enabled: canFiturPublik,
    staleTime: 60_000,
  });

  const polJudulQuery = useQuery<string>({
    queryKey: ["polling_judul"],
    queryFn: getPollingJudul,
    enabled: canFiturPublik,
    staleTime: 60_000,
  });

  const bottomnavQuery = useQuery<BottomNavConfig>({
    queryKey: ["bottomnav"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_content")
        .select("nilai")
        .eq("kunci", "bottomnav_menu")
        .maybeSingle();
      if (error || !data?.nilai) return DEFAULT_BOTTOMNAV;
      try {
        const parsed = JSON.parse(String(data.nilai)) as Partial<BottomNavConfig>;
        if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) {
          return {
            tabs: parsed.tabs.slice(0, 4),
            sheet: Array.isArray(parsed.sheet) ? parsed.sheet.slice(0, 12) : [],
          };
        }
      } catch {
        // fallback
      }
      return DEFAULT_BOTTOMNAV;
    },
    enabled: canSite,
    staleTime: 60_000,
  });

  // Sync draft state saat data server masuk
  React.useEffect(() => {
    if (polJudulQuery.data) setPolJudulDraft(polJudulQuery.data);
  }, [polJudulQuery.data]);

  React.useEffect(() => {
    if (bottomnavQuery.data) {
      setBnavDraft(JSON.parse(JSON.stringify(bottomnavQuery.data)) as BottomNavConfig);
    }
  }, [bottomnavQuery.data]);

  React.useEffect(() => {
    setSiteDrafts((prev) => {
      const merged: Record<string, string> = {};
      for (const key of Object.keys(SITE_DEFAULTS)) {
        merged[key] =
          prev[key] !== undefined
            ? prev[key]
            : texts[key] !== undefined && texts[key] !== ""
              ? texts[key]
              : SITE_DEFAULTS[key];
      }
      return merged;
    });
  }, [texts]);

  const refreshStorageInfo = React.useCallback(async () => {
    const local = measureLocalStorage();
    let usage = 0;
    let quota = 0;
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        usage = Number(est.usage) || 0;
        quota = Number(est.quota) || 0;
      }
    } catch {
      // ignore
    }
    setStorageInfo({ usage, quota, ...local });
  }, []);

  React.useEffect(() => {
    setSwReady(Boolean("serviceWorker" in navigator && navigator.serviceWorker.controller));
    void refreshStorageInfo();
    const onBip = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, [refreshStorageInfo]);

  // Daftar kategori rapi
  const categories = React.useMemo(() => {
    const list: Array<{ id: CatId; grup: string; label: string; icon: string }> = [
      { id: "semua", grup: "Ringkas", label: "Semua Pengaturan", icon: "fa-solid fa-layer-group" },
      { id: "akun", grup: "Perangkat & Akun", label: "Akun & Sesi", icon: "fa-solid fa-circle-user" },
      { id: "tampilan", grup: "Perangkat & Akun", label: "Tampilan & Media", icon: "fa-solid fa-palette" },
      { id: "aplikasi", grup: "Perangkat & Akun", label: "Aplikasi & Data", icon: "fa-solid fa-mobile-screen-button" },
    ];
    if (canFiturPublik) {
      list.push({
        id: "fitur-publik",
        grup: "Situs Publik",
        label: "Sakelar & Kuota",
        icon: "fa-solid fa-toggle-on",
      });
    }
    if (canSite) {
      list.push(
        {
          id: "konten-web",
          grup: "Situs Publik",
          label: "Identitas & Konten",
          icon: "fa-solid fa-wand-magic-sparkles",
        },
        {
          id: "nav-publik",
          grup: "Situs Publik",
          label: "Navigasi Bawah",
          icon: "fa-solid fa-compass",
        },
      );
    }
    return list;
  }, [canFiturPublik, canSite]);

  React.useEffect(() => {
    if (!categories.some((c) => c.id === activeCat)) {
      setActiveCat("akun");
    }
  }, [categories, activeCat]);

  const navGroups = React.useMemo(() => {
    const groups: Array<{ nama: string; items: typeof categories }> = [];
    for (const c of categories) {
      let g = groups.find((x) => x.nama === c.grup);
      if (!g) {
        g = { nama: c.grup, items: [] };
        groups.push(g);
      }
      g.items.push(c);
    }
    return groups;
  }, [categories]);

  const qNorm = searchQ.trim().toLowerCase();
  const isSecVisible = (sec: CatId, keywords: string) => {
    if (qNorm) return keywords.toLowerCase().includes(qNorm);
    return activeCat === "semua" || activeCat === sec;
  };

  // ============ HANDLERS LOKAL ============
  const toggleFeedAuto = (checked: boolean) => {
    setFeedAutoplay(checked);
    try {
      localStorage.setItem("feed_autoplay", checked ? "1" : "0");
    } catch {
      // ignore
    }
    toast.success(checked ? "Putar video otomatis aktif." : "Mode hemat kuota aktif (autoplay mati).");
  };

  const toggleFeedSuara = (checked: boolean) => {
    setFeedSuara(checked);
    try {
      localStorage.setItem("feed_suara", checked ? "1" : "0");
    } catch {
      // ignore
    }
    toast.success(checked ? "Video Feed dimulai dengan suara." : "Video Feed dimulai dalam mode bisu.");
  };

  const resetHints = () => {
    try {
      ["fotoSwipeHintOff", "angkatanSwipeHintOff", "navMoreOpened"].forEach((k) =>
        localStorage.removeItem(k),
      );
    } catch {
      // ignore
    }
    toast.success("Petunjuk geser & pemandu menu akan muncul lagi.");
  };

  const handleInstallPwa = async () => {
    if (!installEvt) return;
    try {
      await installEvt.prompt();
      await installEvt.userChoice;
      setInstallEvt(null);
    } catch {
      // ignore
    }
  };

  const handleCheckSwUpdate = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
            toast.info("Versi baru ditemukan, memuat ulang...");
            window.setTimeout(() => window.location.reload(), 600);
            return;
          }
        }
      }
      toast.success("Aplikasi sudah berada pada versi terbaru.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memeriksa update.");
    }
  };

  const handleClearCache = async () => {
    if (!window.confirm("Bersihkan seluruh cache offline di perangkat ini? Login tidak ikut keluar.")) {
      return;
    }
    clearQueryCacheStorage();
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i) || "";
        if (
          k.startsWith("osis_cache_") ||
          k === "changelog_cache" ||
          k === "changelog_publik_cache_v2" ||
          k === "cache_papan_info"
        ) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    queryClient.clear();
    await refreshStorageInfo();
    toast.success("Cache lokal berhasil dibersihkan.");
  };

  const handleResetPrefs = () => {
    if (!window.confirm("Kembalikan tema dan preferensi media ke setelan bawaan?")) return;
    try {
      ["tarpan_theme", "feed_autoplay", "feed_suara"].forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    setTheme("light");
    setFeedAutoplay(true);
    setFeedSuara(false);
    toast.success("Preferensi perangkat dikembalikan ke bawaan.");
  };

  const handleWipeAll = async () => {
    if (
      !window.confirm(
        "Hapus SEMUA data lokal (sesi login, preferensi, cache) di perangkat ini?",
      )
    ) {
      return;
    }
    if (!window.confirm("Konfirmasi terakhir: Kamu harus login ulang sesudahnya. Lanjutkan?")) {
      return;
    }
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore
    }
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // ignore
    }
    window.location.reload();
  };

  const handleRefreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["site_content"] }),
      queryClient.invalidateQueries({ queryKey: ["web_foto"] }),
      queryClient.invalidateQueries({ queryKey: ["pengaturan_semua"] }),
      queryClient.invalidateQueries({ queryKey: ["polling_status"] }),
      queryClient.invalidateQueries({ queryKey: ["polling_judul"] }),
      queryClient.invalidateQueries({ queryKey: ["bottomnav"] }),
      refreshStorageInfo(),
    ]);
    toast.info("Pengaturan diperbarui dari server.");
  };

  // ============ HANDLERS SITUS PUBLIK (SERVER) ============
  const handleSavePengaturanKey = async (kunci: string, nilai: string) => {
    if (!user || user.mode !== "osis") return;
    try {
      await simpanPengaturan(user.id, kunci, nilai);
      queryClient.setQueryData<Record<string, string>>(["pengaturan_semua"], (prev) => ({
        ...(prev || {}),
        [kunci]: nilai,
      }));
      toast.success(`Pengaturan ${kunci.replace(/_/g, " ")} disimpan (${nilai}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan pengaturan");
    }
  };

  const handleSetPolStatus = async (val: "BUKA" | "TUTUP") => {
    if (!user || user.mode !== "osis") return;
    try {
      await setPollingStatus(user.id, val);
      queryClient.setQueryData(["polling_status"], val);
      toast.success(`Status Polling diubah menjadi ${val}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal ubah status polling");
    }
  };

  const handleSavePolJudul = async () => {
    const val = polJudulDraft.trim();
    if (!val) {
      toast.error("Judul polling wajib diisi.");
      return;
    }
    setSavingGroup("pol_judul");
    try {
      await saveText("polling_judul", val);
      queryClient.setQueryData(["polling_judul"], val);
    } finally {
      setSavingGroup("");
    }
  };

  const siteVal = (key: string) => siteDrafts[key] ?? texts[key] ?? SITE_DEFAULTS[key] ?? "";

  const setSiteVal = (key: string, val: string) => {
    setSiteDrafts((prev) => ({ ...prev, [key]: val }));
  };

  const saveSiteGroup = async (groupId: string, keys: string[]) => {
    if (!canSite) return;
    const changes: Array<[string, string]> = [];
    for (const k of keys) {
      const next = String(siteVal(k) || "").trim();
      const orig = String(texts[k] || SITE_DEFAULTS[k] || "").trim();
      if (/_url$/.test(k) && next && !/^(https?:\/\/|mailto:)/i.test(next)) {
        toast.error(`URL tidak valid pada ${k} (wajib https:// atau mailto:).`);
        return;
      }
      if (next !== orig) changes.push([k, next]);
    }
    if (!changes.length) {
      toast.info("Tidak ada perubahan baru untuk disimpan.");
      return;
    }
    setSavingGroup(groupId);
    try {
      for (const [k, v] of changes) {
        await saveText(k, v);
      }
    } finally {
      setSavingGroup("");
    }
  };

  const triggerPickPhoto = (key: string) => {
    photoKeyRef.current = key;
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
      photoInputRef.current.click();
    }
  };

  const onPhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    const key = photoKeyRef.current;
    if (f && key) {
      void uploadWebFoto(key, f);
    }
  };

  // ============ BOTTOMNAV BUILDER HANDLERS ============
  const moveBnav = (sek: "tabs" | "sheet", idx: number, dir: -1 | 1) => {
    setBnavDraft((prev) => {
      const arr = [...prev[sek]];
      const j = idx + dir;
      if (j < 0 || j >= arr.length) return prev;
      [arr[idx], arr[j]] = [arr[j], arr[idx]];
      return { ...prev, [sek]: arr };
    });
    setBnavEditKey(null);
  };

  const swapBnav = (sek: "tabs" | "sheet", idx: number) => {
    setBnavDraft((prev) => {
      const from = [...prev[sek]];
      const item = from[idx];
      if (!item) return prev;
      if (sek === "sheet") {
        if (!item.route) {
          toast.error("Link luar hanya bisa dipasang di Menu Lainnya.");
          return prev;
        }
        if (prev.tabs.length >= 4) {
          toast.error("Tab bawah maksimal 4 item.");
          return prev;
        }
        return {
          tabs: [...prev.tabs, { route: item.route, label: item.label, icon: item.icon }],
          sheet: from.filter((_, i) => i !== idx),
        };
      }
      if (prev.tabs.length <= 1) {
        toast.error("Tab bawah minimal 1 item.");
        return prev;
      }
      return {
        tabs: from.filter((_, i) => i !== idx),
        sheet: [
          ...prev.sheet,
          { route: item.route, label: item.label, icon: item.icon, sub: "", short: item.label.slice(0, 12) },
        ],
      };
    });
    setBnavEditKey(null);
  };

  const deleteBnav = (sek: "tabs" | "sheet", idx: number) => {
    if (sek === "tabs" && bnavDraft.tabs.length <= 1) {
      toast.error("Tab bawah minimal 1.");
      return;
    }
    if (!window.confirm("Hapus item ini dari draf navigasi?")) return;
    setBnavDraft((prev) => ({
      ...prev,
      [sek]: prev[sek].filter((_, i) => i !== idx),
    }));
    setBnavEditKey(null);
  };

  const openEditBnav = (sek: "tabs" | "sheet", idx: number) => {
    const it = bnavDraft[sek][idx];
    if (!it) return;
    setBnavEditKey(`${sek}:${idx}`);
    setBnavEditItem({ ...it });
  };

  const applyEditBnav = (sek: "tabs" | "sheet", idx: number) => {
    if (!bnavEditItem) return;
    const lbl = (bnavEditItem.label || "").trim();
    if (!lbl) {
      toast.error("Label wajib diisi.");
      return;
    }
    if (bnavEditItem.href && !/^(https?:\/\/|mailto:)/i.test(bnavEditItem.href.trim())) {
      toast.error("Link wajib diawali https:// atau mailto:.");
      return;
    }
    setBnavDraft((prev) => {
      const next = [...prev[sek]];
      next[idx] = {
        ...bnavEditItem,
        label: lbl.slice(0, 20),
        icon: (bnavEditItem.icon || "fa-solid fa-link").trim().slice(0, 80),
        ...(sek === "sheet"
          ? {
              short: (bnavEditItem.short || "").trim().slice(0, 12),
              sub: (bnavEditItem.sub || "").trim().slice(0, 40),
            }
          : {}),
      };
      return { ...prev, [sek]: next };
    });
    setBnavEditKey(null);
    setBnavEditItem(null);
  };

  const addBnavRoute = (sek: "tabs" | "sheet") => {
    if (sek === "tabs" && bnavDraft.tabs.length >= 4) {
      toast.error("Tab bawah penuh (maks 4).");
      return;
    }
    if (sek === "sheet" && bnavDraft.sheet.length >= 12) {
      toast.error("Menu Lainnya penuh (maks 12).");
      return;
    }
    const used = new Set([...bnavDraft.tabs, ...bnavDraft.sheet].map((x) => x.route).filter(Boolean));
    const sisa = ALL_PUBLIC_ROUTES.find((r) => !used.has(r.route));
    if (!sisa) {
      toast.error("Semua rute publik sudah terpasang.");
      return;
    }
    const nextItem: BottomNavItem =
      sek === "tabs"
        ? { route: sisa.route, label: sisa.label, icon: sisa.icon }
        : { route: sisa.route, label: sisa.label, icon: sisa.icon, sub: "", short: sisa.label.slice(0, 12) };
    const nextIdx = bnavDraft[sek].length;
    setBnavDraft((prev) => ({ ...prev, [sek]: [...prev[sek], nextItem] }));
    setBnavEditKey(`${sek}:${nextIdx}`);
    setBnavEditItem({ ...nextItem });
  };

  const addBnavHref = () => {
    if (bnavDraft.sheet.length >= 12) {
      toast.error("Menu Lainnya penuh (maks 12).");
      return;
    }
    const nextItem: BottomNavItem = {
      href: `${APP_CONFIG.PUBLIC_SITE_URL}/polling`,
      label: "Polling OSIS",
      sub: "E-Voting",
      icon: "fa-solid fa-check-to-slot",
      short: "Polling",
    };
    const nextIdx = bnavDraft.sheet.length;
    setBnavDraft((prev) => ({ ...prev, sheet: [...prev.sheet, nextItem] }));
    setBnavEditKey(`sheet:${nextIdx}`);
    setBnavEditItem({ ...nextItem });
  };

  const saveBnav = async (target: BottomNavConfig) => {
    if (!user || user.mode !== "osis") return;
    setSavingBnav(true);
    try {
      const { data, error } = await supabase.rpc("simpan_bottomnav", {
        p_user_id: user.id,
        p_menu: target,
      });
      if (error) throw error;
      cekOk(data);
      queryClient.setQueryData(["bottomnav"], target);
      toast.success("Susunan navigasi publik disimpan!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan navigasi");
    } finally {
      setSavingBnav(false);
    }
  };

  const resetBnav = async () => {
    if (!window.confirm("Kembalikan navigasi publik ke susunan bawaan untuk semua pengunjung?")) {
      return;
    }
    const def = JSON.parse(JSON.stringify(DEFAULT_BOTTOMNAV)) as BottomNavConfig;
    setBnavDraft(def);
    setBnavEditKey(null);
    await saveBnav(def);
  };

  // Visibility evaluasi untuk pencarian
  const showAkun = isSecVisible("akun", "akun sesi login logout profil perangkat id device portal osis");
  const showTampilan = isSecVisible(
    "tampilan",
    "tampilan tema mode gelap terang dark light media feed video suara autoplay hemat kuota petunjuk geser hint",
  );
  const showAplikasi = isSecVisible(
    "aplikasi",
    "aplikasi pwa install service worker update changelog penyimpanan storage cache offline reset preferensi hapus data lokal",
  );
  const showFitur =
    canFiturPublik &&
    isSecVisible(
      "fitur-publik",
      "sakelar kuota kotak aspirasi batas harian request lagu radio polling evoting waketos buka tutup judul",
    );
  const showKonten =
    canSite &&
    isSecVisible(
      "konten-web",
      "identitas foto logo pembina background r2 hero tagline prestasi footer visi misi makna logo kontak sosial media instagram tiktok youtube whatsapp email aturan radio",
    );
  const showNav =
    canSite &&
    isSecVisible("nav-publik", "navigasi bawah publik bottomnav tab menu lainnya sheet");

  const anyVisible = showAkun || showTampilan || showAplikasi || showFitur || showKonten || showNav;

  const pData = pengaturanQuery.data || {};
  const aspBuka = String(pData.status_aspirasi || "BUKA").toUpperCase() !== "TUTUP";
  const laguBuka = String(pData.status_lagu || "BUKA").toUpperCase() !== "TUTUP";
  const batasAsp = pData.batas_harian_aspirasi ?? "1";
  const batasLagu = pData.batas_harian_lagu ?? "1";
  const polBuka = (polStatusQuery.data || "BUKA") !== "TUTUP";
  const isStandalone = modeAkses() === "app";
  const devId = getDeviceId();
  const storagePct =
    storageInfo.quota > 0
      ? Math.min(100, Math.max(2, (storageInfo.usage / storageInfo.quota) * 100))
      : 4;

  const toggleSub = (key: string) =>
    setSubOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <>
      <StandaloneTopNav
        subtitle="Pengaturan Situs Publik"
        extraBefore={
          <>
            <Link to="/" className="btn btn-white btn-sm">
              <i className="fa-solid fa-house" /> <span>Beranda</span>
            </Link>
            {isOsis && (
              <a
                href={APP_CONFIG.INTERNAL_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-white btn-sm"
              >
                <i className="fa-solid fa-grip" /> <span>Portal Internal</span>
              </a>
            )}
          </>
        }
      />

      <main className="stg-shell">
        {/* HERO */}
        <section className="stg-hero">
          <div className="stg-hero-top">
            <div className="stg-hero-title-wrap">
              <span className="stg-hero-ico" aria-hidden="true">
                <i className="fa-solid fa-sliders" />
              </span>
              <div className="stg-hero-copy">
                <span className="stg-kicker">
                  <i className="fa-solid fa-gear" /> Situs Publik
                </span>
                <h1>
                  Pengaturan <span className="red">TARPAN ONE</span>
                </h1>
                <p>
                  Atur tampilan, media Feed, penyimpanan perangkat ini, dan konfigurasi halaman
                  publik sesuai hak aksesmu.
                </p>
              </div>
            </div>
            <div className="stg-hero-actions">
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => void handleRefreshAll()}
              >
                <i className="fa-solid fa-rotate" /> Muat Ulang
              </button>
            </div>
          </div>

          <div className="stg-hero-stats">
            {isOsis ? (
              isSuper ? (
                <span className="stg-stat-chip is-super">
                  <i className="fa-solid fa-crown" /> Super Admin · {user?.nama || user?.username}
                </span>
              ) : (
                <span className="stg-stat-chip is-osis">
                  <i className="fa-solid fa-id-card" /> Pengurus OSIS ·{" "}
                  {user?.nama || user?.username}
                </span>
              )
            ) : isBiasa ? (
              <span className="stg-stat-chip">
                <i className="fa-solid fa-user" /> Akun Siswa · @{user?.username || "-"}
              </span>
            ) : (
              <span className="stg-stat-chip">
                <i className="fa-solid fa-mobile-screen" /> Mode Tamu (Lokal)
              </span>
            )}

            <span className="stg-stat-chip">
              <i className={`fa-solid ${isDark ? "fa-moon" : "fa-sun"}`} /> Tema{" "}
              {isDark ? "Gelap" : "Terang"}
            </span>
            <span className="stg-stat-chip">
              <i className="fa-solid fa-bolt" /> {swReady ? "PWA Offline Siap" : "Mode Online"}
            </span>
          </div>
        </section>

        {/* STICKY SEARCH BAR */}
        <div className="stg-search-bar" role="search">
          <i className="fa-solid fa-magnifying-glass stg-s-ico" aria-hidden="true" />
          <input
            type="search"
            className="stg-search-inp"
            placeholder="Cari pengaturan... (cth: tema, feed, cache, aspirasi, lagu, polling, logo, navigasi)"
            autoComplete="off"
            aria-label="Cari pengaturan"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          {searchQ && (
            <button
              type="button"
              className="stg-search-clr"
              aria-label="Bersihkan pencarian"
              onClick={() => setSearchQ("")}
            >
              <i className="fa-solid fa-xmark" />
            </button>
          )}
        </div>

        {/* 2-COLUMN LAYOUT */}
        <div className="stg-layout">
          <aside className="stg-nav" aria-label="Kategori Pengaturan">
            {navGroups.map((g) => (
              <div key={g.nama} className="stg-nav-group">
                <div className="stg-nav-group-lbl">{g.nama}</div>
                {g.items.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`stg-nav-btn${!qNorm && activeCat === c.id ? " active" : ""}`}
                    onClick={() => {
                      setSearchQ("");
                      setActiveCat(c.id);
                      if (window.innerWidth <= 920) {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                  >
                    <span className="stg-nb-ico">
                      <i className={c.icon} />
                    </span>
                    <span className="stg-nb-lbl">{c.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </aside>

          <div className="stg-main">
            {/* ===== 1. AKUN & SESI ===== */}
            {showAkun && (
              <section className="stg-section">
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico red">
                        <i className="fa-solid fa-id-badge" />
                      </span>
                      <div>
                        <h2>Akun &amp; Identitas Sesi</h2>
                        <p>Status login, hak akses situs publik, dan tautan Portal Internal.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge">
                      <i className="fa-solid fa-mobile-screen" /> Sesi Perangkat
                    </span>
                  </div>

                  {isOsis && user ? (
                    <div className="stg-acc-box">
                      <div className="stg-acc-ava">
                        {user.foto ? (
                          <img src={getFoto(user.foto)} alt="Foto Profil" />
                        ) : (
                          (user.nama || user.username || "O").charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="stg-acc-info">
                        <h3>{user.nama || user.username}</h3>
                        <p>
                          @{user.username} · {user.jabatan || "Pengurus OSIS"}
                          {user.angkatan ? ` · ${user.angkatan}` : ""}
                        </p>
                        <div className="stg-hak-wrap">
                          {isSuper ? (
                            <span className="stg-mini-tag super">
                              <i className="fa-solid fa-crown" /> Super Admin
                            </span>
                          ) : akses?.halaman?.length ? (
                            akses.halaman.map((h) => (
                              <span key={h} className="stg-mini-tag green">
                                {h}
                              </span>
                            ))
                          ) : (
                            <span className="stg-mini-tag muted">Akses Baca Standar</span>
                          )}
                          {isSimulasi && (
                            <span className="stg-mini-tag">
                              <i className="fa-solid fa-flask" /> Mode Uji Aktif
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <a
                          href={`${APP_CONFIG.INTERNAL_APP_URL}/profil`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-red btn-sm"
                        >
                          <i className="fa-solid fa-user-pen" /> Profil &amp; Password
                        </a>
                        <button
                          type="button"
                          className="btn btn-white btn-sm"
                          onClick={() => {
                            if (!window.confirm("Yakin mau logout?")) return;
                            void logout().then(() => toast.success("Berhasil keluar."));
                          }}
                        >
                          <i className="fa-solid fa-arrow-right-from-bracket" /> Keluar
                        </button>
                      </div>
                    </div>
                  ) : isBiasa && user ? (
                    <div className="stg-acc-box">
                      <div className="stg-acc-ava">
                        {(user.nama || user.username || "S").charAt(0).toUpperCase()}
                      </div>
                      <div className="stg-acc-info">
                        <h3>{user.nama || user.username}</h3>
                        <p>@{user.username} · Akun Siswa Terdaftar (Polling, Feed, Aspirasi)</p>
                      </div>
                      <div className="stg-row-ctrl">
                        <button
                          type="button"
                          className="btn btn-white btn-sm"
                          onClick={() => {
                            if (!window.confirm("Yakin mau logout?")) return;
                            void logout().then(() => toast.success("Berhasil keluar."));
                          }}
                        >
                          <i className="fa-solid fa-arrow-right-from-bracket" /> Keluar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="stg-acc-box">
                      <div className="stg-acc-ava">
                        <i className="fa-solid fa-user-astronaut" />
                      </div>
                      <div className="stg-acc-info">
                        <h3>Belum Masuk Akun</h3>
                        <p>
                          Preferensi tema, media, dan cache di bawah tetap tersimpan di perangkat
                          ini.
                        </p>
                      </div>
                      <div className="stg-row-ctrl">
                        <Link
                          to="/login"
                          className="btn btn-red btn-sm"
                          onClick={() => {
                            try {
                              sessionStorage.setItem("osis_login_back", "/pengaturan");
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          <i className="fa-solid fa-right-to-bracket" /> Masuk / Daftar
                        </Link>
                      </div>
                    </div>
                  )}

                  <div className="stg-rows">
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Identitas Perangkat</div>
                        <div className="stg-row-desc">
                          Dipakai untuk kuota harian Aspirasi, Request Lagu, dan satu-perangkat satu
                          suara Polling.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <span className="stg-kv-pill">
                          ID: <b>{devId.slice(0, 14)}…</b>
                        </span>
                      </div>
                    </div>

                    {isOsis && (
                      <div className="stg-row">
                        <div className="stg-row-info">
                          <div className="stg-row-title">
                            <i className="fa-solid fa-shield-halved" /> Pengaturan Modul Internal
                            OSIS
                          </div>
                          <div className="stg-row-desc">
                            Pengaturan Angkatan, Absensi, Uang Kas, Keuangan, dan Wawancara kini
                            dikelola terpisah di Portal Internal OSIS.
                          </div>
                        </div>
                        <div className="stg-row-ctrl">
                          <a
                            href={APP_CONFIG.INTERNAL_APP_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-white btn-sm"
                          >
                            <i className="fa-solid fa-arrow-up-right-from-square" /> Buka Portal
                            Internal
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              </section>
            )}

            {/* ===== 2. TAMPILAN & MEDIA ===== */}
            {showTampilan && (
              <section className="stg-section">
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico">
                        <i className="fa-solid fa-palette" />
                      </span>
                      <div>
                        <h2>Tampilan &amp; Media Feed</h2>
                        <p>Sesuaikan warna tema, pemutaran video Feed, dan petunjuk navigasi.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge">
                      <i className="fa-solid fa-laptop-mobile" /> Lokal
                    </span>
                  </div>

                  <div className="stg-rows">
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Tema Warna Aplikasi</div>
                        <div className="stg-row-desc">
                          Berlaku otomatis di seluruh halaman situs publik OSIS TARPAN ONE.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <div className="stg-seg">
                          <button
                            type="button"
                            className={!isDark ? "on" : ""}
                            onClick={() => {
                              setTheme("light");
                              toast.success("Mode terang diaktifkan.");
                            }}
                          >
                            <i className="fa-solid fa-sun" /> Terang
                          </button>
                          <button
                            type="button"
                            className={isDark ? "on" : ""}
                            onClick={() => {
                              setTheme("dark");
                              toast.success("Mode gelap diaktifkan.");
                            }}
                          >
                            <i className="fa-solid fa-moon" /> Gelap
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Putar Video Feed Otomatis</div>
                        <div className="stg-row-desc">
                          Matikan untuk hemat kuota data — video hanya berputar saat diketuk.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <label className="edit-toggle-wrap">
                          <input
                            type="checkbox"
                            checked={feedAutoplay}
                            onChange={(e) => toggleFeedAuto(e.target.checked)}
                          />
                          <span className="edit-slider" />
                        </label>
                      </div>
                    </div>

                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Suara Bawaan Video Feed</div>
                        <div className="stg-row-desc">
                          Aktifkan agar video di Feed langsung bersuara saat diputar (jika diizinkan
                          browser).
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <label className="edit-toggle-wrap">
                          <input
                            type="checkbox"
                            checked={feedSuara}
                            onChange={(e) => toggleFeedSuara(e.target.checked)}
                          />
                          <span className="edit-slider" />
                        </label>
                      </div>
                    </div>

                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Petunjuk Geser &amp; Pemandu Navigasi</div>
                        <div className="stg-row-desc">
                          Munculkan kembali animasi petunjuk geser galeri, kartu angkatan, dan titik
                          pemandu Menu Lainnya.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <button type="button" className="btn btn-white btn-sm" onClick={resetHints}>
                          <i className="fa-solid fa-rotate-left" /> Munculkan Ulang
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </section>
            )}

            {/* ===== 3. APLIKASI PWA & PENYIMPANAN ===== */}
            {showAplikasi && (
              <section className="stg-section">
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico green">
                        <i className="fa-solid fa-mobile-screen-button" />
                      </span>
                      <div>
                        <h2>Aplikasi PWA &amp; Penyimpanan</h2>
                        <p>Instalasi layar utama, pembaruan Service Worker, dan cache offline.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge">
                      <i className="fa-solid fa-hard-drive" /> Perangkat
                    </span>
                  </div>

                  <div className="stg-meter-box">
                    <div className="stg-meter-top">
                      <span>Pemakaian Penyimpanan Browser</span>
                      <span>
                        {storageInfo.usage
                          ? fmtBytes(storageInfo.usage)
                          : fmtBytes(storageInfo.cacheBytes)}
                        {storageInfo.quota ? ` dari ${fmtBytes(storageInfo.quota)}` : ""}
                      </span>
                    </div>
                    <div className="stg-meter-track">
                      <div className="stg-meter-fill" style={{ width: `${storagePct.toFixed(1)}%` }} />
                    </div>
                    <div className="stg-kv-pills">
                      <span className="stg-kv-pill">
                        Cache Lokal:{" "}
                        <b>
                          {storageInfo.cacheCount} item ({fmtBytes(storageInfo.cacheBytes)})
                        </b>
                      </span>
                      <span className="stg-kv-pill">
                        Mode: <b>{isStandalone ? "Aplikasi Terinstal" : "Browser Web"}</b>
                      </span>
                    </div>
                  </div>

                  <div className="stg-rows">
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Aplikasi Layar Utama (PWA)</div>
                        <div className="stg-row-desc">
                          {isStandalone
                            ? "Kamu sedang membuka situs dalam mode aplikasi terinstal."
                            : "Pasang OSIS TARPAN ONE ke layar utama agar terbuka lebih cepat."}
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        {isStandalone ? (
                          <span className="stg-scope-badge angkatan">
                            <i className="fa-solid fa-check" /> Terinstal
                          </span>
                        ) : installEvt ? (
                          <button
                            type="button"
                            className="btn btn-red btn-sm"
                            onClick={() => void handleInstallPwa()}
                          >
                            <i className="fa-solid fa-download" /> Install Aplikasi
                          </button>
                        ) : (
                          <span className="stg-kv-pill">
                            Menu browser: <b>Tambah ke Layar Utama</b>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Pembaruan &amp; Riwayat Versi</div>
                        <div className="stg-row-desc">
                          Status Service Worker: {swReady ? "Aktif (Siap Offline)" : "Standar Online"}.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <button
                          type="button"
                          className="btn btn-white btn-sm"
                          onClick={() => void handleCheckSwUpdate()}
                        >
                          <i className="fa-solid fa-arrows-rotate" /> Cek Update
                        </button>
                        <Link to="/changelog" className="btn btn-white btn-sm">
                          <i className="fa-solid fa-clock-rotate-left" /> Changelog
                        </Link>
                      </div>
                    </div>

                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Bersihkan Cache Data Lokal</div>
                        <div className="stg-row-desc">
                          Hapus cache data offline agar semua halaman menarik data terbaru dari
                          server tanpa mengeluarkan login.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <button
                          type="button"
                          className="btn btn-white btn-sm"
                          onClick={() => void handleClearCache()}
                        >
                          <i className="fa-solid fa-broom" /> Bersihkan Cache
                        </button>
                      </div>
                    </div>
                  </div>
                </article>

                <article className="stg-card danger-zone">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico red">
                        <i className="fa-solid fa-triangle-exclamation" />
                      </span>
                      <div>
                        <h2>Reset Perangkat</h2>
                        <p>Kembalikan setelan awal atau hapus seluruh data lokal di browser ini.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge">
                      <i className="fa-solid fa-broom" /> Perangkat Ini
                    </span>
                  </div>
                  <div className="stg-rows">
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Reset Preferensi Tampilan &amp; Feed</div>
                        <div className="stg-row-desc">
                          Mengembalikan tema dan setelan video Feed ke bawaan tanpa logout.
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <button
                          type="button"
                          className="btn btn-white btn-sm"
                          onClick={handleResetPrefs}
                        >
                          <i className="fa-solid fa-rotate-left" /> Reset Preferensi
                        </button>
                      </div>
                    </div>
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Hapus Seluruh Data Lokal</div>
                        <div className="stg-row-desc">
                          Menghapus sesi login, preferensi, dan cache di perangkat ini (data server
                          tetap aman).
                        </div>
                      </div>
                      <div className="stg-row-ctrl">
                        <button
                          type="button"
                          className="btn btn-red btn-sm"
                          onClick={() => void handleWipeAll()}
                        >
                          <i className="fa-solid fa-trash-can" /> Hapus Total Lokal
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </section>
            )}

            {/* ===== 4. SAKELAR & KUOTA FITUR PUBLIK (OSIS) ===== */}
            {showFitur && (
              <section className="stg-section">
                {(bisa("aspirasi") || canSite) && (
                  <article className="stg-card">
                    <div className="stg-card-head">
                      <div className="stg-card-title-wrap">
                        <span className="stg-card-ico red">
                          <i className="fa-solid fa-inbox" />
                        </span>
                        <div>
                          <h2>Kotak Aspirasi Siswa</h2>
                          <p>Atur status formulir aspirasi dan batas kirim harian per perangkat.</p>
                        </div>
                      </div>
                      <span className="stg-scope-badge server">
                        <i className="fa-solid fa-globe" /> Publik Global
                      </span>
                    </div>
                    <div className="stg-rows">
                      <div className="stg-row">
                        <div className="stg-row-info">
                          <div className="stg-row-title">Status Formulir Aspirasi</div>
                          <div className="stg-row-desc">
                            Jika ditutup, siswa tidak bisa mengirim aspirasi baru namun daftar
                            publik tetap terbaca.
                          </div>
                        </div>
                        <div className="stg-row-ctrl">
                          <div className="stg-seg">
                            <button
                              type="button"
                              className={aspBuka ? "on" : ""}
                              onClick={() => void handleSavePengaturanKey("status_aspirasi", "BUKA")}
                            >
                              <i className="fa-solid fa-unlock" /> Dibuka
                            </button>
                            <button
                              type="button"
                              className={!aspBuka ? "on" : ""}
                              onClick={() =>
                                void handleSavePengaturanKey("status_aspirasi", "TUTUP")
                              }
                            >
                              <i className="fa-solid fa-lock" /> Ditutup
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="stg-row">
                        <div className="stg-row-info">
                          <div className="stg-row-title">Batas Kirim Harian (Per Perangkat)</div>
                          <div className="stg-row-desc">
                            Jumlah maksimal aspirasi per HP dalam 1 hari WIB.
                          </div>
                        </div>
                        <div className="stg-row-ctrl">
                          <select
                            className="stg-sel"
                            value={String(batasAsp)}
                            onChange={(e) =>
                              void handleSavePengaturanKey("batas_harian_aspirasi", e.target.value)
                            }
                          >
                            {KUOTA_ASPIRASI.map(([v, l]) => (
                              <option key={v} value={v}>
                                {l}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </article>
                )}

                {(bisa("lagu") || canSite) && (
                  <article className="stg-card">
                    <div className="stg-card-head">
                      <div className="stg-card-title-wrap">
                        <span className="stg-card-ico">
                          <i className="fa-solid fa-music" />
                        </span>
                        <div>
                          <h2>Request Lagu (Radio Istirahat)</h2>
                          <p>Atur buka/tutup antrean request lagu dan batas harian tiap siswa.</p>
                        </div>
                      </div>
                      <span className="stg-scope-badge server">
                        <i className="fa-solid fa-globe" /> Publik Global
                      </span>
                    </div>
                    <div className="stg-rows">
                      <div className="stg-row">
                        <div className="stg-row-info">
                          <div className="stg-row-title">Status Form Request Lagu</div>
                          <div className="stg-row-desc">
                            Tutup sementara saat libur sekolah, ujian, atau antrean penuh.
                          </div>
                        </div>
                        <div className="stg-row-ctrl">
                          <div className="stg-seg">
                            <button
                              type="button"
                              className={laguBuka ? "on" : ""}
                              onClick={() => void handleSavePengaturanKey("status_lagu", "BUKA")}
                            >
                              <i className="fa-solid fa-unlock" /> Dibuka
                            </button>
                            <button
                              type="button"
                              className={!laguBuka ? "on" : ""}
                              onClick={() => void handleSavePengaturanKey("status_lagu", "TUTUP")}
                            >
                              <i className="fa-solid fa-lock" /> Ditutup
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="stg-row">
                        <div className="stg-row-info">
                          <div className="stg-row-title">Batas Request Lagu Harian</div>
                          <div className="stg-row-desc">
                            Mencegah satu perangkat mendominasi playlist radio jam istirahat.
                          </div>
                        </div>
                        <div className="stg-row-ctrl">
                          <select
                            className="stg-sel"
                            value={String(batasLagu)}
                            onChange={(e) =>
                              void handleSavePengaturanKey("batas_harian_lagu", e.target.value)
                            }
                          >
                            {KUOTA_LAGU.map(([v, l]) => (
                              <option key={v} value={v}>
                                {l}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </article>
                )}

                {(bisa("polling") || canSite) && (
                  <article className="stg-card">
                    <div className="stg-card-head">
                      <div className="stg-card-title-wrap">
                        <span className="stg-card-ico green">
                          <i className="fa-solid fa-check-to-slot" />
                        </span>
                        <div>
                          <h2>E-Voting / Polling OSIS</h2>
                          <p>Kontrol status bilik suara dan judul halaman Polling secara live.</p>
                        </div>
                      </div>
                      <span className="stg-scope-badge server">
                        <i className="fa-solid fa-globe" /> Publik Global
                      </span>
                    </div>

                    <div className="stg-rows">
                      <div className="stg-row">
                        <div className="stg-row-info">
                          <div className="stg-row-title">Status Pemungutan Suara</div>
                          <div className="stg-row-desc">
                            Saat ditutup, pemilih tidak bisa memberikan atau mengubah suara lagi.
                          </div>
                        </div>
                        <div className="stg-row-ctrl">
                          <div className="stg-seg">
                            <button
                              type="button"
                              className={polBuka ? "on" : ""}
                              onClick={() => void handleSetPolStatus("BUKA")}
                            >
                              <i className="fa-solid fa-unlock" /> Dibuka
                            </button>
                            <button
                              type="button"
                              className={!polBuka ? "on" : ""}
                              onClick={() => void handleSetPolStatus("TUTUP")}
                            >
                              <i className="fa-solid fa-lock" /> Ditutup
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="stg-grid-2">
                      <div className="stg-field full">
                        <label htmlFor="stgInpPolJudul">
                          Judul Halaman Polling <small>polling_judul</small>
                        </label>
                        <input
                          type="text"
                          id="stgInpPolJudul"
                          className="stg-inp"
                          maxLength={100}
                          value={polJudulDraft}
                          onChange={(e) => setPolJudulDraft(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="stg-foot-bar">
                      <Link to="/polling" className="btn btn-white btn-sm">
                        <i className="fa-solid fa-up-right-from-square" /> Buka Halaman Polling
                      </Link>
                      <div className="stg-foot-acts">
                        <button
                          type="button"
                          className="btn btn-red btn-sm"
                          disabled={savingGroup === "pol_judul"}
                          onClick={() => void handleSavePolJudul()}
                        >
                          <i className="fa-solid fa-floppy-disk" /> Simpan Judul Polling
                        </button>
                      </div>
                    </div>
                  </article>
                )}
              </section>
            )}

            {/* ===== 5. IDENTITAS & KONTEN WEB (hak "site") ===== */}
            {showKonten && (
              <section className="stg-section">
                {/* Foto Identitas Web */}
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico red">
                        <i className="fa-solid fa-images" />
                      </span>
                      <div>
                        <h2>Foto Identitas Web Utama</h2>
                        <p>Ganti logo, foto pembina, dan latar web (diunggah ke Cloudflare R2).</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge server">
                      <i className="fa-solid fa-cloud-arrow-up" /> R2 Media
                    </span>
                  </div>
                  <div className="stg-photo-grid">
                    {(
                      [
                        { key: "logo1", title: "Logo Utama OSIS", cover: false },
                        { key: "pembina", title: "Foto Pembina OSIS", cover: true },
                        { key: "bg", title: "Gambar Latar (BG)", cover: true },
                      ] as const
                    ).map((f) => {
                      const path = photos[f.key] || FOTO_DEFAULT[f.key];
                      const url = getWebFotoUrl(f.key);
                      return (
                        <div key={f.key} className="stg-photo-card">
                          <div className={`stg-photo-prev${f.cover ? " cover" : ""}`}>
                            {url && <img src={url} alt={f.title} />}
                          </div>
                          <div className="stg-photo-meta">
                            <b>{f.title}</b>
                            <small>{path}</small>
                          </div>
                          <button
                            type="button"
                            className="btn btn-white btn-sm"
                            onClick={() => triggerPickPhoto(f.key)}
                          >
                            <i className="fa-solid fa-camera" /> Ganti Foto
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </article>

                {/* Teks Hero, Pembina & Banner */}
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico">
                        <i className="fa-solid fa-wand-magic-sparkles" />
                      </span>
                      <div>
                        <h2>Teks Hero, Pembina &amp; Beranda</h2>
                        <p>Seluruh teks utama yang tampil di halaman Beranda.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge server">
                      <i className="fa-solid fa-globe" /> Publik Global
                    </span>
                  </div>
                  <div className="stg-grid-3">
                    {(
                      [
                        ["hero_line1", "Judul Hero Baris 1"],
                        ["hero_line2", "Judul Hero Baris 2 (Outline)"],
                        ["hero_line3", "Judul Hero Baris 3 (Merah)"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <div key={k} className="stg-field">
                        <label>
                          {lbl} <small>{k}</small>
                        </label>
                        <input
                          type="text"
                          className="stg-inp"
                          maxLength={500}
                          value={siteVal(k)}
                          onChange={(e) => setSiteVal(k, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="stg-grid-2">
                    {(
                      [
                        ["hero_badge", "Badge Atas Hero"],
                        ["footer_version", "Label Versi Footer"],
                        ["pembina_name", "Nama Pembina OSIS"],
                        ["pembina_jabatan", "Masa Jabatan Pembina"],
                        ["prestasi_banner_title", "Judul Banner Prestasi"],
                        ["prestasi_banner_desc", "Deskripsi Banner Prestasi"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <div key={k} className="stg-field">
                        <label>
                          {lbl} <small>{k}</small>
                        </label>
                        <input
                          type="text"
                          className="stg-inp"
                          maxLength={500}
                          value={siteVal(k)}
                          onChange={(e) => setSiteVal(k, e.target.value)}
                        />
                      </div>
                    ))}
                    <div className="stg-field full">
                      <label>
                        Tagline Hero <small>hero_tagline</small>
                      </label>
                      <textarea
                        className="stg-ta"
                        maxLength={2000}
                        value={siteVal("hero_tagline")}
                        onChange={(e) => setSiteVal("hero_tagline", e.target.value)}
                      />
                    </div>
                    <div className="stg-field full">
                      <label>
                        Kutipan Pembina <small>pembina_quote</small>
                      </label>
                      <textarea
                        className="stg-ta"
                        maxLength={2000}
                        value={siteVal("pembina_quote")}
                        onChange={(e) => setSiteVal("pembina_quote", e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="stg-foot-bar">
                    <span className="stg-foot-hint">Tersimpan langsung ke tabel site_content.</span>
                    <div className="stg-foot-acts">
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        disabled={savingGroup === "identitas"}
                        onClick={() =>
                          void saveSiteGroup("identitas", [
                            "hero_line1",
                            "hero_line2",
                            "hero_line3",
                            "hero_badge",
                            "hero_tagline",
                            "footer_version",
                            "pembina_name",
                            "pembina_jabatan",
                            "pembina_quote",
                            "prestasi_banner_title",
                            "prestasi_banner_desc",
                          ])
                        }
                      >
                        <i className="fa-solid fa-floppy-disk" /> Simpan Teks Beranda
                      </button>
                    </div>
                  </div>
                </article>

                {/* Visi, Misi & Makna Logo */}
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico red">
                        <i className="fa-solid fa-bullseye" />
                      </span>
                      <div>
                        <h2>Visi, 4 Misi &amp; Makna Logo</h2>
                        <p>Klik tiap baris untuk membuka isian visi, misi, dan 8 elemen logo.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge server">
                      <i className="fa-solid fa-globe" /> Publik Global
                    </span>
                  </div>

                  <div className="stg-grid-2">
                    <div className="stg-field full">
                      <label>
                        Teks Visi Utama <small>visi_text</small>
                      </label>
                      <textarea
                        className="stg-ta"
                        maxLength={2000}
                        value={siteVal("visi_text")}
                        onChange={(e) => setSiteVal("visi_text", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="stg-sub-list">
                    {[1, 2, 3, 4].map((n) => {
                      const key = `misi_${n}`;
                      const open = Boolean(subOpen[key]);
                      return (
                        <div key={key} className={`stg-sub-box${open ? " open" : ""}`}>
                          <button
                            type="button"
                            className="stg-sub-head"
                            onClick={() => toggleSub(key)}
                          >
                            <span>
                              <b className="stg-sub-num">0{n}</b> Misi {n}:{" "}
                              {siteVal(`misi_${n}_title`)}
                            </span>
                            <i className="fa-solid fa-chevron-down stg-sub-chev" />
                          </button>
                          <div className="stg-sub-body">
                            <div className="stg-grid-2">
                              <div className="stg-field">
                                <label>Judul Misi 0{n}</label>
                                <input
                                  type="text"
                                  className="stg-inp"
                                  value={siteVal(`misi_${n}_title`)}
                                  onChange={(e) => setSiteVal(`misi_${n}_title`, e.target.value)}
                                />
                              </div>
                              <div className="stg-field full">
                                <label>Penjelasan Misi 0{n}</label>
                                <textarea
                                  className="stg-ta"
                                  value={siteVal(`misi_${n}_desc`)}
                                  onChange={(e) => setSiteVal(`misi_${n}_desc`, e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="stg-grid-2">
                    <div className="stg-field full">
                      <label>
                        Pengantar Makna Logo <small>logo_makna_desc</small>
                      </label>
                      <textarea
                        className="stg-ta"
                        value={siteVal("logo_makna_desc")}
                        onChange={(e) => setSiteVal("logo_makna_desc", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="stg-sub-list">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                      const key = `logo_${n}`;
                      const open = Boolean(subOpen[key]);
                      return (
                        <div key={key} className={`stg-sub-box${open ? " open" : ""}`}>
                          <button
                            type="button"
                            className="stg-sub-head"
                            onClick={() => toggleSub(key)}
                          >
                            <span>
                              <b className="stg-sub-num">0{n}</b> Elemen Logo {n}:{" "}
                              {siteVal(`logo_${n}_title`)}
                            </span>
                            <i className="fa-solid fa-chevron-down stg-sub-chev" />
                          </button>
                          <div className="stg-sub-body">
                            <div className="stg-grid-2">
                              <div className="stg-field">
                                <label>Nama Elemen 0{n}</label>
                                <input
                                  type="text"
                                  className="stg-inp"
                                  value={siteVal(`logo_${n}_title`)}
                                  onChange={(e) => setSiteVal(`logo_${n}_title`, e.target.value)}
                                />
                              </div>
                              <div className="stg-field">
                                <label>Deskripsi Ringkas (HP)</label>
                                <input
                                  type="text"
                                  className="stg-inp"
                                  value={siteVal(`logo_${n}_mdesc`)}
                                  onChange={(e) => setSiteVal(`logo_${n}_mdesc`, e.target.value)}
                                />
                              </div>
                              <div className="stg-field full">
                                <label>Deskripsi Lengkap (Desktop)</label>
                                <textarea
                                  className="stg-ta"
                                  value={siteVal(`logo_${n}_desc`)}
                                  onChange={(e) => setSiteVal(`logo_${n}_desc`, e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="stg-foot-bar">
                    <span className="stg-foot-hint">Simpan seluruh perubahan Visi, Misi &amp; Logo.</span>
                    <div className="stg-foot-acts">
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        disabled={savingGroup === "visilogo"}
                        onClick={() =>
                          void saveSiteGroup("visilogo", [
                            "visi_text",
                            "logo_makna_desc",
                            ...[1, 2, 3, 4].flatMap((n) => [`misi_${n}_title`, `misi_${n}_desc`]),
                            ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [
                              `logo_${n}_title`,
                              `logo_${n}_mdesc`,
                              `logo_${n}_desc`,
                            ]),
                          ])
                        }
                      >
                        <i className="fa-solid fa-floppy-disk" /> Simpan Visi, Misi &amp; Logo
                      </button>
                    </div>
                  </div>
                </article>

                {/* Kontak & Aturan Radio */}
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico green">
                        <i className="fa-solid fa-share-nodes" />
                      </span>
                      <div>
                        <h2>Kontak Sosmed &amp; Aturan Radio</h2>
                        <p>Tautan media sosial resmi serta panduan Request Lagu di halaman Musik.</p>
                      </div>
                    </div>
                    <span className="stg-scope-badge server">
                      <i className="fa-solid fa-globe" /> Publik Global
                    </span>
                  </div>

                  <div className="stg-sub-list">
                    {SOCIALS.map(([k, lbl, ico]) => {
                      const boxKey = `soc_${k}`;
                      const open = Boolean(subOpen[boxKey]);
                      return (
                        <div key={boxKey} className={`stg-sub-box${open ? " open" : ""}`}>
                          <button
                            type="button"
                            className="stg-sub-head"
                            onClick={() => toggleSub(boxKey)}
                          >
                            <span>
                              <i className={ico} /> {lbl} ·{" "}
                              <small>{siteVal(`kontak_${k}_handle`)}</small>
                            </span>
                            <i className="fa-solid fa-chevron-down stg-sub-chev" />
                          </button>
                          <div className="stg-sub-body">
                            <div className="stg-grid-2">
                              <div className="stg-field">
                                <label>Handle {lbl}</label>
                                <input
                                  type="text"
                                  className="stg-inp"
                                  value={siteVal(`kontak_${k}_handle`)}
                                  onChange={(e) => setSiteVal(`kontak_${k}_handle`, e.target.value)}
                                />
                              </div>
                              <div className="stg-field">
                                <label>URL {lbl}</label>
                                <input
                                  type="text"
                                  className="stg-inp"
                                  value={siteVal(`kontak_${k}_url`)}
                                  onChange={(e) => setSiteVal(`kontak_${k}_url`, e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {[1, 2, 3].map((n) => {
                      const boxKey = `rule_${n}`;
                      const open = Boolean(subOpen[boxKey]);
                      return (
                        <div key={boxKey} className={`stg-sub-box${open ? " open" : ""}`}>
                          <button
                            type="button"
                            className="stg-sub-head"
                            onClick={() => toggleSub(boxKey)}
                          >
                            <span>
                              <b className="stg-sub-num">0{n}</b> Aturan Radio:{" "}
                              {siteVal(`musik_rule_${n}_title`)}
                            </span>
                            <i className="fa-solid fa-chevron-down stg-sub-chev" />
                          </button>
                          <div className="stg-sub-body">
                            <div className="stg-grid-2">
                              <div className="stg-field">
                                <label>Judul Aturan 0{n}</label>
                                <input
                                  type="text"
                                  className="stg-inp"
                                  value={siteVal(`musik_rule_${n}_title`)}
                                  onChange={(e) =>
                                    setSiteVal(`musik_rule_${n}_title`, e.target.value)
                                  }
                                />
                              </div>
                              <div className="stg-field full">
                                <label>Isi Aturan 0{n}</label>
                                <textarea
                                  className="stg-ta"
                                  value={siteVal(`musik_rule_${n}_desc`)}
                                  onChange={(e) =>
                                    setSiteVal(`musik_rule_${n}_desc`, e.target.value)
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="stg-grid-2">
                    <div className="stg-field">
                      <label>Label Catatan Radio</label>
                      <input
                        type="text"
                        className="stg-inp"
                        value={siteVal("musik_rule_note_tag")}
                        onChange={(e) => setSiteVal("musik_rule_note_tag", e.target.value)}
                      />
                    </div>
                    <div className="stg-field full">
                      <label>Catatan Kaki Radio</label>
                      <textarea
                        className="stg-ta"
                        value={siteVal("musik_rule_note")}
                        onChange={(e) => setSiteVal("musik_rule_note", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="stg-foot-bar">
                    <span className="stg-foot-hint">URL wajib diawali https:// atau mailto:.</span>
                    <div className="stg-foot-acts">
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        disabled={savingGroup === "kontakradio"}
                        onClick={() =>
                          void saveSiteGroup("kontakradio", [
                            ...SOCIALS.flatMap(([k]) => [`kontak_${k}_handle`, `kontak_${k}_url`]),
                            ...[1, 2, 3].flatMap((n) => [
                              `musik_rule_${n}_title`,
                              `musik_rule_${n}_desc`,
                            ]),
                            "musik_rule_note_tag",
                            "musik_rule_note",
                          ])
                        }
                      >
                        <i className="fa-solid fa-floppy-disk" /> Simpan Kontak &amp; Radio
                      </button>
                    </div>
                  </div>
                </article>
              </section>
            )}

            {/* ===== 6. NAVIGASI BAWAH PUBLIK (hak "site") ===== */}
            {showNav && (
              <section className="stg-section">
                <article className="stg-card">
                  <div className="stg-card-head">
                    <div className="stg-card-title-wrap">
                      <span className="stg-card-ico red">
                        <i className="fa-solid fa-compass" />
                      </span>
                      <div>
                        <h2>Susunan Navigasi Bawah Publik</h2>
                        <p>
                          Atur 4 tab utama bawah dan daftar Menu Lainnya untuk seluruh pengunjung.
                        </p>
                      </div>
                    </div>
                    <span className="stg-scope-badge server">
                      <i className="fa-solid fa-globe" /> Publik Global
                    </span>
                  </div>

                  {(
                    [
                      ["tabs", `Tab Utama Bawah (${bnavDraft.tabs.length}/4)`, bnavDraft.tabs],
                      ["sheet", `Sheet Menu Lainnya (${bnavDraft.sheet.length}/12)`, bnavDraft.sheet],
                    ] as const
                  ).map(([sek, title, list]) => (
                    <React.Fragment key={sek}>
                      <div className="stg-row-title" style={sek === "sheet" ? { marginTop: 6 } : undefined}>
                        <i
                          className={`fa-solid ${sek === "tabs" ? "fa-grip-lines" : "fa-table-cells-large"}`}
                        />{" "}
                        {title}
                      </div>
                      <div className="stg-list">
                        {list.map((it, idx) => {
                          const key = `${sek}:${idx}`;
                          const isEditing = bnavEditKey === key && bnavEditItem;
                          const dipakai = new Set(
                            [...bnavDraft.tabs, ...bnavDraft.sheet]
                              .map((x) => x.route)
                              .filter((r) => r && r !== it.route),
                          );
                          return (
                            <div key={`${key}-${it.route || it.href || idx}`} className="stg-item">
                              <span className="stg-item-ico">
                                <i className={it.icon || "fa-solid fa-link"} />
                              </span>
                              <div className="stg-item-body">
                                <b>{it.label}</b>
                                <small>
                                  {it.route ? `/${it.route === "home" ? "" : it.route}` : it.href}
                                  {it.sub ? ` · ${it.sub}` : ""}
                                </small>
                              </div>
                              <div className="stg-item-acts">
                                <button
                                  type="button"
                                  className="stg-ico-btn"
                                  title="Geser Naik"
                                  disabled={idx === 0}
                                  onClick={() => moveBnav(sek, idx, -1)}
                                >
                                  <i className="fa-solid fa-arrow-up" />
                                </button>
                                <button
                                  type="button"
                                  className="stg-ico-btn"
                                  title="Geser Turun"
                                  disabled={idx === list.length - 1}
                                  onClick={() => moveBnav(sek, idx, 1)}
                                >
                                  <i className="fa-solid fa-arrow-down" />
                                </button>
                                <button
                                  type="button"
                                  className="stg-ico-btn"
                                  title={`Pindah ke ${sek === "tabs" ? "Menu Lainnya" : "Tab Bawah"}`}
                                  onClick={() => swapBnav(sek, idx)}
                                >
                                  <i className="fa-solid fa-right-left" />
                                </button>
                                <button
                                  type="button"
                                  className="stg-ico-btn"
                                  title="Ubah"
                                  onClick={() => openEditBnav(sek, idx)}
                                >
                                  <i className="fa-solid fa-pen" />
                                </button>
                                <button
                                  type="button"
                                  className="stg-ico-btn del"
                                  title="Hapus"
                                  onClick={() => deleteBnav(sek, idx)}
                                >
                                  <i className="fa-solid fa-trash" />
                                </button>
                              </div>

                              {isEditing && (
                                <div className="stg-inline-editor">
                                  <div className="stg-grid-2">
                                    {bnavEditItem.href ? (
                                      <div className="stg-field">
                                        <label>URL Link</label>
                                        <input
                                          type="text"
                                          className="stg-inp"
                                          value={bnavEditItem.href}
                                          onChange={(e) =>
                                            setBnavEditItem({ ...bnavEditItem, href: e.target.value })
                                          }
                                        />
                                      </div>
                                    ) : (
                                      <div className="stg-field">
                                        <label>Rute Halaman</label>
                                        <select
                                          className="stg-sel"
                                          value={bnavEditItem.route || "home"}
                                          onChange={(e) =>
                                            setBnavEditItem({ ...bnavEditItem, route: e.target.value })
                                          }
                                        >
                                          {ALL_PUBLIC_ROUTES.filter((r) => !dipakai.has(r.route)).map(
                                            (r) => (
                                              <option key={r.route} value={r.route}>
                                                {r.label} (/{r.route === "home" ? "" : r.route})
                                              </option>
                                            ),
                                          )}
                                        </select>
                                      </div>
                                    )}
                                    <div className="stg-field">
                                      <label>Label (maks 20)</label>
                                      <input
                                        type="text"
                                        className="stg-inp"
                                        maxLength={20}
                                        value={bnavEditItem.label}
                                        onChange={(e) =>
                                          setBnavEditItem({ ...bnavEditItem, label: e.target.value })
                                        }
                                      />
                                    </div>
                                    <div className="stg-field">
                                      <label>Ikon FontAwesome</label>
                                      <input
                                        type="text"
                                        className="stg-inp"
                                        maxLength={80}
                                        value={bnavEditItem.icon}
                                        onChange={(e) =>
                                          setBnavEditItem({ ...bnavEditItem, icon: e.target.value })
                                        }
                                      />
                                    </div>
                                    {sek === "sheet" && (
                                      <>
                                        <div className="stg-field">
                                          <label>Nama Pendek (maks 12)</label>
                                          <input
                                            type="text"
                                            className="stg-inp"
                                            maxLength={12}
                                            value={bnavEditItem.short || ""}
                                            onChange={(e) =>
                                              setBnavEditItem({
                                                ...bnavEditItem,
                                                short: e.target.value,
                                              })
                                            }
                                          />
                                        </div>
                                        <div className="stg-field full">
                                          <label>Sub-judul Kartu (maks 40)</label>
                                          <input
                                            type="text"
                                            className="stg-inp"
                                            maxLength={40}
                                            value={bnavEditItem.sub || ""}
                                            onChange={(e) =>
                                              setBnavEditItem({
                                                ...bnavEditItem,
                                                sub: e.target.value,
                                              })
                                            }
                                          />
                                        </div>
                                      </>
                                    )}
                                  </div>
                                  <div className="stg-foot-acts" style={{ marginTop: 10 }}>
                                    <button
                                      type="button"
                                      className="btn btn-white btn-sm"
                                      onClick={() => {
                                        setBnavEditKey(null);
                                        setBnavEditItem(null);
                                      }}
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-red btn-sm"
                                      onClick={() => applyEditBnav(sek, idx)}
                                    >
                                      <i className="fa-solid fa-check" /> Terapkan Baris
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {sek === "tabs" ? (
                        <div>
                          <button
                            type="button"
                            className="btn btn-white btn-sm"
                            onClick={() => addBnavRoute("tabs")}
                          >
                            <i className="fa-solid fa-plus" /> Tambah Tab Bawah
                          </button>
                        </div>
                      ) : (
                        <div className="stg-row-ctrl" style={{ justifyContent: "flex-start" }}>
                          <button
                            type="button"
                            className="btn btn-white btn-sm"
                            onClick={() => addBnavRoute("sheet")}
                          >
                            <i className="fa-solid fa-plus" /> Tambah Rute Publik
                          </button>
                          <button
                            type="button"
                            className="btn btn-white btn-sm"
                            onClick={addBnavHref}
                          >
                            <i className="fa-solid fa-link" /> Tambah Link Luar
                          </button>
                        </div>
                      )}
                    </React.Fragment>
                  ))}

                  <div className="stg-foot-bar">
                    <button
                      type="button"
                      className="btn btn-white btn-sm"
                      disabled={savingBnav}
                      onClick={() => void resetBnav()}
                    >
                      <i className="fa-solid fa-rotate-left" /> Kembalikan ke Bawaan
                    </button>
                    <div className="stg-foot-acts">
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        disabled={savingBnav}
                        onClick={() => void saveBnav(bnavDraft)}
                      >
                        <i className="fa-solid fa-floppy-disk" />{" "}
                        {savingBnav ? "Menyimpan..." : "Simpan Navigasi Publik"}
                      </button>
                    </div>
                  </div>
                </article>
              </section>
            )}

            {/* EMPTY SEARCH STATE */}
            {!anyVisible && (
              <div className="stg-empty-search">
                <i className="fa-solid fa-magnifying-glass" />
                <h3>Pengaturan tidak ditemukan</h3>
                <p>Tidak ada item pengaturan yang cocok dengan kata kunci &ldquo;{searchQ}&rdquo;.</p>
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => setSearchQ("")}
                >
                  <i className="fa-solid fa-rotate-left" /> Tampilkan Semua
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={onPhotoFileChange}
      />
    </>
  );
}
