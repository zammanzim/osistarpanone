import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  buatChangelog,
  bumpSemver,
  getChangelogPublikList,
  getMaxGlobalVersion,
  hapusChangelog,
  updateChangelog,
  type ChangelogItem,
  type ChangelogScope,
  type ChangelogType,
} from "@/api/changelog";
import { StandaloneTopNav } from "@/components/StandaloneTopNav";
import { useAuth } from "@/contexts/AuthContext";
import { APP_CONFIG } from "@/lib/config";

const REPO_COMMIT_BASE = "https://github.com/zammanzim/osistarpanone/commit/";
const QUICK_TAGS = [
  "Beranda", "Galeri", "Feed", "Arsip", "Aspirasi", "Lagu",
  "Informasi", "Pengurus", "Polling", "Pengaturan", "Tema",
  "PWA", "Offline", "Auth", "Keamanan", "UI/UX", "Media", "SEO",
  "QR", "Quiz", "Wawancara",
];

const BULAN_PENDEK = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function fmtTanggal(iso: string): string {
  const p = String(iso || "").split("-");
  if (p.length !== 3) return iso;
  return `${p[2].replace(/^0/, "")} ${BULAN_PENDEK[Number(p[1])] || p[1]} ${p[0]}`;
}

function fmtBulanKey(ym: string): string {
  const p = String(ym || "").split("-");
  if (p.length !== 2) return ym;
  return `${BULAN_PANJANG[Number(p[1])] || p[1]} ${p[0]}`;
}

function fmtBulanSingkat(ym: string): string {
  const p = String(ym || "").split("-");
  if (p.length !== 2) return ym;
  return `${BULAN_PENDEK[Number(p[1])] || p[1]} ${p[0].slice(2)}`;
}

function fmtRelatif(iso: string): string {
  if (!iso) return "";
  const dt = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return "";
  const now = new Date();
  const diffHari = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime() - dt.getTime()) / 86_400_000,
  );
  if (diffHari <= 0) return "Hari ini";
  if (diffHari === 1) return "Kemarin";
  if (diffHari < 7) return `${diffHari} hari lalu`;
  if (diffHari < 30) return `${Math.floor(diffHari / 7)} minggu lalu`;
  if (diffHari < 365) return `${Math.floor(diffHari / 30)} bulan lalu`;
  return `${Math.floor(diffHari / 365)} tahun lalu`;
}

function fmtAngka(n: number): string {
  try {
    return Number(n || 0).toLocaleString("id-ID");
  } catch {
    return String(n || 0);
  }
}

function salinTeks(teks: string, pesanOk: string) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(teks)
      .then(() => toast.success(pesanOk))
      .catch(() => fallbackCopy(teks, pesanOk));
  } else {
    fallbackCopy(teks, pesanOk);
  }
}

function fallbackCopy(teks: string, pesanOk: string) {
  try {
    const ta = document.createElement("textarea");
    ta.value = teks;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    toast.success(pesanOk);
  } catch {
    toast.error("Gagal menyalin ke clipboard");
  }
}

function BadgeTipe({ tipe }: { tipe: ChangelogType }) {
  if (tipe === "major") {
    return (
      <span className="cl-badge major">
        <i className="fa-solid fa-bolt" /> Major
      </span>
    );
  }
  if (tipe === "minor") {
    return (
      <span className="cl-badge minor">
        <i className="fa-solid fa-star" /> Minor
      </span>
    );
  }
  return (
    <span className="cl-badge patch">
      <i className="fa-solid fa-wrench" /> Patch
    </span>
  );
}

function BadgeScope({ scope }: { scope: ChangelogScope }) {
  if (scope === "keduanya") {
    return (
      <span className="cl-scope-pill both" title="Berdampak ke situs publik & portal internal">
        <i className="fa-solid fa-arrows-left-right" /> Publik &amp; Internal
      </span>
    );
  }
  return (
    <span className="cl-scope-pill" title="Khusus situs publik">
      <i className="fa-solid fa-globe" /> Situs Publik
    </span>
  );
}

function DiffBar({ r }: { r: ChangelogItem }) {
  const files = Number(r.filesChanged) || 0;
  const add = Number(r.insertions) || 0;
  const del = Number(r.deletions) || 0;
  if (!files && !add && !del) return null;
  const total = add + del;
  const pctAdd = total > 0 ? Math.max(8, Math.min(92, Math.round((add / total) * 100))) : 50;
  const pctDel = total > 0 ? 100 - pctAdd : 50;
  return (
    <span className="cl-diff">
      <span>
        <i className="fa-solid fa-file-lines" /> {fmtAngka(files)} file
      </span>
      <span className="cl-diff-plus">+{fmtAngka(add)}</span>
      <span className="cl-diff-minus">-{fmtAngka(del)}</span>
      <span className="cl-diff-bar" aria-hidden="true">
        <span className="cl-diff-bar-add" style={{ width: `${pctAdd}%` }} />
        <span className="cl-diff-bar-del" style={{ width: `${pctDel}%` }} />
      </span>
    </span>
  );
}

function CommitBadge({ r }: { r: ChangelogItem }) {
  const raw = String(r.commit || "").trim();
  const shortSha = raw.slice(0, 7);
  if (!shortSha) return null;
  const validSha = /^[0-9a-f]{7,40}$/i.test(raw);
  if (validSha) {
    return (
      <a
        className="cl-commit-link"
        href={`${REPO_COMMIT_BASE}${encodeURIComponent(raw)}`}
        target="_blank"
        rel="noopener noreferrer"
        title={`Lihat commit ${raw} di GitHub`}
      >
        <i className="fa-solid fa-code-commit" /> {shortSha}{" "}
        <i className="fa-solid fa-arrow-up-right-from-square" style={{ fontSize: "0.6rem", opacity: 0.7 }} />
      </a>
    );
  }
  return (
    <span className="cl-commit-link">
      <i className="fa-solid fa-code-commit" /> {shortSha}
    </span>
  );
}

export default function ChangelogPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { user, bisa, butuh } = useAuth();
  const bisaKelola = bisa("changelog");

  const [saring, setSaring] = React.useState<"semua" | ChangelogType>("semua");
  const [tagAktif, setTagAktif] = React.useState("");
  const [bulanAktif, setBulanAktif] = React.useState("");
  const [cari, setCari] = React.useState("");
  const [urut, setUrut] = React.useState<"desc" | "asc">("desc");
  const [modeRingkas, setModeRingkas] = React.useState(false);
  const [flashVer, setFlashVer] = React.useState("");
  const [showFabTop, setShowFabTop] = React.useState(false);

  const [detailItem, setDetailItem] = React.useState<ChangelogItem | null>(null);

  // Modal Form CRUD
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<ChangelogItem | null>(null);
  const [maxGlobalVer, setMaxGlobalVer] = React.useState("v14.0.0");
  const [formScope, setFormScope] = React.useState<ChangelogScope>("publik");
  const [formTipe, setFormTipe] = React.useState<ChangelogType>("patch");
  const [formJudul, setFormJudul] = React.useState("");
  const [formDeskripsi, setFormDeskripsi] = React.useState("");
  const [formSorotan, setFormSorotan] = React.useState("");
  const [formTags, setFormTags] = React.useState("");
  const [formTanggal, setFormTanggal] = React.useState("");
  const [formKomit, setFormKomit] = React.useState("");
  const [formPesan, setFormPesan] = React.useState("");
  const [formFiles, setFormFiles] = React.useState(0);
  const [formTambah, setFormTambah] = React.useState(0);
  const [formKurang, setFormKurang] = React.useState(0);
  const [saving, setSaving] = React.useState(false);

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const deepLinkedRef = React.useRef(false);

  const clQuery = useQuery<ChangelogItem[]>({
    queryKey: ["changelog_publik"],
    queryFn: () => getChangelogPublikList(500),
    staleTime: 60_000,
  });

  const semua = clQuery.data || [];

  // Keyboard shortcuts: "/" fokus cari, Escape tutup modal
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (detailItem) setDetailItem(null);
        if (formOpen) setFormOpen(false);
        return;
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = ((e.target as HTMLElement)?.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [detailItem, formOpen]);

  // Body scroll lock saat modal terbuka
  React.useEffect(() => {
    document.body.style.overflow = detailItem || formOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [detailItem, formOpen]);

  // Floating back-to-top visibility
  React.useEffect(() => {
    const onScroll = () => setShowFabTop(window.scrollY > 360);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const lompatKe = React.useCallback((versi: string) => {
    setSaring("semua");
    setTagAktif("");
    setBulanAktif("");
    setCari("");
    window.setTimeout(() => {
      const el = document.getElementById(`ver-${versi}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setFlashVer(versi);
        window.setTimeout(() => setFlashVer((cur) => (cur === versi ? "" : cur)), 1500);
      }
    }, 60);
  }, []);

  // Deep link (?v=v14.0.0 atau #ver-v14.0.0 / #v14.0.0)
  React.useEffect(() => {
    if (deepLinkedRef.current || !semua.length) return;
    let target = searchParams.get("v")?.trim() || "";
    if (!target && window.location.hash && window.location.hash.length > 2) {
      try {
        target = decodeURIComponent(window.location.hash.slice(1))
          .replace(/^ver-/, "")
          .trim();
      } catch {
        target = "";
      }
    }
    if (!target) return;
    const hit = semua.find((r) => r.version.toLowerCase() === target.toLowerCase());
    if (hit) {
      deepLinkedRef.current = true;
      lompatKe(hit.version);
    }
  }, [semua, searchParams, lompatKe]);

  // Derived insights & KPI
  const insights = React.useMemo(() => {
    let nMajor = 0;
    let nMinor = 0;
    let nPatch = 0;
    const perBulan: Record<string, number> = {};
    const perTag: Record<string, number> = {};
    const majors: ChangelogItem[] = [];

    for (const r of semua) {
      if (r.type === "major") {
        nMajor += 1;
        majors.push(r);
      } else if (r.type === "minor") {
        nMinor += 1;
      } else {
        nPatch += 1;
      }
      const ym = String(r.date || "").slice(0, 7);
      if (ym) perBulan[ym] = (perBulan[ym] || 0) + 1;
      for (const t of r.tags) {
        const k = String(t || "").trim();
        if (k) perTag[k] = (perTag[k] || 0) + 1;
      }
    }

    const bulanKeysAsc = Object.keys(perBulan).sort();
    const bulanKeysDesc = [...bulanKeysAsc].reverse();
    const chartMonths = bulanKeysAsc.slice(-6);
    const maxChartCount = chartMonths.reduce((m, k) => Math.max(m, perBulan[k] || 0), 1);
    const sortedTags = Object.keys(perTag)
      .sort((a, b) => (perTag[b] || 0) - (perTag[a] || 0))
      .slice(0, 14);

    let rangeText = "Belum ada data";
    if (semua.length) {
      const oldest = semua[semua.length - 1];
      const newest = semua[0];
      rangeText = `${fmtBulanSingkat(String(oldest.date || "").slice(0, 7))} – ${fmtBulanSingkat(String(newest.date || "").slice(0, 7))}`;
    }

    return {
      nTotal: semua.length,
      nMajor,
      nMinor,
      nPatch,
      perBulan,
      perTag,
      majors,
      bulanKeysDesc,
      chartMonths,
      maxChartCount,
      sortedTags,
      rangeText,
    };
  }, [semua]);

  // Filtered & grouped timeline
  const filteredList = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    const list = semua.filter((r) => {
      if (saring !== "semua" && r.type !== saring) return false;
      if (tagAktif && !r.tags.includes(tagAktif)) return false;
      if (bulanAktif && String(r.date || "").slice(0, 7) !== bulanAktif) return false;
      if (!q) return true;
      const hay = [
        r.version,
        r.title,
        r.description,
        r.message,
        r.commit,
        r.tags.join(" "),
        r.sorotan.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    return urut === "asc" ? [...list].reverse() : list;
  }, [semua, saring, tagAktif, bulanAktif, cari, urut]);

  const monthGroups = React.useMemo(() => {
    const groups: Array<{ ym: string; items: ChangelogItem[] }> = [];
    const byKey = new Map<string, { ym: string; items: ChangelogItem[] }>();
    for (const r of filteredList) {
      const ym = String(r.date || "").slice(0, 7) || "lainnya";
      let g = byKey.get(ym);
      if (!g) {
        g = { ym, items: [] };
        byKey.set(ym, g);
        groups.push(g);
      }
      g.items.push(r);
    }
    return groups;
  }, [filteredList]);

  const latest = semua[0] || null;
  const hasFilter = saring !== "semua" || Boolean(tagAktif) || Boolean(bulanAktif) || Boolean(cari.trim());

  const resetFilter = () => {
    setSaring("semua");
    setTagAktif("");
    setBulanAktif("");
    setCari("");
  };

  const salinLink = (versi: string) => {
    const url = `${window.location.origin}/changelog?v=${encodeURIComponent(versi)}`;
    salinTeks(url, `Tautan ${versi} disalin!`);
  };

  const bukaForm = async (item: ChangelogItem | null = null) => {
    if (!user || user.mode !== "osis") {
      toast.error("Login sebagai pengurus OSIS dulu");
      return;
    }
    if (!butuh("changelog")) return;

    if (!item) {
      const maxVer = await getMaxGlobalVersion().catch(() => latest?.version || "v14.0.0");
      setMaxGlobalVer(maxVer);
    }

    setEditingItem(item);
    setFormScope(item?.scope || "publik");
    setFormTipe(item?.type || "patch");
    setFormJudul(item?.title || "");
    setFormDeskripsi(item?.description || "");
    setFormSorotan(item ? item.sorotan.join("\n") : "");
    setFormTags(item ? item.tags.join(", ") : "");
    setFormTanggal(item?.date || new Date().toISOString().slice(0, 10));
    setFormKomit(item?.commit || "");
    setFormPesan(item?.message || "");
    setFormFiles(item?.filesChanged || 0);
    setFormTambah(item?.insertions || 0);
    setFormKurang(item?.deletions || 0);
    setFormOpen(true);
  };

  const tambahTagForm = (tag: string) => {
    const cur = formTags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!cur.includes(tag)) cur.push(tag);
    setFormTags(cur.join(", "));
  };

  const simpanForm = async () => {
    if (!user || user.mode !== "osis") return;
    if (!butuh("changelog")) return;
    const judul = formJudul.trim();
    const deskripsi = formDeskripsi.trim();
    if (!judul) {
      toast.error("Judul diisi dulu");
      return;
    }
    if (!deskripsi) {
      toast.error("Deskripsi diisi dulu");
      return;
    }

    const sorotan = formSorotan
      .split(/\r?\n/)
      .map((s) => s.replace(/^[-•*]\s*/, "").trim())
      .filter(Boolean);
    const tags = formTags
      .split(",")
      .map((s) => s.replace(/^#/, "").trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editingItem) {
        await updateChangelog(user.id, editingItem.id, {
          type: formTipe,
          title: judul,
          description: deskripsi,
          date: formTanggal || null,
          scope: formScope,
          tags,
          sorotan,
          commit: formKomit.trim(),
          message: formPesan.trim(),
          filesChanged: Math.max(0, Number(formFiles) || 0),
          insertions: Math.max(0, Number(formTambah) || 0),
          deletions: Math.max(0, Number(formKurang) || 0),
        });
        toast.success(`Rilis ${editingItem.version} diperbarui!`);
      } else {
        const versiBaru = bumpSemver(maxGlobalVer, formTipe);
        if (!versiBaru) {
          toast.error("Gagal menentukan versi baru");
          return;
        }
        await buatChangelog(user.id, {
          versi: versiBaru,
          tipe: formTipe,
          judul,
          deskripsi,
          date: formTanggal || null,
          scope: formScope,
          tags,
          sorotan,
          komit: formKomit.trim(),
          pesan: formPesan.trim(),
          filesChanged: Math.max(0, Number(formFiles) || 0),
          insertions: Math.max(0, Number(formTambah) || 0),
          deletions: Math.max(0, Number(formKurang) || 0),
        });
        toast.success(`Rilis ${versiBaru} ditambahkan!`);
      }
      setFormOpen(false);
      setEditingItem(null);
      await queryClient.invalidateQueries({ queryKey: ["changelog_publik"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan rilis");
    } finally {
      setSaving(false);
    }
  };

  const handleHapus = async (item: ChangelogItem) => {
    if (!user || user.mode !== "osis") return;
    if (!butuh("changelog")) return;
    if (!window.confirm(`Hapus entri ${item.version} dari changelog?`)) return;
    try {
      await hapusChangelog(user.id, item.id);
      toast.success("Entri dihapus");
      await queryClient.invalidateQueries({ queryKey: ["changelog_publik"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus entri");
    }
  };

  return (
    <>
      <StandaloneTopNav
        subtitle="Riwayat Versi Situs Publik"
        extraBefore={
          <>
            <Link to="/" className="btn btn-white btn-sm">
              <i className="fa-solid fa-house" /> <span>Beranda</span>
            </Link>
            <Link to="/pengaturan" className="btn btn-white btn-sm">
              <i className="fa-solid fa-sliders" /> <span>Pengaturan</span>
            </Link>
          </>
        }
      />

      <main className="cl-shell">
        {/* COMMAND HERO + SPOTLIGHT */}
        <section className="cl-hero">
          <div className="cl-hero-grid">
            <div className="cl-hero-left">
              <div className="cl-hero-head">
                <span className="cl-hero-ico" aria-hidden="true">
                  <i className="fa-solid fa-clock-rotate-left" />
                </span>
                <div className="cl-hero-copy">
                  <div className="cl-kicker-row">
                    <span className="cl-kicker">
                      <i className="fa-solid fa-globe" /> Situs Publik
                    </span>
                    <span className="cl-live-ver">
                      <span className="cl-live-dot" aria-hidden="true" />
                      Terbaru <span id="clVersi">{latest ? latest.version : "…"}</span>
                    </span>
                  </div>
                  <h1>
                    Changelog <span className="red">Situs Publik</span>
                  </h1>
                  <p className="cl-hero-sub">
                    Catatan lengkap pembaruan <b>osistarpanone.my.id</b> — dari beranda, galeri,
                    arsip, feed, aspirasi, lagu, sampai mode gelap &amp; PWA. Pembaruan khusus
                    pengurus ada di Portal Internal.
                  </p>
                </div>
              </div>

              <div className="cl-hero-actions">
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => void clQuery.refetch()}
                  disabled={clQuery.isFetching}
                >
                  <i className={`fa-solid fa-rotate${clQuery.isFetching ? " fa-spin" : ""}`} /> Segarkan
                </button>
                <a
                  href={`${APP_CONFIG.INTERNAL_APP_URL}/changelog`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-white btn-sm"
                >
                  <i className="fa-solid fa-shield-halved" /> Changelog Internal
                </a>
                {bisaKelola && (
                  <button
                    type="button"
                    className="btn btn-red btn-sm"
                    id="btnTambahCl"
                    onClick={() => void bukaForm(null)}
                  >
                    <i className="fa-solid fa-plus" /> Catat Rilis
                  </button>
                )}
              </div>
            </div>

            <aside className="cl-spotlight" id="clSpotlight" aria-label="Rilis terbaru">
              {clQuery.isLoading ? (
                <>
                  <div className="cl-spot-head">
                    <span className="cl-spot-label">
                      <i className="fa-solid fa-sparkles" /> Apa yang Baru
                    </span>
                    <span className="cl-spot-date">Memuat…</span>
                  </div>
                  <div>
                    <div className="cl-spot-title">Menyiapkan sorotan rilis terbaru…</div>
                    <p className="cl-spot-desc">
                      Mengambil data pembaruan terbaru dari server OSIS TARPAN ONE.
                    </p>
                  </div>
                </>
              ) : !latest ? (
                <>
                  <div className="cl-spot-head">
                    <span className="cl-spot-label">
                      <i className="fa-solid fa-sparkles" /> Apa yang Baru
                    </span>
                  </div>
                  <div className="cl-spot-title">Belum ada catatan rilis publik.</div>
                </>
              ) : (
                <>
                  <div className="cl-spot-head">
                    <span className="cl-spot-label">
                      <i className="fa-solid fa-sparkles" /> Apa yang Baru · {latest.version}
                    </span>
                    <span className="cl-spot-date">
                      {fmtTanggal(latest.date)} · {fmtRelatif(latest.date)}
                    </span>
                  </div>
                  <div>
                    <div className="cl-spot-title">{latest.title}</div>
                    {latest.sorotan.length > 0 ? (
                      <ul className="cl-spot-list">
                        {latest.sorotan.slice(0, 3).map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="cl-spot-desc">{latest.description}</p>
                    )}
                  </div>
                  <div className="cl-spot-foot">
                    <BadgeTipe tipe={latest.type} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-white btn-sm"
                        title="Salin tautan versi"
                        onClick={() => salinLink(latest.version)}
                      >
                        <i className="fa-solid fa-link" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        onClick={() => setDetailItem(latest)}
                      >
                        <i className="fa-solid fa-eye" /> Detail
                      </button>
                    </div>
                  </div>
                </>
              )}
            </aside>
          </div>
        </section>

        {/* KPI BENTO STRIP (INTERAKTIF) */}
        <section className="cl-kpi-grid" aria-label="Ringkasan rilis">
          <button
            type="button"
            className={`cl-kpi${saring === "semua" ? " active" : ""}`}
            onClick={() => setSaring("semua")}
          >
            <span className="cl-kpi-ico all" aria-hidden="true">
              <i className="fa-solid fa-layer-group" />
            </span>
            <div className="cl-kpi-body">
              <div className="cl-kpi-label">Total Rilis</div>
              <div className="cl-kpi-val">{clQuery.isLoading ? "–" : fmtAngka(insights.nTotal)}</div>
              <div className="cl-kpi-sub">{clQuery.isLoading ? "Memuat rentang…" : insights.rangeText}</div>
            </div>
          </button>

          <button
            type="button"
            className={`cl-kpi${saring === "major" ? " active" : ""}`}
            onClick={() => setSaring((s) => (s === "major" ? "semua" : "major"))}
          >
            <span className="cl-kpi-ico major" aria-hidden="true">
              <i className="fa-solid fa-bolt" />
            </span>
            <div className="cl-kpi-body">
              <div className="cl-kpi-label">Rilis Major</div>
              <div className="cl-kpi-val">{clQuery.isLoading ? "–" : fmtAngka(insights.nMajor)}</div>
              <div className="cl-kpi-sub">Perubahan besar &amp; fondasi</div>
            </div>
          </button>

          <button
            type="button"
            className={`cl-kpi${saring === "minor" ? " active" : ""}`}
            onClick={() => setSaring((s) => (s === "minor" ? "semua" : "minor"))}
          >
            <span className="cl-kpi-ico minor" aria-hidden="true">
              <i className="fa-solid fa-star" />
            </span>
            <div className="cl-kpi-body">
              <div className="cl-kpi-label">Fitur Baru</div>
              <div className="cl-kpi-val">{clQuery.isLoading ? "–" : fmtAngka(insights.nMinor)}</div>
              <div className="cl-kpi-sub">Penambahan modul &amp; fitur</div>
            </div>
          </button>

          <button
            type="button"
            className={`cl-kpi${saring === "patch" ? " active" : ""}`}
            onClick={() => setSaring((s) => (s === "patch" ? "semua" : "patch"))}
          >
            <span className="cl-kpi-ico patch" aria-hidden="true">
              <i className="fa-solid fa-wrench" />
            </span>
            <div className="cl-kpi-body">
              <div className="cl-kpi-label">Perbaikan</div>
              <div className="cl-kpi-val">{clQuery.isLoading ? "–" : fmtAngka(insights.nPatch)}</div>
              <div className="cl-kpi-sub">Fix bug &amp; optimasi cepat</div>
            </div>
          </button>
        </section>

        {/* WORKSPACE 2 KOLOM: TIMELINE (KIRI) + INSIGHTS (KANAN) */}
        <section className="cl-layout">
          <div className="cl-main">
            {/* TOOLBAR SEARCH & MULTI-FILTER */}
            <div className="cl-toolbar" role="search">
              <div className="cl-search-row">
                <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  id="clCari"
                  className="cl-search-input"
                  placeholder="Cari versi, fitur, modul, atau commit… (tekan /)"
                  autoComplete="off"
                  aria-label="Cari versi atau fitur"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                />
                {!cari && <span className="cl-search-kbd">/</span>}
                {cari && (
                  <button
                    type="button"
                    className="cl-search-clr"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setCari("");
                      searchInputRef.current?.focus();
                    }}
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                )}
              </div>

              <div className="cl-filter-row">
                <div className="cl-seg" role="group" aria-label="Filter tipe rilis">
                  {(["semua", "major", "minor", "patch"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={saring === t ? "on" : ""}
                      onClick={() => setSaring(t)}
                    >
                      {t === "semua" ? "Semua" : t[0].toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>

                <div className="cl-controls-right">
                  <select
                    className="cl-select"
                    aria-label="Filter bulan"
                    value={bulanAktif}
                    onChange={(e) => setBulanAktif(e.target.value)}
                  >
                    <option value="">Semua Bulan ({insights.bulanKeysDesc.length})</option>
                    {insights.bulanKeysDesc.map((ym) => (
                      <option key={ym} value={ym}>
                        {fmtBulanKey(ym)} ({insights.perBulan[ym]})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="btn btn-white btn-sm"
                    onClick={() => setUrut((u) => (u === "desc" ? "asc" : "desc"))}
                    title="Ubah urutan rilis"
                  >
                    <i className={`fa-solid ${urut === "desc" ? "fa-arrow-down-wide-short" : "fa-arrow-up-short-wide"}`} />{" "}
                    <span>{urut === "desc" ? "Terbaru" : "Terlama"}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-white btn-sm"
                    onClick={() => setModeRingkas((v) => !v)}
                    title="Ubah kepadatan tampilan"
                  >
                    <i className={`fa-solid ${modeRingkas ? "fa-align-left" : "fa-bars"}`} />{" "}
                    <span>{modeRingkas ? "Lengkap" : "Ringkas"}</span>
                  </button>
                </div>
              </div>

              <div className="cl-active-bar">
                <span>
                  {clQuery.isLoading
                    ? "Memuat rilis publik…"
                    : `Menampilkan ${fmtAngka(filteredList.length)} dari ${fmtAngka(semua.length)} rilis publik`}
                </span>
                {hasFilter && (
                  <div className="cl-active-chips">
                    {saring !== "semua" && (
                      <button
                        type="button"
                        className="cl-active-pill"
                        onClick={() => setSaring("semua")}
                      >
                        Tipe: {saring} <i className="fa-solid fa-xmark" />
                      </button>
                    )}
                    {bulanAktif && (
                      <button
                        type="button"
                        className="cl-active-pill"
                        onClick={() => setBulanAktif("")}
                      >
                        {fmtBulanKey(bulanAktif)} <i className="fa-solid fa-xmark" />
                      </button>
                    )}
                    {tagAktif && (
                      <button
                        type="button"
                        className="cl-active-pill"
                        onClick={() => setTagAktif("")}
                      >
                        #{tagAktif} <i className="fa-solid fa-xmark" />
                      </button>
                    )}
                    {cari.trim() && (
                      <button
                        type="button"
                        className="cl-active-pill"
                        onClick={() => setCari("")}
                      >
                        &ldquo;{cari.trim()}&rdquo; <i className="fa-solid fa-xmark" />
                      </button>
                    )}
                    <button type="button" className="btn btn-white btn-sm" onClick={resetFilter}>
                      Reset
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* TIMELINE DAFTAR RILIS */}
            <div className={`cl-timeline${modeRingkas ? " is-compact" : ""}`} id="clList">
              {clQuery.isLoading ? (
                <div className="cl-card">
                  <div className="loading-block">
                    <div className="spinner" />
                    Memuat riwayat pembaruan situs publik…
                  </div>
                </div>
              ) : clQuery.isError ? (
                <div className="cl-card">
                  <div className="pesan-empty">
                    <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat changelog. Cek
                    koneksi lalu coba lagi.
                  </div>
                  <div style={{ textAlign: "center", marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-red btn-sm"
                      onClick={() => void clQuery.refetch()}
                    >
                      <i className="fa-solid fa-rotate" /> Coba lagi
                    </button>
                  </div>
                </div>
              ) : filteredList.length === 0 ? (
                <div className="cl-card">
                  <div className="pesan-empty">
                    <i className="fa-solid fa-magnifying-glass" /> Tidak ada rilis yang cocok dengan
                    filter saat ini.
                  </div>
                  {hasFilter && (
                    <div style={{ textAlign: "center", marginTop: 10 }}>
                      <button type="button" className="btn btn-white btn-sm" onClick={resetFilter}>
                        <i className="fa-solid fa-rotate-left" /> Reset Filter
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                monthGroups.map((g) => (
                  <div key={g.ym} className="cl-month-group">
                    <div className="cl-month-head">
                      <span className="cl-month-badge">
                        <i className="fa-regular fa-calendar" />{" "}
                        {g.ym === "lainnya" ? "Lainnya" : fmtBulanKey(g.ym)}
                      </span>
                      <span className="cl-month-count">{g.items.length} rilis</span>
                      <span className="cl-month-line" aria-hidden="true" />
                    </div>
                    <div className="cl-month-items">
                      {g.items.map((r) => {
                        const rel = fmtRelatif(r.date);
                        return (
                          <article
                            key={r.id}
                            id={`ver-${r.version}`}
                            data-ver={r.version}
                            className={`cl-card cl-${r.type}${flashVer === r.version ? " cl-flash" : ""}`}
                          >
                            <div className="cl-top">
                              <span className="cl-ver">{r.version}</span>
                              <BadgeTipe tipe={r.type} />
                              <BadgeScope scope={r.scope} />
                              <span className="cl-date-wrap">
                                <span>
                                  <i className="fa-regular fa-calendar" /> {fmtTanggal(r.date)}
                                </span>
                                {rel && <span className="cl-rel-date">{rel}</span>}
                                <button
                                  type="button"
                                  className="cl-copy-link"
                                  title="Salin tautan versi"
                                  onClick={() => salinLink(r.version)}
                                >
                                  <i className="fa-solid fa-link" />
                                </button>
                              </span>
                            </div>

                            <h2 className="cl-title" onClick={() => setDetailItem(r)}>
                              {r.title}
                            </h2>
                            <p className="cl-desc">{r.description}</p>

                            {r.sorotan.length > 0 && (
                              <ul className="cl-highlights">
                                {r.sorotan.map((p, idx) => (
                                  <li key={idx}>
                                    <i className="fa-solid fa-circle-check" />
                                    {p}
                                  </li>
                                ))}
                              </ul>
                            )}

                            {r.tags.length > 0 && (
                              <div className="cl-tags">
                                {r.tags.map((t) => (
                                  <button
                                    key={t}
                                    type="button"
                                    className="cl-tag-mini"
                                    onClick={() => setTagAktif((cur) => (cur === t ? "" : t))}
                                  >
                                    #{t}
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="cl-meta">
                              <div className="cl-meta-left">
                                <DiffBar r={r} />
                                <CommitBadge r={r} />
                              </div>
                              <div className="cl-card-acts">
                                <button
                                  type="button"
                                  className="btn btn-white btn-sm"
                                  onClick={() => setDetailItem(r)}
                                >
                                  <i className="fa-solid fa-eye" /> Detail
                                </button>
                                {bisaKelola && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-white btn-sm"
                                      onClick={() => void bukaForm(r)}
                                    >
                                      <i className="fa-solid fa-pen" /> Ubah
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-white btn-sm"
                                      title="Hapus"
                                      onClick={() => void handleHapus(r)}
                                    >
                                      <i className="fa-solid fa-trash-can" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* SIDEBAR INSIGHTS */}
          <aside className="cl-aside" aria-label="Ringkasan dan navigasi cepat">
            <div className="cl-panel">
              <div className="cl-panel-head">
                <span className="cl-panel-title">
                  <i className="fa-solid fa-chart-column" /> Aktivitas Bulanan
                </span>
                <span className="cl-panel-hint">Klik untuk filter</span>
              </div>
              <div className="cl-chart">
                {insights.chartMonths.length === 0 ? (
                  <div style={{ margin: "auto", fontSize: "0.74rem", color: "var(--gray)", fontWeight: 700 }}>
                    {clQuery.isLoading ? "Memuat grafik…" : "Belum ada data"}
                  </div>
                ) : (
                  insights.chartMonths.map((ym) => {
                    const cnt = insights.perBulan[ym] || 0;
                    const pct = Math.max(16, Math.round((cnt / insights.maxChartCount) * 100));
                    const on = ym === bulanAktif;
                    return (
                      <button
                        key={ym}
                        type="button"
                        className={`cl-bar-btn${on ? " active" : ""}`}
                        title={`${fmtBulanKey(ym)}: ${cnt} rilis`}
                        onClick={() => setBulanAktif((cur) => (cur === ym ? "" : ym))}
                      >
                        <span className="cl-bar-count">{cnt}</span>
                        <span className="cl-bar-track">
                          <span className="cl-bar-fill" style={{ height: `${pct}%` }} />
                        </span>
                        <span className="cl-bar-lbl">
                          {BULAN_PENDEK[Number(ym.split("-")[1])] || ym}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="cl-panel">
              <div className="cl-panel-head">
                <span className="cl-panel-title">
                  <i className="fa-solid fa-bolt" /> Milestone Major
                </span>
                <span className="cl-panel-hint">
                  {clQuery.isLoading ? "Lompat cepat" : `${insights.majors.length} rilis`}
                </span>
              </div>
              <div className="cl-major-list">
                {insights.majors.length === 0 ? (
                  <div style={{ fontSize: "0.74rem", color: "var(--gray)", fontWeight: 700 }}>
                    {clQuery.isLoading ? "Memuat milestone…" : "Belum ada rilis major."}
                  </div>
                ) : (
                  insights.majors.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="cl-major-jump"
                      onClick={() => lompatKe(r.version)}
                    >
                      <span className="cl-mj-ver">{r.version}</span>
                      <span className="cl-mj-text">
                        <div className="cl-mj-title">{r.title}</div>
                        <div className="cl-mj-date">{fmtTanggal(r.date)}</div>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="cl-panel">
              <div className="cl-panel-head">
                <span className="cl-panel-title">
                  <i className="fa-solid fa-tags" /> Area &amp; Modul
                </span>
                <span className="cl-panel-hint">Topik populer</span>
              </div>
              <div className="cl-tag-cloud">
                {insights.sortedTags.length === 0 ? (
                  <div style={{ fontSize: "0.74rem", color: "var(--gray)", fontWeight: 700 }}>
                    {clQuery.isLoading ? "Memuat tag…" : "Belum ada tag."}
                  </div>
                ) : (
                  insights.sortedTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`cl-tag-chip${tagAktif === t ? " active" : ""}`}
                      onClick={() => setTagAktif((cur) => (cur === t ? "" : t))}
                    >
                      #{t} <small>{insights.perTag[t]}</small>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="cl-panel">
              <div className="cl-panel-head">
                <span className="cl-panel-title">
                  <i className="fa-solid fa-book-open" /> Aturan Versi
                </span>
              </div>
              <div className="cl-legend-list">
                <div className="cl-legend-row">
                  <span className="cl-badge major">vX.0.0</span>
                  <span>
                    <b>Major</b> — rombak besar, arsitektur baru, atau breaking change.
                  </span>
                </div>
                <div className="cl-legend-row">
                  <span className="cl-badge minor">vX.1.0</span>
                  <span>
                    <b>Minor</b> — penambahan fitur atau halaman baru.
                  </span>
                </div>
                <div className="cl-legend-row">
                  <span className="cl-badge patch">vX.X.1</span>
                  <span>
                    <b>Patch</b> — perbaikan bug, keamanan, dan optimasi kecil.
                  </span>
                </div>
              </div>
              <div className="cl-portal-box">
                <span>
                  <i className="fa-solid fa-lock" /> <b>Pengurus OSIS?</b> Riwayat modul internal
                  (Absensi, Kas, Notulensi, Quiz, APK Android) tersedia lengkap di Portal Internal.
                </span>
                <a
                  href={`${APP_CONFIG.INTERNAL_APP_URL}/changelog`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-white btn-sm"
                  style={{ justifyContent: "center" }}
                >
                  <i className="fa-solid fa-arrow-up-right-from-square" /> Buka Changelog Internal
                </a>
              </div>
            </div>
          </aside>
        </section>

        <div className="cl-footer-nav">
          <Link className="btn btn-white btn-sm" to="/">
            <i className="fa-solid fa-house" /> Kembali ke Beranda
          </Link>
          <Link className="btn btn-white btn-sm" to="/pengaturan">
            <i className="fa-solid fa-sliders" /> Pusat Pengaturan
          </Link>
        </div>
      </main>

      <button
        type="button"
        id="clFabTop"
        className={`cl-fab-top${showFabTop ? " show" : ""}`}
        aria-label="Kembali ke atas"
        title="Kembali ke atas"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <i className="fa-solid fa-arrow-up" />
      </button>

      {/* MODAL DETAIL RILIS */}
      {detailItem && (
        <div
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailItem(null);
          }}
        >
          <div
            className="prestasi-form-box"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Rilis ${detailItem.version}`}
            style={{ maxWidth: 600, maxHeight: "92vh", overflowY: "auto" }}
          >
            <div className="form-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <i className="fa-solid fa-clock-rotate-left" /> Detail Rilis {detailItem.version}
              </span>
              <button
                type="button"
                className="icon-btn"
                title="Tutup"
                onClick={() => setDetailItem(null)}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="cl-top" style={{ marginBottom: 8 }}>
              <span className="cl-ver">{detailItem.version}</span>
              <BadgeTipe tipe={detailItem.type} />
              <BadgeScope scope={detailItem.scope} />
            </div>

            <h3 style={{ fontSize: "1.15rem", fontWeight: 900, margin: "6px 0" }}>
              {detailItem.title}
            </h3>
            <p className="cl-desc" style={{ marginBottom: 6 }}>
              {detailItem.description}
            </p>

            {detailItem.sorotan.length > 0 && (
              <ul className="cl-highlights" style={{ marginTop: 10 }}>
                {detailItem.sorotan.map((p, idx) => (
                  <li key={idx}>
                    <i className="fa-solid fa-circle-check" />
                    {p}
                  </li>
                ))}
              </ul>
            )}

            {detailItem.tags.length > 0 && (
              <div className="cl-tags" style={{ marginTop: 10 }}>
                {detailItem.tags.map((t) => (
                  <span key={t} className="cl-tag-mini">
                    #{t}
                  </span>
                ))}
              </div>
            )}

            <div className="cl-detail-meta-grid">
              <div className="cl-detail-stat">
                <small>Tanggal Rilis</small>
                <b>{fmtTanggal(detailItem.date)}</b>
              </div>
              <div className="cl-detail-stat">
                <small>Perubahan File</small>
                <b>{fmtAngka(detailItem.filesChanged)} file</b>
              </div>
              <div className="cl-detail-stat">
                <small>Baris Kode</small>
                <b>
                  <span className="cl-diff-plus">+{fmtAngka(detailItem.insertions)}</span> /{" "}
                  <span className="cl-diff-minus">-{fmtAngka(detailItem.deletions)}</span>
                </b>
              </div>
            </div>

            {(detailItem.commit || detailItem.message) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  fontSize: "0.76rem",
                  color: "var(--gray)",
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                <CommitBadge r={detailItem} />
                {detailItem.message && <span>{detailItem.message}</span>}
              </div>
            )}

            <div className="form-actions-row" style={{ marginTop: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => salinLink(detailItem.version)}
              >
                <i className="fa-solid fa-link" /> Salin Link
              </button>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => {
                  const md = [
                    `## ${detailItem.version} — ${detailItem.title} (${detailItem.date})`,
                    detailItem.description,
                    detailItem.sorotan.length
                      ? `\n${detailItem.sorotan.map((p) => `- ${p}`).join("\n")}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join("\n");
                  salinTeks(md, "Catatan rilis disalin!");
                }}
              >
                <i className="fa-regular fa-copy" /> Salin Catatan
              </button>
              {bisaKelola ? (
                <button
                  type="button"
                  className="btn btn-red btn-sm"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    void bukaForm(target);
                  }}
                >
                  <i className="fa-solid fa-pen" /> Ubah
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-red btn-sm"
                  onClick={() => setDetailItem(null)}
                >
                  Tutup
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM TAMBAH / UBAH (hak "changelog") */}
      {formOpen && bisaKelola && (
        <div
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div
            className="prestasi-form-box"
            role="dialog"
            aria-modal="true"
            aria-label={editingItem ? `Ubah ${editingItem.version}` : "Catat Rilis Baru"}
            style={{ maxWidth: 580, maxHeight: "92vh", overflowY: "auto" }}
          >
            <div className="form-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>
                <i className="fa-solid fa-clock-rotate-left" />{" "}
                {editingItem ? `Ubah ${editingItem.version}` : "Catat Rilis Baru"}
              </span>
              <button
                type="button"
                className="icon-btn"
                title="Tutup"
                onClick={() => setFormOpen(false)}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="field">
              <label>Cakupan Rilis</label>
              <span className="cl-seg">
                {(
                  [
                    ["publik", "Situs Publik"],
                    ["keduanya", "Publik & Internal"],
                    ["internal", "Khusus Internal"],
                  ] as const
                ).map(([s, lbl]) => (
                  <button
                    key={s}
                    type="button"
                    className={formScope === s ? "on" : ""}
                    onClick={() => setFormScope(s)}
                  >
                    {lbl}
                  </button>
                ))}
              </span>
            </div>

            <div className="field" style={{ marginTop: 8 }}>
              <label>Jenis Perubahan</label>
              <span className="cl-seg">
                {(
                  [
                    ["patch", "Patch", "(fix)"],
                    ["minor", "Minor", "(fitur)"],
                    ["major", "Major", "(gede)"],
                  ] as const
                ).map(([t, lbl, hint]) => (
                  <button
                    key={t}
                    type="button"
                    className={formTipe === t ? "on" : ""}
                    onClick={() => setFormTipe(t)}
                  >
                    {lbl} <small>{hint}</small>
                  </button>
                ))}
              </span>
            </div>

            {!editingItem && (
              <div className="cl-ver-preview">
                Versi baru: <b>{bumpSemver(maxGlobalVer, formTipe) || "?"}</b>{" "}
                <span>(otomatis naik dari {maxGlobalVer})</span>
              </div>
            )}

            <div className="field" style={{ marginTop: 8 }}>
              <label>Judul *</label>
              <input
                type="text"
                className="admin-input"
                placeholder="cth: Rebuild Halaman Changelog Publik"
                maxLength={120}
                value={formJudul}
                onChange={(e) => setFormJudul(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Deskripsi Ringkas *</label>
              <textarea
                className="admin-input admin-textarea"
                rows={3}
                maxLength={1000}
                placeholder="Jelaskan dampak pembaruan untuk pengguna..."
                value={formDeskripsi}
                onChange={(e) => setFormDeskripsi(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Poin Sorotan (opsional, 1 baris = 1 poin)</label>
              <textarea
                className="admin-input admin-textarea"
                rows={3}
                placeholder={"cth:\nGrafik aktivitas rilis per bulan\nFilter tag modul dan lompat cepat Major"}
                value={formSorotan}
                onChange={(e) => setFormSorotan(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Tag Modul (pisahkan koma)</label>
              <input
                type="text"
                className="admin-input"
                placeholder="cth: UI/UX, PWA, Beranda"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
              />
              <div className="cl-quick-tags">
                {QUICK_TAGS.slice(0, 12).map((t) => (
                  <button key={t} type="button" onClick={() => tambahTagForm(t)}>
                    +{t}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Tanggal Rilis</label>
              <input
                type="date"
                className="admin-input"
                value={formTanggal}
                onChange={(e) => setFormTanggal(e.target.value)}
              />
            </div>

            <details className="cl-details-adv">
              <summary>Metadata Commit Git (opsional)</summary>
              <div className="field" style={{ marginTop: 8 }}>
                <label>Hash Commit</label>
                <input
                  type="text"
                  className="admin-input"
                  maxLength={64}
                  placeholder="cth: df8b4ca"
                  value={formKomit}
                  onChange={(e) => setFormKomit(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Pesan Commit</label>
                <input
                  type="text"
                  className="admin-input"
                  maxLength={200}
                  placeholder="cth: feat(changelog): rebuild"
                  value={formPesan}
                  onChange={(e) => setFormPesan(e.target.value)}
                />
              </div>
              <div className="cl-grid-3">
                <div className="field">
                  <label>File</label>
                  <input
                    type="number"
                    min={0}
                    className="admin-input"
                    value={formFiles}
                    onChange={(e) => setFormFiles(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="field">
                  <label>+Tambah</label>
                  <input
                    type="number"
                    min={0}
                    className="admin-input"
                    value={formTambah}
                    onChange={(e) => setFormTambah(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="field">
                  <label>-Kurang</label>
                  <input
                    type="number"
                    min={0}
                    className="admin-input"
                    value={formKurang}
                    onChange={(e) => setFormKurang(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
            </details>

            <div className="form-actions-row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-white"
                onClick={() => setFormOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-red"
                disabled={saving}
                onClick={() => void simpanForm()}
              >
                {saving ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" /> Simpan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
