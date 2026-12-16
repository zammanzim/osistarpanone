import * as React from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  balasAspirasiOsis,
  cekStatusAspirasi,
  editAspirasiOsis,
  editAspirasiSendiri,
  getAspirasi,
  getBatasAspirasi,
  hapusAspirasiOsis,
  hapusAspirasiSendiri,
  kirimAspirasi,
  type AspirasiRow,
} from "@/api/komunitas";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteEdit } from "@/contexts/SiteEditContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import { getDeviceId } from "@/lib/supabase";

const PER_PAGE = 15;

function fmtWaktuShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default function AspirasiPage() {
  const { user, isOsis, isSuper, bisa, butuh } = useAuth();
  const { editMode } = useSiteEdit();
  const queryClient = useQueryClient();

  const [nama, setNama] = React.useState("");
  const [kelas, setKelas] = React.useState("");
  const [isi, setIsi] = React.useState("");
  const [isPrivate, setIsPrivate] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [searchQ, setSearchQ] = React.useState("");
  const [filter, setFilter] = React.useState<"semua" | "dibalas" | "private">("semua");

  // Inline reply state
  const [replyOpenId, setReplyOpenId] = React.useState<number | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [replySaving, setReplySaving] = React.useState(false);

  const formCardRef = React.useRef<HTMLDivElement>(null);
  const listTopRef = React.useRef<HTMLDivElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  const statusQuery = useQuery<"BUKA" | "TUTUP">({
    queryKey: ["pengaturan_status_aspirasi"],
    queryFn: cekStatusAspirasi,
    staleTime: 60_000,
  });

  const batasQuery = useQuery<number>({
    queryKey: ["pengaturan_batas_aspirasi"],
    queryFn: getBatasAspirasi,
    staleTime: 60_000,
  });

  const listQuery = useInfiniteQuery<AspirasiRow[]>({
    queryKey: ["aspirasi"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getAspirasi(PER_PAGE, Number(pageParam)),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < PER_PAGE) return undefined;
      return allPages.reduce((sum, p) => sum + p.length, 0);
    },
    staleTime: 60_000,
  });

  const status = statusQuery.data || "BUKA";
  const isTutup = status === "TUTUP";
  const batasHarian = batasQuery.data ?? 1;

  // Reset filter private jika logout dari OSIS
  React.useEffect(() => {
    if (!isOsis && filter === "private") setFilter("semua");
  }, [isOsis, filter]);

  // Infinite scroll sentinel
  React.useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !listQuery.hasNextPage || listQuery.isFetchingNextPage) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((en) => en.isIntersecting)) {
          void listQuery.fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [listQuery.hasNextPage, listQuery.isFetchingNextPage, listQuery.fetchNextPage]);

  const allItems = React.useMemo(() => {
    const seen = new Set<number>();
    const out: AspirasiRow[] = [];
    for (const page of listQuery.data?.pages || []) {
      for (const row of page) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          out.push(row);
        }
      }
    }
    return out;
  }, [listQuery.data]);

  const visibleItems = React.useMemo(
    () => (isOsis ? allItems : allItems.filter((p) => !p.is_private)),
    [allItems, isOsis],
  );

  const filteredItems = React.useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return visibleItems.filter((p) => {
      if (filter === "dibalas" && !String(p.balasan || "").trim()) return false;
      if (filter === "private" && !p.is_private) return false;
      if (
        q &&
        ![p.isi, p.nama, p.kelas, p.balasan].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(q),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [visibleItems, filter, searchQ]);

  const groups = React.useMemo(() => {
    const out: Array<{ key: string; display: string; items: AspirasiRow[] }> = [];
    let curKey = "";
    let curGroup: { key: string; display: string; items: AspirasiRow[] } | null = null;
    for (const p of filteredItems) {
      const d = new Date(p.created_at);
      const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
      if (key !== curKey) {
        curKey = key;
        const display = d.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jakarta",
        });
        curGroup = { key, display, items: [] };
        out.push(curGroup);
      }
      curGroup?.items.push(p);
    }
    return out;
  }, [filteredItems]);

  const hasFilter = Boolean(searchQ.trim() || filter !== "semua");
  const deviceId = getDeviceId();
  const canBalasGlobal = isOsis && (isSuper || bisa("aspirasi"));
  const canKelolaOsis = isOsis && editMode && bisa("aspirasi");

  const batalEdit = () => {
    setEditingId(null);
    setNama("");
    setKelas("");
    setIsi("");
    setIsPrivate(false);
  };

  const mulaiEdit = (item: AspirasiRow) => {
    if (isTutup) {
      toast.error("Maaf, kotak aspirasi sedang ditutup sementara.");
      return;
    }
    setEditingId(item.id);
    setNama(item.nama || "");
    setKelas(item.kelas || "");
    setIsi(item.isi || "");
    setIsPrivate(Boolean(item.is_private));
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSubmit = async () => {
    if (isTutup) return;
    const trimmedIsi = isi.trim();
    if (!trimmedIsi) {
      toast.error(
        editingId
          ? "Isi aspirasi jangan dikosongkan!"
          : "Unek-uneknya diisi dulu yaa, jangan dikosongkan!",
      );
      return;
    }
    const finalNama = nama.trim() || "Anonim";
    const finalKelas = kelas.trim() || "-";
    setSubmitting(true);
    try {
      if (editingId) {
        if (isOsis && user?.id) {
          if (!butuh("aspirasi")) return;
          await editAspirasiOsis(user.id, editingId, finalNama, finalKelas, trimmedIsi);
        } else {
          await editAspirasiSendiri(editingId, finalNama, finalKelas, trimmedIsi);
        }
        toast.success("Aspirasi berhasil diubah");
        batalEdit();
        await queryClient.invalidateQueries({ queryKey: ["aspirasi"] });
        listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        await kirimAspirasi(finalNama, finalKelas, trimmedIsi, isPrivate);
        toast.success(
          isPrivate
            ? "Terkirim sebagai private (hanya OSIS bisa lihat)."
            : "Terima kasih! Aspirasimu sudah terkirim.",
        );
        void aktivitasCatat("kirim_aspirasi", "Aspirasi", trimmedIsi.slice(0, 80), user);
        setNama("");
        setKelas("");
        setIsi("");
        setIsPrivate(false);
        await queryClient.invalidateQueries({ queryKey: ["aspirasi"] });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ERR_TUTUP") {
        void queryClient.invalidateQueries({ queryKey: ["pengaturan_status_aspirasi"] });
        toast.error("Maaf, kotak aspirasi sedang ditutup sementara oleh pengurus OSIS.");
      } else if (msg === "ERR_LIMIT") {
        const lbl = batasHarian > 1 ? `${batasHarian}x/hari` : "1x/hari";
        toast.error(
          `Hanya bisa masukin ${lbl}, dateng besok lagi yaa. Kalo mau ganti tinggal hapus aja pesanmu.`,
        );
      } else if (msg === "ERR_EXPIRED") {
        toast.error("Pesan udah lebih dari 1 jam, udah ga bisa diubah.");
        batalEdit();
        await queryClient.invalidateQueries({ queryKey: ["aspirasi"] });
      } else if (msg === "ERR_FORBIDDEN") {
        toast.error("Ini bukan pesan kamu!");
      } else if (msg === "ERR_NO_AUTH") {
        toast.error("Cuma OSIS yang bisa ubah pesan ini.");
      } else {
        toast.error("Waduh, gagal menyimpan. Cek koneksi lalu coba lagi ya!");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleHapus = async (item: AspirasiRow) => {
    if (!window.confirm("Yakin mau hapus pesan ini?")) return;
    try {
      if (isOsis && user?.id) {
        if (!butuh("aspirasi")) return;
        await hapusAspirasiOsis(user.id, item.id);
      } else {
        await hapusAspirasiSendiri(item.id);
      }
      toast.success("Pesan berhasil dihapus");
      await queryClient.invalidateQueries({ queryKey: ["aspirasi"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "ERR_EXPIRED") {
        toast.error("Pesan udah lebih dari 1 jam, udah ga bisa dihapus.");
      } else if (msg === "ERR_FORBIDDEN") {
        toast.error("Ini bukan pesan kamu!");
      } else {
        toast.error("Gagal hapus. Cek koneksi lalu coba lagi.");
      }
    }
  };

  const openReply = (item: AspirasiRow) => {
    if (!canBalasGlobal) {
      toast.error("Cuma super admin / admin aspirasi yang bisa bales.");
      return;
    }
    setReplyOpenId(item.id);
    setReplyText(String(item.balasan || ""));
  };

  const handleSimpanBalasan = async (item: AspirasiRow, forceEmpty = false) => {
    if (!user?.id || !canBalasGlobal || !butuh("aspirasi")) return;
    const val = forceEmpty ? "" : replyText.trim().slice(0, 500);
    const lama = String(item.balasan || "").trim();
    if (val === lama) {
      setReplyOpenId(null);
      return;
    }
    if (!val && lama && !window.confirm("Hapus balasan ini?")) {
      return;
    }
    setReplySaving(true);
    try {
      await balasAspirasiOsis(user.id, item.id, val);
      toast.success(val ? "Balasan terkirim!" : "Balasan dihapus.");
      setReplyOpenId(null);
      await queryClient.invalidateQueries({ queryKey: ["aspirasi"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal bales. Cek koneksi.");
    } finally {
      setReplySaving(false);
    }
  };

  return (
    <section className="view active" data-view="aspirasi">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Suara Siswa</div>
            <h2 className="sec-title">
              Sampaikan <span className="red">Aspirasimu</span>
            </h2>
            <p className="sec-sub">
              Punya kritik, saran, atau ide seru untuk SMK Taruna Harapan 1? Suarakan langsung
              dengan aman &amp; sopan!
            </p>
          </div>
          <div className="sm-head-pills">
            <span
              className={`sm-stat-pill ${isTutup ? "red" : "mint"}`}
              id="aspStatusBadge"
            >
              <i className={`fa-solid ${isTutup ? "fa-lock" : "fa-unlock"}`} />{" "}
              {isTutup ? "Sedang Ditutup" : "Kotak Dibuka"}
            </span>
            <span className="sm-stat-pill yellow">
              <i className="fa-solid fa-comments" />{" "}
              <b id="aspHeroCount">{visibleItems.length}</b> Suara
            </span>
          </div>
        </div>

        <div className="asp-rules">
          <div className="asp-rule-card">
            <span className="asp-rule-ico r-red">
              <i className="fa-solid fa-lock" />
            </span>
            <div>
              <h5>100% Terjaga</h5>
              <p>Identitas di-keep aman &amp; opsi private tersedia</p>
            </div>
          </div>
          <div className="asp-rule-card">
            <span className="asp-rule-ico r-blue">
              <i className="fa-solid fa-pen-nib" />
            </span>
            <div>
              <h5>Etika Bahasa</h5>
              <p>Wajib gunakan kalimat yang sopan &amp; membangun</p>
            </div>
          </div>
          <div className="asp-rule-card">
            <span className="asp-rule-ico r-amber">
              <i className="fa-solid fa-shield-halved" />
            </span>
            <div>
              <h5>Sistem Bersih</h5>
              <p>Semua suara dibaca pengurus, dilarang spam</p>
            </div>
          </div>
        </div>

        <div className="sm-cols">
          <div className="sm-form-col">
            <div
              className={`form-card${editingId ? " is-editing" : ""}`}
              id="aspFormCard"
              ref={formCardRef}
            >
              <div className="sm-form-head">
                <span className="sm-form-head-ico red">
                  <i className="fa-solid fa-pen-to-square" />
                </span>
                <div>
                  <div className="sm-form-head-title" id="headFormAspirasi">
                    {editingId ? "Edit Aspirasi" : "Formulir Suara Tarpan"}
                  </div>
                  <span className="sm-form-head-sub">
                    Bisa pakai nama asli atau biarkan anonim
                  </span>
                </div>
              </div>

              <div className="sm-field-grid">
                <div className="field">
                  <label htmlFor="namaSiswa">Nama Lengkap</label>
                  <input
                    type="text"
                    id="namaSiswa"
                    disabled={isTutup}
                    placeholder={isTutup ? "Ditutup sementara" : "Nama (opsional / anonim)"}
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="kelasSiswa">Kelas</label>
                  <input
                    type="text"
                    id="kelasSiswa"
                    disabled={isTutup}
                    placeholder={isTutup ? "Ditutup sementara" : "Cth: XII RPL 1 (opsional)"}
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <div className="sm-lbl-row">
                  <label htmlFor="isiAspirasi">Isi Aspirasi *</label>
                  <span className="sm-char-cnt" id="aspCharCnt">
                    {isi.length} karakter
                  </span>
                </div>
                <textarea
                  id="isiAspirasi"
                  disabled={isTutup}
                  placeholder={
                    isTutup
                      ? "Maaf, kotak aspirasi sedang ditutup sementara oleh pengurus OSIS."
                      : "Tulis kritik, saran, atau ide kreatifmu di sini secara jelas & detail..."
                  }
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                />
              </div>

              <div className="field">
                <label className="asp-priv-box" htmlFor="isPrivateAspirasi">
                  <input
                    type="checkbox"
                    id="isPrivateAspirasi"
                    checked={isPrivate}
                    disabled={isTutup || Boolean(editingId)}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                  />
                  <div className="asp-priv-copy">
                    <b>
                      <i className="fa-solid fa-lock" /> Kirim sebagai Private
                    </b>
                    <small>
                      Hanya pengurus OSIS yang bisa baca (tidak tampil di daftar publik)
                    </small>
                  </div>
                </label>
              </div>

              <div className="form-actions-row">
                <button
                  type="button"
                  className="btn btn-red"
                  id="btnKirimAspirasi"
                  disabled={isTutup || submitting}
                  style={
                    isTutup
                      ? { opacity: 0.6, cursor: "not-allowed", pointerEvents: "none" }
                      : undefined
                  }
                  onClick={() => void handleSubmit()}
                >
                  {isTutup ? (
                    <>
                      <i className="fa-solid fa-lock" /> Kotak Aspirasi Ditutup
                    </>
                  ) : submitting ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" />{" "}
                      {editingId ? "Menyimpan..." : "Mengirim..."}
                    </>
                  ) : editingId ? (
                    <>
                      <i className="fa-solid fa-floppy-disk" /> Simpan Perubahan
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-paper-plane" /> Kirim Suara Tarpan
                    </>
                  )}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn-white"
                    id="btnBatalEditAspirasi"
                    onClick={batalEdit}
                  >
                    <i className="fa-solid fa-xmark" /> Batal
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pesan-card sm-feed-card" ref={listTopRef}>
            <div className="pesan-head">
              <h4>
                <i className="fa-solid fa-comments" /> Suara yang Masuk
              </h4>
              <span className="pesan-count" id="jumPesan">
                {hasFilter
                  ? `${filteredItems.length}/${visibleItems.length}`
                  : visibleItems.length}
              </span>
            </div>

            <div className="sm-list-tools">
              <div className="sm-search-wrap">
                <i className="fa-solid fa-magnifying-glass sm-search-ico" aria-hidden="true" />
                <input
                  type="text"
                  id="aspSearchQ"
                  className="sm-search-inp"
                  placeholder="Cari isi aspirasi, nama, atau kelas..."
                  autoComplete="off"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                />
                {searchQ.trim() && (
                  <button
                    type="button"
                    className="sm-search-clr"
                    id="aspClearQ"
                    title="Hapus pencarian"
                    onClick={() => setSearchQ("")}
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                )}
              </div>
              <div className="sm-filter-pills" id="aspFilterPills">
                <button
                  type="button"
                  className={`sm-pill${filter === "semua" ? " active" : ""}`}
                  onClick={() => setFilter("semua")}
                >
                  Semua
                </button>
                <button
                  type="button"
                  className={`sm-pill${filter === "dibalas" ? " active" : ""}`}
                  onClick={() => setFilter("dibalas")}
                >
                  Sudah Dibalas
                </button>
                {isOsis && (
                  <button
                    type="button"
                    className={`sm-pill${filter === "private" ? " active" : ""}`}
                    id="aspFilterPrivate"
                    onClick={() => setFilter("private")}
                  >
                    <i className="fa-solid fa-lock" /> Private
                  </button>
                )}
              </div>
            </div>

            <div className="pesan-list" id="daftarPesan">
              {listQuery.isLoading && allItems.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-spinner fa-spin" /> Memuat suara...
                </div>
              ) : listQuery.isError && allItems.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-triangle-exclamation" /> Gagal memuat suara. Cek
                  koneksi.
                </div>
              ) : visibleItems.length === 0 ? (
                <div className="pesan-empty">
                  <i className="fa-solid fa-comments" />{" "}
                  {isOsis
                    ? "Belum ada suara masuk."
                    : "Belum ada suara public. Private hanya OSIS yang bisa lihat."}
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="pesan-empty" style={{ textAlign: "center", padding: "20px 12px" }}>
                  <i className="fa-solid fa-magnifying-glass" /> Tidak ada suara yang cocok dengan
                  filter ini.
                  <div style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-white btn-sm"
                      onClick={() => {
                        setSearchQ("");
                        setFilter("semua");
                      }}
                    >
                      <i className="fa-solid fa-rotate-left" /> Reset Filter
                    </button>
                  </div>
                </div>
              ) : (
                groups.map((g) => (
                  <React.Fragment key={g.key}>
                    <div className="pesan-date-sep">
                      <span>{g.display}</span>
                      <span className="pesan-date-line" />
                    </div>
                    {g.items.map((p) => {
                      const own =
                        p.device_id === deviceId &&
                        new Date(p.created_at).getTime() > Date.now() - 3_600_000;
                      const canKelola = isOsis ? canKelolaOsis : own;
                      const namaTxt = String(p.nama || "Anonim").trim() || "Anonim";
                      const initChar = namaTxt.charAt(0).toUpperCase() || "A";
                      const balasan = String(p.balasan || "").trim();
                      const isReplying = replyOpenId === p.id;

                      return (
                        <div
                          key={p.id}
                          className={`pesan-item${p.is_private ? " is-private" : ""}${balasan ? " is-replied" : ""}`}
                          data-balas-id={p.id}
                        >
                          <div className="pesan-meta">
                            <span className="sm-ava">{initChar}</span>
                            <div className="pesan-author">
                              <span className="pesan-nama">{namaTxt}</span>
                              <span className="pesan-kelas">{p.kelas || "-"}</span>
                            </div>
                            {(p.is_private || balasan) && (
                              <div className="pesan-badges">
                                {p.is_private && (
                                  <span className="sm-priv-pill" title="Private — hanya OSIS">
                                    <i className="fa-solid fa-lock" /> Private
                                  </span>
                                )}
                                {balasan && (
                                  <span className="sm-replied-pill">
                                    <i className="fa-solid fa-circle-check" /> Dibalas
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <p className="pesan-isi">{p.isi}</p>

                          {(balasan || isReplying) && (
                            <div className={`pesan-balas${isReplying ? " is-editing" : ""}`}>
                              <div className="pesan-balas-head">
                                <span className="pesan-balas-ico">
                                  <i className="fa-solid fa-reply" />
                                </span>
                                <span className="pesan-balas-tag">OSIS</span>
                                <b>
                                  {p.dibalas_oleh || user?.nama || user?.username || "OSIS"}
                                </b>
                              </div>
                              {isReplying ? (
                                <>
                                  <textarea
                                    className="admin-input admin-textarea"
                                    rows={3}
                                    maxLength={500}
                                    placeholder="Tulis balasan..."
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Escape") setReplyOpenId(null);
                                    }}
                                    autoFocus
                                  />
                                  <div className="balas-act">
                                    <span className="balas-hint">
                                      <kbd>Esc</kbd> batal
                                    </span>
                                    <div className="balas-act-btns">
                                      {balasan && (
                                        <button
                                          type="button"
                                          className="sm-act-btn hapus-balas"
                                          disabled={replySaving}
                                          onClick={() => void handleSimpanBalasan(p, true)}
                                        >
                                          <i className="fa-solid fa-trash-can" />
                                          <span>Hapus</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="sm-act-btn batal"
                                        disabled={replySaving}
                                        onClick={() => setReplyOpenId(null)}
                                      >
                                        <i className="fa-solid fa-xmark" />
                                        <span>Batal</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="sm-act-btn simpan"
                                        disabled={replySaving}
                                        onClick={() => void handleSimpanBalasan(p, false)}
                                      >
                                        <i className="fa-solid fa-check" />
                                        <span>{replySaving ? "..." : "Simpan"}</span>
                                      </button>
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <p>{balasan}</p>
                              )}
                            </div>
                          )}

                          <div className="sm-card-foot">
                            <div className="sm-card-meta">
                              <span className="pesan-waktu">
                                <i className="fa-regular fa-calendar" />{" "}
                                {fmtWaktuShort(p.created_at)}
                              </span>
                            </div>
                            {(canBalasGlobal || canKelola) && (
                              <div className="sm-act-bar">
                                {canBalasGlobal && (
                                  <button
                                    type="button"
                                    className={`sm-act-btn balas${balasan ? " edited" : ""}`}
                                    title={balasan ? "Edit balasan" : "Balas pesan"}
                                    onClick={() => openReply(p)}
                                  >
                                    <i
                                      className={`fa-solid ${balasan ? "fa-pen-to-square" : "fa-reply"}`}
                                    />
                                    <span>{balasan ? "Edit Balasan" : "Balas"}</span>
                                  </button>
                                )}
                                {canKelola && (
                                  <div className="sm-act-manage">
                                    <button
                                      type="button"
                                      className="sm-act-ico edit"
                                      title={isOsis ? "Edit (OSIS)" : "Edit pesanku"}
                                      onClick={() => mulaiEdit(p)}
                                    >
                                      <i className="fa-solid fa-pen" />
                                    </button>
                                    <button
                                      type="button"
                                      className="sm-act-ico del"
                                      title={isOsis ? "Hapus (OSIS)" : "Hapus pesanku"}
                                      onClick={() => void handleHapus(p)}
                                    >
                                      <i className="fa-solid fa-trash-can" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))
              )}

              {allItems.length > 0 && (
                <>
                  <div style={{ textAlign: "center", padding: "12px 4px" }}>
                    {listQuery.hasNextPage ? (
                      <button
                        type="button"
                        className="btn btn-white btn-sm"
                        disabled={listQuery.isFetchingNextPage}
                        onClick={() => void listQuery.fetchNextPage()}
                      >
                        {listQuery.isFetchingNextPage ? (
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
                        — Semua suara sudah dimuat —
                      </small>
                    )}
                  </div>
                  <div ref={sentinelRef} id="aspSentinel" style={{ height: 8 }} />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
