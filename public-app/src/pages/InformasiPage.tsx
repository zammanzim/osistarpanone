import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buatInformasiPublik,
  getInformasiPublikList,
  hapusInformasiPublik,
  updateInformasiPublik,
  type InfoKategori,
  type InformasiPublikPayload,
  type InformasiPublikRow,
} from "@/api/komunitas";
import { useAuth } from "@/contexts/AuthContext";
import { getFoto, hapusMediaR2, uploadMediaR2 } from "@/lib/r2";

const PER_PAGE = 12;

const NAMA_KAT: Record<InfoKategori, { cls: string; icon: string; label: string }> = {
  pengumuman: { cls: "k-pengumuman", icon: "fa-bullhorn", label: "Pengumuman" },
  libur: { cls: "k-libur", icon: "fa-umbrella-beach", label: "Libur" },
  acara: { cls: "k-acara", icon: "fa-calendar-day", label: "Acara" },
  penting: { cls: "k-penting", icon: "fa-triangle-exclamation", label: "Penting" },
};

function getKatInfo(kat: string | undefined) {
  const k = String(kat || "pengumuman").toLowerCase() as InfoKategori;
  return NAMA_KAT[k] || NAMA_KAT.pengumuman;
}

function fmtTglId(iso: string | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "";
  }
}

function slugify(s: string): string {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

function kunciShare(x: InformasiPublikRow): string {
  const s = String(x.slug || "").trim();
  return s || String(x.id);
}

function urlLampiran(link: string | null | undefined): string {
  const l = String(link || "").trim();
  if (!l) return "";
  if (/^https?:\/\//i.test(l)) return l;
  return getFoto(l);
}

function namaFileLampiran(link: string | null | undefined, label: string | null | undefined): string {
  if (label && label.trim()) return label.trim();
  const l = String(link || "");
  const pot = l.split("?")[0].split("#")[0].split("/").pop() || "lampiran.pdf";
  try {
    return decodeURIComponent(pot);
  } catch {
    return pot;
  }
}

function blankForm(): InformasiPublikPayload {
  return {
    judul: "",
    kategori: "pengumuman",
    ringkasan: "",
    isi: "",
    tanggal_mulai: "",
    tanggal_selesai: "",
    waktu: "",
    lokasi: "",
    sasaran: "",
    link_lampiran: "",
    label_lampiran: "",
    is_pinned: false,
    slug: "",
  };
}

export default function InformasiPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isOsis, isSuper, bisa } = useAuth();
  const queryClient = useQueryClient();

  const bisaKelola = isOsis && (isSuper || bisa("informasi"));
  const fokusKunci = (searchParams.get("id") || "").trim();

  const [cari, setCari] = React.useState("");
  const [kategori, setKategori] = React.useState<"semua" | InfoKategori>("semua");
  const [urut, setUrut] = React.useState<"baru" | "lama">("baru");
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [expandedMap, setExpandedMap] = React.useState<Record<number, boolean>>({});

  // Inline create/edit state
  const [editingId, setEditingId] = React.useState<number | "baru" | null>(null);
  const [form, setForm] = React.useState<InformasiPublikPayload>(blankForm);
  const [slugAuto, setSlugAuto] = React.useState(true);
  const [pendingPdf, setPendingPdf] = React.useState<File | null>(null);
  const [lampiranHapus, setLampiranHapus] = React.useState(false);
  const [lampiranAwal, setLampiranAwal] = React.useState({ link: "", label: "" });
  const [saving, setSaving] = React.useState(false);

  const pdfInputRef = React.useRef<HTMLInputElement>(null);
  const editCardRef = React.useRef<HTMLElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery<InformasiPublikRow[]>({
    queryKey: ["informasi_publik"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getInformasiPublikList(PER_PAGE, Number(pageParam)),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < PER_PAGE) return undefined;
      return allPages.reduce((sum, p) => sum + p.length, 0);
    },
    staleTime: 2 * 60_000,
  });

  const allItems = React.useMemo(() => {
    const seen = new Set<number>();
    const out: InformasiPublikRow[] = [];
    for (const page of query.data?.pages || []) {
      for (const row of page) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          out.push(row);
        }
      }
    }
    return out;
  }, [query.data]);

  // Infinite scroll sentinel
  React.useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !query.hasNextPage || query.isFetchingNextPage || editingId !== null || fokusKunci) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((en) => en.isIntersecting)) {
          void query.fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [query.hasNextPage, query.isFetchingNextPage, query.fetchNextPage, editingId, fokusKunci]);

  // Escape cancels edit
  React.useEffect(() => {
    if (editingId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") batalEdit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editingId]);

  const cariByKunci = React.useCallback(
    (k: string): InformasiPublikRow | null => {
      if (!k) return null;
      if (/^\d+$/.test(k)) {
        const byId = allItems.find((x) => String(x.id) === k);
        if (byId) return byId;
      }
      return (
        allItems.find((x) => String(x.slug || "").toLowerCase() === k.toLowerCase()) || null
      );
    },
    [allItems],
  );

  const fokusItem = fokusKunci ? cariByKunci(fokusKunci) : null;

  const filteredSorted = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    const list = allItems.filter((x) => {
      if (kategori !== "semua" && String(x.kategori) !== kategori) return false;
      if (!q) return true;
      const gab = [x.judul, x.ringkasan, x.isi, x.lokasi, x.sasaran]
        .map((v) => String(v || ""))
        .join(" ")
        .toLowerCase();
      return gab.includes(q);
    });
    list.sort((a, b) => {
      const ta = new Date(a.created_at || 0).getTime() || 0;
      const tb = new Date(b.created_at || 0).getTime() || 0;
      return urut === "lama" ? ta - tb : tb - ta;
    });
    if (urut === "baru") {
      list.sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)));
    }
    return list;
  }, [allItems, kategori, cari, urut]);

  const pinnedItems = React.useMemo(
    () => allItems.filter((x) => Boolean(x.is_pinned)).slice(0, 8),
    [allItems],
  );

  const dayGroups = React.useMemo(() => {
    const out: Array<{ key: string; label: string; items: InformasiPublikRow[] }> = [];
    let lastKey = "";
    let cur: { key: string; label: string; items: InformasiPublikRow[] } | null = null;
    for (const x of filteredSorted) {
      let k = "lain";
      try {
        const d = new Date(x.created_at);
        if (!Number.isNaN(d.getTime())) {
          k = d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
        }
      } catch {
        k = "lain";
      }
      if (k !== lastKey) {
        lastKey = k;
        let label = "Tanggal tidak diketahui";
        if (k !== "lain") {
          try {
            label = new Date(`${k}T12:00:00+07:00`).toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Jakarta",
            });
          } catch {
            label = k;
          }
        }
        cur = { key: k, label, items: [] };
        out.push(cur);
      }
      cur?.items.push(x);
    }
    return out;
  }, [filteredSorted]);

  const activeFilterCount = (kategori !== "semua" ? 1 : 0) + (urut !== "baru" ? 1 : 0);
  const liburN = allItems.filter((x) => x.kategori === "libur").length;
  const acaraN = allItems.filter((x) => x.kategori === "acara").length;

  const urlShare = (k: string) =>
    `${window.location.origin}/informasi?id=${encodeURIComponent(k)}`;

  const handleSalinLink = async (k: string) => {
    const u = urlShare(k);
    try {
      await navigator.clipboard.writeText(u);
      toast.success("Link info berhasil disalin!");
    } catch {
      window.prompt("Salin link ini secara manual:", u);
    }
  };

  const handleBagiWA = (x: InformasiPublikRow) => {
    let teks = `*INFO TARPAN ONE*\n\n*${x.judul || ""}*\n`;
    if (x.ringkasan) teks += `\n${x.ringkasan}\n`;
    if (x.tanggal_mulai) {
      teks += `\nJadwal: ${x.tanggal_mulai}${x.tanggal_selesai ? ` s/d ${x.tanggal_selesai}` : ""}`;
    }
    if (x.lokasi) teks += `\nTempat: ${x.lokasi}`;
    teks += `\n\nSelengkapnya: ${urlShare(kunciShare(x))}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(teks)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const bukaForm = (item?: InformasiPublikRow) => {
    if (!bisaKelola) {
      toast.error("Khusus pengurus OSIS (hak informasi)");
      return;
    }
    if (!item) {
      if (fokusKunci) setSearchParams({});
      setEditingId("baru");
      setForm(blankForm());
      setSlugAuto(true);
      setPendingPdf(null);
      setLampiranHapus(false);
      setLampiranAwal({ link: "", label: "" });
    } else {
      setEditingId(item.id);
      setForm({
        judul: item.judul || "",
        kategori: String(item.kategori || "pengumuman"),
        ringkasan: item.ringkasan || "",
        isi: item.isi || "",
        tanggal_mulai: item.tanggal_mulai || "",
        tanggal_selesai: item.tanggal_selesai || "",
        waktu: item.waktu || "",
        lokasi: item.lokasi || "",
        sasaran: item.sasaran || "",
        link_lampiran: item.link_lampiran || "",
        label_lampiran: item.label_lampiran || "",
        is_pinned: Boolean(item.is_pinned),
        slug: item.slug || "",
      });
      setSlugAuto(!item.slug);
      setPendingPdf(null);
      setLampiranHapus(false);
      setLampiranAwal({
        link: item.link_lampiran || "",
        label: item.label_lampiran || "",
      });
    }
    window.setTimeout(() => {
      editCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const batalEdit = () => {
    setEditingId(null);
    setPendingPdf(null);
    setLampiranHapus(false);
    setSaving(false);
  };

  const handlePickPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) {
      toast.error("File harus PDF");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error("PDF maksimal 10MB");
      return;
    }
    setPendingPdf(f);
    setLampiranHapus(false);
    toast.success("PDF siap dilampirkan — klik Simpan biar kesimpan.");
  };

  const handleSimpanEdit = async () => {
    if (!bisaKelola || !user?.id || editingId === null) return;
    const judul = form.judul.replace(/\s*\n\s*/g, " ").trim();
    if (!judul) {
      toast.error("Judul wajib diisi");
      return;
    }
    const payload: InformasiPublikPayload = {
      judul: judul.slice(0, 150),
      kategori: form.kategori || "pengumuman",
      slug: form.slug.trim(),
      ringkasan: form.ringkasan.replace(/\s*\n\s*/g, " ").trim().slice(0, 300),
      isi: form.isi.trim(),
      tanggal_mulai: form.tanggal_mulai.trim(),
      tanggal_selesai: form.tanggal_selesai.trim(),
      waktu: form.waktu.trim(),
      lokasi: form.lokasi.trim(),
      sasaran: form.sasaran.trim(),
      link_lampiran: lampiranHapus ? "" : lampiranAwal.link,
      label_lampiran: lampiranHapus ? "" : lampiranAwal.label,
      is_pinned: Boolean(form.is_pinned),
    };

    setSaving(true);
    try {
      if (pendingPdf) {
        const aman =
          pendingPdf.name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+/, "") || "lampiran.pdf";
        const key = `informasi/${Date.now()}-${aman}`;
        await uploadMediaR2(pendingPdf, key);
        payload.link_lampiran = key;
        payload.label_lampiran = pendingPdf.name;
      }
      if (editingId === "baru") {
        await buatInformasiPublik(user.id, payload);
        toast.success("Info baru berhasil diterbitkan!");
      } else {
        await updateInformasiPublik(user.id, editingId, payload);
        toast.success("Info berhasil diperbarui!");
      }
      if (
        lampiranAwal.link &&
        lampiranAwal.link !== payload.link_lampiran &&
        !/^https?:\/\//i.test(lampiranAwal.link)
      ) {
        void hapusMediaR2(lampiranAwal.link).catch(() => {});
      }
      batalEdit();
      await queryClient.invalidateQueries({ queryKey: ["informasi_publik"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan");
      setSaving(false);
    }
  };

  const handleHapus = async (item: InformasiPublikRow) => {
    if (!bisaKelola || !user?.id) return;
    if (!window.confirm("Hapus info ini?")) return;
    try {
      await hapusInformasiPublik(user.id, item.id);
      if (item.link_lampiran && !/^https?:\/\//i.test(item.link_lampiran)) {
        void hapusMediaR2(item.link_lampiran).catch(() => {});
      }
      toast.success("Info berhasil dihapus");
      if (fokusKunci) setSearchParams({});
      await queryClient.invalidateQueries({ queryKey: ["informasi_publik"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus");
    }
  };

  const renderEditCard = (isBaru: boolean) => (
    <article
      className="infv-card editing"
      id="infvCard_edit"
      ref={editCardRef}
      key={isBaru ? "edit-baru" : `edit-${editingId}`}
    >
      <div className="infv-head">
        <div className="infv-badges">
          {(["pengumuman", "libur", "acara", "penting"] as InfoKategori[]).map((k) => {
            const m = NAMA_KAT[k];
            const active = form.kategori === k;
            return (
              <button
                key={k}
                type="button"
                className={`infv-badge ${m.cls}${active ? "" : " off"}`}
                title={`Jadikan ${m.label}`}
                onClick={() => setForm((f) => ({ ...f, kategori: k }))}
              >
                {m.label}
              </button>
            );
          })}
          <button
            type="button"
            className={`infv-pin${form.is_pinned ? "" : " off"}`}
            title="Sematkan / lepas pin"
            onClick={() => setForm((f) => ({ ...f, is_pinned: !f.is_pinned }))}
          >
            <i className="fa-solid fa-thumbtack" />{" "}
            {form.is_pinned ? "Disematkan" : "Sematkan?"}
          </button>
        </div>
      </div>

      <input
        type="text"
        className="admin-input"
        style={{ fontWeight: 900, fontSize: "1.1rem" }}
        placeholder="Tulis judul info…"
        maxLength={150}
        value={form.judul}
        onChange={(e) => {
          const val = e.target.value;
          setForm((f) => ({ ...f, judul: val, slug: slugAuto ? slugify(val) : f.slug }));
        }}
      />

      <input
        type="text"
        className="admin-input"
        placeholder="Tulis ringkasan 1–2 kalimat…"
        maxLength={300}
        value={form.ringkasan}
        onChange={(e) => setForm((f) => ({ ...f, ringkasan: e.target.value }))}
      />

      <div className="infv-meta">
        <div className="infv-meta-item">
          <span className="infv-meta-ico">
            <i className="fa-regular fa-calendar-check" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <small>Jadwal mulai</small>
            <input
              type="text"
              className="admin-input"
              style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
              placeholder="cth: 18 Feb 2026"
              value={form.tanggal_mulai}
              onChange={(e) => setForm((f) => ({ ...f, tanggal_mulai: e.target.value }))}
            />
          </div>
        </div>
        <div className="infv-meta-item">
          <span className="infv-meta-ico">
            <i className="fa-regular fa-calendar-check" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <small>Jadwal selesai</small>
            <input
              type="text"
              className="admin-input"
              style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
              placeholder="opsional"
              value={form.tanggal_selesai}
              onChange={(e) => setForm((f) => ({ ...f, tanggal_selesai: e.target.value }))}
            />
          </div>
        </div>
        <div className="infv-meta-item">
          <span className="infv-meta-ico">
            <i className="fa-regular fa-clock" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <small>Waktu</small>
            <input
              type="text"
              className="admin-input"
              style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
              placeholder="cth: 08.00 WIB"
              value={form.waktu}
              onChange={(e) => setForm((f) => ({ ...f, waktu: e.target.value }))}
            />
          </div>
        </div>
        <div className="infv-meta-item">
          <span className="infv-meta-ico">
            <i className="fa-solid fa-location-dot" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <small>Tempat</small>
            <input
              type="text"
              className="admin-input"
              style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
              placeholder="cth: Lapangan utama"
              value={form.lokasi}
              onChange={(e) => setForm((f) => ({ ...f, lokasi: e.target.value }))}
            />
          </div>
        </div>
        <div className="infv-meta-item">
          <span className="infv-meta-ico">
            <i className="fa-solid fa-users" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <small>Untuk</small>
            <input
              type="text"
              className="admin-input"
              style={{ padding: "4px 8px", fontSize: "0.82rem", marginTop: 2 }}
              placeholder="cth: Seluruh siswa"
              value={form.sasaran}
              onChange={(e) => setForm((f) => ({ ...f, sasaran: e.target.value }))}
            />
          </div>
        </div>
      </div>

      <textarea
        className="admin-input admin-textarea"
        rows={5}
        placeholder="Tulis isi lengkap…"
        value={form.isi}
        onChange={(e) => setForm((f) => ({ ...f, isi: e.target.value }))}
      />

      <div>
        <label className="infv-flabel">Lampiran PDF</label>
        <div id="infvLampBox">
          {pendingPdf ? (
            <div className="infv-lampchip">
              <i className="fa-solid fa-file-pdf" />
              <b>{pendingPdf.name}</b>
              <small>
                baru &bull; {Math.max(1, Math.round(pendingPdf.size / 1024))} KB &bull; belum
                disimpan
              </small>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => pdfInputRef.current?.click()}
              >
                <i className="fa-solid fa-repeat" /> Ganti
              </button>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => {
                  setPendingPdf(null);
                  setLampiranHapus(true);
                }}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          ) : !lampiranHapus && lampiranAwal.link ? (
            <div className="infv-lampchip">
              <i className="fa-solid fa-file-pdf" />
              <b>{namaFileLampiran(lampiranAwal.link, lampiranAwal.label)}</b>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => pdfInputRef.current?.click()}
              >
                <i className="fa-solid fa-repeat" /> Ganti
              </button>
              <button
                type="button"
                className="btn btn-white btn-sm"
                onClick={() => setLampiranHapus(true)}
              >
                <i className="fa-solid fa-trash" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="infv-lampdrop"
              onClick={() => pdfInputRef.current?.click()}
            >
              <i className="fa-solid fa-cloud-arrow-up" />
              <b>Upload PDF</b>
              <small>maks 10MB</small>
            </button>
          )}
        </div>
      </div>

      <div className="infv-slugrow">
        <span>?id=</span>
        <input
          id="eSlug"
          maxLength={80}
          placeholder="acara_rapat_sekolah — kosong = otomatis"
          value={form.slug}
          onChange={(e) => {
            const v = e.target.value;
            setSlugAuto(!v);
            setForm((f) => ({ ...f, slug: v }));
          }}
        />
      </div>

      <div className="infv-foot">
        <span className="infv-oleh">
          <i className="fa-solid fa-pen" />
          <span>
            <small>Mode ubah</small>
            <b>Langsung ketik di kartu</b>
          </span>
        </span>
        <div className="infv-aksi">
          <button type="button" className="btn btn-white btn-sm" onClick={batalEdit}>
            <i className="fa-solid fa-xmark" /> Batal
          </button>
          <button
            type="button"
            className="btn btn-red btn-sm"
            disabled={saving}
            onClick={() => void handleSimpanEdit()}
          >
            {saving ? (
              <>
                <i className="fa-solid fa-spinner fa-spin" /> Menyimpan...
              </>
            ) : (
              <>
                <i className="fa-solid fa-check" /> {isBaru ? "Terbitkan" : "Simpan"}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );

  const renderCard = (x: InformasiPublikRow, fokus: boolean) => {
    const kat = getKatInfo(x.kategori);
    const isi = String(x.isi || "");
    const panjang = isi.length > 260;
    const isExpanded = Boolean(expandedMap[x.id]);
    const lipat = panjang && !fokus && !isExpanded;
    const tgl = fmtTglId(x.created_at);
    const kunci = kunciShare(x);
    const hasMeta = Boolean(x.tanggal_mulai || x.waktu || x.lokasi || x.sasaran);

    return (
      <article
        key={x.id}
        className={`infv-card${x.is_pinned ? " pin" : ""}${fokus ? " fokus" : ""}`}
        id={`infvCard_${x.id}`}
      >
        <div className="infv-head">
          <div className="infv-badges">
            <span className={`infv-badge ${kat.cls}`}>
              <i className={`fa-solid ${kat.icon}`} /> {kat.label}
            </span>
            {x.is_pinned && (
              <span className="infv-pin">
                <i className="fa-solid fa-thumbtack" /> Disematkan
              </span>
            )}
          </div>
          {tgl && (
            <span className="infv-tgl">
              <i className="fa-regular fa-calendar" /> {tgl}
            </span>
          )}
        </div>

        <h3 className="infv-judul">{x.judul || "Tanpa judul"}</h3>
        {x.ringkasan ? <p className="infv-ringkas">{x.ringkasan}</p> : null}

        {hasMeta && (
          <div className="infv-meta">
            {x.tanggal_mulai && (
              <div className="infv-meta-item">
                <span className="infv-meta-ico">
                  <i className="fa-regular fa-calendar-check" />
                </span>
                <div>
                  <small>Jadwal</small>
                  <b>
                    {x.tanggal_mulai}
                    {x.tanggal_selesai ? ` – ${x.tanggal_selesai}` : ""}
                  </b>
                </div>
              </div>
            )}
            {x.waktu && (
              <div className="infv-meta-item">
                <span className="infv-meta-ico">
                  <i className="fa-regular fa-clock" />
                </span>
                <div>
                  <small>Waktu</small>
                  <b>{x.waktu}</b>
                </div>
              </div>
            )}
            {x.lokasi && (
              <div className="infv-meta-item">
                <span className="infv-meta-ico">
                  <i className="fa-solid fa-location-dot" />
                </span>
                <div>
                  <small>Tempat</small>
                  <b>{x.lokasi}</b>
                </div>
              </div>
            )}
            {x.sasaran && (
              <div className="infv-meta-item">
                <span className="infv-meta-ico">
                  <i className="fa-solid fa-users" />
                </span>
                <div>
                  <small>Untuk</small>
                  <b>{x.sasaran}</b>
                </div>
              </div>
            )}
          </div>
        )}

        {isi && (
          <>
            <div className={`infv-isi${lipat ? " lipat" : ""}`}>
              <p style={{ whiteSpace: "pre-line" }}>{isi}</p>
            </div>
            {panjang && !fokus && (
              <button
                type="button"
                className="infv-baca"
                onClick={() => setExpandedMap((m) => ({ ...m, [x.id]: !m[x.id] }))}
              >
                <i className={`fa-solid ${isExpanded ? "fa-angle-up" : "fa-angle-down"}`} />{" "}
                {isExpanded ? "Tutup" : "Baca selengkapnya"}
              </button>
            )}
          </>
        )}

        {x.link_lampiran && (
          <div>
            <a
              className="btn btn-white btn-sm"
              href={urlLampiran(x.link_lampiran)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <i className="fa-solid fa-file-pdf" />{" "}
              {namaFileLampiran(x.link_lampiran, x.label_lampiran)}
            </a>
          </div>
        )}

        <div className="infv-foot">
          <span className="infv-oleh">
            <i className="fa-solid fa-user-shield" />
            <span>
              <small>Diterbitkan oleh</small>
              <b>{x.pengunggah || "OSIS TARPAN ONE"}</b>
            </span>
          </span>

          <div className="infv-aksi">
            <button
              type="button"
              className="btn btn-white btn-sm"
              title="Salin link"
              onClick={() => void handleSalinLink(kunci)}
            >
              <i className="fa-solid fa-link" /> Salin
            </button>
            <button
              type="button"
              className="btn btn-white btn-sm"
              title="Bagikan WA"
              onClick={() => handleBagiWA(x)}
            >
              <i className="fa-brands fa-whatsapp" /> WA
            </button>
            {bisaKelola && (
              <>
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => bukaForm(x)}
                >
                  <i className="fa-solid fa-pen" /> Ubah
                </button>
                <button
                  type="button"
                  className="btn btn-white btn-sm"
                  onClick={() => void handleHapus(x)}
                >
                  <i className="fa-solid fa-trash" /> Hapus
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="view active" data-view="informasi">
      <div className="wrap infv-wrap">
        {/* Sticky Search & Filter Bar (sembunyi di mode fokus ?id=) */}
        {!fokusItem && (
          <div className={`osis-top-search${panelOpen ? " is-open" : ""}`} id="infvToolbar">
            <div className="osis-sb-bar">
              <div className="osis-sb-row">
                <i className="fa-solid fa-magnifying-glass osis-sb-ico" aria-hidden="true" />
                <input
                  type="search"
                  className="osis-sb-input"
                  id="infvCari"
                  placeholder="Cari libur, lomba, ujian…"
                  autoComplete="off"
                  aria-label="Cari informasi sekolah"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                />
                {cari && (
                  <button
                    type="button"
                    className="osis-sb-clear"
                    aria-label="Hapus pencarian"
                    onClick={() => setCari("")}
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                )}
                <span className="osis-sb-divider" aria-hidden="true" />
                <button
                  type="button"
                  className="osis-sb-filter-btn"
                  aria-expanded={panelOpen}
                  aria-controls="infvFilterPanel"
                  onClick={() => setPanelOpen((v) => !v)}
                >
                  <i className="fa-solid fa-sliders" />
                  <span>Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="osis-sb-badge">{activeFilterCount}</span>
                  )}
                  <i className="fa-solid fa-chevron-down osis-sb-chev" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="osis-sb-panel" id="infvFilterPanel">
              <div className="osis-sb-panel-head">
                <span className="osis-sb-panel-title">
                  <i className="fa-solid fa-sliders" /> Filter Informasi
                </span>
                <div className="osis-sb-panel-acts">
                  <button
                    type="button"
                    className="btn btn-sm btn-white"
                    onClick={() => {
                      setKategori("semua");
                      setUrut("baru");
                    }}
                  >
                    <i className="fa-solid fa-rotate-left" /> Reset
                  </button>
                  <button
                    type="button"
                    className="osis-sb-close"
                    aria-label="Tutup panel filter"
                    onClick={() => setPanelOpen(false)}
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              </div>

              <div className="osis-sb-fields">
                <div className="osis-sb-field grow full-sm">
                  <label>Kategori</label>
                  <div className="infv-chips" id="infvChips">
                    <button
                      type="button"
                      className={kategori === "semua" ? "on" : ""}
                      onClick={() => setKategori("semua")}
                    >
                      <i className="fa-solid fa-layer-group" /> Semua
                    </button>
                    {(["pengumuman", "libur", "acara", "penting"] as InfoKategori[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={kategori === k ? "on" : ""}
                        onClick={() => setKategori(k)}
                      >
                        <i className={`fa-solid ${NAMA_KAT[k].icon}`} /> {NAMA_KAT[k].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="osis-sb-field grow">
                  <label htmlFor="infvUrut">Urutkan</label>
                  <select
                    className="infv-urut"
                    id="infvUrut"
                    aria-label="Urutan tampil"
                    value={urut}
                    onChange={(e) => setUrut(e.target.value === "lama" ? "lama" : "baru")}
                  >
                    <option value="baru">Terbaru dulu</option>
                    <option value="lama">Terlama dulu</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="sec-head">
          <div>
            <div className="sec-tag">Info Sekolah</div>
            <h2 className="sec-title">
              Papan <span className="red">Informasi</span>
            </h2>
            <p className="sec-sub">
              Pengumuman resmi, jadwal libur, dan agenda acara — bisa dibaca tanpa login.
            </p>
          </div>
          {bisaKelola && (
            <button
              type="button"
              className="btn btn-red"
              id="btnInfvTambah"
              onClick={() => bukaForm()}
            >
              <i className="fa-solid fa-plus" /> Tulis Info
            </button>
          )}
        </div>

        <div className="infv-hero">
          <span className="infv-hero-tag">
            <i className="fa-solid fa-bolt" /> Info Resmi Sekolah/Tentang Osis
          </span>
          <h2>Apa yang lagi terjadi di Tarpan?</h2>
          <p>
            Cek jadwal libur, pengumuman penting, dan acara terkini di sini. Info yang disematkan
            jangan sampai kelewat!
          </p>
          <div className="infv-hero-meta">
            <span className="infv-count">
              <b id="infvHitung">{fokusItem ? 1 : filteredSorted.length}</b>&nbsp;
              <span id="infvSubHitung">
                {fokusItem
                  ? "info terpilih"
                  : `${filteredSorted.length === allItems.length ? "info" : `dari ${allItems.length} info`} • ${liburN} libur • ${acaraN} acara`}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-white btn-sm"
              onClick={() => void query.refetch()}
            >
              <i className="fa-solid fa-rotate" /> Refresh
            </button>
          </div>
        </div>

        {/* Disematkan Spotlight Carousel */}
        {!fokusItem && pinnedItems.length > 0 && (
          <div className="infv-sorotan-wrap" id="infvSorotanWrap">
            <div className="infv-sorotan-head">
              <i className="fa-solid fa-thumbtack" /> Disematkan — jangan kelewat
            </div>
            <div className="infv-sorotan" id="infvSorotan">
              {pinnedItems.map((x) => {
                const k = getKatInfo(x.kategori);
                return (
                  <button
                    key={x.id}
                    type="button"
                    className="infv-spot"
                    onClick={() => setSearchParams({ id: kunciShare(x) })}
                  >
                    <span className={`infv-badge ${k.cls}`}>
                      <i className={`fa-solid ${k.icon}`} /> {k.label}
                    </span>
                    <b>{x.judul}</b>
                    <small>{String(x.ringkasan || x.isi || "").slice(0, 90)}…</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Daftar Info */}
        <div className="infv-list" id="infvList">
          {query.isLoading && allItems.length === 0 ? (
            <div className="infv-card">
              <div className="loading-block">
                <div className="spinner" />
                Memuat papan informasi...
              </div>
            </div>
          ) : fokusItem ? (
            <>
              <div className="infv-fokusbar">
                <Link className="btn btn-white btn-sm" to="/informasi">
                  <i className="fa-solid fa-arrow-left" /> Semua info
                </Link>
                <span>
                  <i className="fa-solid fa-eye" /> Fokus 1 info
                </span>
              </div>
              {editingId === fokusItem.id ? renderEditCard(false) : renderCard(fokusItem, true)}
            </>
          ) : (
            <>
              {editingId === "baru" && renderEditCard(true)}

              {filteredSorted.length === 0 && editingId !== "baru" ? (
                <div className="infv-card">
                  <div className="pesan-empty" style={{ textAlign: "center", padding: "28px 14px" }}>
                    <i
                      className="fa-solid fa-magnifying-glass"
                      style={{
                        fontSize: "1.8rem",
                        color: "var(--gray)",
                        display: "block",
                        marginBottom: 8,
                      }}
                    />
                    <b>Belum ada info yang cocok.</b>
                    <p style={{ fontSize: "0.82rem", color: "var(--gray)", margin: "4px 0 0" }}>
                      Ganti kata kunci atau kategori di atas.
                    </p>
                  </div>
                </div>
              ) : (
                dayGroups.map((g) => (
                  <React.Fragment key={g.key}>
                    <div className="infv-daysep">
                      <span>
                        <i className="fa-solid fa-calendar-day" /> {g.label}
                      </span>
                    </div>
                    {g.items.map((x) =>
                      editingId === x.id ? renderEditCard(false) : renderCard(x, false),
                    )}
                  </React.Fragment>
                ))
              )}

              {allItems.length > 0 && editingId === null && (
                <>
                  <div style={{ textAlign: "center", padding: "12px 4px" }}>
                    {query.hasNextPage ? (
                      <button
                        type="button"
                        className="btn btn-white btn-sm"
                        disabled={query.isFetchingNextPage}
                        onClick={() => void query.fetchNextPage()}
                      >
                        {query.isFetchingNextPage ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin" /> Memuat...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-angles-down" /> Muat lagi
                          </>
                        )}
                      </button>
                    ) : (
                      <small style={{ color: "var(--gray)", fontWeight: 700 }}>
                        — Udah paling bawah —
                      </small>
                    )}
                  </div>
                  <div ref={sentinelRef} id="infvSentinel" style={{ height: 8 }} />
                </>
              )}
            </>
          )}
        </div>
      </div>

      <input
        ref={pdfInputRef}
        type="file"
        id="infvPdfInput"
        accept="application/pdf,.pdf"
        style={{ display: "none" }}
        onChange={handlePickPdf}
      />
    </section>
  );
}
